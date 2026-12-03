#!/usr/bin/env node
// The inline script, after a build: the committed copy matches its source, it is under 2.5 KB, every
// page holds exactly that one script and no other, nothing sits in an event attribute or a style
// attribute (the CSP would block it), and the CSP names its fingerprint.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { MAX_BYTES, buildScript } from "../scripts/sync-script.mjs";
import { SITE_ROOT } from "../scripts/app-source.mjs";
import { toRepoPath, walkFiles } from "./lint/common.mjs";
import { pageTree, walk } from "./lint/pages.mjs";

const problems = [];
const { code, hash, headers } = await buildScript();
const read = (f) => readFileSync(path.join(SITE_ROOT, f), "utf8").replace(/\r\n/g, "\n");
if (read("src/generated/hood.min.js").trim() !== code) problems.push("src/generated/hood.min.js is not made from src/scripts/hood.js: run npm run sync:script");
if (read("public/_headers") !== headers) problems.push("public/_headers is out of date: run npm run sync:script");
if (read("dist/_headers") !== headers) problems.push("dist/_headers is out of date: run npm run build");
// Headers and redirects live in public/ only; Netlify would also take them from netlify.toml.
if (/^\s*\[\[?(?:headers|redirects|plugins|edge_functions)/m.test(read("netlify.toml"))) problems.push("netlify.toml holds headers, redirects, plugins or edge functions: they belong in public/ or nowhere");
const size = Buffer.byteLength(code);
if (size > MAX_BYTES) problems.push(`the inline script is ${size} bytes, over ${MAX_BYTES}`);

const pages = walkFiles(path.join(SITE_ROOT, "dist"), (n) => n.endsWith(".html"));
for (const abs of pages) {
  const file = toRepoPath(abs);
  const scripts = [];
  walk(pageTree(readFileSync(abs, "utf8")), (node) => {
    for (const a of node.attrs ?? []) {
      if (/^on[a-z]+$/.test(a.name)) problems.push(`${file}: ${a.name} attribute on <${node.tagName}>`);
      if (a.name === "style") problems.push(`${file}: style attribute on <${node.tagName}>`);
    }
    if (node.tagName === "style") problems.push(`${file}: a <style> element, the CSP blocks it`);
    if (node.tagName === "script") scripts.push(node);
  });
  if (scripts.length !== 1) problems.push(`${file}: ${scripts.length} scripts, there must be one`);
  for (const s of scripts) {
    if (s.attrs.length) problems.push(`${file}: a script with attributes (${s.attrs.map((a) => a.name).join(", ")})`);
    const text = s.childNodes.map((c) => c.value ?? "").join("");
    const its = createHash("sha256").update(text).digest("base64");
    if (its !== hash) problems.push(`${file}: the inline script's fingerprint is ${its}, the CSP allows ${hash}`);
  }
}
for (const p of problems) console.log(`script-check: ${p}`);
console.log(`script-check: ${pages.length} pages, ${size} bytes, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
