import { command } from "../commands.ts";
import { tmuxChapter } from "./kit.ts";

export const windowKeys = [
  command("<C-b>c", "Open a new window"),
  command("<C-b>,", "Rename this window"),
  command("<C-b>&", "Close this window"),
  command("<C-b>.", "Change the number of this window"),
];

export const switching = [
  command("<C-b>n", "Go to the next window"),
  command("<C-b>p", "Go to the previous window"),
  command("<C-b><Tab>", "Go back to the window you were in before"),
  command("<C-b>1", "Go to window 1"),
  command("<C-b>2", "Go to window 2"),
  command("<C-b>3", "Go to window 3"),
  command("<C-b>w", "Choose a window from a list"),
  command("<C-b>f", "Find a window by the text in it"),
];

export const windows = tmuxChapter("Windows", [
  {
    id: "windows",
    title: "Open and name windows",
    keys: "ctrl+b c",
    intro:
      "A tmux window is like a tab in your browser. It fills the whole screen, and it can have its own panes. The bar at the bottom lists your windows, and a star marks the one you are in.\n\nPress `ctrl+b` `c` to open a new window. Press `ctrl+b` `,` to give it a name, so you can find it again.",
    table: [
      ["ctrl+b c", "open a new window"],
      ["ctrl+b ,", "rename the window"],
      ["ctrl+b .", "change the number of the window"],
      ["ctrl+b &", "close the window. tmux asks first: answer y."],
    ],
    families: windowKeys,
  },
  {
    id: "switch",
    title: "Switch windows",
    keys: "ctrl+b n",
    intro:
      "Each window has a number, and you can see it in the bar at the bottom. To go to a window, press `ctrl+b` and then its number.\n\nYou can also press `ctrl+b` `n` for the next window, or `ctrl+b` `p` for the previous one. `ctrl+b` `tab` goes back to the window you were in before.",
    table: [
      ["ctrl+b 1", "go to window 1. Every number up to 9 works."],
      ["ctrl+b n", "go to the next window"],
      ["ctrl+b p", "go to the previous window"],
      ["ctrl+b tab", "go back to the window you were in before"],
      ["ctrl+b w", "choose a window from a list"],
      ["ctrl+b f", "find a window by the text in it"],
    ],
    families: switching,
  },
]);
