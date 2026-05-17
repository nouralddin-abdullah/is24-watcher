/**
 * Dev/CLI entrypoint. Boots the service via startService() and wires
 * SIGINT/SIGTERM to a clean shutdown. The Electron app uses startService()
 * directly and does NOT go through this file.
 */
import { startService } from "./start.js";

async function main() {
  const handle = await startService();
  const shutdown = async () => {
    await handle.stop().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
