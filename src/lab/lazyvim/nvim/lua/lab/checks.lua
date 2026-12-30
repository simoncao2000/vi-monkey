-- Errors in the code. A language server cannot run here, so this finds the few kinds that the project has.
local HINT, WARN, ERROR = vim.diagnostic.severity.HINT, vim.diagnostic.severity.WARN, vim.diagnostic.severity.ERROR
local icons = LazyVim.config.icons.diagnostics
-- Neovim shows the name of a source only next to other errors of the same namespace, so each has its own.
local spaces = { ts = vim.api.nvim_create_namespace("ts"), eslint = vim.api.nvim_create_namespace("eslint") }

-- As LazyVim sets it together with the language servers.
vim.diagnostic.config({
  virtual_text = { spacing = 4, source = "if_many", prefix = "●" },
  severity_sort = true,
  signs = { text = { [ERROR] = icons.Error, [WARN] = icons.Warn, [HINT] = icons.Hint, [vim.diagnostic.severity.INFO] = icons.Info } },
})

--- Finds names that nothing uses, and one name that does not exist.
local function check(buffer)
  local lines = vim.api.nvim_buf_get_lines(buffer, 0, -1, false)
  local found = { ts = {}, eslint = {} }
  local function add(row, name, from, severity, source, message, code)
    table.insert(found[source], { lnum = row - 1, col = from - 1, end_col = from - 1 + #name, severity = severity, source = source, message = message, code = code })
  end
  for row, line in ipairs(lines) do
    local names = line:match("^import.*{(.*)}") or line:match("^%s*const ([%a_]%w*) =") or ""
    local below = table.concat(lines, "\n", row + 1)
    for name in names:gmatch("[%a_]%w*") do
      local word = "%f[%w]" .. name .. "%f[%W]"
      if not below:find(word) then add(row, name, line:find(word), HINT, "ts", ("'%s' is declared but its value is never read."):format(name), 6133) end
    end
    local unknown = line:find("%f[%w]prise%f[%W]")
    if unknown then add(row, "prise", unknown, ERROR, "ts", "Cannot find name 'prise'. Did you mean 'price'?", 2552) end
    local rate = line:find("RATE = %d")
    if rate then add(row, "RATE", rate, WARN, "eslint", "This rate is written by hand") end
  end
  for source, list in pairs(found) do vim.diagnostic.set(spaces[source], buffer, list) end
end

vim.api.nvim_create_autocmd({ "FileType", "TextChanged", "InsertLeave" }, {
  group = vim.api.nvim_create_augroup("lab_checks", {}),
  callback = function(event)
    if vim.bo[event.buf].filetype:find("^typescript") then check(event.buf) end
  end,
})
for _, buffer in ipairs(vim.api.nvim_list_bufs()) do
  if vim.bo[buffer].filetype:find("^typescript") then check(buffer) end
end
