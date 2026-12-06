#!/usr/bin/env node
// Copies the screenshots the pages show from the app's visual suite, and makes the WebP versions a
// browser downloads. The PNG originals are kept as they are. Nothing is drawn, cropped or retouched:
// a WebP is the whole picture, at its own size and at smaller ones.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { APP_COMMIT, SITE_ROOT, appFile, requireAppRepo, sha256, writeCopies } from "./app-source.mjs";

requireAppRepo();

const SUITE = "tools/screenshot/__screenshots__/win32";
/** The widths of a phone's picture (780 by 1688) and a tablet's (1668 by 2388) a browser may choose from. */
const PHONE = [780, 560, 390, 240];
const TABLET = [1668, 1200, 834, 600, 420];
/** name on the site, where it comes from, and the widths a browser may choose from. */
const SHOTS = [
  { name: "playing-pc", from: `${SUITE}/1920x1080-playing.png`, widths: [1920, 1360, 960, 680, 390] },
  { name: "tracks-pc", from: `${SUITE}/1280x800-tracks.png`, widths: [1280, 960, 680, 390] },
  { name: "playlists-pc", from: `${SUITE}/1280x800-playlists.png`, widths: [1280, 960, 680, 390] },
  { name: "equalizer-pc", from: `${SUITE}/1280x800-equalizer.png`, widths: [1280, 960, 680, 390] },
  // The same screens on a phone and a tablet, each shown to a visitor on one. The suite's own tests,
  // photographed with twice the pixels so they stay sharp there (scripts/device-pictures.config.mjs).
  ...["playing", "tracks", "playlists", "equalizer"].flatMap((screen) => [
    { name: `${screen}-phone`, from: `design/devices/390x844-${screen}.png`, own: true, widths: PHONE },
    { name: `${screen}-tablet`, from: `design/devices/834x1194-${screen}.png`, own: true, widths: TABLET },
  ]),
  // Not in the suite: the app's own screen with a made-up song, taken by scripts/lyrics-picture.spec.mjs.
  { name: "lyrics-pc", from: "design/lyrics-placeholder.png", own: true, widths: [843, 680, 440] },
  { name: "lyrics-phone", from: "design/lyrics-placeholder-phone.png", own: true, widths: PHONE },
  { name: "lyrics-tablet", from: "design/lyrics-placeholder-tablet.png", own: true, widths: TABLET },
];
const OUT = "public/shots";

rmSync(path.join(SITE_ROOT, OUT), { recursive: true, force: true });
mkdirSync(path.join(SITE_ROOT, OUT), { recursive: true });

const rows = [];
const index = {};
for (const shot of SHOTS) {
  const source = shot.own ? readFileSync(path.join(SITE_ROOT, shot.from)) : appFile(shot.from);
  const from = shot.own ? `this repository: ${shot.from}` : shot.from;
  const meta = await sharp(source).metadata();
  const png = `${OUT}/${shot.name}.png`;
  writeFileSync(path.join(SITE_ROOT, png), source);
  rows.push({ file: png, from, sourceSha256: sha256(source), sha256: sha256(source) });
  const webp = [];
  for (const width of shot.widths.filter((w) => w <= meta.width)) {
    const bytes = await sharp(source).resize({ width, withoutEnlargement: true, kernel: "lanczos3" }).webp({ quality: 86, effort: 6, smartSubsample: true }).toBuffer();
    const file = `${OUT}/${shot.name}-${width}.webp`;
    writeFileSync(path.join(SITE_ROOT, file), bytes);
    rows.push({ file, from, sourceSha256: sha256(source), sha256: sha256(bytes) });
    webp.push({ src: `/shots/${shot.name}-${width}.webp`, width });
  }
  index[shot.name] = { png: `/shots/${shot.name}.png`, width: meta.width, height: meta.height, webp, from };
}
writeFileSync(
  path.join(SITE_ROOT, "src/data/shots.json"),
  JSON.stringify({ about: "The pictures on the site. Written by scripts/sync-shots.mjs.", commit: APP_COMMIT, shots: index }, null, 2) + "\n",
);
writeCopies("shots", rows);
console.log(`sync-shots: ${SHOTS.length} pictures, ${rows.length} files, from ${APP_COMMIT.slice(0, 7)}`);
