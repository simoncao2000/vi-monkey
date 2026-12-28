import drillsJson from "../data/drills.json" with { type: "json" };
import type { Drill } from "../lessons/types.ts";
import { load, save, type Data } from "./progress.ts";

export const drills = drillsJson as Drill[];

let data = load(localStorage);
export const getData = () => data;
export const setData = (next: Data) => {
  data = next;
  save(localStorage, data);
};
