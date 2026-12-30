import { Vim, type CodeMirror } from "@replit/codemirror-vim";
import { MOVES, OBJECTS, codeMove, textObject, type Side, type Span } from "./objects.ts";

// The engine gets LazyVim's text objects and code moves under names of their own, so the Vim lessons never meet them.
export const named = (key: string) => `<lazy-${key}>`;
type Args = { id: string; inner: boolean; side: Side; forward: boolean; repeat: number };
Vim.defineMotion("lazyObject", ((
  cm: CodeMirror,
  _head: unknown,
  { id, inner, side }: Args,
  vim: { visualMode: boolean; sel: { anchor: Pos; head: Pos } },
) => {
  const at = vim.visualMode
    ? [vim.sel.anchor, vim.sel.head].map((pos) => cm.indexFromPos(pos))
    : [cm.indexFromPos(cm.getCursor())];
  const span: Span = [Math.min(...at), Math.max(...at) + (vim.visualMode ? 1 : 0)];
  const found = textObject(cm.getValue(), span, id, { inner, side });
  return found && [cm.posFromIndex(found[0]), cm.posFromIndex(vim.visualMode ? found[1] - 1 : found[1])];
}) as never);
Vim.defineMotion("lazyMove", ((cm: CodeMirror, head: Pos, { id, forward, repeat }: Args) => {
  let at = cm.indexFromPos(head);
  for (let i = 0; i < repeat; i++) at = codeMove(cm.getValue(), at, id, forward) ?? at;
  return cm.posFromIndex(at);
}) as never);
type Pos = ReturnType<CodeMirror["getCursor"]>;
for (const id of OBJECTS) {
  for (const side of ["", "n", "l"] as const) {
    for (const key of ["i", "a"])
      Vim.mapCommand(key + named(side + id), "motion", "lazyObject", { id, side, inner: key === "i" }, {});
  }
}
for (const id of MOVES)
  for (const key of "[]") Vim.mapCommand(key + named(id), "motion", "lazyMove", { id, forward: key === "]" }, {});
