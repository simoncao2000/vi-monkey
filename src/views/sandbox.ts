import { el, keyList } from "../dom.ts";
import { isModifier, tokenOf } from "../keys.ts";
import { openLive, type Live } from "../terminal/live.ts";
import { PROGRAMS } from "../terminal/exercises.ts";
import { createScreen } from "../terminal/recording.ts";

/** Real LazyVim or tmux on a made-up project, with exercises to follow or to ignore. */
export function sandbox(root: HTMLElement, signal: AbortSignal, program: keyof typeof PROGRAMS) {
  const { name, id, exercises } = PROGRAMS[program];
  const screen = createScreen();
  const status = el("p", { class: "status" });
  const prompt = el("h1", { class: "prompt" });
  const terminal = el(
    "div",
    { class: "recording", tabindex: 0, role: "application", "aria-label": `${name}. Shift+tab leaves it.` },
    screen.root,
  );
  const message = el("p", { class: "message", role: "status" });
  const button = (text: string, onclick: () => void, key?: string) =>
    el(
      "button",
      { type: "button", class: "quiet", onclick: () => (onclick(), terminal.focus()) },
      text,
      key ? el("kbd", {}, key) : null,
    );
  const hint = button(
    "show keys",
    () => at < exercises.length && message.replaceChildren(keyList(exercises[at]![1])),
    "ctrl+/",
  );
  const section = el(
    "section",
    { class: "drill recorded" },
    status,
    prompt,
    el("div", { class: "stage" }, terminal, el("p", { class: "resume", "aria-hidden": "true" }, "Click to continue")),
    message,
    el(
      "div",
      { class: "controls" },
      hint,
      button("start over", () => start()),
      el("a", { class: "quiet", href: `/${program}/` }, "back to the lessons"),
    ),
    el(
      "p",
      { class: "note" },
      "This is a throwaway copy of a small project, so change what you like. Each exercise ends when the screen shows the right result, and any way of getting there counts. Shift+tab leaves the terminal.",
    ),
  );

  let live: Live | null = null;
  let ran = false;
  let at = 0;
  let timer = 0;

  function show(next: number) {
    clearTimeout(timer);
    timer = 0;
    at = next;
    const over = at >= exercises.length;
    delete section.dataset.result;
    status.replaceChildren(el("strong", {}, over ? "Done" : `${at + 1}/${exercises.length}`), ` ${name} sandbox`);
    prompt.textContent = over ? "That was the last exercise. Keep trying things." : exercises[at]![0];
    message.textContent = "";
    hint.hidden = over;
    check();
  }
  function check() {
    const rows = live?.screen()?.rows.map((runs) => runs.filter((_, i) => i % 2 === 0).join(""));
    if (!rows || timer || !exercises[at]?.[2](rows)) return;
    section.dataset.result = "clean";
    message.textContent = "Done";
    timer = window.setTimeout(() => show(at + 1), 1200);
  }
  function start() {
    live?.close();
    ran = false;
    const now = (live = openLive(id));
    show(0);
    message.textContent = `Starting ${name}`;
    const draw = () => {
      const shown = now?.screen();
      if (shown) {
        if (!ran) message.textContent = "";
        ran = true;
        screen.drawLive(shown.rows, shown.cursor);
        check();
      } else if (!now || now.over()) {
        message.textContent = ran
          ? `${name} has closed. Press any key to start over.`
          : `The sandbox runs only on your own computer. Install ${name === "tmux" ? "tmux" : "LazyVim and tmux"}, then start Vimonkey with pnpm dev.`;
      }
    };
    now?.watch(draw);
    if (!now) draw();
  }

  terminal.addEventListener("keydown", (e) => {
    // Without a program there is nothing to type into, and shift+tab always leads out, because tab goes to the program.
    if (!ran || e.metaKey || isModifier(e) || (e.shiftKey && e.key === "Tab")) return;
    e.preventDefault();
    if (live?.over()) start();
    else if (e.ctrlKey && e.key === "/") hint.click();
    else live?.press(tokenOf(e, true));
  });
  terminal.addEventListener("focus", () => section.classList.remove("away"));
  terminal.addEventListener("blur", () => section.classList.toggle("away", ran));
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    live?.close();
  });

  root.append(section);
  start();
  terminal.focus();
}
