#!/usr/bin/env node
// The words on the built pages: the strings that must never appear, the tone, "planned" only beside
// what is planned, lookups never without their switch, YouTube named at most once a page.
//
// Two pages are told apart (docs/OPEN.md): Legal carries the app's own legal text, which has to name
// YouTube more than once, and Changelog shows the app's changelog as it is written over there. The
// trademark line at the foot of every page is the one allowed mention beside the example.
import { readFileSync } from "node:fs";
import path from "node:path";
import { SITE_ROOT, appFiles, appRepoAvailable, readCopies } from "../scripts/app-source.mjs";
import { toRepoPath, walkFiles } from "./lint/common.mjs";
import { BANNED, copyProblems, youtubeCount } from "./lint/copy.mjs";
import { attr, find, pageTree, textOf } from "./lint/pages.mjs";

const TRADEMARK = "YouTube is a trademark of Google LLC.";
const licence = readCopies().app?.licence === true;
if (appRepoAvailable() && appFiles("LICENSE").length === 1 !== licence) {
  console.log("copy-lint: src/data/copies.json and the app disagree about LICENSE: run npm run sync:tokens");
  process.exit(1);
}

const problems = [];
const pages = walkFiles(path.join(SITE_ROOT, "dist"), (n) => n.endsWith(".html"));
for (const abs of pages) {
  const file = toRepoPath(abs);
  const html = readFileSync(abs, "utf8");
  const tree = pageTree(html);
  const quoted = (n) => attr(n, "data-from-app") !== undefined;
  for (const p of copyProblems(textOf(tree, quoted), { licence })) problems.push(`${file}: ${p}`);
  const text = textOf(tree, quoted).replace(TRADEMARK, "");
  const limit = file === "dist/legal/index.html" ? Infinity : 1;
  if (youtubeCount(text) > limit) problems.push(`${file}: YouTube is named ${youtubeCount(text)} times, once is the limit`);
  // The trademark line, word for word, on Legal.
  if (file === "dist/legal/index.html" && !textOf(tree).includes(TRADEMARK)) problems.push(`${file}: the trademark line is missing`);
  // Every page has one h1, a title and a description.
  if (!find(tree, (n) => n.tagName === "h1")) problems.push(`${file}: no h1`);
  for (const name of ["title"]) if (!find(tree, (n) => n.tagName === name)) problems.push(`${file}: no ${name}`);
  if (!find(tree, (n) => n.tagName === "meta" && attr(n, "name") === "description" && attr(n, "content"))) problems.push(`${file}: no description`);
}
// Everything else that is served as text: the rules about words hold there too, comments included.
for (const abs of walkFiles(path.join(SITE_ROOT, "dist"), (n) => /\.(css|js|txt|xml|svg|json)$/.test(n))) {
  const text = readFileSync(abs, "utf8");
  for (const [name, re] of BANNED) if (re.test(text)) problems.push(`${toRepoPath(abs)}: ${name}`);
}
// And in the pages' markup beyond their text: classes, ids, comments, addresses.
for (const abs of pages) {
  const html = readFileSync(abs, "utf8").replace(/<([a-z]+)[^>]*data-from-app[\s\S]*?<\/\1>/g, "");
  for (const [name, re] of BANNED) if (re.test(html)) problems.push(`${toRepoPath(abs)} (markup): ${name}`);
}

for (const p of [...new Set(problems)]) console.log(`copy-lint: ${p}`);
console.log(`copy-lint: ${pages.length} pages, ${new Set(problems).size} problems`);
process.exit(problems.length ? 1 : 0);
