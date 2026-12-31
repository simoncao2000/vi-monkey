import { command } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

export const changes = [
  command("]h", "Go to the next hunk"),
  command("[h", "Go to the previous hunk"),
  command(" ghp", "Show what changed in this hunk"),
  command(" ghs", "Stage this hunk"),
  command(" ghr", "Undo the changes in this hunk"),
  command(" gs", "List the changed files"),
  command(" gb", "Show who changed this line"),
];

export const git = lazyvimChapter("Git", [
  {
    id: "git",
    title: "Git changes",
    keys: "space g",
    intro:
      "LazyVim marks the lines you have changed. Git calls a group of changed lines a hunk. Press `]h` to go to the next hunk, and `[h` to go to the previous one.\n\nCommands for the hunk under the cursor start with `space` `g` `h`. For example, `space` `g` `h` `s` stages the hunk, which means it will be in your next commit.",
    table: [
      ["] h", "go to the next hunk"],
      ["[ h", "go to the previous hunk"],
      ["space g h p", "show what changed in the hunk"],
      ["space g h s", "stage the hunk"],
      ["space g h r", "undo the changes in the hunk"],
      ["space g s", "list the changed files"],
      ["space g b", "show who changed this line"],
    ],
    families: changes,
  },
]);
