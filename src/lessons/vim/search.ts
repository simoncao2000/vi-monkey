import { chapter, fullLines, help, int, names, on, pick, times } from "../kit.ts";
import type { Family } from "../types.ts";

/** The shortest prefix (3+ letters) whose next match from `from` is the target. */
const prefixFor = (doc: string, target: { text: string; start: number }, from: number, forward: boolean) => {
  for (let n = 3; n <= target.text.length; n++) {
    const text = target.text.slice(0, n);
    const hit = forward ? doc.indexOf(text, from + 1) : doc.lastIndexOf(text, from - 1);
    if (hit === target.start) return text;
  }
  return null;
};

const find: Family = on((rng, doc) => {
  const forward = rng() < 0.6;
  const target = pick(rng, names(doc, 4));
  const from = pick(rng, fullLines(doc));
  const cursor = from.start + from.indent;
  if (forward ? target.start - cursor < 40 : cursor - target.start < 40) return null;
  const text = prefixFor(doc, target, cursor, forward);
  if (!text) return null;
  return {
    prompt: `Search ${forward ? "forward" : "back"} for "${text}"`,
    cursor,
    keys: `${forward ? "/" : "?"}${text}<CR>`,
  };
});

const repeated = (doc: string) => {
  const seen = new Map<string, number[]>();
  for (const w of names(doc, 3)) seen.set(w.text, [...(seen.get(w.text) ?? []), w.start]);
  return [...seen].filter(([text, at]) => at.length >= 3 && doc.split(text).length - 1 === at.length);
};

const findAgain: Family = on((rng, doc) => {
  const [text, at] = pick(rng, repeated(doc)) ?? [];
  if (!text || !at) return null;
  const from = pick(
    rng,
    fullLines(doc).filter((l) => l.start + l.indent < at[0]!),
  );
  if (!from) return null;
  const n = int(rng, 1, at.length - 1);
  return {
    prompt: `Search for "${text}" and stop at the marked one`,
    cursor: from.start + from.indent,
    keys: `/${text}<CR>${times("n", n)}`,
  };
});

const underCursor: Family = on((rng, doc) => {
  const [text, at] = pick(rng, repeated(doc)) ?? [];
  if (!text || !at) return null;
  const i = int(rng, 0, at.length - 1);
  const key = pick(rng, ["*", "#"]);
  const n = int(rng, 1, 2);
  if (key === "*" ? i + n >= at.length : i < n) return null;
  return { prompt: `Jump to the marked "${text}"`, cursor: at[i]!, keys: times(key, n) };
});

export const search = chapter("Search", [
  {
    id: "search",
    title: "Search",
    keys: "/ ?",
    source: help("pattern"),
    intro:
      "To go to any text in the file, press `/`, type the text and press `enter`. The cursor moves to the next place where that text is found.\n\nYou don't have to type the whole word. The first few letters are often enough. `?` works the same way, but it searches up instead of down.",
    table: [
      ["/", "search down"],
      ["?", "search up"],
      ["enter", "go to the match"],
    ],
    families: [find],
  },
  {
    id: "search-again",
    title: "Next match",
    keys: "n N",
    source: help("pattern"),
    intro:
      "The first match is not always the one you want. Press `n` to go to the next match, or `N` to go back to the previous one. You don't have to type the search again.\n\nIf you searched up with `?`, it is the other way around: `n` goes up and `N` goes down.",
    table: [
      ["n", "go to the next match"],
      ["N", "go to the previous match"],
    ],
    families: [findAgain],
  },
  {
    id: "search-word",
    title: "Search this word",
    keys: "* #",
    source: help("pattern"),
    intro:
      "To see where a name is used, put the cursor on it and press `*`. The cursor jumps to the next place with the same word. `#` jumps to the previous place.\n\nYou don't have to type the word. After that, you can use `n` and `N`, as with any other search.",
    table: [
      ["*", "go to the next use of this word"],
      ["#", "go to the previous use of this word"],
    ],
    families: [underCursor],
  },
  {
    id: "search-review",
    title: "Search review",
    keys: "mixed",
    source: help("pattern"),
    intro:
      "This lesson mixes all the search keys. Read the prompt, then choose the key that fits.\n\nUse `/` or `?` to search for new text. Use `n` or `N` to repeat the last search. Use `*` or `#` to search for the word under the cursor.",
    table: [
      ["/ ?", "search down, or up"],
      ["n N", "go to the next match, or the previous one"],
      ["* #", "go to the next use of this word, or the previous one"],
    ],
    families: [find, findAgain, underCursor],
  },
]);
