import { el, keyList } from "../dom.ts";
import type { Lesson } from "../lessons/types.ts";
import { exampleFor, playExample } from "./examples.ts";

/** An example takes its room bit by bit, or gives it back, so what is below it moves along. A second click goes on from there. */
function fold(box: HTMLElement, open: boolean) {
  const { height, marginTop, paddingBlock, opacity } = getComputedStyle(box);
  const now = { height, marginTop, paddingBlock, opacity };
  // The margin takes away the gap above the row.
  const shut = { height: "0", marginTop: "-0.7rem", paddingBlock: "0", opacity: 0 };
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return box.animate(open ? [shut, now] : [now, shut], {
    duration: still ? 0 : open ? 260 : 180,
    // As --ease-slide in base.css.
    easing: "cubic-bezier(0.32, 0.72, 0, 1)",
    fill: open ? "none" : "forwards",
  });
}

/** The lesson's keys. Each can show an example, one at a time because the Vim engine is shared. */
export function keyTable(lesson: Lesson, signal: AbortSignal) {
  /** Closes the open example, at once or bit by bit. */
  let stop = (_folding = false) => {};
  let played = false;
  signal.addEventListener("abort", () => stop());
  const rows = lesson.table.flatMap(([keys, meaning]) => {
    const cells = [el("dt", {}, keyList(keys)), el("dd", {}, meaning)];
    const found = exampleFor(lesson, keys);
    if (!found) return cells;
    const box = el("dd", { class: "example", hidden: true });
    const button = el("button", { type: "button", class: "quiet" });
    const name = (verb: string) => {
      button.textContent = `${verb} example`;
      button.setAttribute("aria-label", `${verb} example: ${keys}`);
    };
    name("show");
    let open = false;
    let clear = () => {};
    button.addEventListener("click", () => {
      const opening = !open;
      stop(true);
      if (!opening) return;
      // It may still be closing.
      clear();
      open = played = true;
      box.hidden = false;
      box.inert = false;
      name("hide");
      const example = playExample(found, lesson, box);
      let motion = fold(box, true);
      const follow = () => {
        if (!open) return;
        box.scrollIntoView({ block: "nearest" });
        if (motion.playState === "running") requestAnimationFrame(follow);
      };
      follow();
      clear = () => {
        clear = () => {};
        motion.cancel();
        example.destroy();
        box.hidden = true;
      };
      stop = (folding) => {
        stop = () => {};
        open = false;
        name("show");
        example.halt();
        if (!folding) clear();
        else {
          box.inert = true;
          motion = fold(box, false);
          motion.onfinish = clear;
        }
      };
    });
    return [...cells, el("dd", { class: "show" }, button), box];
  });
  return {
    root: el("dl", {}, ...rows),
    /** Says whether an example has played since the last time, also one that is closed again. */
    stop: () => {
      stop();
      const had = played;
      played = false;
      return had;
    },
  };
}
