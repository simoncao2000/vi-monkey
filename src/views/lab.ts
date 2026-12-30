import { el, withKeys } from "../dom.ts";
import { isModifier, labKeyOf } from "../keys.ts";
import { follow } from "../lab/follow.ts";
import type { Lab, Program } from "../lab/lab.ts";
import { createDimmer } from "../practice/dim.ts";
import { mayWarmUp } from "../practice/live.ts";
import { getData, setData } from "../practice/store.ts";
import { withChapters } from "./chapters.ts";
import { createLabView } from "./lab-view.ts";

const LABS = {
  lazyvim: {
    name: "LazyVim",
    about: "This is the real LazyVim, running in your browser. You work on a small shop, and its checkout is broken.",
    note: "It is a download of 4 MB. Git, language servers and the terminal do not work in a browser, so they are left out.",
    starting: "Starting LazyVim… The first time, this downloads 4 MB.",
    preview: " e",
    load: async () => (await import("../lab/lazyvim/index.ts")).lab as Lab<unknown>,
  },
  tmux: {
    name: "tmux",
    about:
      "This is our own copy of tmux, made for the browser. You look after a small shop, and its checkout is broken.",
    note: "It has the keys of the lessons, and a small shell with a few commands.",
    starting: "Starting tmux…",
    preview: "tmux <C-b>c",
    load: async () => (await import("../lab/tmux/index.ts")).lab as Lab<unknown>,
  },
};

/** A live terminal, and tasks that are done when the terminal shows what they ask for. */
export function lab(root: HTMLElement, signal: AbortSignal, id: keyof typeof LABS) {
  const { name, about, note, starting, preview, load } = LABS[id];
  const start = () => void open();
  const view = createLabView({ name, preview, onStart: start, onHint: showHint });
  const { stage, door, message } = view;
  withChapters(
    root,
    id,
    "lab",
    el(
      "article",
      { class: "intro" },
      el("h1", {}, `Try ${name} in your browser`),
      el("p", {}, about),
      el("p", { class: "note" }, note),
      el("p", { class: "note needs-keyboard" }, "You need a real keyboard for this."),
    ),
    view.root,
  );

  const dimmer = createDimmer(signal);
  let tasks: Lab<unknown>["tasks"] = [];
  let done = getData().labs?.[id] ?? 0;
  let program: Program | undefined;
  let following: ReturnType<typeof follow> | undefined;
  /** Goes up with every start, so what an older program still sends is left out. */
  let turn = 0;

  const showTask = () =>
    view.showTask(
      `${Math.min(done + 1, tasks.length)}/${tasks.length}`,
      tasks[done]?.prompt ?? "You did every task. Play on, or start over to do them again.",
    );
  function showHint() {
    message.replaceChildren(...withKeys(tasks[done]?.hint ?? ""));
    stage.focus({ preventScroll: true });
  }
  function finish(task: { prompt: string }) {
    done++;
    setData({ ...getData(), labs: { ...getData().labs, [id]: done } });
    message.textContent = `Done: ${task.prompt}`;
    showTask();
  }
  function close() {
    turn++;
    following?.stop();
    program = following = undefined;
  }

  /** Starts the program, or starts it again with fresh files. The task stays, except after the last one. */
  async function open() {
    close();
    const now = turn;
    door.remove();
    view.root.classList.remove("shut");
    stage.tabIndex = 0;
    message.textContent = "";
    view.hold(starting);
    try {
      const found = await load();
      tasks = found.tasks;
      if (done >= tasks.length) done = 0;
      showTask();
      const started = await found.start({
        draw(picture) {
          if (now !== turn) return;
          view.screen.draw(picture);
          void following?.check();
        },
        ended: (reason) => now === turn && view.hold(`${reason} Start over to go on.`),
      });
      if (now !== turn) return started.stop();
      program = started;
      following = follow(started, () => tasks[done], finish);
      view.hold("Click or press any key to continue");
      stage.focus({ preventScroll: true });
      view.root.scrollIntoView({ block: "start" });
      view.root.classList.toggle("away", document.activeElement !== stage);
      void following.check();
    } catch (error) {
      if (now === turn) view.hold(`${name} could not start: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /** What a key does now, if it is not one for the page. `reading` says that nothing has the focus. */
  function actionOf(e: KeyboardEvent, reading: boolean): (() => void) | undefined {
    if (door.isConnected) return reading && e.key === "Enter" && !e.ctrlKey ? start : undefined;
    if (e.ctrlKey && e.key === "Enter") return start;
    if (e.ctrlKey && e.key === "/") return showHint;
    // Shift and Tab leave the terminal, or there would be no way out with the keyboard.
    if (!program || (e.key === "Tab" && (e.shiftKey || reading))) return;
    if (reading) return () => stage.focus();
    return () => {
      program?.press(labKeyOf(e));
      dimmer.start();
    };
  }

  stage.addEventListener("focus", () => program && view.root.classList.remove("away"));
  stage.addEventListener("blur", () => view.root.classList.add("away"));
  document.addEventListener(
    "keydown",
    (e) => {
      const reading = document.activeElement === document.body || document.activeElement === root;
      if (isModifier(e) || e.isComposing || e.metaKey || !(reading || document.activeElement === stage)) return;
      const act = actionOf(e, reading);
      if (!act) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      act();
    },
    { capture: true, signal },
  );
  // If it fails, the start tells the reader.
  if (mayWarmUp())
    load()
      .then(({ warmUp }) => warmUp?.(signal))
      .catch(() => {});
  signal.addEventListener("abort", close);
  root.focus({ preventScroll: true });
}
