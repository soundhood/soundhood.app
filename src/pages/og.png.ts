// The picture a shared link shows: the mark and the name on the canvas colour, drawn at build time.
// The letters are taken out of the bundled Inter as outlines, so no font has to be installed.
import type { APIRoute } from "astro";
import { readFileSync } from "node:fs";
import path from "node:path";
import * as fontkit from "fontkit";
import sharp from "sharp";
import { token } from "../data/tokens";

const WIDTH = 1200;
const HEIGHT = 630;
const SIZE = 132;
const MARK = 168;
const GAP = 40;

export const GET: APIRoute = async () => {
  const file = path.resolve("src/design/fonts/InterVariable.woff2");
  // Bold, at the optical size for large text.
  const font = (fontkit.create(readFileSync(file)) as any).getVariation({ wght: 700, opsz: 32 });
  const run = font.layout("Soundhood");
  const scale = SIZE / font.unitsPerEm;
  const tracking = -0.02 * font.unitsPerEm;
  let x = 0;
  let letters = "";
  run.glyphs.forEach((glyph: any, i: number) => {
    letters += `<path transform="translate(${x} 0)" d="${glyph.path.toSVG()}"/>`;
    x += run.positions[i].xAdvance + tracking;
  });
  const textWidth = (x - tracking) * scale;
  const left = (WIDTH - (MARK + GAP + textWidth)) / 2;
  const middle = HEIGHT / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="${token("--bg-0")}"/>
    <g transform="translate(${left} ${middle - MARK / 2}) scale(${MARK / 24})" fill="none" stroke="${token("--aqua")}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4.5 19.5V12a7.5 7.5 0 0 1 15 0v7.5"/><path d="M9 19.5v-5M12 19.5v-8.5M15 19.5v-3.5"/>
    </g>
    <g transform="translate(${left + MARK + GAP} ${middle + (font.capHeight * scale) / 2}) scale(${scale} ${-scale})" fill="${token("--fg-0")}">${letters}</g>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
