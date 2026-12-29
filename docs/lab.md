# The labs

[`/lazyvim/lab/`](https://vimonkey.app/lazyvim/lab/) runs the real LazyVim in the browser. [`/tmux/lab/`](https://vimonkey.app/tmux/lab/) runs a copy of tmux that we wrote, because the real one needs a system with processes, and a browser has none.

Both show a list of tasks above a live terminal. They share one page and one small interface, so most changes touch one file.

## Where things are

| File                   | What it does                                                                     |
| ---------------------- | -------------------------------------------------------------------------------- |
| `src/views/lab.ts`     | The page: the start button, the task, the hint, the keyboard, the saved progress |
| `src/lab/lab.ts`       | What a lab is: its tasks, and a program that takes keys and draws pictures       |
| `src/lab/project.ts`   | The sample project that both labs open. The recorded screens show it too         |
| `src/lab/*/tasks.ts`   | The tasks                                                                        |
| `src/styles/lab.css`   | The styles. The terminal itself is in `terminal.css`                             |
| `tests/labs.spec.ts`   | Plays the labs in Chrome                                                         |
| `tests/tmux-*.test.ts` | Tests tmux without a browser                                                     |

A picture is 26 rows of text with a style after each piece, and a cursor. `src/terminal/recording.ts` draws it, for the labs and for the recorded screens of the exercises.

## Add a task

Add a line to `tasks.ts` of the lab: what to do, a hint, and a goal. A goal is a question about the program. The task is done once the answer goes from no to yes.

- **LazyVim:** the goal is a Lua expression, such as `windows() == 2`. The functions for it are in `src/lab/lazyvim/nvim/lua/lab/goals.lua`.
- **tmux:** the goal is a function of the state in `src/lab/tmux/tmux.ts`, such as `({ panes }) => panes.length === 2`.

A task must also work right after a start, because the reader can start over at any time. Then add the keys that solve it to the test that does every task: in `tests/labs.spec.ts` for LazyVim, and in `tests/tmux-lab.test.ts` for tmux.

## How the LazyVim lab works

[nvim-wasm](https://github.com/MuNeNiCK/nvim-wasm) is Neovim, built for the browser. It runs in a worker and talks to the page in the messages of [Neovim's API](https://neovim.io/doc/user/api.html).

| File        | What it does                                                             |
| ----------- | ------------------------------------------------------------------------ |
| `index.ts`  | Joins the parts below                                                    |
| `neovim.ts` | The page's side: starts the worker, sends keys, asks questions           |
| `worker.ts` | Neovim's side: unpacks the files and runs it                             |
| `sleep.ts`  | Lets Neovim wait for a key, although code in a browser must never wait   |
| `disk.ts`   | The files, kept in memory                                                |
| `grid.ts`   | Turns Neovim's drawing messages into pictures                            |
| `nvim/`     | Our settings for Neovim, in Lua                                          |
| `files/`    | Neovim, the plugins, their icons and their licences. `pnpm lab` makes it |

In `nvim/`:

- `init.lua` lists what LazyVim loads, and turns off the plugins that need git, a language server or another program.
- `lua/config/look.lua` has the colours and the look. The recorded screens use the same file, so run `pnpm screens` after a change.
- `lua/lab/browser.lua` makes up for what Neovim cannot do in a browser, such as listing a folder.
- `lua/lab/plugins.lua` replaces the parts of plugins that would start another program, such as the text search.

Changes in `nvim/` show after you reload the page. Run `pnpm lab` only to get newer plugins, or after a change to `src/lab/project.ts`. It copies the plugins from the LazyVim on your computer, and needs uv and the FiraCode Nerd Font Mono.

If something does not work, ask Neovim itself: `:messages` shows the errors, and `:lua =vim.uv.cwd()` runs any Lua.

## How the tmux lab works

Every key runs a command with the name that it has in tmux, such as `split-window -h`. The command line (`ctrl+b` `:`) and the `tmux` command of the shell run the same ones.

| File           | What it does                                                                |
| -------------- | --------------------------------------------------------------------------- |
| `index.ts`     | Sets up the first session, and draws after every key                        |
| `keys.ts`      | Which key runs which command                                                |
| `commands.ts`  | The commands, and how a line of them is read                                |
| `tmux.ts`      | The state: sessions, windows, panes, copies. It also decides who gets a key |
| `state.ts`     | The types of that state                                                     |
| `layout.ts`    | How a window is cut into panes. It knows nothing else about tmux            |
| `shell.ts`     | The shell in a pane. `files.ts` has its files                               |
| `copy-mode.ts` | Copy mode                                                                   |
| `chooser.ts`   | The lists of windows, sessions and copies                                   |
| `questions.ts` | Questions on the bottom line                                                |
| `digits.ts`    | The clock and the pane numbers                                              |
| `draw.ts`      | Draws the state. `canvas.ts` has the cells and the colours                  |

To add a key, add a line to `keys.ts`. If its command is new, add that to `commands.ts`. Something that takes over the keys for a while, such as a list, is a `Mode` (`mode.ts`): it has a `press` and a `draw`.

The keys must match those of the lessons, in `public/tmux.conf`. A test compares them.
