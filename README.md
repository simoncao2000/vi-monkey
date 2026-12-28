# Vimonkey

Practise Vim, LazyVim and tmux keys in the browser. 69 Vim lessons, 46 LazyVim lessons, 13 tmux lessons, timed runs and spaced review. After each lesson or run you see the shortest solution to every drill. Free, local, no account.

## Run it

```
pnpm install
pnpm dev
```

Open the address it prints. You need a physical keyboard.

- `ctrl+enter` starts the drill over, or restarts a timed run.
- `ctrl+/` shows the keys.

The Vim, LazyVim and tmux pages each link to a printable list of every key, and each key links to its lesson.

## Live LazyVim and tmux

While `pnpm dev` runs, the LazyVim and tmux drills run the real programs in the drill window. After you solve a drill, keep typing to try things out, and press `ctrl+enter` for the next one. If you type nothing, it moves on by itself after 2 seconds.

- LazyVim drills need tmux and your own LazyVim, with the vtsls language server and the JavaScript and TypeScript parsers. `space g g` also needs lazygit. The first one takes about 3 seconds to start.
- tmux drills need only tmux.
- They work on a made-up project in a temporary folder, with a home folder and a tmux server of their own. Your files, settings, clipboard and tmux sessions are not touched. It is still a real shell, though: a command that names another folder on your computer runs there.
- Each LazyVim uses about 430 MB, and up to three can run at a time. They stop when you leave the lesson.
- The dev server offers this only on your own computer. With `pnpm dev --host` it is off.

Without those programs, in timed runs, and in the site that `pnpm build` makes, the drills show recorded screens instead.

The tmux lessons use tmux's own keys plus a few popular ones. Those need the settings in `public/tmux.conf`, which the tmux page offers as a download.

On Windows and Linux the browser keeps `ctrl+t` and `ctrl+n` for itself, so you cannot press three of the LazyVim keys there: a new tab page from the search window, a terminal from the file tree, and the next suggestion. On a Mac they work.

Progress is saved in this browser only. Clearing the browser's data clears it.

## Publish it

```
SITE_URL=https://your-domain pnpm build
```

Then upload `dist/` to any static host, at the root of a domain. Every lesson, key list and course has its own address, title and description, and its text is in the file, so search engines can read it without running the app. `SITE_URL` adds what needs full addresses: the sitemap, canonical links, facts about each page for Google, and the picture shown when someone shares a link. Without it those are left out.

After the first upload, add the site to [Google Search Console](https://search.google.com/search-console) and submit `https://your-domain/sitemap.xml` there.

Titles and descriptions are in `src/pages.ts`. `scripts/pages.ts` writes the files.

## Change it

| Command | What it does |
|---|---|
| `pnpm build` | Checks types and writes a static site to `dist/`, with a file for every page |
| `pnpm test` | Unit tests |
| `pnpm test:browser` | Plays all 2,560 drills, their shortest solutions and the app itself in Chrome, and tries live LazyVim and tmux |
| `pnpm drills` | Regenerates `src/drills.json`, `src/lazyvim.json` and `src/tmux.json`. Needs Neovim, LazyVim with its JavaScript parser, tmux and Chrome |
| `pnpm screens` | Records the LazyVim and tmux screens in `src/screens.json` and their icon font again, in about 4 minutes. Add keys to record only those, such as `pnpm screens " e" "tree a"` |

Lessons live in `src/lessons/`. After changing one, run `pnpm drills`: Neovim works out each goal, and Chrome must reach the same goal with real key presses. It then looks for shorter solutions and checks each one the same way.

LazyVim keys come from your installed copy of LazyVim, run with its default settings in a temporary folder. Your own Neovim setup and your clipboard are not changed. tmux keys come from tmux itself, started with `public/tmux.conf`.

After adding a LazyVim or tmux command, run `pnpm drills` and then `pnpm screens` with its keys. Recording needs a Mac with tmux, lazygit, git, uv, the FiraCode Nerd Font Mono, and LazyVim with the vtsls language server.

## Credits

The keys that `public/tmux.conf` adds follow [Oh my tmux!](https://github.com/gpakosz/.tmux) and [tmux-pain-control](https://github.com/tmux-plugins/tmux-pain-control). The file itself is our own.

The icons in the LazyVim screens are a small part of [FiraCode Nerd Font Mono](https://github.com/ryanoasis/nerd-fonts), under the SIL Open Font License 1.1.
