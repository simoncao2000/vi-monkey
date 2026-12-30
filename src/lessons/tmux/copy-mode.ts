import { command } from "../commands.ts";
import { MANUAL, tmuxChapter } from "./kit.ts";

const COPYING = "https://github.com/tmux/tmux/wiki/Clipboard";

export const paste = [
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

export const copyMode = tmuxChapter("Copy mode", [
  {
    id: "paste",
    title: "Open copy mode and paste",
    keys: "ctrl+b [",
    source: COPYING,
    intro:
      "In copy mode, you can scroll back and copy text from the terminal without a mouse. Press `ctrl+b` `[` to open it.\n\nAfter you copy some text, press `ctrl+b` `]` to paste it. tmux also keeps your older copies. Press `ctrl+b` `=` to choose one of them.",
    table: [
      ["ctrl+b [", "open copy mode"],
      ["ctrl+b ]", "paste the last copy"],
      ["ctrl+b =", "choose an older copy to paste"],
      ["ctrl+b #", "list all the copies"],
    ],
    families: paste,
  },
  {
    id: "scroll",
    title: "Scroll back and search",
    keys: "ctrl+u ?",
    source: MANUAL,
    panel: "copy",
    intro:
      "With the settings from this course, you move in copy mode with the same keys as in Vim. For example, `ctrl+u` goes up half a page, and `ctrl+d` goes down half a page.\n\nTo find text, press `?`, type the text and press `enter`. This searches up, because the older text is above. Press `q` to leave copy mode. These exercises start in copy mode.",
    table: [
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
    families: scroll,
  },
  {
    id: "select",
    title: "Select and copy",
    keys: "v y",
    source: COPYING,
    panel: "copy",
    intro:
      "You copy text in the same way as in Vim's visual mode. Press `v` to start selecting, move to the end of the text and press `y` to copy it. After that, tmux leaves copy mode, so you can paste right away.\n\n`v` and `y` need the settings from this course. These exercises start in copy mode.",
    table: [
      ["v", "start selecting"],
      ["V", "select the whole line"],
      ["ctrl+v", "turn block selection on or off"],
      ["o", "jump to the other end of the selection"],
      ["y", "copy the selection, and leave copy mode"],
      ["esc", "cancel the selection"],
    ],
    families: select,
  },
]);
