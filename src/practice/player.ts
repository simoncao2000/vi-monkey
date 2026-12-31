import { createEditor } from "../vim/editor.ts";
import { commandNamed, createWay } from "../vim/commands.ts";
import { reached } from "../vim/goals.ts";
import { tokens } from "../keys.ts";
import { lessonById } from "../lessons/index.ts";
import type { Exercise } from "../lessons/types.ts";
import { getSettings } from "../settings.ts";
import { recordingId } from "../terminal/recording.ts";
import { createDimmer } from "./dim.ts";
import { keyLimit } from "./exam.ts";
import { judge } from "./judge.ts";
import { createLive, runsNow } from "./live.ts";
import { createPause } from "./pause.ts";
import { createPlayerView } from "./player-view.ts";
import type { Result } from "./progress.ts";
import { addShortcuts } from "./shortcuts.ts";

type Options = {
  /** How long the solved state stays before the next exercise. Keys pressed meanwhile are ignored. */
  pause: number;
  /** How long to show what a LazyVim or tmux command did. Any key moves on sooner. */
  look?: number;
  exam?: boolean;
  onFirstKey?: () => void;
  onSolved: (result: Result) => void;
  onRestart?: () => void;
  restartLabel?: string;
  heading?: "h1" | "h2";
  door?: HTMLElement;
  onEnter?: () => void;
  signal: AbortSignal;
};

type Attempt = {
  exercise: Exercise;
  phase: "waiting" | "typing" | "solved";
  pressed: string[];
  kept: string[];
  inserting: boolean;
  way?: ReturnType<typeof createWay>;
};

const BLOCKED = {
  arrow: "Arrow keys are off here. Use h j k l.",
  mouse: "The mouse is off here. Move with the keyboard.",
};
const ELSEWHERE = "Those are the keys, but not in this place. Press esc and try again, or reset the exercise.";
const STARTING = "Starting. Your keys follow in a moment.";

const atLimit = (exam: boolean | undefined, { exercise, pressed }: Attempt) =>
  !!exam && pressed.length >= keyLimit(exercise.par);

const verdict = (
  exam: boolean | undefined,
  { exercise, pressed }: Attempt,
  turn: { helped: boolean; retried: boolean },
  command?: string,
): [boolean, string] => {
  const { clean, text } = exam ? { clean: true, text: "Right" } : judge(pressed.length, exercise.par, turn);
  return [clean, command ? `${text}: ${command}` : text];
};

/** The way to solve this exercise in a program, if one can run it now. */
function wayThrough({ goal, only, keys, lessonId }: Exercise, id: string | undefined) {
  if (!id || goal.kind !== "command" || !runsNow(id)) return;
  return createWay(lessonById.get(lessonId)!.panel ?? "main", goal.name, only && keys);
}

/** Runs one exercise after the other: takes the keys, says how it goes, and tells the page when each is solved. */
export function createPlayer(options: Options) {
  const { signal, exam } = options;
  const dimmer = createDimmer(signal);
  const pause = createPause();
  const view = createPlayerView({
    ...options,
    onRestart: restart,
    onReset: reset,
    onHint: showHint,
    onSkip: exam ? () => finish(false, "Skipped") : undefined,
  });
  const { root, message, box, stage } = view;

  let now: Attempt;
  let turn = { helped: false, retried: false, startedAt: 0 };
  let elsewhere = 0;

  const live = createLive(
    {
      draw(picture) {
        view.screen.draw(picture);
        if (message.textContent === STARTING) message.textContent = "";
      },
      ran,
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
    const { exercise, kept, pressed } = now;
    const par = exam ? keyLimit(exercise.par) : exercise.par;
    view.slots.draw({ kept, pressed: pressed.length, par, answer: turn.helped ? tokens(exercise.keys) : [] });
  };

  function start(exercise: Exercise, enter = true) {
    clearTimeout(elsewhere);
    const id = recordingId(exercise);
    const way = enter ? wayThrough(exercise, id) : undefined;
    now = { exercise, phase: "waiting", pressed: [], kept: [], inserting: false, way };
    view.showExercise(exercise);
    if (!way)
      live.warmUp(id, () => {
        const count = exam ? now.pressed.length : now.kept.length;
        if (
          enter &&
          now.exercise === exercise &&
          now.phase !== "solved" &&
          count === 0 &&
          !root.classList.contains("away")
        )
          reset();
      });
    if (!way || !live.ready()) view.showAfter(exercise, "");
    if (way) live.start(id!);
    else live.stop();
    editor.load(exercise, lessonById.get(exercise.lessonId), way && { press: pressLive, holding: way.holding });
    view.showMode(exercise, "normal");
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
    if (atLimit(exam, now)) {
      const attempt = now;
      // Let the editor finish this key. A live command may also be waiting for its program to start.
      window.setTimeout(async () => {
        if (attempt.way) await live.flush().catch(() => {});
        if (!signal.aborted && now === attempt && atLimit(exam, attempt)) finish(false, "Key limit reached");
      });
    }
    now.kept.push(token);
    message.textContent = "";
    drawSlots();
  }

  /** A key in a recorded exercise. */
  function onStep(right: boolean, soFar: string, tried: string) {
    const { exercise, phase, kept } = now;
    if (phase !== "typing") return;
    if (!right)
      message.textContent =
        soFar !== "" && !exercise.keys.startsWith("tmux")
          ? "Not that key. Go on from here, or press esc to begin again."
          : "Not that key. This is a recording, so only the right keys work.";
    view.showAfter(exercise, ...(right ? [] : [tried]), soFar, "");
    kept.length = tokens(soFar).length;
    drawSlots();
  }

  /** A key in an exercise that a program runs. */
  function pressLive(token: string) {
    if (now.phase !== "typing") return true;
    const { right, done } = now.way!.press(token);
    now.kept = right;
    clearTimeout(elsewhere);
    if (done) elsewhere = window.setTimeout(() => live.ready() && (message.textContent = ELSEWHERE), 1000);
    window.setTimeout(() => {
      if (now.way && now.phase === "typing" && !live.ready() && !message.textContent) message.textContent = STARTING;
    }, 500);
    drawSlots();
    live.press(token);
    return true;
  }

  /** The program ran the command with this id. */
  function ran(id: string) {
    const { exercise, phase, way } = now;
    if (phase !== "typing") return;
    const name = commandNamed(id);
    if (way?.ids.includes(id)) finish(...verdict(exam, now, turn, name));
    else if (name && exercise.goal.kind === "command")
      message.textContent =
        name === exercise.goal.name ? "That works too, but this one asks for other keys" : `That key is for: ${name}`;
  }

  /** The text, the cursor or the mode changed. */
  function onChange() {
    const { exercise, pressed, kept, inserting } = now;
    const found = editor.snapshot();
    view.showMode(exercise, found.mode);
    // The two keys of "jk" count as the one that they stand for.
    if (inserting && found.mode !== "insert" && pressed.slice(-2).join("") === getSettings().esc) {
      for (const keys of [pressed, kept]) keys.splice(-2, 2, "<Esc>");
      drawSlots();
    }
    now.inserting = found.mode === "insert";
    if (now.phase !== "typing") return;
    if (reached(exercise.goal, found)) finish(...verdict(exam, now, turn, found.command ?? undefined));
    else if (found.command) message.textContent = `That key is for: ${found.command}`;
  }

  function finish(clean: boolean, text: string) {
    if (now.phase === "solved") return;
    const { exercise, pressed, way } = now;
    clearTimeout(elsewhere);
    now.phase = "solved";
    const result = { exercise, typed: pressed, ms: performance.now() - turn.startedAt, clean };
    root.dataset.result = clean ? "clean" : "solved";
    message.textContent = text;
    const look = recordingId(exercise) ? options.look : undefined;
    if (look && !way) view.showAfter(exercise, exercise.keys);
    pause.start(look ?? options.pause, () => options.onSolved(result), look !== undefined);
  }

  function restart() {
    if (exam) return;
    if (options.onRestart) options.onRestart();
    else if (now.phase === "solved") pause.skip();
    else reset();
  }

  /** Also takes back an exercise that was just solved, before the next one comes. */
  function reset() {
    pause.stop();
    if (now.pressed.length > 0) turn.retried = true;
    start(now.exercise);
  }

  function showHint() {
    if (exam || now.phase === "solved") return;
    turn.helped = true;
    if (!now.exercise.keys.startsWith(now.kept.join(""))) start(now.exercise);
    drawSlots();
    editor.focus();
  }

  // A solved exercise must not react to keys that were already on their way. This runs before the editor's own listener.
  stage.addEventListener(
    "keydown",
    (e) => {
      if (now.phase !== "solved" && !atLimit(exam, now)) return;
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
    preview(first: Exercise) {
      root.classList.add("shut", "away");
      box.inert = true;
      stage.append(options.door!);
      start(first, false);
    },
    reload: () => start(now.exercise),
    play(next: Exercise) {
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
