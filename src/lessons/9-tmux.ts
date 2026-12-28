import { command } from "./6-lazyvim.ts";
import { pick } from "./kit.ts";
import type { Family, Lesson } from "./types.ts";

const START = "https://github.com/tmux/tmux/wiki/Getting-Started";
const COPYING = "https://github.com/tmux/tmux/wiki/Clipboard";
const MANUAL = "https://man.openbsd.org/tmux.1";

// The keys are those of public/tmux.conf. Drills on the same action take either key, so % also solves a | drill.

const leave = [
  command("<C-b>d", "Leave tmux and keep everything running", "Detach from this session"),
  command("tmux a<CR>", "Go back into the session you left", "Attach to your last session"),
  command("tmux ls<CR>", "See which sessions are running", "List your sessions from the shell"),
  command("tmux new -s work<CR>", 'Start a session named "work"', 'Open a new session and call it "work"'),
  command("tmux a -t blog<CR>", 'Go back into the session named "blog"'),
];
const split = [
  command("<C-b>|", "Split the pane into left and right", "Open a pane beside this one"),
  command("<C-b>-", "Split the pane into top and bottom", "Open a pane under this one"),
  command("<C-b>%", "Split left and right with tmux's own key", "Open a pane beside this one, without any settings"),
  command('<C-b>"', "Split top and bottom with tmux's own key", "Open a pane under this one, without any settings"),
  command("<C-b>x", "Close this pane", "Kill the pane you are in"),
];
const between = [
  command("<C-b>h", "Go to the pane on the left"),
  command("<C-b>j", "Go to the pane below"),
  command("<C-b>k", "Go to the pane above"),
  command("<C-b>l", "Go to the pane on the right"),
  command("<C-b>;", "Go back to the pane you were in before", "Jump to the last pane"),
  command("<C-b>o", "Go to the next pane, whichever side it is on", "Take the panes in turn"),
  command("<C-b>q", "Show a number on every pane", "Find out the pane numbers"),
];
const resize = [
  command("<C-b>z", "Make this pane fill the window", "Zoom in on this pane"),
  command("<C-b>H", "Push the border to the left"),
  command("<C-b>J", "Push the border down"),
  command("<C-b>K", "Push the border up"),
  command("<C-b>L", "Push the border to the right"),
  command("<C-b>E", "Give the panes the same size", "Spread the panes out evenly"),
];
const arrange = [
  command("<C-b> ", "Try the next layout", "Lay the panes out another way"),
  command("<C-b>{", "Swap this pane with the one before it"),
  command("<C-b>}", "Swap this pane with the one after it"),
  command("<C-b><C-o>", "Move every pane one place on", "Rotate the panes"),
  command("<C-b>!", "Turn this pane into a window of its own", "Break this pane out"),
];
const windows = [
  command("<C-b>c", "Open a new window", "Start a fresh window"),
  command("<C-b>,", "Rename this window", "Give this window another name"),
  command("<C-b>&", "Close this window and every pane in it", "Kill this window"),
  command("<C-b>.", "Give this window another number", "Move this window along the list"),
];
const switching = [
  command("<C-b>n", "Go to the next window"),
  command("<C-b>p", "Go to the previous window"),
  command("<C-b><Tab>", "Go back to the window you just left", "Jump between two windows"),
  command("<C-b>1", "Go to window 1"),
  command("<C-b>2", "Go to window 2"),
  command("<C-b>3", "Go to window 3"),
  command("<C-b>w", "Pick a window from a list of all sessions", "Show every window as a tree"),
  command("<C-b>f", "Search the windows for some text", "Find the pane that shows a word"),
];
const sessions = [
  command("<C-b>s", "Pick another session from a list", "Show your sessions"),
  command("<C-b>$", "Rename this session", "Give this session another name"),
  command("<C-b>)", "Go to the next session"),
  command("<C-b>(", "Go to the previous session"),
];
const paste = [
  command("<C-b>[", "Open copy mode", "Get ready to scroll back"),
  command("<C-b>]", "Paste what you copied last", "Put your copied text at the prompt"),
  command("<C-b>=", "Pick what to paste from everything you copied", "Choose an older copy to paste"),
  command("<C-b>#", "List everything you copied"),
];
const scroll = [
  command("<C-u>", "Go half a page up", "Look at slightly older output"),
  command("<C-d>", "Go half a page down"),
  command("g", "Go to the oldest line", "Go to the very top of the output"),
  command("G", "Go to the newest line", "Go to the very bottom of the output"),
  command("?", "Search up, toward older output", "Look for a word above"),
  command("/", "Search down, toward newer output", "Look for a word below"),
  command("n", "Go to the next match"),
  command("N", "Go to the match before this one"),
  command("q", "Leave copy mode", "Go back to the prompt"),
];
const select = [
  command("v", "Start selecting at the cursor", "Begin a selection"),
  command("V", "Select the whole line"),
  command("<C-v>", "Turn the selection into a block", "Select a column of text"),
  command("o", "Go to the other end of the selection"),
  command("y", "Copy the selection and go back to the prompt", "Yank what is selected"),
  command("<Esc>", "Drop the selection and stay in copy mode"),
];
const help = [
  command("<C-b>?", "List every key", "Show what each key does"),
  command("<C-b>/", "Ask what one key does", "Look up a single key"),
  command("<C-b>:", "Open the command prompt", "Get ready to type a tmux command"),
  command("<C-b>r", "Load your settings again", "Apply the changes in your tmux.conf"),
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
    "tmux keeps your terminal work running after you leave it. The work lives in a session. Most keys start with the prefix: press `ctrl+b`, let go, then press the next key. `ctrl+b` `d` leaves the session, and `tmux a` at the shell brings you back to it.",
    [
      ["ctrl+b d", "leave, and keep everything running"],
      ["tmux a", "go back into the last session"],
      ["tmux ls", "list the sessions"],
      ["tmux new -s work", 'start a session named "work"'],
      ["tmux a -t blog", 'go back into the session named "blog"'],
    ],
    leave,
  ),
  lesson(
    panes,
    "split",
    "Split the window",
    "ctrl+b |",
    'A window can hold several panes, each with its own shell. The line in the key shows how the pane gets cut. `|` and `-` need the settings from this course. `%` and `"` do the same in any tmux.',
    [
      ["ctrl+b |", "left and right"],
      ["ctrl+b -", "top and bottom"],
      ["ctrl+b %", "left and right, in any tmux"],
      ['ctrl+b "', "top and bottom, in any tmux"],
      ["ctrl+b x", "close the pane. tmux asks first: answer y."],
    ],
    split,
  ),
  lesson(
    panes,
    "panes",
    "Move between panes",
    "ctrl+b h j k l",
    "After the prefix, `h` `j` `k` `l` go to the pane on that side, as they do in Vim. Without settings, tmux uses the arrow keys for this.",
    [
      ["ctrl+b h", "pane on the left"],
      ["ctrl+b j", "pane below"],
      ["ctrl+b k", "pane above"],
      ["ctrl+b l", "pane on the right"],
      ["ctrl+b ;", "the pane you were in before"],
      ["ctrl+b o", "next pane"],
      ["ctrl+b q", "show the numbers. Press one to go there."],
    ],
    between,
  ),
  lesson(
    panes,
    "resize",
    "Zoom and resize",
    "ctrl+b z",
    "`ctrl+b` `z` makes one pane fill the window, and the same keys bring the others back. Capital `H` `J` `K` `L` push the border that way. You can press the capital again right after it, without the prefix.",
    [
      ["ctrl+b z", "zoom in or out"],
      ["ctrl+b H", "border to the left"],
      ["ctrl+b J", "border down"],
      ["ctrl+b K", "border up"],
      ["ctrl+b L", "border to the right"],
      ["ctrl+b E", "same size for all"],
    ],
    resize,
  ),
  lesson(
    panes,
    "arrange",
    "Rearrange panes",
    "ctrl+b space",
    "`space` goes through tmux's ready-made layouts. The curly brackets swap a pane with its neighbour, and `!` gives it a window of its own.",
    [
      ["ctrl+b space", "next layout"],
      ["ctrl+b {", "swap with the pane before"],
      ["ctrl+b }", "swap with the pane after"],
      ["ctrl+b ctrl+o", "move all panes one place on"],
      ["ctrl+b !", "make it a window of its own"],
    ],
    arrange,
    { source: MANUAL },
  ),
  lesson(
    tabs,
    "windows",
    "Open and name windows",
    "ctrl+b c",
    "Windows are like tabs. Their names stand in the bar at the bottom, and a star marks the one you are in. `c` creates one, and `,` lets you type a new name.",
    [
      ["ctrl+b c", "new window"],
      ["ctrl+b ,", "rename it"],
      ["ctrl+b .", "give it another number"],
      ["ctrl+b &", "close it. tmux asks first: answer y."],
    ],
    windows,
  ),
  lesson(
    tabs,
    "switch",
    "Switch windows",
    "ctrl+b n",
    "Press the number of a window to go straight there. `n` and `p` go to the next and previous one. `tab` jumps back to the one you just left.",
    [
      ["ctrl+b 1", "window 1. Every number up to 9 works."],
      ["ctrl+b n", "next window"],
      ["ctrl+b p", "previous window"],
      ["ctrl+b tab", "the window you just left"],
      ["ctrl+b w", "pick from a list with previews"],
      ["ctrl+b f", "find a window by the text in it"],
    ],
    switching,
  ),
  lesson(
    more,
    "sessions",
    "Switch sessions",
    "ctrl+b s",
    "Keep one session for each project. `s` lists them: move with `j` and `k`, and choose with `enter`. The round brackets go to the previous and next one without the list.",
    [
      ["ctrl+b s", "pick from a list"],
      ["ctrl+b $", "rename this session"],
      ["ctrl+b (", "previous session"],
      ["ctrl+b )", "next session"],
    ],
    sessions,
  ),
  lesson(
    copy,
    "paste",
    "Open copy mode and paste",
    "ctrl+b [",
    "Copy mode lets you move through the output with the keyboard. `[` opens it, and `]` pastes what you copied there. tmux remembers older copies too.",
    [
      ["ctrl+b [", "open copy mode"],
      ["ctrl+b ]", "paste the last copy"],
      ["ctrl+b =", "pick an older copy to paste"],
      ["ctrl+b #", "list all copies"],
    ],
    paste,
    { source: COPYING },
  ),
  lesson(
    copy,
    "scroll",
    "Scroll back and search",
    "ctrl+u ?",
    "In copy mode Vim's keys move the cursor. The newest output is at the bottom, so you mostly search up, with `?`. `q` brings you back to the prompt. These drills start inside copy mode.",
    [
      ["ctrl+u", "half a page up"],
      ["ctrl+d", "half a page down"],
      ["g", "oldest line"],
      ["G", "newest line"],
      ["?", "search up"],
      ["/", "search down"],
      ["n", "next match"],
      ["N", "match before"],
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
    "Copying works like Visual mode in Vim: `v` starts, the motions stretch it, and `y` copies. `y` also leaves copy mode, so you can paste at once. Without settings, tmux uses `space` and `enter`. These drills start inside copy mode.",
    [
      ["v", "start selecting"],
      ["V", "select the line"],
      ["ctrl+v", "turn block selection on or off"],
      ["o", "other end of the selection"],
      ["y", "copy and leave"],
      ["esc", "drop the selection"],
    ],
    select,
    { panel: "copy", source: COPYING },
  ),
  lesson(
    rest,
    "help",
    "Help and settings",
    "ctrl+b ?",
    "`?` lists every key with a short note, and `/` tells you about a single one. `:` opens a prompt for tmux's commands. After you change `~/.tmux.conf`, press `r` to use the new settings.",
    [
      ["ctrl+b ?", "every key"],
      ["ctrl+b /", "what one key does"],
      ["ctrl+b :", "command prompt"],
      ["ctrl+b r", "load your settings again"],
      ["ctrl+b t", "clock"],
    ],
    help,
    { source: MANUAL },
  ),
  lesson(
    rest,
    "review",
    "All tmux keys",
    "ctrl+b",
    "Panes, windows, sessions and copies in any order. Read what you want to do, then find the key.",
    [
      ["ctrl+b |", "split left and right"],
      ["ctrl+b h", "pane on the left"],
      ["ctrl+b z", "zoom"],
      ["ctrl+b c", "new window"],
      ["ctrl+b s", "pick a session"],
      ["ctrl+b [", "copy mode"],
    ],
    [(rng) => pick(rng, pick(rng, [split, between, resize, arrange, windows, switching, sessions, paste, help]))(rng)],
  ),
];
