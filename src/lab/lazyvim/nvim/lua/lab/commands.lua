-- Tells the page which command a key ran, so an exercise knows when it is solved.
local M = {}

-- The window that the keys go to. Each has commands of its own: see `Panel` in src/lessons/types.ts.
local function place()
  local filetype = vim.bo.filetype
  if filetype == "snacks_picker_input" then return "picker" end
  if filetype == "snacks_picker_list" then return Snacks.picker.get({ source = "explorer" })[1] and "tree" or "picker" end
  return "main"
end

-- Neovim gives some keys with ctrl as one byte, and others as the letter with a mark before it.
local CTRL = "\128\252\4"

-- `commands` has the keys of every command, by their window. Neovim gives all the keys of a mapping at once, when it
-- runs. Until then which-key takes them one by one.
function M.watch(commands)
  local ids = {}
  for window, all in pairs(commands) do
    ids[window] = {}
    for _, keys in ipairs(all) do
      ids[window][vim.api.nvim_replace_termcodes(keys, true, true, true)] = keys
      local letter = keys:match("^<C%-(%a)>$")
      if letter then ids[window][CTRL .. letter:upper()] = keys end
    end
  end
  vim.on_key(function(_, typed)
    if not typed or typed == "" or require("which-key.state").state then return end
    local window = place()
    if window == "main" and vim.api.nvim_get_mode().mode:find("^[ic]") then return end
    -- The keys of the editor also work in the file tree.
    if window == "tree" and not ids.tree[typed] then window = "main" end
    local keys = ids[window][typed]
    if keys then vim.rpcnotify(0, "ran", window, keys) end
  end)
end

--- Whether a list still looks for its items.
function M.searching() return require("snacks.picker.util.async")._executor:is_active() end

-- Some plugins and all of LazyVim's keys come after the first screen.
vim.api.nvim_create_autocmd("User", {
  pattern = "VeryLazy",
  once = true,
  callback = vim.schedule_wrap(function() vim.rpcnotify(0, "ready") end),
})

return M
