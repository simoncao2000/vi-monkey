import { SNIPPETS } from "../snippets.ts";
import type { Question } from "../types.ts";

type Answer = Omit<Question, "lessonId" | "prompt" | "doc" | "cursor" | "spots"> & {
  /** The cursor starts on the first place with this text. */
  at: string;
  /** Marks every place with this text, when the change is in several places. */
  every?: string;
};

const placesOf = (doc: string, text: string) =>
  doc
    .split(text)
    .slice(0, -1)
    .map((_, i, parts): [number, number] => {
      const from = parts.slice(0, i + 1).join(text).length;
      return [from, from + text.length];
    });

/** Questions about one file. Each starts with the file as it is here, whatever the last answer changed. */
export const about =
  (doc: string) =>
  (lessonId: string, prompt: string, { at, every, ...answer }: Answer): Question => {
    const cursor = doc.indexOf(at);
    if (cursor < 0) throw new Error(`"${prompt}" starts at "${at}", which is not in its file`);
    return { lessonId, prompt, doc, cursor, ...answer, ...(every && { spots: placesOf(doc, every) }) };
  };

/** A question that a command answers, so the file does not matter. */
export const run = (lessonId: string, prompt: string, keys: string, only?: true): Question => ({
  lessonId,
  prompt,
  doc: SNIPPETS[0],
  cursor: 0,
  keys,
  ...(only && { only }),
});
