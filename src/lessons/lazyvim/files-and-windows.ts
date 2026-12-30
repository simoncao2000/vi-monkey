import { command } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

export const buffers = [
  command("H", "Go to the file tab on the left"),
  command("L", "Go to the file tab on the right"),
  command(" bb", "Go back to the file you were in before"),
  command(" bd", "Close this file and keep the window"),
  command(" bo", "Close all the other files"),
];

export const windows = [
  command(" -", "Open a window below"),
  command(" |", "Open a window on the right"),
  command("<C-h>", "Go to the window on the left"),
  command("<C-j>", "Go to the window below"),
  command("<C-k>", "Go to the window above"),
  command("<C-l>", "Go to the window on the right"),
  command(" wd", "Close this window"),
];

export const daily = [
  command("<C-s>", "Save this file"),
  command(" fn", "Create a new file"),
  command(" ft", "Open a terminal"),
  command(" qs", "Open the files from last time"),
  command(" qq", "Quit Neovim"),
];

export const filesAndWindows = lazyvimChapter("Files and windows", [
  {
    id: "buffers",
    title: "Switch files",
    keys: "H L",
    intro:
      "LazyVim shows your open files as tabs at the top of the screen. Press `H` to go to the tab on the left, and `L` to go to the tab on the right.\n\nVim calls an open file a buffer. That is why the other commands start with `space` `b`.",
    table: [
      ["H", "go to the file on the left"],
      ["L", "go to the file on the right"],
      ["space b b", "go back to the file you were in before"],
      ["space b d", "close this file"],
      ["space b o", "close all the other files"],
    ],
    families: buffers,
  },
  {
    id: "windows",
    title: "Split windows",
    keys: "space |",
    intro:
      "You can split the screen to see two files next to each other. Each part of the screen is called a window. `space` `|` opens a new window on the right, and `space` `-` opens one below.\n\nTo move to another window, hold `ctrl` and press `h`, `j`, `k` or `l`. The directions are the same as when you move the cursor.",
    table: [
      ["space -", "open a window below"],
      ["space |", "open a window on the right"],
      ["ctrl+h ctrl+j ctrl+k ctrl+l", "go to the window on the left, below, above, right"],
      ["space w d", "close this window"],
    ],
    families: windows,
  },
  {
    id: "daily",
    title: "Save, quit, terminal",
    keys: "ctrl+s",
    intro:
      "You will use these commands every day. `ctrl+s` saves the file. It works in insert mode too, so you don't have to press `esc` first.\n\n`space` `q` `q` quits Neovim. The next time you start it in the same folder, press `space` `q` `s` to open the files you had open before.",
    table: [
      ["ctrl+s", "save the file"],
      ["space f n", "create a new file"],
      ["space f t", "open a terminal"],
      ["space q s", "open the files from last time"],
      ["space q q", "quit Neovim"],
    ],
    families: daily,
  },
]);
