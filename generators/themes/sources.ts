// The themes that the settings offer, and where they come from.

export type Variant = [name: string, scheme: string, background?: "light" | "dark", setup?: string];
/** `accent` is the highlight group whose colour the theme is known for. */
export type Source = { repo: string; accent?: string; variants: Variant[] };

/** By stars on GitHub, December 2026. All have a licence that lets anyone reuse them. */
export const SOURCES: Source[] = [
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
