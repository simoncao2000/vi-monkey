import { el, seconds } from "../dom.ts";
import { lessons } from "../lessons/index.ts";
import { dayAfter, progressOf } from "../practice/progress.ts";
import { getData } from "../practice/store.ts";

const short = (date: Date) => date.toLocaleDateString("en", { month: "short", day: "numeric" });
const table = (caption: string, heads: string[], rows: string[][]) =>
  el(
    "div",
    { class: "scroll" },
    el(
      "table",
      {},
      el("caption", {}, caption),
      el("thead", {}, el("tr", {}, ...heads.map((h) => el("th", { scope: "col" }, h)))),
      el(
        "tbody",
        {},
        ...rows.map(([first, ...rest]) =>
          el(
            "tr",
            {},
            el("th", { scope: "row" }, first!),
            ...rest.map((c, i) => el("td", { "data-head": heads[i + 1] }, c)),
          ),
        ),
      ),
    ),
  );

export function stats(root: HTMLElement) {
  const data = getData();
  const today = dayAfter(new Date(), 0);
  const practised = lessons
    .map((l) => ({ title: l.title, ...progressOf(data, l.id) }))
    .filter((l) => l.attempts > 0)
    .toSorted((a, b) => a.clean / a.attempts - b.clean / b.attempts);

  if (practised.length === 0) {
    root.append(
      el(
        "section",
        { class: "summary" },
        el("h1", {}, "No stats yet"),
        el("p", {}, "Finish a lesson or a run and your clean rate and best times show up here."),
        el("div", { class: "actions" }, el("a", { class: "button", href: "/" }, "choose a lesson")),
      ),
    );
    return;
  }
  root.append(
    el(
      "section",
      { class: "stats" },
      el("h1", {}, "Stats"),
      table(
        "Lessons, weakest first",
        ["lesson", "exercises", "clean", "best time", "next review"],
        practised.map((l) => [
          l.title,
          String(l.attempts),
          `${Math.round((100 * l.clean) / l.attempts)}%`,
          l.fastestMs === undefined ? "none yet" : seconds(l.fastestMs),
          l.due === null ? "not passed" : l.due <= today ? "today" : short(new Date(`${l.due}T00:00`)),
        ]),
      ),
      data.runs.length > 0 &&
        table(
          "Latest runs",
          ["group", "length", "exercises per minute", "clean", "date"],
          data.runs
            .slice(-10)
            .toReversed()
            .map((r) => [
              r.group,
              `${r.seconds}s`,
              String(Math.round((r.solved * 60) / r.seconds)),
              `${Math.round((100 * r.clean) / r.solved)}%`,
              short(new Date(r.at)),
            ]),
        ),
      el("p", { class: "note" }, "Saved in this browser only. Clearing its data also clears your progress."),
    ),
  );
}
