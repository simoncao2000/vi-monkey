import { chapter, fullLines, help, names, pick, swapName } from "../kit.ts";
import { SNIPPETS } from "../snippets.ts";
import type { Family } from "../types.ts";

const COPIES = [
  `const width = box.width - pad.width;
const height = box.height - pad.height;
if (width < min && width > 0) grow(width);

const left = mouse.x - left0(box, box.x);
move(left, height, left / width);`,
  `const price = item.price * item.count;
const tax = price * rate(price);

cart.add(item, item.id, price + tax);
cart.log("price", price, "tax", tax);
return cart.total(cart.items);`,
  `user.name = form.name || user.name;
user.email = form.email.trim();

if (user.age > 17) allow(user, user.email);
notify(user.email, "Hello " + user.name);
save(user, form, user.id);`,
];

const occurrences = (text: string, word: string) => [...text.matchAll(new RegExp(word, "g"))].map((m) => m.index);

export const replaceLine: Family = (rng) => {
  const doc = pick(rng, [...COPIES, ...SNIPPETS]);
  const line = pick(rng, fullLines(doc));
  const word = pick(rng, names(line.text));
  if (!word) return null;
  const found = occurrences(line.text, word.text);
  if (found.length < 2 && rng() < 0.8) return null;
  const next = swapName(rng, word.text);
  const g = found.length > 1 ? "g" : "";
  return {
    prompt: `Change ${g ? "every " : ""}"${word.text}" on this line to "${next}"`,
    doc,
    cursor: line.start + line.indent,
    keys: `:s/${word.text}/${next}/${g}<CR>`,
    spots: found.map((at) => [line.start + at, line.start + at + word.text.length]),
  };
};

export const replaceFile: Family = (rng) => {
  const doc = pick(rng, [...COPIES, ...SNIPPETS]);
  const word = pick(rng, names(doc)).text;
  const found = occurrences(doc, word);
  if (found.length < 3) return null;
  const next = swapName(rng, word);
  const line = pick(rng, fullLines(doc));
  return {
    prompt: `Change every "${word}" in the file to "${next}"`,
    doc,
    cursor: line.start + line.indent,
    keys: `:%s/${word}/${next}/g<CR>`,
    spots: found.map((at) => [at, at + word.length]),
  };
};

export const findAndReplace = chapter("Find and replace", [
  {
    id: "replace-line",
    title: "Replace on a line",
    keys: ":s",
    source: help("change"),
    intro:
      "You can replace text without moving to it. Type `:s/old/new/` and press `enter`. Vim finds the first `old` on the current line and replaces it with `new`.\n\nTo replace every match on the line, and not only the first one, add a `g` at the end: `:s/old/new/g`.",
    table: [
      [": s / a / b / enter", "replace the first a on this line with b"],
      [": s / a / b / g enter", "replace every a on this line with b"],
    ],
    families: [replaceLine],
  },
  {
    id: "replace-file",
    title: "Replace in the file",
    keys: ":%s",
    source: help("change"),
    intro:
      "`:s` only works on the current line. To replace text in the whole file, add a `%` before the `s`.\n\nFor example, `:%s/old/new/g` replaces every `old` in the file with `new`. The cursor can be anywhere in the file.",
    table: [[": % s / a / b / g enter", "replace every a in the file with b"]],
    families: [replaceFile],
  },
]);
