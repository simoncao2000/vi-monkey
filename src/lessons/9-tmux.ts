import { command } from "./6-lazyvim.ts";
import { pick } from "./kit.ts";
import type { Family, Lesson } from "./types.ts";

const START = "https://github.com/tmux/tmux/wiki/Getting-Started";
const COPYING = "https://github.com/tmux/tmux/wiki/Clipboard";
const MANUAL = "https://man.openbsd.org/tmux.1";

// The keys are those of public/tmux.conf. Drills on the same action take either key, so % also solves a | drill.

const leave = [
  command("<C-b>d", "Leave the session and keep it running"),
  command("tmux a<CR>", "Go back to your last session"),
  command("tmux ls<CR>", "List your sessions"),
  command("tmux new -s work<CR>", 'Start a session named "work"'),
  command("tmux a -t blog<CR>", 'Go back to the session named "blog"'),
];
const split = [
  command("<C-b>|", "Open a pane on the right"),
  command("<C-b>-", "Open a pane below"),
  command("<C-b>%", "Open a pane on the right with tmux's own key", true),
  command('<C-b>"', "Open a pane below with tmux's own key", true),
  command("<C-b>x", "Close this pane"),
];
const between = [
  command("<C-b>h", "Go to the pane on the left"),
  command("<C-b>j", "Go to the pane below"),
  command("<C-b>k", "Go to the pane above"),
  command("<C-b>l", "Go to the pane on the right"),
  command("<C-b>;", "Go back to the pane you were in before"),
  command("<C-b>o", "Go to the next pane"),
  command("<C-b>q", "Show the pane numbers"),
];
const resize = [
  command("<C-b>z", "Make this pane fill the window"),
  command("<C-b>H", "Move the border left"),
  command("<C-b>J", "Move the border down"),
  command("<C-b>K", "Move the border up"),
  command("<C-b>L", "Move the border right"),
  command("<C-b>E", "Make the panes the same size"),
];
const arrange = [
  command("<C-b> ", "Go to the next layout"),
  command("<C-b>{", "Swap this pane with the one before it"),
  command("<C-b>}", "Swap this pane with the one after it"),
  command("<C-b><C-o>", "Move all the panes one place on"),
  command("<C-b>!", "Move this pane to a new window"),
];
const windows = [
  command("<C-b>c", "Open a new window"),
  command("<C-b>,", "Rename this window"),
  command("<C-b>&", "Close this window"),
  command("<C-b>.", "Change the number of this window"),
];
const switching = [
  command("<C-b>n", "Go to the next window"),
  command("<C-b>p", "Go to the previous window"),
  command("<C-b><Tab>", "Go back to the window you were in before"),
  command("<C-b>1", "Go to window 1"),
  command("<C-b>2", "Go to window 2"),
  command("<C-b>3", "Go to window 3"),
  command("<C-b>w", "Choose a window from a list"),
  command("<C-b>f", "Find a window by the text in it"),
];
const sessions = [
  command("<C-b>s", "Choose a session from a list"),
  command("<C-b>$", "Rename this session"),
  command("<C-b>)", "Go to the next session"),
  command("<C-b>(", "Go to the previous session"),
];
const paste = [
  command("<C-b>[", "Open copy mode"),
  command("<C-b>]", "Paste the last copy"),
  command("<C-b>=", "Choose an older copy to paste"),
  command("<C-b>#", "List all the copies"),
];
const scroll = [
  command("<C-u>", "Go up half a page"),
  command("<C-d>", "Go down half a page"),
  command("g", "Go to the oldest line"),
  command("G", "Go to the newest line"),
  command("?", "Search up"),
  command("/", "Search down"),
  command("n", "Go to the next match"),
  command("N", "Go to the previous match"),
  command("q", "Leave copy mode"),
];
const select = [
  command("v", "Start selecting"),
  command("V", "Select the whole line"),
  command("<C-v>", "Turn block selection on"),
  command("o", "Go to the other end of the selection"),
  command("y", "Copy the selection and leave copy mode"),
  command("<Esc>", "Cancel the selection"),
];
const help = [
  command("<C-b>?", "List all the keys"),
  command("<C-b>/", "Show what one key does"),
  command("<C-b>:", "Open the command prompt"),
  command("<C-b>r", "Load your settings again"),
  command("<C-b>t", "Show a clock in this pane"),
];

const lesson = (
  section: string,
  id: string,
  title: string,
  keys: string,
  intro: string,
  table: Lesson["table"],
  families: Family[],
  { panel = "tmux", source = START }: Partial<Pick<Lesson, "panel" | "source">> = {},
): Lesson => ({ id: `tmux-${id}`, section, title, keys, intro, table, families, source, course: "tmux", panel });

const [first, panes, tabs, more, copy, rest] = [
  "Start here",
  "Panes",
  "Windows",
  "Sessions",
  "Copy mode",
  "Everything else",
] as const;
export const tmux: Lesson[] = [
  lesson(
    first,
    "leave",
    "Leave and come back",
    "ctrl+b d",
    "tmux keeps your programs running, even when you close the terminal. The programs run in a session. You can leave the session and come back to it later.\n\nMost tmux commands start with `ctrl+b`, which is called the prefix. Press `ctrl+b`, let go, and then press the next key. For example, press `ctrl+b` and then `d` to leave the session. To come back, type `tmux a` in your terminal.",
    [
      ["ctrl+b d", "leave the session, and keep it running"],
      ["tmux a", "go back to the last session"],
      ["tmux ls", "list the sessions"],
      ["tmux new -s work", 'start a session named "work"'],
      ["tmux a -t blog", 'go back to the session named "blog"'],
    ],
    leave,
  ),
  lesson(
    panes,
    "split",
    "Split the window",
    "ctrl+b |",
    'You can split the screen to see several terminals at once. Each part is called a pane. `ctrl+b` `|` opens a new pane on the right, and `ctrl+b` `-` opens one below.\n\nThese two keys only work with the settings from this course. Without them, use `ctrl+b` `%` and `ctrl+b` `"` instead.',
    [
      ["ctrl+b |", "open a pane on the right"],
      ["ctrl+b -", "open a pane below"],
      ["ctrl+b %", "open a pane on the right, in any tmux"],
      ['ctrl+b "', "open a pane below, in any tmux"],
      ["ctrl+b x", "close the pane. tmux asks first: answer y."],
    ],
    split,
  ),
  lesson(
    panes,
    "panes",
    "Move between panes",
    "ctrl+b h j k l",
    "To go to another pane, press `ctrl+b` and then `h`, `j`, `k` or `l`. The directions are the same as in Vim: left, down, up and right.\n\nThese keys need the settings from this course. Without them, use `ctrl+b` and then an arrow key.",
    [
      ["ctrl+b h", "go to the pane on the left"],
      ["ctrl+b j", "go to the pane below"],
      ["ctrl+b k", "go to the pane above"],
      ["ctrl+b l", "go to the pane on the right"],
      ["ctrl+b ;", "go back to the pane you were in before"],
      ["ctrl+b o", "go to the next pane"],
      ["ctrl+b q", "show the pane numbers. Press one to go there."],
    ],
    between,
  ),
  lesson(
    panes,
    "resize",
    "Zoom and resize",
    "ctrl+b z",
    "When a pane is too small to read, press `ctrl+b` `z` to make it fill the window. Press the same keys again to go back.\n\nYou can also move the border of a pane. Press `ctrl+b` and then `H`, `J`, `K` or `L`, which move it left, down, up or right. These letters need the settings from this course. If you press the letter again right away, you don't need `ctrl+b`.",
    [
      ["ctrl+b z", "make the pane fill the window, or go back"],
      ["ctrl+b H", "move the border left"],
      ["ctrl+b J", "move the border down"],
      ["ctrl+b K", "move the border up"],
      ["ctrl+b L", "move the border right"],
      ["ctrl+b E", "make the panes the same size"],
    ],
    resize,
  ),
  lesson(
    panes,
    "arrange",
    "Rearrange panes",
    "ctrl+b space",
    "tmux can arrange your panes for you, for example all next to each other. Press `ctrl+b` `space` to go to the next layout. Press it again until you see the one you want.\n\nYou can also move a single pane. `ctrl+b` `{` and `ctrl+b` `}` swap it with another pane, and `ctrl+b` `!` moves it to a new window.",
    [
      ["ctrl+b space", "go to the next layout"],
      ["ctrl+b {", "swap this pane with the one before it"],
      ["ctrl+b }", "swap this pane with the one after it"],
      ["ctrl+b ctrl+o", "move all the panes one place on"],
      ["ctrl+b !", "move this pane to a new window"],
    ],
    arrange,
    { source: MANUAL },
  ),
  lesson(
    tabs,
    "windows",
    "Open and name windows",
    "ctrl+b c",
    "A tmux window is like a tab in your browser. It fills the whole screen, and it can have its own panes. The bar at the bottom lists your windows, and a star marks the one you are in.\n\nPress `ctrl+b` `c` to open a new window. Press `ctrl+b` `,` to give it a name, so you can find it again.",
    [
      ["ctrl+b c", "open a new window"],
      ["ctrl+b ,", "rename the window"],
      ["ctrl+b .", "change the number of the window"],
      ["ctrl+b &", "close the window. tmux asks first: answer y."],
    ],
    windows,
  ),
  lesson(
    tabs,
    "switch",
    "Switch windows",
    "ctrl+b n",
    "Each window has a number, and you can see it in the bar at the bottom. To go to a window, press `ctrl+b` and then its number.\n\nYou can also press `ctrl+b` `n` for the next window, or `ctrl+b` `p` for the previous one. `ctrl+b` `tab` goes back to the window you were in before.",
    [
      ["ctrl+b 1", "go to window 1. Every number up to 9 works."],
      ["ctrl+b n", "go to the next window"],
      ["ctrl+b p", "go to the previous window"],
      ["ctrl+b tab", "go back to the window you were in before"],
      ["ctrl+b w", "choose a window from a list"],
      ["ctrl+b f", "find a window by the text in it"],
    ],
    switching,
  ),
  lesson(
    more,
    "sessions",
    "Switch sessions",
    "ctrl+b s",
    "You can have more than one session, for example one for each project. Press `ctrl+b` `s` to list them. Move through the list with `j` and `k`, and press `enter` to open a session.\n\nYou can also switch without the list. `ctrl+b` `(` goes to the previous session, and `ctrl+b` `)` goes to the next one.",
    [
      ["ctrl+b s", "choose a session from a list"],
      ["ctrl+b $", "rename this session"],
      ["ctrl+b (", "go to the previous session"],
      ["ctrl+b )", "go to the next session"],
    ],
    sessions,
  ),
  lesson(
    copy,
    "paste",
    "Open copy mode and paste",
    "ctrl+b [",
    "In copy mode, you can scroll back and copy text from the terminal without a mouse. Press `ctrl+b` `[` to open it.\n\nAfter you copy some text, press `ctrl+b` `]` to paste it. tmux also keeps your older copies. Press `ctrl+b` `=` to choose one of them.",
    [
      ["ctrl+b [", "open copy mode"],
      ["ctrl+b ]", "paste the last copy"],
      ["ctrl+b =", "choose an older copy to paste"],
      ["ctrl+b #", "list all the copies"],
    ],
    paste,
    { source: COPYING },
  ),
  lesson(
    copy,
    "scroll",
    "Scroll back and search",
    "ctrl+u ?",
    "With the settings from this course, you move in copy mode with the same keys as in Vim. For example, `ctrl+u` goes up half a page, and `ctrl+d` goes down half a page.\n\nTo find text, press `?`, type the text and press `enter`. This searches up, because the older text is above. Press `q` to leave copy mode. These exercises start in copy mode.",
    [
      ["ctrl+u", "go up half a page"],
      ["ctrl+d", "go down half a page"],
      ["g", "go to the oldest line"],
      ["G", "go to the newest line"],
      ["?", "search up"],
      ["/", "search down"],
      ["n", "go to the next match"],
      ["N", "go to the previous match"],
      ["q", "leave copy mode"],
    ],
    scroll,
    { panel: "copy", source: MANUAL },
  ),
  lesson(
    copy,
    "select",
    "Select and copy",
    "v y",
    "You copy text in the same way as in Vim's visual mode. Press `v` to start selecting, move to the end of the text and press `y` to copy it. After that, tmux leaves copy mode, so you can paste right away.\n\n`v` and `y` need the settings from this course. These exercises start in copy mode.",
    [
      ["v", "start selecting"],
      ["V", "select the whole line"],
      ["ctrl+v", "turn block selection on or off"],
      ["o", "jump to the other end of the selection"],
      ["y", "copy the selection, and leave copy mode"],
      ["esc", "cancel the selection"],
    ],
    select,
    { panel: "copy", source: COPYING },
  ),
  lesson(
    rest,
    "help",
    "Help and settings",
    "ctrl+b ?",
    "You don't have to remember every key. Press `ctrl+b` `?` to see a list of all the keys and what they do. To look up one key, press `ctrl+b` `/` and then that key.\n\nThe settings of tmux are in the file `~/.tmux.conf`. When you change this file, press `ctrl+b` `r` to load the new settings.",
    [
      ["ctrl+b ?", "list all the keys"],
      ["ctrl+b /", "show what one key does"],
      ["ctrl+b :", "type a tmux command"],
      ["ctrl+b r", "load your settings again"],
      ["ctrl+b t", "show a clock"],
    ],
    help,
    { source: MANUAL },
  ),
  lesson(
    rest,
    "review",
    "All tmux keys",
    "ctrl+b",
    "This lesson mixes the tmux keys for panes, windows, sessions and copies.\n\nRead what you want to do. Then press `ctrl+b`, let go, and press the key that does it.",
    [
      ["ctrl+b |", "open a pane on the right"],
      ["ctrl+b h", "go to the pane on the left"],
      ["ctrl+b z", "make the pane fill the window, or go back"],
      ["ctrl+b c", "open a new window"],
      ["ctrl+b s", "choose a session from a list"],
      ["ctrl+b [", "open copy mode"],
    ],
    [(rng) => pick(rng, pick(rng, [split, between, resize, arrange, windows, switching, sessions, paste, help]))(rng)],
  ),
];
