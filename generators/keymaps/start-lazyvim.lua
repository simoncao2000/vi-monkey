-- LazyVim with its default settings only: no user config, no downloads. Started by generators/exercises/run-in-
-- neovim.ts.
vim.opt.rtp:prepend(vim.fn.stdpath("data") .. "/lazy/lazy.nvim")
require("lazy").setup({
  spec = {
    { "LazyVim/LazyVim", import = "lazyvim.plugins", opts = { news = { lazyvim = false, neovim = false } } },
    { "mason-org/mason.nvim", enabled = false },
    { "mason-org/mason-lspconfig.nvim", enabled = false },
    { "nvim-treesitter/nvim-treesitter", opts = function(_, opts) opts.ensure_installed = {} end },
  },
  install = { missing = false },
  checker = { enabled = false },
  change_detection = { enabled = false },
  rocks = { enabled = false },
})

-- Scripts call this first: LazyVim sets most keys only once its interface is ready.
function _G.lazyvim_ready()
  vim.wait(3000, function() return vim.g.did_very_lazy end, 50)
  vim.api.nvim_exec_autocmds("User", { pattern = "VeryLazy" })
  vim.wait(300)
end
