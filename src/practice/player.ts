import { createEditor } from "../vim/editor.ts";
import { commandNamed, createWay } from "../vim/commands.ts";
import { reached } from "../vim/goals.ts";
import { tokens } from "../keys.ts";
import { lessonById } from "../lessons/index.ts";
import type { Drill } from "../lessons/types.ts";
import { getSettings } from "../settings.ts";
import { recordingId } from "../terminal/recording.ts";
import { createDimmer } from "./dim.ts";
import { judge } from "./judge.ts";
import { createLive, runsNow } from "./live.ts";
import { createPause } from "./pause.ts";
import { createPlayerView } from "./player-view.ts";
import type { Result } from "./progress.ts";
import { addShortcuts } from "./shortcuts.ts";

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

/** One go at a drill. A reset begins another one. */
type Attempt = {
  drill: Drill;
  phase: "waiting" | "typing" | "solved";
  pressed: string[];
  /** The keys in the slots: all of them, except wrong ones in a drill on a command. */
  kept: string[];
  inserting: boolean;
  /** The way through the exercise, when a program runs it. */
  way?: ReturnType<typeof createWay>;
};

const BLOCKED = {
  arrow: "Arrow keys are off here. Use h j k l.",
  mouse: "The mouse is off here. Move with the keyboard.",
};

const ELSEWHERE = "Those are the keys, but not in this place. Press esc and try again, or reset the exercise.";
const STARTING = "Starting. Your keys follow in a moment.";

/** The way to solve this drill in a program, if one can run it now. */
function wayThrough({ goal, only, keys, lessonId }: Drill, id: string | undefined) {
  if (!id || goal.kind !== "command" || !runsNow(id)) return;
  return createWay(lessonById.get(lessonId)!.panel ?? "main", goal.name, only && keys);
}

/** Runs one exercise after the other: takes the keys, says how it goes, and tells the page when each is solved. */
export function createPlayer(options: Options) {
  const { signal, heading, restartLabel } = options;
  const dimmer = createDimmer(signal);
  const pause = createPause();
  const view = createPlayerView({ heading, restartLabel, onRestart: restart, onReset: reset, onHint: showHint });
  const { root, message, box, stage } = view;

  let now: Attempt;
  /** What counts over all attempts at a drill. */
  let turn = { helped: false, retried: false, startedAt: 0 };
  /** Says that the right keys did nothing. */
  let elsewhere = 0;

  const live = createLive(
    {
      draw(picture) {
        view.screen.draw(picture);
        if (message.textContent === STARTING) message.textContent = "";
      },
      ran,
      // Without the program, the exercise starts again, with recorded screens if it has to.
      ended: () => now.phase !== "solved" && reset(),
    },
    signal,
  );
  const editor = createEditor(box, {
    onKey,
    onStep,
    onChange,
    onBlocked: (what) => (message.textContent = BLOCKED[what]),
    onFocus(focused) {
      root.classList.toggle("away", !focused);
      if (focused) options.onEnter?.();
      else dimmer.stop();
    },
  });

  const drawSlots = () => {
    const { drill, kept, pressed } = now;
    const answer = turn.helped ? tokens(drill.keys) : [];
    view.slots.draw({ kept, pressed: pressed.length, par: drill.par, answer });
  };

  function start(drill: Drill, enter = true) {
    clearTimeout(elsewhere);
    const id = recordingId(drill);
    const way = enter ? wayThrough(drill, id) : undefined;
    now = { drill, phase: "waiting", pressed: [], kept: [], inserting: false, way };
    view.showDrill(drill);
    if (!way)
      live.warmUp(id, () => {
        // The recorded screen looks the same, so between two commands the program can take its place.
        const idle = now.phase !== "solved" && now.kept.length === 0 && !root.classList.contains("away");
        if (enter && now.drill === drill && idle) reset();
      });
    // A program that runs already shows its next screen at once.
    if (!way || !live.ready()) view.showAfter(drill, "");
    if (way) live.start(id!);
    else live.stop();
    editor.load(drill, lessonById.get(drill.lessonId), way && { press: pressLive, holding: way.holding });
    view.showMode(drill, "normal");
    drawSlots();
    if (enter) editor.focus();
  }

  function onKey(token: string) {
    if (now.phase === "solved") return;
    if (now.phase === "waiting") {
      now.phase = "typing";
      options.onFirstKey?.();
    }
    dimmer.start();
    now.pressed.push(token);
    now.kept.push(token);
    message.textContent = "";
    drawSlots();
  }

  /** A key in a recorded exercise. */
  function onStep(right: boolean, soFar: string, tried: string) {
    const { drill, phase, kept } = now;
    if (phase !== "typing") return;
    if (!right)
      message.textContent =
        soFar !== "" && !drill.keys.startsWith("tmux")
          ? "Not that key. Go on from here, or press esc to begin again."
          : "Not that key. This is a recording, so only the right keys work.";
    // A wrong key shows what it opens too. Without a picture of that, the screen stays with the right keys.
    view.showAfter(drill, ...(right ? [] : [tried]), soFar, "");
    kept.length = tokens(soFar).length;
    drawSlots();
  }

  /** A key in an exercise that a program runs. */
  function pressLive(token: string) {
    if (now.phase !== "typing") return true;
    const { right, done } = now.way!.press(token);
    now.kept = right;
    clearTimeout(elsewhere);
    // Such as in insert mode, or in a window that another key opened.
    if (done) elsewhere = window.setTimeout(() => live.ready() && (message.textContent = ELSEWHERE), 1000);
    // Most of the time a program waits already.
    window.setTimeout(() => {
      if (now.way && now.phase === "typing" && !live.ready() && !message.textContent) message.textContent = STARTING;
    }, 500);
    drawSlots();
    live.press(token);
    return true;
  }

  /** The program ran the command with this id. */
  function ran(id: string) {
    const { drill, phase, way } = now;
    if (phase !== "typing") return;
    const name = commandNamed(id);
    if (way?.ids.includes(id)) solve(name);
    else if (name && drill.goal.kind === "command")
      message.textContent =
        name === drill.goal.name ? "That works too, but this one asks for other keys" : `That key is for: ${name}`;
  }

  /** The text, the cursor or the mode changed. */
  function onChange() {
    const { drill, pressed, kept, inserting } = now;
    const found = editor.snapshot();
    view.showMode(drill, found.mode);
    // The two keys of "jk" count as the one that they stand for.
    if (inserting && found.mode !== "insert" && pressed.slice(-2).join("") === getSettings().esc) {
      for (const keys of [pressed, kept]) keys.splice(-2, 2, "<Esc>");
      drawSlots();
    }
    now.inserting = found.mode === "insert";
    if (now.phase !== "typing") return;
    if (reached(drill.goal, found)) solve(found.command ?? undefined);
    else if (found.command) message.textContent = `That key is for: ${found.command}`;
  }

  function solve(command?: string) {
    const { drill, pressed, way } = now;
    clearTimeout(elsewhere);
    now.phase = "solved";
    const { clean, text } = judge(pressed.length, drill.par, turn);
    const result = { drill, typed: pressed, ms: performance.now() - turn.startedAt, clean };
    root.dataset.result = clean ? "clean" : "solved";
    message.textContent = command ? `${text}: ${command}` : text;
    const look = recordingId(drill) ? options.look : undefined;
    // The command may have other keys than the recorded ones.
    if (look && !way) view.showAfter(drill, drill.keys);
    pause.start(look ?? options.pause, () => options.onSolved(result), look !== undefined);
  }

  function restart() {
    if (options.onRestart) options.onRestart();
    else if (now.phase === "solved") pause.skip();
    else reset();
  }

  /** Also takes back a drill that was just solved, before the next one comes. */
  function reset() {
    pause.stop();
    // Seeing the drill again is a second try, so it can no longer be clean.
    if (now.pressed.length > 0) turn.retried = true;
    start(now.drill);
  }

  function showHint() {
    if (now.phase === "solved") return;
    turn.helped = true;
    // Keys that lead elsewhere would leave no room for the right ones.
    if (!now.drill.keys.startsWith(now.kept.join(""))) start(now.drill);
    drawSlots();
    editor.focus();
  }

  // A solved drill must not react to keys that were already on their way. This runs before the editor's own listener.
  stage.addEventListener(
    "keydown",
    (e) => {
      if (now.phase !== "solved") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      pause.skipWith(e);
    },
    true,
  );
  addShortcuts({ root, stage, restart, showHint, focus: editor.focus }, signal);
  signal.addEventListener("abort", () => {
    pause.stop();
    clearTimeout(elsewhere);
    live.stop();
    editor.destroy();
  });

  return {
    root,
    status: view.status,
    /** Shows a drill behind the door. */
    preview(first: Drill) {
      root.classList.add("shut", "away");
      box.inert = true;
      stage.append(options.door!);
      start(first, false);
    },
    /** The same drill from its start, and not as another try. */
    reload: () => start(now.drill),
    play(next: Drill) {
      turn = { helped: false, retried: false, startedAt: performance.now() };
      root.classList.remove("shut");
      box.inert = false;
      options.door?.remove();
      start(next);
    },
    stop() {
      live.stop();
      now.phase = "solved";
      pause.stop();
      clearTimeout(elsewhere);
    },
  };
}
