-- Plays each draft in Neovim and records where it ends up. Run by generators/exercises/make-exercises.ts.
local input, output, scroll = vim.env.EXERCISES_IN, vim.env.EXERCISES_OUT, tonumber(vim.env.EXERCISES_SCROLL)
local lazy = vim.env.LAZYVIM == "1"
if lazy then lazyvim_ready() end
local drafts = vim.json.decode(table.concat(vim.fn.readfile(input), "\n"))
local keys = function(text) return vim.api.nvim_replace_termcodes(text, true, false, true) end
vim.o.shiftwidth = 2
vim.o.expandtab = true
vim.o.autoindent = true
vim.o.startofline = true
vim.o.hlsearch = false
vim.o.wrapscan = true
vim.o.swapfile = false

local offset = function(lines, row, col)
  for i = 1, row - 1 do col = col + #lines[i] + 1 end
  return col
end

local results = {}
local run = function()
for i, draft in ipairs(drafts) do
  vim.cmd("enew!")
  vim.o.lines = draft.top and 16 or 40
  if draft.top and vim.api.nvim_win_get_height(0) ~= 14 then error("the window has " .. vim.api.nvim_win_get_height(0) .. " lines, not 14") end
  vim.wo.scroll = scroll
  for name in ('0-1ab"+'):gmatch(".") do vim.fn.setreg(name, "") end
  local start = vim.split(draft.doc, "\n")
  local from = draft.setup or draft
  vim.api.nvim_buf_set_lines(0, 0, -1, true, start)
  local row, rest = 1, from.cursor
  while rest > #start[row] do rest, row = rest - #start[row] - 1, row + 1 end
  vim.api.nvim_win_set_cursor(0, { row, rest })
  if lazy then
    vim.bo.filetype = "javascript"
    vim.api.nvim_win_set_cursor(0, { row, rest })
    vim.cmd("redraw") -- flash.nvim only labels lines that are on screen
  end
  vim.cmd("clearjumps")
  if draft.top then vim.fn.winrestview({ topline = draft.top }) end
  if draft.setup then vim.api.nvim_feedkeys(keys(draft.setup.keys), "ntx", false) end
  local began = vim.api.nvim_win_get_cursor(0)
  local intact = table.concat(vim.api.nvim_buf_get_lines(0, 0, -1, true), "\n") == draft.doc
  vim.api.nvim_feedkeys(keys(draft.keys), lazy and "mtx" or "ntx", false)

  local lines = vim.api.nvim_buf_get_lines(0, 0, -1, true)
  local cursor, other = vim.api.nvim_win_get_cursor(0), vim.fn.getpos("v")
  local kind, name = (draft.watch or ""):match("^([\"'])(.)$")
  local mark = kind == "'" and vim.fn.getpos(draft.watch)
  results[i] = {
    doc = table.concat(lines, "\n"),
    cursor = offset(lines, cursor[1], cursor[2]),
    other = offset(lines, other[2], other[3] - 1),
    mode = vim.fn.mode(),
    start = intact and offset(start, began[1], began[2]) or -1,
    register = kind == '"' and vim.fn.getreg(name) or nil,
    mark = mark and mark[2] > 0 and offset(lines, mark[2], mark[3] - 1) or nil,
    top = draft.watch == "view" and vim.fn.line("w0") or nil,
  }
  vim.api.nvim_feedkeys(keys("<Esc>"), "ntx", false)
end
end

-- Without this an error would leave Neovim waiting for input.
local ok, problem = pcall(run)
if not ok then
  io.stderr:write("\n" .. tostring(problem) .. " in draft " .. (#results + 1) .. "\n")
  vim.cmd("cquit 1")
end
vim.fn.writefile({ vim.json.encode(results) }, output)
vim.cmd("qa!")
