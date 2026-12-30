import { runCommand } from "./commands/index.ts";
import type { From } from "./commands/kit.ts";
import { CopyMode } from "./copy-mode.ts";
import { aboutKey, bindingOf, PREFIXES } from "./keys.ts";
import { panesOf, place, without, type Box } from "./layout.ts";
import type { Mode } from "./mode.ts";
import { question } from "./questions.ts";
import { Shell } from "./shell.ts";
import { byLeft, Problem, ROOM, type Pane, type Session, type Window } from "./state.ts";

/** How long some keys work again without the prefix, in milliseconds. */
const REPEAT_TIME = 500;

function messageOf(problem: unknown) {
  if (problem instanceof Problem) return problem.message;
  throw problem;
}

/**
 * The state of tmux, and what every command needs to change it. The commands themselves are in commands/, and the keys
 * that run them in keys.ts.
 */
export class Tmux {
  /** In the order of their names. */
  sessions: Session[] = [];
  /** The session on the screen. If there is none, the screen shows the shell that tmux was started from. */
  attached?: Session;
  readonly outside: Shell;
  /** Hears of every command that a key ran, with its id as in src/terminal/screens.ts. */
  ran?: (id: string) => void;
  /** A question or a list, which goes before the mode of a pane. */
  mode?: Mode;
  /** Shown on the bottom line until the next key. */
  message = "";
  /** What was copied, the newest first. */
  copied: { name: string; text: string }[] = [];
  /** The last text that was pasted. */
  pasted = "";
  /** Counts how often you went on to another pane, window or session. */
  #moves = 0;
  #prefixed = false;
  /** Until when a key that repeats needs no prefix. */
  #repeatsUntil = 0;

  constructor() {
    this.outside = new Shell({ tmux: (command) => this.#runInShell(command, "outside"), exit: () => {} });
  }

  // ---- Keys and commands

  press(key: string, now = performance.now()) {
    this.message = "";
    if (this.mode) return this.mode.press(key);
    if (!this.attached) return this.outside.press(key);

    if (this.#prefixed || (bindingOf(key)?.repeats && now < this.#repeatsUntil)) return this.#pressBound(key, now);
    this.#repeatsUntil = 0;
    if (PREFIXES.includes(key)) this.#prefixed = true;
    else if (this.pane.mode) {
      this.pane.mode.press(key);
      this.ran?.(`copy ${key}`);
    } else this.pane.shell.press(key);
  }

  /** A key after the prefix, or one that repeats without it. */
  #pressBound(key: string, now: number) {
    const binding = bindingOf(key);
    this.#prefixed = false;
    this.#repeatsUntil = binding?.repeats ? now + REPEAT_TIME : 0;
    if (binding) {
      this.run(binding.command);
      this.ran?.(`tmux ${PREFIXES[0]}${key}`);
    } else if (aboutKey(key)) this.message = `This lab does not have that key. In tmux it does this: ${aboutKey(key)}`;
  }

  /** Runs a command for a key or for the command line. `answer` takes the place of "%%" in it. */
  run(command: string, answer?: string) {
    try {
      const printed = runCommand(this, command, "client", answer);
      if (printed.length) this.read(printed);
    } catch (problem) {
      this.message = messageOf(problem);
    }
  }
  /** Runs a command that was typed in a shell. It returns what the shell prints. */
  #runInShell(command: string, from: From) {
    try {
      const printed = runCommand(this, command || "new-session", from);
      this.ran?.(`tmux tmux ${command}<CR>`);
      return printed;
    } catch (problem) {
      return [messageOf(problem)];
    }
  }

  /** Closes what is only shown for a moment. */
  rest() {
    this.message = "";
    if (this.mode?.brief) this.mode = undefined;
  }
  get rests() {
    return !this.message && !this.mode?.brief;
  }

  // ---- What there is

  /** The session on the screen or, for a command from outside, the last one that was. */
  get session(): Session {
    const session = this.attached ?? this.sessions.toSorted(byLeft)[0];
    if (!session) throw new Problem("no sessions");
    return session;
  }
  get window() {
    return this.session.window;
  }
  get pane() {
    return this.window.pane;
  }
  /** The panes of the window, by their numbers. */
  get panes() {
    return panesOf(this.window.layout);
  }
  /** Where the panes are on the screen. A zoomed one hides the others. */
  get boxes(): Map<Pane, Box> {
    return this.window.zoomed ? new Map([[this.pane, ROOM]]) : this.allBoxes;
  }
  get allBoxes() {
    return place(this.window.layout, ROOM);
  }

  // ---- Changes

  newPane(lines: string[] = [], folder = ""): Pane {
    const pane: Pane = {
      left: 0,
      shell: new Shell(
        { tmux: (command) => this.#runInShell(command, "pane"), exit: () => this.close(pane) },
        lines,
        folder,
      ),
    };
    return pane;
  }
  newWindow(name = "sh", pane = this.newPane()): Window {
    return { name, layout: pane, pane, zoomed: false, arranged: -1, left: 0 };
  }
  /** Adds a session. Without a name, it gets the first number that is free. */
  addSession(name?: string, window = this.newWindow()): Session {
    const free = Array.from({ length: this.sessions.length + 1 }, (_, i) => String(i));
    const session: Session = {
      name: "",
      created: new Date(),
      windows: [window],
      window,
      left: 0,
    };
    this.nameSession(session, name ?? free.find((number) => this.sessions.every((other) => other.name !== number))!);
    this.sessions.push(session);
    this.#sort();
    return session;
  }
  nameSession(session: Session, name: string) {
    // tmux uses these two to point at windows and panes.
    const allowed = name.replace(/[.:]/g, "_");
    if (this.sessions.some((other) => other !== session && other.name === allowed))
      throw new Problem(`duplicate session: ${allowed}`);
    session.name = allowed;
    this.#sort();
  }
  #sort() {
    this.sessions.sort((a, b) => a.name.localeCompare(b.name));
  }

  goToPane(pane: Pane) {
    this.window.zoomed &&= this.pane === pane;
    if (pane !== this.pane) this.pane.left = ++this.#moves;
    this.window.pane = pane;
  }
  goToWindow(window: Window) {
    if (window !== this.window) this.window.left = ++this.#moves;
    this.session.window = window;
  }
  attach(session: Session) {
    if (this.attached && this.attached !== session) this.attached.left = ++this.#moves;
    this.attached = session;
  }
  /** Goes back to the shell outside of tmux. The sessions go on. */
  leave(message: string) {
    if (this.attached) this.attached.left = ++this.#moves;
    this.attached = undefined;
    this.outside.lines.push(message);
  }

  /** Closes a pane, with its window if it was the only pane, and with its session if that was the only window. */
  close(pane: Pane) {
    const session = this.sessions.find(({ windows }) => windows.some(({ layout }) => panesOf(layout).includes(pane)))!;
    const window = session.windows.find(({ layout }) => panesOf(layout).includes(pane))!;
    const layout = without(window.layout, ROOM, pane);
    if (!layout) return this.closeWindow(session, window);
    window.layout = layout;
    window.zoomed = false;
    if (window.pane === pane) window.pane = panesOf(layout).toSorted(byLeft)[0]!;
  }
  closeWindow(session: Session, window: Window) {
    const others = session.windows.filter((other) => other !== window);
    if (!others.length) return this.closeSession(session);
    if (session.window === window) session.window = others.toSorted(byLeft)[0]!;
    session.windows = others;
  }
  closeSession(session: Session) {
    this.sessions = this.sessions.filter((other) => other !== session);
    if (this.attached === session) this.leave("[exited]");
  }

  /** Opens copy mode in the pane, on its own text or on another one. */
  read(text?: string[]) {
    const { pane } = this;
    const { width, height } = this.boxes.get(pane)!;
    const { rows, x, y } = pane.shell.rows(width);
    const cursor = text ? { x: 0, y: 0 } : { x, y };
    pane.mode = new CopyMode(text ?? rows, height, cursor, {
      close: () => (pane.mode = undefined),
      copy: (copied) => this.copied.unshift({ name: `buffer${this.copied.length}`, text: copied }),
      ask: (label, answered) => this.ask(label, answered),
      say: (message) => (this.message = message),
    });
  }
  paste(text: string) {
    this.pasted = text;
    this.pane.shell.paste(text);
  }
  ask(label: string, answered: (text: string) => void, text = "") {
    this.mode = question(label, text, answered, this.closeMode);
  }
  readonly closeMode = () => {
    this.mode = undefined;
  };
}
