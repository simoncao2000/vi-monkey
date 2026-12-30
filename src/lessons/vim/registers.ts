import { chapter, fullLines, help, int, names, on, pick } from "../kit.ts";
import type { Family } from "../types.ts";

export const copies = (register: string, where: string): Family[] => [
  on((rng, doc) => {
    const word = pick(rng, names(doc, 4));
    return {
      prompt: `Copy "${word.text}" ${where}`,
      cursor: word.start + int(rng, 1, word.text.length - 1),
      keys: `"${register}yiw`,
      watch: `"${register}`,
    };
  }),
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    return {
      prompt: `Copy this line ${where}`,
      cursor: line.start + int(rng, line.indent, line.text.length - 1),
      keys: `"${register}yy`,
      watch: `"${register}`,
    };
  }),
];

/** Fills the register, then copies another line, so a plain p would paste the wrong text. */
const pastes = (register: string, prompt: string): Family =>
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    return {
      prompt,
      cursor: line.start + line.indent,
      setup: `"${register}yy${int(rng, 1, 3)}${pick(rng, ["j", "k"])}yy`,
      keys: `"${register}p`,
    };
  });

const pasteCopied = on((rng, doc) => {
  const word = pick(rng, names(doc, 4));
  return {
    prompt: `You copied "${word.text}", then deleted something. Paste "${word.text}" before the cursor`,
    cursor: word.start,
    setup: `yiw${pick(rng, ["w", "j", "2w", "k"])}dwu`,
    keys: '"0P',
  };
});

export const registers = chapter("Registers", [
  {
    id: "registers",
    title: "Named registers",
    keys: '"a "0',
    source: help("change"),
    intro:
      'When you copy or delete something, it replaces the text you copied before. If you want to keep that text, save it in a register. A register is a place where Vim stores text, and its name is one letter or number.\n\nType `"` and the name before the command. For example, `"ayy` copies the line to register a, and `"ap` pastes it. Vim also saves your last copy in register 0, and a delete does not replace it.',
    table: [
      ['" a y y', "copy the line to register a"],
      ['" a p', "paste from register a"],
      ['" 0 P', "paste your last copy, even after a delete"],
    ],
    families: [...copies("a", "into register a"), pastes("a", "Paste register a below this line"), pasteCopied],
  },
  {
    id: "clipboard",
    title: "System clipboard",
    keys: '"+y "+p',
    source: help("change"),
    intro:
      'Text that you copy in Vim stays in Vim. To use it in another app, copy it to the `+` register. That register is the clipboard of your computer.\n\nFor example, `"+yy` copies the line to the clipboard, and `"+p` pastes from it. In LazyVim, `y` and `p` use the clipboard on their own. These exercises do not change your real clipboard.',
    table: [
      ['" + y y', "copy the line to the clipboard"],
      ['" + y i w', "copy the word to the clipboard"],
      ['" + p', "paste from the clipboard"],
    ],
    families: [...copies("+", "to the clipboard"), pastes("+", "Paste the clipboard below this line")],
  },
]);
