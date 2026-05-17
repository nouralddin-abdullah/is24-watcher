import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  // Use relative asset paths so the built index.html works under Electron's
  // file:// loadFile() context. Vite dev server still serves from `/` fine.
  base: "./",
  resolve: {
    alias: { "@": resolve(__dirname, "src") },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // Service runs on 127.0.0.1:17324 in dev; proxy /api/* to it so the
      // browser doesn't hit CORS. UI client calls go to /api/<route>.
      "/api": {
        target: "http://127.0.0.1:17324",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
        ws: true, // forward WebSocket upgrade for /api/ws -> /ws
      },
    },
  },
});
