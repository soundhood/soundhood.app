#!/usr/bin/env node
// Every copied file is still the copy that was made: nothing edited by hand, nothing missing, and
// no picture on the site that is not in the list. When the app's repository is beside this one, the
// originals are read again at the pinned commit and compared too.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { APP_COMMIT, SITE_ROOT, appFile, appRepoAvailable, readCopies, sha256 } from "../scripts/app-source.mjs";
import { toRepoPath, walkFiles } from "./lint/common.mjs";

const copies = readCopies();
const problems = [];
if (copies.app?.commit !== APP_COMMIT) problems.push(`src/data/copies.json was made from ${copies.app?.commit}, the scripts pin ${APP_COMMIT}: run the sync scripts`);

const here = appRepoAvailable();
for (const row of copies.files) {
  const abs = path.join(SITE_ROOT, row.file);
  if (!existsSync(abs)) {
    problems.push(`${row.file}: missing`);
    continue;
  }
  if (sha256(readFileSync(abs)) !== row.sha256) problems.push(`${row.file}: changed since it was copied`);
  if (row.from.startsWith("this repository: ")) {
    const own = path.join(SITE_ROOT, row.from.slice("this repository: ".length));
    if (existsSync(own) && sha256(readFileSync(own)) !== row.sourceSha256) problems.push(`${row.file}: its original changed`);
  } else if (here && sha256(appFile(row.from)) !== row.sourceSha256) {
    problems.push(`${row.file}: differs from ${row.from} at ${APP_COMMIT.slice(0, 7)}`);
  }
}

// Every picture, font and drawing that can reach a page must be a listed copy.
const listed = new Set(copies.files.map((r) => r.file));
const media = /\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp4|webm)$/i;
for (const dir of ["public", "src"]) {
  for (const abs of walkFiles(path.join(SITE_ROOT, dir), (n) => media.test(n))) {
    const file = toRepoPath(abs);
    if (!listed.has(file)) problems.push(`${file}: not a listed copy`);
  }
}
for (const p of problems) console.log(`copies-check: ${p}`);
console.log(`copies-check: ${copies.files.length} copies of ${APP_COMMIT.slice(0, 7)}, ${here ? "compared with the app's repository" : "the app's repository is not here, fingerprints only"}, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
