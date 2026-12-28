import { MARKED, fullLines, int, lines, names, on, pick, swapName, words, cut } from "./kit.ts";
import type { Lesson } from "./types.ts";

const USR4 = "https://vimhelp.org/usr_04.txt.html";
const CHANGE = "https://vimhelp.org/change.txt.html";
const UNDO = "https://vimhelp.org/undo.txt.html";
const section = "Operators";

const deleteWord = (keys: string[]) =>
  on((rng, doc) => {
    const all = words(doc);
    const i = int(rng, 2, all.length - 4);
    return { prompt: MARKED, cursor: all[i]!.start, keys: pick(rng, keys) };
  });

export const operators: Lesson[] = [
  {
    id: "operator-motion",
    section,
    title: "Operator plus motion",
    keys: "d + motion",
    source: USR4,
    intro:
      "The keys that move the cursor are called motions. You can also use them to delete text. Press `d` first, then a motion that says how far to delete. For example, `dw` deletes to the next word, and `d$` deletes to the end of the line.\n\nA key like `d` is called an operator. It works with every motion you have learned, so you don't need a new command for each case.",
    table: [
      ["d w", "delete to the next word"],
      ["d $", "delete to the end of the line"],
      ["d f )", "delete up to the next ), and the ) too"],
      ["d t )", "delete up to the next ), but keep the )"],
    ],
    families: [
      deleteWord(["dw", "de"]),
      ...["d$", "df", "dt"].map((key) =>
        on((rng, doc) => {
          const line = pick(
            rng,
            fullLines(doc).filter((l) => l.text.length > 16),
          );
          const from = int(rng, line.indent + 1, line.text.length - 6);
          if (key === "d$") return { prompt: MARKED, cursor: line.start + from, keys: key };
          const char = pick(rng, [")", ")", "(", ",", ".", '"', ";"]);
          if (line.text.indexOf(char, from + 1) - from < 4) return null;
          return { prompt: MARKED, cursor: line.start + from, keys: key + char };
        }),
      ),
    ],
  },
  {
    id: "delete-words",
    section,
    title: "Delete words",
    keys: "dw de db",
    source: USR4,
    intro:
      "To delete a word, use `d` with a word motion. `dw` deletes the word and the space after it. `de` deletes to the end of the word and keeps the space. `db` deletes back to the start of the word.\n\nThe delete starts at the cursor. If the cursor is in the middle of a word, `dw` and `de` only delete the rest of that word.",
    table: [
      ["d w", "delete the word and the space after it"],
      ["d e", "delete to the end of the word"],
      ["d b", "delete back to the start of the word"],
    ],
    families: [deleteWord(["dw"]), deleteWord(["de"]), deleteWord(["db"])],
  },
  {
    id: "change-words",
    section,
    title: "Change words",
    keys: "cw",
    source: USR4,
    intro:
      "To replace a word, use `cw`. It deletes to the end of the word and puts you in insert mode. Type the new word, then press `esc`.\n\nThe `c` means change. It is an operator like `d`, so it works with other motions too. For example, `c$` replaces everything to the end of the line.",
    table: [
      ["c w", "replace to the end of the word"],
      ["esc", "go back to normal mode when you are done"],
    ],
    families: [
      on((rng, doc) => {
        const word = pick(rng, names(doc));
        const next = swapName(rng, word.text);
        return { prompt: `Change "${word.text}" to "${next}"`, cursor: word.start, keys: `cw${next}<Esc>` };
      }),
    ],
  },
  {
    id: "whole-lines",
    section,
    title: "Whole lines",
    keys: "dd cc",
    source: CHANGE,
    intro:
      "To use an operator on the whole line, press it twice. `dd` deletes the line. `cc` deletes the text on the line and puts you in insert mode, so you can type a new one.\n\nThe cursor can be anywhere on the line.",
    table: [
      ["d d", "delete the line"],
      ["c c", "replace the text on the line"],
    ],
    families: [
      on((rng, doc) => {
        const line = pick(rng, fullLines(doc));
        return {
          prompt: "Delete this line",
          cursor: line.start + int(rng, line.indent, line.text.length - 1),
          keys: "dd",
        };
      }),
      on((rng, doc) => {
        const line = pick(rng, fullLines(doc));
        const text = pick(rng, ["return null;", "skip();", "// removed", "done();"]);
        return {
          prompt: `Replace this line with "${text}"`,
          cursor: line.start + int(rng, line.indent, line.text.length - 1),
          keys: `cc${text}<Esc>`,
        };
      }),
    ],
  },
  {
    id: "counts",
    section,
    title: "Counts",
    keys: "2dd d2w dj",
    source: USR4,
    intro:
      "Put a number in a command to repeat it. For example, `2dd` deletes two lines, and `d3w` deletes three words.\n\nYou can also use `j` and `k` after an operator. They work on whole lines: `dj` deletes the current line and the line below it.",
    table: [
      ["2 d d", "delete two lines"],
      ["d 3 w", "delete three words"],
      ["d j", "delete this line and the line below"],
      ["d k", "delete this line and the line above"],
    ],
    families: [
      on((rng, doc) => {
        const all = lines(doc);
        const key = pick(rng, ["2dd", "3dd", "dj", "dk"]);
        const line = all[int(rng, key === "dk" ? 1 : 0, all.length - (key === "3dd" ? 3 : 2))]!;
        if (!line.text) return null;
        return { prompt: "Delete the marked lines", cursor: line.start + line.indent, keys: key };
      }),
      on((rng, doc) => {
        const all = words(doc);
        const i = int(rng, 0, all.length - 5);
        const n = int(rng, 2, 4);
        if (doc.slice(all[i]!.start, all[i + n]!.start).includes("\n")) return null;
        return { prompt: MARKED, cursor: all[i]!.start, keys: `d${n}w` };
      }),
    ],
  },
  {
    id: "copy-paste",
    section,
    title: "Copy and paste lines",
    keys: "yy p P",
    source: CHANGE,
    intro:
      "In Vim, copying is called yanking, so the key is `y`. `yy` copies the whole line. `p` pastes it below the current line, and `P` pastes it above.\n\nWhen you delete a line, Vim copies it too. So to move a line, delete it with `dd`, go to the new place and press `p`.",
    table: [
      ["y y", "copy the line"],
      ["p", "paste below this line"],
      ["P", "paste above this line"],
      ["d d p", "swap this line with the one below"],
    ],
    families: [
      on((rng, doc) => {
        const all = lines(doc);
        const i = int(rng, 1, all.length - 3);
        const [keys, prompt] = pick(rng, [
          ["yyp", "Duplicate this line"],
          ["ddp", "Swap this line with the one below"],
          ["yyjp", "Copy this line to below the next one"],
          ["yykP", "Copy this line to above the previous one"],
          ["ddkP", "Move this line up by one"],
        ] as const);
        const line = all[i]!;
        const near = all[keys.includes("k") ? i - 1 : i + 1]!;
        if (!line.text || near.text === line.text) return null;
        return { prompt, cursor: line.start + line.indent, keys };
      }),
    ],
  },
  {
    id: "repeat",
    section,
    title: "Repeat and undo",
    keys: ". u",
    source: UNDO,
    intro:
      "The dot repeats your last change. Use it when you need to make the same change in several places.\n\nFor example, replace a word with `cw`, type the new word and press `esc`. Then move to another word and press `.` to replace it with the same text. If you make a mistake, press `u` to undo it.",
    table: [
      [".", "repeat your last change"],
      ["u", "undo your last change"],
    ],
    families: [
      on((rng, doc) => {
        const all = lines(doc);
        const pairsOf = all.filter((l) => l.text.endsWith(";") && all[l.i + 1]?.text.endsWith(";"));
        const line = pick(rng, pairsOf);
        if (!line) return null;
        const next = all[line.i + 1]!;
        const cursor = line.start + line.indent + int(rng, 0, 3);
        return {
          prompt: 'Add the missing ";" to this line and the next',
          doc: cut(cut(doc, next.end - 1, next.end), line.end - 1, line.end),
          cursor,
          keys: "A;<Esc>j.",
        };
      }),
      on((rng, doc) => {
        const all = lines(doc);
        const line = all[int(rng, 0, all.length - 5)]!;
        const next = all[line.i + 2]!;
        if (!line.text || !next.text || !all[line.i + 1]!.text) return null;
        return {
          prompt: `Comment out this line and the next with "// "`,
          cursor: line.start + line.indent,
          keys: "I// <Esc>j.",
        };
      }),
      on((rng, doc) => {
        const all = words(doc);
        const i = int(rng, 0, all.length - 5);
        if (doc.slice(all[i]!.start, all[i + 3]!.start).includes("\n")) return null;
        return { prompt: MARKED, cursor: all[i]!.start, keys: rng() < 0.5 ? "dw." : "dw.." };
      }),
    ],
  },
];
