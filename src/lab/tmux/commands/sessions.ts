import { chooser, type Choice } from "../chooser.ts";
import { Problem, type Session } from "../state.ts";
import { beside, goTo, previewOf, sessionNamed, windowChoice, type Commands } from "./kit.ts";

const lineOf = ({ name, windows }: Session) => `${name}: ${windows.length} windows`;

export const sessionCommands: Commands = {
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
};
