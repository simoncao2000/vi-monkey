-- LazyVim with its default settings, for recording screens. Copied into a throwaway folder by scripts/screens/record.ts.
vim.opt.rtp:prepend(vim.fn.stdpath("data") .. "/lazy/lazy.nvim")
local date = os.date
os.date = function(format, time) return format == "%R" and "10:30" or format == "%X" and "10:30:00" or date(format, time) end
-- Nothing may leave the recording: no browser, no other app.
vim.ui.open = function() return nil, nil end

local hints = vim.env.SCREEN_HINTS and { variableTypes = { enabled = true }, functionLikeReturnTypes = { enabled = true } } or nil
local lens = vim.env.SCREEN_LENS and { enabled = true, showOnAllFunctions = true } or nil
local none = function(_, opts) opts.ensure_installed = {} end
require("lazy").setup({
  spec = {
    { "LazyVim/LazyVim", import = "lazyvim.plugins", opts = { news = { lazyvim = false, neovim = false } } },
    { "nvim-treesitter/nvim-treesitter", opts = none },
    { "mason-org/mason.nvim", opts = none },
    { "folke/noice.nvim", opts = { lsp = { progress = { enabled = false } }, health = { checker = false } } },
    { "neovim/nvim-lspconfig", opts = {
      servers = {
        lua_ls = { enabled = false },
        -- LazyVim's own TypeScript extra uses this server too.
        vtsls = { mason = false, settings = { typescript = { inlayHints = hints, referencesCodeLens = lens } } },
      },
    } },
  },
  install = { missing = false },
  checker = { enabled = false },
  change_detection = { enabled = false },
  rocks = { enabled = false },
})

-- TypeScript reports errors and hints, never warnings, so this stands in for a linter.
local lint = vim.api.nvim_create_namespace("lint")
vim.api.nvim_create_autocmd({ "BufReadPost" }, { pattern = "*/src/cart.ts", callback = function(event)
  for i, line in ipairs(vim.api.nvim_buf_get_lines(event.buf, 0, -1, false)) do
    local from = line:find("RATE = ", 1, true)
    if from then vim.diagnostic.set(lint, event.buf, { { lnum = i - 1, col = from - 1, end_col = from + 3, severity = vim.diagnostic.severity.WARN, message = "This rate is written by hand", source = "eslint" } }) end
  end
end })

-- snacks.nvim 2.x calls a function here that does not exist, so the lists of calls (gai, gao) would only show an error.
_G.wrap = function(client) return client end
-- The TypeScript server has no declarations apart from definitions.
vim.lsp.buf.declaration = vim.lsp.buf.definition
vim.lsp.commands["_typescript.didOrganizeImports"] = function() end
-- Neovim leaves this command of the TypeScript lenses ("2 references") to the user.
vim.lsp.commands["editor.action.showReferences"] = function(command)
  vim.fn.setqflist({}, " ", { title = "References", items = vim.lsp.util.locations_to_items(command.arguments[3], "utf-16") })
  vim.cmd("botright copen 6")
end
