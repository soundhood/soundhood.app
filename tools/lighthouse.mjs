#!/usr/bin/env node
// Lighthouse on the built pages, at 1440 and 390 px, with the real headers. Saves the reports under
// docs/evidence/site/lighthouse/ and fails below 100. Each page is measured three times and the middle one
// counts and is saved, as Lighthouse's own advice is: a busy machine makes a single run wobble. Run by hand.
//
//   node tools/lighthouse.mjs [home,download,...]
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { launch } from "chrome-launcher";
import lighthouse, { desktopConfig } from "lighthouse";
import { SITE_ROOT } from "../scripts/app-source.mjs";
import { serve } from "./serve.mjs";

const PATHS = { home: "/", download: "/download/", "how-it-works": "/how-it-works/", support: "/support/", supporters: "/supporters/", changelog: "/changelog/", privacy: "/privacy/", legal: "/legal/" };
const names = (process.argv[2] ?? "home,download,how-it-works,support").split(",");
const out = path.join(SITE_ROOT, "docs/evidence/site/lighthouse");
mkdirSync(out, { recursive: true });

const { url, close } = await serve();
const chrome = await launch({ chromeFlags: ["--headless=new", "--no-first-run", "--no-default-browser-check"] });
let below = 0;
for (const name of names) {
  for (const width of [1440, 390]) {
    const settings = { onlyCategories: ["performance", "accessibility", "best-practices", "seo"], output: "json" };
    const config =
      width === 1440
        ? { ...desktopConfig, settings: { ...desktopConfig.settings, ...settings, screenEmulation: { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false } } }
        : { extends: "lighthouse:default", settings: { ...settings, screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false } } };
    const runs = [];
    for (let i = 0; i < 3; i++) runs.push((await lighthouse(url + PATHS[name], { port: chrome.port, logLevel: "error" }, config)).lhr);
    runs.sort((a, b) => a.categories.performance.score - b.categories.performance.score);
    const lhr = runs[1];
    const three = runs.map((r) => Math.round(r.categories.performance.score * 100)).join(", ");
    // The report without the pictures of the page inside it, and without this machine's address.
    delete lhr.fullPageScreenshot;
    delete lhr.i18n;
    delete lhr.timing;
    for (const id of ["screenshot-thumbnails", "final-screenshot"]) delete lhr.audits[id];
    const text = JSON.stringify(lhr, null, 1).replaceAll(url, "https://soundhood.app");
    writeFileSync(path.join(out, `${name}-${width}.json`), text + "\n");
    const scores = Object.values(lhr.categories).map((c) => [c.title, Math.round(c.score * 100)]);
    if (scores.some(([, s]) => s < 100)) below++;
    console.log(`${name} at ${width}: ${scores.map(([t, s]) => `${t} ${s}`).join(", ")} (performance of the three runs: ${three})`);
    for (const c of Object.values(lhr.categories)) {
      for (const r of c.auditRefs) {
        const a = lhr.audits[r.id];
        if (a && r.weight > 0 && a.score !== null && a.score < 0.99) console.log(`      ${c.id}: ${a.title} (${a.score})${a.displayValue ? ` ${a.displayValue}` : ""}`);
      }
    }
  }
}
try {
  await chrome.kill();
} catch {
  // Windows may still hold a file of the throwaway profile; it is in the temp folder.
}
close();
console.log(below ? `lighthouse: ${below} pages below 100` : "lighthouse: every page at 100");
process.exit(below ? 1 : 0);
