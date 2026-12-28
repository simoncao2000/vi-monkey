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
      "A text object names a thing instead of a distance. The cursor can be anywhere inside the brackets, so you don't need to move to the edge first.",
    table: [
      ["d i (", "delete inside the brackets"],
      ["d a (", "delete the brackets too"],
    ],
    families: [inBrackets(["("], ["di", "da"])],
  },
  {
    id: "square-curly",
    section: brackets,
    title: "Square and curly",
    keys: "di[ di{",
    source: MOTION,
    intro: "The same pattern works for every kind of bracket. `i` means inside, and `a` means around.",
    table: [
      ["d i [", "delete inside [ ]"],
      ["d a [", "delete [ ] too"],
      ["d i {", "delete inside { }"],
      ["d a {", "delete { } too"],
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
      "Swap `d` for `c` to replace the contents. This is one of the most used commands in daily work, because function arguments change all the time.",
    table: [
      ["c i (", "change inside ( )"],
      ["c i [", "change inside [ ]"],
      ["c i {", "change inside { }"],
    ],
    families: [inBrackets(ALL, ["ci"])],
  },
  {
    id: "brackets-review",
    section: brackets,
    title: "Brackets review",
    keys: "mixed",
    source: USR4,
    intro: "Delete and change, inside and around, with every bracket.",
    table: [
      ["d c", "delete or change"],
      ["i a", "inside or around"],
      ["( [ {", "which bracket"],
    ],
    families: [inBrackets(ALL, ["di", "da"]), inBrackets(ALL, ["ci", "ca"])],
  },
  {
    id: "delete-quotes",
    section: quotes,
    title: "Delete inside quotes",
    keys: 'di"',
    source: MOTION,
    intro: "Quotes work like brackets. Use the quote mark itself as the object.",
    table: [['d i "', "delete the text between the quotes"]],
    families: [inQuotes(["di"])],
  },
  {
    id: "around-quotes",
    section: quotes,
    title: "Delete around quotes",
    keys: 'da"',
    source: MOTION,
    intro:
      "Use `a` when the quote marks should go as well. Vim also takes a space next to them, so no gap is left behind.",
    table: [['d a "', "delete the text and its quotes"]],
    families: [inQuotes(["da"])],
  },
  {
    id: "change-quotes",
    section: quotes,
    title: "Change quotes",
    keys: 'ci" ca"',
    source: USR4,
    intro:
      "Rewrite a string from anywhere inside it. Use `ci` to keep the quotes and `ca` to replace them, for example when a string becomes a variable.",
    table: [
      ['c i "', "change the text, keep the quotes"],
      ['c a "', "change the text and the quotes"],
    ],
    families: [inQuotes(["ci"]), inQuotes(["ca"])],
  },
  {
    id: "quotes-review",
    section: quotes,
    title: "Quotes review",
    keys: "mixed",
    source: USR4,
    intro: "Read whether the quotes stay or go, then choose `i` or `a`.",
    table: [
      ["d c", "delete or change"],
      ["i a", "keep the quotes or take them"],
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
      "`dw` only deletes from the cursor onwards. With the cursor in the middle of a word, `diw` deletes all of it. `daw` also takes the space.",
    table: [
      ["d i w", "delete the word under the cursor"],
      ["d a w", "delete the word and a space"],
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
      "Rename something without first moving to its start. If you remember one command from this section, make it this one.",
    table: [["c i w", "change the word under the cursor"]],
    families: [midWord(["ci"])],
  },
  {
    id: "words-review",
    section: wordsSection,
    title: "Words review",
    keys: "mixed",
    source: USR4,
    intro: "Delete or change the word under the cursor.",
    table: [
      ["d i w", "delete the word"],
      ["d a w", "delete the word and a space"],
      ["c i w", "change the word"],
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
      "Vim calls a group of lines with no empty line in it a paragraph. `dip` deletes the lines, and `dap` also takes the empty line after them.",
    table: [
      ["d i p", "delete the block"],
      ["d a p", "delete the block and the empty line"],
    ],
    families: [inBlock(["di", "da"])],
  },
  {
    id: "change-paragraph",
    section: blocks,
    title: "Change a block",
    keys: "cip",
    source: MOTION,
    intro: "Clear a whole block and start typing in its place.",
    table: [["c i p", "change the block"]],
    families: [inBlock(["ci"])],
  },
  {
    id: "paragraphs-review",
    section: blocks,
    title: "Paragraphs review",
    keys: "mixed",
    source: MOTION,
    intro: "Check whether the empty line is marked before you choose `i` or `a`.",
    table: [
      ["d i p", "delete the block"],
      ["d a p", "delete the block and the empty line"],
      ["c i p", "change the block"],
    ],
    families: [inBlock(["di", "da"]), inBlock(["ci"])],
  },
  {
    id: "objects-review",
    section: "All text objects",
    title: "Everything mixed",
    keys: "mixed",
    source: MOTION,
    intro: "Every text object so far. Ask three questions: delete or change, inside or around, and which object.",
    table: [
      ["d c", "delete or change"],
      ["i a", "inside or around"],
      ['( [ { " w p', "which object"],
    ],
    families: [
      inBrackets(ALL, ["di", "da", "ci"]),
      inQuotes(["di", "da", "ci", "ca"]),
      midWord(["di", "da", "ci"]),
      inBlock(["di", "da", "ci"]),
    ],
  },
];
