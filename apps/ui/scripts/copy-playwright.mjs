// Copy the Playwright chromium + ffmpeg + .links from the local Playwright
// cache into apps/ui/playwright-browsers/ so electron-builder can bundle
// them as extraResources (electron-builder.yml references a relative path).
//
// We do this in a script rather than inline-expanding ${env.LOCALAPPDATA} in
// the YAML because electron-builder doesn't actually expand env vars in the
// `from:` field (silently ignores missing paths instead).
import { existsSync, mkdirSync, cpSync, rmSync } from "node:fs";
import { join } from "node:path";

const SRC = process.env.PLAYWRIGHT_BROWSERS_PATH
  ?? join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const DST = new URL("../playwright-browsers/", import.meta.url).pathname.replace(/^\//, "");

const BROWSERS = ["chromium-1223", "ffmpeg-1011", ".links"];

if (!existsSync(SRC)) {
  console.error(`[copy-playwright] source ms-playwright cache not found at ${SRC}`);
  process.exit(1);
}

console.log(`[copy-playwright] src: ${SRC}`);
console.log(`[copy-playwright] dst: ${DST}`);

// Wipe stale copy
if (existsSync(DST)) rmSync(DST, { recursive: true, force: true });
mkdirSync(DST, { recursive: true });

for (const name of BROWSERS) {
  const srcPath = join(SRC, name);
  if (!existsSync(srcPath)) {
    console.warn(`[copy-playwright] skip missing: ${name}`);
    continue;
  }
  const dstPath = join(DST, name);
  console.log(`[copy-playwright] copying ${name}…`);
  cpSync(srcPath, dstPath, { recursive: true });
}

console.log("[copy-playwright] done.");
