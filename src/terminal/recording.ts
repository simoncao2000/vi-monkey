import { el } from "../dom.ts";
import type { Exercise } from "../lessons/types.ts";
import { lessonById } from "../lessons/index.ts";
import { MENU, MENUS_FROM, panelOf, screenId, type Cursor, type Screens } from "./screens.ts";
import screensJson from "../data/screens.json" with { type: "json" };

const { styles, rows, screens, starts, after } = screensJson as unknown as Screens;
const runsOf = rows.map((row) => row.map((part, i) => (i % 2 ? styles[part as number]! : String(part))));

/** What an exercise on a LazyVim or tmux command is recorded as. Exercises on text have no recording. */
export const recordingId = ({ lessonId, keys: pressed, goal }: Pick<Exercise, "lessonId" | "keys" | "goal">) => {
  const lesson = lessonById.get(lessonId)!;
  return goal.kind === "command" && lesson.course ? screenId(lesson.panel, pressed) : undefined;
};

/** `rows` holds text and style by turns. */
export type Picture = { rows: string[][]; cursor?: Cursor };
const pictures = screens.map((screen): Picture => ({ ...screen, rows: screen.rows.map((row) => runsOf[row]!) }));

/** How many columns a terminal gives the text. A font other than the page's may draw it wider or narrower. */
const cells = (text: string) =>
  [...text.replace(/[\p{M}\u200d]/gu, "")].reduce((n, c) => n + (/\p{Emoji_Presentation}/u.test(c) ? 2 : 1), 0);
const widthOf = (text: string) => (/[^ -~]/.test(text) ? `;width:${cells(text)}ch` : "");

/** The part of a row between two columns. */
function cut(runs: string[], from: number, to = Infinity) {
  let x = 0;
  return runs.flatMap((text, i) => {
    if (i % 2) return [];
    let part = "";
    for (const c of text) {
      if (x >= from && x < to) part += c;
      x += cells(c);
    }
    return part ? [part, runs[i + 1]!] : [];
  });
}
/** Puts the menu of one screen, a box at its right edge, on another screen. */
function withMenu(under: Picture, menu: Picture): Picture | undefined {
  const text = menu.rows.map((runs) => runs.filter((_, i) => i % 2 === 0).join(""));
  if (!text.some((row) => row.includes(MENU))) return undefined;
  const [top, bottom] = ["╭", "╰"].map((corner) => text.findLastIndex((row) => row.includes(corner)));
  const left = cells(text[top!]!.slice(0, text[top!]!.lastIndexOf("╭")));
  return {
    ...under,
    rows: under.rows.map((row, y) =>
      y < top! || y > bottom! ? row : [...cut(row, 0, left), ...cut(menu.rows[y]!, left)],
    ),
  };
}

/** The screen after these keys, in place of the command with this recording. They may be the start of any command. */
export function screenAfter(id: string, typed: string): Picture | undefined {
  const start = starts[id];
  if (start === undefined) return undefined;
  if (typed === "") return pictures[start];
  const own = after[start]![typed];
  if (own !== undefined) return pictures[own];
  // Other screens have only the menus of their own command, so the rest comes from the screen that has them all.
  const menus = starts[MENUS_FROM[panelOf(id)] ?? ""];
  const menu = menus === undefined ? undefined : after[menus]![typed];
  return menu === undefined ? undefined : withMenu(pictures[start]!, pictures[menu]!);
}

/** Draws the screens of LazyVim and tmux, recorded ones or a lab's. */
export function createScreen(name = "Recorded terminal") {
  const cursor = el("i");
  const root = el("pre", { class: "screen", role: "img", "aria-label": name }, cursor);
  const lines: HTMLElement[] = [];
  const shown: string[][] = [];
  return {
    root,
    draw({ rows: next, cursor: at }: Picture) {
      next.forEach((runs, y) => {
        if (runs === shown[y]) return;
        shown[y] = runs;
        lines[y] ??= cursor.insertAdjacentElement("beforebegin", el("div")) as HTMLElement;
        lines[y].replaceChildren(
          ...runs.flatMap((text, i) => (i % 2 ? [] : [el("span", { style: runs[i + 1] + widthOf(text) }, text)])),
        );
      });
      cursor.hidden = !at;
      if (!at) return;
      cursor.className = at[2] ? "bar" : "";
      cursor.style.cssText = `--x:${at[0]};--y:${at[1]}`;
    },
  };
}
