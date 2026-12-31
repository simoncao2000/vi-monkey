import { el } from "./dom.ts";
import { chapters } from "./lessons/chapters.ts";
import { exam } from "./views/exam.ts";
import { courses, lessons } from "./lessons/index.ts";
import type { Lesson } from "./lessons/types.ts";
import { titles } from "./titles.ts";
import { overview } from "./views/course.ts";
import { feedback } from "./views/feedback.ts";
import { keys, tmuxKeys, vimKeys } from "./views/keys.ts";
import { lab } from "./views/lab.ts";
import { lesson } from "./views/lesson.ts";
import { review } from "./views/review.ts";
import { run } from "./views/run.ts";
import { settings } from "./views/settings.ts";
import { stats } from "./views/stats.ts";

type Show = (root: HTMLElement, signal: AbortSignal) => void;
export type Page = {
  /** For the browser tab and search results, so it says more than the heading does. */
  title: string;
  description: string;
  /** The address of the menu link to mark. */
  section: string;
  /** Search engines should skip it: it shows the reader's own progress, or has nothing to find. */
  personal?: true;
  /** It has the list of chapters, which stays while the reader goes from one lesson to the next. */
  chapters?: true;
  show: Show;
};

const course =
  (name: keyof typeof courses): Show =>
  (root) =>
    overview(root, name);

/** As many whole sentences as a search result shows, which is about 160 characters. */
const summary = (text: string, more: string) => {
  const sentences = text.replaceAll("\n\n", " ").split(/(?<=[.!?]) (?=[A-Z`])/);
  let short = "";
  for (const sentence of sentences) {
    const next = `${short} ${sentence.replaceAll("`", "")}`.trim();
    if (short && next.length > 160) break;
    short = next;
  }
  return short.length + more.length < 160 ? `${short} ${more}` : short;
};

const lessonPage = (l: Lesson): [string, Page] => [
  `/lesson/${l.id}/`,
  {
    title: titles[l.id]!,
    description: summary(
      l.intro,
      `Learn it in free ${{ vim: "Vim", lazyvim: "LazyVim", tmux: "tmux" }[l.course ?? "vim"]} exercises.`,
    ),
    section: l.course ? `/${l.course}/` : "/",
    chapters: true,
    show: (root, signal) => lesson(root, signal, l.id),
  },
];

/** Every page, by its address. The app shows them, and the build writes each one to a file. */
export const pages = new Map<string, Page>([
  [
    "/",
    {
      title: "Learn Vim online: free interactive tutorial and practice",
      section: "/",
      chapters: true,
      show: course("vim"),
      description: `Learn Vim online for free with Vi-monkey (Vim Monkey): ${courses.vim.length} interactive lessons on motions, text objects, visual mode and macros. Exercises count your keystrokes.`,
    },
  ],
  [
    "/lazyvim/",
    {
      title: "Learn LazyVim keymaps online: free interactive practice",
      section: "/lazyvim/",
      chapters: true,
      show: course("lazyvim"),
      description: `Learn LazyVim's default keymaps with ${courses.lazyvim.length} free lessons. Press the keys for files, search, buffers, windows, code and git, and see what each one opens.`,
    },
  ],
  [
    "/tmux/",
    {
      title: "Learn tmux online: free key bindings tutorial and practice",
      section: "/tmux/",
      chapters: true,
      show: course("tmux"),
      description: `Learn tmux key bindings with ${courses.tmux.length} free lessons. Split and move between panes, manage windows and sessions, and copy text without the mouse.`,
    },
  ],
  [
    "/lazyvim/lab/",
    {
      title: "Try LazyVim online: the real one, in your browser",
      section: "/lazyvim/",
      chapters: true,
      show: (root, signal) => lab(root, signal, "lazyvim"),
      description:
        "Try LazyVim online without installing it. The real LazyVim runs in your browser. Find the bug in a small shop, fix it, and tidy up.",
    },
  ],
  [
    "/tmux/lab/",
    {
      title: "Try tmux online: a playground in your browser",
      section: "/tmux/",
      chapters: true,
      show: (root, signal) => lab(root, signal, "tmux"),
      description:
        "Try tmux online without installing it. Look after a small shop in your browser: read its log, split panes, restart the server and switch sessions.",
    },
  ],
  [
    "/vim-keys/",
    {
      title: "Vim cheat sheet: commands and motions to print",
      section: "/",
      show: vimKeys,
      description:
        "A printable Vim cheat sheet: motions, operators, text objects, visual mode, registers, marks and macros. Each key links to its free lesson.",
    },
  ],
  [
    "/lazyvim-keys/",
    {
      title: "LazyVim keymaps cheat sheet: every default key",
      section: "/lazyvim/",
      show: keys,
      description:
        "LazyVim's default keymaps on one printable page: files, search, buffers, windows, code, git, toggles and the file tree, with links to free lessons.",
    },
  ],
  [
    "/tmux-keys/",
    {
      title: "tmux cheat sheet: every key binding",
      section: "/tmux/",
      show: tmuxKeys,
      description:
        "Every tmux key binding on one printable page: panes, windows, sessions and copy mode, with a tmux.conf to download and links to free lessons.",
    },
  ],
  [
    "/run/",
    {
      title: "Vim speed test: timed 30 and 60 second runs",
      section: "/run/",
      show: run,
      description:
        "Test your Vim speed. Solve as many small edits as you can in 30 or 60 seconds, then see your exercises per minute, your accuracy and the shortest solutions.",
    },
  ],
  [
    "/review/",
    {
      title: "Review",
      description: "Exercises from the lessons that are due today.",
      section: "/review/",
      personal: true,
      show: review,
    },
  ],
  [
    "/stats/",
    { title: "Stats", description: "Your lessons and timed runs.", section: "/stats/", personal: true, show: stats },
  ],
  [
    "/settings/",
    {
      title: "Settings",
      description: "Pick a theme, and the Vim keymap you are used to. The most popular Neovim themes are here.",
      section: "/settings/",
      personal: true,
      show: settings,
    },
  ],
  [
    "/feedback/",
    {
      title: "Feedback",
      description: "Found a mistake, or is something missing? Write it here.",
      section: "/feedback/",
      personal: true,
      show: feedback,
    },
  ],
  ...lessons.map(lessonPage),
  ...chapters.map((chapter): [string, Page] => [
    `/exam/${chapter.id}/`,
    {
      title: `${chapter.section} exam`,
      description: `Practise what you have learned through ${chapter.section}.`,
      section: chapter.course === "vim" ? "/" : `/${chapter.course}/`,
      personal: true,
      chapters: true,
      show: (root, signal) => exam(root, signal, chapter),
    },
  ]),
]);

export const missing: Page = {
  title: "Page not found",
  description: "There is no page here.",
  section: "",
  personal: true,
  show: (root) =>
    root.append(
      el(
        "section",
        { class: "summary" },
        el("h1", {}, "There is no page here"),
        el("p", {}, "The link may be old."),
        el("div", { class: "actions" }, el("a", { class: "button", href: "/" }, "see all lessons")),
      ),
    ),
};

/** Shows the page for an address, with or without the slash at its end. */
export function show(path: string, signal: AbortSignal) {
  const main = document.querySelector<HTMLElement>("#main")!;
  const page = pages.get(path.replace(/\/*$/, "/")) ?? missing;
  if (!page.chapters) main.replaceChildren();
  page.show(main, signal);
  for (const link of document.querySelectorAll(".top a:not(.brand)")) {
    if (link.getAttribute("href") === page.section) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = page.title;
  return page;
}
