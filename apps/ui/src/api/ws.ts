import type { QueryClient } from "@tanstack/react-query";
import type { WSEvent } from "@is24/shared-types";
import { useSessionStore } from "@/stores/session";

export function connectWs(queryClient: QueryClient): () => void {
  // In dev (vite serves UI), the vite proxy maps /api/ws -> service /ws.
  // In Electron prod, window.location is file:// with empty host, so we
  // build the URL from the service URL exposed by preload (e.g. http://127.0.0.1:17324).
  const serviceUrl = (window as unknown as { api?: { serviceUrl?: string } }).api?.serviceUrl;
  let url: string;
  if (serviceUrl) {
    url = serviceUrl.replace(/^http/, "ws").replace(/\/$/, "") + "/ws";
  } else {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    url = `${proto}//${window.location.host}/api/ws`;
  }
  let ws: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let stopped = false;

  const open = () => {
    ws = new WebSocket(url);
    ws.onmessage = (msg) => {
      try {
        const event: WSEvent = JSON.parse(msg.data);
        useSessionStore.getState().pushEvent(event);
        // Invalidate relevant queries based on event type
        switch (event.type) {
          case "tick.started":
          case "tick.finished":
            queryClient.invalidateQueries({ queryKey: ["status"] });
            queryClient.invalidateQueries({ queryKey: ["profiles"] });
            queryClient.invalidateQueries({ queryKey: ["history"] });
            break;
          case "session.expired":
          case "session.changed":
            queryClient.invalidateQueries({ queryKey: ["session"] });
            queryClient.invalidateQueries({ queryKey: ["status"] });
            break;
          case "notification.sent":
          case "notification.failed":
            queryClient.invalidateQueries({ queryKey: ["history"] });
            break;
        }
      } catch { /* ignore malformed */ }
    };
    ws.onclose = () => {
      if (stopped) return;
      reconnectTimer = window.setTimeout(open, 2000);
    };
    ws.onerror = () => ws?.close();
  };

  open();

  return () => {
    stopped = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    ws?.close();
  };
}
