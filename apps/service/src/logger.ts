import pino from "pino";
import type { AppLogRepo } from "./db/repositories/appLog.js";

export type Logger = pino.Logger;

export function createLogger(level: "debug" | "info" | "warn" | "error", appLogRepo: AppLogRepo): Logger {
  const base = pino({ level });
  const wrap = (lvl: "debug" | "info" | "warn" | "error") => (obj: any, msg?: string) => {
    if (typeof obj === "string") { base[lvl](obj); appLogRepo.write(lvl, obj); }
    else { base[lvl](obj, msg); appLogRepo.write(lvl, msg ?? "", obj); }
  };
  // Return a pino-shaped object that also writes through to the DB.
  return new Proxy(base, {
    get(t, p) {
      if (p === "debug" || p === "info" || p === "warn" || p === "error") return wrap(p);
      return (t as any)[p];
    },
  });
}
