import { clock, paneNumbers } from "../digits.ts";
import { LAYOUTS, moveLine, neighbours, replace, split, spread, type Side } from "../layout.ts";
import { byLeft, Problem, ROOM, type Pane } from "../state.ts";
import { beside, lastOf, type Commands, type Flags } from "./kit.ts";

const SIDES: Record<string, Side> = { L: "left", R: "right", U: "up", D: "down" };
const sideOf = (flags: Flags) => Object.entries(SIDES).find(([flag]) => flags[flag])?.[1];

export const paneCommands: Commands = {
  "split-window": {
    flags: "hvbc:",
    run(tmux, { h: across = false }) {
      const { pane, window } = tmux;
      const box = tmux.allBoxes.get(pane)!;
      if ((across ? box.width : box.height) < 3) throw new Problem("no space for a new pane");
      const added = tmux.newPane([], pane.shell.folder);
      window.layout = split(window.layout, ROOM, pane, { across: Boolean(across), added });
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
      window.layout = moveLine(window.layout, ROOM, pane, { side, cells: Number(cells) || 1 });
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
};
