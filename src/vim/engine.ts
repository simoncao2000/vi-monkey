// What the exercises change in the Vim engine. It is one engine for the whole page.
import { ensureSyntaxTree } from "@codemirror/language";
import { CodeMirror, Vim } from "@replit/codemirror-vim";
import { FILE_KEYS } from "../data/file-keys.ts";
import { KEYMAPS } from "../keys.ts";
import type { Lesson } from "../lessons/types.ts";
import { getSettings } from "../settings.ts";

/** The engine only knows the tags of HTML files. This adds the tags in JSX. */
CodeMirror.findEnclosingTag = (cm, pos) => {
  const { state } = cm.cm6;
  const at = cm.indexFromPos(pos);
  const inside = state.sliceDoc(at, at + 1) === "<" ? at + 1 : at;
  const range = ({ from, to }: { from: number; to: number }) => ({
    from: cm.posFromIndex(from),
    to: cm.posFromIndex(to),
  });
  for (let node = ensureSyntaxTree(state, state.doc.length)?.resolve(inside) ?? null; node; node = node.parent) {
    const [open, close] = [node.firstChild, node.lastChild];
    if (open?.name === "JSXOpenTag" && close?.name === "JSXCloseTag") return { open: range(open), close: range(close) };
  }
  return undefined;
};

/** Exercises copy to this register when you use the + register, so they never touch the real clipboard. */
export const CLIPBOARD = "z";
for (const mode of ["normal", "visual"]) Vim.noremap('"+', `"${CLIPBOARD}`, mode);

let mapped: [keys: string, mode: string][] = [];
/** Turns on the reader's own keymaps. They are for Vim only, and a lesson that teaches such a key keeps Vim's. */
export function useKeymaps({ course, keys = "" }: Partial<Pick<Lesson, "course" | "keys">>) {
  // How long "j" waits for "k". The engine lets this clock run on when another letter follows, and then loses a later "jk".
  // shortcut: so it never runs out, and "j", a pause and "k" leave Insert mode too. Change it once an exercise types
  // "jk".
  // Set for every exercise, because the editor resets the engine before each one, and its options with it.
  Vim.setOption("insertModeEscKeysTimeout", 1e9);
  for (const [from, mode] of mapped) Vim.unmap(from, mode);
  mapped = [];
  if (course) return;
  const map = (from: string, to: string, mode: string) => {
    Vim.noremap(from, to, mode);
    mapped.push([from, mode]);
  };
  const { esc, keymaps } = getSettings();
  if (esc !== "esc") map(esc, "<Esc>", "insert");
  const taught = keys.split(" ");
  for (const { keys: own, to, modes } of KEYMAPS) {
    if (!keymaps.includes(own) || own.split(" ").some((key) => taught.includes(key))) continue;
    for (const mode of modes) for (const from in to) map(from, to[from]!, mode);
  }
}

let onFileCommand = (_name: string) => {};
/** The engine has one set of commands for all editors, so they report to the one that is in use. */
export const reportFileCommands = (to: (name: string) => void) => (onFileCommand = to);
const fileCommand = (keys: keyof typeof FILE_KEYS) => onFileCommand(FILE_KEYS[keys]);
type ExParams = { argString?: string };
Vim.defineEx("write", "w", () => fileCommand(":w<CR>"));
Vim.defineEx("quit", "q", (_cm: unknown, { argString }: ExParams) =>
  fileCommand(argString?.trim() === "!" ? ":q!<CR>" : ":q<CR>"),
);
Vim.defineEx("wq", "wq", () => fileCommand(":wq<CR>"));
Vim.defineEx("xit", "x", () => fileCommand(":x<CR>"));
for (const keys of ["ZZ", "ZQ"] as const) {
  Vim.defineAction(keys, () => fileCommand(keys));
  Vim.mapCommand(keys, "action", keys, {}, { context: "normal" });
}
