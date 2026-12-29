-- Folders. This Neovim can open a file but cannot list a folder. So the lab has a file for each folder with the names in
-- it, below "/.list". src/lab/lazyvim/disk.ts makes them.
local M = {}

--- A full path without "." and "..".
---@param path string
function M.full(path)
  if path:sub(1, 1) ~= "/" then path = vim.uv.cwd() .. "/" .. path end
  local parts = {}
  for part in path:gmatch("[^/]+") do
    if part == ".." then
      parts[#parts] = nil
    elseif part ~= "." then
      parts[#parts + 1] = part
    end
  end
  return "/" .. table.concat(parts, "/")
end

---@param folder string
---@return { name: string, type: "file"|"directory" }[]? items sorted by name, or nothing when there is no such folder
function M.list(folder)
  local names = io.open("/.list" .. M.full(folder))
  if not names then return end
  local items = {}
  for line in names:lines() do
    local name, slash = line:match("^([^/]+)(/?)$")
    items[#items + 1] = { name = name, type = slash == "/" and "directory" or "file" }
  end
  names:close()
  return items
end

---@param folder string
---@param hidden? boolean also those that start with a dot
---@return string[] paths every file in the folder and below
function M.below(folder, hidden)
  local found = {}
  for _, item in ipairs(M.list(folder) or {}) do
    local path = folder .. "/" .. item.name
    if item.name:sub(1, 1) == "." and not hidden then
      -- Left out.
    elseif item.type == "directory" then
      vim.list_extend(found, M.below(path, hidden))
    else
      found[#found + 1] = path
    end
  end
  return found
end

return M
