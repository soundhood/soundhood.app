// How design/lyrics-placeholder.png was made: the app's own Playing screen, in the app's own visual
// suite, with a song of its fixture library and made-up words. Nothing is drawn or retouched.
//
// To make it again: check the app out at the pinned commit (scripts/app-source.mjs), run `npm ci` in
// its app/ and tools/, copy this file to its tools/screenshot/, and there run
//   SOUNDHOOD_LYRICS_OUT=<file> npx playwright test --config screenshot/playwright.config.mjs lyrics-picture --project desktop-1280x800
import { expect, test } from "./harness.mjs";
import { openPlayer, openPlaylist, playSong } from "./ui.mjs";

const SONG = "Paper Bloom - Mira Velloux.mp3";
const WORDS = [
  "This is the first line of the song",
  "And this is the second",
  "Every line has a time of its own",
  "So the words follow along",
  "The line being sung is bright",
  "The others wait their turn",
  "Click a line to jump to it",
  "Scroll, and it lets you read",
  "Then it finds its place again",
  "The words live in a small file",
  "Right beside the song",
  "This song is made up",
  "And so are its words",
  "The app around them is real",
  "And this is what it looks like",
  "Near the end of the song",
  "One more line to go",
  "And this one is the last",
];

test("lyrics picture @desktop", { tag: "@desktop" }, async ({ app, page }) => {
  await page.setViewportSize({ width: 843, height: 1125 });
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
      configurable: true,
      get() { return this.__at ?? 0; },
      set(seconds) { this.__at = seconds; this.dispatchEvent(new Event("timeupdate")); },
    });
  });
  const lines = WORDS.map((text, i) => ({ time: 0.1 + i * 0.15, text }));
  await page.addInitScript(([song, own]) => Object.assign(window.__soundhoodMock.lyrics, { [song]: own }), [SONG, { kind: "timed", generated: false, lines }]);
  await app.open();
  await openPlaylist(page, "Late Night");
  await playSong(app, page, "Paper Bloom");
  await openPlayer(page);
  await app.settled("lyrics");
  const pane = page.locator(".LyricsPane-lines").filter({ visible: true });
  await expect(pane).toBeVisible();
  await page.evaluate(() => { document.querySelector("audio").currentTime = 0.62; }); // a line lights up to 0.15 s early
  await expect(pane.locator(".LyricsLine.is-current")).toHaveText(WORDS[4]);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: process.env.SOUNDHOOD_LYRICS_OUT, animations: "disabled", caret: "hide", scale: "css" });
});
