#!/usr/bin/env node
// Refreshes src/data/release.fallback.json from GitHub: the release the pages show when GitHub does
// not answer during a build. Run it after publishing a release, and commit the file.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { SITE_ROOT } from "./app-source.mjs";

const res = await fetch("https://api.github.com/repos/soundhood/soundhood/releases/latest", {
  headers: { Accept: "application/vnd.github+json", "User-Agent": "soundhood.app build" },
});
if (!res.ok && res.status !== 404) {
  console.error(`release-fallback: GitHub answered ${res.status}; nothing changed`);
  process.exit(1);
}
const r = res.ok ? await res.json() : null;
const release = r && {
  tag_name: r.tag_name,
  published_at: r.published_at,
  html_url: r.html_url,
  draft: r.draft,
  prerelease: r.prerelease,
  assets: r.assets.map((a) => ({ name: a.name, browser_download_url: a.browser_download_url, digest: a.digest ?? null, state: a.state })),
};
const about = "Used when GitHub does not answer while the site is built. The last release known, or null before the first one. Refreshed by npm run release:fallback.";
writeFileSync(path.join(SITE_ROOT, "src/data/release.fallback.json"), JSON.stringify({ about, release }, null, 2) + "\n");
console.log(release ? `release-fallback: ${release.tag_name}` : "release-fallback: no published release yet");
