import texts from "../../data/tmux.json" with { type: "json" };

/** The prefix of tmux itself, and the one that public/tmux.conf adds. */
export const PREFIXES = ["<C-b>", "<C-a>"];

const SPLIT_RIGHT = "split-window -h";
const SPLIT_BELOW = "split-window -v";

/** What each key runs after the prefix: tmux's own keys, and those of public/tmux.conf. */
const once: Record<string, string> = {
  // Panes
  "|": SPLIT_RIGHT,
  "%": SPLIT_RIGHT,
  "-": SPLIT_BELOW,
  '"': SPLIT_BELOW,
  x: 'confirm-before -p "kill-pane #P? (y/n)" kill-pane',
  o: "select-pane -t +",
  ";": "last-pane",
  q: "display-panes",
  z: "resize-pane -Z",
  "{": "swap-pane -U",
  "}": "swap-pane -D",
  "<C-o>": "rotate-window",
  "<A-o>": "rotate-window -D",
  "!": "break-pane",
  t: "clock-mode",
  // Layouts
  " ": "next-layout",
  E: "select-layout -E",
  "<A-1>": "select-layout even-horizontal",
  "<A-2>": "select-layout even-vertical",
  "<A-3>": "select-layout main-horizontal",
  "<A-4>": "select-layout main-vertical",
  "<A-5>": "select-layout tiled",
  "<A-6>": "select-layout main-horizontal-mirrored",
  "<A-7>": "select-layout main-vertical-mirrored",
  // Windows
  c: "new-window",
  ",": 'command-prompt -I "#W" -p (rename-window) "rename-window %%"',
  "&": 'confirm-before -p "kill-window #W? (y/n)" kill-window',
  ".": 'command-prompt -p (move-window) "move-window -t %%"',
  n: "next-window",
  p: "previous-window",
  "<Tab>": "last-window",
  "'": 'command-prompt -p index "select-window -t %%"',
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [String(i), `select-window -t ${i}`])),
  w: "choose-tree -w",
  f: 'command-prompt -p (find-window) "find-window %%"',
  // Sessions
  d: "detach-client",
  s: "choose-tree -s",
  $: 'command-prompt -I "#S" -p (rename-session) "rename-session %%"',
  "(": "switch-client -p",
  ")": "switch-client -n",
  // Copies
  "[": "copy-mode",
  "<PageUp>": "copy-mode -u",
  "]": "paste-buffer",
  "=": "choose-buffer",
  "#": "list-buffers",
  // tmux itself
  "?": "list-keys",
  "/": 'command-prompt -k -p key "list-keys -1 %%"',
  ":": "command-prompt",
  r: 'source-file ~/.tmux.conf ; display-message "Settings loaded"',
  i: "display-message",
  "<C-b>": "send-prefix",
  "<C-a>": "send-prefix -2",
};
/** These work again without the prefix, if you press them soon enough. */
const again: Record<string, string> = Object.fromEntries(
  (
    [
      ["h", "Left", "L"],
      ["j", "Down", "D"],
      ["k", "Up", "U"],
      ["l", "Right", "R"],
    ] as const
  ).flatMap(([letter, arrow, side]) => [
    [letter, `select-pane -${side}`],
    [`<${arrow}>`, `select-pane -${side}`],
    [letter.toUpperCase(), `resize-pane -${side} 5`],
    [`<A-${arrow}>`, `resize-pane -${side} 5`],
    [`<C-${arrow}>`, `resize-pane -${side}`],
  ]),
);

/** The command of a key, and whether the key works again without the prefix. */
export function bindingOf(key: string) {
  const command = again[key] ?? once[key];
  return command === undefined ? undefined : { command, repeats: key in again };
}

const PREFIX = PREFIXES[0]!;
const about: Record<string, string> = texts.tmux;
/** What a key does in a real tmux. */
export const aboutKey = (key: string) => about[PREFIX + key];

/** Every key of the lab, with what it does. */
export const allKeys = Object.keys(about)
  .filter((keys) => keys.startsWith(PREFIX))
  .map((keys) => keys.slice(PREFIX.length))
  .filter((key) => bindingOf(key))
  .map((key) => ({ key, text: about[PREFIX + key]! }));
