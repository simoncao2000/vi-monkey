-- Gives Neovim a clipboard of its own, so scripts never read or change the real one. Run before anything else.
local held = { { "" }, "v" }
local copy = function(lines, kind) held = { lines, kind } end
local paste = function() return held end
vim.g.clipboard = { name = "private", copy = { ["+"] = copy, ["*"] = copy }, paste = { ["+"] = paste, ["*"] = paste } }
