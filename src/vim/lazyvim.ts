import type { EditorView } from "@codemirror/view";
import { Vim, type CodeMirror } from "@replit/codemirror-vim";
import { flash, type Flash } from "./flash.ts";
import { tokens } from "../keys.ts";
import { LAZYVIM, startsOf } from "./commands.ts";
import { named } from "./lazy-motions.ts";
import { moveLine } from "./move-lines.ts";
import { MOVES, OBJECTS, type Side } from "./objects.ts";

const EDITS = ["s", "gco", "gcO", "<A-j>", "<A-k>", ...MOVES.flatMap((key) => [`]${key}`, `[${key}`])];
const starts = startsOf([...Object.keys(LAZYVIM), ...EDITS]);

type VimState = NonNullable<CodeMirror["state"]["vim"]>;
export type LazyVimEvents = {
  onCommand: (name: string) => void;
  onFlash: (state: Flash | null) => void;
};

/** Handles LazyVim's Normal mode keys before the Vim engine sees them. */
export function createLazyVim(view: EditorView, cmOf: () => CodeMirror, events: LazyVimEvents) {
  let held = "";
  let side: Side = "";
  let jump: { pattern: string; state: Flash } | null = null;

  const cursor = () => view.state.selection.main.head;
  const moveTo = (pos: number) => view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
  const toVim = (token: string) => Vim.handleKey(cmOf(), token, "user");

  const setJump = (pattern: string | null) => {
    jump = pattern === null ? null : { pattern, state: flash(view.state.doc.toString(), cursor(), pattern) };
    events.onFlash(jump && jump.state);
  };

  const flashKey = (token: string) => {
    const { pattern, state } = jump!;
    const target =
      token === "<CR>"
        ? (state.found.find((at) => at > cursor()) ?? state.found[0])
        : [...state.labels].find(([, label]) => label === token)?.[0];
    if (target !== undefined) {
      setJump(null);
      moveTo(target);
    } else if (token === "<BS>") setJump(pattern.slice(0, -1));
    else setJump(token.length === 1 ? pattern + token : null);
  };

  const moveLines = (by: number) => {
    const moved = moveLine(view.state.doc, cursor(), by);
    if (moved) view.dispatch(moved);
  };
  const edit = (keys: string, count: number) => {
    if (keys === "s") setJump("");
    else if (/^[[\]]/.test(keys)) {
      toVim(keys[0]!);
      toVim(named(keys[1]!));
    } else if (keys === "<A-j>" || keys === "<A-k>") moveLines(keys === "<A-j>" ? count : -count);
    else {
      toVim(keys === "gco" ? "o" : "O");
      view.dispatch(view.state.replaceSelection("// "));
    }
  };

  /** The rest of a text object, after `i` or `a`. */
  function objectKey(token: string) {
    if (!side && (token === "n" || token === "l")) {
      side = token;
      return true;
    }
    const known = OBJECTS.includes(token);
    if (!known && !side) return false;
    toVim(known ? named(side + token) : "<Esc>");
    side = "";
    return true;
  }

  /** A key that moves lines, with its count. */
  function moveKey(token: string, count: number) {
    toVim("<Esc>");
    edit(token, count);
    return true;
  }

  /** A key of LazyVim's own commands and edits, or the start of one. */
  function commandKey(token: string) {
    const keys = held + token;
    if (starts.has(keys)) {
      held = keys;
      return true;
    }
    const wasHeld = held !== "";
    held = "";
    if (LAZYVIM[keys]) events.onCommand(LAZYVIM[keys]);
    else if (EDITS.includes(keys)) edit(keys, 1);
    else if (!wasHeld) return false;
    // An unknown leader key does nothing. Anything else was Vim's after all, such as gg.
    else if (!keys.startsWith(" ")) for (const key of tokens(keys)) toVim(key);
    return true;
  }

  /** A key outside Insert mode. */
  function normalKey(token: string, { inputState, visualMode }: VimState) {
    const { keyBuffer, operator, prefixRepeat } = inputState;
    const before = keyBuffer.at(-1) ?? "";
    if ((operator || visualMode) && /^[ia]$/.test(before)) return objectKey(token);
    if (/^[[\]]$/.test(before) && MOVES.includes(token)) {
      toVim(named(token));
      return true;
    }
    if (visualMode) return false;
    if (/^<A-[jk]>$/.test(token)) return moveKey(token, Number([...prefixRepeat, ...keyBuffer].join("")) || 1);
    // A count, an operator or a key such as f is waiting for this one.
    if (keyBuffer.length > 0 || operator || prefixRepeat.length > 0) return false;
    return commandKey(token);
  }

  return {
    reset() {
      held = side = "";
      if (jump) setJump(null);
    },
    /** Whether a longer LazyVim key has begun, so even Tab belongs to it. */
    holding: () => held !== "",
    /** Returns true when the key was LazyVim's, so Vim must not get it too. */
    press(token: string): boolean {
      if (jump) {
        flashKey(token);
        return true;
      }
      const { vim } = cmOf().state;
      return vim && !vim.insertMode ? normalKey(token, vim) : false;
    },
  };
}
