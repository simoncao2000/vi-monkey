-- What a task can ask about LazyVim. The tasks are in src/lab/lazyvim/tasks.ts.
local files = require("lab.files")
local M = setmetatable({}, { __index = _G })
local PROJECT = vim.uv.cwd() .. "/"

--- The file in the current window, from the project's folder. Lists and the file tree are no file.
function M.file()
  if vim.bo.buftype ~= "" then return "" end
  return (vim.api.nvim_buf_get_name(0):gsub("^" .. vim.pesc(PROJECT), ""))
end

--- The text of the cursor's line.
function M.line() return vim.bo.buftype == "" and vim.api.nvim_get_current_line() or "" end

--- The windows that show files, from left to right. Lists and the file tree are not among them.
local function file_windows()
  return vim.tbl_filter(function(window)
    return vim.bo[vim.api.nvim_win_get_buf(window)].buftype == ""
  end, vim.api.nvim_tabpage_list_wins(0))
end

--- How many windows show files.
function M.windows() return #file_windows() end

--- Whether the cursor is in the first of those windows.
function M.in_first_window() return file_windows()[1] == vim.api.nvim_get_current_win() end

--- Whether a list is open: "explorer", "files", "grep", "buffers", "keymaps".
function M.picker(source) return #Snacks.picker.get({ source = source }) > 0 end

--- Whether a file is one of the tabs at the top.
function M.open(name)
  local buffer = vim.fn.bufnr("^" .. PROJECT .. name .. "$")
  return buffer > 0 and vim.bo[buffer].buflisted
end

--- Whether the project has a file with this name, in any folder.
function M.exists(name)
  return vim.iter(files.below(vim.uv.cwd())):any(function(path) return vim.fs.basename(path) == name end)
end

--- Whether a goal, such as `windows() == 2`, is met.
function M.check(goal)
  local met = assert(loadstring("return " .. goal))
  return setfenv(met, M)() and true or false
end

return M
