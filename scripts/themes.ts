// Reads the colours of popular Neovim themes out of the themes themselves, into src/data/themes.json.
// `pnpm themes` downloads them first. A folder of earlier downloads can be given instead.
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { COLOURS, type Theme } from "../src/themes.ts";
import { contrast, isLight, mix } from "../src/colour.ts";
import { fenced } from "./terminal/fence.ts";

type Variant = [name: string, scheme: string, background?: "light" | "dark", setup?: string];
/** `accent` is the highlight group whose colour the theme is known for. */
type Source = { repo: string; accent?: string; variants: Variant[] };

/** By stars on GitHub, December 2026. All have a licence that lets anyone reuse them. */
const SOURCES: Source[] = [
  {
    repo: "folke/tokyonight.nvim",
    variants: ["night", "storm", "moon", "day"].map((v) => [`tokyonight ${v}`, `tokyonight-${v}`]),
  },
  {
    repo: "catppuccin/nvim",
    accent: "@keyword",
    variants: ["mocha", "macchiato", "frappe", "latte"].map((v) => [`catppuccin ${v}`, `catppuccin-${v}`]),
  },
  {
    repo: "rebelot/kanagawa.nvim",
    variants: ["wave", "dragon", "lotus"].map((v) => [`kanagawa ${v}`, `kanagawa-${v}`]),
  },
  {
    repo: "sainnhe/everforest",
    variants: [
      ["everforest", "everforest", "dark"],
      ["everforest light", "everforest", "light"],
    ],
  },
  {
    repo: "EdenEast/nightfox.nvim",
    variants: ["nightfox", "duskfox", "nordfox", "terafox", "carbonfox", "dayfox", "dawnfox"].map((v) => [v, v]),
  },
  {
    repo: "rose-pine/neovim",
    accent: "@string",
    variants: [
      ["rose pine", "rose-pine-main"],
      ["rose pine moon", "rose-pine-moon"],
      ["rose pine dawn", "rose-pine-dawn"],
    ],
  },
  {
    repo: "sainnhe/gruvbox-material",
    accent: "@type",
    variants: [
      ["gruvbox material", "gruvbox-material", "dark"],
      ["gruvbox material light", "gruvbox-material", "light"],
    ],
  },
  {
    repo: "ellisonleao/gruvbox.nvim",
    accent: "@type",
    variants: [
      ["gruvbox", "gruvbox", "dark"],
      ["gruvbox light", "gruvbox", "light"],
    ],
  },
  {
    repo: "projekt0n/github-nvim-theme",
    accent: "Constant",
    variants: [
      ["github dark", "github_dark_default"],
      ["github dimmed", "github_dark_dimmed"],
      ["github light", "github_light_default"],
    ],
  },
  {
    repo: "navarasu/onedark.nvim",
    variants: ["dark", "darker", "cool", "deep", "warm", "light"].map((v) => [
      v === "dark" ? "onedark" : `onedark ${v}`,
      "onedark",
      v === "light" ? "light" : "dark",
      `require("onedark").setup({ style = "${v}" })`,
    ]),
  },
  {
    repo: "sainnhe/sonokai",
    accent: "@function",
    variants: ["default", "andromeda", "atlantis", "shusia", "maia", "espresso"].map((v) => [
      v === "default" ? "sonokai" : `sonokai ${v}`,
      "sonokai",
      "dark",
      `vim.g.sonokai_style = "${v}"`,
    ]),
  },
  {
    repo: "nyoom-engineering/oxocarbon.nvim",
    accent: "@keyword",
    variants: [
      ["oxocarbon", "oxocarbon", "dark"],
      ["oxocarbon light", "oxocarbon", "light"],
    ],
  },
  {
    repo: "scottmckendry/cyberdream.nvim",
    accent: "@type",
    variants: [
      ["cyberdream", "cyberdream"],
      ["cyberdream light", "cyberdream-light"],
    ],
  },
  { repo: "bluz71/vim-moonfly-colors", variants: [["moonfly", "moonfly"]] },
  { repo: "vague-theme/vague.nvim", accent: "@keyword", variants: [["vague", "vague"]] },
  {
    repo: "zenbones-theme/zenbones.nvim",
    accent: "Constant",
    variants: ["zenbones", "rosebones", "forestbones", "tokyobones", "kanagawabones"].flatMap((v): Variant[] => [
      [v, v, "dark", "vim.g.bones_compat = 1"],
      ...(v === "kanagawabones" ? [] : [[`${v} light`, v, "light", "vim.g.bones_compat = 1"] as Variant]),
    ]),
  },
  { repo: "olimorris/onedarkpro.nvim", accent: "@keyword", variants: [["vaporwave", "vaporwave"]] },
  { repo: "AlexvZyl/nordic.nvim", accent: "@keyword", variants: [["nordic", "nordic"]] },
  {
    repo: "craftzdog/solarized-osaka.nvim",
    variants: [
      ["solarized osaka", "solarized-osaka", "dark", 'require("solarized-osaka").setup({ transparent = false })'],
    ],
  },
  {
    repo: "sainnhe/edge",
    accent: "@keyword",
    variants: [
      ["edge", "edge", "dark"],
      ["edge light", "edge", "light"],
    ],
  },
  {
    repo: "Mofiqul/vscode.nvim",
    accent: "@keyword",
    variants: [
      ["vscode dark", "vscode", "dark"],
      ["vscode light", "vscode", "light"],
    ],
  },
  {
    repo: "savq/melange-nvim",
    variants: [
      ["melange", "melange", "dark"],
      ["melange light", "melange", "light"],
    ],
  },
  { repo: "bluz71/vim-nightfly-colors", variants: [["nightfly", "nightfly"]] },
  {
    repo: "Mofiqul/dracula.nvim",
    accent: "@keyword",
    variants: [
      ["dracula", "dracula"],
      ["dracula soft", "dracula-soft"],
    ],
  },
  {
    repo: "loctvl842/monokai-pro.nvim",
    accent: "@string",
    variants: [
      ["monokai pro", "monokai-pro"],
      ...["classic", "machine", "octagon", "ristretto", "spectrum", "light"].map((v): Variant => [
        `monokai ${v}`,
        `monokai-pro-${v}`,
      ]),
    ],
  },
  {
    repo: "webhooked/kanso.nvim",
    variants: ["zen", "ink", "mist", "pearl"].map((v) => [`kanso ${v}`, `kanso-${v}`]),
  },
  { repo: "slugbyte/lackluster.nvim", accent: "@string", variants: [["lackluster", "lackluster"]] },
  { repo: "dgox16/oldworld.nvim", accent: "@keyword", variants: [["oldworld", "oldworld"]] },
  { repo: "gbprod/nord.nvim", variants: [["nord", "nord"]] },
  { repo: "eldritch-theme/eldritch.nvim", accent: "@string", variants: [["eldritch", "eldritch"]] },
  {
    repo: "maxmx03/solarized.nvim",
    variants: [
      ["solarized dark", "solarized", "dark"],
      ["solarized light", "solarized", "light"],
    ],
  },
  {
    repo: "ayu-theme/ayu-vim",
    accent: "@function",
    variants: ["dark", "mirage", "light"].map((v) => [
      `ayu ${v}`,
      "ayu",
      v === "light" ? "light" : "dark",
      `vim.g.ayucolor = "${v}"`,
    ]),
  },
  {
    repo: "neovim/neovim",
    variants: [
      ["neovim", "default", "dark"],
      ["neovim light", "default", "light"],
    ],
  },
];

/** Where each colour comes from: the first of these highlight groups that has one. */
const GROUPS: Partial<Record<(typeof COLOURS)[number], string[]>> = {
  bg: ["Normal.bg"],
  text: ["Normal.fg"],
  dim: ["Comment.fg"],
  line: ["LineNr.fg", "NonText.fg"],
  error: ["DiagnosticError.fg", "ErrorMsg.fg"],
  "code-keyword": ["@keyword.fg", "Statement.fg"],
  "code-string": ["@string.fg", "Constant.fg"],
  "code-number": ["@number.fg", "Constant.fg"],
  "code-call": ["@function.fg", "Identifier.fg"],
  "code-punct": ["@punctuation.delimiter.fg", "Delimiter.fg", "Operator.fg"],
  teal: ["@type.fg", "Type.fg", "Special.fg"],
};
/** Panels are a little darker or lighter than the page. Not every theme has such a colour, and some use the page's. */
const PANELS = ["NormalFloat.bg", "StatusLine.bg", "CursorLine.bg", "ColorColumn.bg"];

const here = process.argv[2] ?? mkdtempSync(join(tmpdir(), "vm-themes-"));
const work = mkdtempSync(join(tmpdir(), "vm-themes-run-"));
const folderOf = (repo: string) => join(here, repo.replace("/", "__"));
const run = promisify(execFile);

async function read({ repo, accent = "@function" }: Source, [name, scheme, background, setup = ""]: Variant) {
  const wanted = [...new Set([...Object.values(GROUPS).flat(), ...PANELS, `${accent}.fg`])];
  const home = mkdtempSync(join(work, "home-"));
  const script = join(home, "read.lua");
  writeFileSync(
    script,
    `vim.o.termguicolors = true
vim.opt.rtp:prepend(${JSON.stringify(join(home, "theme"))})
${background ? `vim.o.background = "${background}"` : ""}
${setup}
vim.cmd.colorscheme("${scheme}")
local found = {}
for _, key in ipairs({ ${wanted.map((w) => JSON.stringify(w)).join(", ")} }) do
  local group, part = key:match("(.+)%.(.+)")
  local hl = vim.api.nvim_get_hl(0, { name = group, link = false })
  if hl.reverse then hl.fg, hl.bg = hl.bg, hl.fg end
  if hl[part] then found[key] = ("#%06x"):format(hl[part]) end
end
io.stdout:write(vim.json.encode(found))
`,
  );
  // The fence reads nothing outside its own folder, so the theme goes in there.
  if (repo !== "neovim/neovim") execFileSync("cp", ["-R", folderOf(repo), join(home, "theme")]);
  const [command, ...args] = fenced(home, ["nvim", "--clean", "--headless", "-l", script]);
  const { stdout } = await run(command!, args, { env: { PATH: process.env.PATH, HOME: home, XDG_CACHE_HOME: home } });
  const found = JSON.parse(stdout) as Record<string, string>;

  const first = (groups: string[]) => groups.map((g) => found[g]).find(Boolean);
  const bg = first(GROUPS.bg!);
  const text = first(GROUPS.text!);
  if (!bg || !text) throw new Error(`${name} has no page colour or no text colour`);
  const light = isLight(bg);
  const panel = PANELS.map((g) => found[g]).find((c) => c && contrast(c, bg) > 1.03 && contrast(c, bg) < 1.25);
  const deep = panel ?? mix("#000000", bg, light ? 0.06 : 0.2);
  /** Makes a colour darker or lighter until it reads well on the page and on panels. */
  const legible = (colour: string, least: number) => {
    let next = colour;
    for (let share = 0.04; Math.min(contrast(next, bg), contrast(next, deep)) < least; share += 0.04)
      next = mix(light ? "#000000" : "#ffffff", colour, share);
    return next;
  };
  const colours = COLOURS.map((colour) => {
    if (colour === "bg") return bg;
    if (colour === "bg-deep") return deep;
    const own = colour === "accent" ? found[`${accent}.fg`] : first(GROUPS[colour]!);
    return legible(own ?? text, colour === "line" ? 3 : 4.5);
  });
  return { name, by: repo, light, colours } satisfies Theme;
}

try {
  mkdirSync(here, { recursive: true });
  await Promise.all(
    SOURCES.filter(({ repo }) => repo !== "neovim/neovim" && !existsSync(folderOf(repo))).map(({ repo }) =>
      run("git", ["clone", "--quiet", "--depth", "1", `https://github.com/${repo}`, folderOf(repo)]),
    ),
  );
  const styles = readFileSync("src/styles/base.css", "utf8");
  const own: Theme = {
    name: "vi-monkey",
    light: false,
    colours: COLOURS.map((colour) => styles.match(new RegExp(`--${colour}: (#[0-9a-f]{6});`))![1]!),
  };
  const queue = SOURCES.flatMap((source) => source.variants.map((variant) => ({ source, variant })));
  const themes: Theme[] = Array(queue.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < queue.length) {
        const at = next++;
        const { source, variant } = queue[at]!;
        themes[at] = await read(source, variant).catch((error: Error) => {
          throw new Error(`${variant[0]}: ${error.message.slice(-600)}`);
        });
      }
    }),
  );
  writeFileSync(
    "src/data/themes.json",
    `${JSON.stringify([own, ...themes], null, 1)
      .replace(/\n {3,}/g, " ")
      .replace(/\n {2}\]/g, " ]")}\n`,
  );
  console.log(`Wrote ${themes.length + 1} themes.`);
} finally {
  rmSync(work, { recursive: true, force: true });
  if (!process.argv[2]) rmSync(here, { recursive: true, force: true });
}
