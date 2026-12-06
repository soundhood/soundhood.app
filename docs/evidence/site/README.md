# Pictures of the site

Taken by `tools/capture.mjs` in a real browser from the built site, whole pages, at 1440 and 390 px wide,
with the site's real security headers. The app screenshots inside the pages come from soundhood/soundhood,
branch `feat/owner-round-1`, commit 294588552b5faac909343f417349b86c2c2f145d (version 0.3.10); which file
each one is: `src/data/copies.json`.

## step-2: the first preview

| Picture | What it shows |
|---|---|
| `home-1440.png`, `home-390.png` | Home |
| `download-1440.png`, `download-390.png` | Download as it is today: the app has no published release, so the page says the first one is coming |
| `download-sample-1440.png`, `download-sample-390.png` | Download as it will look with a release. The release in it is made up (version 0.0.0, `tools/fixtures/release-sample.json`); its buttons lead nowhere and it never reaches the real site |
| `download-windows-1440.png`, `download-windows-390.png` | Download as it will look once the Windows installer alone is published, with the real name and fingerprint of the 0.3.10 installer (`tools/fixtures/release-windows.json`). It is not published, so its button leads nowhere |
| `how-it-works-1440.png`, `how-it-works-390.png` | How it works |
| `support-1440.png`, `support-390.png` | Support. Built in step 2 because the preview asks for its picture |

In a picture of a whole page the strip at the right edge is the room kept for the scrollbar.

## step-3: the second preview

Every page, as it is today: `home`, `download`, `how-it-works`, `support`, `supporters`, `changelog`, `privacy`,
`legal` and `404`, each at 1440 and 390. Two more, as they will be once the Windows installer of 0.3.10 is
published: `download-windows` and `changelog-windows` (with the app's own changelog at the pinned commit).

## step-5: Download before the first release

The owner asked for the three cards of the canvas before the first release too. `download` is today's page:
each card with its install notes, "Comes with the first release" where its button will be. `download-windows`
and `download-sample` are the same page with a release, as in step 3. `support` checks that nothing else moved.

## step-8: each device sees its own

The owner asked for the app's pictures in the visitor's own format. Home and How it works at 1440 (a
desktop: the PC's windows, and on Home the window with the tablet and the phone), 834 (a tablet held
upright: the tablet layout) and 390 (a phone: the phone layout). A tablet held sideways, wider than
1023 px but with no pointer that hovers, gets the tablet's pictures too. Each size downloads only its
own pictures; the hidden ones get a blank picture written into the page. The phone's and the tablet's
pictures are the app's own visual suite at the pinned commit, its own tests, photographed with twice the
pixels so they stay sharp on those screens (`scripts/device-pictures.config.mjs`, in `design/devices/`);
the lyrics among them with a made-up song, by `scripts/lyrics-picture.spec.mjs`.

## step-9: on paper

A printed page reads dark on white. The ink is the darkest ground of the app (`--bg-0`); the paper is the
ground. What only moves or decorates stays off: the hood, the bar at the top, the pictures of the app on
Home. Buttons print as links, a link to another site prints its address, every answer of a list of
questions is shown, and a heading stays on the page of the words it introduces. The first page of Home,
How it works, Download and Changelog as Chrome prints them on A4 with its own margins: the page is then
718 px wide, so it has the phone's layout. Printed by Chrome from the built site; the changelog is the app's
own at version 0.3.11. On tablets the footer's three lists now sit under the name, wide enough for the
email address on one line.

## lighthouse

`tools/lighthouse.mjs`: one report per page and width, the middle one of three runs, without the pictures inside it. Measured on the
owner's PC against the built site with its real headers; the address is written as soundhood.app.
