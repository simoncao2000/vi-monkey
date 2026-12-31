import { el, withKeys } from "../dom.ts";
import { courses } from "../lessons/index.ts";
import { progressOf } from "../practice/progress.ts";
import { getData } from "../practice/store.ts";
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

/** The start page of a course: what it is about, and the first lesson not passed yet. */
export function overview(root: HTMLElement, name: keyof typeof courses) {
  const [title, covers] = ABOUT[name];
  const course = courses[name];
  const left = course.filter((l) => !progressOf(getData(), l.id).passed);
  const passed = course.length - left.length;
  // With every lesson passed, it starts from the first one again.
  const next = left[0] ?? course[0]!;
  const start = el(
    "a",
    { class: "button", href: `/lesson/${next.id}/`, "data-primary": true },
    `${passed > 0 && left.length > 0 ? "continue" : "start"}: ${next.title.toLowerCase()}`,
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
        `${course.length} short lessons on ${covers}. Read what a key does, watch an example, then practice with exercises.`,
      ),
      el(
        "div",
        { class: "actions" },
        start,
        name !== "vim" && el("a", { class: "button second", href: `/${name}/lab/` }, "try it in your browser"),
      ),
      name === "vim" &&
        passed === 0 &&
        el(
          "p",
          { class: "note" },
          ...withKeys(
            'To change "red" to "blue" in Vim, start in normal mode with the cursor on "r". Press `cw`, type "blue", then press `Esc`. ',
          ),
          el("a", { href: "/lesson/change-words/" }, "Practice changing words"),
          " or open the ",
          el("a", { href: "/vim-keys/" }, "Vim cheat sheet"),
          ".",
        ),
      el(
        "p",
        { class: "note" },
        passed > 0
          ? `You have passed ${passed} of ${course.length} lessons.`
          : "Vi-monkey, the Vim monkey, is free, with no account. Your progress stays in this browser. Start anywhere: no lesson is locked.",
      ),
    ),
  );
  start.focus();
}
