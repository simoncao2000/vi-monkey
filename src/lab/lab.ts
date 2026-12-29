import type { Picture } from "../terminal/recording.ts";

/** A thing to try in a lab. It is done when its goal was not met at first, and then is. */
export type Task<Goal> = {
  prompt: string;
  /** What the hint shows: keys as in the lessons, with backticks around them. */
  hint: string;
  goal: Goal;
};

/** What runs in a lab's terminal. */
export type Program<Goal> = {
  /** Takes one key press, written as in the exercises: "a", "<Esc>", "<C-h>". */
  press(key: string): void;
  meets(goal: Goal): boolean | Promise<boolean>;
  stop(): void;
};

export type Lab<Goal> = {
  tasks: Task<Goal>[];
  /** Resolves when the program can take keys. `draw` gets every new screen, and `ended` why the program stopped. */
  start(draw: (picture: Picture) => void, ended: (reason: string) => void): Promise<Program<Goal>>;
};
