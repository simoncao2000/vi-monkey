-- Parts of plugins that need something a browser does not have, written again with what it has.
local files = require("lab.files")

-- The file picker and the text search start fd and rg. These two read the files in Lua.
local function relative(path, folder) return path:sub(#folder + 2) end
local function folder_of(opts) return vim.fs.normalize(opts.cwd or vim.uv.cwd()) end

---@diagnostic disable-next-line: duplicate-set-field
require("snacks.picker.source.files").files = function(opts)
  local folder = folder_of(opts)
  return function(add)
    for _, path in ipairs(files.below(folder, opts.hidden)) do
      -- The search in the file tree names its folder, and fd then gives full paths.
      local name = opts.dirs and path or relative(path, folder)
      add({ text = name, file = name, cwd = folder })
    end
  end
end

--- The paths of the files in the tabs at the top.
local function open_files()
  return vim.iter(vim.api.nvim_list_bufs()):filter(function(buffer) return vim.bo[buffer].buflisted end):map(function(buffer)
    return files.full(vim.api.nvim_buf_get_name(buffer))
  end):totable()
end

--- Calls `found` for every line in the folder that has the text. `text` is a pattern, unless opts.regex is false.
---@param opts { hidden?: boolean, regex?: boolean, buffers?: boolean, need_search?: boolean } as for the text search of snacks.nvim
---@param found fun(name: string, row: integer, from: integer, to: integer, line: string)
local function search(folder, text, opts, found)
  -- What rg writes as text or as "\b" has other names in Neovim's patterns.
  local pattern = opts.regex == false and "\\V" .. text:gsub("\\", "\\\\") or "\\v" .. text:gsub("[<>=@&~%%]", "\\%0"):gsub("\\b", "%%(<|>)")
  -- Small letters find capitals too, a capital finds only itself.
  local valid, regex = pcall(vim.regex, (text == text:lower() and "\\c" or "\\C") .. pattern)
  if not valid or text == "" and opts.need_search ~= false then return end
  for _, path in ipairs(opts.buffers and open_files() or files.below(folder, opts.hidden)) do
    local row = 0
    for line in io.lines(path) do
      row = row + 1
      local from, to = regex:match_str(line)
      if from then found(relative(path, folder), row, from + 1, to, line) end
    end
  end
end

---@diagnostic disable-next-line: duplicate-set-field
require("snacks.picker.source.grep").grep = function(opts, ctx)
  local folder = folder_of(opts)
  return function(add)
    search(folder, ctx.filter.search, opts, function(name, row, from, to, line)
      local positions = {}
      for column = from, to do positions[#positions + 1] = column end
      add({ text = ("%s:%d:%d:%s"):format(name, row, from, line), file = name, cwd = folder, pos = { row, from - 1 }, end_pos = { row, to }, line = line, positions = positions })
    end)
  end
end

-- :grep and :lgrep start a program too. Their names now stand for commands of ours that fill the same lists.
for name, set in pairs({ grep = vim.fn.setqflist, lgrep = function(...) vim.fn.setloclist(0, ...) end }) do
  local ours = name == "grep" and "Grep" or "Lgrep"
  vim.api.nvim_create_user_command(ours, function(call)
    local items = {}
    search(vim.uv.cwd(), call.args, {}, function(file, row, from, to, line)
      items[#items + 1] = { filename = file, lnum = row, col = from, end_lnum = row, end_col = to + 1, text = line }
    end)
    set({}, " ", { title = ":" .. name .. " " .. call.args, items = items })
    if not call.bang and items[1] then vim.cmd(name == "grep" and "cfirst" or "lfirst") end
  end, { nargs = 1, bang = true })
  vim.cmd.cnoreabbrev(name, ours)
end

-- The search for to-dos starts rg as well.
local todos = require("todo-comments.search")
---@diagnostic disable-next-line: duplicate-set-field
todos.search = function(callback, opts)
  local config, lines = require("todo-comments.config"), {}
  local keywords = opts and opts.keywords and vim.split(opts.keywords, ",") or vim.tbl_keys(config.keywords)
  search(vim.uv.cwd(), config.search_regex(keywords), {}, function(name, row, from, _, line)
    lines[#lines + 1] = ("%s/%s:%d:%d:%s"):format(vim.uv.cwd(), name, row, from, line)
  end)
  callback(todos.process(lines))
end

-- A picker does its work in small steps, inside a timer. There Neovim aborts as soon as a search with a pattern looks for
-- ctrl+c, so the steps run after the timer.
local async = require("snacks.picker.util.async")
local steps, waiting = async.step, false
async.step = function()
  if waiting then return end
  waiting = true
  vim.schedule(function()
    waiting = false
    steps()
  end)
end
-- The work is in a coroutine, below an xpcall. LuaJIT can pause there, but this Lua cannot. So the errors are caught one
-- level higher.
local Async = getmetatable(async.new(function() end))
local step = Async.step
setfenv(Async.init, setmetatable({ xpcall = function(run) return true, run() end }, { __index = _G }))
function Async:step()
  local fine, result = pcall(step, self)
  if fine then return result end
  if self._aborted then self:_emit("abort") else self:_error(result) end
  self:_done()
end

-- Trouble colours its lines with treesitter, and warns when a parser is missing.
package.preload["trouble.view.treesitter"] = function()
  return setmetatable({}, { __index = function() return function() end end })
end

-- Trouble reads the options of a command, such as "diagnostics toggle filter.buf=0", with a parser for Lua. Lua itself
-- can read them too.
package.preload["trouble.config.parser"] = function()
  return {
    parse = function(input)
      local from = input:find("[%a._]+%s*=") or #input + 1
      local options, opts = input:sub(from), {}
      -- "filter.buf" needs a table "filter". Any other name is text, as in "position=right".
      for name in options:gmatch("([%a_]+)%.") do opts[name] = {} end
      setfenv(assert(loadstring(options)), setmetatable(opts, { __index = function(_, name) return name end }))()
      return { args = vim.split(input:sub(1, from - 1), "%s+", { trimempty = true }), opts = setmetatable(opts, nil), errors = {} }
    end,
  }
end

-- flash.nvim asks LuaJIT where a match ends. A second search from its start finds the same.
local Pos = require("flash.search.pos")
---@diagnostic disable-next-line: duplicate-set-field
require("flash.search")._next = function(self, flags)
  local pattern = self.state.pattern.search
  local found, start = pcall(vim.fn.searchpos, pattern, flags or "")
  if not found or start[1] == 0 then return end
  local cursor = vim.api.nvim_win_get_cursor(0)
  vim.api.nvim_win_set_cursor(0, { start[1], start[2] - 1 })
  local stop = vim.fn.searchpos(pattern, "cenW")
  vim.api.nvim_win_set_cursor(0, cursor)
  return { win = self.win, pos = Pos({ start[1], start[2] - 1 }), end_pos = Pos({ stop[1], stop[2] - 1 }) }
end
