import {
  MARKED,
  chapter,
  cut,
  fullLines,
  help,
  int,
  names,
  on,
  pick,
  times,
  words,
} from "../kit.ts";

export const intoInsertMode = chapter("Into insert mode", [
  {
    id: "line-ends",
    title: "Start and end of the line",
    keys: "I A",
    source: help("insert"),
    intro:
      "You often need to add something at the start or the end of a line, such as a missing semicolon. `I` moves to the start of the line and lets you type there. `A` does the same at the end of the line.\n\nBoth keys work from anywhere on the line, so you don't have to move first.",
    table: [
      ["I", "type at the start of the line, after the indentation"],
      ["A", "type at the end of the line"],
    ],
    families: [
      on((rng, doc) => {
        const line = pick(
          rng,
          fullLines(doc).filter((l) => /[;,]$/.test(l.text)),
        );
        const end = line.text.at(-1)!;
        return {
          prompt: `Add "${end}" to the end of this line`,
          doc: cut(doc, line.end - 1, line.end),
          cursor: line.start + int(rng, line.indent, line.text.length - 4),
          keys: `A${end}<Esc>`,
        };
      }),
      on((rng, doc) => {
        const line = pick(
          rng,
          fullLines(doc).filter((l) => l.text.length - l.indent > 8),
        );
        return {
          prompt: `Comment out this line with "// "`,
          cursor: line.start + int(rng, line.indent + 3, line.text.length - 2),
          keys: "I// <Esc>",
        };
      }),
    ],
  },
  {
    id: "open-lines",
    title: "Open a new line",
    keys: "o O",
    source: help("insert"),
    intro:
      "To add a new line of code, press `o`. It opens an empty line below the current one and puts you in insert mode, so you can type right away. `O` opens a line above.\n\nThe cursor can be anywhere on the line. The line itself does not change.",
    table: [
      ["o", "open a new line below, and type"],
      ["O", "open a new line above, and type"],
    ],
    families: [
      on((rng, doc) => {
        const line = pick(rng, fullLines(doc));
        const text = pick(rng, ["log(id);", "save();", "// todo", "check(it);", "let n = 0;"]);
        const [key, where] = pick(rng, [
          ["o", "below"],
          ["O", "above"],
        ] as const);
        return {
          prompt: `Add the line "${text}" ${where} this one`,
          cursor: line.start + int(rng, line.indent, line.text.length - 1),
          keys: `${key}${text}<Esc>`,
        };
      }),
    ],
  },
  {
    id: "small-fixes",
    title: "Fix one letter",
    keys: "x r",
    source: help("change"),
    intro:
      "To fix one letter, you don't need insert mode. `x` deletes the letter under the cursor. `r` replaces it with the next key you press.\n\nFor example, to change cat to cut, put the cursor on the a, press `r` and then `u`. You stay in normal mode.",
    table: [
      ["x", "delete the letter under the cursor"],
      ["r", "replace the letter with the next key you press"],
    ],
    families: [
      on((rng, doc) => {
        const word = pick(rng, names(doc, 4));
        const at = word.start + int(rng, 1, word.text.length - 2);
        const extra = times(pick(rng, ["q", "z", "x"]), int(rng, 1, 2));
        return {
          prompt: MARKED,
          doc: cut(doc, at, at, extra),
          cursor: at,
          keys: times("x", extra.length),
        };
      }),
      on((rng, doc) => {
        const word = pick(rng, names(doc, 4));
        const at = word.start + int(rng, 1, word.text.length - 2);
        const wrong = pick(rng, ["q", "z", "x"]);
        if (doc[at] === wrong) return null;
        return {
          prompt: `Replace this letter with "${doc[at]}" to spell "${word.text}"`,
          doc: cut(doc, at, at + 1, wrong),
          cursor: at,
          keys: `r${doc[at]}`,
        };
      }),
    ],
  },
  {
    id: "substitute",
    title: "Replace and keep typing",
    keys: "s S C",
    source: help("change"),
    intro:
      "These keys delete some text and put you in insert mode, so you can type the new text right away. `s` deletes one letter. `S` deletes all the text on the line. `C` deletes from the cursor to the end of the line.\n\nNote: They are different from `r` and `x` we learnt in the previous lesson, which keep us in normal mode after edit.\n\nWhen you are done typing, press `esc`.",
    table: [
      ["s", "replace one letter with new text"],
      ["S", "replace the whole line"],
      ["C", "replace from the cursor to the end of the line"],
    ],
    families: [
      on((rng, doc) => {
        const at = pick(
          rng,
          words(doc).filter((w) => /^[+\-*/<>=]$/.test(w.text)),
        );
        if (!at) return null;
        const next = pick(rng, ["===", "<=", ">=", "&&", "||"]);
        return {
          prompt: `Replace "${at.text}" with "${next}"`,
          cursor: at.start,
          keys: `s${next}<Esc>`,
        };
      }),
      on((rng, doc) => {
        const line = pick(rng, fullLines(doc));
        const text = pick(rng, ["return null;", "skip();", "// removed", "done();"]);
        return {
          prompt: `Replace the whole line with "${text}"`,
          cursor: line.start + int(rng, line.indent, line.text.length - 1),
          keys: `S${text}<Esc>`,
        };
      }),
      on((rng, doc) => {
        const line = pick(
          rng,
          fullLines(doc).filter((l) => l.text.includes(" = ")),
        );
        if (!line) return null;
        const text = pick(rng, ["null;", "0;", "[];", "true;"]);
        return {
          prompt: `Change the rest of the line to "${text}"`,
          cursor: line.start + line.text.indexOf(" = ") + 3,
          keys: `C${text}<Esc>`,
        };
      }),
    ],
  },
]);
