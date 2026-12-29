// Drills on a command of LazyVim or tmux: every key goes to a list of commands, and none to the text.
import keymap from "../data/lazyvim.json" with { type: "json" };
import tmux from "../data/tmux.json" with { type: "json" };
import { tokens } from "../keys.ts";
import type { Panel } from "../lessons/types.ts";

type Commands = Record<string, string>;
export const LAZYVIM: Commands = keymap.keys;
/** ctrl+a is the second prefix, as in Oh my tmux! */
const TMUX: Commands = Object.fromEntries(
  Object.entries<string>(tmux.tmux).flatMap(([keys, name]) => [
    [keys, name],
    [keys.replace(/^<C-b>/, "<C-a>"), name],
  ]),
);

/** Everything that starts one of these keys without finishing it, such as "g" and " f". */
export const startsOf = (all: string[]) =>
  new Set(
    all.flatMap((keys) => {
      const parts = tokens(keys);
      return parts.slice(1).map((_, i) => parts.slice(0, i + 1).join(""));
    }),
  );

const tableOf = (commands: Commands) => ({ commands, starts: startsOf(Object.keys(commands)) });
const TABLES = {
  main: tableOf(LAZYVIM),
  tree: tableOf(keymap.panels.tree),
  picker: tableOf(keymap.panels.picker),
  menu: tableOf(keymap.panels.menu),
  tmux: tableOf(TMUX),
  copy: tableOf(tmux.copy),
} satisfies Record<"main" | Panel, unknown>;

export type CommandEvents = {
  onCommand: (name: string) => void;
  /** Whether the key was right, how much of the command is there now, and what a wrong key typed in place of it. */
  onStep: (right: boolean, way: string, tried: string) => void;
};

/** Follows the keys of one command. A wrong key is only named and shown, and does not count. */
export function createCommandKeys(events: CommandEvents) {
  let table = TABLES.main;
  let goal = "";
  /** Every way to type the command, or the one that the drill asks for. */
  let ways: string[] = [];
  /** How much of one way is there. */
  let way = "";
  /** The start of any command, to say what a wrong one is for. */
  let held = "";

  /** The name of the command these keys end, if they do. */
  const nameOf = (keys: string, token: string) => {
    // tmux's prefix also works after half a shell command.
    const again = table === TABLES.tmux && token.startsWith("<C-") && table.starts.has(token);
    if (table.starts.has(keys)) held = keys;
    else held = again && !table.commands[keys] ? token : "";
    return held ? undefined : table.commands[keys];
  };

  return {
    reset(list: "main" | Panel, name: string, only?: string) {
      table = TABLES[list];
      goal = name;
      ways = Object.keys(table.commands).filter(
        (keys) => table.commands[keys] === name && (!only || keys.replace(/^<C-a>/, "<C-b>") === only),
      );
      held = way = "";
    },
    /** Whether a longer command has begun, so even Tab belongs to it. */
    holding: () => held !== "" || way !== "",
    press(token: string) {
      const tried = held + token;
      const named = nameOf(tried, token);
      const next = way + token;
      const done = ways.includes(next);
      // As in Vim, esc drops half a command. In a shell it does not.
      const drops = !done && token === "<Esc>" && way !== "" && !way.startsWith("tmux");
      const right = done || drops || startsOf(ways).has(next);
      if (right) {
        way = drops ? "" : next;
        // A wrong key before this one no longer counts.
        held = done ? "" : way;
      }
      events.onStep(right, way, tried);
      const name = done ? goal : named;
      // Another way to do the same is still a wrong key, when the drill asks for one way only.
      if (name && (name !== goal || done || ways.includes(tried))) events.onCommand(name);
      return true;
    },
  };
}
