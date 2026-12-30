import { el } from "../dom.ts";
import { marksFor } from "../vim/goals.ts";
import { label, tokens } from "../keys.ts";
import type { Drill } from "../lessons/types.ts";
import type { Result } from "../practice/progress.ts";

const bestOf = (drill: Drill) => drill.best ?? drill.keys;

/** The lines that matter in a drill, with the cursor and the target drawn in. */
function peek(drill: Drill) {
  const marks = marksFor(drill);
  const kindAt = (pos: number) =>
    pos === drill.cursor
      ? "at"
      : marks.some((m) => pos >= m.from && (pos < m.to || (m.kind === "lines" && pos === m.to)))
        ? marks[0]!.kind === "cut"
          ? "mark-cut"
          : "mark-goal"
        : "";
  let start = 0;
  const rows = drill.doc.split("\n").map((text, i) => {
    const row = { i, start, text };
    start += text.length + 1;
    return row;
  });
  const rowOf = (pos: number) => rows.findLast((r) => r.start <= pos)!.i;
  const shown = [
    ...new Set([rowOf(drill.cursor), ...marks.flatMap((m) => [rowOf(m.from), rowOf(Math.max(m.from, m.to - 1))])]),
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

/** Every drill just played, with the keys you used next to the shortest solution. Most wasted keys first. */
export function solutions(results: Result[]) {
  if (results.length === 0) return null;
  const wasted = (r: Result) => r.typed.length - tokens(bestOf(r.drill)).length;
  return el(
    "section",
    { class: "solutions" },
    el("h2", {}, "Shortest solutions"),
    el(
      "ol",
      {},
      ...results
        .toSorted((a, b) => wasted(b) - wasted(a))
        .map(({ drill, typed }) => {
          const best = tokens(bestOf(drill));
          const matched = typed.length <= best.length;
          return el(
            "li",
            {},
            el("p", {}, drill.prompt),
            drill.goal.kind !== "command" && drill.goal.kind !== "view" && peek(drill),
            el(
              "dl",
              {},
              ...keysRow("you", typed),
              ...(matched ? [] : keysRow("shortest", best, "best")),
              ...(drill.best && typed.join("") !== drill.keys ? keysRow("lesson", tokens(drill.keys)) : []),
            ),
            matched && el("p", { class: "note" }, "No shorter solution is known."),
          );
        }),
    ),
  );
}
