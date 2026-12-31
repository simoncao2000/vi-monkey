/**
 * Keys that act on the file instead of the text. generators/exercises/check-file-keys.lua checks in Neovim that each
 * one does this.
 */
export const FILE_KEYS = {
  ":w<CR>": "Save",
  ":q<CR>": "Quit",
  ":wq<CR>": "Save and quit",
  ":x<CR>": "Save and quit",
  ZZ: "Save and quit",
  ":q!<CR>": "Quit without saving",
  ZQ: "Quit without saving",
} as const;
