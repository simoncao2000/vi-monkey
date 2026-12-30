import { chapter, help } from "../kit.ts";
import { ALL, inBrackets } from "./brackets.ts";
import { inBlock } from "./paragraphs.ts";
import { inQuotes } from "./quotes.ts";
import { midWord } from "./words-as-objects.ts";

export const allTextObjects = chapter("All text objects", [
  {
    id: "objects-review",
    title: "Everything mixed",
    keys: "mixed",
    source: help("motion"),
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
]);
