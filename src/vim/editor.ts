import { javascript } from "@codemirror/lang-javascript";
import { indentUnit, syntaxHighlighting } from "@codemirror/language";
import { history, standardKeymap } from "@codemirror/commands";
import { EditorState, type Extension } from "@codemirror/state";
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { Vim, getCM, vim } from "@replit/codemirror-vim";
import { BLOCKED, isModifier, tokenOf, tokens } from "../keys.ts";
import type { Drill, Goal, Lesson, Panel } from "../lessons/types.ts";
import { autoindent, colours, relativeNumbers } from "./code.ts";
import { flashes, marks, setFlash, setMarks } from "./decorations.ts";
import { CLIPBOARD, reportFileCommands, useKeymaps } from "./engine.ts";
import { marksFor, type Snapshot } from "./goals.ts";
import { createCommandKeys, type CommandEvents } from "./commands.ts";
import { createLazyVim } from "./lazyvim.ts";

/** Most lines visible in the editor. Neovim uses half of this for ctrl+d in scripts/drills/drills.ts. */
export const ROWS = 14;

/** Takes keys before the Vim engine does. */
type FirstKeys = {
  /** Returns whether the key was for it. */
  press(token: string): boolean;
  /** Whether a longer command has begun, so even Tab belongs to it. */
  holding(): boolean;
};

export type EditorEvents = {
  onKey: (token: string) => void;
  /** In a drill on a command, as in `CommandEvents`. */
  onStep?: CommandEvents["onStep"];
  onChange: () => void;
  onBlocked: (what: "arrow" | "mouse") => void;
  onFocus: (focused: boolean) => void;
};

export function createEditor(parent: HTMLElement, events: EditorEvents) {
  const view = new EditorView({ parent });
  let queued = false;
  // Vim finishes handling a key after CodeMirror reports the change, so read the result once both are done.
  const changed = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      events.onChange();
    });
  };

  let panel: Panel | undefined;
  let command: string | null = null;
  let goal: Goal | null = null;
  const lazyvim = createLazyVim(view, () => getCM(view)!, {
    onCommand: (name) => (command = name),
    onFlash(state) {
      parent.classList.toggle("flashing", state !== null);
      view.dispatch({ effects: setFlash.of(state) });
    },
  });
  const commands = createCommandKeys({
    onCommand: (name) => (command = name),
    onStep: (...step) => events.onStep?.(...step),
  });
  /** What gets a key before the Vim engine does. Nothing, in the Vim lessons. */
  let first: FirstKeys | null = null;

  parent.addEventListener(
    "keydown",
    (e) => {
      if (isModifier(e) || e.isComposing || e.metaKey || (e.key === "Tab" && !first?.holding())) return;
      if (BLOCKED.has(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        events.onBlocked("arrow");
        return;
      }
      const { insertMode, inputState } = getCM(view)!.state.vim!;
      // The engine takes a typed "<" for the start of a name such as "<Esc>", and would miss a "jk" after it.
      if (insertMode && inputState.keyBuffer.join("") === "<") {
        inputState.keyBuffer.length = 0;
        inputState.changeQueue = null;
      }
      const token = tokenOf(e, panel !== undefined);
      command = null;
      events.onKey(token);
      if (!first || !view.contentDOM.contains(e.target as Node) || !first.press(token)) return;
      e.preventDefault();
      e.stopPropagation();
      changed();
    },
    true,
  );
  parent.addEventListener(
    "mousedown",
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (view.hasFocus) events.onBlocked("mouse");
      view.focus();
    },
    true,
  );

  // The search prompt is a separate input inside the editor, so moving to it is not leaving.
  parent.addEventListener("focusin", () => events.onFocus(true));
  parent.addEventListener("focusout", (e) => {
    if (!parent.contains(e.relatedTarget as Node | null)) events.onFocus(false);
  });

  const extensions = ({ relative }: Pick<Lesson, "relative">): Extension => [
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
      if (u.docChanged || u.selectionSet) changed();
    }),
  ];

  return {
    load(
      drill: Pick<Drill, "doc" | "cursor" | "goal" | "keys" | "only" | "setup" | "top" | "spots">,
      lesson: Partial<Pick<Lesson, "relative" | "course" | "panel" | "keys">> = {},
      /** A program that takes every key in place of this editor. */
      program?: FirstKeys,
    ) {
      panel = lesson.panel;
      lazyvim.reset();
      first = lesson.course ? lazyvim : null;
      if (lesson.course && drill.goal.kind === "command") {
        commands.reset(panel ?? "main", drill.goal.name, drill.only && drill.keys);
        first = program ?? commands;
      }
      command = null;
      goal = drill.goal;
      reportFileCommands((name) => {
        command = name;
        changed();
      });
      // The engine's notices close on a 5 second timer. A leftover one would close this drill's search prompt.
      getCM(view)?.state.currentNotificationClose?.();
      // Registers, the last search and the dot command must not leak from one drill to the next.
      Vim.resetVimGlobalState_();
      useKeymaps(lesson);
      view.setState(
        EditorState.create({
          doc: drill.doc,
          selection: { anchor: (drill.setup ?? drill).cursor },
          extensions: extensions(lesson),
        }),
      );
      const cm = getCM(view)!;
      for (const token of tokens(drill.setup?.keys ?? "")) {
        // In Insert mode the engine leaves plain letters to the browser.
        if (!Vim.handleKey(cm, token, "user")) cm.replaceSelection(token);
      }
      view.dispatch({ effects: setMarks.of(marksFor(drill)) });
      cm.on("vim-mode-change", changed);
      // Copying, setting a mark and scrolling change neither the text nor the cursor.
      cm.on("vim-command-done", changed);
      // Fit the code so the key slots sit right under it. The search prompt covers up to two rows.
      const lines = (text: string) => text.split("\n").length;
      const rows =
        Math.max(lines(drill.doc), drill.goal.kind === "text" ? lines(drill.goal.doc) : 0) +
        (/^[/?:q]/.test(drill.keys) ? 2 : 0);
      view.dom.style.setProperty("--rows", String(Math.min(ROWS, rows)));
      // Measure now. Until then CodeMirror guesses the line height, and ctrl+d jumps too far.
      view.coordsAtPos(0);
      // CodeMirror's own scrollIntoView would also scroll the page and hide the header.
      const scroller = view.scrollDOM;
      scroller.scrollTop = drill.top
        ? view.lineBlockAt(view.state.doc.line(drill.top).from).top
        : view.lineBlockAt(drill.cursor).top - scroller.clientHeight / 2;
    },
    snapshot(): Snapshot {
      const cm = getCM(view)!;
      const state = cm.state.vim!;
      const doc = view.state.doc.toString();
      const cursor = view.state.selection.main.head;
      let watched: Snapshot["watched"] = null;
      if (goal?.kind === "register")
        watched = Vim.getRegisterController()
          .getRegister(goal.name === "+" ? CLIPBOARD : goal.name)
          .toString();
      if (goal?.kind === "mark") {
        const at = state.marks[goal.name]?.find();
        watched = at ? cm.indexFromPos(at) : null;
      }
      if (goal?.kind === "view") watched = view.scrollDOM.scrollTop / view.defaultLineHeight + 1;
      if (!state.visualMode)
        return {
          doc,
          cursor,
          mode: state.insertMode ? "insert" : "normal",
          from: cursor,
          to: cursor,
          command,
          watched,
        };
      // CodeMirror's own selection sits one past Vim's cursor in visual mode, so read Vim's.
      const a = cm.indexFromPos(state.sel.anchor);
      const b = cm.indexFromPos(state.sel.head);
      const mode = state.visualLine ? "line" : state.visualBlock ? "block" : "visual";
      let [from, to] = a < b ? [a, b] : [b, a];
      if (mode === "line") [from, to] = [view.state.doc.lineAt(from).from, view.state.doc.lineAt(to).to - 1];
      return { doc, cursor: b, mode, from, to, command, watched };
    },
    /** Presses one key without a keyboard, for examples. */
    type(token: string) {
      const cm = getCM(view)!;
      const prompt = view.dom.querySelector<HTMLInputElement>(".cm-vim-panel input");
      if (prompt) {
        // The prompt only knows Enter by its old key code.
        if (token === "<CR>")
          return void prompt.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 13 }));
        prompt.value += token;
        prompt.dispatchEvent(new KeyboardEvent("keyup", { key: token }));
      } else if (first?.press(token)) return;
      // In Insert mode the engine leaves plain letters to the browser.
      else if (!Vim.handleKey(cm, token, "user")) cm.replaceSelection(token);
    },
    /** Whether plain letters are being typed, into the text or the search prompt. */
    typing: () => getCM(view)!.state.vim!.insertMode || view.dom.querySelector(".cm-vim-panel input") !== null,
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}
export type Editor = ReturnType<typeof createEditor>;
