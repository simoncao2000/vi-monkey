import { expect, test } from "vitest";
import examsJson from "../src/data/exams.json" with { type: "json" };
import { tokens } from "../src/keys.ts";
import { chapters } from "../src/lessons/chapters.ts";
import { courses } from "../src/lessons/index.ts";
import type { Exercise } from "../src/lessons/types.ts";
import { finishExam, keyLimit } from "../src/practice/exam.ts";
import { cleanToPass, load, progressOf, save, type Data, type Result } from "../src/practice/progress.ts";

const makeResults = (right: number, wrong: number): Result[] =>
  [...Array<boolean>(right).fill(true), ...Array<boolean>(wrong).fill(false)].map((clean) => ({
    exercise: (examsJson as Record<string, Exercise[]>)["vim-first-steps"]![0]!,
    typed: ["a"],
    ms: 1000,
    clean,
  }));

test("each answer gets half its length in extra keys, rounded up, with at least two extra", () => {
  expect([1, 2, 3, 4, 5, 8].map(keyLimit)).toEqual([3, 4, 5, 6, 8, 12]);
});

test("passing requires 80% rounded up, and exam results keep only the best score without touching other progress", () => {
  expect([5, 9, 10].map(cleanToPass)).toEqual([4, 8, 8]);
  const stored = new Map<string, string>();
  const store = {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
  } as Storage;
  const old: Data = {
    lessons: { words: { ...progressOf({ lessons: {}, runs: [] }, "words"), passed: true, due: "2099-01-01" } },
    runs: [{ at: "2026-01-01T00:00:00Z", seconds: 30, group: "basics", solved: 12, clean: 10 }],
    labs: { tmux: 3 },
  };
  stored.set("vimmonkey.v1", JSON.stringify(old));
  const first = finishExam(load(store), "vim-first-steps", makeResults(7, 3));
  expect(first.right).toBe(7);
  save(store, first.data);
  const passed = finishExam(load(store), "vim-first-steps", makeResults(9, 1));
  expect(passed.right).toBe(9);
  save(store, passed.data);
  const retry = finishExam(load(store), "vim-first-steps", makeResults(4, 6));
  expect(retry.data).toEqual({ ...old, exams: { "vim-first-steps": 9 } });
});

test("each exam covers its chapter and reviews only earlier lessons from its course", () => {
  const exams = examsJson as Record<string, Exercise[]>;
  expect(Object.keys(exams)).toEqual(chapters.map((chapter) => chapter.id));
  for (const { id, section, course } of chapters) {
    const questions = exams[id]!;
    const lessons = courses[course];
    const own = lessons.filter((lesson) => lesson.section === section);
    const ownIds = new Set(own.map((lesson) => lesson.id));
    const learned = lessons.slice(0, lessons.indexOf(own.at(-1)!) + 1);
    expect(questions, id).toHaveLength(id === "tmux-start-here" ? 5 : id === "lazyvim-find-things" ? 9 : 10);
    const sources = new Set(questions.map((q) => q.lessonId));
    for (const lesson of own.filter((l) => l.keys !== "mixed")) expect(sources.has(lesson.id), id).toBe(true);
    const ownCount = questions.filter((q) => ownIds.has(q.lessonId)).length;
    if (!own.every((l) => l.keys === "mixed") && id !== "tmux-sessions")
      expect(ownCount, id).toBeGreaterThan(questions.length / 2);
    for (const q of questions) {
      expect(q.prompt, q.id).not.toMatch(/drill/i);
      expect(
        learned.some((l) => l.id === q.lessonId),
        q.id,
      ).toBe(true);
      expect(q.par, q.id).toBe(tokens(q.keys).length);
    }
    if (!own.includes(lessons[0]!))
      expect(
        [...sources].some((source) => !ownIds.has(source)),
        id,
      ).toBe(true);
  }
});
