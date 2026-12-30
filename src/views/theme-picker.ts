import { el } from "../dom.ts";
import { getSettings, shownTheme } from "../settings.ts";
import { COLOURS, cssOf, themes, type Theme } from "../themes.ts";
import type { Controls } from "./setting-controls.ts";

const COLOUR_NAMES: Record<(typeof COLOURS)[number], string> = {
  bg: "background",
  "bg-deep": "panels",
  text: "text",
  dim: "quiet text",
  line: "lines",
  accent: "accent",
  error: "errors",
  "code-keyword": "keywords",
  "code-string": "strings",
  "code-number": "numbers",
  "code-call": "functions",
  "code-punct": "punctuation",
  teal: "types",
};

const star = () => {
  const box = el("span", { "aria-hidden": "true" });
  box.innerHTML =
    '<svg viewBox="0 0 16 16" width="16" height="16" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="m8 1.6 1.9 4 4.400.6-3.200 3.100.8 4.400L8 11.600l-3.900 2.100.8-4.400L1.700 6.200l4.400-.6z"/></svg>';
  return box;
};

/** A theme in its own colours, with a star to keep it at the top. */
function themeTile(theme: Theme, { change, onUpdate }: Controls) {
  const { name, by } = theme;
  const pick = el(
    "button",
    { type: "button", class: "pick", title: by, onclick: () => change({ theme: name, custom: false, auto: false }) },
    name,
  );
  const mark = el(
    "button",
    {
      type: "button",
      class: "star",
      "aria-label": `favourite: ${name}`,
      onclick: () => {
        const { favourites } = getSettings();
        change({
          favourites: favourites.includes(name) ? favourites.filter((f) => f !== name) : [...favourites, name],
        });
        // The tile has moved to the other list.
        mark.focus();
      },
    },
    star(),
  );
  const dots = el(
    "span",
    { class: "dots", "aria-hidden": "true" },
    ...["accent", "dim", "text"].map((colour) => el("i", { style: `background:var(--${colour})` })),
  );
  onUpdate(() => {
    pick.setAttribute("aria-pressed", String(shownTheme().name === name));
    mark.setAttribute("aria-pressed", String(getSettings().favourites.includes(name)));
  });
  return { name, tile: el("li", { class: "theme", style: cssOf(theme) }, pick, mark, dots) };
}

/** The themes that come with the site, with the favourites first. */
export function presetThemes(controls: Controls) {
  const { onUpdate } = controls;
  const tiles = themes.map((theme) => themeTile(theme, controls));
  const liked = el("ul", { class: "themes", "aria-label": "Favourite themes" });
  const others = el("ul", { class: "themes", "aria-label": "Themes" });
  let order = "";
  onUpdate(() => {
    const { favourites } = getSettings();
    if (order === String(favourites) && others.firstChild) return;
    order = String(favourites);
    const isLiked = ({ name }: { name: string }) => favourites.includes(name);
    liked.replaceChildren(...tiles.filter(isLiked).map((t) => t.tile));
    others.replaceChildren(...tiles.filter((t) => !isLiked(t)).map((t) => t.tile));
    liked.hidden = favourites.length === 0;
  });
  return el("div", {}, liked, others);
}

/** A theme of the reader's own. */
export function customTheme({ change, onUpdate, themeSelect }: Controls) {
  const inputs = COLOURS.map((colour, i) => {
    const input = el("input", {
      type: "color",
      oninput: () => change({ colours: getSettings().colours.with(i, input.value), custom: true, auto: false }),
    });
    onUpdate(() => (input.value = getSettings().colours[i] ?? "#000000"));
    return el("label", { class: "field" }, COLOUR_NAMES[colour], input);
  });
  return el(
    "div",
    {},
    el(
      "div",
      { class: "fields" },
      themeSelect(
        "start from",
        themes,
        () => getSettings().theme,
        (name) => change({ theme: name, colours: themes.find((t) => t.name === name)!.colours }),
      ),
    ),
    el("div", { class: "fields colours" }, ...inputs),
  );
}
