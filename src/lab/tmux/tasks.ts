import type { Task } from "../lab.ts";
import { CopyMode } from "./copy-mode.ts";
import type { Tmux } from "./tmux.ts";

/**
 * What to try in the tmux lab, in this order. To add a task, add a line. Its goal looks at the state in tmux.ts and is
 * true when the task is done. A task must also work right after a start, because the reader can start over at any time.
 */
export const tasks: Task<(tmux: Tmux) => boolean>[] = [
  { prompt: "Open a pane on the right", hint: "`ctrl+b` `|`", goal: ({ panes }) => panes.length === 2 },
  {
    prompt: "Run ls in the new pane",
    hint: "Type ls, then `enter`",
    goal: ({ panes, pane }) => pane !== panes[0] && pane.shell.past.some((line) => line.startsWith("ls")),
  },
  {
    prompt: "Go to the pane on the left",
    hint: "`ctrl+b` `h`",
    goal: ({ panes, pane }) => panes.length > 1 && pane === panes[0],
  },
  { prompt: "Open a third pane, below this one", hint: "`ctrl+b` `-`", goal: ({ panes }) => panes.length === 3 },
  { prompt: "Make the pane fill the window", hint: "`ctrl+b` `z`", goal: ({ window }) => window.zoomed },
  { prompt: "Bring the other panes back", hint: "`ctrl+b` `z` again", goal: ({ window }) => !window.zoomed },
  {
    prompt: "Close panes until one is left",
    hint: "`ctrl+b` `x`, then `y`",
    goal: ({ panes }) => panes.length === 1,
  },
  { prompt: "Open a new window", hint: "`ctrl+b` `c`", goal: ({ session }) => session.windows.length === 3 },
  {
    prompt: 'Name the window "tests"',
    hint: "`ctrl+b` `,`, then `ctrl+u` to clear the old name, type tests, then `enter`",
    goal: ({ window }) => window.name === "tests",
  },
  {
    prompt: "Go to window 1",
    hint: "`ctrl+b` `1`",
    goal: ({ session }) => session.window === session.windows[0],
  },
  {
    prompt: "Go to the top of the text with copy mode",
    hint: "`ctrl+b` `[`, then `g`",
    goal: ({ pane }) => pane.mode instanceof CopyMode && pane.mode.atStart,
  },
  {
    prompt: "Copy a line",
    hint: "In copy mode, `V` selects the line and `y` copies it",
    goal: ({ copied }) => copied.length > 0,
  },
  { prompt: "Paste it", hint: "`ctrl+b` `]`", goal: ({ pasted }) => pasted !== "" },
  { prompt: "Leave the session. It goes on without you", hint: "`ctrl+b` `d`", goal: ({ attached }) => !attached },
  {
    prompt: "Go back to it",
    hint: "Type tmux attach, then `enter`",
    goal: ({ attached }) => attached !== undefined,
  },
  {
    prompt: 'Start a second session, "blog"',
    hint: "`ctrl+b` `:`, type new -s blog, then `enter`",
    goal: ({ sessions }) => sessions.some(({ name }) => name === "blog"),
  },
  {
    prompt: "Choose shop from the list of sessions",
    hint: "`ctrl+b` `s`, go down with `j`, then `enter`",
    goal: ({ sessions, attached }) => sessions.length > 1 && attached?.name === "shop",
  },
];
