# The live LazyVim and tmux

The site runs the real LazyVim in the browser. It also runs a copy of tmux that we wrote, because the real one needs a system with processes, and a browser has none. They are used in two places:

- **The exercises** ask for one command at a time. Each starts in the place where its command makes sense.
- **The labs**, [`/lazyvim/lab/`](https://vimonkey.app/lazyvim/lab/) and [`/tmux/lab/`](https://vimonkey.app/tmux/lab/), are real-world practice: a list of tasks that make up a day at work in a small shop.

Both places use the same small interface, so most changes touch one file.

## Where things are

| File                                      | What it does                                                                                                |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/lab/lab.ts`                          | What a program offers: it takes keys, draws pictures and says which command ran                             |
| `src/lab/project.ts`                      | The shop that both programs open. The recorded screens show it too                                          |
| `src/lab/*/tasks.ts`                      | The tasks of the labs                                                                                       |
| `src/lab/follow.ts`                       | Asks the program whether the task is done                                                                   |
| `src/views/lab.ts`                        | The page of a lab: the start button, the task, the hint, the saved progress. `lab-view.ts` has its elements |
| `src/practice/live.ts`                    | Runs a program for the exercises. If it cannot start, they show recordings                                  |
| `src/styles/lab.css`                      | The styles. The terminal itself is in `terminal.css`                                                        |
| `tests/browser/labs.spec.ts`              | Plays the labs in Chrome                                                                                    |
| `tests/browser/lazyvim-exercises.spec.ts` | Solves every exercise that runs in LazyVim                                                                  |
| `tests/tmux-*.test.ts`                    | Tests tmux without a browser                                                                                |

A picture is 26 rows of text with a style after each piece, and a cursor. `src/terminal/recording.ts` draws it, for the live programs and for the recorded screens.

## An exercise

`src/terminal/scenes.ts` says which keys to press before an exercise starts. The recordings and the live programs both use it. After that, the program tells the page which command every key ran, and the exercise is solved when that is the right one.

Some exercises need what a browser does not have, such as git or a language server. `src/lab/lazyvim/recorded.ts` lists them with the reason, and they show recorded screens. The others do too until LazyVim has started once, so a slow connection holds nobody up. To make one of them live, take it off that list. The test in `tests/browser/lazyvim-exercises.spec.ts` then checks that it works.

## Add a task to a lab

Add a line to `tasks.ts` of the lab: what to do, a hint, and a goal. A goal is a question about the program. The task is done once the answer goes from no to yes.

- **LazyVim:** the goal is a Lua expression, such as `windows() == 1`. The functions for it are in `src/lab/lazyvim/nvim/lua/lab/goals.lua`.
- **tmux:** the goal is a function of the state in `src/lab/tmux/tmux.ts`, such as `({ panes }) => panes.length === 2`.

A task must also work right after a start, because the reader can start over at any time. Then add the keys that solve it to the test that does every task: in `tests/browser/labs.spec.ts` for LazyVim, and in `tests/tmux-lab.test.ts` for tmux.

## How LazyVim runs

[nvim-wasm](https://github.com/MuNeNiCK/nvim-wasm) is Neovim, built for the browser. It runs in a worker and talks to the page in the messages of [Neovim's API](https://neovim.io/doc/user/api.html).

| File         | What it does                                                                   |
| ------------ | ------------------------------------------------------------------------------ |
| `index.ts`   | Starts a lab or an exercise. One more Neovim waits, so the next start is fast  |
| `neovim.ts`  | The page's side: starts the worker, sends keys, asks questions                 |
| `program.ts` | Downloads Neovim and its files once for the page                               |
| `worker.ts`  | Neovim's side: unpacks the files and runs it                                   |
| `sleep.ts`   | Lets Neovim wait for a key, although code in a browser must never wait         |
| `disk.ts`    | The files, kept in memory                                                      |
| `grid.ts`    | Turns Neovim's drawing messages into pictures                                  |
| `nvim/`      | Our settings for Neovim, in Lua                                                |
| `files/`     | Neovim, the plugins, their icons and their licences. `pnpm make:labs` makes it |

In `nvim/`:

- `init.lua` lists what LazyVim loads, and turns off the plugins that need git, a language server or another program.
- `lua/config/look.lua` has the colours and the look. The recorded screens use the same file, so run `pnpm make:screens` after a change.
- `lua/lab/browser.lua` makes up for what Neovim cannot do in a browser, such as listing a folder.
- `lua/lab/plugins.lua` replaces the parts of plugins that would start another program, such as the text search.
- `lua/lab/checks.lua` finds a few problems in the code, in place of a language server.
- `lua/lab/commands.lua` tells the page which command a key ran.
- `lua/lab/files.lua` lists folders, which this Neovim cannot do by itself.
- `lua/lab/goals.lua` has the functions for the goals of the tasks.

Changes in `nvim/` show after you reload the page. Run `pnpm make:labs` only to get newer plugins, or after a change to `src/lab/project.ts`. It copies the plugins from the LazyVim on your computer, and needs uv and the FiraCode Nerd Font Mono.

If something does not work, ask Neovim itself: `:messages` shows the errors, and `:lua =vim.uv.cwd()` runs any Lua.

## How tmux runs

Every key runs a command with the name that it has in tmux, such as `split-window -h`. The command line (`ctrl+b` `:`) and the `tmux` command of the shell run the same ones.

| File           | What it does                                                                |
| -------------- | --------------------------------------------------------------------------- |
| `index.ts`     | Sets up the first session, and draws after every key                        |
| `keys.ts`      | Which key runs which command                                                |
| `commands/`    | The commands, a file for each kind. `index.ts` reads a line of them         |
| `tmux.ts`      | The state: sessions, windows, panes, copies. It also decides who gets a key |
| `state.ts`     | The types of that state                                                     |
| `layout.ts`    | How a window is cut into panes. It knows nothing else about tmux            |
| `shell.ts`     | The shell in a pane. `files.ts` has its files                               |
| `copy-mode.ts` | Copy mode                                                                   |
| `chooser.ts`   | The lists of windows, sessions and copies                                   |
| `questions.ts` | Questions on the bottom line                                                |
| `digits.ts`    | The clock and the pane numbers                                              |
| `draw.ts`      | Draws the state. `canvas.ts` has the cells and the colours                  |

To add a key, add a line to `keys.ts`. If its command is new, add that to a file in `commands/`. Something that takes over the keys for a while, such as a list, is a `Mode` (`mode.ts`): it has a `press` and a `draw`.

The keys must match those of the lessons, in `public/tmux.conf`. A test compares them.
