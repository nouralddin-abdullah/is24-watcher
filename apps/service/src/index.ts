import { loadConfig } from "./config.js";

async function main() {
  const config = loadConfig();
  console.log(`[service] starting on port ${config.port}, data dir ${config.dataDir}`);
  // wired up in later tasks
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
