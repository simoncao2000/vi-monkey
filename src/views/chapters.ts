import { el, keyList } from "../dom.ts";
import { examId } from "../lessons/chapters.ts";
import { courses } from "../lessons/index.ts";
import type { Lesson } from "../lessons/types.ts";
import { cleanToPass, progressOf } from "../practice/progress.ts";
import { exams, getData } from "../practice/store.ts";
import { getSettings, setSettings } from "../settings.ts";
import { tmuxSettings } from "./keys.ts";

const tick = () => {
  const mark = el("span", { class: "tick", role: "img", "aria-label": "passed" });
  mark.innerHTML =
    '<svg viewBox="0 0 8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4.4 3.1 6.5 7 1.7"/></svg>';
  return mark;
};

/**
 * Lays the page out once and then slides the part from where it was on screen, so nothing is laid out again on every
 * frame. A second click during the slide starts from there.
 */
function slide(part: HTMLElement, change: () => void) {
  const from = part.getBoundingClientRect().x;
  for (const running of part.getAnimations()) running.cancel();
  change();
  const by = from - part.getBoundingClientRect().x;
  if (by === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // As --ease-slide in base.css.
  const easing = "cubic-bezier(0.32, 0.72, 0, 1)";
  part.animate({ transform: [`translateX(${by}px)`, "none"] }, { duration: 280, easing });
}

/** Whether a search finds a lesson: by the start of one of its keys, or by its name or chapter. */
const finds = (typed: string, { keys, title, section }: Lesson) =>
  ` ${keys}`.includes(` ${typed}`) ||
  (typed.length > 1 && `${title} ${section}`.toLowerCase().includes(typed.toLowerCase()));

/** What is next to the list. */
type Current = Lesson | string | null;

/** Where the reader left the list, so it does not jump when another lesson opens. */
let scrolled = 0;

/** The chapters of a course, each with a filter for the search, and the links in them. */
function chapterSections(name: keyof typeof courses) {
  const lessons = courses[name];

  const links = new Map<Current, HTMLElement>();
  const row = (l: Lesson) => {
    const link = el("a", { href: `/lesson/${l.id}/` }, el("span", { class: "title" }, l.title), keyList(l.keys));
    links.set(l, link);
    return el("li", {}, link);
  };
  const chapters = [...new Set(lessons.map((l) => l.section))].map((section, i) => {
    const own = lessons.filter((l) => l.section === section);
    const rows = own.map(row);
    const id = examId(name, section);
    const link = el("a", { href: `/exam/${id}/` }, el("span", { class: "title" }, "Exam"));
    links.set(id, link);
    const examRow = el("li", {}, link);
    const chapter = el("section", {}, el("h2", {}, `${i + 1}. ${section}`), el("ul", {}, ...rows, examRow));
    const filter = (typed: string) => {
      rows.forEach((r, n) => (r.hidden = !finds(typed, own[n]!)));
      examRow.hidden = !!typed && !(typed.length > 1 && `exam ${section}`.toLowerCase().includes(typed.toLowerCase()));
      chapter.hidden = examRow.hidden && rows.every((r) => r.hidden);
    };
    return { chapter, filter };
  });
  if (name !== "vim") {
    const link = el("a", { href: `/${name}/lab/` }, el("span", { class: "title" }, "Real-world practice"));
    links.set("lab", link);
    const lab = el("section", {}, el("h2", {}, "Lab"), el("ul", {}, el("li", {}, link)));
    chapters.unshift({ chapter: lab, filter: (typed) => (lab.hidden = !"lab".startsWith(typed.toLowerCase())) });
  }
  return { links, chapters };
}

const NOTES: Record<keyof typeof courses, () => (string | Node)[]> = {
  vim: () => [],
  lazyvim: () => ["These are LazyVim's default keys. Chapters 1 to 6 are the everyday ones."],
  tmux: () => ["tmux's own keys, and the most used extra ones. Those need ", tmuxSettings("these settings"), "."],
};

/** The list of a course. `update` marks the current row and the lessons that are passed by now. */
function chapterList(name: keyof typeof courses) {
  const { links, chapters } = chapterSections(name);
  const none = el("p", { class: "note", role: "status" });
  const search = el("input", {
    type: "search",
    placeholder: "find a key or a lesson",
    "aria-label": "find a key or a lesson",
    autocomplete: "off",
    spellcheck: "false",
    oninput() {
      find();
      list.scrollTop = 0;
    },
  });
  const find = () => {
    const typed = search.value.trim();
    for (const { filter } of chapters) filter(typed);
    none.textContent = chapters.every((c) => c.chapter.hidden) ? "No lesson has that key or name." : "";
  };
  const note = NOTES[name]();
  const list = el(
    "nav",
    { class: "chapters", "aria-label": "Chapters", onscroll: () => (scrolled = list.scrollTop) },
    note.length > 0 && el("p", { class: "note" }, ...note),
    el("div", { class: "find" }, search),
    none,
    ...chapters.map((c) => c.chapter),
    el("p", { class: "note every-key" }, el("a", { href: `/${name}-keys/` }, "See every key on one page")),
  );

  const update = (current: Current) => {
    search.value = "";
    find();
    const data = getData();
    for (const [of, link] of links) {
      if (of === current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
      const questions = typeof of === "string" ? exams[of] : undefined;
      const passed = questions
        ? (data.exams?.[of as string] ?? 0) >= cleanToPass(questions.length)
        : typeof of === "object" && !!of && progressOf(data, of.id).passed;
      if (!passed || link.classList.contains("done")) continue;
      link.classList.add("done");
      link.prepend(tick());
    }
    scrollToRow(list);
  };
  return { list, update };
}

/** Keeps the current row in view, between the search box, with room for its chapter heading, and the link at the bottom. */
function scrollToRow(list: HTMLElement) {
  const row = list.querySelector<HTMLElement>("[aria-current]");
  if (!row) return;
  const { offsetTop, offsetHeight } = row;
  list.scrollTop = Math.min(Math.max(scrolled, offsetTop + offsetHeight + 96 - list.clientHeight), offsetTop - 112);
}

// As in chapters.css.
const roomy = () => window.matchMedia("(min-width: 80rem)").matches;

/** The page for a course: room for a lesson, and the list beside it, which can be closed. */
function createFrame(name: keyof typeof courses) {
  const { list, update } = chapterList(name);
  let open = false;
  const toggle = el("button", {
    type: "button",
    class: "toggle button second small",
    title: "hide or show chapters",
    onclick() {
      open = !open;
      if (roomy()) {
        setSettings({ chapters: open });
        slide(lesson, draw);
      } else draw();
      if (open) list.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
    },
  });
  toggle.innerHTML =
    '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="3.5" width="16" height="13" rx="2"/><path d="M7.500 3.500v13"/></svg><span>chapters</span>';
  const lesson = el("div", { class: "lesson" });
  // The lesson comes first, so Tab reaches it before a long list of links.
  const root = el("div", { class: "with-chapters" }, lesson, el("div", { class: "side" }, toggle, list));
  const draw = () => {
    root.classList.toggle("closed", !open);
    toggle.setAttribute("aria-expanded", String(open));
    scrollToRow(list);
  };
  return {
    name,
    root,
    update,
    show(current: Current, content: Node[]) {
      lesson.replaceChildren(...content);
      root.classList.toggle("overview", current === null);
      open = roomy() ? getSettings().chapters : current === null;
      update(current);
      draw();
    },
  };
}
let frame: ReturnType<typeof createFrame> | undefined;

/**
 * Shows a lesson, or what a course is about, with the list of every chapter beside it. Where the window has no room for
 * both, the list starts closed above a lesson, and is always open below what a course is about. Another lesson of the
 * same course keeps the list, so nothing flashes under the mouse. Returns what brings the list up to date with the progress.
 */
export function withChapters(root: HTMLElement, name: keyof typeof courses, current: Current, ...content: Node[]) {
  if (frame?.name !== name || !root.contains(frame.root)) {
    frame = createFrame(name);
    root.replaceChildren(frame.root);
  }
  const { update } = frame;
  frame.show(current, content);
  return () => update(current);
}
