#!/usr/bin/env node
// After a build: every address in dist/ stays on the site, except links a visitor follows to
// github.com, ko-fi.com and proton.me. Nothing a page loads by itself may come from anywhere else.
// Also: every address on the site leads to a file that exists.
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { SITE_ROOT } from "../scripts/app-source.mjs";
import { toRepoPath, walkFiles } from "./lint/common.mjs";
import { OWN, addressProblem, cssAddresses, htmlAddresses, scriptAddresses } from "./lint/links.mjs";
import { attr, pageTree, walk } from "./lint/pages.mjs";

// Pages of a later build step, linked from the footer already. Empty once the site is whole.
const LATER = new Set(JSON.parse(readFileSync(path.join(SITE_ROOT, "tools/later-pages.json"), "utf8")));

const DIST = path.join(SITE_ROOT, "dist");
const problems = [];
let count = 0;
let later = 0;

const ids = new Map();
function idsOf(file) {
  if (!ids.has(file)) {
    const set = new Set();
    walk(pageTree(readFileSync(file, "utf8")), (n) => attr(n, "id") && set.add(attr(n, "id")));
    ids.set(file, set);
  }
  return ids.get(file);
}
const redirects = new Set(
  readFileSync(path.join(DIST, "_redirects"), "utf8").split("\n").map((l) => l.trim().split(/\s+/)[0]).filter((p) => p?.startsWith("/")),
);

/** The file an address on the site is served from, or null. */
function served(pathname) {
  const p = decodeURIComponent(pathname);
  for (const c of [p, `${p.replace(/\/$/, "")}/index.html`, `${p.replace(/\/$/, "")}.html`]) {
    const abs = path.join(DIST, c);
    if (existsSync(abs) && statSync(abs).isFile()) return abs;
  }
  return null;
}

function check(file, entry) {
  count++;
  const p = addressProblem(entry);
  if (p) {
    problems.push(`${toRepoPath(file)}: ${p}`);
    return;
  }
  const v = entry.value.trim();
  if (v === "" || /^(?:mailto:|data:)/i.test(v)) return;
  const page = OWN + "/" + toRepoPath(file, DIST).replace(/index\.html$/, "");
  const url = new URL(v, page);
  if (url.origin !== OWN) return;
  if (LATER.has(url.pathname)) {
    later++;
    return;
  }
  const target = served(url.pathname);
  if (!target && !redirects.has(url.pathname)) problems.push(`${toRepoPath(file)}: ${entry.where}: nothing at ${url.pathname}`);
  else if (target && url.hash.length > 1 && target.endsWith(".html") && !idsOf(target).has(url.hash.slice(1))) {
    problems.push(`${toRepoPath(file)}: ${entry.where}: no ${url.hash} on ${url.pathname}`);
  }
}

for (const file of walkFiles(DIST)) {
  const text = () => readFileSync(file, "utf8");
  if (file.endsWith(".html")) for (const e of htmlAddresses(text())) check(file, e);
  else if (file.endsWith(".css")) for (const value of cssAddresses(text())) check(file, { value, where: "url()" });
  else if (/\.m?js$/.test(file)) for (const value of scriptAddresses(text())) check(file, { value, where: "script" });
  else if (file.endsWith(".svg")) for (const e of htmlAddresses(text())) check(file, e);
  else if (file.endsWith(".xml")) for (const m of text().matchAll(/<loc>([^<]+)<\/loc>/g)) check(file, { value: m[1], where: "<loc>" });
}
for (const p of problems) console.log(`third-party-check: ${p}`);
if (later) console.log(`third-party-check: ${later} links go to pages of a later step (${[...LATER].join(", ")})`);
console.log(`third-party-check: ${count} addresses, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
