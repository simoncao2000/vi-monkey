import { el } from "../dom.ts";
import { lessonById } from "../lessons/index.ts";
import type { Exercise, Panel } from "../lessons/types.ts";
import { createScreen, recordingId, screenAfter } from "../terminal/recording.ts";
import type { Mode } from "../vim/goals.ts";
import { createSlots } from "./slots.ts";

const MODES: Record<Mode, string> = {
  normal: "normal",
  insert: "insert",
  visual: "visual",
  line: "visual line",
  block: "visual block",
};
const PANELS: Record<Panel, string> = {
  tree: "file tree",
  picker: "search window",
  menu: "completion menu",
  tmux: "tmux",
  copy: "copy mode",
};
const RESET_ICON =
  '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3.8V8h4.2M4 8a6.3 6.3 0 1 1-.2 3.4"/></svg>';

type Options = {
  heading?: "h1" | "h2";
  restartLabel?: string;
  onRestart: () => void;
  onReset: () => void;
  onSkip?: () => void;
  onHint: () => void;
};

/** An exercise on the page. It only shows what it is told. The rules are in player.ts. */
export function createPlayerView({ heading = "h1", restartLabel = "start over", ...on }: Options) {
  const status = el("p", { class: "status" });
  const prompt = el(heading, { class: "prompt" });
  const slots = createSlots(!!on.onSkip);
  const mode = el("p", { class: "mode" });
  const message = el("p", { class: "message", role: "status" });
  const box = el("div", { class: "editor" });
  // Covers the editor in exercises on LazyVim commands. The editor still takes the keys.
  const screen = createScreen();
  const recording = el("div", { class: "recording" }, screen.root);
  const resume = el("p", { class: "resume", "aria-hidden": "true" }, "Click or press any key to continue");
  const resetButton = el("button", {
    type: "button",
    class: "reset quiet",
    title: "reset this exercise",
    "aria-label": "reset this exercise",
    onclick: () => on.onReset(),
  });
  resetButton.innerHTML = RESET_ICON;
  const control = (text: string, keys: string, onclick: () => void) =>
    el("button", { type: "button", class: "quiet", onclick }, text, el("kbd", {}, keys));
  const stage = el("div", { class: "stage" }, box, recording, resume);
  const root = el(
    "section",
    { class: "exercise" },
    el("div", { class: "exercise-top" }, status, !on.onSkip && resetButton),
    prompt,
    stage,
    el("div", { class: "typed" }, ...slots.parts, mode),
    message,
    el(
      "div",
      { class: "controls" },
      on.onSkip
        ? el("button", { type: "button", class: "quiet", onclick: on.onSkip }, "skip question")
        : control(restartLabel, "ctrl+enter", () => on.onRestart()),
      !on.onSkip && control("hints", "ctrl+/", () => on.onHint()),
    ),
  );

  return {
    root,
    status,
    message,
    box,
    stage,
    slots,
    screen,
    /** Shows an exercise that nobody has typed in yet. */
    showExercise(exercise: Exercise) {
      delete root.dataset.result;
      message.textContent = "";
      prompt.textContent = exercise.prompt;
      root.classList.toggle("recorded", recordingId(exercise) !== undefined);
    },
    showMode(exercise: Exercise, name: Mode) {
      const { panel } = lessonById.get(exercise.lessonId)!;
      // On a LazyVim screen the bar at the bottom shows the mode.
      mode.textContent = panel ? PANELS[panel] : recordingId(exercise) ? "" : MODES[name];
    },
    /** Shows the first of these keys that has a recording. */
    showAfter(exercise: Exercise, ...typed: string[]) {
      const id = recordingId(exercise);
      if (id) screen.draw(typed.map((keys) => screenAfter(id, keys)).find((n) => n !== undefined)!);
    },
  };
}
