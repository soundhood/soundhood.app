#!/usr/bin/env node
// After a build: every address in dist/ stays on the site, except links a visitor follows to
// github.com, ko-fi.com and proton.me, and on the Supporters page to the addresses the supporters gave
// (src/data/supporters.json). Nothing a page loads by itself may come from anywhere else.
// Also: every address on the site, redirects included, leads to a file that exists; and dist/ holds
// only files this site makes.
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { SITE_ROOT, readCopies, sha256 } from "../scripts/app-source.mjs";
import { toRepoPath, walkAll } from "./lint/common.mjs";
import { OWN, addressProblem, cssAddresses, htmlAddresses, readRedirects, scriptAddresses, textAddresses } from "./lint/links.mjs";
import { attr, pageTree, walk } from "./lint/pages.mjs";

// Pages of a later build step, linked from the footer already. Empty once the site is whole.
const LATER = new Set(JSON.parse(readFileSync(path.join(SITE_ROOT, "tools/later-pages.json"), "utf8")));

const SUPPORTERS = new Set(JSON.parse(readFileSync(path.join(SITE_ROOT, "src/data/supporters.json"), "utf8")).map((s) => s.url).filter(Boolean));

const DIST = path.join(SITE_ROOT, "dist");
const files = walkAll(DIST);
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

/** The file an address on the site is served from, or null. Case counts, as on Netlify. */
const names = new Set(files.map((f) => `/${toRepoPath(f, DIST)}`));
function served(pathname) {
  const p = decodeURIComponent(pathname);
  for (const c of [p, `${p.replace(/\/$/, "")}/index.html`, `${p.replace(/\/$/, "")}.html`]) {
    const abs = path.join(DIST, c);
    if (names.has(c) && existsSync(abs) && statSync(abs).isFile()) return abs;
  }
  return null;
}

const redirects = readRedirects(readFileSync(path.join(DIST, "_redirects"), "utf8"));
const redirected = new Set(redirects.map((r) => r.from));
for (const r of redirects) {
  const where = `_redirects line ${r.line}`;
  if (!r.to) {
    problems.push(`${where}: no target`);
    continue;
  }
  // Serving another site's file under our name is loading it; sending the visitor there is a link.
  const p = addressProblem({ value: r.to, where, nav: r.status >= 300 && r.status < 400 });
  if (p) problems.push(p);
  else if (r.to.startsWith("/") && !served(r.to) && !LATER.has(`${r.to.replace(/\/$/, "")}/`)) problems.push(`${where}: nothing at ${r.to}`);
}

function check(file, entry) {
  count++;
  const name = toRepoPath(file);
  const p = addressProblem(entry, name === "dist/supporters/index.html" ? SUPPORTERS : undefined);
  if (p) {
    problems.push(`${name}: ${p}`);
    return;
  }
  const v = entry.value.trim();
  if (v === "" || /^mailto:/i.test(v)) return;
  const url = new URL(v, `${OWN}/${toRepoPath(file, DIST).replace(/index\.html$/, "")}`);
  if (url.origin !== OWN) return;
  if (LATER.has(url.pathname)) {
    later++;
    return;
  }
  const target = served(url.pathname);
  if (!target && !redirected.has(url.pathname)) problems.push(`${name}: ${entry.where}: nothing at ${url.pathname}`);
  else if (target?.endsWith(".html") && url.hash.length > 1 && !idsOf(target).has(url.hash.slice(1))) {
    problems.push(`${name}: ${entry.where}: no ${url.hash} on ${url.pathname}`);
  }
}

const copies = new Set(readCopies().files.map((r) => r.sha256));
for (const file of files) {
  const name = toRepoPath(file, DIST);
  const text = () => readFileSync(file, "utf8");
  if (/\.(?:html|svg)$/.test(name)) for (const e of htmlAddresses(text())) check(file, e);
  if (/\.(?:css|svg)$/.test(name)) for (const value of cssAddresses(text())) check(file, { value, where: "url()" });
  if (/\.m?js$/.test(name)) for (const value of scriptAddresses(text())) check(file, { value, where: "script" });
  if (/\.(?:txt|json|webmanifest)$/.test(name)) for (const value of textAddresses(text())) check(file, { value, where: "text" });
  if (name.endsWith(".xml")) for (const m of text().matchAll(/<loc>([^<]+)<\/loc>/g)) check(file, { value: m[1], where: "<loc>" });

  // What may be in dist at all: pages, the stylesheet, the few named files, and listed copies.
  const made =
    /^(?:[a-z0-9-]+\/)?(?:index|404)\.html$|^404\.html$|^_astro\/[\w.-]+\.css$|^sitemap-(?:index|\d+)\.xml$|^(?:og\.png|robots\.txt|_headers|_redirects|\.well-known\/security\.txt)$/.test(name);
  if (!made && !copies.has(sha256(readFileSync(file)))) problems.push(`dist/${name}: not a file this site makes, and not a listed copy`);
}
for (const p of [...new Set(problems)]) console.log(`third-party-check: ${p}`);
if (later) console.log(`third-party-check: ${later} links go to pages of a later step (${[...LATER].join(", ")})`);
console.log(`third-party-check: ${files.length} files, ${count} addresses, ${redirects.length} redirects, ${new Set(problems).size} problems`);
process.exit(problems.length ? 1 : 0);
