-- How LazyVim looks on this site, for the lab and for the recorded screens (generators/screens/files/init.lua).
-- The page's own colours (src/styles/base.css) in place of LazyVim's theme, so a terminal looks like the rest of the app.
-- The theme makes its other shades from these. Its light version comes from "night".
local text, dim, line, page, deep, accent = "#d5d7da", "#9da1a9", "#7d828b", "#2b2d31", "#232529", "#e7b43c"
local pink, green, orange, blue, red, teal, soft = "#d9a6d0", "#a9c795", "#e2a37c", "#8fbbdc", "#f28b8b", "#8fc7c0", "#a9adb5"
local palette = {
  bg = page, bg_dark = deep, bg_dark1 = "#1e2023", bg_highlight = "#303438",
  fg = text, fg_dark = soft, fg_gutter = "#464a52", comment = dim, dark3 = line, dark5 = dim, terminal_black = "#464a52",
  blue = blue, blue0 = "#5d7f9c", blue1 = blue, blue2 = blue, blue5 = soft, blue6 = green, blue7 = "#53687a",
  cyan = teal, teal = teal, green = green, green1 = teal, green2 = "#6f8f5f",
  magenta = pink, magenta2 = accent, purple = pink, orange = orange, yellow = accent, red = red, red1 = red,
  git = { add = green, change = blue, delete = red },
}
package.loaded["tokyonight.colors.moon"] = palette
package.loaded["tokyonight.colors.night"] = palette
local theme = {
  styles = { comments = { italic = false }, keywords = { italic = false } },
  on_colors = function(c)
    if vim.o.background == "light" then return end
    c.bg_visual, c.bg_search, c.border_highlight = "#56502f", "#46494f", line
  end,
  on_highlights = function(hl, c)
    for _, name in ipairs({ "LineNr", "LineNrAbove", "LineNrBelow" }) do hl[name] = { fg = c.comment } end
    for _, name in ipairs({ "CursorLineNr", "@variable.parameter", "@variable.member", "@property", "@constructor", "WhichKeyDesc" }) do hl[name] = { fg = c.fg } end
    for _, name in ipairs({ "Keyword", "PreProc", "@variable.builtin" }) do hl[name] = { fg = c.purple } end
    for _, name in ipairs({ "MatchParen", "SnacksPickerInputBorder", "SnacksPickerInputTitle" }) do hl[name].fg = c.yellow end
    for _, name in ipairs({ "DiagnosticUnnecessary", "BlinkCmpGhostText", "ComplHint" }) do hl[name] = { fg = c.dark3 } end
    hl.WhichKey = { fg = c.yellow }
    hl.FlashLabel = { bg = c.fg, fg = c.bg, bold = true }
    hl.SnacksPickerPickWinCurrent = { bg = c.yellow, fg = c.bg, bold = true }
  end,
}
local function statusline()
  local modes = require("lualine.themes._tokyonight").get(vim.o.background == "light" and "day" or "moon")
  modes.normal, modes.command = vim.tbl_extend("force", modes.normal, modes.command), { a = modes.normal.a, b = modes.normal.b }
  return modes
end

return {
  { "folke/tokyonight.nvim", opts = theme },
  { "nvim-lualine/lualine.nvim", opts = { options = { theme = statusline } } },
  { "folke/noice.nvim", opts = { lsp = { progress = { enabled = false } }, health = { checker = false } } },
  -- In 26 rows its one column hides the keys that many exercises need. This is room for two, and only a name
  -- longer than "Visual selection or word (Root Dir)" is cut short. Below a cursor
  -- near the top it would have no room, so it stays at the top and may cover the cursor.
  { "folke/which-key.nvim", opts = {
    win = { width = { max = 98 }, height = { max = 21 }, row = 1, no_overlap = false },
    layout = { width = { min = 30, max = 46 } },
  } },
}
