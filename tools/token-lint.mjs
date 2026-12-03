#!/usr/bin/env node
// Token lint. Ported from the app and widened: src/design/tokens.css (a copy of the app's) is the
// only file that may hold a raw colour; no control keeps its native look; no emoji or pictograph
// stands in for an icon; no style attribute (the CSP would block it). The brand SVGs and the favicon
// are copies of the app's and keep their colours.
import { readFileSync } from "node:fs";
import path from "node:path";
import { REPO_ROOT, codePointLabel, formatFinding, lineLocator, toRepoPath, walkFiles } from "./lint/common.mjs";
import { appearanceIssues, cssBlocks, findGlyphs, lastCompoundClasses } from "./lint/tokens.mjs";
import { rawColours } from "./lint/site-colours.mjs";

const TOKENS = "src/design/tokens.css";
const COPIES = (file) => file.startsWith("src/design/brand/") || file === "public/favicon.svg" || file.startsWith("src/generated/");

const files = [
  ...walkFiles(path.join(REPO_ROOT, "src"), (n) => /\.(astro|css|ts|js|mjs|svg|html)$/.test(n)),
  ...walkFiles(path.join(REPO_ROOT, "public"), (n) => /\.(svg|css|html)$/.test(n)),
]
  .map((abs) => ({ file: toRepoPath(abs), text: readFileSync(abs, "utf8") }))
  .filter((f) => f.file !== TOKENS && !COPIES(f.file));

const parsed = files.map((f) => ({ ...f, blocks: cssBlocks(f.text) }));
const stripped = new Set();
for (const f of parsed) for (const b of f.blocks) if (b.appearance.some((d) => d.value === "none")) for (const c of lastCompoundClasses(b.selector)) stripped.add(c);

const findings = [];
for (const { file, text, blocks } of parsed) {
  const line = lineLocator(text);
  for (const f of rawColours(text, { markup: /\.(astro|html)$/.test(file) })) findings.push({ file, ...f });
  for (const a of appearanceIssues(text, blocks, stripped)) findings.push({ file, line: line(a.index), rule: "appearance", message: a.message });
  for (const g of findGlyphs(text)) findings.push({ file, line: line(g.index), rule: "emoji-glyph", message: `${codePointLabel(g.codePoint)}: draw it as an SVG icon` });
}
for (const f of findings) console.log(formatFinding(f));
console.log(`token-lint: ${files.length} files, ${findings.length} violations`);
process.exit(findings.length ? 1 : 0);
