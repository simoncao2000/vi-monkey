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

---@diagnostic disable-next-line: duplicate-set-field
require("snacks.picker.source.grep").grep = function(opts, ctx)
  local wanted = ctx.filter.search
  local folder = folder_of(opts)
  if wanted == "" then return function() end end
  -- As rg does it: small letters find capitals too, a capital finds only itself.
  local any_case = wanted == wanted:lower()
  return function(add)
    for _, path in ipairs(files.below(folder, opts.hidden)) do
      local name = relative(path, folder)
      local row = 0
      for line in io.lines(path) do
        row = row + 1
        local from, to = (any_case and line:lower() or line):find(wanted, 1, true)
        if from then
          local positions = {}
          for column = from, to do positions[#positions + 1] = column end
          add({ text = ("%s:%d:%d:%s"):format(name, row, from, line), file = name, cwd = folder, pos = { row, from - 1 }, end_pos = { row, to }, line = line, positions = positions })
        end
      end
    end
  end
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
