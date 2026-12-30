/** The fonts to pick from. The first is the site's own, and the others are in styles/fonts.css, by the same names. */
export const FONTS = [
  "roboto mono",
  "cascadia code",
  "commit mono",
  "fira code",
  "geist mono",
  "ibm plex mono",
  "inconsolata",
  "jetbrains mono",
  "opendyslexic",
  "oxygen mono",
  "source code pro",
  "victor mono",
] as const;
export type Font = (typeof FONTS)[number];

/** The name in the styles, which do not care about capitals. */
export const familyOf = (font: Font) => (font === FONTS[0] ? '"Roboto Mono Variable"' : `"${font}"`);
