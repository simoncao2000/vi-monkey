import { javascript } from "@codemirror/lang-javascript";
import { getIndentation, indentUnit } from "@codemirror/language";
import { EditorState, type Text, type TransactionSpec } from "@codemirror/state";

/** Moves the line that the cursor is in, then re-indents it to fit its new place, as LazyVim does. */
export function moveLine(doc: Text, cursor: number, by: number): TransactionSpec | null {
  const { number } = doc.lineAt(cursor);
  const target = Math.max(1, Math.min(doc.lines, number + by));
  if (target === number) return null;
  const lines = doc.toString().split("\n");
  const text = lines.splice(number - 1, 1)[0]!.trimStart();
  lines.splice(target - 1, 0, text);
  const moved = EditorState.create({ doc: lines.join("\n"), extensions: [javascript(), indentUnit.of("  ")] });
  const indent = text ? (getIndentation(moved, moved.doc.line(target).from) ?? 0) : 0;
  lines[target - 1] = " ".repeat(indent) + text;
  const first = Math.min(number, target);
  const last = Math.max(number, target);
  return {
    changes: { from: doc.line(first).from, to: doc.line(last).to, insert: lines.slice(first - 1, last).join("\n") },
    selection: { anchor: moved.doc.line(target).from + indent },
    scrollIntoView: true,
  };
}
