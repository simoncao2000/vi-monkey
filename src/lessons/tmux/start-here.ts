import { command } from "../commands.ts";
import { tmuxChapter } from "./kit.ts";

const leave = [
  command("<C-b>d", "Leave the session and keep it running"),
  command("tmux a<CR>", "Go back to your last session"),
  command("tmux ls<CR>", "List your sessions"),
  command("tmux new -s work<CR>", 'Start a session named "work"'),
  command("tmux a -t blog<CR>", 'Go back to the session named "blog"'),
];

export const startHere = tmuxChapter("Start here", [
  {
    id: "leave",
    title: "Leave and come back",
    keys: "ctrl+b d",
    intro:
      "tmux keeps your programs running, even when you close the terminal. The programs run in a session. You can leave the session and come back to it later.\n\nMost tmux commands start with `ctrl+b`, which is called the prefix. Press `ctrl+b`, let go, and then press the next key. For example, press `ctrl+b` and then `d` to leave the session. To come back, type `tmux a` in your terminal.",
    table: [
      ["ctrl+b d", "leave the session, and keep it running"],
      ["tmux a", "go back to the last session"],
      ["tmux ls", "list the sessions"],
      ["tmux new -s work", 'start a session named "work"'],
      ["tmux a -t blog", 'go back to the session named "blog"'],
    ],
    families: leave,
  },
]);
