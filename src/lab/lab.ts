import type { Picture } from "../terminal/recording.ts";

/** What a program tells the page. */
export type Events = {
  /** Gets every new screen. */
  draw: (picture: Picture) => void;
  /** Gets every command that a key ran, by its id as in src/terminal/screens.ts, such as "tmux <C-b>z". */
  ran?: (id: string) => void;
  /** Gets the reason when the program stops by itself. */
  ended: (reason: string) => void;
};

/** What runs in the terminal of an exercise or a lab. */
export type Program = {
  /** Takes one key press, written as in the exercises: "a", "<Esc>", "<C-h>". */
  press(key: string): void;
  /** Resolves after the program has processed the pending input. */
  flush?(): Promise<unknown>;
  stop(): void;
};

/**
 * Starts a program where the exercise with this id begins. Resolves when it can take keys. The signal says that no more
 * exercises follow.
 */
export type StartExercise = (id: string, events: Events, signal: AbortSignal) => Promise<Program>;

/** A thing to try in a lab. It is done when its goal was not met at first, and then is. */
export type Task<Goal> = {
  prompt: string;
  /** What the hint shows: keys as in the lessons, with backticks around them. */
  hint: string;
  goal: Goal;
};

/** Does the slow part of a start ahead of time, and resolves when it is done. The signal says that no start follows. */
export type WarmUp = (signal: AbortSignal) => Promise<void>;

export type Lab<Goal> = {
  tasks: Task<Goal>[];
  warmUp?: WarmUp;
  /** Resolves when the program can take keys. */
  start(events: Events): Promise<Program & { meets(goal: Goal): boolean | Promise<boolean> }>;
};
