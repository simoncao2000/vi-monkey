import { int, on, pick, times, type words } from "../kit.ts";

export const REACH = "Move the cursor to the marked spot";

export const hop = (back: string, forward: string, find: typeof words, prompt: string) =>
  on((rng, doc) => {
    const all = find(doc);
    const n = int(rng, 2, 4);
    const i = int(rng, 0, all.length - 1);
    const key = pick(rng, [back, forward]);
    if (key === back ? i < n : i + n >= all.length) return null;
    return { prompt, cursor: all[i]!.start, keys: times(key, n) };
  });

export const these = (n: number) => `this line and the next${n === 2 ? "" : ` ${n - 1}`}`;
