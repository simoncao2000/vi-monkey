// Finds the command that a line names, and runs it.
import { Problem } from "../state.ts";
import type { Tmux } from "../tmux.ts";
import { copyCommands } from "./copies.ts";
import type { Command, Commands, Flags, From } from "./kit.ts";
import { messageCommands } from "./messages.ts";
import { paneCommands } from "./panes.ts";
import { sessionCommands } from "./sessions.ts";
import { windowCommands } from "./windows.ts";

const commands: Commands = {
  ...paneCommands,
  ...windowCommands,
  ...sessionCommands,
  ...copyCommands,
  ...messageCommands,
};

/** The short names that are not the start of the long one. */
const SHORT: Record<string, string> = {
  splitw: "split-window",
  selectp: "select-pane",
  lastp: "last-pane",
  displayp: "display-panes",
  resizep: "resize-pane",
  swapp: "swap-pane",
  rotatew: "rotate-window",
  breakp: "break-pane",
  killp: "kill-pane",
  nextl: "next-layout",
  selectl: "select-layout",
  neww: "new-window",
  renamew: "rename-window",
  selectw: "select-window",
  next: "next-window",
  prev: "previous-window",
  last: "last-window",
  movew: "move-window",
  killw: "kill-window",
  findw: "find-window",
  new: "new-session",
  rename: "rename-session",
  switchc: "switch-client",
  ls: "list-sessions",
  pasteb: "paste-buffer",
  lsb: "list-buffers",
  confirm: "confirm-before",
  display: "display-message",
  lsk: "list-keys",
  source: "source-file",
};

function commandNamed(name: string): Command {
  const full = Object.hasOwn(SHORT, name) ? SHORT[name]! : name;
  const fits = Object.keys(commands).filter((each) => each.startsWith(full));
  if (fits.includes(full)) return commands[full]!;
  if (fits.length === 1) return commands[fits[0]!]!;
  throw new Problem(
    fits.length ? `ambiguous command: ${name}, could be: ${fits.join(", ")}` : `unknown command: ${name}`,
  );
}

/** Splits words into flags and the rest, as in "-Zt 2 name". */
function readFlags(words: string[], known = "") {
  const flags: Flags = {};
  const left = [...words];
  while (/^-\w/.test(left[0] ?? "")) {
    const letters = left.shift()!.slice(1);
    for (let i = 0; i < letters.length; i++) {
      const letter = letters[i]!;
      if (!known.includes(letter)) throw new Problem(`unknown flag -${letter}`);
      if (known[known.indexOf(letter) + 1] !== ":") {
        flags[letter] = true;
        continue;
      }
      flags[letter] = letters.slice(i + 1) || left.shift();
      if (flags[letter] === undefined) throw new Problem(`-${letter} expects an argument`);
      break;
    }
  }
  return { flags, words: left };
}

/** Runs a line of commands with ";" between them. Quotes keep words together. "%%" stands for the answer to a question. */
export function runCommand(tmux: Tmux, line: string, from: From, answer = "%%"): string[] {
  const parts = [...line.matchAll(/"([^"]*)"|'([^']*)'|\\?(;)|([^\s;\\]+)/g)];
  const ends = [...parts.flatMap((part, i) => (part[3] ? [i] : [])), parts.length];
  return ends.flatMap((end, i) => {
    const [name, ...rest] = parts
      .slice(i ? ends[i - 1]! + 1 : 0, end)
      .map((part) => (part[1] ?? part[2] ?? part[4]!).replaceAll("%%", answer));
    if (!name) return [];
    const command = commandNamed(name);
    const { flags, words } = readFlags(rest, command.flags);
    return command.run(tmux, flags, words, from) ?? [];
  });
}
