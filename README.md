<div align="center">

<img src="public/logo.svg" width="88" alt="">

# Vimonkey

**Learn Vim, LazyVim and tmux by pressing the keys.**<br>
Short interactive lessons in your browser. Free, with no account.

![Lessons: 128](https://img.shields.io/badge/lessons-128-e7b43c?style=flat-square&labelColor=2b2d31)
![Drills: 2,560](https://img.shields.io/badge/drills-2%2C560-e7b43c?style=flat-square&labelColor=2b2d31)
![Themes: 92](https://img.shields.io/badge/themes-92-e7b43c?style=flat-square&labelColor=2b2d31)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-8fbbdc?style=flat-square&labelColor=2b2d31)
![Node.js 22.18 or newer](https://img.shields.io/badge/Node.js-22.18%2B-a9c795?style=flat-square&labelColor=2b2d31)

[Features](#features) · [Themes](#themes) · [Quick start](#quick-start) · [Real LazyVim and tmux](#real-lazyvim-and-tmux) · [How it works](#how-it-works) · [Development](#development)

<br>

<img src="docs/demo.gif" width="100%" alt="Vimonkey in use: a Vim drill solved with c w, the real LazyVim file tree in several colour themes, and a tmux window split into two panes">

</div>

Reading a list of Vim keys does not put them in your fingers. Vimonkey gives you a small piece of code and one thing to change. You press the keys, it counts them, and the next drill starts as soon as you are done.

## Features

| Course      | Lessons | What you learn                                                                             |
| ----------- | ------: | ------------------------------------------------------------------------------------------ |
| **Vim**     |      69 | Motions, operators, text objects, visual mode, search, registers and macros                |
| **LazyVim** |      46 | The default keys for files, search, buffers, windows, code, git, toggles and the file tree |
| **tmux**    |      13 | Panes, windows, sessions and copy mode                                                     |

- **Read, watch, press.** Each lesson explains a few keys, plays an example of each, and has 10 drills right below.
- **Real programs.** On your own computer, the LazyVim and tmux drills run the real thing, and you can keep working in it. A sandbox for each has longer exercises.
- **Any correct route counts.** Vim drills check the result, not the exact keys. Every drill has a par, like a hole in golf.
- **The shortest solution, afterwards.** You see your own keys next to the shortest ones known.
- **Timed runs.** Solve as many drills as you can in 30 or 60 seconds.
- **Spaced review.** A lesson you passed comes back after a day, then after longer and longer breaks.
- **Cheat sheets.** Every key from the lessons, on three pages you can print.
- **Private.** Your progress stays in your browser. There is no server and no tracking.

|                                         A lesson, with its drills below                                         |                                                 A timed run                                                  |
| :-------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------: |
| ![The lesson on changing words, with the list of chapters beside it and the first drill below](docs/lesson.png) | ![The results of a timed run: drills per minute, how many were clean, and the weakest lessons](docs/run.png) |
|                                           **Real tmux, in the page**                                            |                                                 **Settings**                                                 |
|      ![A tmux drill with the window split into two panes, and a command run in the new one](docs/tmux.png)      |            ![The settings page with a grid of themes, each in its own colours](docs/settings.png)            |

## Themes

Pick from 92, such as tokyonight, catppuccin, kanagawa, everforest, rose pine, gruvbox and nord. They are the most popular Neovim themes, and the colours come from the themes themselves. The LazyVim and tmux screens change with the page, also while they run.

You can mark favourites, follow your computer's light and dark mode, get another theme after every lesson, or make your own.

![The LazyVim file tree in six themes: tokyonight, catppuccin, gruvbox, rose pine, everforest and catppuccin's light one](docs/themes.png)

## Quick start

You need [Node.js](https://nodejs.org) 22.18 or newer, [pnpm](https://pnpm.io) and a physical keyboard.

```sh
git clone https://github.com/simoncao2000/vimonkey.git
cd vimonkey
pnpm install
pnpm dev
```

Open the address it prints.

| Key          | What it does                                   |
| ------------ | ---------------------------------------------- |
| `enter`      | Starts the drills of a lesson                  |
| `ctrl+enter` | Starts the drill over, or restarts a timed run |
| `ctrl+/`     | Shows the keys that solve the drill            |

> [!NOTE]
> On Windows and Linux the browser keeps `ctrl+t` and `ctrl+n` for itself, so three of the LazyVim keys cannot be pressed there. On a Mac they work.

## Real LazyVim and tmux

With `pnpm dev`, Vimonkey uses the copies you already have. Without them you get recorded screens.

| For            | You need                                                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| tmux drills    | tmux                                                                                                                                                  |
| LazyVim drills | tmux and [LazyVim](https://www.lazyvim.org), with the vtsls language server and the JavaScript and TypeScript parsers. `space g g` also needs lazygit |

They open a made-up project in a temporary folder, with a home folder and a tmux server of their own. Your settings and tmux sessions are not touched. After you solve a drill, keep typing to try things out, and press `ctrl+enter` for the next one.

> [!WARNING]
> You type into a real shell, and how well it is closed off depends on your system.
>
> - **On a Mac** the programs run behind a fence, made with macOS's own `sandbox-exec`. They can write only in their temporary folder. They cannot read your home folder, apart from the programs in it that they need, such as Node.js. They have no network, no clipboard and no other apps.
> - **On Linux** there is no fence yet. A command that names another folder on your computer runs there.
> - **On every system** only your own computer can use them. `pnpm dev --host` turns them off.

Each LazyVim uses about 430 MB, and up to three run at a time. One starts when you start the drills, and stops when you leave the page or stop `pnpm dev`.

The tmux lessons use tmux's own keys and a few popular extra ones. To use the extra ones outside Vimonkey, copy [`public/tmux.conf`](public/tmux.conf) to `~/.tmux.conf`.

## How it works

Vimonkey is written in TypeScript with [Vite](https://vite.dev) and [CodeMirror](https://codemirror.net), using [codemirror-vim](https://github.com/replit/codemirror-vim) for the Vim keys. There is no UI framework and no backend.

The answers do not come from guesses:

```mermaid
flowchart LR
  A[A lesson makes<br>a drill] --> B[Neovim works out<br>the goal]
  B --> C{Chrome reaches it with<br>real key presses?}
  C -- no --> D[Thrown away]
  C -- yes --> E[A search looks for<br>shorter solutions]
  E --> F[Drill with a par]
```

LazyVim's and tmux's keys are read from the programs themselves.

## Development

| Command             | What it does                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`          | Runs the app                                                                                                                         |
| `pnpm lint`         | Checks the code with oxlint and Prettier                                                                                             |
| `pnpm format`       | Formats the code with Prettier                                                                                                       |
| `pnpm test`         | Unit tests                                                                                                                           |
| `pnpm test:browser` | Plays every drill and the app itself in Chrome, and tries live LazyVim and tmux                                                      |
| `pnpm build`        | Checks types and writes a static site to `dist/`, with a file for every page                                                         |
| `pnpm drills`       | Makes the drills and key lists again. Needs Neovim, LazyVim, tmux and Chrome                                                         |
| `pnpm screens`      | Records the LazyVim and tmux screens again, in about 4 minutes. Name keys to record only those, such as `pnpm screens " e" "tree a"` |
| `pnpm themes`       | Downloads the themes and reads their colours again. Needs Neovim                                                                     |

<details>
<summary><b>What is in each folder</b></summary>

| Folder              | What is in it                                                                |
| ------------------- | ---------------------------------------------------------------------------- |
| `src/lessons/`      | The lessons, and how each makes its drills                                   |
| `src/vim/`          | The editor in the page: Vim, LazyVim's own keys, and when a drill is solved  |
| `src/practice/`     | The drill on the page, your progress and the review plan                     |
| `src/terminal/`     | LazyVim and tmux in the page, live or recorded, and the sandbox exercises    |
| `src/views/`        | One file for each kind of page                                               |
| `src/data/`         | Drills, key lists, recorded screens and themes. Scripts write the JSON files |
| `scripts/drills/`   | Makes the drills with Neovim and Chrome                                      |
| `scripts/keymaps/`  | Reads the keys from LazyVim and tmux                                         |
| `scripts/terminal/` | Runs LazyVim and tmux behind the fence, for the page and for the recordings  |
| `scripts/themes.ts` | The list of themes, and what reads their colours                             |

</details>

<details>
<summary><b>Change a lesson, a screen or a theme</b></summary>

- After you change a lesson, run `pnpm drills`. After you add a LazyVim or tmux command, also run `pnpm screens` with its keys. Recording needs a Mac with tmux, lazygit, git, uv, the FiraCode Nerd Font Mono, and LazyVim with the vtsls language server.
- LazyVim and tmux always run in Vimonkey's own colours, set in `scripts/terminal/files/`. `scripts/terminal/paint.ts` turns those into the colours of the theme on the page. Record the screens again after you change either.
- To add a theme, add it to the list in `scripts/themes.ts` and run `pnpm themes`.
- Page titles and descriptions are in `src/pages.ts`.

</details>

### Publish it

```sh
SITE_URL=https://your-domain pnpm build
```

Upload `dist/` to any static host, at the root of a domain. `SITE_URL` adds the sitemap, the canonical links and the picture for shared links. The published site shows recorded screens and has no sandbox, because the real programs run only on your own computer.

## Inspiration and credits

- **[Vim Hero](https://www.vim-hero.com)** showed how well short, hands-on lessons work for Vim. Vimonkey is a free take on that idea, and adds LazyVim and tmux.
- **[Monkeytype](https://monkeytype.com)** is where the calm look, the timed runs and the theme settings come from.
- The theme colours belong to their authors. Each project is named in [`scripts/themes.ts`](scripts/themes.ts), and on its button in the settings.
- The extra tmux keys follow [Oh my tmux!](https://github.com/gpakosz/.tmux) and [tmux-pain-control](https://github.com/tmux-plugins/tmux-pain-control).
- The icons on the LazyVim screens are a small part of [FiraCode Nerd Font Mono](https://github.com/ryanoasis/nerd-fonts), under the SIL Open Font License 1.1.

Vimonkey is not connected to any of these projects. Its lessons, drills and code are its own.
