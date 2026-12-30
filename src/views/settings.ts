import { el, withKeys } from "../dom.ts";
import { familyOf, FONTS } from "../fonts.ts";
import { ESCAPES, KEYMAPS } from "../keys.ts";
import { getSettings, RANDOM, shownTheme, system } from "../settings.ts";
import { themes } from "../themes.ts";
import { createControls, section, type Controls } from "./setting-controls.ts";
import { customTheme, presetThemes } from "./theme-picker.ts";

function vimKeymap({ change, choices, onOff }: Controls) {
  const row = (about: string, keys: HTMLElement) =>
    el("div", { class: "field keymap" }, el("span", {}, ...withKeys(about)), keys);
  const escape = choices(
    "leave insert mode",
    ESCAPES,
    () => getSettings().esc,
    (esc) => change({ esc }),
  );
  const others = KEYMAPS.map(({ keys, about }) => {
    const pick = (on: boolean) => {
      const rest = getSettings().keymaps.filter((k) => k !== keys);
      change({ keymaps: on ? [...rest, keys] : rest });
    };
    return row(
      `${keys.replace(/\S+/g, "`$&`")} ${about}`,
      onOff(keys, () => getSettings().keymaps.includes(keys), pick),
    );
  });
  return section(
    "vim keymap",
    "Keys that many people change in their own Vim. They work in the Vim exercises, not in LazyVim or tmux. `esc` always works too, and a lesson that teaches one of these keys keeps Vim's own.",
    row("leave insert mode with", escape),
    ...others,
  );
}

function font({ change, choices }: Controls) {
  const fonts = choices(
    "font",
    FONTS,
    () => getSettings().font,
    (name) => change({ font: name }),
  );
  fonts.classList.add("fonts");
  [...fonts.children].forEach((button, i) => ((button as HTMLElement).style.fontFamily = familyOf(FONTS[i]!)));
  return section("font", "For the whole site, the exercises and the LazyVim and tmux screens too.", fonts);
}

function autoSwitch({ change, onOff, onUpdate, themeSelect }: Controls) {
  const pairs = el(
    "div",
    { class: "fields" },
    themeSelect(
      "light",
      themes.filter((t) => t.light),
      () => getSettings().light,
      (light) => change({ light }),
    ),
    themeSelect(
      "dark",
      themes.filter((t) => !t.light),
      () => getSettings().dark,
      (dark) => change({ dark }),
    ),
  );
  onUpdate(() => (pairs.hidden = !getSettings().auto));
  return section(
    "auto switch theme",
    "Switches between a light and a dark theme when your computer does.",
    onOff(
      "auto switch theme",
      () => getSettings().auto,
      (auto) => change({ auto }),
    ),
    pairs,
  );
}

const randomTheme = ({ change, choices }: Controls) =>
  section(
    "random theme",
    "Another theme after each lesson, review and run. It stays until the next one, or until you pick a theme yourself. “Auto” picks light or dark ones as your computer is set.",
    choices(
      "random theme",
      RANDOM,
      () => getSettings().random,
      (random) => change({ random }),
    ),
  );

function theme(controls: Controls) {
  const presets = presetThemes(controls);
  const custom = customTheme(controls);
  controls.onUpdate(() => {
    presets.hidden = getSettings().custom;
    custom.hidden = !getSettings().custom;
  });
  const kind = controls.choices(
    "theme",
    ["preset", "custom"],
    () => (getSettings().custom ? "custom" : "preset"),
    (option) => {
      const { colours } = getSettings();
      // The first time, their own theme starts as the one they see.
      controls.change({
        colours: colours.length > 0 ? colours : shownTheme().colours,
        custom: option === "custom",
        auto: false,
      });
    },
  );
  return section(
    "theme",
    "The most popular Neovim themes, with colours read from the themes themselves. The LazyVim and tmux screens change with the page. Some colours are a little stronger here, so every text is easy to read.",
    kind,
    presets,
    custom,
  );
}

export function settings(root: HTMLElement, signal: AbortSignal) {
  const controls = createControls();
  const sections = [vimKeymap, font, autoSwitch, randomTheme, theme].map((make) => make(controls));
  root.append(el("article", { class: "settings" }, el("h1", {}, "Settings"), ...sections));
  controls.update();
  system().addEventListener("change", controls.update, { signal });
}
