-- Neovim for the browser lacks a part of vim.uv, its link to the system. LazyVim's plugins use that part, so it is made
-- up here from what does work. Each block says what was missing.
local uv = vim.uv
local HOME, PROJECT = vim.env.HOME, vim.env.PROJECT

-- Facts about the computer.
uv.os_uname = function() return { sysname = "Linux", machine = "wasm32", release = "1", version = "1" } end
uv.os_homedir = function() return HOME end
uv.os_tmpdir = function() return "/tmp" end
uv.os_getpid = function() return 1 end
uv.os_gethostname = function() return "browser" end
uv.os_get_passwd = function() return { username = "you", homedir = HOME, uid = 1, gid = 1 } end
uv.getrusage = function() return { utime = { sec = 0, usec = 0 }, stime = { sec = 0, usec = 0 } } end
uv.resident_set_memory = function() return 0 end
uv.available_parallelism = function() return 1 end
-- The recorded screens show this time too.
local date = os.date
os.date = function(format, time) return format == "%R" and "10:30" or date(format, time) end

-- The open folder. It never changes, because `:cd` does not work here either.
uv.cwd = function() return PROJECT end
vim.fn.getcwd = uv.cwd
-- Neovim itself takes the top of the disk for the open folder, and leaves the first "/" out of a full path.
local expand = vim.fn.expand
vim.fn.expand = function(text, ...)
  local path = expand(text, ...)
  return type(path) == "string" and vim.startswith(path, HOME:sub(2) .. "/") and "/" .. path or path
end

-- Links and the file explorer's `o` would leave the lab.
vim.ui.open = function() return nil, "the lab opens nothing outside" end

-- The clipboard. This one stays in the lab, so copies never reach yours.
local clipboard = { {}, "v" }
local function copy(lines, kind) clipboard = { lines, kind } end
local function paste() return clipboard end
vim.g.clipboard = { name = "lab", copy = { ["+"] = copy, ["*"] = copy }, paste = { ["+"] = paste, ["*"] = paste } }

local files = require("lab.files")

--- Hands over a result the way vim.uv does: at once, or later to a callback, with an error in front.
local function answer(callback, result, message, code)
  if not callback then return result, message, code end
  vim.schedule(function() callback(message, result) end)
  return true
end
local function not_found(callback, path) return answer(callback, nil, "ENOENT: no such file or directory: " .. path, "ENOENT") end

-- Listing folders, and copying files.
uv.fs_realpath = function(path, callback)
  local full = files.full(path)
  if uv.fs_stat(full) then return answer(callback, full) end
  return not_found(callback, path)
end
uv.fs_scandir = function(path, callback)
  local items = files.list(path)
  if items then return answer(callback, { items = items, at = 0 }) end
  return not_found(callback, path)
end
uv.fs_scandir_next = function(scan)
  scan.at = scan.at + 1
  local item = scan.items[scan.at]
  if item then return item.name, item.type end
end
uv.fs_opendir = uv.fs_scandir
uv.fs_readdir = function(scan)
  if scan.at > 0 or #scan.items == 0 then return end
  scan.at = 1
  return scan.items
end
uv.fs_closedir = function() return true end
uv.fs_copyfile = function(from, to)
  local source, target = assert(io.open(from, "rb")), assert(io.open(to, "wb"))
  target:write(source:read("*a"))
  source:close()
  target:close()
  return true
end
vim.fn.readdir = function(path)
  return vim.tbl_map(function(item) return item.name end, files.list(path) or {})
end

-- Searching the runtime path with a star, such as "lua/trouble/sources/*.lua".
local function matches(folder, glob)
  local parent, name = glob:match("^(.-)([^/]*%*[^/]*)$")
  local extensions = name:match("{(.-)}")
  local found = {}
  for _, extension in ipairs(vim.split(extensions or "", ",")) do
    local wanted = "^" .. vim.pesc((name:gsub("{.-}", extension))):gsub("%%%*", ".*") .. "$"
    for _, item in ipairs(files.list(folder .. "/" .. parent) or {}) do
      if item.name:match(wanted) then found[#found + 1] = folder .. "/" .. parent .. item.name end
    end
  end
  return found
end
local runtime_file = vim.api.nvim_get_runtime_file
vim.api.nvim_get_runtime_file = function(names, all)
  if not names:find("*", 1, true) then return runtime_file(names, all) end
  local found = {}
  for _, glob in ipairs(vim.split(names, " ")) do
    for _, folder in ipairs(vim.opt.runtimepath:get()) do vim.list_extend(found, matches(folder, glob)) end
  end
  return all and found or { found[1] }
end
local glob = vim.fn.glob
vim.fn.glob = function(pattern, no_suffix, as_list, ...)
  if not pattern:find("*", 1, true) then return glob(pattern, no_suffix, as_list, ...) end
  local found = matches("", pattern:gsub("^/", ""))
  return as_list and found or table.concat(found, "\n")
end
-- Neovim looks for a language's files with stars too, and then loads none of them. The colours have to wait, because
-- Neovim clears them first.
local group = vim.api.nvim_create_augroup("lab", {})
local function load(event, names)
  vim.api.nvim_buf_call(event.buf, function()
    for _, name in ipairs(names) do vim.cmd.runtime({ name:format(event.match), bang = true }) end
  end)
end
vim.api.nvim_create_autocmd("FileType", {
  group = group,
  callback = function(event) load(event, { "ftplugin/%s.vim", "ftplugin/%s.lua", "indent/%s.vim" }) end,
})
vim.api.nvim_create_autocmd("Syntax", {
  group = group,
  callback = vim.schedule_wrap(function(event)
    if vim.api.nvim_buf_is_valid(event.buf) then load(event, { "syntax/%s.vim" }) end
  end),
})

-- Files have no permissions here, so Neovim takes all of them for read-only, and cannot copy one before it saves.
vim.api.nvim_create_autocmd("BufReadPost", { group = group, callback = function() vim.bo.readonly = false end })
vim.o.writebackup = false

-- Timers. To close one from its own callback freezes this build, so a closed timer is stopped and used again. Neither
-- does this build say if a timer still runs.
local new_timer, spare = uv.new_timer, {}
uv.new_timer = function()
  local timer = table.remove(spare) or new_timer()
  local closed, active, self = false, false, {}
  function self:start(delay, every, callback)
    active = true
    return timer:start(delay, every, function()
      if not active then return end
      active = every > 0
      callback()
    end)
  end
  function self:stop()
    active = false
    return closed and 0 or timer:stop()
  end
  function self:again()
    active = not closed
    return closed and 0 or timer:again()
  end
  function self:set_repeat(every) timer:set_repeat(every) end
  function self:is_active() return active end
  function self:is_closing() return closed end
  function self:close(callback)
    if closed then return end
    closed, active = true, false
    timer:stop()
    vim.schedule(function()
      spare[#spare + 1] = timer
      if callback then callback() end
    end)
  end
  return self
end
-- The same calls also exist as functions: vim.uv.timer_stop(timer) is timer:stop().
for name, method in pairs({
  timer_start = "start",
  timer_stop = "stop",
  timer_again = "again",
  timer_set_repeat = "set_repeat",
  close = "close",
  is_active = "is_active",
  is_closing = "is_closing",
}) do
  local original = uv[name]
  uv[name] = function(handle, ...)
    if type(handle) == "table" then return handle[method](handle, ...) end
    return original(handle, ...)
  end
end

-- Handles that run on every turn of the event loop. Plugins do long work in small steps with them. A search with a
-- pattern looks for ctrl+c now and then, and Neovim aborts when that happens inside a timer. So the steps run after it.
uv.new_check = function()
  local self = uv.new_timer()
  local start = self.start
  function self:start(callback)
    local waiting = false
    local step = vim.schedule_wrap(function()
      waiting = false
      if self:is_active() then callback() end
    end)
    return start(self, 0, 1, function()
      if waiting then return end
      waiting = true
      step()
    end)
  end
  return self
end
uv.new_prepare = uv.new_check

-- Watching files. Nothing outside Neovim changes them here.
uv.new_fs_event = function()
  local nothing = function() return 0 end
  return { start = nothing, stop = nothing, close = nothing, is_active = function() return false end, is_closing = function() return true end }
end
uv.new_fs_poll = uv.new_fs_event

-- LuaJIT, which this build does not have. lazy.nvim only looks whether it is there. Through its `ffi`, snacks.nvim asks
-- about folds, for the line numbers, and noice.nvim and flash.nvim ask what Neovim is doing.
jit = jit or { version = "none", os = "Linux", arch = "wasm32", on = function() end, off = function() end, status = function() return false end }
package.preload.ffi = function()
  local C = { cmdpreview = false, no_mapping = 0, textlock = 0 }
  function C.find_window_by_handle(window) return window end
  function C.fold_info(_, row)
    local start, stop = vim.fn.foldclosed(row), vim.fn.foldclosedend(row)
    return { start = math.max(start, 0), level = vim.fn.foldlevel(row), llevel = 0, lines = start > 0 and stop - row + 1 or 0 }
  end
  return { os = "Linux", arch = "wasm32", C = C, cdef = function() end, new = function() return {} end, typeof = function() end, load = function() error("no libraries in a browser") end }
end
-- Neovim has its own copy of this module of LuaJIT.
package.loaded["string.buffer"] = require("vim._stringbuffer")
