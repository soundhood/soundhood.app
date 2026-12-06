#!/usr/bin/env node
// Pictures of the built pages for the owner: whole pages at 1440 and 390 px (and 834, a tablet, when
// asked), in a real browser with the real headers. Saved under docs/evidence/site/<step>/.
//
//   node tools/capture.mjs <step> [--dir dist] [--pages home,download] [--suffix -x] [--widths 1440,834,390]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SITE_ROOT } from "../scripts/app-source.mjs";
import { serve } from "./serve.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const step = args[0];
if (!step || step.startsWith("-")) {
  console.error("usage: node tools/capture.mjs <step> [--dir dist] [--pages home,download] [--suffix -x] [--widths 1440,834,390]");
  process.exit(2);
}
const dir = path.resolve(SITE_ROOT, option("--dir", "dist"));
const suffix = option("--suffix", "");
const PATHS = { home: "/", download: "/download/", "how-it-works": "/how-it-works/", support: "/support/", supporters: "/supporters/", changelog: "/changelog/", privacy: "/privacy/", legal: "/legal/", 404: "/no-such-page/" };
const pages = option("--pages", "home,download,how-it-works,support").split(",");
const widths = option("--widths", "1440,390").split(",").map(Number);
/** Below 1024 px the window is a touch screen: a phone, or a tablet held upright. */
const HEIGHTS = { 390: 844, 834: 1194 };
const out = path.join(SITE_ROOT, "docs/evidence/site", step);
mkdirSync(out, { recursive: true });

const { url, close } = await serve({ dir });
const browser = await chromium.launch();
let bad = 0;
for (const width of widths) {
  const touch = width < 1024;
  const context = await browser.newContext({ viewport: { width, height: HEIGHTS[width] ?? 900 }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch, colorScheme: "dark" });
  for (const name of pages) {
    const page = await context.newPage();
    const problems = [];
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(String(e)));
    page.on("requestfailed", (r) => problems.push(`failed: ${r.url()}`));
    page.on("response", (r) => r.status() >= 400 && !r.url().includes("no-such-page") && problems.push(`${r.status()}: ${r.url()}`));
    await page.goto(url + PATHS[name], { waitUntil: "load" });
    // Every picture, also the ones below the fold.
    await page.evaluate(async () => {
      // The parts below the window are laid out late; a picture of the whole page needs them now.
      for (const part of document.querySelectorAll(".section, .section-tight, .section-open, .band, .footer")) part.style.contentVisibility = "visible";
      for (const img of document.images) img.loading = "eager";
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
      await document.fonts.ready;
    });
    await page.waitForTimeout(1200);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (wide > 0) problems.push(`the page scrolls sideways by ${wide} px`);
    await page.screenshot({ path: path.join(out, `${name}${suffix}-${width}.png`), fullPage: true });
    if (name === "404") problems.splice(0, problems.length, ...problems.filter((p) => !/404/.test(p)));
    for (const p of problems) console.log(`capture: ${name} at ${width}: ${p}`);
    bad += problems.length;
    await page.close();
  }
  await context.close();
}
await browser.close();
close();
console.log(`capture: ${pages.length * widths.length} pictures in docs/evidence/site/${step}, ${bad} problems`);
process.exit(bad ? 1 : 0);
