import { el, withKeys } from "../dom.ts";
import { isModifier, labKeyOf } from "../keys.ts";
import type { Lab } from "../lab/lab.ts";
import { createDimmer } from "../practice/dim.ts";
import { mayWarmUp } from "../practice/live.ts";
import { getData, setData } from "../practice/store.ts";
import { createScreen, screenAfter, type Picture } from "../terminal/recording.ts";
import { withChapters } from "./chapters.ts";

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
  const status = el("p", { class: "status" });
  const prompt = el("h2", { class: "prompt" });
  const message = el("p", { class: "message", role: "status" });
  const cover = el("p", { class: "resume" });
  const screen = createScreen(`${name} terminal`);
  // Behind the button is a recorded screen, until the program draws its own.
  screen.draw(screenAfter(preview, "")!);
  const door = el(
    "button",
    { type: "button", class: "door", onclick: () => void open() },
    el("span", { class: "button" }, `start ${name}`, el("kbd", {}, "enter")),
  );
  const stage = el(
    "div",
    { class: "stage", role: "application", "aria-label": `${name}. Press shift and tab to leave it.` },
    el("div", { class: "recording" }, screen.root),
    cover,
    door,
  );
  const button = (text: string, keys: string, onclick: () => void) =>
    el("button", { type: "button", class: "quiet", onclick }, text, el("kbd", {}, keys));
  const drill = el(
    "section",
    { class: "drill recorded lab shut away", "aria-label": `${name} lab` },
    status,
    prompt,
    stage,
    message,
    el(
      "div",
      { class: "controls" },
      button("start over", "ctrl+enter", () => void open()),
      button("hint", "ctrl+/", () => showHint()),
    ),
  );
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
    drill,
  );

  const dimmer = createDimmer(signal);
  let found: Lab<unknown> | undefined;
  let program: Awaited<ReturnType<Lab<unknown>["start"]>> | undefined;
  /** Goes up with every start, so what an older program still sends is left out. */
  let turn = 0;
  let done = getData().labs?.[id] ?? 0;
  /** The goal of the task was not met yet, so it counts once it is. */
  let armed = false;

  const showTask = () => {
    const { tasks } = found!;
    status.replaceChildren(el("strong", {}, `${Math.min(done + 1, tasks.length)}/${tasks.length}`), `${name} lab`);
    prompt.textContent = tasks[done]?.prompt ?? "You did every task. Play on, or start over to do them again.";
    armed = false;
  };
  function showHint() {
    message.replaceChildren(...withKeys(found?.tasks[done]?.hint ?? ""));
    stage.focus({ preventScroll: true });
  }
  const hold = (text: string) => {
    cover.textContent = text;
    drill.classList.add("away");
  };

  /** The start whose program still has a question to answer. A closed program may never answer, and then no longer counts. */
  let asking = 0;
  let askAgain = false;
  /** Asks the program whether the task is done. Only one question is open at a time, and the last screen always gets one. */
  async function check() {
    if (!program) return;
    if (asking === turn) {
      askAgain = true;
      return;
    }
    const now = (asking = turn);
    do {
      askAgain = false;
      const task = found!.tasks[done];
      const met = task && (await program.meets(task.goal));
      if (now !== turn) return;
      if (!met) armed = true;
      else if (armed) {
        done++;
        setData({ ...getData(), labs: { ...getData().labs, [id]: done } });
        message.textContent = `Done: ${task.prompt}`;
        showTask();
        askAgain = true;
      }
    } while (askAgain);
    asking = 0;
  }

  /** Starts the program, or starts it again with fresh files. The task stays, except after the last one. */
  async function open() {
    const now = ++turn;
    program?.stop();
    program = undefined;
    door.remove();
    drill.classList.remove("shut");
    stage.tabIndex = 0;
    message.textContent = "";
    hold(starting);
    try {
      found ??= await load();
      if (done >= found.tasks.length) done = 0;
      showTask();
      const draw = (picture: Picture) => {
        if (now !== turn) return;
        screen.draw(picture);
        void check();
      };
      const started = await found.start({
        draw,
        ended: (reason) => now === turn && hold(`${reason} Start over to go on.`),
      });
      if (now !== turn) return started.stop();
      program = started;
      hold("Click or press any key to continue");
      stage.focus({ preventScroll: true });
      drill.scrollIntoView({ block: "start" });
      drill.classList.toggle("away", document.activeElement !== stage);
      void check();
    } catch (error) {
      if (now === turn) hold(`${name} could not start: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  stage.addEventListener("focus", () => program && drill.classList.remove("away"));
  stage.addEventListener("blur", () => drill.classList.add("away"));
  document.addEventListener(
    "keydown",
    (e) => {
      const inside = document.activeElement === stage;
      const reading = document.activeElement === document.body || document.activeElement === root;
      if (isModifier(e) || e.isComposing || e.metaKey || !(inside || reading)) return;
      const take = (act: () => void) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        act();
      };
      if (door.isConnected) {
        if (reading && e.key === "Enter" && !e.ctrlKey) take(() => void open());
        return;
      }
      if (e.ctrlKey && e.key === "Enter") return take(() => void open());
      if (e.ctrlKey && e.key === "/") return take(showHint);
      // Shift and Tab leave the terminal, or there would be no way out with the keyboard.
      if (!program || (e.key === "Tab" && (e.shiftKey || reading))) return;
      if (reading) return take(() => stage.focus());
      take(() => program!.press(labKeyOf(e)));
      dimmer.start();
    },
    { capture: true, signal },
  );
  // If it fails, the start tells the reader.
  if (mayWarmUp())
    load()
      .then(({ warmUp }) => warmUp?.(signal))
      .catch(() => {});
  signal.addEventListener("abort", () => {
    turn++;
    program?.stop();
  });
  root.focus({ preventScroll: true });
}
