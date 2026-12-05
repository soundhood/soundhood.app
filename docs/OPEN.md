# Open items

Everything about the site that is not verified or not decided, so no gap is hidden. An item leaves this
table when it is verified or decided.

## For the owner

| Item | Why open | Owner's? | Since |
|---|---|---|---|
| The lyrics picture is not in the app's suite | the app's fixture library has no song with an `.lrc`. The owner asked for a placeholder (3 December 2026): `scripts/lyrics-picture.spec.mjs` takes the app's own screen, in the app's own suite, with a made-up song. Once the suite has such a picture, `scripts/sync-shots.mjs` should copy that one | no | 2026-12-03 |
| MusicBrainz' votes and donations | the app's OPEN.md says of those votes (CC BY-NC-SA 3.0): "if Soundhood ever earns money, ask first". The site asks for donations. Whether donations count is not said anywhere | yes | 2026-12-03 |
| The app's public repository is at 0.2.1 | the site describes 0.3.10 from `feat/owner-round-1`, which is not on GitHub. Until it is, "Source", the owner's guide and the LICENSE a visitor finds there are the old ones, or missing | yes | 2026-12-03 |
| Download before the first release | the brief asked for a "first release coming" state without buttons; the owner chose (5 December 2026) to show the three cards with their notes, and "Comes with the first release" where each button will be | no | 2026-12-05 |
| The build hook is not saved in the app's repository | 0.3.11 was published on 5 December 2026 and the site was rebuilt by a push; the secret `SITE_DEPLOY_HOOK` is still missing, so the next release will not rebuild the site by itself (`docs/DEPLOY.md`, part 5) | yes | 2026-12-05 |
| The APK on the site is signed with a debug key | the owner chose to publish it (5 December 2026). A later change to a release key means people uninstall first, and lose the app's settings | yes | 2026-12-05 |
| The Powered by Netlify badge | Netlify adds its script to every page; the CSP blocks it, which leaves one error in the browser's console. It is switched off in the project's settings | yes | 2026-12-05 |
| The GitHub Sponsors and Ko-fi addresses | placeholders until both handles are confirmed (`src/data/site.ts`). Fees of 0% are the owner's statement; nothing in the app's repository says so | yes | 2026-12-03 |
| The order and the three things under "Where it goes" | the owner's own plan; the repository does not name it | yes | 2026-12-03 |
| The lowest Android version | `minSdk` is 24 (Android 7), but the app asks for file access only from Android 11 on (`MainActivity.kt`). The canvas said Android 10. The page names none | yes | 2026-12-03 |
| The lowest Windows version | nothing in the repository names one; the canvas said Windows 10. The page says what the repository says: it uses WebView2, built into Windows 11 | yes | 2026-12-03 |
| iPhone is called planned | the brief says so; the app's README says "iOS is deferred" | yes | 2026-12-03 |
| "Sponsor on GitHub" and "Tip on Ko-fi" on Home open the Support page | as on the canvas, where the same words on Support open the two sites. They could go straight there, or be one button to Support | yes | 2026-12-03 |
| A 404 from GitHub means no release | the brief says to use the fallback file then. A 404 is a clear answer, so the page shows no release instead of one it remembers, whose links would be dead. The fallback is for a busy or broken GitHub | yes | 2026-12-03 |
| How it works, "Read the owner's guide" | the guide begins with building the app and speaks to "the team"; the page says the first | yes | 2026-12-03 |
| The app's changelog has forbidden words | "Downloader" and "unlocked" (0.3.0, 0.3.1), and "A download that YouTube refuses" counts as one; it names YouTube 11 times and lists Proton Drive sync under 0.1.0. The Changelog page shows that file as it is and the lint passes over that part alone. All of it is public with the first release | yes | 2026-12-03 |
| A busy GitHub and the changelog | when it cannot be read, the page says so and links to GitHub; the next build shows it again | no | 2026-12-04 |
| LEGAL.md and the About group | LEGAL.md says About names every component; QuickJS and WebView2 are missing there. The page says "most of them" | yes | 2026-12-04 |
| How a supporter's name is taken off, and what the payment sites pass on | nobody has said yet; Privacy does not either | yes | 2026-12-04 |
| The changelog and the MIT licence on the public `main` | Legal says MIT and the Changelog page points at `main` until there is a release; `main` is at 0.2.1 and has no LICENSE file yet | yes | 2026-12-03 |
| A supporter's own link | the list of allowed places has no room for it, so the check allows exactly the addresses in `src/data/supporters.json`, on the Supporters page only | no | 2026-12-03 |
| The date on the Privacy page | 3 December 2026; to be changed by hand when the text changes | yes | 2026-12-03 |

## Where the site differs from the canvas

Facts first. The canvas said these, the app's repository does not:

| Canvas | Site | Why |
|---|---|---|
| "Tap a song and it plays" | "Double tap a song and it plays" | a tap only chooses since 0.3.3 |
| "Every edit can be undone" | "Every edit you make can be undone"; How it works names the exception | a link downloaded again writes over the song, with no Undo |
| "Both show first and ask" | and the switch for new downloads, which does not ask, is named | 0.3.4 |
| "if the site refuses the connection" | "some refusals by a video site" | other failures are not waited for (0.3.8) |
| Undo "byte for byte" | without those words | true for a clean-up, not for a tag edit (the app's OPEN.md) |
| "Nothing is imported into a database you cannot see" | the app's database is only a cache | there is one, outside the music folder |
| a file moved elsewhere: "the library follows" | "shows it at the next start or Rescan"; playlists follow only a move made in the app | nothing watches the folder yet |
| a playlist opens "in anything", "in another player" | "in any text editor" | its paths start at the music folder, many players will not find the songs |
| a real title and artist, always | "when the app is certain" | 0.3.7 |
| "nothing in the background and nothing fetched twice" | left out | a refused link tries again by itself; a link can be downloaded twice |
| "queue it for the PC to fetch later" | "queue it for later" | nothing travels between the devices today |
| "named the way the rest of your library is named" | left out | a fixed pattern; on the PC the helper needs ffmpeg, which is now said |
| year, genre and lyrics "a few seconds later, each with Undo" | about 11 seconds, with one Undo, and only what is certain | 0.3.4, and it has a switch of its own |
| "One library, two devices, your own Proton Drive in between", sync on "a sturdier plan" | "Two devices and your own Proton Drive. For now the phone only looks." | 0.3.6: nothing is copied |
| the bass: "quietly protects" | the sound is turned down a little; a very loud song may still crackle | 0.3.9 |
| the `.deb` depends on libmpv2 | left out | a plan for Phase 7, not true today |
| "Windows 10 or later", "Android 10 or later" | left out, see above | no such numbers in the repository |
| SHA-256 "of every file is on the release page" | how to check it; the value itself when the release says it | the workflow publishes no checksum file |
| "There is no paid tier", "unlock nothing" | "no paid version"; left out | forbidden words |
| the network is used for "a check you pressed, and nothing else"; "a sync you start" | "a button you pressed"; no sync | LEGAL names more than checks, and there is no sync |
| Support: card, PayPal, Stripe, "all of it reaches the project", the installer "stops triggering" the warning, "one de-Googled phone" | left out or said more carefully | not in the repository |
| "Your folders are the truth" | "Your files are the truth" | PROJECT.md: files are the truth, folders are storage |
| the Playing picture "with the queue", the song list "with playlist" | what the pictures show | no queue is open in it; the column is the folder |
| "See who already does" | "The list of supporters" | there is none yet |

The canvas has the trademark line in the footer of every page, so YouTube stands there besides the one
example. The brief allows one mention as the example; the lint counts everything but that line.

Then the design. `docs/DESIGN.md` of the app wins where it has a hard rule, a rule for motion, for focus or for
accessibility. Its sizes (type, spacing, buttons, badges, gutters, durations) are those of the app's
screens, so the site keeps the canvas's.

| Canvas | Site | Why |
|---|---|---|
| the reveal is as wide as 1440 px until the pointer comes | as wide as the window | at any other width the lit copy stood beside the mark; the script no longer writes `--bw` and `--bh` |
| the drift starts 760 px from the left | the same distance from the right edge, where the mark hangs | on a wide screen the light never reached the mark |
| dozens of ticks along the arc | one pulse | the brief says one; a stroke that does not scale breaks the dash up |
| the seventh disc is drawn but a style rule hides it | it shows | as its drawing says |
| animated width, padding, box-shadow | transforms and fades | DESIGN.md, Motion. The look is the same. The running pulses still move a dash, which DESIGN.md does not list; the brief asks for them |
| shadows under the frames | only under the phone that lies over the window | DESIGN.md: shadows only on what floats |
| icons drawn for the page, 1.6 and 1.8 px | the app's own where it has one, 1.5 px | DESIGN.md: one icon set |
| + and - signs as the question marker | an SVG | DESIGN.md: no characters as icons |
| an amber triangle on all three notes | on the Windows warning only | DESIGN.md: amber is for warnings |
| no focus ring, no press, small tap areas, no rules for less motion in places | all there | DESIGN.md, Accessibility |
| sizes in px | in rem | the text follows the reader's own text size |
| 40 px side margins in some sections on a phone, 20 in the others | 20 everywhere | an inline style beat the phone rule |
| three columns down to 721 px | two, then one | "Download for Windows" was cut |
| the hidden bar's knob sticks out by two pixels at the top | it is out of sight | found on a picture |
| a reading-progress line along the top bar | none | the bar hides while scrolling down, so the line was out of sight when it mattered; the owner had it taken out (5 December 2026), the page's scrollbar shows the same |
| the bar stays hidden after scrolling up slowly | it comes back | small steps now add up, and at the top it always shows |
| the pointer makes the browser measure the page four times a move | once | on a slowed processor the hero went from 31 to 87 frames a second |
| with large text the menu ran off the page | it wraps | the app's layout survives 130 % text |
| the footer's legal line right under the columns, 0 px | 40 px, as its stylesheet says | another rule beat it |
| headings tracked at -0.03 in the stylesheet, at -0.02 on screen | -0.02 | DESIGN.md |

## Not verified

| Item | Why open | Owner's? | Since |
|---|---|---|---|
| A single Lighthouse run can fall short | every page scores 100 in all four when the middle one of three runs counts (4 December 2026, `tools/lighthouse.mjs`); 47 of those 48 runs gave 100 for performance and one gave 97 (Home at 1440, the very first); earlier single runs on a busy PC gave 99 on a phone page | no | 2026-12-04 |
| The frame rate on a weak machine or a real phone | measured in Chrome with a strong graphics card: about 144 frames a second at rest (`tools/motion-check.mjs`); with the processor slowed to a quarter, 103 at rest, 87 under the pointer, 65 while scrolling. No real phone, no weak graphics card | yes | 2026-12-03 |
| Firefox and Safari | built for them (fallbacks for newer colour functions), tried in Chromium only | no | 2026-12-03 |
| The menu names in docs/DEPLOY.md | from Netlify's help pages, not tried; how GitHub gives Netlify one repository was not found there | yes | 2026-12-04 |
| A published release waking the site | the workflow in `site/hooks` and the build hook have not run yet | yes | 2026-12-04 |
| The headers on Netlify | tried with a local server that reads the same files; not on Netlify | yes | 2026-12-03 |
| Without JavaScript the reveal drifts | the brief says both that it drifts and that it then sits still; the drift is CSS, so it drifts | yes | 2026-12-03 |
