import { isLight } from "./colour.ts";
import { familyOf, FONTS, type Font } from "./fonts.ts";
import { ESCAPES, KEYMAPS } from "./keys.ts";
import { COLOURS, cssOf, themes, type Theme } from "./themes.ts";

export const RANDOM = ["off", "on", "favourite", "light", "dark", "auto"] as const;
export type Settings = {
  /** The name of the picked theme. It stays while `custom` or `auto` shows another one. */
  theme: string;
  custom: boolean;
  /** The reader's own theme, in the order of `COLOURS`. Empty until they make one. */
  colours: string[];
  favourites: string[];
  /** Follow the computer: `light` by day and `dark` by night, or whatever it is set to. */
  auto: boolean;
  light: string;
  dark: string;
  random: (typeof RANDOM)[number];
  /** The theme that `random` picked last. Any other choice of theme ends it. */
  drawn: string | null;
  font: Font;
  /** Whether the chapters list is open beside a lesson. */
  chapters: boolean;
  /** What leaves Insert mode in the Vim exercises. */
  esc: (typeof ESCAPES)[number];
  /** The `keys` of each of `KEYMAPS` that is on. */
  keymaps: string[];
};
/** The settings that leave the theme as it is. */
const NOT_THEME: (keyof Settings)[] = ["favourites", "font", "chapters", "esc", "keymaps"];

const KEY = "vimonkey.settings";
/** The CSS of the theme and the font, for a light and a dark computer. index.html reads it before the first paint. */
const PAINT = "vimonkey.paint";
const DEFAULTS: Settings = {
  theme: themes[0]!.name,
  custom: false,
  colours: [],
  favourites: [],
  auto: false,
  light: "catppuccin latte",
  dark: themes[0]!.name,
  random: "off",
  drawn: null,
  font: FONTS[0],
  chapters: true,
  esc: "esc",
  keymaps: [],
};

const byName = new Map(themes.map((theme) => [theme.name, theme]));

function load(): Settings {
  try {
    // The site's own theme had the site's first name.
    const text = (localStorage.getItem(KEY) ?? "{}").replaceAll('"vimonkey"', '"vi-monkey"');
    const saved = { ...DEFAULTS, ...(JSON.parse(text) as Partial<Settings>) };
    const { colours, favourites, keymaps } = saved;
    // These go into a style, so only real colours may pass.
    const usable = COLOURS.length === colours.length && colours.every((c) => /^#[0-9a-f]{6}$/.test(c));
    return {
      ...saved,
      custom: saved.custom && usable,
      colours: usable ? colours : [],
      // A theme can leave the list in a later version.
      favourites: favourites.filter((name) => byName.has(name)),
      drawn: byName.has(saved.drawn ?? "") ? saved.drawn : null,
      font: FONTS.find((font) => font === saved.font) ?? DEFAULTS.font,
      esc: ESCAPES.find((keys) => keys === saved.esc) ?? DEFAULTS.esc,
      keymaps: KEYMAPS.map(({ keys }) => keys).filter((keys) => keymaps.includes(keys)),
    };
  } catch {
    return DEFAULTS;
  }
}

let settings = load();
export const getSettings = () => settings;
export function setSettings(change: Partial<Settings>) {
  const sameTheme = NOT_THEME.some((key) => key in change);
  settings = { ...settings, ...(!sameTheme && { drawn: null }), ...change };
  localStorage.setItem(KEY, JSON.stringify(settings));
  if (!sameTheme || "font" in change) showTheme();
}

/** Whether the computer is set to dark. */
export const system = () => window.matchMedia("(prefers-color-scheme: dark)");
const named = (name: string) => byName.get(name) ?? themes[0]!;
const own = (): Theme => ({ name: "custom", light: isLight(settings.colours[0]!), colours: settings.colours });
/** The themes for a light and a dark computer. */
const pair = (): [Theme, Theme] => {
  const { drawn } = settings;
  if (settings.auto && !drawn) return [named(settings.light), named(settings.dark)];
  const one = drawn ? named(drawn) : settings.custom ? own() : named(settings.theme);
  return [one, one];
};
export const shownTheme = () => pair()[system().matches ? 1 : 0];

/** The logo for the browser's tab, in the theme's colours. Without the app, the tab shows public/logo.svg. */
const icon = (theme: Theme) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" style="${cssOf(theme)};color:var(--accent)"><rect width="32" height="32" rx="7" fill="var(--bg)"/><g transform="translate(2.4 2.4) scale(.85)">${document.querySelector(".brand svg")?.innerHTML}</g></svg>`,
  )}`;

const paint = (theme: Theme) => `${cssOf(theme)};--font:${familyOf(settings.font)}`;

export function showTheme() {
  const theme = shownTheme();
  document.documentElement.style.cssText = paint(theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.colours[0]!);
  document.querySelector('link[rel="icon"][type="image/svg+xml"]')?.setAttribute("href", icon(theme));
  localStorage.setItem(PAINT, JSON.stringify(pair().map(paint)));
}

/** Shows the saved theme, and keeps up when the computer turns light or dark. */
export function startThemes() {
  showTheme();
  system().addEventListener("change", showTheme);
}

/** Another theme after a lesson, a review or a run, if the reader asked for that. */
export function drawTheme() {
  const { random, favourites } = settings;
  if (random === "off") return;
  const kind = random === "auto" ? (system().matches ? "dark" : "light") : random;
  const now = shownTheme().name;
  const pool = themes.filter(
    ({ name, light }) =>
      name !== now &&
      (kind === "on" || (kind === "favourite" ? favourites.includes(name) : light === (kind === "light"))),
  );
  setSettings({ drawn: pool[Math.floor(Math.random() * pool.length)]?.name ?? settings.drawn });
}
