import { MARKED, chapter, help, int, names, on, pick, swapName } from "../kit.ts";
import type { Family } from "../types.ts";

export const midWord = (commands: string[]): Family =>
  on((rng, doc) => {
    const word = pick(rng, names(doc, 4));
    const cursor = int(rng, word.start + 1, word.end - 1);
    const command = pick(rng, commands);
    if (command[0] === "d") return { prompt: MARKED, cursor, keys: `${command}w` };
    const next = swapName(rng, word.text);
    return { prompt: `Change "${word.text}" to "${next}"`, cursor, keys: `${command}w${next}<Esc>` };
  });

export const wordsAsObjects = chapter("Words as objects", [
  {
    id: "delete-word-object",
    title: "Delete this word",
    keys: "diw daw",
    source: help("usr_04"),
    intro:
      "`dw` starts at the cursor. If the cursor is in the middle of a word, it only deletes the rest of the word. `diw` deletes the whole word, wherever the cursor is in it.\n\n`daw` also deletes the space next to the word. Use it when you want to remove a word from a sentence and not leave two spaces.",
    table: [
      ["d i w", "delete the whole word"],
      ["d a w", "delete the word and the space next to it"],
    ],
    families: [midWord(["di", "da"])],
  },
  {
    id: "change-word-object",
    title: "Change this word",
    keys: "ciw",
    source: help("usr_04"),
    intro:
      "To replace a whole word, use `ciw`. It deletes the word and puts you in insert mode, so you can type the new one.\n\nThe cursor can be anywhere in the word. You don't have to move to its first letter, as you do with `cw`.",
    table: [["c i w", "replace the whole word"]],
    families: [midWord(["ci"])],
  },
  {
    id: "words-review",
    title: "Words review",
    keys: "mixed",
    source: help("usr_04"),
    intro:
      "This lesson mixes the word commands. The cursor is somewhere in the word, so you don't have to move first.\n\nUse `diw` to delete the word, `daw` to delete the word and a space, and `ciw` to replace the word.",
    table: [
      ["d i w", "delete the whole word"],
      ["d a w", "delete the word and the space next to it"],
      ["c i w", "replace the whole word"],
    ],
    families: [midWord(["di", "da"]), midWord(["ci"])],
  },
]);
