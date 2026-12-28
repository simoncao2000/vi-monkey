import { el, withKeys } from "../dom.ts";
import { courses, lessonById } from "../lessons/index.ts";
import { createPlayer } from "../player.ts";
import { CLEAN_TO_PASS, DRILLS_PER_LESSON, finishLesson, shuffle, type Result } from "../progress.ts";
import { drills, getData, setData } from "../store.ts";
import { withChapters } from "./chapters.ts";
import { keyTable } from "./examples.ts";
import { solutions } from "./results.ts";

export function lesson(root: HTMLElement, signal: AbortSignal, id: string) {
  const found = lessonById.get(id)!;
  const { title, intro, source, relative, course: name = "vim", panel } = found;
  const course = courses[name];
  const before = course[course.indexOf(found) - 1];
  const after = course[course.indexOf(found) + 1];

  const table = keyTable(found, signal);
  const showIntro = () => {
    const startButton = el("button", { type: "button", class: "button", "data-primary": true, onclick: showDrills }, "start the drills");
    withChapters(root, name, found,
      el("article", { class: "intro" },
        el("h1", {}, title),
        el("p", {}, ...withKeys(intro)),
        table.root,
        el("div", { class: "actions" }, startButton, el("a", { class: "text-link", href: source, target: "_blank", rel: "noopener" }, name === "vim" ? "read the Vim manual" : "read the docs")),
        el("p", { class: "note" }, `${DRILLS_PER_LESSON} drills. ${CLEAN_TO_PASS} clean ones pass the lesson. Par is the number of keys in the lesson's own solution. Clean means at or under par on the first try, without showing the keys.${relative && !panel ? " Line numbers count from the cursor in this lesson." : ""}`),
        el("div", { class: "steps" },
          before ? el("a", { class: "text-link", href: `/lesson/${before.id}/` }, `back: ${before.title.toLowerCase()}`) : el("span"),
          after ? el("a", { class: "text-link", href: `/lesson/${after.id}/` }, `next: ${after.title.toLowerCase()}`) : null),
      ),
    );
    startButton.focus();
  };

  const showDrills = () => {
    table.stop();
    const queue = shuffle(drills.filter((d) => d.lessonId === id)).slice(0, DRILLS_PER_LESSON);
    const results: Result[] = [];
    const next = () => {
      const drill = queue[results.length];
      if (!drill) {
        player.stop();
        return showSummary(results);
      }
      player.status.replaceChildren(el("strong", {}, `${results.length + 1}/${queue.length}`), ` ${title}`);
      player.play(drill, queue[results.length + 1]);
    };
    const player = createPlayer({ pause: 450, look: 2000, signal, onSolved: (r) => (results.push(r), next()) });
    withChapters(root, name, found, player.root);
    next();
  };

  const showSummary = (results: Result[]) => {
    const { data, passed } = finishLesson(getData(), id, results, new Date());
    setData(data);
    const clean = results.filter((r) => r.clean).length;
    const again = el("button", { type: "button", class: passed ? "button second" : "button", "data-primary": !passed, onclick: showDrills }, passed ? "practise again" : "try again");
    const onward = passed && (after
      ? el("a", { class: "button", href: `/lesson/${after.id}/`, "data-primary": true }, `next: ${after.title.toLowerCase()}`)
      : el("a", { class: "button", href: "/run/", "data-primary": true }, "start a run"));
    withChapters(root, name, found,
      el("section", { class: "summary" },
        el("h1", {}, passed ? `${title}: passed` : `${title}: not yet`),
        el("p", {}, `${clean} of ${results.length} clean. ${passed ? "This lesson comes back for review tomorrow." : `You need ${CLEAN_TO_PASS} to pass.`}`),
        el("div", { class: "actions" }, onward, again),
        solutions(results),
      ),
    );
    (onward || again).focus();
  };

  showIntro();
}
