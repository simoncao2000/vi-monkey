import type { Task } from "../lab.ts";
import type { Tmux } from "./tmux.ts";

/**
 * A day at work in the tmux lab, in this order. It starts in window 1 of the session "shop", as openShop in index.ts
 * makes it. To add a task, add a line. Its goal looks at the state in tmux.ts and is true when the task is done. A task
 * must also work right after a start, because the reader can start over at any time.
 */
export const tasks: Task<(tmux: Tmux) => boolean>[] = [
  {
    prompt: "Customers cannot check out. Look for the error in the server's window",
    hint: "`ctrl+b` `2`",
    goal: ({ window }) => window.name === "server",
  },
  {
    prompt: "Copy the line with the error, for the bug report",
    hint: "`ctrl+b` `[` starts copy mode. `k` goes up, `V` selects the line and `y` copies it",
    goal: ({ copied }) => copied.some(({ text }) => text.includes("ReferenceError")),
  },
  {
    prompt: "Open a pane on the right of the log",
    hint: "`ctrl+b` `|` in the server's window",
    goal: ({ window, panes }) => window.name === "server" && panes.length === 2,
  },
  {
    prompt: "Show the file with the error in the new pane, src/cart.ts",
    hint: "Type cat src/cart.ts, then `enter`",
    goal: ({ panes, pane }) => pane !== panes[0] && pane.shell.past.some((line) => /^cat .*cart\.ts/.test(line)),
  },
  { prompt: "Give the code the whole window", hint: "`ctrl+b` `z`", goal: ({ window }) => window.zoomed },
  { prompt: "Bring the log back", hint: "`ctrl+b` `z` again", goal: ({ window }) => !window.zoomed },
  {
    prompt: "A colleague has fixed it. Stop the server, then start it again",
    hint: "`ctrl+b` `h` goes to the pane on the left. `ctrl+c` stops the server, and npm start starts it",
    goal: ({ window, pane }) => window.name === "server" && pane.shell.past.at(-1) === "npm start",
  },
  {
    prompt: "Close the pane with the code",
    hint: "`ctrl+b` `l` goes to it. `ctrl+b` `x`, then `y` closes it",
    goal: ({ panes }) => panes.length === 1,
  },
  {
    prompt: 'Open a window for the bug report, and name it "report"',
    hint: "`ctrl+b` `c`, then `ctrl+b` `,`. `ctrl+u` clears the old name",
    goal: ({ window }) => window.name === "report",
  },
  { prompt: "Paste the error there", hint: "`ctrl+b` `]`", goal: ({ pasted }) => pasted !== "" },
  {
    prompt: "Check what has changed in the code with git diff, in the window for git",
    hint: "`ctrl+b` `3`, then type git diff",
    goal: ({ window, pane }) => window.name === "git" && pane.shell.past.includes("git diff"),
  },
  {
    prompt: "Someone asks about the blog. Go to its session",
    hint: "`ctrl+b` `s`, then choose blog with `j`, `k` and `enter`",
    goal: ({ attached }) => attached?.name === "blog",
  },
  {
    prompt: "Go back to the shop",
    hint: "`ctrl+b` `s` again",
    goal: ({ attached }) => attached?.name === "shop",
  },
  {
    prompt: 'Start a session for the next project, "api"',
    hint: "`ctrl+b` `:`, then type new -s api",
    goal: ({ sessions }) => sessions.some(({ name }) => name === "api"),
  },
  {
    prompt: "The day is over. Leave tmux, and let the server run on",
    hint: "`ctrl+b` `d`",
    goal: ({ attached }) => !attached,
  },
  {
    prompt: "The next morning, go back to the shop",
    hint: "Type tmux attach -t shop",
    goal: ({ attached }) => attached?.name === "shop",
  },
];
