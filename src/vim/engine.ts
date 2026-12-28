// What the drills change in the Vim engine. It is one engine for the whole page.
import { ensureSyntaxTree } from "@codemirror/language";
import { CodeMirror, Vim } from "@replit/codemirror-vim";
import { FILE_KEYS } from "../data/file-keys.ts";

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

/** Drills copy to this register when you use the + register, so they never touch the real clipboard. */
export const CLIPBOARD = "z";
for (const mode of ["normal", "visual"]) Vim.noremap('"+', `"${CLIPBOARD}`, mode);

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
