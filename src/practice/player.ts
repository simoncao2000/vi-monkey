import { el } from "../dom.ts";
import { createEditor } from "../vim/editor.ts";
import { reached, type Mode } from "../vim/goals.ts";
import { isModifier, tokenOf, tokens } from "../keys.ts";
import { lessonById } from "../lessons/index.ts";
import type { Drill, Panel } from "../lessons/types.ts";
import type { Result } from "./progress.ts";
import { createSlots } from "./slots.ts";
import { createProgram } from "../terminal/program.ts";
import { createScreen, recordingId, recordingOf } from "../terminal/recording.ts";

type Options = {
  /** How long the solved state stays before the next drill. Keys pressed meanwhile are ignored. */
  pause: number;
  /**
   * How long to show what a LazyVim command opened. While `pnpm dev` runs this is real LazyVim, and any key stays in it.
   * On recorded screens any key moves on. Left out, the next drill follows at once.
   */
  look?: number;
  onFirstKey?: () => void;
  onSolved: (result: Result) => void;
  /** Replaces "restart this drill", for example to restart a timed run. */
  onRestart?: () => void;
  restartLabel?: string;
  /** The prompt is the page's heading, unless the page has one of its own. */
  heading?: "h1" | "h2";
  /** Covers the drill that `preview` shows, until `play`. */
  door?: HTMLElement;
  /** The learner has come to the drill, for the first time or again. */
  onEnter?: () => void;
  signal: AbortSignal;
};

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
const BLOCKED = {
  arrow: "Arrow keys are off here. Use h j k l.",
  mouse: "The mouse is off here. Move with the keyboard.",
};

export function createPlayer(options: Options) {
  const { signal } = options;
  const status = el("p", { class: "status" });
  const prompt = el(options.heading ?? "h1", { class: "prompt" });
  const slots = createSlots();
  const mode = el("p", { class: "mode" });
  const message = el("p", { class: "message", role: "status" });
  const box = el("div", { class: "editor" });
  // Covers the editor in drills on LazyVim commands. The editor still takes the keys.
  const screen = createScreen();
  const recording = el("div", { class: "recording" }, screen.root);
  const resume = el("p", { class: "resume", "aria-hidden": "true" }, "Click or press any key to continue");
  const restartButton = el(
    "button",
    { type: "button", class: "quiet", onclick: () => restart() },
    options.restartLabel ?? "start over",
    el("kbd", {}, "ctrl+enter"),
  );
  const hintButton = el(
    "button",
    { type: "button", class: "quiet", onclick: () => showHint() },
    "show keys",
    el("kbd", {}, "ctrl+/"),
  );
  const stage = el("div", { class: "stage" }, box, recording, resume);
  const root = el(
    "section",
    { class: "drill" },
    status,
    prompt,
    stage,
    el("div", { class: "typed" }, ...slots.parts, mode),
    message,
    el("div", { class: "controls" }, restartButton, hintButton),
  );

  let drill: Drill;
  let pressed: string[] = [];
  /** The keys in the slots: all of them, except wrong ones in a drill on a command. */
  let kept: string[] = [];
  let startedAt = 0;
  let helped = false;
  let retried = false;
  let phase: "waiting" | "typing" | "solved" = "waiting";
  let timer = 0;
  let solvedAt = 0;
  let moveOn: (() => void) | null = null;
  const program = createProgram((live) => {
    const now = live.screen();
    if (now) screen.drawLive(now.rows, now.cursor);
    // It quit, as after space q q. The recording shows what that leaves.
    else if (live.over() && phase === "solved") screen.drawRecorded(recordingOf(recordingId(drill)!)![1]);
  });

  const showMode = (name: Mode) => {
    const { panel } = lessonById.get(drill.lessonId)!;
    // On a LazyVim screen the bar at the bottom shows the mode.
    mode.textContent = panel ? PANELS[panel] : recordingId(drill) ? "" : MODES[name];
  };

  const drawSlots = () =>
    slots.draw({ kept, pressed: pressed.length, par: drill.par, answer: helped ? tokens(drill.keys) : [] });

  const editor = createEditor(box, {
    onKey(token) {
      if (phase === "solved") return;
      if (phase === "waiting") {
        phase = "typing";
        startedAt = performance.now();
        options.onFirstKey?.();
      }
      document.body.classList.add("typing");
      pressed.push(token);
      kept.push(token);
      message.textContent = "";
      drawSlots();
    },
    onStep(token, right, typed) {
      if (phase !== "typing") return;
      // The real program never gets a wrong key, so it cannot end up somewhere else than the drill.
      if (right) program.press(token);
      else
        message.textContent =
          typed > 0 && !drill.keys.startsWith("tmux")
            ? "Not that key. Go on from here, or press esc to begin again."
            : "Not that key";
      kept.length = typed;
      drawSlots();
    },
    onChange() {
      const now = editor.snapshot();
      showMode(now.mode);
      if (phase !== "typing") return;
      if (!reached(drill.goal, now)) {
        if (now.command) message.textContent = `That key is for: ${now.command}`;
        return;
      }
      phase = "solved";
      const clean = !helped && !retried && pressed.length <= drill.par;
      const result = { drill, typed: pressed, ms: performance.now() - startedAt, clean };
      const over = pressed.length - drill.par;
      root.dataset.result = clean ? "clean" : "solved";
      message.textContent = clean
        ? "Clean"
        : over > 0
          ? `Solved, ${over} over par`
          : helped
            ? "Solved with the keys shown"
            : "Solved on another try";
      if (now.command) message.textContent += `: ${now.command}`;
      const id = options.look ? recordingId(drill) : undefined;
      if (id && !program.running()) screen.drawRecorded(recordingOf(id)![1]);
      if (program.running()) message.textContent += ". Keep typing to try it out.";
      const next = () => {
        clearTimeout(timer);
        moveOn = null;
        options.onSolved(result);
      };
      timer = window.setTimeout(next, id ? options.look : options.pause);
      solvedAt = performance.now();
      if (id) {
        moveOn = next;
        if (program.running()) setRestart("next drill");
      }
    },
    onBlocked: (what) => (message.textContent = BLOCKED[what]),
    onFocus(focused) {
      root.classList.toggle("away", !focused);
      if (focused) options.onEnter?.();
      else document.body.classList.remove("typing");
    },
  });

  // A solved drill must not react to keys that were already on their way. This runs before the editor's own listener.
  stage.addEventListener(
    "keydown",
    (e) => {
      if (phase !== "solved") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!moveOn || isModifier(e)) return;
      if (program.running()) {
        clearTimeout(timer);
        if (!e.metaKey) program.press(tokenOf(e, true));
      }
      // Not at once, so a key pressed by accident does not hide what opened.
      else if (!e.repeat && performance.now() - solvedAt > 300) moveOn();
    },
    true,
  );

  const setRestart = (name: string) => (restartButton.firstChild!.textContent = name);
  function start(next: Drill, enter = true) {
    drill = next;
    pressed = [];
    kept = [];
    phase = "waiting";
    delete root.dataset.result;
    message.textContent = "";
    prompt.textContent = drill.prompt;
    const id = recordingId(drill);
    root.classList.toggle("recorded", id !== undefined);
    if (id) screen.drawRecorded(recordingOf(id)![0]);
    if (enter) program.open(options.look ? id : undefined);
    setRestart(options.restartLabel ?? "start over");
    editor.load(drill, lessonById.get(drill.lessonId));
    showMode("normal");
    drawSlots();
    if (enter) editor.focus();
  }
  function restart() {
    if (options.onRestart) return options.onRestart();
    if (phase === "solved") return moveOn?.();
    // Seeing the drill again is a second try, so it can no longer be clean.
    if (pressed.length > 0) retried = true;
    start(drill);
  }
  function showHint() {
    if (phase === "solved") return;
    helped = true;
    // Keys that lead elsewhere would leave no room for the right ones.
    if (!drill.keys.startsWith(kept.join(""))) start(drill);
    drawSlots();
    editor.focus();
  }

  document.addEventListener(
    "keydown",
    (e) => {
      if (!root.isConnected || root.classList.contains("shut")) return;
      if (e.ctrlKey && (e.key === "Enter" || e.key === "/")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === "Enter") restart();
        else showHint();
        return;
      }
      if (!root.classList.contains("away") || e.metaKey || e.ctrlKey || e.altKey) return;
      // On a focused button or link, Enter, Space and Tab keep their usual job.
      const resumes =
        document.activeElement === document.body
          ? e.key !== "Tab" && e.key !== "Shift"
          : e.key.length === 1 && e.key !== " ";
      // While the drill is out of view, the keys are for reading the page.
      const { top, bottom } = stage.getBoundingClientRect();
      if (resumes && bottom > 0 && top < window.innerHeight) {
        e.preventDefault();
        editor.focus();
      }
    },
    { capture: true, signal },
  );
  document.addEventListener("mousemove", () => document.body.classList.remove("typing"), { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    document.body.classList.remove("typing");
    program.close();
    editor.destroy();
  });

  return {
    root,
    status,
    /** Shows a drill behind the door. Real LazyVim does not start yet. */
    preview(first: Drill) {
      root.classList.add("shut", "away");
      box.inert = true;
      stage.append(options.door!);
      start(first, false);
    },
    /** The same drill from its start, and not as another try. */
    reload: () => start(drill),
    /** `upcoming` is the drill after this one, to get ready for it. */
    play(next: Drill, upcoming?: Drill) {
      helped = false;
      retried = false;
      root.classList.remove("shut");
      box.inert = false;
      options.door?.remove();
      start(next);
      const id = upcoming && recordingId(upcoming);
      if (id && options.look) program.prepare(id);
    },
    stop() {
      phase = "solved";
      moveOn = null;
      clearTimeout(timer);
      program.close();
    },
  };
}
