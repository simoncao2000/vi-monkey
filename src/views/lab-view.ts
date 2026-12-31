import { el } from "../dom.ts";
import { createScreen, screenAfter } from "../terminal/recording.ts";

type Options = {
  name: string;
  /** The exercise whose recorded screen is behind the start button. */
  preview: string;
  onStart: () => void;
  onHint: () => void;
};

/** A lab on the page: the task, the terminal, and what covers it. It only shows what it is told. */
export function createLabView({ name, preview, onStart, onHint }: Options) {
  const status = el("p", { class: "status" });
  const prompt = el("h2", { class: "prompt" });
  const message = el("p", { class: "message", role: "status" });
  const cover = el("p", { class: "resume" });
  const screen = createScreen(`${name} terminal`);
  // Behind the button is a recorded screen, until the program draws its own.
  screen.draw(screenAfter(preview, "")!);
  const door = el(
    "button",
    { type: "button", class: "door", onclick: onStart },
    el("span", { class: "button" }, `start ${name}`, el("kbd", {}, "enter")),
  );
  const stage = el(
    "div",
    { class: "stage", role: "application", "aria-label": `${name}. Press shift and tab to leave it.` },
    el("div", { class: "recording" }, screen.root),
    cover,
    door,
  );
  const control = (text: string, keys: string, onclick: () => void) =>
    el("button", { type: "button", class: "quiet", onclick }, text, el("kbd", {}, keys));
  const root = el(
    "section",
    { class: "exercise recorded lab shut away", "aria-label": `${name} lab` },
    status,
    prompt,
    stage,
    message,
    el("div", { class: "controls" }, control("start over", "ctrl+enter", onStart), control("hint", "ctrl+/", onHint)),
  );
  return {
    root,
    stage,
    door,
    message,
    screen,
    showTask(place: string, text: string) {
      status.replaceChildren(el("strong", {}, place), `${name} lab`);
      prompt.textContent = text;
    },
    /** Covers the terminal, because it takes no keys now. */
    hold(text: string) {
      cover.textContent = text;
      root.classList.add("away");
    },
  };
}
