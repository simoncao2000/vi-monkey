import { chooser } from "../chooser.ts";
import { Problem } from "../state.ts";
import { beside, lastOf, previewOf, windowChoice, windowNamed, type Commands } from "./kit.ts";

export const windowCommands: Commands = {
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
};
