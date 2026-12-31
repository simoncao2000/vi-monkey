import { el, keyList } from "../dom.ts";
import { label, tokens } from "../keys.ts";
import keymap from "../data/lazyvim.json" with { type: "json" };
import { courses } from "../lessons/index.ts";
import tmux from "../data/tmux.json" with { type: "json" };
import type { Lesson, Panel } from "../lessons/types.ts";
import { exercises } from "../practice/store.ts";

type Table = Lesson["table"];

const GROUPS: [title: string, keys: RegExp][] = [
  ["Files", /^ f/],
  ["Search", /^ s[^n]/],
  ["Buffers", /^ b/],
  ["Windows", /^ w/],
  ["Tab pages", /^ <Tab>/],
  ["Quit and sessions", /^ q/],
  ["Code", /^ c/],
  ["Lists", /^ x/],
  ["Git", /^ g[^h]/],
  ["Git hunks", /^ gh/],
  ["On and off", /^ u/],
  ["Messages", /^ sn/],
  ["Profiler", /^ dp/],
  ["Space and one key", /^ .$/],
  ["Next and previous", /^[[\]]/],
  ["Without space", /^[^ [\]]/],
];
const PANELS: [title: string, panel: keyof typeof keymap.panels][] = [
  ["Inside the file tree", "tree"],
  ["Inside the search window", "picker"],
  ["Inside the completion menu", "menu"],
];
/** Lessons about moves and edits, which LazyVim does not list as commands. Their own key tables say it best. */
const EDITS = ["flash", "move-lines", "comments", "code-objects", "small-objects", "next-objects", "code-moves"];
const NOT_PRACTICED: Table = [
  ["ctrl+/", "terminal. This app uses the key to show the answer."],
  ["ctrl+arrow", "resize the window. Arrow keys are off here."],
  ["ctrl+space", "select more and more code. A Mac may use it to switch keyboards."],
  ["tab", "mark a row in the tree or search window. In a browser it moves the focus."],
  ["g ] g [", "go to the end or start of a text object"],
  ["y r", "remote flash: act on a far away place, then come back. Works after any operator."],
  ["y R", "pick code by its label after a search. Works after any operator."],
];

/** The keys go through the lists in this order, so the last one takes what is left. */
const TMUX_GROUPS: [title: string, keys: RegExp][] = [
  ["Panes", /^<C-b>(?:[%"|\-hjklHJKLo;qxz{}! EmM]|<C-o>|<A-[1-7o]>)$/],
  ["Windows", /^<C-b>(?:[c,&.npwf'0-9]|<Tab>|<A-[np]>)$/],
  ["Sessions", /^<C-b>[ds$()D]$/],
  ["At the shell", /^tmux/],
  ["Copy and paste", /^<C-b>[[\]=#]$/],
  ["Help and the rest", /^/],
];
const TMUX_EXTRA: [title: string, rows: Table][] = [
  [
    "Not in the exercises",
    [
      ["ctrl+b arrow", "go to the pane on that side. Arrow keys are off here."],
      ["ctrl+b ctrl+arrow", "resize the pane"],
      ["ctrl+a", "a second prefix, in place of ctrl+b. The exercises take it too."],
    ],
  ],
  [
    "With popular plugins",
    [
      [
        "ctrl+h j k l",
        "move between Vim windows and tmux panes as if they were one, without a prefix: vim-tmux-navigator",
      ],
      ["ctrl+b ctrl+s", "save every session: tmux-resurrect"],
      ["ctrl+b ctrl+r", "bring them back after a restart: tmux-resurrect"],
      ["ctrl+b I", "install the plugins in your settings: tpm"],
    ],
  ],
];

const row = (pressed: Node, meaning: string, lessonId?: string) => [
  el("dt", {}, pressed),
  el("dd", {}, lessonId ? el("a", { href: `/lesson/${lessonId}/` }, meaning) : meaning),
];
const table = (title: string, rows: Table, lessonId?: string) =>
  el(
    "section",
    {},
    el("h2", {}, title),
    el("dl", {}, ...rows.flatMap(([k, meaning]) => row(keyList(k), meaning, lessonId))),
  );
/** Small and capital letters next to each other, because they often do almost the same. */
const sorted = (map: Record<string, string>) =>
  Object.entries(map).toSorted(([a], [b]) => a.toLowerCase().localeCompare(b.toLowerCase()) || (a > b ? -1 : 1));

/** Lists commands with a link to the first lesson that exercises each. */
function linked(course: Lesson[]) {
  const panelOf = new Map(course.map((l) => [l.id, l.panel]));
  const practiced = new Map<string, string>();
  for (const { lessonId, goal } of exercises) {
    if (!panelOf.has(lessonId) || goal.kind !== "command") continue;
    const name = `${panelOf.get(lessonId) ?? ""}:${goal.name}`;
    if (!practiced.has(name)) practiced.set(name, lessonId);
  }
  return {
    commands: (title: string, all: [string, string][], panel: Panel | "" = "") =>
      el(
        "section",
        {},
        el("h2", {}, title),
        el(
          "dl",
          {},
          ...all.flatMap(([k, name]) =>
            row(
              k.startsWith("tmux ")
                ? keyList(k.replace("<CR>", ""))
                : el("span", { class: "keys" }, ...tokens(k).map((t) => el("kbd", {}, label(t)))),
              name,
              practiced.get(`${panel}:${name}`),
            ),
          ),
        ),
      ),
    /** How many different commands there are, and how many of them have an exercise. */
    count: (map: Record<string, string>, panel: Panel | "" = "") => {
      const names = [...new Set(Object.values(map))];
      return [names.filter((name) => practiced.has(`${panel}:${name}`)).length, names.length] as const;
    },
  };
}
type Lead = { title: string; back: string; about: (Node | string)[] };
const page = (root: HTMLElement, { title, back, about }: Lead, ...sections: Node[]) =>
  root.append(
    el(
      "div",
      { class: "lead" },
      el("h1", {}, title),
      el(
        "div",
        { class: "actions" },
        el("button", { type: "button", class: "button", onclick: () => print() }, "print"),
        el("a", { class: "text-link", href: back }, "back to the lessons"),
      ),
    ),
    el("p", { class: "note about" }, ...about),
    el("div", { class: "reference" }, ...sections),
  );

export function vimKeys(root: HTMLElement) {
  page(
    root,
    {
      title: "Vim cheat sheet",
      back: "/",
      about: [
        "The keys from the Vim lessons, in the order they are taught. Click one to open its lesson. All of them are built into Vim and Neovim, so they need no plugins.",
      ],
    },
    ...courses.vim.filter((l) => l.keys !== "mixed").map((l) => table(l.title, l.table, l.id)),
  );
}

export function keys(root: HTMLElement) {
  const { commands, count } = linked(courses.lazyvim);
  const all = sorted(keymap.keys);
  const [known, total] = count(keymap.keys);
  page(
    root,
    {
      title: "Every LazyVim key",
      back: "/lazyvim/",
      about: [
        `LazyVim's default keys, read from its version of ${keymap.date}. ${known} of its ${total} commands have an exercise. The names are LazyVim's own, so they match its menus. Click one to open its lesson. LazyVim's optional extras are not included.`,
      ],
    },
    ...GROUPS.map(([title, re]) =>
      commands(
        title,
        all.filter(([k]) => re.test(k)),
      ),
    ),
    ...EDITS.map((id) => courses.lazyvim.find((l) => l.id === `lazyvim-${id}`)!).map((l) =>
      table(l.title, l.table, l.id),
    ),
    ...PANELS.map(([title, panel]) => commands(title, sorted(keymap.panels[panel]), panel)),
    table("Not in the exercises", NOT_PRACTICED),
  );
}

export function tmuxKeys(root: HTMLElement) {
  const { commands, count } = linked(courses.tmux);
  const all = sorted(tmux.tmux);
  const groupOf = (k: string) => TMUX_GROUPS.find(([, re]) => re.test(k))![0];
  const [known, total] = count(tmux.tmux, "tmux");
  page(
    root,
    {
      title: "Every tmux key",
      back: "/tmux/",
      about: [
        `The keys of tmux ${tmux.version} with `,
        tmuxSettings("the settings from this course"),
        `. ${known} of the ${total} commands have an exercise. Save the file as ~/.tmux.conf, or copy the lines you want into your own. The keys it adds follow `,
        el("a", { href: "https://github.com/gpakosz/.tmux", target: "_blank", rel: "noopener" }, "Oh my tmux!"),
        " and ",
        el(
          "a",
          { href: "https://github.com/tmux-plugins/tmux-pain-control", target: "_blank", rel: "noopener" },
          "tmux-pain-control",
        ),
        ".",
      ],
    },
    ...TMUX_GROUPS.map(([title]) =>
      commands(
        title,
        all.filter(([k]) => groupOf(k) === title),
        "tmux",
      ),
    ),
    commands("In copy mode", sorted(tmux.copy), "copy"),
    ...TMUX_EXTRA.map(([title, rows]) => table(title, rows)),
  );
}
export const tmuxSettings = (text: string) => el("a", { href: "/tmux.conf", download: "tmux.conf" }, text);
