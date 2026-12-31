-- Looks for solutions with fewer keys than the lesson's own. Run by generators/exercises/make-exercises.ts, which
-- checks every find.
-- It combines the commands the lessons teach: any number of motions, then at most one edit or selection.
local exercises = vim.json.decode(table.concat(vim.fn.readfile(vim.env.EXERCISES_IN), "\n"))
local part, parts = tonumber(vim.env.BEST_PART), tonumber(vim.env.BEST_PARTS)
local KEEP = 6
-- With showmode on, Neovim waits 4 seconds after each failed command.
for name, value in pairs({ shiftwidth = 2, expandtab = true, autoindent = true, startofline = true, hlsearch = false, wrapscan = true, swapfile = false, undolevels = -1, showmode = false }) do
  vim.o[name] = value
end
vim.opt.shortmess:append("sS")
local ESC, CR = "\27", "\r"
local OBJECTS = { "iw", "aw", "iW", "aW", "i(", "a(", "i[", "a[", "i{", "a{", 'i"', 'a"', "ip", "ap" }

local feed = function(keys) vim.api.nvim_feedkeys(keys, "ntx", false) end
local cost = function(keys) return vim.fn.strchars(keys) end
-- How hard one command is to type, to choose between solutions with the same number of keys: each command, each Shift
-- and each thing to count. Line numbers are on the screen, so those need no counting.
local effort = function(command)
  local count, after = command:match("^[dc]?(%d+)(.)")
  local shifts = select(2, command:gsub('[%u~!@#$%%^&*()_+{}|:"<>?]', ""))
  return 1 + shifts + (count and not after:find("[Gjk]") and tonumber(count) or 0)
end
local START = { keys = "", effort = 0 }
local extend = function(from, command, typed)
  return { keys = from.keys .. command .. (typed or ""), effort = from.effort + effort(command) }
end
local shown = function(keys) return (keys:gsub(ESC, "<Esc>"):gsub(CR, "<CR>"):gsub("\1", "<C-a>"):gsub("\24", "<C-x>")) end

local doc, lines, starts, ends
local open = function(text)
  doc, lines, starts, ends = text, vim.split(text, "\n"), {}, {}
  local at = 0
  for i, line in ipairs(lines) do starts[i], at = at, at + #line + 1 end
  vim.api.nvim_buf_set_lines(0, 0, -1, true, lines)
end
local place = function(pos)
  local row = #starts
  while starts[row] > pos do row = row - 1 end
  vim.api.nvim_win_set_cursor(0, { row, pos - starts[row] })
  return row, pos - starts[row]
end

-- Single motions worth trying from a position, at most `limit` keys each.
local motions = function(pos, limit)
  local row, col = place(pos)
  local out = {}
  local add = function(keys) if #keys <= limit then out[#out + 1] = keys end end
  for key in ("hjklwbeWBE{}"):gmatch(".") do add(key) end
  for key in ("0^$G*#%"):gmatch(".") do add(key) end
  add("gg")
  if limit < 2 then return out end
  for n = 2, 9 do for key in ("hjklwbeWBE{}"):gmatch(".") do add(n .. key) end end
  for n = 1, #lines do add(n .. "G") end
  local line = lines[row]
  for _, side in ipairs({ { line:sub(col + 2), "ft" }, { line:sub(1, col), "FT" } }) do
    local seen = {}
    for char in side[1]:gmatch(".") do
      seen[char] = (seen[char] or 0) + 1
      if seen[char] < 5 then
        for key in side[2]:gmatch(".") do add((seen[char] > 1 and seen[char] or "") .. key .. char) end
      end
    end
  end
  return out
end

-- Where `keys` lead from `pos`, and whether Vim still wants another column there, as after $ or a k onto a short line.
local land = function(pos, keys)
  ends[pos] = ends[pos] or {}
  local known = ends[pos][keys]
  if known then return known[1], known[2] end
  place(pos)
  feed(keys)
  local at = vim.api.nvim_win_get_cursor(0)
  known = { starts[at[1]] + at[2], vim.fn.getcurpos()[5] > at[2] + 1 }
  ends[pos][keys] = known
  return known[1], known[2]
end

-- The cheapest motions from `start` to every position within `limit` keys. With a `target`, `arrive` gets every way to
-- step onto it, and the search ends once no way can be as short.
local reach = function(start, limit, target, arrive)
  local first = { pos = start, keys = "", cost = 0, effort = 0 }
  local found, drifting, queue, shortest = { [start] = first }, {}, { [0] = { first } }, limit
  for c = 0, limit - 1 do
    if c >= shortest then break end
    for _, here in ipairs(queue[c] or {}) do
      local own = here.drifts and drifting or found
      if own[here.pos] == here then
        for _, key in ipairs(motions(here.pos, limit - c)) do
          -- A wanted column makes j and k depend on more than the position.
          if not (here.drifts and key:find("[jk]$")) then
            local to, drifts = land(here.pos, key)
            local new = extend(here, key)
            new.pos, new.cost, new.drifts = to, c + #key, drifts
            if to == target then
              arrive(new)
              shortest = math.min(shortest, new.cost)
            end
            local all = drifts and drifting or found
            local old = all[to]
            if not old or new.cost < old.cost or (new.cost == old.cost and new.effort < old.effort) then
              all[to] = new
              queue[new.cost] = queue[new.cost] or {}
              table.insert(queue[new.cost], new)
            end
          end
        end
      end
    end
  end
  for pos, other in pairs(drifting) do
    if not found[pos] or other.cost < found[pos].cost then found[pos] = other end
  end
  return found
end

-- What the buffer holds after an edit.
local edited = function(pos, keys)
  place(pos)
  local tick = vim.api.nvim_buf_get_changedtick(0)
  feed(keys)
  if vim.api.nvim_get_mode().mode ~= "n" then feed(ESC) end
  if vim.api.nvim_buf_get_changedtick(0) == tick then return nil end
  local text = table.concat(vim.api.nvim_buf_get_lines(0, 0, -1, true), "\n")
  vim.api.nvim_buf_set_lines(0, 0, -1, true, lines)
  return text
end

local row = function(pos) return (select(2, doc:sub(1, pos):gsub("\n", ""))) end
local finders = {}

finders.cursor = function(exercise, limit, offer)
  local goal = exercise.goal.pos
  reach(exercise.cursor, limit, goal, offer)
  local word = doc:sub(goal + 1):match("^%w+") or ""
  for n = 1, math.min(#word, limit - 2) do
    for _, slash in ipairs({ "/", "?" }) do
      for again = 0, limit - 2 - n do offer(extend(START, slash, word:sub(1, n) .. CR .. ("n"):rep(again)), true) end
    end
  end
end

finders.text = function(exercise, limit, offer)
  local goal = exercise.goal.doc
  local same, most = 0, math.min(#doc, #goal)
  while same < most and doc:byte(same + 1) == goal:byte(same + 1) do same = same + 1 end
  local tail = 0
  while tail < most and doc:byte(#doc - tail) == goal:byte(#goal - tail) do tail = tail + 1 end
  -- Every edit tried here changes the line it starts on or one beside it.
  local top, bottom = row(math.min(same, #doc - tail)) - 1, row(math.max(same, #doc - tail)) + 1
  tail = math.min(tail, most - same)
  -- Keys that any typed solution needs, besides its command.
  local typed = #goal - same - tail
  local try = function(from, keys) if edited(from.pos, keys) == goal then offer(extend(from, keys)) end end
  local write = function(from, command, room)
    local got = edited(from.pos, command .. "\22\1" .. ESC) -- ctrl-v, or ctrl-a would be a command
    local at = got and got:find("\1", 1, true)
    if not at then return end
    local before, after = got:sub(1, at - 1), got:sub(at + 1)
    if #before + #after > #goal or goal:sub(1, #before) ~= before or goal:sub(#goal - #after + 1) ~= after then return end
    local text = goal:sub(#before + 1, #goal - #after)
    if #text <= room and not text:find("\n") then offer(extend(from, command, text .. ESC)) end
  end
  -- Commands that type nothing can only move, copy, join or indent what is there.
  local existing = {}
  for _, line in ipairs(lines) do existing[line] = true end
  local reuses = typed <= 2
  if not reuses then
    reuses = true
    for _, line in ipairs(vim.split(goal, "\n")) do reuses = reuses and existing[line] ~= nil end
  end
  -- Changes to nothing but capitals, one number, indents or line breaks have commands of their own.
  local same_but = function(pattern, put) return (doc:gsub(pattern, put)) == (goal:gsub(pattern, put)) end
  local special = {}
  local operator = function(keys, linewise)
    table.insert(special, keys .. keys:sub(-1))
    for n = 2, 9 do table.insert(special, n .. keys .. keys:sub(-1)) end
    for _, o in ipairs(linewise and { "j", "k", "G", "gg", "}", "{", "ip" } or OBJECTS) do table.insert(special, keys .. o) end
    if not linewise then for _, m in ipairs({ "w", "e", "b", "W", "E", "B", "$", "^", "0" }) do table.insert(special, keys .. m) end end
  end
  if doc:lower() == goal:lower() then
    table.insert(special, "~")
    for n = 2, 9 do table.insert(special, n .. "~") end
    for _, keys in ipairs({ "gU", "gu", "g~" }) do operator(keys) end
  elseif same_but("%d+", "0") then
    for _, key in ipairs({ "\1", "\24" }) do
      table.insert(special, key)
      for n = 2, 20 do table.insert(special, n .. key) end
    end
  elseif same_but("%s+", "") then
    for _, keys in ipairs({ ">", "<" }) do operator(keys, true) end
    for n = 3, 9 do table.insert(special, n .. "J") end
  end
  reuses = reuses or #special > 0
  for pos, from in pairs(reach(exercise.cursor, reuses and limit - 1 or limit - typed - 2)) do
    local left = row(pos) >= top and row(pos) <= bottom and limit - from.cost or 0
    for _, keys in ipairs(special) do if #keys <= left then try(from, keys) end end
    if reuses then for _, keys in ipairs({ "x", "X", "D", "J", "dd", "ddp", "ddP", "yyp", "yyP", "xp", ">>", "<<", "ddkP" }) do
      if #keys <= left then try(from, keys) end
    end end
    if reuses then for n = 2, 9 do for _, keys in ipairs({ "x", "X", "J", "dd", ">>" }) do if #keys + 1 <= left then try(from, n .. keys) end end end end
    if typed <= 0 then
      if left >= 2 then
        for _, m in ipairs(motions(pos, left - 1)) do try(from, "d" .. m) end
        if left >= 3 then for _, o in ipairs(OBJECTS) do try(from, "d" .. o) end end
      end
    else
      if typed == 1 and left >= 2 then try(from, "r" .. goal:sub(same + 1, same + 1)) end
      local room = left - typed - 1
      if room >= 1 then
        for _, command in ipairs(exercise.lazyvim and { "i", "a", "I", "A", "o", "O", "C" } or { "i", "a", "I", "A", "o", "O", "C", "s", "S" }) do write(from, command, left - 2) end
      end
      if room >= 2 then
        write(from, "cc", left - 3)
        for _, m in ipairs(motions(pos, room - 1)) do write(from, "c" .. m, left - 2 - #m) end
        if room >= 3 then for _, o in ipairs(OBJECTS) do write(from, "c" .. o, left - 4) end end
      end
    end
  end
end

finders.mark = function(exercise, limit, offer)
  local set = "m" .. exercise.goal.name
  reach(exercise.cursor, limit - #set, exercise.goal.pos, function(on) offer(extend(on, set)) end)
end

finders.select = function(exercise, limit, offer)
  local goal = exercise.goal
  local first, last = goal.from, goal.to
  for pos, from in pairs(reach(exercise.cursor, limit - 1)) do
    local left = limit - from.cost - 1
    if goal.mode == "visual" then
      if left >= 2 then for _, o in ipairs(OBJECTS) do offer(extend(from, "v" .. o), true) end end
      if pos == first or pos == last then
        local other = pos == first and last or first
        reach(pos, left, other, function(on) offer({ keys = from.keys .. "v" .. on.keys, effort = from.effort + 1 + on.effort }) end)
      end
    else
      -- `last` is one before the line end, which is the line above when the last line is blank.
      local a, z, here = row(first), row(last + 1), row(pos)
      if here == a or here == z then
        for to, on in pairs(reach(pos, left)) do if row(to) == a + z - here then offer({ keys = from.keys .. "V" .. on.keys, effort = from.effort + 2 + on.effort }) end end
      end
    end
  end
end

local out = {}
local run = function()
  -- Exercises on the same code share what is known about its motions, so one part takes them all, one after another.
  local groups, order = {}, {}
  for i, exercise in ipairs(exercises) do
    if not groups[exercise.doc] then
      groups[exercise.doc] = {}
      table.insert(order, exercise.doc)
    end
    table.insert(groups[exercise.doc], i)
  end
  for n = part + 1, #order, parts do
    open(order[n])
    for _, i in ipairs(groups[order[n]]) do
      local exercise = exercises[i]
      local list = {}
      local limit = exercise.par - 1
      -- `unsure` finds are guesses that only the later check can settle.
      local offer = function(found, unsure)
        local total = cost(found.keys)
        if total <= limit then table.insert(list, { keys = shown(found.keys), cost = total, effort = found.effort, unsure = unsure or false }) end
      end
      if limit >= 1 then finders[exercise.goal.kind](exercise, limit, offer) end
      table.sort(list, function(a, b)
        if a.cost ~= b.cost then return a.cost < b.cost end
        if a.unsure ~= b.unsure then return b.unsure end
        if a.effort ~= b.effort then return a.effort < b.effort end
        return a.keys > b.keys -- diw before daw
      end)
      out[tostring(i)] = vim.list_slice(vim.tbl_map(function(x) return x.keys end, list), 1, KEEP)
    end
  end
end
local ok, problem = pcall(run)
if not ok then
  io.stderr:write("\n" .. tostring(problem) .. "\n")
  vim.cmd("cquit 1")
end
vim.fn.writefile({ vim.json.encode(out) }, vim.env.EXERCISES_OUT)
vim.cmd("qa!")
