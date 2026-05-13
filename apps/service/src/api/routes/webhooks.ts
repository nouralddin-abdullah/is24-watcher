import { Router } from "express";
import { z } from "zod";
import { request } from "undici";
import type { ApiContext } from "../server.js";

const TestSchema = z.object({
  url: z.string().url(),
});

const DISCORD_PREFIXES = [
  "https://discord.com/api/webhooks/",
  "https://discordapp.com/api/webhooks/",
];

function defaultIsDiscordWebhookUrl(url: string): boolean {
  return DISCORD_PREFIXES.some((prefix) => url.startsWith(prefix));
}

export function webhooksRouter(ctx?: ApiContext): Router {
  const r = Router();

  r.post("/test", async (req, res) => {
    const parsed = TestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid_body", details: parsed.error.format() });

    const isDiscordWebhookUrl = ctx?.webhookUrlValidator ?? defaultIsDiscordWebhookUrl;
    const { url } = parsed.data;
    if (!isDiscordWebhookUrl(url)) {
      return res.status(400).json({ error: "invalid_webhook_url" });
    }

    const embed = {
      title: "IS24 Watcher — webhook test",
      description: "If you can read this, the webhook works.",
      color: 0x5865f2,
      footer: { text: new Date().toISOString() },
    };

    const body = JSON.stringify({ embeds: [embed] });

    try {
      const resp = await request(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      });
      await resp.body.dump();
      const status = resp.statusCode;
      return res.json({ status, ok: status >= 200 && status < 300 });
    } catch (err) {
      return res.status(502).json({ error: (err as Error).message });
    }
  });

  return r;
}
