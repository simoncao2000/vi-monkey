// When an exercise is solved, and what to mark on the page to show it.
import type { Exercise, Goal } from "../lessons/types.ts";

export type Mode = "normal" | "insert" | "visual" | "line" | "block";
/**
 * `command` is the file or LazyVim command the last key ran, if any. `watched` is what a register, mark or view goal
 * is about: the register's text, the mark's place or the first line on screen.
 */
export type Snapshot = {
  doc: string;
  cursor: number;
  mode: Mode;
  from: number;
  to: number;
  command: string | null;
  watched: string | number | null;
};

export const reached = (goal: Goal, now: Snapshot): boolean => {
  if (goal.kind === "select") return now.mode === goal.mode && now.from === goal.from && now.to === goal.to;
  if (goal.kind === "command") return now.command === goal.name;
  if (now.mode !== "normal") return false;
  if (goal.kind === "register") return now.watched === goal.text;
  if (goal.kind === "mark") return now.watched === goal.pos;
  // Half a line is as close as an even number of rows gets to the middle.
  if (goal.kind === "view") return Math.abs(Number(now.watched) - goal.top) < 0.6;
  return goal.kind === "cursor" ? now.cursor === goal.pos : now.doc === goal.doc;
};

export type Mark = { from: number; to: number; kind: "goal" | "cut" | "lines" };

/** What to mark on the page: the target, or the text that has to go. */
export const marksFor = (exercise: Pick<Exercise, "doc" | "goal" | "keys" | "spots">): Mark[] => {
  const { doc, goal, spots } = exercise;
  if (spots) return spots.map(([from, to]) => ({ from, to, kind: "cut" }));
  if (goal.kind === "command" || goal.kind === "register" || goal.kind === "view") return [];
  if (goal.kind === "cursor" || goal.kind === "mark") return [{ from: goal.pos, to: goal.pos + 1, kind: "goal" }];
  if (goal.kind === "select")
    return [
      goal.mode === "line"
        ? { from: goal.from, to: goal.to, kind: "lines" }
        : { from: goal.from, to: goal.to + 1, kind: "goal" },
    ];
  let end = 0;
  const most = Math.min(doc.length, goal.doc.length);
  while (end < most && doc.at(-1 - end) === goal.doc.at(-1 - end)) end++;
  let start = 0;
  while (start < most - end && doc[start] === goal.doc[start]) start++;
  return doc.length - end > start ? [{ from: start, to: doc.length - end, kind: "cut" }] : [];
};
