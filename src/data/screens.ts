// The three kinds of screen a visitor may have. A picture of the app is shown as the visitor's own
// device would show it: the PC's window on a desktop, the tablet layout on a tablet, the phone layout on
// a phone. A tablet held sideways is wider than 1023 px, so a wide screen without a pointer that can
// hover counts as a tablet too.
//
// A phone and a desktop are each one media query; a tablet is whatever is neither. So the three cover
// every screen exactly once, also at the fractional widths page zoom and display scaling give (a
// window of 720.5 px, or 1023.5), which two neighbouring whole-pixel ranges would both miss.
//
// OUTSIDE holds, for each kind, the query of every other screen: the picture made for that kind is
// hidden there (site.css, the .only-* rules) and given a blank picture (Shot.astro), so it is never
// downloaded. site.css repeats these queries; tools/lint/site.test.mjs keeps the two the same and
// checks that each screen is inside exactly one kind.
const PHONE = "(max-width: 720px)";
const DESKTOP = "(min-width: 1024px) and (hover: hover)";

export const OUTSIDE = {
  phone: `not all and ${PHONE}`,
  tablet: `${PHONE}, ${DESKTOP}`,
  desktop: `not all and ${DESKTOP}`,
} as const;

export type Screen = keyof typeof OUTSIDE;

/** A desktop, for the rules that lay out what only a desktop shows (the hero's three devices). */
export const DESKTOP_QUERY = DESKTOP;

/** A transparent picture of one pixel: what a hidden picture "loads", so that nothing is fetched. */
export const NOTHING = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
