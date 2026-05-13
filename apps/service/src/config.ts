import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface ServiceConfig {
  port: number;
  dataDir: string;
  logLevel: "debug" | "info" | "warn" | "error";
}

const DEFAULTS: ServiceConfig = {
  port: 17324,
  dataDir: process.env.IS24_DATA_DIR ?? join(process.cwd(), "data"),
  logLevel: (process.env.IS24_LOG_LEVEL as ServiceConfig["logLevel"]) ?? "info",
};

export function loadConfig(): ServiceConfig {
  const path = join(DEFAULTS.dataDir, "config.json");
  if (!existsSync(path)) return DEFAULTS;
  const raw = JSON.parse(readFileSync(path, "utf8"));
  return { ...DEFAULTS, ...raw };
}
