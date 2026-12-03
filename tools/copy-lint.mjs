#!/usr/bin/env node
// The words on the built pages: the strings that must never appear, the tone, "planned" only beside
// what is planned, lookups never without their switch, no sync claim, YouTube at most once a page.
//
// Two pages are told apart (docs/OPEN.md): Legal carries the app's own legal text, which has to name
// YouTube more than once, and Changelog shows the app's changelog as it is written over there. Only on
// those two may a part be marked data-from-app, and the rules pass over that part alone. The trademark
// line at the foot of every page is the one allowed mention beside the example.
import { readFileSync } from "node:fs";
import path from "node:path";
import { SITE_ROOT, appFiles, appRepoAvailable, readCopies } from "../scripts/app-source.mjs";
import { toRepoPath, walkAll } from "./lint/common.mjs";
import { TONE, bannedIn, copyProblems, gluedWords, oneLine, youtubeCount } from "./lint/copy.mjs";
import { attr, attributeValues, cssContent, find, findAll, pageTree, textOf } from "./lint/pages.mjs";

const TRADEMARK = "YouTube is a trademark of Google LLC. Proton Drive is a trademark of Proton AG. Soundhood is not affiliated with or endorsed by either.";
const QUOTING = new Set(["dist/legal/index.html", "dist/changelog/index.html"]);
const licence = readCopies().app?.licence === true;
if (appRepoAvailable() && (appFiles("LICENSE").length === 1) !== licence) {
  console.log("copy-lint: src/data/copies.json and the app disagree about LICENSE: run npm run sync:tokens");
  process.exit(1);
}

const problems = [];
const files = walkAll(path.join(SITE_ROOT, "dist"));
const pages = files.filter((f) => f.endsWith(".html"));
for (const abs of pages) {
  const file = toRepoPath(abs);
  const html = readFileSync(abs, "utf8");
  const tree = pageTree(html);
  const marked = (n) => attr(n, "data-from-app") !== undefined;
  if (!QUOTING.has(file) && find(tree, marked)) problems.push(`${file}: data-from-app is only for Legal and Changelog`);
  const quoted = QUOTING.has(file) ? marked : () => false;
  const text = textOf(tree, quoted);
  for (const p of copyProblems(text, { licence })) problems.push(`${file}: ${p}`);
  const free = oneLine(text).replace(TRADEMARK, "");
  const limit = file === "dist/legal/index.html" ? Infinity : 1;
  if (youtubeCount(free) > limit) problems.push(`${file}: YouTube is named ${youtubeCount(free)} times, once is the limit`);
  if (!oneLine(textOf(tree)).includes(TRADEMARK)) problems.push(`${file}: the trademark line is missing`);
  if (!QUOTING.has(file) || file.includes("legal")) for (const g of gluedWords(html)) problems.push(`${file}: a missing space: ${g}`);
  // The markup beyond the text: classes, ids, comments, addresses, data.
  for (const value of attributeValues(tree, quoted)) for (const name of bannedIn(value)) problems.push(`${file} (markup): ${name}`);
  // One h1 with words in it, a title, a description.
  const h1 = findAll(tree, (n) => n.tagName === "h1");
  if (h1.length !== 1 || !textOf(h1[0])) problems.push(`${file}: there must be one h1 with words in it`);
  const head = find(tree, (n) => n.tagName === "head");
  const title = find(head, (n) => n.tagName === "title");
  if (!title || !textOf(title)) problems.push(`${file}: no title`);
  if (!find(head, (n) => n.tagName === "meta" && attr(n, "name") === "description" && attr(n, "content"))) problems.push(`${file}: no description`);
  if (find(tree, (n) => n.tagName === "meta" && /refresh/i.test(attr(n, "http-equiv") ?? ""))) problems.push(`${file}: a meta refresh`);
}
// Everything else that is served as text, comments included.
const BINARY = /\.(?:png|webp|woff2)$/i;
for (const abs of files.filter((f) => !f.endsWith(".html") && !BINARY.test(f))) {
  const file = toRepoPath(abs);
  const text = readFileSync(abs, "utf8");
  for (const name of bannedIn(text)) problems.push(`${file}: ${name}`);
  if (file.endsWith(".css")) {
    for (const s of cssContent(text)) {
      for (const [name, re] of TONE) if (re.test(s)) problems.push(`${file} (content): ${name}`);
      if (youtubeCount(s)) problems.push(`${file} (content): YouTube`);
    }
  }
}

for (const p of [...new Set(problems)]) console.log(`copy-lint: ${p}`);
console.log(`copy-lint: ${pages.length} pages, ${new Set(problems).size} problems`);
process.exit(problems.length ? 1 : 0);
