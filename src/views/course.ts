import { el } from "../dom.ts";
import { courses } from "../lessons/index.ts";
import { canRunLive } from "../terminal/live.ts";
import { DRILLS_PER_LESSON } from "../practice/progress.ts";
import { withChapters } from "./chapters.ts";

const ABOUT: Record<keyof typeof courses, [title: string, covers: string]> = {
  vim: [
    "Learn Vim by pressing the keys",
    "Vim motions, operators, text objects, visual mode, search, registers and macros",
  ],
  lazyvim: [
    "Learn LazyVim's keymaps",
    "LazyVim's default keys: files, search, buffers, windows, code, git and the file tree",
  ],
  tmux: ["Learn tmux's key bindings", "tmux panes, windows, sessions and copy mode"],
};

/** What a course is about, for a reader who has not passed any of it yet. */
export function overview(root: HTMLElement, name: keyof typeof courses) {
  const [title, covers] = ABOUT[name];
  const first = courses[name][0]!;
  const start = el(
    "a",
    { class: "button", href: `/lesson/${first.id}/`, "data-primary": true },
    `start: ${first.title.toLowerCase()}`,
  );
  withChapters(
    root,
    name,
    null,
    el(
      "article",
      { class: "intro" },
      el("h1", {}, title),
      el(
        "p",
        {},
        `${courses[name].length} short lessons on ${covers}. Read what a key does, watch an example, then press it yourself in ${DRILLS_PER_LESSON} drills that count your keystrokes.`,
      ),
      el(
        "div",
        { class: "actions" },
        start,
        canRunLive && name !== "vim" && el("a", { class: "text-link", href: `/${name}/sandbox/` }, "open the sandbox"),
      ),
      el(
        "p",
        { class: "note" },
        "Free, with no account. Your progress stays in this browser. Start anywhere: no lesson is locked.",
      ),
    ),
  );
  start.focus();
}
