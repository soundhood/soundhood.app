#!/usr/bin/env node
// How the pages behave in a real browser: the hero's frame rate at rest, under the pointer and while
// scrolling; the script's effects; the page with JavaScript off; less motion; the keyboard.
// Needs a build. Run by hand, not in CI: a machine without a graphics card cannot measure frames.
//
//   node tools/motion-check.mjs
import { chromium } from "playwright";
import { serve } from "./serve.mjs";

const { url, close } = await serve();
const results = [];
const note = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`);
};

// The installed Chrome, with an empty profile of its own: it draws with the graphics card.
const browser = await chromium.launch({ channel: process.env.SOUNDHOOD_BROWSER ?? "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });

async function frames(page, ms, during = async () => {}) {
  const measured = page.evaluate(
    (time) =>
      new Promise((done) => {
        const at = [];
        const start = performance.now();
        const tick = (t) => {
          at.push(t);
          if (t - start < time) requestAnimationFrame(tick);
          else done(at.slice(1).map((v, i) => v - at[i]));
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
  await during();
  const gaps = (await measured).filter((g) => g > 0);
  const sum = gaps.reduce((a, b) => a + b, 0);
  const late = gaps.filter((g) => g > 25).length;
  return { fps: 1000 / (sum / gaps.length), late, of: gaps.length, worst: Math.max(...gaps) };
}
const tell = (f) => `${f.fps.toFixed(1)} frames a second, ${f.late} of ${f.of} late, longest ${f.worst.toFixed(0)} ms`;

// Frame rate.
for (const [name, width, height] of [["desktop", 1440, 900], ["phone width", 390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`${url}/`, { waitUntil: "load" });
  if (name === "desktop") {
    const gpu = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl");
      const x = gl?.getExtension("WEBGL_debug_renderer_info");
      return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : "none";
    });
    console.log(`      drawn by: ${gpu}`);
  }
  await page.waitForTimeout(1500);
  let f = await frames(page, 4000);
  note(`${name}, at rest`, f.fps > 57 && f.late <= f.of * 0.02, tell(f));
  f = await frames(page, 4000, async () => {
    for (let i = 0; i < 160; i++) await page.mouse.move(width * (0.5 + 0.4 * Math.cos(i / 12)), 300 + 160 * Math.sin(i / 9));
  });
  note(`${name}, under the pointer`, f.fps > 57 && f.late <= f.of * 0.03, tell(f));
  f = await frames(page, 4000, async () => {
    for (let i = 0; i < 60; i++) {
      await page.mouse.wheel(0, i < 30 ? 120 : -120);
      await page.waitForTimeout(30);
    }
  });
  note(`${name}, while scrolling`, f.fps > 55 && f.late <= f.of * 0.05, tell(f));
  await page.close();
}

// What the script does.
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${url}/`, { waitUntil: "load" });
  const style = (name) => page.evaluate((n) => document.querySelector(".hoodbg").style.getPropertyValue(n), name);
  const rate = () => page.evaluate(() => Math.max(...[...document.querySelectorAll(".disc,.disc-spin")].flatMap((d) => d.getAnimations().map((a) => a.playbackRate))));
  note("the discs turn at their own pace", (await rate()) === 1, `rate ${await rate()}`);
  const x = await page.evaluate(() => { const b = document.querySelector(".hood-base .bar-1").getBoundingClientRect(); return b.left + b.width / 2; });
  await page.mouse.move(x - 300, 300);
  await page.mouse.move(x, 320);
  note("the pointer takes the spot", (await style("--k")) === "1" && parseFloat(await style("--px")) > 0, `--px ${await style("--px")}`);
  note("the bar under the pointer rises to 1.55", Math.abs(parseFloat(await style("--b1")) - 1.55) < 0.02, `--b1 ${await style("--b1")}`);
  note("a quick move pushes the discs", (await rate()) > 2, `rate ${(await rate()).toFixed(1)}`);
  await page.mouse.move(700, 5);
  await page.evaluate(() => document.querySelector(".hero").dispatchEvent(new PointerEvent("pointerleave")));
  note("letting go releases it", (await style("--k")) === "0" && (await style("--b1")) === "1.000");
  await page.waitForTimeout(3000);
  note("the discs settle", (await rate()) === 1, `rate ${await rate()}`);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(120);
  const top = () => page.evaluate(() => ({ cls: document.querySelector(".topbar").className }));
  let t = await top();
  note("scrolling down hides the bar", /is-hidden/.test(t.cls), JSON.stringify(t));
  note("scrolling pushes the discs, at most 16 times", (await rate()) > 1 && (await rate()) <= 16, `rate ${(await rate()).toFixed(1)}`);
  await page.mouse.wheel(0, -200);
  await page.waitForTimeout(120);
  t = await top();
  note("scrolling up brings the bar back", !/is-hidden/.test(t.cls));
  note("no errors", errors.length === 0, errors.join("; "));
  await page.close();
}

// The window changes with the page open: what drives the hood follows it, without a reload.
{
  const page = await browser.newPage({ viewport: { width: 700, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${url}/`, { waitUntil: "load" });
  const style = (name) => page.evaluate((n) => document.querySelector(".hoodbg").style.getPropertyValue(n), name);
  const rate = () => page.evaluate(() => Math.max(...[...document.querySelectorAll(".disc,.disc-spin")].flatMap((d) => d.getAnimations().map((a) => a.playbackRate))));
  const sweep = async () => {
    const x = await page.evaluate(() => { const b = document.querySelector(".hood-base .bar-1").getBoundingClientRect(); return b.left + b.width / 2; });
    await page.mouse.move(x - 300, 300);
    await page.mouse.move(x, 320);
    return x;
  };
  const letGo = () =>
    page
      .waitForFunction(() => { const s = document.querySelector(".hoodbg").style; return s.getPropertyValue("--k") === "0" && s.getPropertyValue("--b1") === "1.000"; }, null, { timeout: 2000 })
      .then(() => true, () => false);
  await sweep();
  note("phone width: the pointer moves nothing", (await style("--k")) === "", `--k ${await style("--k")}`);
  await page.setViewportSize({ width: 1440, height: 900 });
  const x = await sweep();
  note("widened past phone width: the pointer takes the spot", (await style("--k")) === "1" && Math.abs(parseFloat(await style("--b1")) - 1.55) < 0.02, `--k ${await style("--k")}, --b1 ${await style("--b1")}`);
  // The pointer stays over the hero, so no pointer event lets go: only the change of the window can.
  await page.mouse.move(x - 130, 320);
  await page.setViewportSize({ width: 720, height: 900 });
  note("narrowed to phone width, the pointer still over the hero: the spot and the bars are let go at once", await letGo(), `--k ${await style("--k")}, --b1 ${await style("--b1")}`);
  await sweep();
  note("narrowed: the pointer moves nothing", (await style("--k")) === "0");
  await page.evaluate(() => scrollTo(0, 260));
  await page.waitForTimeout(150);
  note("narrowed: the scroll position drives it", (await style("--k")) === "1", `--k ${await style("--k")}`);
  // That scroll plans to let go 900 ms later. Widening now hands the spot to the pointer, which keeps it.
  await page.setViewportSize({ width: 1440, height: 900 });
  await sweep();
  await page.waitForTimeout(1000);
  note("widened right after a scroll: the pointer keeps the spot", (await style("--k")) === "1" && parseFloat(await style("--b1")) > 1.02, `--k ${await style("--k")}, --b1 ${await style("--b1")}`);
  // A pointer position from before the narrowing does not count when the pointer drives again.
  await page.waitForTimeout(3000);
  await page.setViewportSize({ width: 700, height: 900 });
  await page.mouse.move(100, 320);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.mouse.move(102, 320);
  note("widened again: a small move gives the discs a small push", (await rate()) < 1.5, `rate ${(await rate()).toFixed(1)}`);
  note("no errors while the window changes", errors.length === 0, errors.join("; "));
  await page.close();
}

// Less motion asked for, and asked back, with the page open, as from the system's settings: no event
// reaches the page in between.
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${url}/`, { waitUntil: "load" });
  const style = (name) => page.evaluate((n) => document.querySelector(".hoodbg").style.getPropertyValue(n), name);
  const rate = () => page.evaluate(() => Math.max(...[...document.querySelectorAll(".disc,.disc-spin")].flatMap((d) => d.getAnimations().map((a) => a.playbackRate))));
  const sweep = async () => {
    const x = await page.evaluate(() => { const b = document.querySelector(".hood-base .bar-1").getBoundingClientRect(); return b.left + b.width / 2; });
    await page.mouse.move(x - 300, 300);
    await page.mouse.move(x, 320);
  };
  await sweep();
  note("before: the pointer takes the spot", (await style("--k")) === "1");
  await page.waitForTimeout(3000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(100);
  note("less motion asked for with the page open: the spot is let go at once", (await style("--k")) === "0", `--k ${await style("--k")}`);
  await sweep();
  note("less motion: the pointer moves nothing", (await style("--k")) === "0", `--k ${await style("--k")}`);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForTimeout(100);
  await sweep();
  note("asked back: the pointer takes the spot again", (await style("--k")) === "1", `--k ${await style("--k")}`);
  note("asked back: quick moves push the discs again", (await rate()) > 2, `rate ${(await rate()).toFixed(1)}`);
  await page.waitForTimeout(3000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(100);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForTimeout(100);
  await sweep();
  note("less motion on and off with no event between: quick moves still push the discs", (await rate()) > 2, `rate ${(await rate()).toFixed(1)}`);
  note("no errors while less motion changes", errors.length === 0, errors.join("; "));
  await page.close();
}

// A contrast theme turned on and off with the page open hides the hood and shows it again, which
// gives its discs new animations; a move while it is hidden finds none. The discs still answer after.
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${url}/`, { waitUntil: "load" });
  const rate = () => page.evaluate(() => Math.max(...[...document.querySelectorAll(".disc,.disc-spin")].flatMap((d) => d.getAnimations().map((a) => a.playbackRate))));
  const sweep = async () => {
    const x = await page.evaluate(() => { const b = document.querySelector(".hood-base .bar-1").getBoundingClientRect(); return b.left + b.width / 2; });
    await page.mouse.move(x - 300, 300);
    await page.mouse.move(x, 320);
  };
  await sweep();
  await page.waitForTimeout(3000);
  await page.emulateMedia({ forcedColors: "active" });
  await page.waitForTimeout(100);
  await page.mouse.move(200, 300);
  await page.mouse.move(260, 300);
  await page.emulateMedia({ forcedColors: "none" });
  await page.waitForTimeout(100);
  await sweep();
  note("forced colours on and off: quick moves still push the discs", (await rate()) > 2, `rate ${(await rate()).toFixed(1)}`);
  await page.close();
}

// The pointer turns coarse with the page open (a 2-in-1 taken off its keyboard): no page event comes,
// so only the change of (pointer: fine) can let go. Chrome's touch emulation changes it one way only.
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${url}/`, { waitUntil: "load" });
  const style = (name) => page.evaluate((n) => document.querySelector(".hoodbg").style.getPropertyValue(n), name);
  const x = await page.evaluate(() => { const b = document.querySelector(".hood-base .bar-1").getBoundingClientRect(); return b.left + b.width / 2; });
  await page.mouse.move(x - 300, 300);
  await page.mouse.move(x, 320);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  const letGo = await page
    .waitForFunction(() => { const s = document.querySelector(".hoodbg").style; return s.getPropertyValue("--k") === "0" && s.getPropertyValue("--b1") === "1.000"; }, null, { timeout: 3000 })
    .then(() => true, () => false);
  note("the pointer turns coarse, still over the hero: the spot and the bars are let go at once", letGo, `--k ${await style("--k")}, --b1 ${await style("--b1")}`);
  await page.close();
}

// Touch: the scroll position drives the hood.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`${url}/`, { waitUntil: "load" });
  const read = () => page.evaluate(() => { const s = document.querySelector(".hoodbg").style; return ["--k", "--px", "--py", "--b1", "--b2", "--b3"].map((n) => s.getPropertyValue(n)); });
  await page.evaluate(() => scrollTo(0, 260));
  await page.waitForTimeout(150);
  const moving = await read();
  note("touch: scrolling moves the spot and the bars", moving[0] === "1" && moving.slice(3).some((v) => parseFloat(v) > 1.02), moving.join(" "));
  // A tap ends with pointerup and pointerleave on the hero: the scroll keeps the spot until its own letting go.
  await page.touchscreen.tap(200, 100);
  await page.waitForTimeout(60);
  const tapped = await read();
  note("touch: a tap right after the scroll leaves the spot where it is", tapped[0] === "1" && page.url() === `${url}/`, tapped.join(" "));
  await page.waitForTimeout(1200);
  const rest = await read();
  note("touch: 900 ms later it is let go", rest[0] === "0" && rest.slice(3).every((v) => v === "1.000"), rest.join(" "));
  await context.close();
}

// Without JavaScript.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const page = await context.newPage();
  for (const p of ["/", "/download/", "/how-it-works/", "/support/"]) {
    await page.goto(url + p, { waitUntil: "load" });
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(200);
    const box = await page.locator(".topbar").boundingBox();
    note(`without JavaScript, ${p}: the bar stays`, box && Math.round(box.y) === 0);
  }
  await page.goto(`${url}/download/`);
  const first = page.locator(".faq details").first();
  await first.locator("summary").click();
  note("without JavaScript: a question opens", await first.locator("p").isVisible());
  await context.close();
}

// Less motion.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`${url}/`, { waitUntil: "load" });
  await page.mouse.move(900, 300);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(400);
  const left = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => a.animationName ?? a.transitionProperty));
  note("less motion: nothing moves by itself", left.length === 0, left.join(", "));
  note("less motion: the pointer moves nothing", (await page.evaluate(() => document.querySelector(".hoodbg").style.getPropertyValue("--k"))) === "");
  await context.close();
}

// The keyboard: every stop shows where it is, and the hidden bar comes back.
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${url}/`, { waitUntil: "load" });
  let missing = 0;
  let stops = 0;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const s = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const c = getComputedStyle(e); return { text: e.textContent.trim(), ring: c.outlineStyle !== "none" && parseFloat(c.outlineWidth) >= 2 }; });
    if (!s) break;
    stops++;
    if (!s.ring) { missing++; console.log(`      no ring: ${s.text}`); }
  }
  note("the keyboard: every stop has its ring", stops > 10 && missing === 0, `${stops} stops`);
  await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 1200); });
  await page.waitForTimeout(500);
  await page.locator(".navlinks a").first().focus();
  await page.keyboard.press("Tab");
  await page.waitForTimeout(600);
  const y = (await page.locator(".topbar").boundingBox()).y;
  note("the keyboard brings a hidden bar back", y === 0, `at ${y}`);
  await page.close();
}

await browser.close();
close();
const failed = results.filter((r) => !r).length;
console.log(`motion-check: ${results.length} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
