-- LazyVim as the lab runs it. Neovim reads these files when the lab starts, so a change shows after a page reload.
require("lab.browser")

-- What needs a program, a network or a compiled library cannot run in a browser: git, language servers and parsers.
local missing = {}
for _, plugin in ipairs({
  "catppuccin/nvim",
  "folke/lazydev.nvim",
  "folke/ts-comments.nvim",
  "lewis6991/gitsigns.nvim",
  "MagicDuck/grug-far.nvim",
  "mason-org/mason-lspconfig.nvim",
  "mason-org/mason.nvim",
  "mfussenegger/nvim-lint",
  "neovim/nvim-lspconfig",
  "nvim-treesitter/nvim-treesitter",
  "nvim-treesitter/nvim-treesitter-textobjects",
  "rafamadriz/friendly-snippets",
  "saghen/blink.cmp",
  "stevearc/conform.nvim",
  "windwp/nvim-ts-autotag",
}) do
  missing[#missing + 1] = { plugin, enabled = false }
end

vim.opt.rtp:prepend(vim.fn.stdpath("data") .. "/lazy/lazy.nvim")
require("lazy").setup({
  spec = {
    { "LazyVim/LazyVim", import = "lazyvim.plugins", opts = { news = { lazyvim = false, neovim = false } } },
    require("config.look"),
    missing,
  },
  install = { missing = false },
  checker = { enabled = false },
  change_detection = { enabled = false },
  rocks = { enabled = false },
  pkg = { enabled = false },
  performance = {
    cache = { enabled = false },
    rtp = { disabled_plugins = { "gzip", "matchit", "netrwPlugin", "rplugin", "tarPlugin", "tohtml", "tutor", "zipPlugin" } },
  },
})
require("lab.plugins")
require("lab.checks")
require("lab.commands")
