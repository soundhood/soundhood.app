// The picture a shared link shows: the mark over the name, on the canvas colour, drawn at build time.
// The letters are taken out of the bundled Inter as outlines, so no font has to be installed.
//
// It is 1200 by 630, the shape X, LinkedIn, Facebook and Slack show, and everything stands in the middle
// square: WhatsApp and other small previews cut that square out, and then the whole mark and name show.
import type { APIRoute } from "astro";
import { readFileSync } from "node:fs";
import path from "node:path";
import * as fontkit from "fontkit";
import sharp from "sharp";
import { token } from "../data/tokens";

const WIDTH = 1200;
const HEIGHT = 630;
/** The square in the middle that small previews keep, and the room left at its edges. */
const SQUARE = HEIGHT;
const MARGIN = 70;
const MARK = 250;
const GAP = 44;
const MAX_TEXT = 112;

export const GET: APIRoute = async () => {
  const file = path.resolve("src/design/fonts/InterVariable.woff2");
  // Bold, at the optical size for large text.
  const font = (fontkit.create(readFileSync(file)) as any).getVariation({ wght: 700, opsz: 32 });
  const run = font.layout("Soundhood");
  const tracking = -0.02 * font.unitsPerEm;
  let x = 0;
  let letters = "";
  run.glyphs.forEach((glyph: any, i: number) => {
    letters += `<path transform="translate(${x} 0)" d="${glyph.path.toSVG()}"/>`;
    x += run.positions[i].xAdvance + tracking;
  });
  const width = x - tracking;
  // As large as it may be, but never wider than the square leaves room for.
  const scale = Math.min(MAX_TEXT / font.unitsPerEm, (SQUARE - 2 * MARGIN) / width);
  const textWidth = width * scale;
  const capHeight = font.capHeight * scale;
  const top = (HEIGHT - (MARK + GAP + capHeight)) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="${token("--bg-0")}"/>
    <g transform="translate(${(WIDTH - MARK) / 2} ${top}) scale(${MARK / 24})" fill="none" stroke="${token("--aqua")}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4.5 19.5V12a7.5 7.5 0 0 1 15 0v7.5"/><path d="M9 19.5v-5M12 19.5v-8.5M15 19.5v-3.5"/>
    </g>
    <g transform="translate(${(WIDTH - textWidth) / 2} ${top + MARK + GAP + capHeight}) scale(${scale} ${-scale})" fill="${token("--fg-0")}">${letters}</g>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
