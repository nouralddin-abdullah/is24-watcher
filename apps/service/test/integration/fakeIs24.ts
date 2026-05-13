import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AddressInfo } from "node:net";

const REAL = readFileSync(join(__dirname, "../fixtures/is24-page1.json"), "utf8");

export interface FakeIs24Behavior {
  status: number;
  body?: string;
  contentType?: string;
}

export function startFakeIs24(behaviorPerCall: FakeIs24Behavior[]): Promise<{ url: string; close: () => Promise<void> }> {
  let i = 0;
  return new Promise((resolve) => {
    const server: Server = createServer((req, res) => {
      const b = behaviorPerCall[i] ?? behaviorPerCall[behaviorPerCall.length - 1]!;
      i++;
      res.statusCode = b.status;
      res.setHeader("Content-Type", b.contentType ?? "application/json;charset=utf-8");
      res.end(b.body ?? REAL);
    });
    server.listen(0, "127.0.0.1", () => {
      const port = (server.address() as AddressInfo).port;
      resolve({ url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}
