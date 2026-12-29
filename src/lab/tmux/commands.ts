import { chooser, type Choice } from "./chooser.ts";
import { clock, paneNumbers } from "./digits.ts";
import { aboutKey, allKeys } from "./keys.ts";
import { LAYOUTS, moveLine, neighbours, replace, split, spread, type Side } from "./layout.ts";
import { oneKey } from "./questions.ts";
import { before, byLeft, Problem, ROOM, signedName, type Pane, type Session, type Window } from "./state.ts";
import type { Tmux } from "./tmux.ts";

/** Who runs a command: a key or the command line, a shell in a pane, or the shell that tmux was started from. */
export type From = "client" | "pane" | "outside";
type Flags = Record<string, string | true | undefined>;
type Command = {
  /** The letters of its flags, as in tmux's manual. One with a ":" after it takes a value. */
  flags?: string;
  /** Returns what it prints. */
  run(tmux: Tmux, flags: Flags, words: string[], from: From): string[] | void;
};

const SIDES: Record<string, Side> = { L: "left", R: "right", U: "up", D: "down" };
const sideOf = (flags: Flags) => Object.entries(SIDES).find(([flag]) => flags[flag])?.[1];
/** The one after this one, or before it. After the last comes the first. */
const beside = <Thing>(things: Thing[], thing: Thing, step: number) =>
  things.at((things.indexOf(thing) + step) % things.length)!;

/** Fills in what is the case now: the session, the window, its number and the number of the pane. */
const expand = (tmux: Tmux, text: string) =>
  text.replace(/#([SWIP])/g, (_, letter: string) => {
    const { session, window, panes, pane } = tmux;
    if (letter === "S") return session.name;
    if (letter === "W") return window.name;
    return String(letter === "I" ? session.windows.indexOf(window) + 1 : panes.indexOf(pane) + 1);
  });

// ---- What a command is about

function sessionNamed(tmux: Tmux, name: string | true | undefined): Session {
  if (typeof name !== "string") return tmux.session;
  const session =
    tmux.sessions.find((each) => each.name === name) ?? tmux.sessions.find((each) => each.name.startsWith(name));
  if (!session) throw new Problem(`can't find session: ${name}`);
  return session;
}
function windowNamed({ session }: Tmux, name: string | true | undefined): Window {
  if (typeof name !== "string") return session.window;
  const window = session.windows[Number(name) - 1] ?? session.windows.find((each) => each.name === name);
  if (!window) throw new Problem(`can't find window: ${name}`);
  return window;
}
function lastOf<Thing extends { left: number }>(things: Thing[], current: Thing, what: string) {
  const [last] = before(things, current);
  if (!last) throw new Problem(`no last ${what}`);
  return last;
}
function newestCopy({ copied }: Tmux) {
  if (!copied[0]) throw new Problem("no buffers");
  return copied[0];
}

// ---- What the lists show

const lineOf = ({ name, windows }: Session) => `${name}: ${windows.length} windows`;
const previewOf = ({ pane }: Window) => pane.shell.rows(96).rows;
const aboutCopy = ({ name, text }: { name: string; text: string }) =>
  `${name}: ${text.length} bytes: ${JSON.stringify(text)}`;

function goTo(tmux: Tmux, session: Session, window = session.window) {
  tmux.attach(session);
  tmux.goToWindow(window);
}
const windowChoice = (tmux: Tmux, session: Session, window: Window, name: string): Choice => ({
  name,
  about: signedName(session, window),
  preview: previewOf(window),
  choose: () => goTo(tmux, session, window),
});

// ---- The commands

const commands: Record<string, Command> = {
  // Panes
  "split-window": {
    flags: "hvbc:",
    run(tmux, { h: across = false }) {
      const { pane, window } = tmux;
      const box = tmux.allBoxes.get(pane)!;
      if ((across ? box.width : box.height) < 3) throw new Problem("no space for a new pane");
      const added = tmux.newPane([], pane.shell.folder);
      window.layout = split(window.layout, ROOM, pane, Boolean(across), added);
      window.zoomed = false;
      tmux.goToPane(added);
    },
  },
  "select-pane": {
    flags: "LRUDlt:",
    run(tmux, flags) {
      const { panes, pane } = tmux;
      const side = sideOf(flags);
      if (side) {
        const [next] = neighbours(tmux.allBoxes, pane, side).toSorted(byLeft);
        if (next) tmux.goToPane(next);
        return;
      }
      if (flags.l) return tmux.goToPane(lastOf(panes, pane, "pane"));
      const target =
        flags.t === "+" || flags.t === "-" ? beside(panes, pane, Number(`${flags.t}1`)) : panes[Number(flags.t) - 1];
      if (!target) throw new Problem(`can't find pane: ${flags.t}`);
      tmux.goToPane(target);
    },
  },
  "last-pane": { run: (tmux) => tmux.goToPane(lastOf(tmux.panes, tmux.pane, "pane")) },
  "display-panes": {
    run(tmux) {
      const panes = [...tmux.boxes].map(([pane, box]) => ({
        box,
        active: pane === tmux.pane,
        go: () => tmux.goToPane(pane),
      }));
      tmux.mode = paneNumbers(panes, tmux.closeMode);
    },
  },
  "resize-pane": {
    flags: "LRUDZ",
    run(tmux, flags, [cells = "1"]) {
      const { window, pane, panes } = tmux;
      const side = sideOf(flags);
      if (flags.Z) window.zoomed = !window.zoomed && panes.length > 1;
      if (!side) return;
      window.zoomed = false;
      window.layout = moveLine(window.layout, ROOM, pane, side, Number(cells) || 1);
    },
  },
  "swap-pane": {
    flags: "UD",
    run({ window, panes, pane }, { U: up }) {
      const other = beside(panes, pane, up ? -1 : 1);
      window.layout = replace(window.layout, (each) => (each === pane ? other : each === other ? pane : each));
      window.zoomed = false;
    },
  },
  "rotate-window": {
    flags: "UD",
    run(tmux, { D: down }) {
      const { window, panes } = tmux;
      const turned = (pane: Pane) => beside(panes, pane, down ? -1 : 1);
      const next = turned(tmux.pane);
      window.layout = replace(window.layout, turned);
      tmux.goToPane(next);
      window.zoomed = false;
    },
  },
  "break-pane": {
    run(tmux) {
      const { session, pane, panes } = tmux;
      if (panes.length === 1) throw new Problem("can't break with only one pane");
      tmux.close(pane);
      const window = tmux.newWindow("sh", pane);
      session.windows.push(window);
      tmux.goToWindow(window);
    },
  },
  "kill-pane": { run: (tmux) => tmux.close(tmux.pane) },
  "clock-mode": {
    run({ pane }) {
      pane.mode = clock(() => (pane.mode = undefined));
    },
  },
  "next-layout": {
    run({ window, panes }) {
      window.arranged = (window.arranged + 1) % LAYOUTS.length;
      window.layout = LAYOUTS[window.arranged]![1](panes);
      window.zoomed = false;
    },
  },
  "select-layout": {
    flags: "E",
    run({ window, panes, pane }, { E: evenly }, [name]) {
      window.zoomed = false;
      if (evenly) return void (window.layout = spread(window.layout, pane));
      const found = LAYOUTS.findIndex(([each]) => each === name);
      if (found < 0) throw new Problem(`invalid layout: ${name ?? ""}`);
      window.arranged = found;
      window.layout = LAYOUTS[found]![1](panes);
    },
  },

  // Windows
  "new-window": {
    flags: "n:c:",
    run(tmux, { n: name }) {
      const window = tmux.newWindow(typeof name === "string" ? name : "sh", tmux.newPane([], tmux.pane.shell.folder));
      tmux.session.windows.push(window);
      tmux.goToWindow(window);
    },
  },
  "rename-window": {
    run({ window }, _, words) {
      window.name = words.join(" ");
    },
  },
  "select-window": { flags: "t:", run: (tmux, { t: name }) => tmux.goToWindow(windowNamed(tmux, name)) },
  "next-window": { run: (tmux) => tmux.goToWindow(beside(tmux.session.windows, tmux.window, 1)) },
  "previous-window": { run: (tmux) => tmux.goToWindow(beside(tmux.session.windows, tmux.window, -1)) },
  "last-window": { run: (tmux) => tmux.goToWindow(lastOf(tmux.session.windows, tmux.window, "window")) },
  "move-window": {
    flags: "t:",
    run({ session, window }, { t: number }) {
      // shortcut: windows have no gaps between their numbers, as after `renumber-windows`. Give them numbers of their own to allow gaps.
      const others = session.windows.filter((each) => each !== window);
      if (!(Number(number) > 0)) throw new Problem(`can't find window: ${number}`);
      session.windows = others.toSpliced(Number(number) - 1, 0, window);
    },
  },
  "kill-window": { flags: "t:", run: (tmux, { t: name }) => tmux.closeWindow(tmux.session, windowNamed(tmux, name)) },
  "find-window": {
    run(tmux, _, words) {
      const text = words.join(" ");
      const found = tmux.sessions.flatMap((session) =>
        session.windows
          .filter((window) => [window.name, ...previewOf(window)].some((line) => line.includes(text)))
          .map((window) =>
            windowChoice(tmux, session, window, `${session.name}:${session.windows.indexOf(window) + 1}`),
          ),
      );
      if (!found.length) throw new Problem(`no window has: ${text}`);
      tmux.mode = chooser(found, undefined, "index", tmux.closeMode);
    },
  },

  // Sessions
  "new-session": {
    flags: "ds:n:",
    run(tmux, { d: detached, s: name, n: windowName }, _, from) {
      if (from === "pane" && !detached) throw new Problem("sessions should be nested with care, unset $TMUX to force");
      const window = tmux.newWindow(typeof windowName === "string" ? windowName : "sh");
      const session = tmux.addSession(typeof name === "string" ? name : undefined, window);
      if (!detached) tmux.attach(session);
    },
  },
  "attach-session": {
    flags: "t:",
    run(tmux, { t: name }, _, from) {
      if (from === "pane") throw new Problem("sessions should be nested with care, unset $TMUX to force");
      tmux.attach(sessionNamed(tmux, name));
    },
  },
  "detach-client": {
    run(tmux) {
      if (tmux.attached) tmux.leave(`[detached (from session ${tmux.attached.name})]`);
    },
  },
  "rename-session": { run: (tmux, _, words) => tmux.nameSession(tmux.session, words.join(" ")) },
  "switch-client": {
    flags: "npt:",
    run(tmux, { n: next, p: previous, t: name }) {
      const { sessions, session } = tmux;
      tmux.attach(next || previous ? beside(sessions, session, next ? 1 : -1) : sessionNamed(tmux, name));
    },
  },
  "list-sessions": {
    run({ sessions, attached }) {
      if (!sessions.length) throw new Problem("no sessions");
      return sessions.map((session) => {
        const [day, month, date, year, time] = session.created.toString().split(" ");
        return `${lineOf(session)} (created ${day} ${month} ${date} ${time} ${year})${session === attached ? " (attached)" : ""}`;
      });
    },
  },
  "kill-session": { flags: "t:", run: (tmux, { t: name }) => tmux.closeSession(sessionNamed(tmux, name)) },
  "kill-server": { run: (tmux) => tmux.sessions.forEach((session) => tmux.closeSession(session)) },
  "choose-tree": {
    flags: "swZ",
    run(tmux, { w: open = false }) {
      const { sessions, attached } = tmux;
      const choices = sessions.map((session): Choice => ({
        name: session.name,
        about: `${session.windows.length} windows${session === attached ? " (attached)" : ""}`,
        preview: previewOf(session.window),
        choose: () => goTo(tmux, session),
        inside: session.windows.map((window, i) => windowChoice(tmux, session, window, String(i + 1))),
        open: Boolean(open),
      }));
      const current = choices[sessions.indexOf(tmux.session)]!;
      const window = current.inside![tmux.session.windows.indexOf(tmux.window)];
      tmux.mode = chooser(choices, open ? window : current, "index", tmux.closeMode);
    },
  },

  // Copies
  "copy-mode": {
    flags: "u",
    run(tmux, { u: up }) {
      if (!tmux.pane.mode) tmux.read();
      if (up) tmux.pane.mode!.press("<C-b>");
    },
  },
  "paste-buffer": { run: (tmux) => tmux.paste(newestCopy(tmux).text) },
  "list-buffers": {
    run(tmux) {
      newestCopy(tmux);
      return tmux.copied.map(aboutCopy);
    },
  },
  "choose-buffer": {
    flags: "Z",
    run(tmux) {
      newestCopy(tmux);
      const choices = tmux.copied.map(({ name, text }) => ({
        name,
        about: JSON.stringify(text).slice(1, -1),
        preview: text.split("\n"),
        choose: () => tmux.paste(text),
      }));
      tmux.mode = chooser(choices, undefined, "time", tmux.closeMode);
    },
  },

  // tmux itself
  "command-prompt": {
    flags: "kI:p:",
    run(tmux, { k: key, I: start = "", p: label }, [template = "%%"]) {
      const shown = typeof label === "string" ? `${label} ` : ":";
      // Without a command to put the answer in, the answer is the command.
      const answered = (answer: string) => (template === "%%" ? tmux.run(answer) : tmux.run(template, answer));
      if (key) tmux.mode = oneKey(shown, answered, tmux.closeMode);
      else tmux.ask(shown, answered, expand(tmux, String(start)));
    },
  },
  "confirm-before": {
    flags: "p:",
    run(tmux, { p: label }, words) {
      const answered = (key: string) => {
        if (key === "y") tmux.run(words.join(" "));
      };
      tmux.mode = oneKey(`${expand(tmux, String(label))} `, answered, tmux.closeMode);
    },
  },
  "display-message": {
    run(tmux, _, words) {
      tmux.message = expand(tmux, words.join(" ") || "[#S] #I:#W, current pane #P");
    },
  },
  "list-keys": {
    flags: "1N",
    run(tmux, { 1: one }, [key = ""]) {
      if (one) return void (tmux.message = aboutKey(key) ?? "That key does nothing");
      const nameOf = (each: string) => (each === " " ? "Space" : each.replace(/^<(.+)>$/, "$1").replace("CR", "Enter"));
      return allKeys.map(({ key: each, text }) => `C-b ${nameOf(each).padEnd(8)}${text}`);
    },
  },
  "send-prefix": { flags: "2", run: ({ pane }, { 2: second }) => pane.shell.press(second ? "<C-a>" : "<C-b>") },
  // The settings are those of the lessons already.
  "source-file": { run: () => {} },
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

// ---- Running them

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
      if (known[known.indexOf(letter) + 1] !== ":") flags[letter] = true;
      else {
        flags[letter] = letters.slice(i + 1) || left.shift();
        if (flags[letter] === undefined) throw new Problem(`-${letter} expects an argument`);
        break;
      }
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
