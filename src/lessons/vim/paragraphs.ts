import { chapter, help, int, lines, on, paragraphs, pick } from "../kit.ts";
import type { Family } from "../types.ts";

export const inBlock = (commands: string[]): Family =>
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

export const paragraphObjects = chapter("Paragraphs", [
  {
    id: "delete-paragraph",
    title: "Delete a block",
    keys: "dip dap",
    source: help("motion"),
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
    title: "Change a block",
    keys: "cip",
    source: help("motion"),
    intro:
      "To replace a whole paragraph, use `cip`. It deletes all the lines and puts you in insert mode, so you can type the new text.\n\nThe cursor can be on any line of the paragraph.",
    table: [["c i p", "replace the paragraph"]],
    families: [inBlock(["ci"])],
  },
  {
    id: "paragraphs-review",
    title: "Paragraphs review",
    keys: "mixed",
    source: help("motion"),
    intro:
      "This lesson mixes the paragraph commands. Look at which lines are marked.\n\nIf the empty line is marked too, use `a`. If it is not marked, use `i`.",
    table: [
      ["d i p", "delete the paragraph"],
      ["d a p", "delete the paragraph and the empty line after it"],
      ["c i p", "replace the paragraph"],
    ],
    families: [inBlock(["di", "da"]), inBlock(["ci"])],
  },
]);
