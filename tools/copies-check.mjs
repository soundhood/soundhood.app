#!/usr/bin/env node
// Every copied file is still the copy that was made: nothing edited by hand, nothing missing, and
// no picture on the site that is not in the list. When the app's repository is beside this one, the
// originals are read again at the pinned commit and compared too.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { APP_COMMIT, PICTURES_COMMIT, SITE_ROOT, appFile, appRepoAvailable, readCopies, sha256 } from "../scripts/app-source.mjs";
import { toRepoPath, walkFiles } from "./lint/common.mjs";

const copies = readCopies();
const problems = [];
if (copies.app?.commit !== APP_COMMIT) problems.push(`src/data/copies.json was made from ${copies.app?.commit}, the scripts pin ${APP_COMMIT}: run the sync scripts`);
// The pictures taken here (design/devices/, the lyrics pictures) belong to one app commit too.
if (PICTURES_COMMIT !== APP_COMMIT) problems.push(`design/devices/ and the lyrics pictures were taken at ${PICTURES_COMMIT.slice(0, 7)}, the scripts pin ${APP_COMMIT.slice(0, 7)}: take them again (scripts/device-pictures.config.mjs) and set PICTURES_COMMIT`);

const here = appRepoAvailable();
for (const row of copies.files) {
  const abs = path.join(SITE_ROOT, row.file);
  if (!existsSync(abs)) {
    problems.push(`${row.file}: missing`);
    continue;
  }
  const bytes = readFileSync(abs);
  if (sha256(bytes) !== row.sha256) problems.push(`${row.file}: changed since it was copied`);
  // The copy and its original are tied together: a file taken as it is has the original's fingerprint,
  // a text copy has it once the note on its first line is gone. Made files (.webp, the cut font) are not.
  if (/\.(?:css|svg|ts)$/.test(row.file)) {
    if (sha256(Buffer.from(bytes.toString("utf8").replace(/^[^\n]*\n/, ""))) !== row.sourceSha256) problems.push(`${row.file}: more than the note on its first line differs from the original`);
  } else if (!/\.webp$|InterLatin\.woff2$/.test(row.file) && row.sha256 !== row.sourceSha256) problems.push(`${row.file}: not the same as its original`);
  if (row.from.startsWith("this repository: ")) {
    const own = path.join(SITE_ROOT, row.from.slice("this repository: ".length));
    if (!existsSync(own)) problems.push(`${row.file}: its original ${row.from.slice("this repository: ".length)} is missing`);
    else if (sha256(readFileSync(own)) !== row.sourceSha256) problems.push(`${row.file}: its original changed`);
  } else if (here && sha256(appFile(row.from)) !== row.sourceSha256) {
    problems.push(`${row.file}: differs from ${row.from} at ${APP_COMMIT.slice(0, 7)}`);
  }
}

// The files the design system cannot do without.
for (const file of ["src/design/tokens.css", "src/design/icons.ts", "src/design/fonts/InterVariable.woff2", "src/design/fonts/InterLatin.woff2", "public/favicon.svg"]) {
  if (!copies.files.some((r) => r.file === file)) problems.push(`${file}: no longer in the list`);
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
