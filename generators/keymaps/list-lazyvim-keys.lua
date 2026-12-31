-- Lists LazyVim's default keys: Normal mode, the ones it adds for language servers and git changes, and the ones that
-- work only inside the file tree, the search window and the completion menu.
local modes = function(mode) return type(mode) == "table" and mode or { mode or "n" } end
local run = function()
  lazyvim_ready()
  local out = {}
  local add = function(keys, name)
    if name and name ~= "" and name:sub(1, 1) ~= "+" then table.insert(out, { keys = keys, name = name }) end
  end
  require("lazy").load({ plugins = { "gitsigns.nvim", "blink.cmp" } })
  for _, map in ipairs(vim.api.nvim_get_keymap("n")) do add(map.lhs, map.desc) end
  for _, key in ipairs(LazyVim.opts("nvim-lspconfig").servers["*"].keys) do
    if vim.tbl_contains(modes(key.mode), "n") then add(key[1], key.desc) end
  end
  LazyVim.opts("gitsigns.nvim").on_attach(0)
  for _, map in ipairs(vim.api.nvim_buf_get_keymap(0, "n")) do add(map.lhs, map.desc) end
  -- generators/keymaps/start-lazyvim.lua turns Mason off, because it downloads tools.
  for _, spec in ipairs(dofile(LazyVim.get_plugin_path("LazyVim", "lua/lazyvim/plugins/lsp/init.lua"))) do
    if spec[1] == "mason-org/mason.nvim" then
      for _, key in ipairs(spec.keys) do add(key[1], key.desc) end
    end
  end

  local panel = function(source, part, mode)
    local keys = {}
    for lhs, value in pairs(require("snacks.picker.config").get({ source = source }).win[part].keys) do
      local spec = type(value) == "table" and value or { value }
      if type(spec[1]) == "string" and vim.tbl_contains(modes(spec.mode), mode) then keys[lhs] = spec[1] end
    end
    return keys
  end
  local menu = {}
  local mine = LazyVim.opts("blink.cmp").keymap
  for lhs, actions in pairs(vim.tbl_extend("force", require("blink.cmp.keymap.presets").get(mine.preset), mine)) do
    if type(actions) == "table" and type(actions[1]) == "string" then menu[lhs] = actions[1] end
  end

  local commit = vim.fn.system({ "git", "-C", LazyVim.get_plugin_path("LazyVim"), "log", "-1", "--format=%cs" })
  vim.fn.writefile({ vim.json.encode({
    date = vim.trim(commit),
    keys = out,
    panels = { tree = panel("explorer", "list", "n"), picker = panel("files", "input", "i"), menu = menu },
  }) }, vim.env.EXERCISES_OUT)
end
local ok, problem = pcall(run)
if not ok then
  io.stderr:write("\n" .. tostring(problem) .. "\n")
  vim.cmd("cquit 1")
end
vim.cmd("qa!")
