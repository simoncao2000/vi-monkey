import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { Vim, getCM } from "@replit/codemirror-vim";
import { BLOCKED, isModifier, tokenOf, tokens } from "../keys.ts";
import type { Exercise, Goal, Lesson, Panel } from "../lessons/types.ts";
import { setFlash, setMarks } from "./decorations.ts";
import { reportFileCommands, useKeymaps } from "./engine.ts";
import { extensions } from "./extensions.ts";
import { marksFor } from "./goals.ts";
import { createCommandKeys, type CommandEvents } from "./commands.ts";
import { createLazyVim } from "./lazyvim.ts";
import { snapshotOf } from "./snapshot.ts";

/** Most lines visible in the editor. Neovim uses half of this for ctrl+d in generators/exercises/make-exercises.ts. */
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
  /** In an exercise on a command, as in `CommandEvents`. */
  onStep?: CommandEvents["onStep"];
  onChange: () => void;
  onBlocked: (what: "arrow" | "mouse") => void;
  onFocus: (focused: boolean) => void;
};

type LoadedExercise = Pick<Exercise, "doc" | "cursor" | "goal" | "keys" | "only" | "setup" | "top" | "spots">;

/** Presses a key of Vim. In Insert mode the engine leaves plain letters to the browser. */
function pressIn(view: EditorView, token: string) {
  const cm = getCM(view)!;
  if (!Vim.handleKey(cm, token, "user")) cm.replaceSelection(token);
}

/** Fits the code so the key slots sit right under it. The search prompt covers up to two rows. */
function fitTo({ doc, goal, keys }: LoadedExercise, view: EditorView) {
  const lines = (text: string) => text.split("\n").length;
  const rows = Math.max(lines(doc), goal.kind === "text" ? lines(goal.doc) : 0) + (/^[/?:q]/.test(keys) ? 2 : 0);
  view.dom.style.setProperty("--rows", String(Math.min(ROWS, rows)));
}

/** Shows where the exercise starts. CodeMirror's own scrollIntoView would also scroll the page and hide the header. */
function scrollToStart({ top, cursor }: LoadedExercise, view: EditorView) {
  // Measure now. Until then CodeMirror guesses the line height, and ctrl+d jumps too far.
  view.coordsAtPos(0);
  const scroller = view.scrollDOM;
  scroller.scrollTop = top
    ? view.lineBlockAt(view.state.doc.line(top).from).top
    : view.lineBlockAt(cursor).top - scroller.clientHeight / 2;
}

/** An editor with Vim's keys, for one exercise after the other. */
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

  return {
    load(
      exercise: LoadedExercise,
      lesson: Partial<Pick<Lesson, "relative" | "course" | "panel" | "keys">> = {},
      /** A program that takes every key in place of this editor. */
      program?: FirstKeys,
    ) {
      panel = lesson.panel;
      lazyvim.reset();
      first = lesson.course ? lazyvim : null;
      if (lesson.course && exercise.goal.kind === "command") {
        commands.reset(panel ?? "main", exercise.goal.name, exercise.only && exercise.keys);
        first = program ?? commands;
      }
      command = null;
      goal = exercise.goal;
      reportFileCommands((name) => {
        command = name;
        changed();
      });
      // The engine's notices close on a 5 second timer. A leftover one would close this exercise's search prompt.
      getCM(view)?.state.currentNotificationClose?.();
      // Registers, the last search and the dot command must not leak from one exercise to the next.
      Vim.resetVimGlobalState_();
      useKeymaps(lesson);
      view.setState(
        EditorState.create({
          doc: exercise.doc,
          selection: { anchor: (exercise.setup ?? exercise).cursor },
          extensions: extensions(lesson, changed),
        }),
      );
      for (const token of tokens(exercise.setup?.keys ?? "")) pressIn(view, token);
      view.dispatch({ effects: setMarks.of(marksFor(exercise)) });
      const cm = getCM(view)!;
      cm.on("vim-mode-change", changed);
      // Copying, setting a mark and scrolling change neither the text nor the cursor.
      cm.on("vim-command-done", changed);
      fitTo(exercise, view);
      scrollToStart(exercise, view);
    },
    snapshot: () => snapshotOf(view, goal, command),
    /** Presses one key without a keyboard, for examples. */
    type(token: string) {
      const prompt = view.dom.querySelector<HTMLInputElement>(".cm-vim-panel input");
      if (prompt) {
        // The prompt only knows Enter by its old key code.
        if (token === "<CR>")
          return void prompt.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 13 }));
        prompt.value += token;
        prompt.dispatchEvent(new KeyboardEvent("keyup", { key: token }));
      } else if (!first?.press(token)) pressIn(view, token);
    },
    /** Whether plain letters are being typed, into the text or the search prompt. */
    typing: () => getCM(view)!.state.vim!.insertMode || view.dom.querySelector(".cm-vim-panel input") !== null,
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}
export type Editor = ReturnType<typeof createEditor>;
