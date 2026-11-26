import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.cwd());
const manifestPath = join(root, "public", "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const version = manifest.version;

console.log(`\n🚀 Building TabOS v${version} (Closed-Source Release Package)...`);
execSync("./node_modules/.bin/tsc -b && ./node_modules/.bin/vite build", {
  stdio: "inherit",
  cwd: root,
});

const distDir = join(root, "dist");
const releaseDir = join(root, "release");
mkdirSync(releaseDir, { recursive: true });

const zipName = `tab-os-v${version}.zip`;
const zipPath = join(releaseDir, zipName);
if (existsSync(zipPath)) rmSync(zipPath);

// Zip ONLY compiled dist/ contents (zero source code!) — ready for both Chrome Web Store & GitHub Releases
execSync(`cd "${distDir}" && zip -r -q "${zipPath}" . -x "*.DS_Store" "*.map"`, {
  stdio: "inherit",
});

const sizeKb = (statSync(zipPath).size / 1024).toFixed(1);
console.log(`\n✅ Created: release/${zipName} (${sizeKb} KB)`);
console.log(`   - Ready for Chrome Web Store upload`);
console.log(`   - Ready for GitHub Release on SajjadMohabati/tab-os-releases`);
console.log(`   - Zero source files included (compiled dist/ only)\n`);
