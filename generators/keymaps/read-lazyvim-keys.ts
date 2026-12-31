// Writes src/data/lazyvim.json: LazyVim's default keys, read from the installed LazyVim.
import { writeFileSync } from "node:fs";
import { tokens } from "../../src/keys.ts";
import { neovim } from "../exercises/run-in-neovim.ts";

/** Keys that open or do something. Moves, edits and window sizes are left to Vim or to src/vim/lazyvim.ts. */
const COMMAND = /^( |[HLKS]$|\[[bBdehHqtw[]$|\][bBdehHqtw\]]$|g([drIyDKx]|a[io])$|<C-[hjkls]>$)/;

/** What the actions of the file tree, the search window and the completion menu do, in words. */
const ACTIONS: Record<string, string> = {
  explorer_add: "Add a file or folder",
  explorer_del: "Delete this file",
  explorer_rename: "Rename this file",
  explorer_copy: "Copy this file",
  explorer_move: "Move the marked files here",
  explorer_yank: "Yank this file",
  explorer_paste: "Paste the yanked files",
  explorer_open: "Open in its own app",
  explorer_up: "Go up one folder",
  explorer_focus: "Make this folder the top",
  explorer_close: "Close this folder",
  explorer_close_all: "Close every folder",
  explorer_update: "Refresh the tree",
  explorer_git_next: "Next changed file",
  explorer_git_prev: "Previous changed file",
  explorer_diagnostic_next: "Next file with a problem",
  explorer_diagnostic_prev: "Previous file with a problem",
  explorer_warn_next: "Next file with a warning",
  explorer_warn_prev: "Previous file with a warning",
  explorer_error_next: "Next file with an error",
  explorer_error_prev: "Previous file with an error",
  picker_grep: "Search text in this folder",
  tcd: "Work from this folder",
  terminal: "Open a terminal here",
  print_path: "Show the path",
  confirm: "Open",
  cancel: "Close this window",
  tab: "Open in a new tab page",
  edit_split: "Open in a split below",
  edit_vsplit: "Open in a split on the right",
  qflist: "Send to the quickfix list",
  trouble_open: "Send to Trouble",
  select_all: "Mark every row",
  flash: "Flash to a row",
  inspect: "Inspect this row",
  cycle_win: "Go to the next pane",
  list_down: "Next row",
  list_up: "Previous row",
  list_top: "First row",
  list_bottom: "Last row",
  list_scroll_down: "Half a page down",
  list_scroll_up: "Half a page up",
  list_scroll_top: "Scroll this row to the top",
  list_scroll_center: "Scroll this row to the middle",
  list_scroll_bottom: "Scroll this row to the bottom",
  preview_scroll_down: "Scroll the preview down",
  preview_scroll_up: "Scroll the preview up",
  toggle_preview: "Show or hide the preview",
  toggle_hidden: "Show or hide hidden files",
  toggle_ignored: "Show or hide files git ignores",
  toggle_follow: "Follow links or not",
  toggle_regex: "Regex on or off",
  toggle_live: "Search again or filter the results",
  toggle_maximize: "Fill the screen or go back",
  toggle_cwd: "Project root or current folder",
  toggle_focus: "Go to the search box",
  focus_input: "Go to the search box",
  toggle_help_list: "Show all keys",
  select_next: "Next suggestion",
  select_prev: "Previous suggestion",
  accept: "Take the suggestion",
  select_and_accept: "Take the suggestion",
  scroll_documentation_down: "Scroll the docs down",
  scroll_documentation_up: "Scroll the docs up",
  show_signature: "Signature Help",
};
/**
 * Keys the exercises cannot use: Tab moves the focus, arrow keys are off, and these start something else in a browser
 * or on a Mac.
 */
const UNUSED = /Tab>|Up>|Down>|Mouse>|<S-|^<C-r>|^<C-w>|<C-Space>/i;

const clean = (lhs: string) =>
  lhs
    .replace(/<leader>|<Space>/gi, " ")
    .replace(/<lt>/g, "<")
    .replace(/<tab>/gi, "<Tab>")
    .replace(/<[MA]-(\w)>/gi, (_, c: string) => `<A-${c}>`)
    .replace(/<C-(\w)>/gi, (_, c: string) => `<C-${c.toLowerCase()}>`)
    .replace(/<S-(\w)>/gi, (_, c: string) => c.toUpperCase());
const sorted = (keys: Iterable<readonly [string, string]>) =>
  Object.fromEntries([...keys].toSorted(([a], [b]) => (a < b ? -1 : 1)));

export type LazyVimKeys = {
  date: string;
  keys: Record<string, string>;
  panels: Record<"tree" | "picker" | "menu", Record<string, string>>;
};

export async function exportKeys(): Promise<LazyVimKeys> {
  type Found = {
    date: string;
    keys: { keys: string; name: string }[];
    panels: Record<"tree" | "picker" | "menu", Record<string, string>>;
  };
  const { date, keys, panels } = await neovim<Found>("generators/keymaps/list-lazyvim-keys.lua", { lazyvim: true });
  const nameOf = (name: string) => name.replace(/\[(\w)\]/g, "$1").replace(/ with the system handler.*/, "");
  const all = new Map(keys.map((k) => [clean(k.keys), nameOf(k.name)] as const).filter(([k]) => COMMAND.test(k)));
  // A key that also starts a longer one would make LazyVim wait, so only the longer one is kept.
  const names = [...all].filter(
    ([k]) => ![...all.keys()].some((o) => o !== k && tokens(o).length > tokens(k).length && o.startsWith(k)),
  );
  const named = (panel: Record<string, string>) =>
    sorted(
      Object.entries(panel)
        .filter(([k]) => !UNUSED.test(k))
        .flatMap(([k, action]) => {
          if (!ACTIONS[action])
            console.warn(
              `No name for the LazyVim action ${action} (${k}). Add it to generators/keymaps/read-lazyvim-keys.ts.`,
            );
          return ACTIONS[action] ? [[clean(k), ACTIONS[action]] as const] : [];
        }),
    );
  const out = {
    date,
    keys: sorted(names),
    panels: { tree: named(panels.tree), picker: named(panels.picker), menu: named(panels.menu) },
  };
  writeFileSync("src/data/lazyvim.json", `${JSON.stringify(out, null, 1)}\n`);
  return out;
}
