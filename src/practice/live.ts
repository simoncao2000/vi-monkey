import type { Events, Program, StartExercise, WarmUp } from "../lab/lab.ts";
import { runsInBrowser } from "../lab/lazyvim/recorded.ts";
import { inTmux } from "../terminal/screens.ts";

/** The programs that run exercises. */
const PROGRAMS = {
  lazyvim: () => import("../lab/lazyvim/index.ts"),
  tmux: () => import("../lab/tmux/index.ts"),
} satisfies Record<string, () => Promise<{ startExercise: StartExercise; warmUp?: WarmUp }>>;
type Name = keyof typeof PROGRAMS;
/**
 * Those that exercises can use now. tmux is small, so an exercise waits for it. LazyVim is a big download, so exercises
 * show recorded screens until it has started once. That also covers a page without a network and an old browser.
 */
const usable = new Set<Name>(["tmux"]);

/** The program that runs the exercise with this id now. The others show recorded screens. */
function programOf(id: string): Name | undefined {
  const name = inTmux(id) ? "tmux" : runsInBrowser(id) ? "lazyvim" : undefined;
  return name && usable.has(name) ? name : undefined;
}
export const runsNow = (id: string) => programOf(id) !== undefined;

/**
 * Whether to load a program before anyone asks for it. Not without a keyboard, not when the reader saves data, and not
 * while generators/site/build-pages.ts writes the pages.
 */
export const mayWarmUp = () =>
  "Worker" in globalThis &&
  !matchMedia("(hover: none) and (pointer: coarse)").matches &&
  !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

/** Runs one exercise after the other in the real program, or in our copy of it. */
export function createLive(events: Required<Events>, signal: AbortSignal) {
  let program: Program | undefined;
  /** Goes up with every exercise, so what an older one still sends is left out. */
  let turn = 0;
  /** The exercise that is about to start, and the keys that came before it did. */
  let next: string | undefined;
  let starting: Promise<void> | undefined;
  let early: string[] = [];

  function stop() {
    turn++;
    program?.stop();
    program = next = starting = undefined;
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
      const { startExercise } = await PROGRAMS[name]();
      if (now !== turn) return;
      const heard = { draw: current(events.draw), ran: current(events.ran), ended: current(events.ended) };
      const started = await startExercise(id, heard, signal);
      if (now !== turn) return started.stop();
      program = started;
      next = undefined;
      for (const key of early.splice(0)) program.press(key);
    } catch (error) {
      usable.delete(name);
      if (now === turn) events.ended(error instanceof Error ? error.message : String(error));
    }
  }

  return {
    /** Gets LazyVim ready, if this exercise could use it, and says when it is. */
    warmUp(id: string | undefined, ready: () => void) {
      if (!id || inTmux(id) || !runsInBrowser(id) || !mayWarmUp()) return;
      PROGRAMS.lazyvim()
        .then(({ warmUp }) => warmUp(signal))
        .then(() => usable.add("lazyvim"))
        .then(ready)
        .catch(() => {});
    },
    start(id: string) {
      if (next === id) return void (early = []);
      stop();
      next = id;
      starting = start(id, programOf(id)!);
    },
    /** Waits until the program has started and processed pending keys. */
    async flush() {
      await starting;
      await program?.flush?.();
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
