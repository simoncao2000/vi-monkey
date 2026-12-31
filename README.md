<div align="center">

<img src="public/logo.svg" width="88" alt="">

# Vi-monkey

**Learn Vim, LazyVim and tmux by pressing the keys.**<br>
Short interactive lessons in your browser. Free, with no account.

**[Try it: vimonkey.app](https://vimonkey.app)**

![Lessons: 128](https://img.shields.io/badge/lessons-128-e7b43c?style=flat-square&labelColor=2b2d31)
![Exercises: 1,891](https://img.shields.io/badge/exercises-1%2C891-e7b43c?style=flat-square&labelColor=2b2d31)
![Themes: 92](https://img.shields.io/badge/themes-92-e7b43c?style=flat-square&labelColor=2b2d31)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-8fbbdc?style=flat-square&labelColor=2b2d31)
![Node.js 22.18 or newer](https://img.shields.io/badge/Node.js-22.18%2B-a9c795?style=flat-square&labelColor=2b2d31)

[Features](#features) · [Themes](#themes) · [Quick start](#quick-start) · [LazyVim and tmux](#lazyvim-and-tmux) · [How it works](#how-it-works) · [Tech stack](#tech-stack) · [Development](#development)

<br>

<img src="docs/demo.gif" width="100%" alt="Vi-monkey in use: a Vim exercise solved with c w, the real LazyVim file tree in several colour themes, and a tmux window split into two panes">

</div>

Reading a list of Vim keys does not put them in your fingers. Vi-monkey gives you a small piece of code and one thing to change. You press the keys, it counts them, and the next exercise starts as soon as you are done.

## Features

| Course                                       | Lessons | What you learn                                                                             |
| -------------------------------------------- | ------: | ------------------------------------------------------------------------------------------ |
| **[Vim](https://vimonkey.app/)**             |      69 | Motions, operators, text objects, visual mode, search, registers and macros                |
| **[LazyVim](https://vimonkey.app/lazyvim/)** |      46 | The default keys for files, search, buffers, windows, code, git, toggles and the file tree |
| **[tmux](https://vimonkey.app/tmux/)**       |      13 | Panes, windows, sessions and copy mode                                                     |

- **Read, watch, press.** Each lesson explains a few keys, plays an example of each, and has up to 10 exercises right below.
- **Real screens.** Most LazyVim exercises run in the real LazyVim, and the tmux ones in a copy of tmux. A wrong key does what it does there too.
- **Labs.** Try [the real LazyVim](https://vimonkey.app/lazyvim/lab/) and [tmux](https://vimonkey.app/tmux/lab/) on a real job, with nothing to install: the checkout of a small shop is broken, and you find out why.
- **Any correct route counts.** Vim exercises check the result, not the exact keys. Every exercise has a par, like a hole in golf.
- **The shortest solution, afterwards.** You see your own keys next to the shortest ones known.
- **Your own keymap.** In the settings, leave Insert mode with `jk`, `jj` or `kj`, use `H` and `L` for the ends of the line, `Y` for `y$` or `;` for `:`. They work in the Vim exercises.
- **Chapter exams.** Each chapter ends with a short exam on this chapter and earlier ones in the same course. Solve 80% within the key limits to pass. You can skip any exam.
- **Best times.** Each lesson shows your time and keeps your best one.
- **Timed runs.** Solve as many exercises as you can in 30 or 60 seconds.
- **Spaced review.** A lesson you passed comes back after a day, then after longer and longer breaks.
- **Cheat sheets.** Every key from the lessons, on three pages you can print: [Vim commands](https://vimonkey.app/vim-keys/), [LazyVim keymaps](https://vimonkey.app/lazyvim-keys/) and [tmux key bindings](https://vimonkey.app/tmux-keys/).
- **An app, if you want.** Install it from your browser. After the first visit it also works without a network.
- **Private.** Your progress stays in your browser. There is no account and there are no cookies.

|                                         A lesson, with its exercises below                                         |                                                   A timed run                                                   |
| :----------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------: |
| ![The lesson on changing words, with the list of chapters beside it and the first exercise below](docs/lesson.png) | ![The results of a timed run: exercises per minute, how many were clean, and the weakest lessons](docs/run.png) |
|                                                **A tmux exercise**                                                 |                                                  **Settings**                                                   |
|                      ![A tmux exercise that splits the window into two panes](docs/tmux.png)                       |             ![The settings page with a grid of themes, each in its own colours](docs/settings.png)              |

## Themes

Pick from 92, such as tokyonight, catppuccin, kanagawa, everforest, rose pine, gruvbox and nord. They are the most popular Neovim themes, and the colours come from the themes themselves. The LazyVim and tmux screens change with the page.

You can mark favourites, follow your computer's light and dark mode, get another theme after every lesson, or make your own.

There are twelve open source fonts too, such as JetBrains Mono, Fira Code, Cascadia Code and OpenDyslexic.

![The LazyVim file tree in six themes: tokyonight, catppuccin, gruvbox, rose pine, everforest and catppuccin's light one](docs/themes.png)

## Quick start

You need [Node.js](https://nodejs.org) 22.18 or newer, [pnpm](https://pnpm.io) and a physical keyboard.

```sh
git clone https://github.com/simoncao2000/vi-monkey.git
cd vi-monkey
pnpm install
pnpm dev
```

Open the address it prints.

| Key          | What it does                                      |
| ------------ | ------------------------------------------------- |
| `enter`      | Starts the exercises of a lesson                  |
| `ctrl+enter` | Starts the exercise over, or restarts a timed run |
| `ctrl+/`     | Shows the keys that solve the exercise            |

> [!NOTE]
> On Windows and Linux the browser keeps `ctrl+t` and `ctrl+n` for itself, so three of the LazyVim keys cannot be pressed there. On a Mac they work.

## LazyVim and tmux

You need neither of them to practise. Both run in the browser, in the exercises and in the labs. LazyVim runs on [Neovim built for the browser](https://github.com/MuNeNiCK/nvim-wasm). The tmux is a copy written for this site.

Git, language servers and the terminal do not work in a browser. The exercises for them show recordings of the real programs, one screen for every key. [How the live programs work](docs/lab.md) explains all of this, and how to add a task to a lab.

![The LazyVim lab: a task above a live LazyVim, with the menu of the space key open](docs/lab.png)

The tmux lessons use tmux's own keys and a few popular extra ones. To use the extra ones outside Vi-monkey, copy [`public/tmux.conf`](public/tmux.conf) to `~/.tmux.conf`.

## How it works

The answers do not come from guesses:

```mermaid
flowchart LR
  A[A lesson makes<br>an exercise] --> B[Neovim works out<br>the goal]
  B --> C{Chrome reaches it with<br>real key presses?}
  C -- no --> D[Thrown away]
  C -- yes --> E[A search looks for<br>shorter solutions]
  E --> F[Exercise with a par]
```

LazyVim's and tmux's keys are read from the programs themselves.

## Tech stack

Vi-monkey is a [Jamstack](https://jamstack.org) site. The build writes every page to a plain HTML file, a CDN serves the files, and JavaScript does the rest in your browser. One small function sends the feedback form by email. There is no other server code and no UI framework.

| Part          | Made with                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Language      | [TypeScript](https://www.typescriptlang.org) in strict mode, and plain CSS                                               |
| Editor        | [CodeMirror 6](https://codemirror.net), with [codemirror-vim](https://github.com/replit/codemirror-vim) for the Vim keys |
| Build         | [Vite](https://vite.dev), and [happy-dom](https://github.com/capricorn86/happy-dom) to write each page to HTML           |
| Offline       | A service worker and a web app manifest, both written by hand                                                            |
| Your progress | `localStorage` in your browser                                                                                           |
| Exercises     | [Neovim](https://neovim.io) works out the goals, and Chrome checks them                                                  |
| Tests         | [Vitest](https://vitest.dev) and [Playwright](https://playwright.dev)                                                    |
| Code style    | [oxlint](https://oxc.rs) and [Prettier](https://prettier.io)                                                             |
| Feedback      | A Cloudflare Pages Function with [Nodemailer](https://nodemailer.com)                                                    |
| Hosting       | [Cloudflare Pages](https://pages.cloudflare.com)                                                                         |

## Development

| Command               | What it does                                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`            | Runs the app                                                                                                                              |
| `pnpm lint`           | Checks the code with oxlint and Prettier                                                                                                  |
| `pnpm format`         | Formats the code with Prettier                                                                                                            |
| `pnpm test`           | Unit tests                                                                                                                                |
| `pnpm test:browser`   | Plays every exercise and the app itself in Chrome                                                                                         |
| `pnpm build`          | Checks types and writes a static site to `dist/`, with a file for every page                                                              |
| `pnpm make:exercises` | Rebuilds exercises, exams and key lists. Needs Neovim, LazyVim, tmux and Chrome                                                           |
| `pnpm make:screens`   | Records the LazyVim and tmux screens again, in about 6 minutes. Name keys to record only those, such as `pnpm make:screens " e" "tree a"` |
| `pnpm make:labs`      | Packs Neovim and the plugins of your LazyVim for the lab. Needs LazyVim and uv                                                            |
| `pnpm make:themes`    | Downloads the themes and reads their colours again. Needs Neovim                                                                          |

<details>
<summary><b>What is in each folder</b></summary>

| Folder                  | What is in it                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `src/lessons/`          | The lessons, a file for each chapter, and how each makes its exercises                        |
| `src/vim/`              | The editor in the page: Vim, LazyVim's own keys, and when an exercise is solved               |
| `src/practice/`         | The exercise on the page, your progress and the review plan                                   |
| `src/lab/`              | The live LazyVim and tmux. See [how they work](docs/lab.md)                                   |
| `src/terminal/`         | Draws the screens of LazyVim and tmux in the page                                             |
| `src/views/`            | The pages. A big one has a file for each of its parts                                         |
| `src/lessons/exams/`    | Chapter exam questions and their reference answers                                            |
| `src/data/`             | Exercises, exams, key lists, recorded screens and themes. `generators/` writes the JSON files |
| `functions/`            | Sends the feedback form by email, on Cloudflare Pages                                         |
| `generators/exercises/` | Checks lessons and exams in Neovim and Chrome                                                 |
| `generators/keymaps/`   | Reads the keys from LazyVim and tmux                                                          |
| `generators/screens/`   | Runs LazyVim and tmux in a closed-off folder to record their screens                          |
| `generators/labs/`      | Packs Neovim and LazyVim for the lab                                                          |
| `generators/themes/`    | The list of themes, and what reads their colours                                              |
| `generators/site/`      | Writes a file for every page, and the service worker for use without a network                |
| `tests/`                | Unit tests. Those in `tests/browser/` run in Chrome                                           |

</details>

<details>
<summary><b>How the code is written</b></summary>

- Rules and calculations are plain functions in files of their own, such as `src/practice/judge.ts`. They know nothing about the page or the time, so a test only has to call them.
- What has state is made by a function whose name begins with `create`, such as `createPlayer`. It returns the few things that others may do with it.
- `pnpm lint` keeps files below 300 lines and functions below 25 statements. The limits are in `.oxlintrc.json`.
- GitHub runs the lint, the types and all tests on every pull request.

</details>

<details>
<summary><b>Change a lesson, a screen or a theme</b></summary>

- Each chapter has a file in `src/lessons/vim/`, `lazyvim/` or `tmux/`. The `index.ts` beside it sets their order.
- After you change a lesson, run `pnpm make:exercises`. After you add a LazyVim or tmux command, also run `pnpm make:screens` with its keys. Recording needs a Mac with tmux, lazygit, git, uv, the FiraCode Nerd Font Mono, and LazyVim with the vtsls language server.
- LazyVim and tmux always run in Vi-monkey's own colours, set in `generators/screens/files/` and `src/lab/lazyvim/nvim/lua/config/look.lua`. `src/terminal/themed.ts` turns those into the colours of the theme on the page. Record the screens again after you change either.
- To add a theme, add it to the list in `generators/themes/sources.ts` and run `pnpm make:themes`.
- The titles of the lessons in search results are in `src/titles.ts`. The other titles and descriptions are in `src/pages.ts`.

</details>

### Write an exam question

Edit the chapter in `src/lessons/exams/`. Describe the result in plain words and give the ID of the lesson that taught it. Use `run` for a command or `about` for an edit in a sample file. The text in `at` sets the starting cursor. Supply the reference answer in `keys`.

Use ten questions when enough commands are available. Cover each lesson in the chapter, then draw the remaining questions from earlier chapters in the same course. Run `pnpm make:exercises` to generate `src/data/exams.json`. Every reference answer must reach its goal in Chrome.

### Publish it

```sh
SITE_URL=https://your-domain pnpm build
```

Upload `dist/` to any static host, at the root of a domain with https. `SITE_URL` adds the sitemap, the canonical links and the picture for shared links.

The feedback form needs Cloudflare Pages, which runs `functions/`, and a Gmail account with 2-Step Verification. Make an [app password](https://myaccount.google.com/apppasswords) for that account, then add two secrets to the Pages project: `GMAIL_USER`, the address, and `GMAIL_APP_PASSWORD`. They work from the next deployment on.

## Inspiration and credits

- **[Vim Hero](https://www.vim-hero.com)** showed how well short, hands-on lessons work for learning Vim. Vi-monkey is a free take on that idea with support for LazyVim and tmux.
- **[Monkeytype](https://monkeytype.com)** is where the look, the timed runs and the theme settings come from.
- The theme colours belong to their authors. Each theme project is named in [`generators/themes/sources.ts`](generators/themes/sources.ts), and on its button in the settings.
- The extra tmux keys follow [Oh my tmux!](https://github.com/gpakosz/.tmux) and [tmux-pain-control](https://github.com/tmux-plugins/tmux-pain-control).
- The LazyVim lab runs [Neovim](https://neovim.io), [nvim-wasm](https://github.com/MuNeNiCK/nvim-wasm), [LazyVim](https://www.lazyvim.org) and its plugins. Their licences are in [`src/lab/lazyvim/files/licenses.txt`](src/lab/lazyvim/files/licenses.txt).
- The icons on the LazyVim screens are a small part of [FiraCode Nerd Font Mono](https://github.com/ryanoasis/nerd-fonts), under the SIL Open Font License 1.1.

Vi-monkey is not connected to any of these projects. Its lessons, exercises and code are its own.

## License

Copyright © 2026 Simon. Vi-monkey is free software under the [GNU General Public License v3.0](LICENSE): you may use, change and share it, and if you publish your own version, its code has to be under the same license. The other projects named above keep their own licenses.
