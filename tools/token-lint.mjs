#!/usr/bin/env node
// Token lint. Ported from the app and widened: src/design/tokens.css (a copy of the app's) is the
// only file that may hold a raw colour; no control keeps its native look; no emoji, arrow or sign
// stands in for an icon; no style attribute (the CSP would block it). Files listed as copies keep
// what they hold; so does the one generated script.
import { readFileSync } from "node:fs";
import path from "node:path";
import { readCopies } from "../scripts/app-source.mjs";
import { REPO_ROOT, codePointLabel, formatFinding, lineLocator, toRepoPath, walkFiles } from "./lint/common.mjs";
import { appearanceIssues, cssBlocks, findGlyphs, lastCompoundClasses } from "./lint/tokens.mjs";
import { rawColours, unmeasured } from "./lint/site-colours.mjs";

const skipped = new Set([...readCopies().files.map((r) => r.file), "src/generated/hood.min.js", "src/data/copies.json", "src/data/shots.json"]);
const files = [
  ...walkFiles(path.join(REPO_ROOT, "src"), (n) => /\.(astro|css|ts|js|mjs|svg|html|json)$/.test(n)),
  ...walkFiles(path.join(REPO_ROOT, "public"), (n) => /\.(svg|css|html|json|webmanifest)$/.test(n)),
]
  .map((abs) => ({ file: toRepoPath(abs), text: readFileSync(abs, "utf8") }))
  .filter((f) => !skipped.has(f.file));

const parsed = files.map((f) => ({ ...f, blocks: cssBlocks(f.text) }));
const stripped = new Set();
for (const f of parsed) for (const b of f.blocks) if (b.appearance.some((d) => d.value === "none")) for (const c of lastCompoundClasses(b.selector)) stripped.add(c);

const findings = [];
for (const { file, text, blocks } of parsed) {
  const line = lineLocator(text);
  for (const f of rawColours(text, { file })) findings.push({ file, ...f });
  if (file.endsWith(".css")) for (const f of unmeasured(text)) findings.push({ file, ...f });
  for (const a of appearanceIssues(text.replace(/\bclass=/g, "className="), blocks, stripped)) findings.push({ file, line: line(Math.min(a.index, text.length - 1)), rule: "appearance", message: a.message });
  for (const g of findGlyphs(text)) findings.push({ file, line: line(g.index), rule: "emoji-glyph", message: `${codePointLabel(g.codePoint)}: draw it as an SVG icon` });
}
for (const f of findings) console.log(formatFinding(f));
console.log(`token-lint: ${files.length} files, ${findings.length} violations`);
process.exit(findings.length ? 1 : 0);
