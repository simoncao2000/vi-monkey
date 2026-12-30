import { el, withKeys } from "../dom.ts";
import { familyOf, FONTS } from "../fonts.ts";
import { ESCAPES, KEYMAPS } from "../keys.ts";
import { getSettings, RANDOM, setSettings, shownTheme, system, type Settings } from "../settings.ts";
import { COLOURS, cssOf, themes, type Theme } from "../themes.ts";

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

export function settings(root: HTMLElement, signal: AbortSignal) {
  /** What to bring up to date after a change. Nothing is built again, so the focus stays where it is. */
  const updates: (() => void)[] = [];
  const update = () => updates.forEach((each) => each());
  const change = (next: Partial<Settings>) => {
    setSettings(next);
    update();
  };
  const choices = <T extends string>(label: string, options: readonly T[], now: () => T, pick: (option: T) => void) => {
    const buttons = options.map((option) =>
      el("button", { type: "button", class: "choice", onclick: () => pick(option) }, option),
    );
    updates.push(() => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(options[i] === now()))));
    return el("div", { class: "choices", role: "group", "aria-label": label }, ...buttons);
  };
  const themeSelect = (label: string, list: Theme[], now: () => string, pick: (name: string) => void) => {
    const select = el(
      "select",
      { onchange: () => pick(select.value) },
      ...list.map(({ name }) => el("option", { value: name }, name)),
    );
    updates.push(() => (select.value = now()));
    return el("label", { class: "field" }, label, select);
  };
  const section = (title: string, about: string, ...content: Node[]) =>
    el("section", { class: "setting" }, el("h2", {}, title), el("p", {}, ...withKeys(about)), ...content);
  const keymap = (about: string, ...group: Parameters<typeof choices>) =>
    el("div", { class: "field keymap" }, el("span", {}, ...withKeys(about)), choices(...group));

  const fonts = choices(
    "font",
    FONTS,
    () => getSettings().font,
    (font) => change({ font }),
  );
  fonts.classList.add("fonts");
  [...fonts.children].forEach((button, i) => ((button as HTMLElement).style.fontFamily = familyOf(FONTS[i]!)));

  // Auto switch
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
  updates.push(() => (pairs.hidden = !getSettings().auto));

  // Presets
  const tiles = themes.map((theme) => {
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
    updates.push(() => {
      pick.setAttribute("aria-pressed", String(shownTheme().name === name));
      mark.setAttribute("aria-pressed", String(getSettings().favourites.includes(name)));
    });
    return { name, tile: el("li", { class: "theme", style: cssOf(theme) }, pick, mark, dots) };
  });
  const liked = el("ul", { class: "themes", "aria-label": "Favourite themes" });
  const others = el("ul", { class: "themes", "aria-label": "Themes" });
  let order = "";
  updates.push(() => {
    const { favourites } = getSettings();
    if (order === String(favourites) && others.firstChild) return;
    order = String(favourites);
    const isLiked = ({ name }: { name: string }) => favourites.includes(name);
    liked.replaceChildren(...tiles.filter(isLiked).map((t) => t.tile));
    others.replaceChildren(...tiles.filter((t) => !isLiked(t)).map((t) => t.tile));
    liked.hidden = favourites.length === 0;
  });
  const presets = el("div", {}, liked, others);

  // Custom
  const inputs = COLOURS.map((colour, i) => {
    const input = el("input", {
      type: "color",
      oninput: () => change({ colours: getSettings().colours.with(i, input.value), custom: true, auto: false }),
    });
    updates.push(() => (input.value = getSettings().colours[i] ?? "#000000"));
    return el("label", { class: "field" }, COLOUR_NAMES[colour], input);
  });
  const custom = el(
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
  updates.push(() => {
    presets.hidden = getSettings().custom;
    custom.hidden = !getSettings().custom;
  });

  root.append(
    el(
      "article",
      { class: "settings" },
      el("h1", {}, "Settings"),
      section(
        "vim keymap",
        "Keys that many people change in their own Vim. They work in the Vim exercises, not in LazyVim or tmux. `esc` always works too, and a lesson that teaches one of these keys keeps Vim's own.",
        keymap(
          "leave insert mode with",
          "leave insert mode",
          ESCAPES,
          () => getSettings().esc,
          (esc) => change({ esc: esc as Settings["esc"] }),
        ),
        ...KEYMAPS.map(({ keys, about }) =>
          keymap(
            `${keys.replace(/\S+/g, "`$&`")} ${about}`,
            keys,
            ["off", "on"],
            () => (getSettings().keymaps.includes(keys) ? "on" : "off"),
            (option) => {
              const rest = getSettings().keymaps.filter((k) => k !== keys);
              change({ keymaps: option === "on" ? [...rest, keys] : rest });
            },
          ),
        ),
      ),
      section("font", "For the whole site, the exercises and the LazyVim and tmux screens too.", fonts),
      section(
        "auto switch theme",
        "Switches between a light and a dark theme when your computer does.",
        choices(
          "auto switch theme",
          ["off", "on"],
          () => (getSettings().auto ? "on" : "off"),
          (option) => change({ auto: option === "on" }),
        ),
        pairs,
      ),
      section(
        "random theme",
        "Another theme after each lesson, review and run. It stays until the next one, or until you pick a theme yourself. “Auto” picks light or dark ones as your computer is set.",
        choices(
          "random theme",
          RANDOM,
          () => getSettings().random,
          (random) => change({ random }),
        ),
      ),
      section(
        "theme",
        "The most popular Neovim themes, with colours read from the themes themselves. The LazyVim and tmux screens change with the page. Some colours are a little stronger here, so every text is easy to read.",
        choices(
          "theme",
          ["preset", "custom"],
          () => (getSettings().custom ? "custom" : "preset"),
          (option) => {
            const { colours } = getSettings();
            // The first time, their own theme starts as the one they see.
            change({
              colours: colours.length > 0 ? colours : shownTheme().colours,
              custom: option === "custom",
              auto: false,
            });
          },
        ),
        presets,
        custom,
      ),
    ),
  );
  update();
  system().addEventListener("change", update, { signal });
}
