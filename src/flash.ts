/** Jump labels, chosen the way flash.nvim's labeler.lua chooses them with LazyVim's settings. */
const LETTERS = "asdfghjklqwertyuiopzxcvbnm";
const COLUMNS = 80; // Distance counts one line as this many columns, like Neovim's default width.

const matches = (doc: string, pattern: string) => {
  // Smartcase: a capital letter in the pattern makes the case matter.
  const exact = pattern !== pattern.toLowerCase();
  const [text, wanted] = exact ? [doc, pattern] : [doc.toLowerCase(), pattern];
  const found: number[] = [];
  for (let at = text.indexOf(wanted); at >= 0; at = text.indexOf(wanted, at + wanted.length)) found.push(at);
  return found;
};

export type Flash = { length: number; found: number[]; labels: Map<number, string> };

export function flash(doc: string, cursor: number, pattern: string): Flash {
  const lineStart = (pos: number) => doc.lastIndexOf("\n", pos - 1) + 1;
  const place = (pos: number) => (doc.slice(0, pos).split("\n").length - 1) * COLUMNS + pos - lineStart(pos);
  const from = place(cursor);
  const kept = new Map<number, string>();
  let state: Flash = { length: 0, found: [], labels: new Map() };
  // A match keeps the label it got from the first letters typed, so every step has to be replayed.
  for (let n = 1; n <= pattern.length; n++) {
    const found = matches(doc, pattern.slice(0, n));
    const next = new Set(found.map((at) => (doc[at + n] ?? "").toLowerCase()));
    // A letter that could continue the pattern is never a label.
    const free = [...LETTERS, ...LETTERS.toUpperCase()].filter((c) => !next.has(c.toLowerCase()));
    const near = found.toSorted((a, b) => Math.abs(place(a) - from) - Math.abs(place(b) - from));
    const labels = new Map<number, string>();
    const give = (at: number, label: string | undefined) => {
      const i = label === undefined ? -1 : free.indexOf(label);
      if (i < 0) return;
      free.splice(i, 1);
      labels.set(at, label!);
      if (label === label!.toLowerCase()) kept.set(at, label!);
    };
    for (const at of near) give(at, kept.get(at));
    for (const at of near) if (!labels.has(at)) give(at, free[0]);
    state = { length: n, found, labels };
  }
  return state;
}
