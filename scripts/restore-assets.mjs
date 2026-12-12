// Restores binary image assets (logo, campus photo, icons, favicon) from
// the base64 text copies in assets-base64/. The repository is pushed as a
// text snapshot, so the images travel as .b64 files and are decoded back
// to their real paths before `next dev` / `next build` (predev/prebuild).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const assets = [
  "app/icon.png",
  "app/apple-icon.png",
  "app/favicon.ico",
  "public/comsats-logo.png",
  "public/sahiwal-campus.png",
  "public/icon-192.png",
  "public/icon-512.png",
  "public/icon-32.png",
];

for (const rel of assets) {
  const encoded = readFileSync(join(root, "assets-base64", `${rel}.b64`), "utf8");
  const target = join(root, rel);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, Buffer.from(encoded.replace(/\s+/g, ""), "base64"));
}
console.log(`Restored ${assets.length} image assets from assets-base64/.`);
