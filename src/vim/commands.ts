// Drills on a command of LazyVim or tmux: every key goes to a list of commands, and none to the text.
import keymap from "../data/lazyvim.json" with { type: "json" };
import tmux from "../data/tmux.json" with { type: "json" };
import { tokens } from "../keys.ts";
import type { Panel } from "../lessons/types.ts";
import { keysOf, panelOf, screenId } from "../terminal/screens.ts";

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

/** Every way to type a command, or only the one that the drill asks for. */
const waysTo = (commands: Commands, name: string, only?: string) =>
  Object.keys(commands).filter(
    (keys) => commands[keys] === name && (!only || keys.replace(/^<C-a>/, "<C-b>") === only),
  );
/** The name of the command with this id, such as "tree a". */
export const commandNamed = (id: string) => TABLES[panelOf(id)].commands[keysOf(id)];

/** Follows the keys of one command while the program itself runs them. */
export function createWay(list: "main" | Panel, name: string, only?: string) {
  const table = TABLES[list];
  const ways = waysTo(table.commands, name, only);
  const starts = startsOf(ways);
  /** The start of a command, the right one or another. */
  let held: string[] = [];
  /** Whether the last keys did something else, or nothing. */
  let astray = false;
  return {
    ids: ways.map((keys) => screenId(list, keys)),
    /** Whether the next key belongs to a command that has begun, even if it is Tab. */
    holding: () => held.length > 0,
    /** Takes a key. You see what a wrong one does, and `again` says that the exercise has to start again before this one. */
    press(token: string) {
      const longer = [...held, token].join("");
      const wrong = held.length > 0 && !starts.has(held.join(""));
      const again = astray || (wrong && !table.starts.has(longer) && !(longer in table.commands));
      const keys = again ? [token] : [...held, token];
      const typed = keys.join("");
      const done = ways.includes(typed);
      const begun = table.starts.has(typed);
      held = begun ? keys : [];
      astray = !done && !begun;
      return { right: done || starts.has(typed) ? [...keys] : [], again };
    },
  };
}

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
      ways = waysTo(table.commands, name, only);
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
