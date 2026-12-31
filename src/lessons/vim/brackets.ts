import { MARKED, chapter, help, int, on, pairs, pick, swapName } from "../kit.ts";
import type { Family } from "../types.ts";

const CLOSE: Record<string, string> = { "(": ")", "[": "]", "{": "}" };

export const inBrackets = (opens: string[], commands: string[]): Family =>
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

export const ALL = ["(", "[", "{"];

export const brackets = chapter("Brackets", [
  {
    id: "parens",
    title: "Inside and around ( )",
    keys: "di( da(",
    source: help("usr_04"),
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
    title: "Square and curly",
    keys: "di[ di{",
    source: help("motion"),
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
    title: "Change inside brackets",
    keys: "ci( ci[ ci{",
    source: help("usr_04"),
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
    title: "Brackets review",
    keys: "mixed",
    source: help("usr_04"),
    intro:
      "This lesson mixes all the bracket commands. Each command has three parts: the operator, then `i` or `a`, then the bracket.\n\nFor example, to replace the text inside curly brackets, press `c`, `i` and `{`.",
    table: [
      ["d c", "delete, or replace"],
      ["i a", "inside the brackets, or with the brackets"],
      ["( [ {", "choose the bracket"],
    ],
    families: [inBrackets(ALL, ["di", "da"]), inBrackets(ALL, ["ci", "ca"])],
  },
]);
