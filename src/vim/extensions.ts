import { history, standardKeymap } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { indentUnit, syntaxHighlighting } from "@codemirror/language";
import { EditorState, type Extension } from "@codemirror/state";
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { vim } from "@replit/codemirror-vim";
import type { Lesson } from "../lessons/types.ts";
import { autoindent, colours, relativeNumbers } from "./code.ts";
import { flashes, marks } from "./decorations.ts";

/** Everything that CodeMirror needs to look and act like Vim. */
export const extensions = ({ relative }: Pick<Lesson, "relative">, onChange: () => void): Extension => [
  vim(),
  history(),
  drawSelection({ cursorBlinkRate: 0 }),
  EditorState.allowMultipleSelections.of(true), // a ctrl+v block is one selection per line
  lineNumbers(relative ? { formatNumber: relativeNumbers } : {}),
  highlightActiveLineGutter(),
  javascript({ jsx: true }),
  syntaxHighlighting(colours),
  highlightActiveLine(),
  autoindent,
  indentUnit.of("  "),
  marks,
  flashes,
  keymap.of(standardKeymap),
  EditorView.contentAttributes.of({
    "aria-label": "Exercise editor, Vim keys",
    spellcheck: "false",
    autocorrect: "off",
    autocapitalize: "off",
  }),
  EditorView.updateListener.of((u) => {
    if (u.docChanged || u.selectionSet) onChange();
  }),
];
