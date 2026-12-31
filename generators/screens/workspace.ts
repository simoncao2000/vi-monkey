// The folder every session is copied from: a sample project, settings, and the plugins of your LazyVim.
import { execFile, execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { answers, changes, commits, ignored, manuals, serverLog, settings, stash } from "../../src/lab/project.ts";

const FILES = "generators/screens/files";
const run = promisify(execFile);
const NVIM = join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local/share"), "nvim");

const write = (to: string, files: Record<string, string>) => {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(to, name)), { recursive: true });
    writeFileSync(join(to, name), text);
  }
};
const clone = (from: string, to: string, how = "-Rc") => {
  if (!existsSync(from))
    throw new Error(
      `${from} is missing. Install LazyVim, the vtsls language server and the JavaScript and TypeScript parsers first.`,
    );
  mkdirSync(dirname(to), { recursive: true });
  return run("cp", [how, from, to]);
};
/** The plugins of a LazyVim without extras. Others you have would show up in its lists. */
const PLUGINS = [
  "LazyVim",
  "blink.cmp",
  "bufferline.nvim",
  "catppuccin",
  "conform.nvim",
  "flash.nvim",
  "friendly-snippets",
  "gitsigns.nvim",
  "grug-far.nvim",
  "lazy.nvim",
  "lazydev.nvim",
  "lualine.nvim",
  "mason-lspconfig.nvim",
  "mason.nvim",
  "mini.ai",
  "mini.icons",
  "mini.pairs",
  "noice.nvim",
  "nui.nvim",
  "nvim-lint",
  "nvim-lspconfig",
  "nvim-treesitter",
  "nvim-treesitter-textobjects",
  "nvim-ts-autotag",
  "persistence.nvim",
  "plenary.nvim",
  "snacks.nvim",
  "todo-comments.nvim",
  "tokyonight.nvim",
  "trouble.nvim",
  "ts-comments.nvim",
  "which-key.nvim",
];

/** Only for LazyVim, so the tmux recordings also work without it. */
export async function copyLazyVim(base: string) {
  const data = join(base, "data/nvim");
  await Promise.all([
    ...PLUGINS.map((name) => clone(join(NVIM, "lazy", name), join(data, "lazy", name))),
    // The queries are links into your own folder, which the fence keeps closed.
    ...["parser", "parser-info", "queries"].map((name) =>
      clone(join(NVIM, "site", name), join(data, "site", name), "-RcL"),
    ),
    clone(join(NVIM, "mason/packages/vtsls"), join(data, "mason/packages/vtsls")),
    clone(join(NVIM, "mason/registries"), join(data, "mason/registries")),
  ]);
}

/** The sample project with its history, in git: commits, a stash and some changes. */
function makeShop(home: string) {
  const shop = join(home, "shop");
  const env = { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
  const git = (args: string[], more = {}) =>
    execFileSync("git", args, { cwd: shop, env: { ...env, ...more }, stdio: "pipe" });
  mkdirSync(shop, { recursive: true });
  git(["init", "-q", "-b", "main"]);
  for (const [name, value] of Object.entries({ "user.name": "Mia", "user.email": "mia@example.com" }))
    git(["config", name, value]);
  for (const { by, at, message, files } of commits) {
    write(shop, files);
    git(["add", "."]);
    const who = {
      GIT_AUTHOR_NAME: by,
      GIT_AUTHOR_EMAIL: `${by.toLowerCase()}@example.com`,
      GIT_AUTHOR_DATE: at,
      GIT_COMMITTER_DATE: at,
    };
    git(["commit", "-qm", message], who);
  }
  git(["remote", "add", "origin", "https://github.com/mia/shop.git"]);
  git(["update-ref", "refs/remotes/origin/main", "HEAD~1"]);
  git(["symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main"]);
  write(shop, stash);
  git(["stash", "push", "-qm", "Try another name"], { GIT_COMMITTER_DATE: commits.at(-1)!.at });
  write(shop, { ...ignored, ...changes });
}

/** The settings of the programs that run there. */
function addSettings(base: string) {
  mkdirSync(join(base, "config/lazygit"), { recursive: true });
  write(join(base, "config/nvim"), settings);
  copyFileSync(`${FILES}/init.lua`, join(base, "config/nvim/lua/config/lazy.lua"));
  copyFileSync("src/lab/lazyvim/nvim/lua/config/look.lua", join(base, "config/nvim/lua/config/look.lua"));
  copyFileSync("generators/exercises/private-clipboard.lua", join(base, "config/clipboard.lua"));
  copyFileSync(`${FILES}/lazygit.yml`, join(base, "config/lazygit/config.yml"));
  // What the learner's settings file has, and what keeps the screen the same on every computer.
  writeFileSync(
    join(base, "home/.tmux.conf"),
    ["public/tmux.conf", `${FILES}/tmux.conf`].map((file) => readFileSync(file, "utf8")).join("\n"),
  );
}

/** Stand-ins for programs that would need the network, such as `gh`, and what they answer. */
function addPrograms(bin: string) {
  cpSync(`${FILES}/bin`, bin, { recursive: true });
  for (const [kind, items] of Object.entries(answers)) {
    writeFileSync(join(bin, `${kind}-all.json`), JSON.stringify(items));
    writeFileSync(join(bin, `${kind}-open.json`), JSON.stringify(items.filter((i) => i.state === "OPEN")));
  }
  writeFileSync(join(bin, "manuals.txt"), `${manuals.join("\n")}\n`);
  writeFileSync(join(bin, "server.log"), serverLog);
}

/** The folder every session is copied from. */
export function prepare(base: string) {
  makeShop(join(base, "home"));
  write(join(base, "home/projects"), { "blog/package.json": "{}\n", "game/package.json": "{}\n" });
  addSettings(base);
  addPrograms(join(base, "bin"));
}
