type Exercise = {
  root: HTMLElement;
  stage: HTMLElement;
  restart: () => void;
  showHint: () => void;
  focus: () => void;
};

/** Whether a key pressed outside the exercise is meant for it. On a focused button or link, Enter, Space and Tab keep their usual job. */
const resumes = ({ key }: KeyboardEvent) =>
  document.activeElement === document.body ? key !== "Tab" && key !== "Shift" : key.length === 1 && key !== " ";

/** While the exercise is out of view, the keys are for reading the page. */
function inView(stage: HTMLElement) {
  const { top, bottom } = stage.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight;
}

/** The keys that work wherever the focus is: restart, hints, and any key to come back to the exercise. */
export function addShortcuts({ root, stage, restart, showHint, focus }: Exercise, signal: AbortSignal) {
  const press = (e: KeyboardEvent) => {
    if (!root.isConnected || root.classList.contains("shut")) return;
    if (e.ctrlKey && (e.key === "Enter" || e.key === "/")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Enter") restart();
      else showHint();
      return;
    }
    if (!root.classList.contains("away") || e.metaKey || e.ctrlKey || e.altKey) return;
    // The search box of the chapters list takes text of its own.
    if (e.target instanceof HTMLInputElement || !resumes(e) || !inView(stage)) return;
    e.preventDefault();
    focus();
  };
  document.addEventListener("keydown", press, { capture: true, signal });
}
