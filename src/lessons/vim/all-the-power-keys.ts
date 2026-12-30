import { chapter, help } from "../kit.ts";
import { replaceFile, replaceLine } from "./find-and-replace.ts";
import { jumpBacks, marks, matches } from "./find-your-way-back.ts";
import { blockInserts, blocks, playMacros } from "./many-lines-at-once.ts";
import { copies } from "./registers.ts";
import { cases, indents, joins, numbers, redos } from "./small-edits.ts";
import { files, tags } from "./tags-and-files.ts";

export const allThePowerKeys = chapter("All the power keys", [
  {
    id: "power-review",
    title: "Power review",
    keys: "mixed",
    source: help("index"),
    intro:
      "This lesson mixes everything from redo to macros. Read the prompt, then choose the command that fits.\n\nYou may have forgotten some of them. That is normal. Go back to the lesson if you need to read it again.",
    table: [
      ["ctrl+r J ~ >> ctrl+a", "make a small edit"],
      ["ctrl+o % `", "go back to a place, or to a matching bracket"],
      ['" :s', "use a register, or replace text"],
      ["ctrl+v @", "change many lines at once"],
    ],
    families: [
      redos,
      ...matches,
      ...blocks,
      tags,
      joins,
      ...jumpBacks,
      replaceLine,
      ...cases,
      marks[0]!,
      playMacros,
      indents,
      numbers,
      ...copies("a", "into register a"),
      ...blockInserts,
      replaceFile,
      ...files,
    ],
  },
]);
