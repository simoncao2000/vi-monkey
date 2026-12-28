import { el } from "../dom.ts";
import type { Drill } from "../lessons/types.ts";
import { lessonById } from "../lessons/index.ts";
import type { Cursor } from "./live.ts";
import { screenId, type Screens } from "./screens.ts";
import screensJson from "../data/screens.json" with { type: "json" };

const { styles, rows, screens, keys } = screensJson as unknown as Screens;
const runsOf = rows.map((row) => row.map((part, i) => (i % 2 ? styles[part as number]! : String(part))));

/** What a drill on a LazyVim or tmux command is recorded as. Drills on text have no recording. */
export const recordingId = ({ lessonId, keys: pressed, goal }: Pick<Drill, "lessonId" | "keys" | "goal">) => {
  const lesson = lessonById.get(lessonId)!;
  return goal.kind === "command" && lesson.course ? screenId(lesson.panel, pressed) : undefined;
};
export const recordingOf = (id: string) => keys[id];

/** How many columns a terminal gives the text. A font other than the page's may draw it wider or narrower. */
const cells = (text: string) =>
  [...text.replace(/[\p{M}\u200d]/gu, "")].reduce((n, c) => n + (/\p{Emoji_Presentation}/u.test(c) ? 2 : 1), 0);
const widthOf = (text: string) => (/[^ -~]/.test(text) ? `;width:${cells(text)}ch` : "");

/** Draws screens of LazyVim and tmux, recorded or live. */
export function createScreen() {
  const cursor = el("i");
  const root = el("pre", { class: "screen", role: "img" }, cursor);
  const lines: HTMLElement[] = [];
  const shown: string[][] = [];
  const draw = (next: string[][], at: Cursor | undefined) => {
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
  };
  const name = (label: string) => root.setAttribute("aria-label", label);
  return {
    root,
    drawLive: (next: string[][], at: Cursor | undefined) => (name("Live terminal"), draw(next, at)),
    drawRecorded: (n: number) => (
      name("Recorded terminal"),
      draw(
        screens[n]!.rows.map((row) => runsOf[row]!),
        screens[n]!.cursor,
      )
    ),
  };
}
