import { el } from "../dom.ts";
import type { chapters } from "../lessons/chapters.ts";
import { finishExam } from "../practice/exam.ts";
import { createPlayer } from "../practice/player.ts";
import { cleanToPass, type Result } from "../practice/progress.ts";
import { exams, getData, setData } from "../practice/store.ts";
import { drawTheme } from "../settings.ts";
import { withChapters } from "./chapters.ts";
import { solutions } from "./results.ts";

export function exam(root: HTMLElement, signal: AbortSignal, chapter: (typeof chapters)[number]) {
  const { course, section, id, after } = chapter;
  const questions = exams[id]!;
  const needed = cleanToPass(questions.length);
  const onward = (style: string) =>
    el(
      "a",
      { class: style, href: after ? `/lesson/${after.id}/` : course === "vim" ? "/" : `/${course}/` },
      after ? `next: ${after.title.toLowerCase()}` : "back to course",
    );
  const body = el("section", { "aria-label": `${section} exam` });
  const update = withChapters(root, course, id, body, el("div", { class: "steps" }, el("span"), onward("text-link")));

  function start() {
    const round = new AbortController();
    const results: Result[] = [];
    const player = createPlayer({
      pause: 450,
      signal: AbortSignal.any([round.signal, signal]),
      exam: true,
      onSolved(result) {
        results.push(result);
        if (results.length < questions.length) next();
        else {
          round.abort();
          finish(results);
        }
      },
    });
    function next() {
      player.status.replaceChildren(el("strong", {}, `${results.length + 1}/${questions.length}`), ` ${section} exam`);
      player.play(questions[results.length]!);
    }
    body.replaceChildren(player.root);
    next();
  }

  function finish(results: Result[]) {
    const { right, data } = finishExam(getData(), id, results);
    setData(data);
    drawTheme();
    update();
    const passed = right >= needed;
    const again = el(
      "button",
      { type: "button", class: passed ? "button second" : "button", onclick: start },
      "try again",
    );
    const next = onward(passed ? "button" : "button second");
    body.replaceChildren(
      el(
        "div",
        { class: "summary" },
        el("h1", {}, `${right} of ${results.length} right`),
        el("p", {}, passed ? `${section} exam passed.` : `You need ${needed} right to pass.`),
        el("div", { class: "actions" }, ...(passed ? [next, again] : [again, next])),
        solutions(results, true),
      ),
    );
    (passed ? next : again).focus();
  }

  const begin = el("button", { type: "button", class: "button", onclick: start }, "start exam");
  body.append(
    el(
      "div",
      { class: "summary" },
      el("h1", {}, `${section} exam`),
      el(
        "p",
        {},
        `Answer ${needed} of ${questions.length} questions correctly to pass. Each question has a key limit. There are no hints.`,
      ),
      begin,
    ),
  );
  begin.focus();
}
