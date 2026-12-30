import { MARKED, int, lines, names, on, pairs, paragraphs, pick, quoted, swapName } from "./kit.ts";
import type { Family, Lesson } from "./types.ts";

const USR4 = "https://vimhelp.org/usr_04.txt.html";
const MOTION = "https://vimhelp.org/motion.txt.html";
const CLOSE: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
const brackets = "Brackets";
const quotes = "Quotes";
const wordsSection = "Words as objects";
const blocks = "Paragraphs";

const inBrackets = (opens: string[], commands: string[]): Family =>
  on((rng, doc) => {
    const open = pick(rng, opens);
    const pair = pick(rng, pairs(doc, open, CLOSE[open]!));
    if (!pair) return null;
    const command = pick(rng, commands);
    const cursor = int(rng, pair.start + 1, pair.end - 2);
    if (command[0] === "d") return { prompt: MARKED, cursor, keys: command + open };
    const next = swapName(rng, "");
    return {
      prompt:
        command[1] === "i"
          ? `Change what is inside ${open}${CLOSE[open]} to "${next}"`
          : `Change ${open}${CLOSE[open]} and its contents to "${next}"`,
      cursor,
      keys: `${command}${open}${next}<Esc>`,
    };
  });

const inQuotes = (commands: string[]): Family =>
  on((rng, doc) => {
    const text = pick(rng, quoted(doc));
    if (!text) return null;
    const command = pick(rng, commands);
    // The engine keeps a leading space that Vim would remove, so skip that layout.
    if (command[1] === "a" && doc[text.start - 1] === " " && doc[text.end] !== " ") return null;
    const cursor = int(rng, text.start + 1, text.end - 2);
    if (command[0] === "d") return { prompt: MARKED, cursor, keys: `${command}"` };
    const next = pick(rng, ["ready", "none", "demo", "other"]);
    return {
      prompt:
        command[1] === "i" ? `Change the text in quotes to "${next}"` : `Change the quotes and the text to ${next}`,
      cursor,
      keys: `${command}"${next}<Esc>`,
    };
  });

const midWord = (commands: string[]): Family =>
  on((rng, doc) => {
    const word = pick(rng, names(doc, 4));
    const cursor = int(rng, word.start + 1, word.end - 1);
    const command = pick(rng, commands);
    if (command[0] === "d") return { prompt: MARKED, cursor, keys: `${command}w` };
    const next = swapName(rng, word.text);
    return { prompt: `Change "${word.text}" to "${next}"`, cursor, keys: `${command}w${next}<Esc>` };
  });

const inBlock = (commands: string[]): Family =>
  on((rng, doc) => {
    // The engine leaves an extra line break when the last block goes, so use the others.
    const block = pick(rng, paragraphs(doc).slice(0, -1));
    const line = pick(
      rng,
      lines(doc).filter((l) => l.start >= block.start && l.end <= block.end),
    );
    const cursor = line.start + int(rng, line.indent, line.text.length - 1);
    const command = pick(rng, commands);
    if (command[0] === "d") return { prompt: "Delete the marked lines", cursor, keys: `${command}p` };
    const next = pick(rng, ["// todo", "start();", "return;", "init(app);"]);
    return { prompt: `Replace this block with "${next}"`, cursor, keys: `${command}p${next}<Esc>` };
  });

const ALL = ["(", "[", "{"];

export const objects: Lesson[] = [
  {
    id: "parens",
    section: brackets,
    title: "Inside and around ( )",
    keys: "di( da(",
    source: USR4,
    intro:
      'You often need to delete everything between two brackets. `di(` does that. Read it as "delete inside (". To delete the brackets too, use `da(`. Read it as "delete around (".\n\nThe cursor can be anywhere between the brackets, so you don\'t have to move first. `i(` and `a(` are called text objects. You use them after an operator, just like a motion.',
    table: [
      ["d i (", "delete the text inside the brackets"],
      ["d a (", "delete the text and the brackets"],
    ],
    families: [inBrackets(["("], ["di", "da"])],
  },
  {
    id: "square-curly",
    section: brackets,
    title: "Square and curly",
    keys: "di[ di{",
    source: MOTION,
    intro:
      "The same commands work with other brackets. `di[` deletes the text inside square brackets, and `di{` deletes the text inside curly brackets. Type the bracket you see in the code.\n\nUse `i` to keep the brackets, and `a` to delete them too.",
    table: [
      ["d i [", "delete the text inside [ ]"],
      ["d a [", "delete the text and the [ ]"],
      ["d i {", "delete the text inside { }"],
      ["d a {", "delete the text and the { }"],
    ],
    families: [inBrackets(["[", "{"], ["di", "da"])],
  },
  {
    id: "change-brackets",
    section: brackets,
    title: "Change inside brackets",
    keys: "ci( ci[ ci{",
    source: USR4,
    intro:
      "To replace the text inside brackets, use `c` instead of `d`. `ci(` deletes everything between the brackets and puts you in insert mode.\n\nFor example, to change `save(order)` to `save(user)`, put the cursor on `order`, press `ci(` and type `user`.",
    table: [
      ["c i (", "replace the text inside ( )"],
      ["c i [", "replace the text inside [ ]"],
      ["c i {", "replace the text inside { }"],
    ],
    families: [inBrackets(ALL, ["ci"])],
  },
  {
    id: "brackets-review",
    section: brackets,
    title: "Brackets review",
    keys: "mixed",
    source: USR4,
    intro:
      "This lesson mixes all the bracket commands. Each command has three parts: the operator, then `i` or `a`, then the bracket.\n\nFor example, to replace the text inside curly brackets, press `c`, `i` and `{`.",
    table: [
      ["d c", "delete, or replace"],
      ["i a", "inside the brackets, or with the brackets"],
      ["( [ {", "choose the bracket"],
    ],
    families: [inBrackets(ALL, ["di", "da"]), inBrackets(ALL, ["ci", "ca"])],
  },
  {
    id: "delete-quotes",
    section: quotes,
    title: "Delete inside quotes",
    keys: 'di"',
    source: MOTION,
    intro:
      'Text objects work with quotes too. `di"` deletes the text between two quotes and keeps the quotes.\n\nThe cursor can be anywhere in the text. Single quotes and backticks work the same way: type the quote you see in the code.',
    table: [['d i "', "delete the text inside the quotes"]],
    families: [inQuotes(["di"])],
  },
  {
    id: "around-quotes",
    section: quotes,
    title: "Delete around quotes",
    keys: 'da"',
    source: MOTION,
    intro:
      'To delete the quotes too, use `da"`. It deletes the text and the quotes around it.\n\nIt also deletes the space next to the quotes, so you are not left with two spaces in a row.',
    table: [['d a "', "delete the text and the quotes"]],
    families: [inQuotes(["da"])],
  },
  {
    id: "change-quotes",
    section: quotes,
    title: "Change quotes",
    keys: 'ci" ca"',
    source: USR4,
    intro:
      'To replace the text inside quotes, use `ci"`. It keeps the quotes and puts you in insert mode, so you can type the new text.\n\nUse `ca"` to replace the quotes too. You need this when you want to put a variable in place of a string.',
    table: [
      ['c i "', "replace the text inside the quotes"],
      ['c a "', "replace the text and the quotes"],
    ],
    families: [inQuotes(["ci"]), inQuotes(["ca"])],
  },
  {
    id: "quotes-review",
    section: quotes,
    title: "Quotes review",
    keys: "mixed",
    source: USR4,
    intro:
      "This lesson mixes all the quote commands. Read the prompt and check if the quotes should stay.\n\nIf the quotes stay, use `i`. If the quotes go too, use `a`.",
    table: [
      ["d c", "delete, or replace"],
      ["i a", "inside the quotes, or with the quotes"],
    ],
    families: [inQuotes(["di", "da"]), inQuotes(["ci", "ca"])],
  },
  {
    id: "delete-word-object",
    section: wordsSection,
    title: "Delete this word",
    keys: "diw daw",
    source: USR4,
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
    section: wordsSection,
    title: "Change this word",
    keys: "ciw",
    source: USR4,
    intro:
      "To replace a whole word, use `ciw`. It deletes the word and puts you in insert mode, so you can type the new one.\n\nThe cursor can be anywhere in the word. You don't have to move to its first letter, as you do with `cw`.",
    table: [["c i w", "replace the whole word"]],
    families: [midWord(["ci"])],
  },
  {
    id: "words-review",
    section: wordsSection,
    title: "Words review",
    keys: "mixed",
    source: USR4,
    intro:
      "This lesson mixes the word commands. The cursor is somewhere in the word, so you don't have to move first.\n\nUse `diw` to delete the word, `daw` to delete the word and a space, and `ciw` to replace the word.",
    table: [
      ["d i w", "delete the whole word"],
      ["d a w", "delete the word and the space next to it"],
      ["c i w", "replace the whole word"],
    ],
    families: [midWord(["di", "da"]), midWord(["ci"])],
  },
  {
    id: "delete-paragraph",
    section: blocks,
    title: "Delete a block",
    keys: "dip dap",
    source: MOTION,
    intro:
      "In Vim, a paragraph is a group of lines with no empty line between them. In code, that is often one block. `dip` deletes all the lines of the paragraph.\n\n`dap` also deletes the empty line after it. The cursor can be on any line of the paragraph.",
    table: [
      ["d i p", "delete the paragraph"],
      ["d a p", "delete the paragraph and the empty line after it"],
    ],
    families: [inBlock(["di", "da"])],
  },
  {
    id: "change-paragraph",
    section: blocks,
    title: "Change a block",
    keys: "cip",
    source: MOTION,
    intro:
      "To replace a whole paragraph, use `cip`. It deletes all the lines and puts you in insert mode, so you can type the new text.\n\nThe cursor can be on any line of the paragraph.",
    table: [["c i p", "replace the paragraph"]],
    families: [inBlock(["ci"])],
  },
  {
    id: "paragraphs-review",
    section: blocks,
    title: "Paragraphs review",
    keys: "mixed",
    source: MOTION,
    intro:
      "This lesson mixes the paragraph commands. Look at which lines are marked.\n\nIf the empty line is marked too, use `a`. If it is not marked, use `i`.",
    table: [
      ["d i p", "delete the paragraph"],
      ["d a p", "delete the paragraph and the empty line after it"],
      ["c i p", "replace the paragraph"],
    ],
    families: [inBlock(["di", "da"]), inBlock(["ci"])],
  },
  {
    id: "objects-review",
    section: "All text objects",
    title: "Everything mixed",
    keys: "mixed",
    source: MOTION,
    intro:
      'This lesson mixes all the text objects: brackets, quotes, words and paragraphs.\n\nEach command has three parts. First choose to delete or replace, then choose inside or around, and then choose the object. For example, `ci"` replaces the text inside quotes.',
    table: [
      ["d c", "delete, or replace"],
      ["i a", "inside, or around"],
      ['( [ { " w p', "choose the object"],
    ],
    families: [
      inBrackets(ALL, ["di", "da", "ci"]),
      inQuotes(["di", "da", "ci", "ca"]),
      midWord(["di", "da", "ci"]),
      inBlock(["di", "da", "ci"]),
    ],
  },
];
