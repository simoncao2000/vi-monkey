import type { Events, Program, StartExercise } from "../lab/lab.ts";
import { runsInBrowser } from "../lab/lazyvim/recorded.ts";
import { inTmux } from "../terminal/screens.ts";

/** The programs that run exercises. The first exercise that needs one loads it. */
const PROGRAMS = {
  lazyvim: async () => (await import("../lab/lazyvim/index.ts")).startExercise,
  tmux: async () => (await import("../lab/tmux/index.ts")).startExercise,
};
type Name = keyof typeof PROGRAMS;
/** Those that could not start, because the page is offline or the browser is too old. */
const broken = new Set<Name>();

/** The program that runs the exercise with this id. The others only have recorded screens. */
function programOf(id: string): Name | undefined {
  const name = inTmux(id) ? "tmux" : runsInBrowser(id) ? "lazyvim" : undefined;
  return name && !broken.has(name) ? name : undefined;
}

/** Runs one exercise after the other in the real program, or in our copy of it. */
export function createLive(events: Required<Events>, signal: AbortSignal) {
  let program: Program | undefined;
  /** Goes up with every exercise, so what an older one still sends is left out. */
  let turn = 0;
  /** The exercise that is about to start, and the keys that came before it did. */
  let next: string | undefined;
  let early: string[] = [];

  function stop() {
    turn++;
    program?.stop();
    program = next = undefined;
    early = [];
  }
  signal.addEventListener("abort", stop);
  async function start(id: string, name: Name) {
    const now = turn;
    const current =
      <Value>(tell: (value: Value) => void) =>
      (value: Value) => {
        if (now === turn) tell(value);
      };
    try {
      const run: StartExercise = await PROGRAMS[name]();
      if (now !== turn) return;
      const heard = { draw: current(events.draw), ran: current(events.ran), ended: current(events.ended) };
      const started = await run(id, heard, signal);
      if (now !== turn) return started.stop();
      program = started;
      next = undefined;
      for (const key of early.splice(0)) program.press(key);
    } catch (error) {
      broken.add(name);
      if (now === turn) events.ended(error instanceof Error ? error.message : String(error));
    }
  }

  return {
    runs: (id: string | undefined) => id !== undefined && programOf(id) !== undefined,
    start(id: string) {
      if (next === id) return void (early = []);
      stop();
      next = id;
      void start(id, programOf(id)!);
    },
    /** Whether a program is there to take keys. */
    ready: () => program !== undefined,
    press(key: string) {
      if (program) program.press(key);
      else early.push(key);
    },
    stop,
  };
}
