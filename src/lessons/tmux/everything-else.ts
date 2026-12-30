import { command } from "../commands.ts";
import { pick } from "../kit.ts";
import { paste } from "./copy-mode.ts";
import { MANUAL, tmuxChapter } from "./kit.ts";
import { arrange, between, resize, split } from "./panes.ts";
import { sessionKeys } from "./sessions.ts";
import { switching, windowKeys } from "./windows.ts";

const help = [
  command("<C-b>?", "List all the keys"),
  command("<C-b>/", "Show what one key does"),
  command("<C-b>:", "Open the command prompt"),
  command("<C-b>r", "Load your settings again"),
  command("<C-b>t", "Show a clock in this pane"),
];

export const everythingElse = tmuxChapter("Everything else", [
  {
    id: "help",
    title: "Help and settings",
    keys: "ctrl+b ?",
    source: MANUAL,
    intro:
      "You don't have to remember every key. Press `ctrl+b` `?` to see a list of all the keys and what they do. To look up one key, press `ctrl+b` `/` and then that key.\n\nThe settings of tmux are in the file `~/.tmux.conf`. When you change this file, press `ctrl+b` `r` to load the new settings.",
    table: [
      ["ctrl+b ?", "list all the keys"],
      ["ctrl+b /", "show what one key does"],
      ["ctrl+b :", "type a tmux command"],
      ["ctrl+b r", "load your settings again"],
      ["ctrl+b t", "show a clock"],
    ],
    families: help,
  },
  {
    id: "review",
    title: "All tmux keys",
    keys: "ctrl+b",
    intro:
      "This lesson mixes the tmux keys for panes, windows, sessions and copies.\n\nRead what you want to do. Then press `ctrl+b`, let go, and press the key that does it.",
    table: [
      ["ctrl+b |", "open a pane on the right"],
      ["ctrl+b h", "go to the pane on the left"],
      ["ctrl+b z", "make the pane fill the window, or go back"],
      ["ctrl+b c", "open a new window"],
      ["ctrl+b s", "choose a session from a list"],
      ["ctrl+b [", "open copy mode"],
    ],
    families: [
      (rng) =>
        pick(rng, pick(rng, [split, between, resize, arrange, windowKeys, switching, sessionKeys, paste, help]))(rng),
    ],
  },
]);
