import { el } from "../dom.ts";
import { label } from "../keys.ts";

/** One box for each key of the shortest answer. The keys typed so far fill them. */
export function createSlots(countOnly = false) {
  const list = el("ol", { class: "slots", "aria-hidden": "true" });
  const count = el("p", { class: "count" });
  return {
    parts: countOnly ? [count] : [list, count],
    /** `answer` fills the boxes after `kept`. `pressed` also counts keys that were wrong. */
    draw({ kept, pressed, par, answer }: { kept: string[]; pressed: number; par: number; answer: string[] }) {
      count.textContent = `${pressed} / ${par} keys`;
      if (countOnly) return;
      const total = Math.max(par, kept.length);
      const kindOf = (i: number) => {
        if (i < kept.length) return i < par ? "hit" : "over";
        return i < answer.length ? "hint" : "open";
      };
      list.replaceChildren(
        ...Array.from({ length: total }, (_, i) => el("li", { class: kindOf(i) }, label(kept[i] ?? answer[i] ?? ""))),
      );
      const current = list.children[Math.min(kept.length, total - 1)] as HTMLElement;
      list.scrollLeft = current.offsetLeft - list.offsetLeft - list.clientWidth / 2;
      count.classList.toggle("over", pressed > par);
    },
  };
}
