export type Rng = () => number;

/** A start state and the reference solution. The goal is worked out by Neovim. */
export type Draft = {
  prompt: string;
  doc: string;
  cursor: number;
  keys: string;
  /** Other keys run a command with the same name, but the prompt asks for these. */
  only?: true;
  /**
   * Keys pressed from the cursor before the exercise begins, to fill a register or make a jump. They must leave the
   * text as it was.
   */
  setup?: string;
  /** The first line on screen, for exercises about the screen. */
  top?: number;
  /** What to look at when the keys change neither text nor cursor: a register such as `"a`, a mark such as `'a`, or the view. */
  watch?: string;
  /** The text to mark, when the change is in several places. */
  spots?: [from: number, to: number][];
};
export type Family = (rng: Rng) => Draft | null;

/** A question of an exam. `lessonId` is the lesson whose keys answer it. */
export type Question = Draft & { lessonId: string };

/** Something with keys of its own: a LazyVim window, tmux, or tmux's copy mode. */
export type Panel = "tree" | "picker" | "menu" | "tmux" | "copy";

export type Lesson = {
  id: string;
  section: string;
  title: string;
  /** Short key label for lists, such as "f F ; ,". */
  keys: string;
  /** Two short paragraphs with an empty line between them: what the keys are for, then how to use them. */
  intro: string;
  /** Each meaning says what the keys do and starts with a verb, such as "move to the next word". */
  table: [keys: string, meaning: string][];
  source: string;
  relative?: true;
  /** The course it belongs to, and whose keys it uses. Left out for Vim. */
  course?: "lazyvim" | "tmux";
  /** The exercises take place in here, so its keys apply. */
  panel?: Panel;
  families: Family[];
};

export type Goal =
  | { kind: "cursor"; pos: number }
  | { kind: "text"; doc: string }
  | { kind: "register"; name: string; text: string }
  | { kind: "mark"; name: string; pos: number }
  /** The first line on screen. */
  | { kind: "view"; top: number }
  /** A command that does something outside the text, such as saving or opening a LazyVim window. */
  | { kind: "command"; name: string }
  | { kind: "select"; mode: "visual" | "line"; from: number; to: number };

export type Exercise = {
  id: string;
  lessonId: string;
  prompt: string;
  doc: string;
  cursor: number;
  setup?: { cursor: number; keys: string };
  top?: number;
  spots?: [from: number, to: number][];
  keys: string;
  only?: true;
  par: number;
  /** The fewest keys found that solve it. Left out when the lesson's own keys are the shortest. */
  best?: string;
  goal: Goal;
};
