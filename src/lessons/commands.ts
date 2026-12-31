import { names, on, pick, quoted } from "./kit.ts";
import type { Family } from "./types.ts";

const WORDS = new Set(
  "function const return let await async export import new class this if else for of true false null".split(" "),
);
/** Names a language server would know, so not keywords and not words inside strings. */
const symbols = (doc: string) => {
  const strings = quoted(doc);
  return names(doc).filter((n) => !WORDS.has(n.text) && !strings.some((s) => n.start > s.start && n.end < s.end));
};
/**
 * A command exercise. LazyVim's own keymap decides what the keys do. The learner sees the recording made by
 * generators/screens/record-screens.ts, where `name` is under the cursor. The prompt is the one name for what the keys do, in every lesson.
 */
export const commandOn =
  (name: string) =>
  (keys: string, prompt: string, only?: true): Family =>
    on((rng, doc) => ({
      prompt: prompt.replace("NAME", name),
      cursor: pick(rng, symbols(doc)).start,
      keys,
      ...(only && { only }),
    }));
export const command = commandOn("total");
