# Soundhood website: design sources

These are the source files of the Claude Design canvas "Soundhood website" (2026-12-03). They are the
reference for the real site, not the site itself: they use the Design canvas's page format (`<x-dc>`,
`<helmet>`, a `data-dc-script` block, `dc-import`). Take the markup, the copy and `site.css` from them;
do not copy the canvas scaffolding.

- `site.css`: every style the pages use. Colour values mirror the app's `app/src/design/tokens.css`.
- `Main.dc.html`: Home. `Download.dc.html`, `Support.dc.html`, `HowItWorks.dc.html`: the other pages.
- `*Phone.dc.html`: wrappers that show the same page at 390 px; nothing of their own.

Images are referenced as `/_blob/<id>`. Each id is a real screenshot from the app repository, taken by
its visual suite on the fixture library; use the file, never a mock-up:

| id in the canvas | file in `C:\Dev\Soundhood` (branch the owner names) |
|---|---|
| `9722559bb4fc081ef95b6a2a2af755ac` | `tools/screenshot/__screenshots__/win32/1920x1080-playing.png` |
| `ea84b5c1dda4ab70837f62b90ca7cc0e` | `tools/screenshot/__screenshots__/win32/390x844-playing.png` |
| `06246664291eb4592029156032e12af0` | `tools/screenshot/__screenshots__/win32/1280x800-tracks.png` |
| `8f57ab2d7600132bf10a67e0df2d817e` | `tools/screenshot/__screenshots__/win32/1280x800-playlists.png` |
| `f98322bd3cd59ffcc771abf1897209c7` | `tools/screenshot/__screenshots__/win32/1280x800-equalizer.png` |
| `06130c9725c0c92495675ec902af7b12` | `tools/screenshot/__screenshots__/win32/390x844-playlists.png` |
| `984c85bacf0f7d578823db923bcac8cf` | `app/src/design/fonts/InterVariable.woff2` |
| `528b57732a209c68c2afcb6d13d5c89b` | `design/lyrics-playing.png` (in this folder): Playing on the PC in a narrow window, lyrics under the artwork, already cropped to the app's own frame; captured by the owner on his own library, not in the suite yet |

The site does not use `design/lyrics-playing.png` (it shows a real song) but `design/lyrics-placeholder.png`:
the same screen of the app with a made-up song, taken by `scripts/lyrics-picture.spec.mjs`.

Also available in the same folder, not yet used on a page: `1920x1080-equalizer.png`, `390x844-equalizer.png`,
`1280x800-settings.png`, `1280x800-cover-sheet.png`, `390x844-tracks.png`, `1280x800-onboarding.png`.

Canvas-only workarounds that the real site does NOT copy: the page root `.sh` is its own scroller
(`height: 100vh; overflow-y: auto`) with the scrollbar rules on `.sh::-webkit-scrollbar`, and the
scroll listener is on `.sh`; on the real site the document scrolls, the scrollbar rules go on the
document, and the listener is on `window`.
