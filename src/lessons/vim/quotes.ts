import { MARKED, chapter, help, int, on, pick, quoted } from "../kit.ts";
import type { Family } from "../types.ts";

export const inQuotes = (commands: string[]): Family =>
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

export const quotes = chapter("Quotes", [
  {
    id: "delete-quotes",
    title: "Delete inside quotes",
    keys: 'di"',
    source: help("motion"),
    intro:
      'Text objects work with quotes too. `di"` deletes the text between two quotes and keeps the quotes.\n\nThe cursor can be anywhere in the text. Single quotes and backticks work the same way: type the quote you see in the code.',
    table: [['d i "', "delete the text inside the quotes"]],
    families: [inQuotes(["di"])],
  },
  {
    id: "around-quotes",
    title: "Delete around quotes",
    keys: 'da"',
    source: help("motion"),
    intro:
      'To delete the quotes too, use `da"`. It deletes the text and the quotes around it.\n\nIt also deletes the space next to the quotes, so you are not left with two spaces in a row.',
    table: [['d a "', "delete the text and the quotes"]],
    families: [inQuotes(["da"])],
  },
  {
    id: "change-quotes",
    title: "Change quotes",
    keys: 'ci" ca"',
    source: help("usr_04"),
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
    title: "Quotes review",
    keys: "mixed",
    source: help("usr_04"),
    intro:
      "This lesson mixes all the quote commands. Read the prompt and check if the quotes should stay.\n\nIf the quotes stay, use `i`. If the quotes go too, use `a`.",
    table: [
      ["d c", "delete, or replace"],
      ["i a", "inside the quotes, or with the quotes"],
    ],
    families: [inQuotes(["di", "da"]), inQuotes(["ci", "ca"])],
  },
]);
