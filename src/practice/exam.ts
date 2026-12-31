import type { Data, Result } from "./progress.ts";

export const keyLimit = (par: number) => par + Math.max(2, Math.ceil(par / 2));

export function finishExam(data: Data, id: string, results: Result[]) {
  const right = results.filter((result) => result.clean).length;
  const best = Math.max(right, data.exams?.[id] ?? 0);
  return { right, data: { ...data, exams: { ...data.exams, [id]: best } } };
}
