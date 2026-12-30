import { tokens } from "../../keys.ts";
import { sceneOf } from "../../terminal/scenes.ts";
import type { Events, Lab, StartExercise } from "../lab.ts";
import { draw } from "./draw.ts";
import { tasks } from "./tasks.ts";
import { Tmux } from "./tmux.ts";

/** How long a message and the numbers of the panes stay, in milliseconds. */
const MOMENT = 3000;

/** Two sessions. The one on the screen has some work in it: a file to read, a server that runs, and the state of git. */
export function openShop() {
  const tmux = new Tmux();
  const window = (name: string, command: string) => {
    const made = tmux.newWindow(name);
    made.pane.shell.paste(`${command}\n`);
    return made;
  };
  tmux.addSession("blog", tmux.newWindow("post", tmux.newPane(["$ ls", "package.json"])));
  const shop = tmux.addSession("shop", window("code", "cat src/cart.ts"));
  shop.windows.push(window("server", "serve"), window("git", "git status"));
  tmux.attach(shop);
  return tmux;
}

/** The same, where the exercise with this id starts. */
export function openScene(id: string) {
  const tmux = openShop();
  for (const key of [sceneOf(id).before ?? []].flat().flatMap(tokens)) tmux.press(key);
  return tmux;
}

/** Keeps the screen of the page up to date with tmux. */
function show(tmux: Tmux, { draw: onto, ran }: Events) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const redraw = () => {
    onto(draw(tmux));
    clearTimeout(timer);
    if (!tmux.rests) timer = setTimeout(rest, MOMENT);
  };
  const rest = () => {
    tmux.rest();
    redraw();
  };
  tmux.ran = ran;
  redraw();
  return {
    press(key: string) {
      tmux.press(key);
      redraw();
    },
    stop: () => clearTimeout(timer),
  };
}

export const startExercise: StartExercise = (id, events) => Promise.resolve(show(openScene(id), events));

export const lab: Lab<(tmux: Tmux) => boolean> = {
  tasks,
  start(events) {
    const tmux = openShop();
    return Promise.resolve({ ...show(tmux, events), meets: (goal) => goal(tmux) });
  },
};
