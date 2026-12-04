# soundhood.app

The website of [Soundhood](https://github.com/soundhood/soundhood), a local-first music player. Eight
static pages, built with Astro, served by Netlify. No accounts, no database, no analytics, no cookies,
nothing loaded from another site.

## Run it

```powershell
npm ci
npm run dev      # the site while you edit it
npm run check    # every check, then the build; the same as in CI
npm run serve    # the built site with its real headers, on http://localhost:4321
```

## Where things are

- `src/pages/`: one file per page. `src/components/` and `src/layouts/`: what they share.
- `src/styles/`: the look. `hood.css` holds what moves. Colours come only from `src/design/tokens.css`.
- `src/scripts/hood.js`: the one script of the site. After a change: `npm run sync:script`.
- `src/design/` and `public/shots/`: copies from the app, at the commit pinned in
  `scripts/app-source.mjs`. Never edited by hand: change the pin and run `npm run sync:tokens` and
  `npm run sync:shots`.
- `src/data/release.ts`: the latest published release, read from GitHub while building.
- `design/`: the approved design (a Claude Design canvas), for reference.
- `docs/DEPLOY.md`: putting the site online, for someone who does not code.
- `docs/OPEN.md`: what is not verified or not decided. `docs/evidence/site/`: pictures of the pages.
- `tools/`: the lints. Every one of them runs in `npm run check`.
