import type { Program, Task } from "./lab.ts";

type Answering<Goal> = Program & { meets(goal: Goal): boolean | Promise<boolean> };

/**
 * Asks a program whether the current task is done, each time its screen changes. A task only counts once its goal was
 * not met at first, and then is.
 */
export function follow<Goal>(
  program: Answering<Goal>,
  current: () => Task<Goal> | undefined,
  onDone: (task: Task<Goal>) => void,
) {
  let armed = false;
  let asking = false;
  let askAgain = false;
  let stopped = false;
  return {
    /** Only one question is open at a time, and the last screen always gets one. */
    async check() {
      askAgain = true;
      if (asking) return;
      asking = true;
      while (askAgain) {
        askAgain = false;
        const task = current();
        const met = task && (await program.meets(task.goal));
        // A program that is closed may never answer, or too late.
        if (stopped) return;
        if (!met) armed = true;
        else if (armed) {
          armed = false;
          askAgain = true;
          onDone(task);
        }
      }
      asking = false;
    },
    stop() {
      stopped = true;
      program.stop();
    },
  };
}
