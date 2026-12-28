import { el } from "../dom.ts";
import { lessonById, lessons } from "../lessons/index.ts";
import { lazyvim } from "../lessons/6-lazyvim.ts";
import { power } from "../lessons/7-power.ts";
import { lazyvimMore } from "../lessons/8-lazyvim-more.ts";
import { tmux } from "../lessons/9-tmux.ts";
import { createPlayer } from "../practice/player.ts";
import { addResults, progressOf, shuffle, type Result } from "../practice/progress.ts";
import { drills, getData, setData } from "../practice/store.ts";
import { drawTheme } from "../settings.ts";
import { solutions } from "./results.ts";

const GROUPS: Record<string, string[]> = {
  basics: ["First steps", "Into insert mode"],
  motions: ["Along the line", "Between lines"],
  operators: ["Operators"],
  search: ["Search"],
  objects: ["Brackets", "Quotes", "Words as objects", "Paragraphs", "All text objects"],
  visual: ["Visual mode"],
  power: power.map((l) => l.section),
  lazyvim: lazyvim.map((l) => l.section),
  "more lazyvim": lazyvimMore.map((l) => l.section),
  tmux: tmux.map((l) => l.section),
};
const LENGTHS = [30, 60];
const choice = { group: "basics", seconds: 30 };

const pool = () => {
  const passed = (id: string) => progressOf(getData(), id).passed;
  const ids = new Set(
    lessons
      .filter((l) => (choice.group === "passed" ? passed(l.id) : GROUPS[choice.group]!.includes(l.section)))
      .map((l) => l.id),
  );
  return drills.filter((d) => ids.has(d.lessonId));
};

export function run(root: HTMLElement, outer: AbortSignal) {
  const anyPassed = lessons.some((l) => progressOf(getData(), l.id).passed);
  if (choice.group === "passed" && !anyPassed) choice.group = "basics";

  // Every new run gets fresh listeners, and leaving the page ends the current one.
  let current = new AbortController();
  outer.addEventListener("abort", () => current.abort());

  const option = (text: string, on: boolean, select: () => void, disabled = false) =>
    el(
      "button",
      {
        type: "button",
        "aria-pressed": String(on),
        disabled,
        title: disabled ? "Pass a lesson first" : undefined,
        onclick: () => {
          select();
          arm();
        },
      },
      text,
    );
  const modeBar = () =>
    el(
      "div",
      { class: "modes" },
      el(
        "div",
        { role: "group", "aria-label": "Drills" },
        ...[...Object.keys(GROUPS), "passed"].map((g) =>
          option(g, choice.group === g, () => (choice.group = g), g === "passed" && !anyPassed),
        ),
      ),
      el(
        "div",
        { role: "group", "aria-label": "Seconds" },
        ...LENGTHS.map((s) => option(String(s), choice.seconds === s, () => (choice.seconds = s))),
      ),
    );

  function arm() {
    current.abort();
    current = new AbortController();
    const { signal } = current;
    const results: Result[] = [];
    let queue: typeof drills = [];
    let tick = 0;
    signal.addEventListener("abort", () => clearInterval(tick));

    const clock = el("strong", {}, String(choice.seconds));
    const note = el("span", {}, "The clock starts with your first key");
    const next = () => {
      if (queue.length === 0) queue = shuffle(pool());
      player.play(queue.pop()!);
    };
    const player = createPlayer({
      pause: 120,
      signal,
      restartLabel: "restart run",
      onRestart: arm,
      onFirstKey() {
        if (tick) return;
        note.remove();
        const endsAt = performance.now() + choice.seconds * 1000;
        tick = window.setInterval(() => {
          const left = endsAt - performance.now();
          clock.textContent = String(Math.max(0, Math.ceil(left / 1000)));
          if (left <= 0) finish(results);
        }, 100);
      },
      onSolved: (r) => (results.push(r), next()),
    });
    player.status.append(clock, " ", note);
    root.replaceChildren(modeBar(), player.root);
    next();
  }

  function finish(results: Result[]) {
    current.abort();
    current = new AbortController();
    drawTheme();
    const { group, seconds } = choice;
    const clean = results.filter((r) => r.clean).length;
    const same = getData().runs.filter((r) => r.group === group && r.seconds === seconds);
    const best = Math.max(0, ...same.map((r) => r.solved));
    const saved = addResults(getData(), results);
    if (results.length > 0) {
      setData({
        ...saved,
        runs: [...saved.runs, { at: new Date().toISOString(), seconds, group, solved: results.length, clean }].slice(
          -50,
        ),
      });
    }
    const extra = results.reduce((sum, r) => sum + Math.max(0, r.typed.length - r.drill.par), 0);
    const perLesson = Map.groupBy(results, (r) => r.drill.lessonId);
    const rows = [...perLesson]
      .map(([id, rs]) => ({
        title: lessonById.get(id)!.title,
        solved: rs.length,
        clean: rs.filter((r) => r.clean).length,
      }))
      .toSorted((a, b) => a.clean / a.solved - b.clean / b.solved);
    const again = el("button", { type: "button", class: "button", "data-primary": true, onclick: arm }, "run again");
    root.replaceChildren(
      modeBar(),
      el(
        "section",
        { class: "summary" },
        el(
          "h1",
          {},
          results.length === 0
            ? "No drills solved this time"
            : same.length > 0 && results.length > best
              ? "New best"
              : "Run finished",
        ),
        results.length > 0 &&
          el(
            "dl",
            { class: "figures" },
            el("dt", {}, "drills per minute"),
            el("dd", {}, String(Math.round((results.length * 60) / seconds))),
            el("dt", {}, "clean"),
            el("dd", {}, `${Math.round((100 * clean) / results.length)}%`),
            el("dt", {}, "keys over par"),
            el("dd", {}, String(extra)),
          ),
        results.length === 0 && el("p", {}, "Try an easier group, or learn its lessons first."),
        el("div", { class: "actions" }, again),
        rows.length > 0 &&
          el(
            "div",
            { class: "scroll" },
            el(
              "table",
              {},
              el("caption", {}, "By lesson, weakest first"),
              el(
                "thead",
                {},
                el(
                  "tr",
                  {},
                  el("th", { scope: "col" }, "lesson"),
                  el("th", { scope: "col" }, "solved"),
                  el("th", { scope: "col" }, "clean"),
                ),
              ),
              el(
                "tbody",
                {},
                ...rows.map((r) =>
                  el(
                    "tr",
                    {},
                    el("th", { scope: "row" }, r.title),
                    el("td", {}, String(r.solved)),
                    el("td", {}, String(r.clean)),
                  ),
                ),
              ),
            ),
          ),
        solutions(results),
      ),
    );
    // Keys still being typed when the clock stops must not press the button.
    window.setTimeout(() => again.isConnected && again.focus(), 600);
    document.addEventListener(
      "keydown",
      (e) => {
        if (!e.ctrlKey || e.key !== "Enter") return;
        e.preventDefault();
        arm();
      },
      { signal: current.signal },
    );
  }

  arm();
}
