#!/usr/bin/env node
// Copies the design system from the app: tokens.css, the icon set, the brand SVGs, the Inter files
// and their licence. Run it after changing the pinned commit in app-source.mjs. The copies are never edited
// by hand (tools/copies-check.mjs fails when one is).
//
// It also makes one derived file: InterLatin.woff2, the same typeface cut down to the letters an
// English page needs. The full file is 340 KB and would hold up the first paint on a slow line; the
// browser still fetches the full file by itself when a page holds a letter outside the cut.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import subsetFont from "subset-font";
import { APP_COMMIT, SITE_ROOT, appFile, appFiles, requireAppRepo, sha256, writeCopies } from "./app-source.mjs";

requireAppRepo();

const rows = [];
const note = (from) =>
  `COPY, do not edit. From soundhood/soundhood, ${from}, commit ${APP_COMMIT}. Made by scripts/sync-tokens.mjs.`;

function put(file, from, source, bytes) {
  const abs = path.join(SITE_ROOT, file);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, bytes);
  rows.push({ file, from, sourceSha256: sha256(source), sha256: sha256(bytes) });
}
const lf = (bytes) => bytes.toString("utf8").replace(/\r\n/g, "\n");

// The tokens: the only file allowed to hold a raw colour.
const TOKENS = "app/src/design/tokens.css";
const tokens = appFile(TOKENS);
put("src/design/tokens.css", TOKENS, tokens, Buffer.from(`/* ${note(TOKENS)} */\n${lf(tokens)}`));

// The icon set: the site draws an icon of its own only where the app has none.
const ICONS = "app/src/design/icons/icons.ts";
put("src/design/icons.ts", ICONS, appFile(ICONS), Buffer.from(`// ${note(ICONS)}
${lf(appFile(ICONS))}`));

// The brand drawings.
for (const from of appFiles("app/src/design/brand/").filter((f) => f.endsWith(".svg"))) {
  const source = appFile(from);
  put(`src/design/brand/${path.posix.basename(from)}`, from, source, Buffer.from(`<!-- ${note(from)} -->\n${lf(source)}`));
}
const FAVICON = "app/src/design/brand/app-icon.svg";
put("public/favicon.svg", FAVICON, appFile(FAVICON), Buffer.from(`<!-- ${note(FAVICON)} -->\n${lf(appFile(FAVICON))}`));

// The typeface. A font file cannot carry a comment, so COPIES.md beside it does.
const FONTS = "app/src/design/fonts";
for (const name of ["InterVariable.woff2", "InterVariable-Italic.woff2", "OFL.txt"]) {
  const source = appFile(`${FONTS}/${name}`);
  put(`src/design/fonts/${name}`, `${FONTS}/${name}`, source, name.endsWith(".txt") ? Buffer.from(lf(source)) : source);
}
// Basic Latin and Latin-1 without the control characters, plus the typographic quotes, the bullet,
// the ellipsis, the euro sign and the minus sign. The same list is the unicode-range in site.css.
const CUT = [[0x20, 0x7e], [0xa0, 0xff], [0x2018, 0x201e], [0x2022, 0x2022], [0x2026, 0x2026], [0x20ac, 0x20ac], [0x2212, 0x2212]];
let letters = "";
for (const [lo, hi] of CUT) for (let c = lo; c <= hi; c++) letters += String.fromCodePoint(c);
const full = appFile(`${FONTS}/InterVariable.woff2`);
const cut = await subsetFont(full, letters, { targetFormat: "woff2", variationAxes: { wght: { min: 400, max: 700, default: 400 } } });
put("src/design/fonts/InterLatin.woff2", `${FONTS}/InterVariable.woff2`, full, cut);

writeFileSync(
  path.join(SITE_ROOT, "src/design/fonts/COPIES.md"),
  `# Copies

The files in this folder are copies, do not edit them. They come from soundhood/soundhood,
\`${FONTS}/\`, commit ${APP_COMMIT}, and are made by \`scripts/sync-tokens.mjs\`.

\`InterLatin.woff2\` is made from \`InterVariable.woff2\`: the same letters, cut down to what an English
page needs and to the weights 400 to 700. Inter is under the SIL Open Font License (\`OFL.txt\`).
`,
);

writeCopies("tokens", rows);
for (const r of rows) console.log(`sync-tokens: ${r.file}`);
console.log(`sync-tokens: ${rows.length} files from ${APP_COMMIT.slice(0, 7)}; InterLatin.woff2 is ${Math.round(cut.length / 1024)} KB of ${Math.round(full.length / 1024)} KB`);
