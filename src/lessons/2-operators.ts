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
      "This is the idea that makes Vim click. `d` means delete, and the motion after it says how far. Every motion you already know now works as a delete command.",
    table: [
      ["d w", "delete to the next word"],
      ["d $", "delete to the end of the line"],
      ["d f )", "delete through the next )"],
      ["d t )", "delete up to the next )"],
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
      "`dw` removes the word and the space after it. `de` stops at the end of the word and keeps the space. `db` deletes backwards.",
    table: [
      ["d w", "word and the space after it"],
      ["d e", "to the end of the word"],
      ["d b", "back to the start of the word before"],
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
      "`c` works like `d` but leaves you in insert mode. `cw` keeps the space after the word, so you can type the new word right away.",
    table: [
      ["c w", "change to the end of the word"],
      ["esc", "finish the change"],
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
    intro: "Press an operator twice and it works on the whole line, wherever the cursor is.",
    table: [
      ["d d", "delete the line"],
      ["c c", "clear the line and type a new one"],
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
      "A number in front repeats a command. You can put it before the operator or before the motion. `j` and `k` also work as motions, and they take whole lines with them.",
    table: [
      ["2 d d", "delete 2 lines"],
      ["d 3 w", "delete 3 words"],
      ["d j", "delete this line and the next"],
      ["d k", "delete this line and the one above"],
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
      "Vim calls copying yanking, so the key is `y`. Deleted text is saved too, which means `dd` then `p` moves a line.",
    table: [
      ["y y", "copy the line"],
      ["p", "paste below"],
      ["P", "paste above"],
      ["d d p", "swap with the line below"],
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
      "The dot repeats your last change, including any text you typed. Make a change once, move, then press the dot. `u` undoes a mistake, and you can use it in every drill.",
    table: [
      [".", "repeat the last change"],
      ["u", "undo"],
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
