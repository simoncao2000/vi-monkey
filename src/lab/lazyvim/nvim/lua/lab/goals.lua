-- What a task can ask about LazyVim. The tasks are in src/lab/lazyvim/tasks.ts. Files are named from the project's folder.
local files = require("lab.files")
local M = setmetatable({}, { __index = _G })
local PROJECT = vim.uv.cwd() .. "/"

--- The name of a buffer's file. Lists and the file tree have none.
local function name_of(buffer)
  if vim.bo[buffer].buftype ~= "" then return "" end
  return (files.full(vim.api.nvim_buf_get_name(buffer)):gsub("^" .. vim.pesc(PROJECT), ""))
end

--- The windows that show files. Lists and the file tree are not among them.
local function file_windows()
  return vim.tbl_filter(function(window)
    return vim.bo[vim.api.nvim_win_get_buf(window)].buftype == ""
  end, vim.api.nvim_tabpage_list_wins(0))
end

--- The file in the current window.
function M.file() return name_of(0) end

--- The text of the cursor's line.
function M.line() return vim.bo.buftype == "" and vim.api.nvim_get_current_line() or "" end

--- How many windows show files.
function M.windows() return #file_windows() end

--- Whether a window shows this file.
function M.shows(name)
  return vim.iter(file_windows()):any(function(window) return name_of(vim.api.nvim_win_get_buf(window)) == name end)
end

--- How many files are open, as the tabs at the top show.
function M.open_files() return #vim.fn.getbufinfo({ buflisted = 1 }) end

--- The text of a file as it is on the disk, or "" when there is no such file.
function M.saved(name)
  local file = io.open(PROJECT .. name)
  if not file then return "" end
  local text = file:read("*a")
  file:close()
  return text
end

--- Whether there is a file with this name.
function M.exists(name) return vim.uv.fs_stat(PROJECT .. name) ~= nil end

--- Whether a list is open: "explorer", "files", "grep", "buffers", "keymaps".
function M.picker(source) return #Snacks.picker.get({ source = source }) > 0 end

--- Whether a goal, such as `windows() == 2`, is met.
function M.check(goal)
  local met = assert(loadstring("return " .. goal))
  return setfenv(met, M)() and true or false
end

return M
