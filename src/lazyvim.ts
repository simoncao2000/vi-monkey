import { javascript } from "@codemirror/lang-javascript";
import { getIndentation, indentUnit } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { Vim, type CodeMirror } from "@replit/codemirror-vim";
import type { EditorView } from "@codemirror/view";
import { flash, type Flash } from "./flash.ts";
import keymap from "./lazyvim.json" with { type: "json" };
import tmux from "./tmux.json" with { type: "json" };
import { tokens } from "./keys.ts";
import type { Panel } from "./lessons/types.ts";
import { MOVES, OBJECTS, codeMove, textObject, type Side } from "./objects.ts";

const COMMANDS: Record<string, string> = keymap.keys;
const EDITS = ["s", "gco", "gcO", "<A-j>", "<A-k>", ...MOVES.flatMap((key) => [`]${key}`, `[${key}`])];

/** Everything that starts one of these keys without finishing it, such as "g" and " f". */
const startsOf = (all: string[]) =>
  new Set(all.flatMap((keys) => {
    const parts = tokens(keys);
    return parts.slice(1).map((_, i) => parts.slice(0, i + 1).join(""));
  }));
const starts = startsOf([...Object.keys(COMMANDS), ...EDITS]);
type Table = { commands: Record<string, string>; starts: Set<string> };
const tableOf = (commands: Record<string, string>): Table => ({ commands, starts: startsOf(Object.keys(commands)) });
/** ctrl+a is the second prefix, as in Oh my tmux! */
const TMUX = Object.fromEntries(Object.entries<string>(tmux.tmux).flatMap(([keys, name]) => [[keys, name], [keys.replace(/^<C-b>/, "<C-a>"), name]]));
const TABLES: Record<"main" | Panel, Table> = { main: tableOf(COMMANDS), tree: tableOf(keymap.panels.tree), picker: tableOf(keymap.panels.picker), menu: tableOf(keymap.panels.menu), tmux: tableOf(TMUX), copy: tableOf(tmux.copy) };

// The engine gets LazyVim's text objects and code moves under names of their own, so the Vim lessons never meet them.
const named = (key: string) => `<lazy-${key}>`;
type Args = { id: string; inner: boolean; side: Side; forward: boolean; repeat: number };
Vim.defineMotion("lazyObject", ((cm: CodeMirror, _head: unknown, { id, inner, side }: Args, vim: { visualMode: boolean; sel: { anchor: Pos; head: Pos } }) => {
  const at = vim.visualMode ? [vim.sel.anchor, vim.sel.head].map((pos) => cm.indexFromPos(pos)) : [cm.indexFromPos(cm.getCursor())];
  const found = textObject(cm.getValue(), [Math.min(...at), Math.max(...at) + (vim.visualMode ? 1 : 0)], id, inner, side);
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
    for (const key of ["i", "a"]) Vim.mapCommand(key + named(side + id), "motion", "lazyObject", { id, side, inner: key === "i" }, {});
  }
}
for (const id of MOVES) for (const key of "[]") Vim.mapCommand(key + named(id), "motion", "lazyMove", { id, forward: key === "]" }, {});

export type LazyVimEvents = { onCommand: (name: string) => void; onFlash: (state: Flash | null) => void };

/** Handles LazyVim's Normal mode keys before the Vim engine sees them. */
export function createLazyVim(view: EditorView, cmOf: () => CodeMirror, events: LazyVimEvents) {
  let held = "";
  let side: Side = "";
  let table: Table | undefined;
  let jump: { pattern: string; state: Flash } | null = null;

  const cursor = () => view.state.selection.main.head;
  const moveTo = (pos: number) => view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
  const toVim = (token: string) => Vim.handleKey(cmOf() as never, token, "user");

  const setJump = (pattern: string | null) => {
    jump = pattern === null ? null : { pattern, state: flash(view.state.doc.toString(), cursor(), pattern) };
    events.onFlash(jump && jump.state);
  };

  const flashKey = (token: string) => {
    const { pattern, state } = jump!;
    const target = token === "<CR>" ? state.found.find((at) => at > cursor()) ?? state.found[0] : [...state.labels].find(([, label]) => label === token)?.[0];
    if (target !== undefined) {
      setJump(null);
      moveTo(target);
    } else if (token === "<BS>") setJump(pattern.slice(0, -1));
    else setJump(token.length === 1 ? pattern + token : null);
  };

  /** Moves the line, then re-indents it to fit its new place, as LazyVim does. */
  const moveLines = (by: number) => {
    const { doc } = view.state;
    const { number } = doc.lineAt(cursor());
    const target = Math.max(1, Math.min(doc.lines, number + by));
    if (target === number) return;
    const lines = doc.toString().split("\n");
    const text = lines.splice(number - 1, 1)[0]!.trimStart();
    lines.splice(target - 1, 0, text);
    const moved = EditorState.create({ doc: lines.join("\n"), extensions: [javascript(), indentUnit.of("  ")] });
    const indent = text ? (getIndentation(moved, moved.doc.line(target).from) ?? 0) : 0;
    lines[target - 1] = " ".repeat(indent) + text;
    const first = Math.min(number, target);
    const last = Math.max(number, target);
    view.dispatch({
      changes: { from: doc.line(first).from, to: doc.line(last).to, insert: lines.slice(first - 1, last).join("\n") },
      selection: { anchor: moved.doc.line(target).from + indent },
      scrollIntoView: true,
    });
  };

  const edit = (keys: string, count: number) => {
    if (keys === "s") setJump("");
    else if (/^[[\]]/.test(keys)) {
      toVim(keys[0]!);
      toVim(named(keys[1]!));
    }
    else if (keys === "<A-j>" || keys === "<A-k>") moveLines(keys === "<A-j>" ? count : -count);
    else {
      toVim(keys === "gco" ? "o" : "O");
      view.dispatch(view.state.replaceSelection("// "));
    }
  };

  return {
    /** With `only`, every key goes to these commands and none to the Vim engine. */
    reset(only?: "main" | Panel) {
      held = side = "";
      table = only && TABLES[only];
      if (jump) setJump(null);
    },
    /** Whether a longer LazyVim key has begun, so even Tab belongs to it. */
    holding: () => held !== "",
    /** Returns true when the key was LazyVim's, so Vim must not get it too. */
    press(token: string): boolean {
      if (table) {
        const keys = held + token;
        held = table.starts.has(keys) ? keys : "";
        // tmux's prefix also works after half a shell command.
        if (!held && table === TABLES.tmux && !table.commands[keys] && table.starts.has(token) && token.startsWith("<C-")) held = token;
        if (!held && table.commands[keys]) events.onCommand(table.commands[keys]);
        return true;
      }
      if (jump) return flashKey(token), true;
      const vim = cmOf().state.vim;
      if (!vim || vim.insertMode) return false;
      const { keyBuffer, operator, prefixRepeat } = vim.inputState;
      const before = keyBuffer.at(-1);
      if ((operator || vim.visualMode) && (before === "i" || before === "a")) {
        if (!side && (token === "n" || token === "l")) return (side = token), true;
        const known = OBJECTS.includes(token);
        if (!known && !side) return false;
        toVim(known ? named(side + token) : "<Esc>");
        side = "";
        return true;
      }
      if ((before === "]" || before === "[") && MOVES.includes(token)) return toVim(named(token)), true;
      if (vim.visualMode) return false;
      if (token === "<A-j>" || token === "<A-k>") {
        const count = Number([...prefixRepeat, ...keyBuffer].join("")) || 1;
        toVim("<Esc>");
        edit(token, count);
        return true;
      }
      // A count, an operator or a key such as f is waiting for this one.
      if (keyBuffer.length > 0 || operator || prefixRepeat.length > 0) return false;
      const keys = held + token;
      if (starts.has(keys)) return (held = keys), true;
      const wasHeld = held !== "";
      held = "";
      if (COMMANDS[keys]) return events.onCommand(COMMANDS[keys]), true;
      if (EDITS.includes(keys)) return edit(keys, 1), true;
      if (!wasHeld) return false;
      // An unknown leader key does nothing. Anything else was Vim's after all, such as gg.
      if (!keys.startsWith(" ")) for (const key of tokens(keys)) toVim(key);
      return true;
    },
  };
}
