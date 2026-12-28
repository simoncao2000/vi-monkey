// Real LazyVim and real tmux on a small sample project. Used to record the screens and, while `pnpm dev` runs, for the live
// drills. Your own setup is only read: everything runs from a copy, with a home folder and a tmux server of its own.
import { execFile, execFileSync, spawn, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { tokens } from "../../src/keys.ts";
import { COLUMNS, ROWS } from "../../src/screens.ts";
import { answers, changes, commits, ignored, manuals, serverLog, settings, stash } from "./project.ts";
import { inTmux, sceneOf } from "./scenes.ts";

const run = promisify(execFile);
const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));
const NVIM = join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local/share"), "nvim");

// ---- The sample project and the settings

const write = (to: string, files: Record<string, string>) => {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(to, name)), { recursive: true });
    writeFileSync(join(to, name), text);
  }
};
const clone = (from: string, to: string) => {
  if (!existsSync(from)) throw new Error(`${from} is missing. Install LazyVim, the vtsls language server and the JavaScript and TypeScript parsers first.`);
  mkdirSync(dirname(to), { recursive: true });
  return run("cp", ["-Rc", from, to]);
};
/** The plugins of a LazyVim without extras. Others you have would show up in its lists. */
const PLUGINS = ["LazyVim", "blink.cmp", "bufferline.nvim", "catppuccin", "conform.nvim", "flash.nvim", "friendly-snippets", "gitsigns.nvim", "grug-far.nvim", "lazy.nvim", "lazydev.nvim", "lualine.nvim", "mason-lspconfig.nvim", "mason.nvim", "mini.ai", "mini.icons", "mini.pairs", "noice.nvim", "nui.nvim", "nvim-lint", "nvim-lspconfig", "nvim-treesitter", "nvim-treesitter-textobjects", "nvim-ts-autotag", "persistence.nvim", "plenary.nvim", "snacks.nvim", "todo-comments.nvim", "tokyonight.nvim", "trouble.nvim", "ts-comments.nvim", "which-key.nvim"];

/** The text of the plugins, to find the icons they use. */
export const pluginText = () => execFileSync("find", [...PLUGINS.map((name) => join(NVIM, "lazy", name)), "-name", "*.lua", "-exec", "cat", "{}", "+"], { encoding: "utf8", maxBuffer: 1e8 });
/** Only for LazyVim, so the tmux drills also work without it. */
async function copyLazyVim(base: string) {
  const data = join(base, "data/nvim");
  await Promise.all([
    ...PLUGINS.map((name) => clone(join(NVIM, "lazy", name), join(data, "lazy", name))),
    ...["parser", "parser-info", "queries"].map((name) => clone(join(NVIM, "site", name), join(data, "site", name))),
    clone(join(NVIM, "mason/packages/vtsls"), join(data, "mason/packages/vtsls")),
    clone(join(NVIM, "mason/registries"), join(data, "mason/registries")),
  ]);
}

/** The folder every session is copied from. */
function prepare(base: string) {
  const shop = join(base, "home/shop");
  const env = { ...process.env, HOME: join(base, "home"), GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
  const git = (args: string[], more = {}) => execFileSync("git", args, { cwd: shop, env: { ...env, ...more }, stdio: "pipe" });
  mkdirSync(shop, { recursive: true });
  git(["init", "-q", "-b", "main"]);
  for (const [name, value] of Object.entries({ "user.name": "Mia", "user.email": "mia@example.com" })) git(["config", name, value]);
  for (const { by, at, message, files } of commits) {
    write(shop, files);
    git(["add", "."]);
    const who = { GIT_AUTHOR_NAME: by, GIT_AUTHOR_EMAIL: `${by.toLowerCase()}@example.com`, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at };
    git(["commit", "-qm", message], who);
  }
  git(["remote", "add", "origin", "https://github.com/mia/shop.git"]);
  git(["update-ref", "refs/remotes/origin/main", "HEAD~1"]);
  git(["symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main"]);
  write(shop, stash);
  git(["stash", "push", "-qm", "Try another name"], { GIT_COMMITTER_DATE: commits.at(-1)!.at });
  write(shop, { ...ignored, ...changes });

  const bin = join(base, "bin");
  mkdirSync(bin, { recursive: true });
  mkdirSync(join(base, "config/lazygit"), { recursive: true });
  write(join(base, "config/nvim"), settings);
  copyFileSync("scripts/screens/init.lua", join(base, "config/nvim/lua/config/lazy.lua"));
  write(join(base, "home/projects"), { "blog/package.json": "{}\n", "game/package.json": "{}\n" });
  copyFileSync("scripts/clipboard.lua", join(base, "config/clipboard.lua"));
  writeFileSync(join(base, "config/lazygit/config.yml"), "disableStartupPopups: true\nupdate: { method: never }\ngit: { autoFetch: false }\n");
  for (const [kind, items] of Object.entries(answers)) {
    writeFileSync(join(bin, `${kind}-all.json`), JSON.stringify(items));
    writeFileSync(join(bin, `${kind}-open.json`), JSON.stringify(items.filter((i) => i.state === "OPEN")));
  }
  writeFileSync(join(bin, "gh"), `#!/bin/sh\ncase "$*" in\n  "repo view"*) echo mia/shop ;;\n  *"--state all"*) cat "$(dirname "$0")/$1-all.json" ;;\n  *list*) cat "$(dirname "$0")/$1-open.json" ;;\n  *) echo '{"data":{"repository":{"pullRequest":{"reviewThreads":{"nodes":[]},"reviews":{"nodes":[]},"comments":{"nodes":[]}}}}}' ;;\nesac\n`);
  writeFileSync(join(bin, "man"), `#!/bin/sh\n[ "$1" = -k ] || exec /usr/bin/man "$@"\ncat <<'END'\n${manuals.join("\n")}\nEND\n`);
  // What the learner's settings file has, and what keeps the screen the same on every computer.
  writeFileSync(join(base, "home/.tmux.conf"), `${readFileSync("public/tmux.conf", "utf8")}
set -g default-command sh
set -g status-right ""
set -g automatic-rename off
set -g allow-rename off
set -g display-time 3000
set -g display-panes-time 3000
set -s set-clipboard off
`);
  writeFileSync(join(bin, "server.log"), serverLog);
  // A script cannot pass its own PS1 on, so the shell itself sets the prompt.
  writeFileSync(join(bin, "sh"), "#!/bin/sh\nPS1='$ ' exec /bin/sh \"$@\"\n");
  // Runs a command as if it was typed, then leaves the shell.
  writeFileSync(join(bin, "show"), `#!/bin/sh\nprintf '$ %s\\n' "$*"\n"$@"\nexec sh\n`);
  writeFileSync(join(bin, "serve"), `#!/bin/sh\ncat "$(dirname "$0")/server.log"\nexec tail -f /dev/null\n`);
  // A window of its own for each recording. The last line keeps a prompt on screen after quitting.
  writeFileSync(join(bin, "start"), `#!/bin/sh
here="$1"; shift
export HOME="$here/home" XDG_CONFIG_HOME="$here/config" XDG_DATA_HOME="$here/data" XDG_STATE_HOME="$here/state" XDG_CACHE_HOME="$here/cache"
export PATH="$here/bin:$here/data/nvim/mason/packages/vtsls/node_modules/.bin:$PATH" SHELL=/bin/sh PS1='$ ' COLORTERM=truecolor LANG=en_US.UTF-8 GIT_CONFIG_GLOBAL=/dev/null
unset GH_TOKEN GITHUB_TOKEN TMUX TMUX_PANE USER LOGNAME ENV
cd "$HOME/shop"
if [ "$1" = tmux ]; then
  export TMUX_TMPDIR="$here" GIT_PAGER=cat
  tmux new -d -s blog -n post "cd ../projects/blog; exec show ls"
  tmux new -d -s shop -n code "show cat src/cart.ts"
  tmux neww -d -t shop: -n server "show serve"
  tmux neww -d -t shop: -n git "show git status"
  # If the dev server is killed, nobody else stops this tmux.
  trap "tmux kill-server" EXIT
  trap exit HUP TERM
  tmux attach -t shop
  sh
  exit
fi
nvim --cmd "luafile $XDG_CONFIG_HOME/clipboard.lua" src/api/orders.ts src/cart.ts src/tax.ts -c "b cart.ts" -c "call cursor(21, 22)"
exec sh
`);
  for (const name of ["gh", "man", "sh", "show", "serve", "start"]) chmodSync(join(bin, name), 0o755);
}

// ---- One LazyVim

/** Text in terminal codes, and "column row shown shape" of the cursor. */
export type Shot = { text: string; cursor: string };
export type Session = Awaited<ReturnType<typeof start>>;

const NAMES: Record<string, string> = {
  "<Esc>": "Escape", "<CR>": "Enter", "<BS>": "BSpace", "<Tab>": "Tab", " ": "Space",
  "<ArrowUp>": "Up", "<ArrowDown>": "Down", "<ArrowLeft>": "Left", "<ArrowRight>": "Right",
};
const quote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`;
const keyCommand = (token: string) => {
  const name = NAMES[token] ?? (/^<[CA]-.>$/.test(token) ? token.slice(1, -1).replace("A-", "M-") : undefined);
  return name ? `send-keys ${quote(name)}` : token.length > 1 && token.startsWith("<") ? null : `send-keys -l ${quote(token)}`;
};

/** The tmux of a drill runs on its own, so it has to be told to stop. */
const stopTmux = (here: string) => {
  for (const folder of existsSync(here) ? readdirSync(here).filter((name) => name.startsWith("tmux-")) : []) spawnSync("tmux", ["-S", join(here, folder, "default"), "kill-server"], { stdio: "ignore" });
};
const remove = (root: string) => {
  for (const name of existsSync(root) ? readdirSync(root) : []) stopTmux(join(root, name));
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
};

/** Starts LazyVim or tmux. tmux's control mode takes commands on its input, and says when the screen changes. */
async function start(root: string, name: string, env: Record<string, string>, program: "nvim" | "tmux") {
  const base = join(root, "base");
  const here = join(root, name);
  // The plugins are only read, so all sessions share them.
  mkdirSync(join(here, "data/nvim"), { recursive: true });
  if (program === "nvim") for (const shared of ["lazy", "site", "mason"]) symlinkSync(join(base, "data/nvim", shared), join(here, "data/nvim", shared));
  await Promise.all(["home", "config", "bin"].map((part) => run("cp", ["-Rc", join(base, part), join(here, part)])));

  const client = spawn("tmux", ["-S", join(here, "tmux"), "-f", join(base, "tmux.conf"), "-C", "new-session", "-x", String(COLUMNS), "-y", String(ROWS),
    ...Object.entries(env).flatMap(([k, v]) => ["-e", `${k}=${v}`]), join(here, "bin/start"), here, program], { env: { ...process.env, TMUX: "" }, stdio: ["pipe", "pipe", "ignore"] });
  let onOutput = () => {};
  let ended = false;
  // Answers come in the order of the commands. The first one belongs to new-session itself.
  const waiting: ((lines: string[]) => void)[] = [() => {}];
  let block: { end: RegExp; lines: string[] } | null = null;
  createInterface({ input: client.stdout }).on("line", (line) => {
    if (block?.end.test(line)) {
      waiting.shift()!(block.lines);
      block = null;
    } else if (block) block.lines.push(line);
    else if (line.startsWith("%begin ")) block = { end: new RegExp(`^%(end|error) ${line.slice(7)}$`), lines: [] };
    else if (line.startsWith("%output ")) onOutput();
  });
  const over = () => {
    ended = true;
    for (const answer of waiting.splice(0)) answer([]);
  };
  client.on("error", over).on("close", over);
  client.stdin.on("error", () => {});
  const ask = (command: string) => new Promise<string[]>((answer) => {
    if (ended) return answer([]);
    waiting.push(answer);
    client.stdin.write(`${command}\n`);
  });

  // Without its client the session ends, so nothing keeps running after this process.
  void ask("set destroy-unattached on");
  void ask(`refresh-client -C ${COLUMNS}x${ROWS}`);

  const key = async (token: string) => {
    const command = keyCommand(token);
    if (command) await ask(command);
  };
  const press = async (keys: string) => void (await Promise.all(tokens(keys).map(key)));
  const look = async (): Promise<Shot> => {
    const [text, cursor] = await Promise.all([ask("capture-pane -p -e -N"), ask('display-message -p "#{cursor_x} #{cursor_y} #{cursor_flag} #{cursor_shape}"')]);
    // Links are written as codes around the text. Only the text is wanted.
    return { text: text.join("\n").replace(/\x1b\]8;[^\x1b]*\x1b\\/g, ""), cursor: cursor.join("") };
  };
  /** Waits until nothing has moved for a while. Some windows load in steps. */
  const still = async (quiet = 700, most = 9000) => {
    let shot = await look();
    const began = Date.now();
    for (let since = began; Date.now() - since < quiet && Date.now() - began < most && !ended; ) {
      await nap(40);
      const now = await look();
      if (now.text !== shot.text || now.cursor !== shot.cursor) since = Date.now();
      shot = now;
    }
    return shot;
  };
  const until = async (text: string, most: number) => {
    for (const began = Date.now(); Date.now() - began < most && !ended; await nap(40)) if ((await look()).text.replace(/\x1b\[[\d;:]*m/g, "").includes(text)) return;
    throw new Error(`"${text}" did not show up`);
  };
  return {
    key, press, look, still, until,
    ended: () => ended,
    /** Calls back when the screen may have changed. */
    watch: (callback: () => void) => (onOutput = callback),
    async close() {
      onOutput = () => {};
      client.stdin.end();
      if (!ended) await new Promise((done) => client.on("close", done));
      stopTmux(here);
      rmSync(here, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

/** Prepares the folder, then opens sessions from it. */
export async function openStage() {
  for (const [name, pid] of readdirSync("/tmp").flatMap((n) => { const m = /^vm-(\d+)-\w{6}$/.exec(n); return m ? [[n, Number(m[1])] as const] : []; })) {
    // Left behind by a run that was killed.
    try { process.kill(pid, 0); } catch { remove(join("/tmp", name)); }
  }
  // A short path, because some windows show it.
  const root = mkdtempSync(`/tmp/vm-${process.pid}-`);
  const clear = () => remove(root);
  process.on("exit", clear);
  const base = join(root, "base");
  prepare(base);
  let lazyvim: Promise<void> | undefined;
  writeFileSync(join(base, "tmux.conf"), "set -g status off\nset -g escape-time 0\n");
  let count = 0;
  const all = new Set<Session>();
  return {
    /** Opens LazyVim or tmux where the recording of `id` starts. */
    async open(id: string) {
      const scene = sceneOf(id);
      const tmux = inTmux(id);
      if (!tmux) await (lazyvim ??= copyLazyVim(base));
      const session = await start(root, `s${count++}`, scene.env ?? {}, tmux ? "tmux" : "nvim");
      all.add(session);
      try {
        for (const text of tmux ? ["[shop]"] : ["Cannot find name 'prise'", "This rate is written by hand"]) await session.until(text, 15_000);
        await session.still(400);
        for (const part of [scene.before ?? []].flat().flatMap((step) => step.split(/(?<=<CR>|<Esc>|<Tab>)|(?=<C-)/))) if (part) await session.press(part), await session.still(250, 4000);
        if (scene.wait) await session.until(scene.wait, 5000);
        return session;
      } catch (error) {
        await session.close();
        throw error;
      }
    },
    async close() {
      await Promise.all([...all].map((session) => session.close()));
      process.off("exit", clear);
      clear();
    },
  };
}

// ---- From terminal colours to CSS

const hex = (rgb: number[]) => `#${rgb.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
const ANSI = ["#1b1d2b", "#ff757f", "#c3e88d", "#ffc777", "#82aaff", "#c099ff", "#86e1fc", "#c8d3f5", "#444a73", "#ff757f", "#c3e88d", "#ffc777", "#82aaff", "#c099ff", "#86e1fc", "#ffffff"];
const paletteColour = (n: number) => (n < 16 ? ANSI[n]! : n > 231 ? hex(Array(3).fill(8 + (n - 232) * 10)) : hex([Math.floor((n - 16) / 36), Math.floor((n - 16) / 6) % 6, (n - 16) % 6].map((v) => (v ? v * 40 + 55 : 0))));

/** The rows of a screen, each as text and CSS by turns. */
export function paint(text: string): string[][] {
  let [fg, bg, line, flags] = ["", "", "", new Set<string>()];
  const css = () => {
    const [front, back] = flags.has("reverse") ? [bg || "#222436", fg || "#c8d3f5"] : [fg, bg];
    return [front && `color:${front}`, back && `background:${back}`, flags.has("bold") && "font-weight:600", flags.has("italic") && "font-style:italic", flags.has("dim") && "opacity:.6",
      (flags.has("underline") || flags.has("strike")) && `text-decoration:${[flags.has("underline") && "underline", flags.has("strike") && "line-through"].filter(Boolean).join(" ")}${flags.has("curl") ? " wavy" : ""}${line ? ` ${line}` : ""}`].filter(Boolean).join(";");
  };
  const apply = (codes: string) => {
    const parts = codes.split(";");
    for (let i = 0; i < parts.length; i++) {
      const [code, ...sub] = parts[i]!.split(":").map(Number) as [number, ...number[]];
      const colour = () => {
        if (sub.length) return sub[0] === 2 ? hex(sub.slice(-3)) : paletteColour(sub[1]!);
        const kind = Number(parts[++i]);
        return kind === 2 ? hex([Number(parts[++i]), Number(parts[++i]), Number(parts[++i])]) : paletteColour(Number(parts[++i]));
      };
      if (!code) [fg, bg, line, flags] = ["", "", "", new Set()];
      else if (code === 1) flags.add("bold");
      else if (code === 2) flags.add("dim");
      else if (code === 3) flags.add("italic");
      else if (code === 4) sub[0] === 0 ? flags.delete("underline") : (flags.add("underline"), sub[0] === 3 ? flags.add("curl") : flags.delete("curl"));
      else if (code === 7) flags.add("reverse");
      else if (code === 9) flags.add("strike");
      else if (code === 22) flags.delete("bold"), flags.delete("dim");
      else if (code === 23) flags.delete("italic");
      else if (code === 24) flags.delete("underline"), flags.delete("curl");
      else if (code === 27) flags.delete("reverse");
      else if (code === 29) flags.delete("strike");
      else if (code === 38) fg = colour();
      else if (code === 48) bg = colour();
      else if (code === 58) line = colour();
      else if (code === 39) fg = "";
      else if (code === 49) bg = "";
      else if (code === 59) line = "";
      else if (code >= 30 && code <= 37) fg = ANSI[code - 30]!;
      else if (code >= 40 && code <= 47) bg = ANSI[code - 40]!;
      else if (code >= 90 && code <= 97) fg = ANSI[code - 82]!;
      else if (code >= 100 && code <= 107) bg = ANSI[code - 92]!;
    }
  };
  return text.split("\n").map((row) => {
    const runs: string[] = [];
    for (const part of row.split(/(\x1b\[[\d;:]*m)/)) {
      if (part.startsWith("\x1b[")) apply(part.slice(2, -1));
      else if (part) {
        const style = css();
        if (runs.at(-1) === style) runs[runs.length - 2] += part;
        else runs.push(part, style);
      }
    }
    return runs;
  });
}
export const cursorOf = ({ cursor }: Shot): [x: number, y: number, bar: number] | undefined => {
  const [x, y, shown, shape] = cursor.split(" ");
  return shown === "1" ? [Number(x), Number(y), shape === "bar" ? 1 : 0] : undefined;
};
