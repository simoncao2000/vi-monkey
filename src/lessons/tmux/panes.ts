import { command } from "../commands.ts";
import { MANUAL, tmuxChapter } from "./kit.ts";

export const split = [
  command("<C-b>|", "Open a pane on the right"),
  command("<C-b>-", "Open a pane below"),
  command("<C-b>%", "Open a pane on the right with tmux's own key", true),
  command('<C-b>"', "Open a pane below with tmux's own key", true),
  command("<C-b>x", "Close this pane"),
];

export const between = [
  command("<C-b>h", "Go to the pane on the left"),
  command("<C-b>j", "Go to the pane below"),
  command("<C-b>k", "Go to the pane above"),
  command("<C-b>l", "Go to the pane on the right"),
  command("<C-b>;", "Go back to the pane you were in before"),
  command("<C-b>o", "Go to the next pane"),
  command("<C-b>q", "Show the pane numbers"),
];

export const resize = [
  command("<C-b>z", "Make this pane fill the window"),
  command("<C-b>H", "Move the border left"),
  command("<C-b>J", "Move the border down"),
  command("<C-b>K", "Move the border up"),
  command("<C-b>L", "Move the border right"),
  command("<C-b>E", "Make the panes the same size"),
];

export const arrange = [
  command("<C-b> ", "Go to the next layout"),
  command("<C-b>{", "Swap this pane with the one before it"),
  command("<C-b>}", "Swap this pane with the one after it"),
  command("<C-b><C-o>", "Move all the panes one place on"),
  command("<C-b>!", "Move this pane to a new window"),
];

export const panes = tmuxChapter("Panes", [
  {
    id: "split",
    title: "Split the window",
    keys: "ctrl+b |",
    intro:
      'You can split the screen to see several terminals at once. Each part is called a pane. `ctrl+b` `|` opens a new pane on the right, and `ctrl+b` `-` opens one below.\n\nThese two keys only work with the settings from this course. Without them, use `ctrl+b` `%` and `ctrl+b` `"` instead.',
    table: [
      ["ctrl+b |", "open a pane on the right"],
      ["ctrl+b -", "open a pane below"],
      ["ctrl+b %", "open a pane on the right, in any tmux"],
      ['ctrl+b "', "open a pane below, in any tmux"],
      ["ctrl+b x", "close the pane. tmux asks first: answer y."],
    ],
    families: split,
  },
  {
    id: "panes",
    title: "Move between panes",
    keys: "ctrl+b h j k l",
    intro:
      "To go to another pane, press `ctrl+b` and then `h`, `j`, `k` or `l`. The directions are the same as in Vim: left, down, up and right.\n\nThese keys need the settings from this course. Without them, use `ctrl+b` and then an arrow key.",
    table: [
      ["ctrl+b h", "go to the pane on the left"],
      ["ctrl+b j", "go to the pane below"],
      ["ctrl+b k", "go to the pane above"],
      ["ctrl+b l", "go to the pane on the right"],
      ["ctrl+b ;", "go back to the pane you were in before"],
      ["ctrl+b o", "go to the next pane"],
      ["ctrl+b q", "show the pane numbers. Press one to go there."],
    ],
    families: between,
  },
  {
    id: "resize",
    title: "Zoom and resize",
    keys: "ctrl+b z",
    intro:
      "When a pane is too small to read, press `ctrl+b` `z` to make it fill the window. Press the same keys again to go back.\n\nYou can also move the border of a pane. Press `ctrl+b` and then `H`, `J`, `K` or `L`, which move it left, down, up or right. These letters need the settings from this course. If you press the letter again right away, you don't need `ctrl+b`.",
    table: [
      ["ctrl+b z", "make the pane fill the window, or go back"],
      ["ctrl+b H", "move the border left"],
      ["ctrl+b J", "move the border down"],
      ["ctrl+b K", "move the border up"],
      ["ctrl+b L", "move the border right"],
      ["ctrl+b E", "make the panes the same size"],
    ],
    families: resize,
  },
  {
    id: "arrange",
    title: "Rearrange panes",
    keys: "ctrl+b space",
    source: MANUAL,
    intro:
      "tmux can arrange your panes for you, for example all next to each other. Press `ctrl+b` `space` to go to the next layout. Press it again until you see the one you want.\n\nYou can also move a single pane. `ctrl+b` `{` and `ctrl+b` `}` swap it with another pane, and `ctrl+b` `!` moves it to a new window.",
    table: [
      ["ctrl+b space", "go to the next layout"],
      ["ctrl+b {", "swap this pane with the one before it"],
      ["ctrl+b }", "swap this pane with the one after it"],
      ["ctrl+b ctrl+o", "move all the panes one place on"],
      ["ctrl+b !", "move this pane to a new window"],
    ],
    families: arrange,
  },
]);
