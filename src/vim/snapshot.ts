import type { EditorView } from "@codemirror/view";
import { Vim, getCM } from "@replit/codemirror-vim";
import type { Goal } from "../lessons/types.ts";
import { CLIPBOARD } from "./engine.ts";
import type { Snapshot } from "./goals.ts";

/** What a goal asks for besides the text and the cursor: a register, a mark, or the first line on screen. */
function watchedBy(goal: Goal | null, view: EditorView): Snapshot["watched"] {
  if (goal?.kind === "view") return view.scrollDOM.scrollTop / view.defaultLineHeight + 1;
  if (goal?.kind === "register") {
    const name = goal.name === "+" ? CLIPBOARD : goal.name;
    return Vim.getRegisterController().getRegister(name).toString();
  }
  if (goal?.kind === "mark") {
    const cm = getCM(view)!;
    const at = cm.state.vim!.marks[goal.name]?.find();
    return at ? cm.indexFromPos(at) : null;
  }
  return null;
}

/** The mode, the cursor and the selected text. */
function selectionIn(view: EditorView): Pick<Snapshot, "mode" | "cursor" | "from" | "to"> {
  const cm = getCM(view)!;
  const { visualMode, visualLine, visualBlock, insertMode, sel } = cm.state.vim!;
  if (!visualMode) {
    const cursor = view.state.selection.main.head;
    return { mode: insertMode ? "insert" : "normal", cursor, from: cursor, to: cursor };
  }
  // CodeMirror's own selection sits one past Vim's cursor in visual mode, so read Vim's.
  const cursor = cm.indexFromPos(sel.head);
  const anchor = cm.indexFromPos(sel.anchor);
  const [from, to] = [Math.min(anchor, cursor), Math.max(anchor, cursor)];
  if (!visualLine) return { mode: visualBlock ? "block" : "visual", cursor, from, to };
  const { doc } = view.state;
  return { mode: "line", cursor, from: doc.lineAt(from).from, to: doc.lineAt(to).to - 1 };
}

/** What the editor holds now, to compare with the goal of an exercise. */
export const snapshotOf = (view: EditorView, goal: Goal | null, command: string | null): Snapshot => ({
  doc: view.state.doc.toString(),
  ...selectionIn(view),
  command,
  watched: watchedBy(goal, view),
});
