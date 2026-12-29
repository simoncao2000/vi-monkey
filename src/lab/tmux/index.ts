import type { Lab } from "../lab.ts";
import { serverLog } from "../project.ts";
import { draw } from "./draw.ts";
import { tasks } from "./tasks.ts";
import { Tmux } from "./tmux.ts";

/** How long a message and the numbers of the panes stay, in milliseconds. */
const MOMENT = 3000;

/** A session with some work in it: a file to read, and a server that runs. */
export function openShop() {
  const tmux = new Tmux("$ tmux new -s shop");
  const code = tmux.newWindow("code");
  code.pane.shell.paste("cat src/cart.ts\n");
  const session = tmux.addSession("shop", code);
  session.windows.push(tmux.newWindow("server", tmux.newPane(["$ npm start", ...serverLog.trimEnd().split("\n")])));
  tmux.attach(session);
  return tmux;
}

export const lab: Lab<(tmux: Tmux) => boolean> = {
  tasks,
  start(show) {
    const tmux = openShop();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const redraw = () => {
      show(draw(tmux));
      clearTimeout(timer);
      if (!tmux.rests) timer = setTimeout(rest, MOMENT);
    };
    const rest = () => {
      tmux.rest();
      redraw();
    };
    redraw();
    return Promise.resolve({
      press(key) {
        tmux.press(key);
        redraw();
      },
      meets: (goal) => goal(tmux),
      stop: () => clearTimeout(timer),
    });
  },
};
