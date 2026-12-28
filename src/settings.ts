import { isLight } from "./colour.ts";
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
  /** Whether the chapters list is open beside a lesson. */
  chapters: boolean;
};

const KEY = "vimonkey.settings";
/** The CSS for a light and a dark computer. index.html reads it before the first paint. */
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
  chapters: true,
};

const byName = new Map(themes.map((theme) => [theme.name, theme]));

function load(): Settings {
  try {
    const saved = { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>) };
    const { colours, favourites } = saved;
    // These go into a style, so only real colours may pass.
    const usable = COLOURS.length === colours.length && colours.every((c) => /^#[0-9a-f]{6}$/.test(c));
    return {
      ...saved,
      custom: saved.custom && usable,
      colours: usable ? colours : [],
      // A theme can leave the list in a later version.
      favourites: favourites.filter((name) => byName.has(name)),
    };
  } catch {
    return DEFAULTS;
  }
}

let settings = load();
/** A theme that `random` picked. It is not saved. */
let drawn: string | null = null;
export const getSettings = () => settings;
export function setSettings(change: Partial<Settings>) {
  settings = { ...settings, ...change };
  localStorage.setItem(KEY, JSON.stringify(settings));
  if ("chapters" in change || "favourites" in change) return;
  drawn = null;
  showTheme();
}

/** Whether the computer is set to dark. */
export const system = () => window.matchMedia("(prefers-color-scheme: dark)");
const named = (name: string) => byName.get(name) ?? themes[0]!;
const own = (): Theme => ({ name: "custom", light: isLight(settings.colours[0]!), colours: settings.colours });
/** The themes for a light and a dark computer. */
const pair = (): [Theme, Theme] => {
  if (settings.auto && !drawn) return [named(settings.light), named(settings.dark)];
  const one = drawn ? named(drawn) : settings.custom ? own() : named(settings.theme);
  return [one, one];
};
export const shownTheme = () => pair()[system().matches ? 1 : 0];

export function showTheme() {
  const theme = shownTheme();
  document.documentElement.style.cssText = cssOf(theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.colours[0]!);
  if (!drawn) localStorage.setItem(PAINT, JSON.stringify(pair().map(cssOf)));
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
  drawn = pool[Math.floor(Math.random() * pool.length)]?.name ?? drawn;
  showTheme();
}
