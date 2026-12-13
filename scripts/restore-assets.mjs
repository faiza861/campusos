// Restores binary image assets (icons, favicon) from
// the base64 text copies in assets-base64/. The repository is pushed as a
// text snapshot, so the images travel as .b64 files and are decoded back
// to their real paths before `next dev` / `next build` (predev/prebuild).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const assets = [
  "app/icon.png",
  "app/apple-icon.png",
  "app/favicon.ico",
  "public/icon-192.png",
  "public/icon-512.png",
  "public/icon-32.png",
  "public/design-screenshots/01-login-light.png",
  "public/design-screenshots/02-login-dark.png",
  "public/design-screenshots/03-student-dashboard.png",
  "public/design-screenshots/04-my-requests.png",
  "public/design-screenshots/05-ai-assistant-roman-urdu.png",
  "public/design-screenshots/06-clearance-detail.png",
  "public/design-screenshots/07-officer-clearance-queue.png",
  "public/design-screenshots/08-admin-analytics.png",
  "public/design-screenshots/09-certificate-cmp-demo26.png",
  "public/design-screenshots/10-verify-valid.png",
  "public/design-screenshots/11-mobile-login.png",
];

let restored = 0;
for (const rel of assets) {
  const source = join(root, "assets-base64", `${rel}.b64`);
  if (!existsSync(source)) {
    // A missing .b64 (e.g. assets committed in separate steps) must not
    // crash the whole build; warn and continue with the rest.
    console.warn(`Warning: missing ${rel}.b64 in assets-base64/, skipping.`);
    continue;
  }
  const encoded = readFileSync(source, "utf8");
  const target = join(root, rel);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, Buffer.from(encoded.replace(/\s+/g, ""), "base64"));
  restored += 1;
}
console.log(`Restored ${restored}/${assets.length} image assets from assets-base64/.`);
