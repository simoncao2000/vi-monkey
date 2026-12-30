import { command } from "../commands.ts";
import { tmuxChapter } from "./kit.ts";

export const sessionKeys = [
  command("<C-b>s", "Choose a session from a list"),
  command("<C-b>$", "Rename this session"),
  command("<C-b>)", "Go to the next session"),
  command("<C-b>(", "Go to the previous session"),
];

export const sessions = tmuxChapter("Sessions", [
  {
    id: "sessions",
    title: "Switch sessions",
    keys: "ctrl+b s",
    intro:
      "You can have more than one session, for example one for each project. Press `ctrl+b` `s` to list them. Move through the list with `j` and `k`, and press `enter` to open a session.\n\nYou can also switch without the list. `ctrl+b` `(` goes to the previous session, and `ctrl+b` `)` goes to the next one.",
    table: [
      ["ctrl+b s", "choose a session from a list"],
      ["ctrl+b $", "rename this session"],
      ["ctrl+b (", "go to the previous session"],
      ["ctrl+b )", "go to the next session"],
    ],
    families: sessionKeys,
  },
]);
