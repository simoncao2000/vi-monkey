// How the code looks: its colours, its indent and its line numbers.
import { HighlightStyle, indentService } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { tags as t } from "@lezer/highlight";

export const colours = HighlightStyle.define([
  {
    tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.modifier, t.definitionKeyword],
    color: "var(--code-keyword)",
  },
  { tag: [t.string, t.regexp], color: "var(--code-string)" },
  { tag: [t.number, t.bool, t.null], color: "var(--code-number)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "var(--code-call)" },
  { tag: t.comment, color: "var(--dim)" },
  { tag: [t.punctuation, t.bracket, t.operator], color: "var(--code-punct)" },
]);

/** Copy the indent of the line before, like Vim's autoindent. */
export const autoindent = indentService.of((context, pos) => {
  const text = context.state.doc.lineAt(pos).text;
  return text.length - text.trimStart().length;
});

export const relativeNumbers = (n: number, state: EditorState) => {
  const current = state.doc.lineAt(state.selection.main.head).number;
  return String(n === current ? n : Math.abs(n - current));
};
