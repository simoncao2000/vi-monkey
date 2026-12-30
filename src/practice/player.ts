import { el } from "../dom.ts";
import { createEditor } from "../vim/editor.ts";
import { commandNamed, createWay } from "../vim/commands.ts";
import { reached, type Mode } from "../vim/goals.ts";
import { isModifier, tokens } from "../keys.ts";
import { lessonById } from "../lessons/index.ts";
import type { Drill, Panel } from "../lessons/types.ts";
import { getSettings } from "../settings.ts";
import { createLive, runsNow } from "./live.ts";
import type { Result } from "./progress.ts";
import { createDimmer } from "./dim.ts";
import { createSlots } from "./slots.ts";
import { createScreen, recordingId, screenAfter } from "../terminal/recording.ts";

type Options = {
  /** How long the solved state stays before the next drill. Keys pressed meanwhile are ignored. */
  pause: number;
  /**
   * How long to show what a LazyVim or tmux command did. Any key moves on sooner. Left out, the next drill follows at
   * once.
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

const ELSEWHERE = "Those are the keys, but not in this place. Press esc and try again, or reset the exercise.";
const STARTING = "Starting. Your keys follow in a moment.";

export function createPlayer(options: Options) {
  const { signal } = options;
  const dimmer = createDimmer(signal);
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
  const resetButton = el("button", {
    type: "button",
    class: "reset quiet",
    title: "reset this exercise",
    "aria-label": "reset this exercise",
    onclick: () => reset(),
  });
  resetButton.innerHTML =
    '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3.8V8h4.2M4 8a6.3 6.3 0 1 1-.2 3.4"/></svg>';
  const hintButton = el(
    "button",
    { type: "button", class: "quiet", onclick: () => showHint() },
    "hints",
    el("kbd", {}, "ctrl+/"),
  );
  const stage = el("div", { class: "stage" }, box, recording, resume);
  const root = el(
    "section",
    { class: "drill" },
    el("div", { class: "drill-top" }, status, resetButton),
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
  let inserting = false;
  let phase: "waiting" | "typing" | "solved" = "waiting";
  let timer = 0;
  let solvedAt = 0;
  let moveOn: (() => void) | null = null;
  /** The way through the exercise, when a program runs it. */
  let way: ReturnType<typeof createWay> | undefined;
  const live = createLive(
    {
      draw(picture) {
        screen.draw(picture);
        if (message.textContent === STARTING) message.textContent = "";
      },
      ran(id) {
        if (phase !== "typing") return;
        const name = commandNamed(id);
        if (way?.ids.includes(id)) solve(name);
        else if (name && drill.goal.kind === "command")
          message.textContent =
            name === drill.goal.name ? "That works too, but this one asks for other keys" : `That key is for: ${name}`;
      },
      // Without the program, the exercise starts again, with recorded screens if it has to.
      ended: () => phase !== "solved" && reset(),
    },
    signal,
  );
  /** Shows the first of these keys that has a recording. */
  const showAfter = (...typed: string[]) => {
    const id = recordingId(drill);
    if (id) screen.draw(typed.map((keys) => screenAfter(id, keys)).find((n) => n !== undefined)!);
  };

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
        options.onFirstKey?.();
      }
      dimmer.start();
      pressed.push(token);
      kept.push(token);
      message.textContent = "";
      drawSlots();
    },
    onStep(right, soFar, tried) {
      if (phase !== "typing") return;
      if (!right)
        message.textContent =
          soFar !== "" && !drill.keys.startsWith("tmux")
            ? "Not that key. Go on from here, or press esc to begin again."
            : "Not that key. This is a recording, so only the right keys work.";
      // A wrong key shows what it opens too. Without a picture of that, the screen stays with the right keys.
      showAfter(...(right ? [] : [tried]), soFar, "");
      kept.length = tokens(soFar).length;
      drawSlots();
    },
    onChange() {
      const now = editor.snapshot();
      showMode(now.mode);
      // The two keys of "jk" count as the one that they stand for.
      if (inserting && now.mode !== "insert" && pressed.slice(-2).join("") === getSettings().esc) {
        for (const keys of [pressed, kept]) keys.splice(-2, 2, "<Esc>");
        drawSlots();
      }
      inserting = now.mode === "insert";
      if (phase !== "typing") return;
      if (!reached(drill.goal, now)) {
        if (now.command) message.textContent = `That key is for: ${now.command}`;
        return;
      }
      solve(now.command ?? undefined);
    },
    onBlocked: (what) => (message.textContent = BLOCKED[what]),
    onFocus(focused) {
      root.classList.toggle("away", !focused);
      if (focused) options.onEnter?.();
      else dimmer.stop();
    },
  });

  function solve(command?: string) {
    clearTimeout(timer);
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
    if (command) message.textContent += `: ${command}`;
    const look = recordingId(drill) ? options.look : undefined;
    // The command may have other keys than the recorded ones.
    if (look && !way) showAfter(drill.keys);
    const next = () => {
      clearTimeout(timer);
      moveOn = null;
      options.onSolved(result);
    };
    timer = window.setTimeout(next, look ?? options.pause);
    solvedAt = performance.now();
    if (look) moveOn = next;
  }

  // A solved drill must not react to keys that were already on their way. This runs before the editor's own listener.
  stage.addEventListener(
    "keydown",
    (e) => {
      if (phase !== "solved") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!moveOn || isModifier(e)) return;
      // Not at once, so a key pressed by accident does not hide what opened.
      if (!e.repeat && performance.now() - solvedAt > 300) moveOn();
    },
    true,
  );

  function start(next: Drill, enter = true) {
    drill = next;
    pressed = [];
    kept = [];
    inserting = false;
    phase = "waiting";
    delete root.dataset.result;
    message.textContent = "";
    prompt.textContent = drill.prompt;
    root.classList.toggle("recorded", recordingId(drill) !== undefined);
    const id = recordingId(drill);
    const { panel = "main" } = lessonById.get(drill.lessonId)!;
    way = undefined;
    if (enter && id && runsNow(id) && drill.goal.kind === "command")
      way = createWay(panel, drill.goal.name, drill.only && drill.keys);
    else
      live.warmUp(id, () => {
        // The recorded screen looks the same, so between two commands the program can take its place.
        const idle = phase !== "solved" && kept.length === 0 && !root.classList.contains("away");
        if (enter && drill === next && idle) reset();
      });
    // A program that runs already shows its next screen at once.
    if (!way || !live.ready()) showAfter("");
    if (way) live.start(id!);
    else live.stop();
    editor.load(drill, lessonById.get(drill.lessonId), way && { press: pressLive, holding: way.holding });
    showMode("normal");
    drawSlots();
    if (enter) editor.focus();
  }
  function pressLive(token: string) {
    if (phase !== "typing") return true;
    const { right, done } = way!.press(token);
    kept = right;
    clearTimeout(timer);
    // Such as in insert mode, or in a window that another key opened.
    if (done) timer = window.setTimeout(() => live.ready() && (message.textContent = ELSEWHERE), 1000);
    // Most of the time a program waits already.
    window.setTimeout(() => {
      if (way && phase === "typing" && !live.ready() && !message.textContent) message.textContent = STARTING;
    }, 500);
    drawSlots();
    live.press(token);
    return true;
  }
  function restart() {
    if (options.onRestart) return options.onRestart();
    if (phase === "solved") return moveOn?.();
    reset();
  }
  /** Also takes back a drill that was just solved, before the next one comes. */
  function reset() {
    clearTimeout(timer);
    moveOn = null;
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
      // The search box of the chapters list takes text of its own.
      if (e.target instanceof HTMLInputElement) return;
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
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    live.stop();
    editor.destroy();
  });

  return {
    root,
    status,
    /** Shows a drill behind the door. */
    preview(first: Drill) {
      root.classList.add("shut", "away");
      box.inert = true;
      stage.append(options.door!);
      start(first, false);
    },
    /** The same drill from its start, and not as another try. */
    reload: () => start(drill),
    play(next: Drill) {
      helped = false;
      retried = false;
      startedAt = performance.now();
      root.classList.remove("shut");
      box.inert = false;
      options.door?.remove();
      start(next);
    },
    stop() {
      live.stop();
      phase = "solved";
      moveOn = null;
      clearTimeout(timer);
    },
  };
}
