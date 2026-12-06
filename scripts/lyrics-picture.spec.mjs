// How the lyrics pictures in design/ were made: the app's own Playing screen, in the app's own visual
// suite, with a song of its fixture library and made-up words. Nothing is drawn or retouched.
// design/lyrics-placeholder.png is the PC in a narrow window, design/lyrics-placeholder-phone.png and
// design/lyrics-placeholder-tablet.png the suite's phone (390 by 844) and tablet (834 by 1194), with
// twice the pixels (scripts/device-pictures.config.mjs).
//
// To make them again: check the app out at the pinned commit (scripts/app-source.mjs), run `npm ci` in
// its app/ and tools/, copy this file to its tools/screenshot/, and there run, for the PC,
//   SOUNDHOOD_LYRICS_OUT=<folder> npx playwright test --config screenshot/playwright.config.mjs lyrics-picture --project desktop-1280x800
// and for the phone and the tablet the command in scripts/device-pictures.config.mjs.
import path from "node:path";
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
const NAMES = { "desktop-1280x800": "lyrics-placeholder.png", "phone-390x844": "lyrics-placeholder-phone.png", "tablet-834x1194": "lyrics-placeholder-tablet.png" };

test("lyrics picture @desktop @phone", { tag: ["@desktop", "@phone"] }, async ({ app, page }, info) => {
  const name = NAMES[info.project.name];
  test.skip(!name, "not one of the three sizes");
  // The PC in a narrow window, so the lyrics stand under the artwork; the phone and the tablet as the suite has them.
  if (info.project.name.startsWith("desktop")) await page.setViewportSize({ width: 843, height: 1125 });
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
  // Where the lyrics have no column of their own, the Lyrics button puts them in the artwork's place.
  const button = page.locator(".FullPlayer").getByRole("button", { name: "Lyrics", exact: true });
  if (await button.isVisible()) await button.click();
  const pane = page.locator(".LyricsPane-lines").filter({ visible: true });
  await expect(pane).toBeVisible();
  await page.evaluate(() => { document.querySelector("audio").currentTime = 0.62; }); // a line lights up to 0.15 s early
  await expect(pane.locator(".LyricsLine.is-current")).toHaveText(WORDS[4]);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(process.env.SOUNDHOOD_LYRICS_OUT, name), animations: "disabled", caret: "hide", scale: "device" });
});
