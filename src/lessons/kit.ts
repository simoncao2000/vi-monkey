import { SNIPPETS } from "./snippets.ts";
import type { Draft, Family, Lesson, Rng } from "./types.ts";

/** The lessons of a chapter. */
export const chapter = (section: string, lessons: Omit<Lesson, "section">[]): Lesson[] =>
  lessons.map((lesson) => ({ section, ...lesson }));

/** A page of Vim's manual. */
export const help = (page: string) => `https://vimhelp.org/${page}.txt.html`;

export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
export const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
export const times = (key: string, n: number) => key.repeat(n);

export const NAMES = ["sku", "total", "user", "count", "index", "value", "node", "path", "size", "label"];

export type Span = { start: number; end: number; text: string };
const spans = (doc: string, re: RegExp): Span[] =>
  [...doc.matchAll(re)].map((m) => ({ start: m.index, end: m.index + m[0].length, text: m[0] }));

/** Vim words: runs of keyword characters or runs of punctuation. */
export const words = (doc: string) => spans(doc, /\w+|[^\w\s]+/g);
export const bigWords = (doc: string) => spans(doc, /\S+/g);
export const names = (doc: string, min = 3) => spans(doc, /[A-Za-z]\w+/g).filter((w) => w.text.length >= min);
export const lines = (doc: string) => {
  let start = 0;
  return doc.split("\n").map((text, i) => {
    const line = { i, start, end: start + text.length, text, indent: text.length - text.trimStart().length };
    start += text.length + 1;
    return line;
  });
};
export const fullLines = (doc: string) => lines(doc).filter((l) => l.text.trim() !== "");
export const paragraphs = (doc: string) => spans(doc, /[^\n]+(?:\n[^\n]+)*/g);
export const cut = (doc: string, from: number, to: number, put = "") => doc.slice(0, from) + put + doc.slice(to);

/** Innermost single-line bracket pairs that hold something. */
export const pairs = (doc: string, open: string, close: string) => {
  const inner = `[^\\n\\${open}\\${close}]+`;
  return spans(doc, new RegExp(`\\${open}${inner}\\${close}`, "g")).filter((p) => p.text.slice(1, -1).trim() !== "");
};
export const quoted = (doc: string) => spans(doc, /"[^"\n]+"/g);

export const MARKED = "Delete the marked text";

/** An exercise family over the shared snippets. */
export const on =
  (build: (rng: Rng, doc: string) => (Omit<Draft, "doc"> & { doc?: string }) | null): Family =>
  (rng) => {
    const doc = pick(rng, SNIPPETS);
    const draft = build(rng, doc);
    return draft && { doc, ...draft };
  };

export const swapName = (rng: Rng, old: string) =>
  pick(
    rng,
    NAMES.filter((n) => n !== old),
  );
