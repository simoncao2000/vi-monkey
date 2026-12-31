// What the commands share.
import type { Choice } from "../chooser.ts";
import { before, Problem, signedName, type Session, type Window } from "../state.ts";
import type { Tmux } from "../tmux.ts";

/** Who runs a command: a key or the command line, a shell in a pane, or the shell that tmux was started from. */
export type From = "client" | "pane" | "outside";
export type Flags = Record<string, string | true | undefined>;
export type Command = {
  /** The letters of its flags, as in tmux's manual. One with a ":" after it takes a value. */
  flags?: string;
  /** Returns what it prints. */
  run(tmux: Tmux, flags: Flags, words: string[], from: From): string[] | void;
};

/** Each command by its full name. */
export type Commands = Record<string, Command>;

/** The one after this one, or before it. After the last comes the first. */
export const beside = <Thing>(things: Thing[], thing: Thing, step: number) =>
  things.at((things.indexOf(thing) + step) % things.length)!;

/** Fills in what is the case now: the session, the window, its number and the number of the pane. */
export const expand = (tmux: Tmux, text: string) =>
  text.replace(/#([SWIP])/g, (_, letter: string) => {
    const { session, window, panes, pane } = tmux;
    if (letter === "S") return session.name;
    if (letter === "W") return window.name;
    return String(letter === "I" ? session.windows.indexOf(window) + 1 : panes.indexOf(pane) + 1);
  });

export function sessionNamed(tmux: Tmux, name: string | true | undefined): Session {
  if (typeof name !== "string") return tmux.session;
  const session =
    tmux.sessions.find((each) => each.name === name) ?? tmux.sessions.find((each) => each.name.startsWith(name));
  if (!session) throw new Problem(`can't find session: ${name}`);
  return session;
}
export function windowNamed({ session }: Tmux, name: string | true | undefined): Window {
  if (typeof name !== "string") return session.window;
  const window = session.windows[Number(name) - 1] ?? session.windows.find((each) => each.name === name);
  if (!window) throw new Problem(`can't find window: ${name}`);
  return window;
}
export function lastOf<Thing extends { left: number }>(things: Thing[], current: Thing, what: string) {
  const [last] = before(things, current);
  if (!last) throw new Problem(`no last ${what}`);
  return last;
}

/** What a list shows of a window: the end of its pane. */
export const previewOf = ({ pane }: Window) => pane.shell.rows(96).rows;

export function goTo(tmux: Tmux, session: Session, window = session.window) {
  tmux.attach(session);
  tmux.goToWindow(window);
}

/** A window in a list. */
export const windowChoice = (tmux: Tmux, session: Session, window: Window, name: string): Choice => ({
  name,
  about: signedName(session, window),
  preview: previewOf(window),
  choose: () => goTo(tmux, session, window),
});
