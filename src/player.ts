import { el } from "./dom.ts";
import { createEditor, isModifier, reached, tokenOf, type Mode } from "./editor.ts";
import { label, tokens } from "./keys.ts";
import { lessonById } from "./lessons/index.ts";
import type { Drill, Panel } from "./lessons/types.ts";
import type { Result } from "./progress.ts";
import { openLive, type Live } from "./live.ts";
import { createScreen, recordingId, recordingOf } from "./recording.ts";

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
  signal: AbortSignal;
};

const MODES: Record<Mode, string> = { normal: "normal", insert: "insert", visual: "visual", line: "visual line", block: "visual block" };
const PANELS: Record<Panel, string> = { tree: "file tree", picker: "search window", menu: "completion menu", tmux: "tmux", copy: "copy mode" };
const BLOCKED = {
  arrow: "Arrow keys are off here. Use h j k l.",
  mouse: "The mouse is off here. Move with the keyboard.",
};

export function createPlayer(options: Options) {
  const { signal } = options;
  const status = el("p", { class: "status" });
  const prompt = el("h1", { class: "prompt" });
  const slots = el("ol", { class: "slots", "aria-hidden": "true" });
  const count = el("p", { class: "count" });
  const mode = el("p", { class: "mode" });
  const message = el("p", { class: "message", role: "status" });
  const box = el("div", { class: "editor" });
  // Covers the editor in drills on LazyVim commands. The editor still takes the keys.
  const screen = createScreen();
  const recording = el("div", { class: "recording" }, screen.root);
  const resume = el("p", { class: "resume", "aria-hidden": "true" }, "Click or press any key to continue");
  const restartButton = el("button", { type: "button", class: "quiet", onclick: () => restart() }, options.restartLabel ?? "start over", el("kbd", {}, "ctrl+enter"));
  const hintButton = el("button", { type: "button", class: "quiet", onclick: () => showHint() }, "show keys", el("kbd", {}, "ctrl+/"));
  const stage = el("div", { class: "stage" }, box, recording, resume);
  const root = el(
    "section", { class: "drill" },
    status, prompt,
    stage,
    el("div", { class: "typed" }, slots, count, mode),
    message,
    el("div", { class: "controls" }, restartButton, hintButton),
  );

  let drill: Drill;
  let pressed: string[] = [];
  let startedAt = 0;
  let helped = false;
  let retried = false;
  let phase: "waiting" | "typing" | "solved" = "waiting";
  let timer = 0;
  let solvedAt = 0;
  let moveOn: (() => void) | null = null;
  let live: Live | null = null;
  /** LazyVim takes seconds to start, so the next drill's is started during this one. */
  let ahead: { id: string; live: Live | null } | null = null;

  const showMode = (name: Mode) => {
    const { panel } = lessonById.get(drill.lessonId)!;
    // On a LazyVim screen the bar at the bottom shows the mode.
    mode.textContent = panel ? PANELS[panel] : recordingId(drill) ? "" : MODES[name];
  };

  const drawSlots = () => {
    const total = Math.max(drill.par, pressed.length);
    const answer = helped ? tokens(drill.keys) : [];
    slots.replaceChildren(
      ...Array.from({ length: total }, (_, i) => {
        const key = pressed[i];
        const over = i >= drill.par;
        const text = key !== undefined ? label(key) : (answer[i] !== undefined ? label(answer[i]) : "");
        return el("li", { class: key !== undefined ? (over ? "over" : "hit") : answer[i] !== undefined ? "hint" : "open" }, text);
      }),
    );
    const current = slots.children[Math.min(pressed.length, total - 1)] as HTMLElement;
    slots.scrollLeft = current.offsetLeft - slots.offsetLeft - slots.clientWidth / 2;
    count.textContent = `${pressed.length} / ${drill.par} keys`;
    count.classList.toggle("over", pressed.length > drill.par);
  };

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
      live?.press(token);
      message.textContent = "";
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
      message.textContent = clean ? "Clean" : over > 0 ? `Solved, ${over} over par` : helped ? "Solved with the keys shown" : "Solved on another try";
      if (now.command) message.textContent += `: ${now.command}`;
      const id = options.look ? recordingId(drill) : undefined;
      if (id && !live?.screen()) screen.drawRecorded(recordingOf(id)![1]);
      if (live?.screen()) message.textContent += ". Keep typing to try it out.";
      const next = () => {
        clearTimeout(timer);
        moveOn = null;
        options.onSolved(result);
      };
      timer = window.setTimeout(next, id ? options.look : options.pause);
      solvedAt = performance.now();
      if (id) {
        moveOn = next;
        if (live?.screen()) setRestart("next drill");
      }
    },
    onBlocked: (what) => (message.textContent = BLOCKED[what]),
    onFocus(focused) {
      root.classList.toggle("away", !focused);
      if (!focused) document.body.classList.remove("typing");
    },
  });

  // A solved drill must not react to keys that were already on their way. This runs before the editor's own listener.
  stage.addEventListener("keydown", (e) => {
    if (phase !== "solved") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!moveOn || isModifier(e)) return;
    if (live?.screen()) {
      clearTimeout(timer);
      if (!e.metaKey) live.press(tokenOf(e, true));
    }
    // Not at once, so a key pressed by accident does not hide what opened.
    else if (!e.repeat && performance.now() - solvedAt > 300) moveOn();
  }, true);

  const setRestart = (name: string) => (restartButton.firstChild!.textContent = name);
  const openFor = (id: string | undefined) => (id && options.look ? openLive(id) : null);
  function connect(id: string | undefined) {
    live?.close();
    live = ahead && ahead.id === id ? ahead.live : openFor(id);
    if (ahead?.live !== live) ahead?.live?.close();
    ahead = null;
    if (!live) return;
    const current = live;
    const show = () => {
      const now = current.screen();
      if (now) screen.drawLive(now.rows, now.cursor);
      // It quit, as after space q q. The recording shows what that leaves.
      else if (current.over() && phase === "solved") screen.drawRecorded(recordingOf(id!)![1]);
    };
    current.watch(show);
    show();
  }

  function start(next: Drill) {
    drill = next;
    pressed = [];
    phase = "waiting";
    delete root.dataset.result;
    message.textContent = "";
    prompt.textContent = drill.prompt;
    const id = recordingId(drill);
    root.classList.toggle("recorded", id !== undefined);
    if (id) screen.drawRecorded(recordingOf(id)![0]);
    connect(id);
    setRestart(options.restartLabel ?? "start over");
    editor.load(drill, lessonById.get(drill.lessonId));
    showMode("normal");
    drawSlots();
    editor.focus();
  }
  function restart() {
    if (options.onRestart) return options.onRestart();
    if (phase === "solved") return moveOn?.();
    // Seeing the drill again is a second try, so it can no longer be clean.
    if (pressed.length > 0) retried = true;
    start(drill);
  }
  function hangUp() {
    live?.close();
    ahead?.live?.close();
    live = ahead = null;
  }
  function showHint() {
    if (phase === "solved") return;
    helped = true;
    drawSlots();
    editor.focus();
  }

  document.addEventListener("keydown", (e) => {
    if (!root.isConnected) return;
    if (e.ctrlKey && (e.key === "Enter" || e.key === "/")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Enter") restart();
      else showHint();
      return;
    }
    if (!root.classList.contains("away") || e.metaKey || e.ctrlKey || e.altKey) return;
    // On a focused button or link, Enter, Space and Tab keep their usual job.
    const resumes = document.activeElement === document.body ? e.key !== "Tab" && e.key !== "Shift" : e.key.length === 1 && e.key !== " ";
    if (resumes) {
      e.preventDefault();
      editor.focus();
    }
  }, { capture: true, signal });
  document.addEventListener("mousemove", () => document.body.classList.remove("typing"), { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    document.body.classList.remove("typing");
    hangUp();
    editor.destroy();
  });

  return {
    root,
    status,
    /** `upcoming` is the drill after this one, to get ready for it. */
    play(next: Drill, upcoming?: Drill) {
      helped = false;
      retried = false;
      start(next);
      const id = upcoming && recordingId(upcoming);
      if (id) ahead = { id, live: openFor(id) };
    },
    stop() {
      phase = "solved";
      moveOn = null;
      clearTimeout(timer);
      hangUp();
    },
  };
}
