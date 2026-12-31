import { el } from "../dom.ts";
import { lessonById } from "../lessons/index.ts";
import { marksFor } from "../vim/goals.ts";
import { label, tokens } from "../keys.ts";
import type { Exercise } from "../lessons/types.ts";
import type { Result } from "../practice/progress.ts";

const bestOf = (exercise: Exercise) => exercise.best ?? exercise.keys;

/** The lines that matter in an exercise, with the cursor and the target drawn in. */
function peek(exercise: Exercise) {
  const marks = marksFor(exercise);
  const kindAt = (pos: number) =>
    pos === exercise.cursor
      ? "at"
      : marks.some((m) => pos >= m.from && (pos < m.to || (m.kind === "lines" && pos === m.to)))
        ? marks[0]!.kind === "cut"
          ? "mark-cut"
          : "mark-goal"
        : "";
  let start = 0;
  const rows = exercise.doc.split("\n").map((text, i) => {
    const row = { i, start, text };
    start += text.length + 1;
    return row;
  });
  const rowOf = (pos: number) => rows.findLast((r) => r.start <= pos)!.i;
  const shown = [
    ...new Set([rowOf(exercise.cursor), ...marks.flatMap((m) => [rowOf(m.from), rowOf(Math.max(m.from, m.to - 1))])]),
  ].toSorted((a, b) => a - b);
  return el(
    "pre",
    { "aria-hidden": "true" },
    ...shown.map((n, k) => {
      const { text, start: from } = rows[n]!;
      const runs: { kind: string; text: string }[] = [];
      for (let c = 0; c <= text.length; c++) {
        const kind = kindAt(from + c);
        // The place after the last character only matters when something is there.
        if (c === text.length && !kind) break;
        const char = text[c] ?? " ";
        if (runs.at(-1)?.kind === kind) runs.at(-1)!.text += char;
        else runs.push({ kind, text: char });
      }
      const gap = k > 0 && n - shown[k - 1]! > 1;
      return el(
        "code",
        { class: gap ? "gap" : "" },
        el("i", {}, String(n + 1)),
        ...runs.map((r) => (r.kind ? el("b", { class: r.kind }, r.text) : r.text)),
      );
    }),
  );
}

const keysRow = (name: string, keys: string[], kind = "") => [
  el("dt", {}, name),
  el(
    "dd",
    { class: kind },
    el("span", { class: "keys" }, ...keys.map((k) => el("kbd", {}, label(k)))),
    el("span", { class: "total" }, `${keys.length} ${keys.length === 1 ? "key" : "keys"}`),
  ),
];

/** Every exercise just played, with the keys you used next to the shortest solution. Most wasted keys first. */
export function solutions(results: Result[], exam = false) {
  if (results.length === 0) return null;
  const wasted = (r: Result) => r.typed.length - tokens(bestOf(r.exercise)).length;
  return el(
    "section",
    { class: "solutions" },
    el("h2", {}, exam ? "Your answers" : "Shortest solutions"),
    el(
      "ol",
      {},
      ...(exam ? results : results.toSorted((a, b) => wasted(b) - wasted(a))).map(({ exercise, typed, clean }) => {
        const best = tokens(bestOf(exercise));
        const matched = typed.length <= best.length;
        return el(
          "li",
          {},
          el("p", {}, exam && el("strong", {}, clean ? "Right. " : "Missed. "), exercise.prompt),
          exercise.goal.kind !== "command" && exercise.goal.kind !== "view" && peek(exercise),
          el(
            "dl",
            {},
            ...keysRow("you", typed),
            ...(exam
              ? keysRow("answer", tokens(exercise.keys), "best")
              : matched
                ? []
                : keysRow("shortest", best, "best")),
            ...(!exam && exercise.best && typed.join("") !== exercise.keys
              ? keysRow("lesson", tokens(exercise.keys))
              : []),
          ),
          exam &&
            !clean &&
            el(
              "p",
              { class: "note" },
              "Lesson: ",
              el(
                "a",
                { class: "text-link", href: `/lesson/${exercise.lessonId}/` },
                lessonById.get(exercise.lessonId)!.title,
              ),
            ),
          !exam && matched && el("p", { class: "note" }, "No shorter solution is known."),
        );
      }),
    ),
  );
}
