-- Checks src/data/file-keys.ts against Neovim: presses the keys in a file window and looks at what happened to the file.
local expected = vim.json.decode(table.concat(vim.fn.readfile(vim.env.EXERCISES_IN), "\n"))
vim.o.swapfile = false
vim.o.hidden = false -- a split then refuses to close with changes, as the last window always does
local path = vim.fn.tempname()

local effect = function(keys, change)
  vim.fn.writefile({ "old" }, path)
  vim.cmd("split " .. path)
  vim.cmd("edit!")
  local window = vim.api.nvim_get_current_win()
  if change then vim.api.nvim_buf_set_lines(0, 0, -1, true, { "new" }) end
  vim.api.nvim_feedkeys(vim.api.nvim_replace_termcodes(keys, true, false, true), "ntx", false)
  local open = vim.api.nvim_win_is_valid(window)
  if open then vim.cmd("close!") end
  return (vim.fn.readfile(path)[1] == "new" and "saved" or "unsaved") .. (open and " open" or " closed")
end

local wants = { Save = "saved open", ["Save and quit"] = "saved closed", ["Quit without saving"] = "unsaved closed", Quit = "unsaved open" }
local wrong = {}
for keys, name in pairs(expected) do
  local got = effect(keys, true)
  if got ~= wants[name] then table.insert(wrong, keys .. ": " .. got) end
  if name == "Quit" and effect(keys, false) ~= "unsaved closed" then table.insert(wrong, keys .. " leaves an unchanged file open") end
end
vim.fn.writefile({ #wrong == 0 and "[]" or vim.json.encode(wrong) }, vim.env.EXERCISES_OUT)
vim.cmd("qa!")
