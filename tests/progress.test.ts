import { expect, test } from "vitest";
import { finishExam } from "../src/practice/exam.ts";
import { reached } from "../src/vim/goals.ts";
import { label, tokens } from "../src/keys.ts";
import type { Exercise } from "../src/lessons/types.ts";
import {
  addResults,
  dueLessons,
  finishLesson,
  finishReview,
  load,
  progressOf,
  reviewExercises,
  save,
  type Data,
  type Result,
} from "../src/practice/progress.ts";

const now = new Date(2026, 11, 30, 23, 30);
const later = (days: number) => new Date(2026, 11, 30 + days, 0, 5);
const none: Data = { lessons: {}, runs: [] };
const exercise = (lessonId: string, n = 0): Exercise => ({
  id: `${lessonId}-${n}`,
  lessonId,
  prompt: "",
  doc: "ab",
  cursor: 0,
  keys: "l",
  par: 1,
  goal: { kind: "cursor", pos: 1 },
});
const results = (lessonId: string, clean: number, missed: number): Result[] =>
  Array.from({ length: clean + missed }, (_, i) => ({
    exercise: exercise(lessonId, i),
    typed: ["x"],
    ms: 1000 + i,
    clean: i < clean,
  }));
const storage = (start: Record<string, string> = {}) => {
  const map = new Map(Object.entries(start));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    map,
  } as unknown as Storage & { map: Map<string, string> };
};

test("eight clean exercises out of ten pass a lesson, seven do not", () => {
  expect(finishLesson(none, "words", results("words", 7, 3), now).passed).toBe(false);
  const { data, passed } = finishLesson(none, "words", results("words", 8, 2), now);
  expect(passed).toBe(true);
  expect(progressOf(data, "words")).toMatchObject({
    attempts: 10,
    clean: 8,
    fastestMs: 10_045,
    passed: true,
    box: 1,
    due: "2026-12-31",
  });
});

test("a passed lesson is due the next local day, and later after each clean review", () => {
  let { data } = finishLesson(none, "words", results("words", 10, 0), now);
  expect(dueLessons(data, now)).toEqual([]);
  expect(dueLessons(data, later(1))).toEqual(["words"]);
  data = finishReview(data, results("words", 4, 0), later(1));
  expect(progressOf(data, "words")).toMatchObject({ box: 2, due: "2027-01-03" });
});

test("one missed exercise in a review makes the lesson due again today", () => {
  let { data } = finishLesson(none, "words", results("words", 10, 0), now);
  data = finishReview(data, results("words", 3, 1), later(1));
  expect(progressOf(data, "words").box).toBe(0);
  expect(dueLessons(data, later(1))).toEqual(["words"]);
});

test("passing a lesson again keeps its review date", () => {
  const first = finishLesson(none, "words", results("words", 10, 0), now).data;
  const again = finishLesson(first, "words", results("words", 10, 0), later(1)).data;
  expect(progressOf(again, "words").due).toBe("2026-12-31");
});

test("only a whole round that passes sets the best time, and only when it is faster", () => {
  const took = (ms: number, clean = 10) => results("words", clean, 10 - clean).map((r) => ({ ...r, ms }));
  const best = (data: Data) => progressOf(data, "words").fastestMs;
  expect(best(addResults(none, took(10)))).toBeUndefined();
  expect(best(finishLesson(none, "words", took(10, 7), now).data)).toBeUndefined();
  const first = finishLesson(none, "words", took(3000), now).data;
  expect(best(first)).toBe(30_000);
  expect(best(finishLesson(first, "words", took(4000), now).data)).toBe(30_000);
  expect(best(finishLesson(first, "words", took(2000), now).data)).toBe(20_000);
  expect(best(finishReview(first, took(10), later(1)))).toBe(30_000);
});

test("a lesson with fewer exercises takes the same share, rounded up", () => {
  expect(finishLesson(none, "words", results("words", 3, 1), now).passed).toBe(false);
  expect(finishLesson(none, "words", results("words", 4, 0), now).passed).toBe(true);
  expect(finishLesson(none, "words", results("words", 5, 2), now).passed).toBe(false);
  expect(finishLesson(none, "words", results("words", 6, 1), now).passed).toBe(true);
});

test("a review asks for a command once, also when two lessons share it", () => {
  const command = (lessonId: string, n: number): Exercise => ({
    ...exercise(lessonId, n),
    keys: ` ${n}`,
    goal: { kind: "command", name: `Command ${n}` },
  });
  const all = ["a", "b"].flatMap((id) => [0, 1, 2].map((n) => command(id, n)));
  expect(
    reviewExercises(["a", "b"], all)
      .map((d) => d.keys)
      .toSorted(),
  ).toEqual([" 0", " 1", " 2"]);
});

test("a review mixes lessons and never repeats one back to back", () => {
  const all = ["a", "b", "c"].flatMap((id) => Array.from({ length: 20 }, (_, i) => exercise(id, i)));
  const picked = reviewExercises(["a", "b", "c"], all);
  expect(picked).toHaveLength(12);
  expect(new Set(picked.map((d) => d.id)).size).toBe(12);
  picked.slice(1).forEach((d, i) => expect(d.lessonId).not.toBe(picked[i]!.lessonId));
});

test("saved progress survives a reload, and unreadable data is backed up", () => {
  const store = storage();
  const { data } = finishLesson(none, "words", results("words", 10, 0), now);
  save(store, data);
  expect(load(store)).toEqual(data);
  for (const bad of ["{oops", "null", '{"lessons":null,"runs":[]}']) {
    const broken = storage({ "vimmonkey.v1": bad });
    expect(load(broken)).toEqual(none);
    expect(broken.map.get("vimmonkey.v1.backup")).toBe(bad);
  }
});

test("keys split into presses, including special keys and a plain <", () => {
  expect(tokens("s<=<Esc>")).toEqual(["s", "<", "=", "<Esc>"]);
  expect(tokens("/ab<CR><C-d>").map(label)).toEqual(["/", "a", "b", "enter", "ctrl+d"]);
});

test("an edit only counts once you are back in normal mode", () => {
  const goal = { kind: "text", doc: "x" } as const;
  const at = { doc: "x", cursor: 0, from: 0, to: 0, command: null, watched: null };
  expect(reached(goal, { ...at, mode: "insert" })).toBe(false);
  expect(reached(goal, { ...at, mode: "normal" })).toBe(true);
});

test("a scroll goal allows half a line, not a whole one", () => {
  const at = { doc: "x", cursor: 0, from: 0, to: 0, mode: "normal", command: null } as const;
  expect(reached({ kind: "view", top: 9 }, { ...at, watched: 9.5 })).toBe(true);
  expect(reached({ kind: "view", top: 9 }, { ...at, watched: 10 })).toBe(false);
});

test("an old save gains only its best exam score, even after a failed retry", () => {
  const old = { ...none, lessons: { words: progressOf(none, "words") }, labs: { tmux: 2 } };
  const store = storage({ "vimmonkey.v1": JSON.stringify(old) });
  const first = finishExam(load(store), "vim-first-steps", results("words", 8, 2));
  expect(first.right).toBe(8);
  save(store, first.data);
  const retry = finishExam(load(store), "vim-first-steps", results("words", 3, 7));
  expect(retry.right).toBe(3);
  expect(retry.data).toEqual({ ...old, exams: { "vim-first-steps": 8 } });
});
