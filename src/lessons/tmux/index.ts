import { startHere } from "./start-here.ts";
import { panes } from "./panes.ts";
import { windows } from "./windows.ts";
import { sessions } from "./sessions.ts";
import { copyMode } from "./copy-mode.ts";
import { everythingElse } from "./everything-else.ts";

/** The chapters, in the order of the course. */
export const tmux = [...startHere, ...panes, ...windows, ...sessions, ...copyMode, ...everythingElse];
