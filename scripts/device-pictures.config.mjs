// How the phone and tablet pictures in design/devices/ were made: the app's own visual suite, its own
// tests and fixture library, at the pinned commit, only photographed at twice the pixels, so they stay
// sharp on a phone's or a tablet's screen. The suite's own baselines are taken at one pixel per CSS
// pixel; those are the PC's pictures on the site. Nothing is drawn or retouched.
//
// To make them again: check the app out at the pinned commit (scripts/app-source.mjs), run `npm ci` in
// its app/ and tools/, copy this file and lyrics-picture.spec.mjs to its tools/screenshot/, and there run
//   SOUNDHOOD_SITE_OUT=<folder> SOUNDHOOD_LYRICS_OUT=<folder> npx playwright test --config screenshot/device-pictures.config.mjs screens.spec equalizer.spec lyrics-picture -g "screens.*(playlists|tracks|playing)$|looks as designed|lyrics picture"
// The pictures come out as <width>x<height>-<screen>.png, as the suite names them, and the lyrics as
// lyrics-placeholder-phone.png and -tablet.png.
import base from "./playwright.config.mjs";

const OUT = process.env.SOUNDHOOD_SITE_OUT;
if (!OUT) throw new Error("device-pictures: set SOUNDHOOD_SITE_OUT to the folder for the pictures");

export default {
  ...base,
  snapshotPathTemplate: `${OUT.replace(/\\/g, "/")}/{arg}{ext}`,
  updateSnapshots: "all",
  expect: { ...base.expect, toHaveScreenshot: { ...base.expect.toHaveScreenshot, scale: "device" } },
  use: { ...base.use, deviceScaleFactor: 2 },
  projects: base.projects.filter((p) => ["phone-390x844", "tablet-834x1194"].includes(p.name)),
};
