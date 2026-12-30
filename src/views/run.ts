import { el } from "../dom.ts";
import { courses, lessons } from "../lessons/index.ts";
import { power } from "../lessons/7-power.ts";
import { tmux } from "../lessons/9-tmux.ts";
import { createPlayer } from "../practice/player.ts";
import { addResults, once, shuffle, type Result } from "../practice/progress.ts";
import { drills, getData, setData } from "../practice/store.ts";
import { drawTheme } from "../settings.ts";
import { runResults } from "./run-results.ts";

const GROUPS: Record<string, string[]> = {
  basics: ["First steps", "Into insert mode"],
  motions: ["Along the line", "Between lines"],
  operators: ["Operators"],
  search: ["Search"],
  objects: ["Brackets", "Quotes", "Words as objects", "Paragraphs", "All text objects"],
  visual: ["Visual mode"],
  power: power.map((l) => l.section),
  lazyvim: courses.lazyvim.map((l) => l.section),
  tmux: tmux.map((l) => l.section),
};
const LENGTHS = [30, 60];
const choice = { group: "basics", seconds: 30 };

const pool = () => {
  const ids = new Set(lessons.filter((l) => GROUPS[choice.group]!.includes(l.section)).map((l) => l.id));
  return once(drills.filter((d) => ids.has(d.lessonId)));
};

/** Keeps the results. Returns the most solved in an earlier run of the same kind, if there was one. */
function saveRun(results: Result[]) {
  const { group, seconds } = choice;
  const same = getData().runs.filter((r) => r.group === group && r.seconds === seconds);
  if (results.length > 0) {
    const saved = addResults(getData(), results);
    const clean = results.filter((r) => r.clean).length;
    const latest = { at: new Date().toISOString(), seconds, group, solved: results.length, clean };
    setData({ ...saved, runs: [...saved.runs, latest].slice(-50) });
  }
  return same.length > 0 ? Math.max(...same.map((r) => r.solved)) : undefined;
}

/** A timed run: as many exercises as fit in the time. */
export function run(root: HTMLElement, outer: AbortSignal) {
  // Every new run gets fresh listeners, and leaving the page ends the current one.
  let current = new AbortController();
  outer.addEventListener("abort", () => current.abort());

  const option = (text: string, on: boolean, select: () => void) =>
    el(
      "button",
      {
        type: "button",
        "aria-pressed": String(on),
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
        { role: "group", "aria-label": "Exercises" },
        ...Object.keys(GROUPS).map((g) => option(g, choice.group === g, () => (choice.group = g))),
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
    const best = saveRun(results);
    const again = el("button", { type: "button", class: "button", "data-primary": true, onclick: arm }, "run again");
    root.replaceChildren(modeBar(), runResults(results, choice.seconds, best, again));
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
