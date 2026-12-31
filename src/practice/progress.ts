import type { Exercise } from "../lessons/types.ts";

export const EXERCISES_PER_LESSON = 10;
/** How many of a lesson's exercises must be clean: 80%, rounded up. */
export const cleanToPass = (played: number) => Math.ceil(played * 0.8);
const DAYS = [0, 1, 3, 7, 14] as const;

export type LessonProgress = {
  attempts: number;
  clean: number;
  /** The shortest time for a whole round that passed. Older saves have none, only a `bestMs` for a single exercise. */
  fastestMs?: number;
  passed: boolean;
  /** How well the lesson is remembered, 0 to 4. Sets the wait until the next review. */
  box: number;
  /** Local date, yyyy-mm-dd. */
  due: string | null;
};
export type Run = { at: string; seconds: number; group: string; solved: number; clean: number };
export type Data = {
  lessons: Record<string, LessonProgress>;
  runs: Run[];
  /** How many tasks of each lab are done. Older saves do not have it. */
  /** Best number right in each chapter exam. */
  exams?: Record<string, number>;
  labs?: Record<string, number>;
};
/** `typed` is every key pressed on the exercise, in order. `ms` counts from when the exercise appears. */
export type Result = { exercise: Exercise; typed: string[]; ms: number; clean: boolean };

const FRESH: LessonProgress = { attempts: 0, clean: 0, passed: false, box: 0, due: null };

export const dayAfter = (now: Date, days: number) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const progressOf = (data: Data, lessonId: string) => data.lessons[lessonId] ?? FRESH;

export function addResults(data: Data, results: Result[]): Data {
  const lessons = { ...data.lessons };
  for (const { exercise, clean } of results) {
    const old = lessons[exercise.lessonId] ?? FRESH;
    lessons[exercise.lessonId] = {
      ...old,
      attempts: old.attempts + 1,
      clean: old.clean + (clean ? 1 : 0),
    };
  }
  return { ...data, lessons };
}

const moveTo = (data: Data, id: string, box: number, now: Date): Data => ({
  ...data,
  lessons: { ...data.lessons, [id]: { ...progressOf(data, id), passed: true, box, due: dayAfter(now, DAYS[box]!) } },
});

/** The time for a round, without the breaks between its exercises. */
export const timeOf = (results: Result[]) => results.reduce((sum, r) => sum + r.ms, 0);

export function finishLesson(data: Data, lessonId: string, results: Result[], now: Date) {
  const next = addResults(data, results);
  const passed = results.filter((r) => r.clean).length >= cleanToPass(results.length);
  if (!passed) return { data: next, passed };
  const old = progressOf(next, lessonId);
  next.lessons[lessonId] = { ...old, fastestMs: Math.min(old.fastestMs ?? Infinity, timeOf(results)) };
  // Passing again does not push back a review that is already scheduled.
  return { data: old.passed ? next : moveTo(next, lessonId, 1, now), passed };
}

export function finishReview(data: Data, results: Result[], now: Date): Data {
  let next = addResults(data, results);
  for (const id of new Set(results.map((r) => r.exercise.lessonId))) {
    const allClean = results.every((r) => r.exercise.lessonId !== id || r.clean);
    next = moveTo(next, id, allClean ? Math.min(progressOf(next, id).box + 1, 4) : 0, now);
  }
  return next;
}

export const dueLessons = (data: Data, now: Date) =>
  Object.keys(data.lessons).filter((id) => {
    const { passed, due } = data.lessons[id]!;
    return passed && due !== null && due <= dayAfter(now, 0);
  });

export const shuffle = <T>(list: readonly T[], random = Math.random): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};

/** A command does the same wherever the cursor is and whichever lesson it is in, so one exercise for it is enough. */
export const once = (list: Exercise[]): Exercise[] => [
  ...new Map(list.map((d) => [d.goal.kind === "command" ? `${d.keys} ${d.goal.name}` : d, d])).values(),
];

/** Up to 20 exercises and at most four from a lesson, taking the due lessons in turn. */
export function reviewExercises(lessonIds: string[], exercises: Exercise[], random = Math.random): Exercise[] {
  const piles = shuffle(lessonIds, random)
    .slice(0, 20)
    .map((id) =>
      shuffle(
        exercises.filter((d) => d.lessonId === id),
        random,
      ),
    );
  return once([0, 1, 2, 3].flatMap((turn) => piles.flatMap((pile) => pile[turn] ?? []))).slice(0, 20);
}

// Keeps the app's first name, because a new key would lose the progress saved under this one.
const KEY = "vimmonkey.v1";
const empty = (): Data => ({ lessons: {}, runs: [] });
const isData = (value: unknown): value is Data =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Data).lessons === "object" &&
  (value as Data).lessons !== null &&
  Array.isArray((value as Data).runs);

export function load(storage: Storage): Data {
  const raw = storage.getItem(KEY);
  if (raw === null) return empty();
  try {
    const data: unknown = JSON.parse(raw);
    if (isData(data)) return data;
  } catch {
    // Handled below, the same way as data in the wrong shape.
  }
  storage.setItem(`${KEY}.backup`, raw);
  return empty();
}

export const save = (storage: Storage, data: Data) => storage.setItem(KEY, JSON.stringify(data));
