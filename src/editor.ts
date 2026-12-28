import { javascript } from "@codemirror/lang-javascript";
import { HighlightStyle, ensureSyntaxTree, indentService, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { history, standardKeymap } from "@codemirror/commands";
import { EditorState, StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, drawSelection, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, type DecorationSet } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { CodeMirror, Vim, getCM, vim } from "@replit/codemirror-vim";
import { FILE_KEYS } from "./file-keys.ts";
import type { Flash } from "./flash.ts";
import { createLazyVim } from "./lazyvim.ts";
import { tokens } from "./keys.ts";
import type { Drill, Goal, Lesson, Panel } from "./lessons/types.ts";

/** Most lines visible in the editor. Neovim uses half of this for ctrl+d in scripts/drills.ts. */
export const ROWS = 14;

export type Mode = "normal" | "insert" | "visual" | "line" | "block";
/**
 * `command` is the file or LazyVim command the last key ran, if any. `watched` is what a register, mark or view goal
 * is about: the register's text, the mark's place or the first line on screen.
 */
export type Snapshot = { doc: string; cursor: number; mode: Mode; from: number; to: number; command: string | null; watched: string | number | null };

export const reached = (goal: Goal, now: Snapshot): boolean => {
  if (goal.kind === "select") return now.mode === goal.mode && now.from === goal.from && now.to === goal.to;
  if (goal.kind === "command") return now.command === goal.name;
  if (now.mode !== "normal") return false;
  if (goal.kind === "register") return now.watched === goal.text;
  if (goal.kind === "mark") return now.watched === goal.pos;
  // Half a line is as close as an even number of rows gets to the middle.
  if (goal.kind === "view") return Math.abs(Number(now.watched) - goal.top) < 0.6;
  return goal.kind === "cursor" ? now.cursor === goal.pos : now.doc === goal.doc;
};

type Mark = { from: number; to: number; kind: "goal" | "cut" | "lines" };

/** What to mark on the page: the target, or the text that has to go. */
export const marksFor = (drill: Pick<Drill, "doc" | "goal" | "keys" | "spots">): Mark[] => {
  const { doc, goal, spots } = drill;
  if (spots) return spots.map(([from, to]) => ({ from, to, kind: "cut" }));
  if (goal.kind === "command" || goal.kind === "register" || goal.kind === "view") return [];
  if (goal.kind === "cursor" || goal.kind === "mark") return [{ from: goal.pos, to: goal.pos + 1, kind: "goal" }];
  if (goal.kind === "select") return [goal.mode === "line" ? { from: goal.from, to: goal.to, kind: "lines" } : { from: goal.from, to: goal.to + 1, kind: "goal" }];
  let end = 0;
  const most = Math.min(doc.length, goal.doc.length);
  while (end < most && doc.at(-1 - end) === goal.doc.at(-1 - end)) end++;
  let start = 0;
  while (start < most - end && doc[start] === goal.doc[start]) start++;
  return doc.length - end > start ? [{ from: start, to: doc.length - end, kind: "cut" }] : [];
};

const setMarks = StateEffect.define<Mark[]>();
class EndOfLine extends WidgetType {
  toDOM() {
    const el = document.createElement("span");
    el.className = "mark-goal mark-empty";
    return el;
  }
}
const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    value = value.map(tr.changes);
    for (const effect of tr.effects) {
      if (!effect.is(setMarks)) continue;
      const doc = tr.state.doc;
      value = Decoration.set(
        effect.value.flatMap((m) => {
          if (m.kind === "lines") {
            const first = doc.lineAt(m.from).number;
            const last = doc.lineAt(m.to).number;
            return Array.from({ length: last - first + 1 }, (_, i) =>
              Decoration.line({ class: `mark-line${i === 0 ? " mark-first" : ""}${first + i === last ? " mark-last" : ""}` }).range(doc.line(first + i).from));
          }
          const box = (at: number) => Decoration.widget({ widget: new EndOfLine(), side: 1 }).range(at);
          if (m.kind === "goal" && m.to - m.from === 1 && doc.lineAt(m.from).to === m.from) return box(m.from);
          // A mark has nothing to draw on a blank line, so a selection target gets a box there.
          const blanks = m.kind === "goal" ? [...doc.sliceString(m.from, m.to).matchAll(/\n(?=\n)/g)].map((b) => box(m.from + b.index + 1)) : [];
          return [Decoration.mark({ class: `mark-${m.kind}` }).range(m.from, Math.min(m.to, doc.length)), ...blanks];
        }),
        true,
      );
    }
    return value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const setFlash = StateEffect.define<Flash | null>();
class Label extends WidgetType {
  readonly letter: string;
  constructor(letter: string) {
    super();
    this.letter = letter;
  }
  override eq(other: Label) { return other.letter === this.letter; }
  toDOM() {
    const el = document.createElement("span");
    el.className = "flash-label";
    el.textContent = this.letter;
    return el;
  }
}
/** Flash draws each label over the character after its match. */
const flashes = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (!effect.is(setFlash)) continue;
      if (!effect.value || effect.value.length === 0) return Decoration.none;
      const { found, labels, length } = effect.value;
      const doc = tr.state.doc;
      return Decoration.set(
        found.flatMap((at) => {
          const end = at + length;
          const letter = labels.get(at);
          const match = Decoration.mark({ class: "flash-match" }).range(at, end);
          if (!letter) return match;
          const widget = new Label(letter);
          return [match, doc.lineAt(at).to === end ? Decoration.widget({ widget, side: 1 }).range(end) : Decoration.replace({ widget }).range(end, end + 1)];
        }),
        true,
      );
    }
    return value.map(tr.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

const colours = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.modifier, t.definitionKeyword], color: "var(--code-keyword)" },
  { tag: [t.string, t.regexp], color: "var(--code-string)" },
  { tag: [t.number, t.bool, t.null], color: "var(--code-number)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "var(--code-call)" },
  { tag: t.comment, color: "var(--dim)" },
  { tag: [t.punctuation, t.bracket, t.operator], color: "var(--code-punct)" },
]);

/** Copy the indent of the line before, like Vim's autoindent. */
const autoindent = indentService.of((context, pos) => {
  const text = context.state.doc.lineAt(pos).text;
  return text.length - text.trimStart().length;
});

const relativeNumbers = (n: number, state: EditorState) => {
  const current = state.doc.lineAt(state.selection.main.head).number;
  return String(n === current ? n : Math.abs(n - current));
};

const BLOCKED = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]);
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Fn", "Dead"]);

export const isModifier = (e: KeyboardEvent) => MODIFIERS.has(e.key);
export const tokenOf = (e: KeyboardEvent, inPanel: boolean) => {
  // On a Mac, option+j types "∆", so go by the key itself. In code, only j and k: option types real characters too.
  if (e.altKey && !e.ctrlKey && (inPanel ? /^Key[A-Z]$/ : /^Key[JK]$/).test(e.code)) return `<A-${e.code.slice(3).toLowerCase()}>`;
  if (e.key === "Escape") return "<Esc>";
  if (e.key === "Enter") return "<CR>";
  if (e.key === "Backspace") return "<BS>";
  if (e.key.length > 1) return `<${e.key}>`;
  return e.ctrlKey ? `<C-${e.key.toLowerCase()}>` : e.key;
};

/** The engine only knows the tags of HTML files. This adds the tags in JSX. */
CodeMirror.findEnclosingTag = (cm, pos) => {
  const { state } = cm.cm6;
  const at = cm.indexFromPos(pos);
  const inside = state.sliceDoc(at, at + 1) === "<" ? at + 1 : at;
  const range = ({ from, to }: { from: number; to: number }) => ({ from: cm.posFromIndex(from), to: cm.posFromIndex(to) });
  for (let node = ensureSyntaxTree(state, state.doc.length)?.resolve(inside) ?? null; node; node = node.parent) {
    const [open, close] = [node.firstChild, node.lastChild];
    if (open?.name === "JSXOpenTag" && close?.name === "JSXCloseTag") return { open: range(open), close: range(close) };
  }
  return undefined;
};

/** Drills copy to this register when you use the + register, so they never touch the real clipboard. */
const CLIPBOARD = "z";
for (const mode of ["normal", "visual"]) Vim.noremap('"+', `"${CLIPBOARD}`, mode);

let onFileCommand = (_name: string) => {};
const fileCommand = (keys: keyof typeof FILE_KEYS) => onFileCommand(FILE_KEYS[keys]);
type ExParams = { argString?: string };
Vim.defineEx("write", "w", () => fileCommand(":w<CR>"));
Vim.defineEx("quit", "q", (_cm: unknown, { argString }: ExParams) => fileCommand(argString?.trim() === "!" ? ":q!<CR>" : ":q<CR>"));
Vim.defineEx("wq", "wq", () => fileCommand(":wq<CR>"));
Vim.defineEx("xit", "x", () => fileCommand(":x<CR>"));
for (const keys of ["ZZ", "ZQ"] as const) {
  Vim.defineAction(keys, () => fileCommand(keys));
  Vim.mapCommand(keys, "action", keys, {}, { context: "normal" });
}

export type EditorEvents = {
  onKey: (token: string) => void;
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

  let lazyvimKeys = false;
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

  parent.addEventListener("keydown", (e) => {
    if (MODIFIERS.has(e.key) || e.isComposing || e.metaKey || (e.key === "Tab" && !lazyvim.holding())) return;
    if (BLOCKED.has(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      events.onBlocked("arrow");
      return;
    }
    const token = tokenOf(e, panel !== undefined);
    command = null;
    events.onKey(token);
    if (!lazyvimKeys || !view.contentDOM.contains(e.target as Node) || !lazyvim.press(token)) return;
    e.preventDefault();
    e.stopPropagation();
    changed();
  }, true);
  parent.addEventListener("mousedown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (view.hasFocus) events.onBlocked("mouse");
    view.focus();
  }, true);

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
    EditorView.contentAttributes.of({ "aria-label": "Drill editor, Vim keys", spellcheck: "false", autocorrect: "off", autocapitalize: "off" }),
    EditorView.updateListener.of((u) => {
      if (u.docChanged || u.selectionSet) changed();
    }),
  ];

  return {
    load(drill: Pick<Drill, "doc" | "cursor" | "goal" | "keys" | "setup" | "top" | "spots">, lesson: Pick<Lesson, "relative" | "course" | "panel"> = {}) {
      panel = lesson.panel;
      lazyvim.reset(lesson.course && drill.goal.kind === "command" ? (panel ?? "main") : undefined);
      lazyvimKeys = lesson.course !== undefined;
      command = null;
      goal = drill.goal;
      onFileCommand = (name) => {
        command = name;
        changed();
      };
      // The engine's notices close on a 5 second timer. A leftover one would close this drill's search prompt.
      getCM(view)?.state.currentNotificationClose?.();
      // Registers, the last search and the dot command must not leak from one drill to the next.
      Vim.resetVimGlobalState_();
      view.setState(EditorState.create({ doc: drill.doc, selection: { anchor: (drill.setup ?? drill).cursor }, extensions: extensions(lesson) }));
      const cm = getCM(view)!;
      for (const token of tokens(drill.setup?.keys ?? "")) {
        // In Insert mode the engine leaves plain letters to the browser.
        if (!Vim.handleKey(cm as never, token, "user")) cm.replaceSelection(token);
      }
      view.dispatch({ effects: setMarks.of(marksFor(drill)) });
      cm.on("vim-mode-change", changed);
      // Copying, setting a mark and scrolling change neither the text nor the cursor.
      cm.on("vim-command-done", changed);
      // Fit the code so the key slots sit right under it. The search prompt covers up to two rows.
      const lines = (text: string) => text.split("\n").length;
      const rows = Math.max(lines(drill.doc), drill.goal.kind === "text" ? lines(drill.goal.doc) : 0) + (/^[/?:q]/.test(drill.keys) ? 2 : 0);
      view.dom.style.setProperty("--rows", String(Math.min(ROWS, rows)));
      // Measure now. Until then CodeMirror guesses the line height, and ctrl+d jumps too far.
      view.coordsAtPos(0);
      // CodeMirror's own scrollIntoView would also scroll the page and hide the header.
      const scroller = view.scrollDOM;
      scroller.scrollTop = drill.top ? view.lineBlockAt(view.state.doc.line(drill.top).from).top : view.lineBlockAt(drill.cursor).top - scroller.clientHeight / 2;
    },
    snapshot(): Snapshot {
      const cm = getCM(view)!;
      const state = cm.state.vim!;
      const doc = view.state.doc.toString();
      const cursor = view.state.selection.main.head;
      let watched: Snapshot["watched"] = null;
      if (goal?.kind === "register") watched = Vim.getRegisterController().getRegister(goal.name === "+" ? CLIPBOARD : goal.name).toString();
      if (goal?.kind === "mark") {
        const at = state.marks[goal.name]?.find();
        watched = at ? cm.indexFromPos(at) : null;
      }
      if (goal?.kind === "view") watched = view.scrollDOM.scrollTop / view.defaultLineHeight + 1;
      if (!state.visualMode) return { doc, cursor, mode: state.insertMode ? "insert" : "normal", from: cursor, to: cursor, command, watched };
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
        if (token === "<CR>") return void prompt.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 13 }));
        prompt.value += token;
        prompt.dispatchEvent(new KeyboardEvent("keyup", { key: token }));
      } else if (lazyvimKeys && lazyvim.press(token)) return;
      // In Insert mode the engine leaves plain letters to the browser.
      else if (!Vim.handleKey(cm as never, token, "user")) cm.replaceSelection(token);
    },
    /** Whether plain letters are being typed, into the text or the search prompt. */
    typing: () => getCM(view)!.state.vim!.insertMode || view.dom.querySelector(".cm-vim-panel input") !== null,
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}
export type Editor = ReturnType<typeof createEditor>;
