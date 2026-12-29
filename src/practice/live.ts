import type { Events, Program, StartExercise } from "../lab/lab.ts";
import { panelOf } from "../terminal/screens.ts";

/** The programs that run exercises. The first exercise that needs one loads it. */
const PROGRAMS = {
  tmux: async () => (await import("../lab/tmux/index.ts")).startExercise,
};
type Name = keyof typeof PROGRAMS;

/** The program that runs the exercise with this id. The others only have recorded screens. */
function programOf(id: string): Name | undefined {
  const panel = panelOf(id);
  return panel === "tmux" || panel === "copy" ? "tmux" : undefined;
}

/** Runs one exercise after the other in the real program, or in our copy of it. */
export function createLive(events: Required<Events>) {
  let program: Program | undefined;
  /** Goes up with every exercise, so what an older one still sends is left out. */
  let turn = 0;
  /** Keys that came before the program was ready. */
  let early: string[] = [];

  function stop() {
    turn++;
    program?.stop();
    program = undefined;
    early = [];
  }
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
      const started = await run(id, {
        draw: current(events.draw),
        ran: current(events.ran),
        ended: current(events.ended),
      });
      if (now !== turn) return started.stop();
      program = started;
      for (const key of early.splice(0)) program.press(key);
    } catch (error) {
      if (now === turn) events.ended(error instanceof Error ? error.message : String(error));
    }
  }

  return {
    runs: (id: string | undefined) => id !== undefined && programOf(id) !== undefined,
    start(id: string) {
      stop();
      void start(id, programOf(id)!);
    },
    press(key: string) {
      if (program) program.press(key);
      else early.push(key);
    },
    stop,
  };
}
