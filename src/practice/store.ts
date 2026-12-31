import examsJson from "../data/exams.json" with { type: "json" };
import exercisesJson from "../data/exercises.json" with { type: "json" };
import type { Exercise } from "../lessons/types.ts";
import { load, save, type Data } from "./progress.ts";

export const exams = examsJson as Record<string, Exercise[]>;
export const exercises = exercisesJson as Exercise[];

let data = load(localStorage);
export const getData = () => data;
export const setData = (next: Data) => {
  data = next;
  save(localStorage, data);
};
