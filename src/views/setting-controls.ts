import { el, withKeys } from "../dom.ts";
import { setSettings, type Settings } from "../settings.ts";
import type { Theme } from "../themes.ts";

/** The parts that settings are made of. They show a change without being built again, so the focus stays where it is. */
export function createControls() {
  const updates: (() => void)[] = [];
  /** Shows every setting as it is now. */
  const update = () => updates.forEach((each) => each());

  const choices = <T extends string>(label: string, options: readonly T[], now: () => T, pick: (option: T) => void) => {
    const buttons = options.map((option) =>
      el("button", { type: "button", class: "choice", onclick: () => pick(option) }, option),
    );
    updates.push(() => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(options[i] === now()))));
    return el("div", { class: "choices", role: "group", "aria-label": label }, ...buttons);
  };

  const change = (next: Partial<Settings>) => {
    setSettings(next);
    update();
  };
  const onOff = (label: string, now: () => boolean, pick: (on: boolean) => void) =>
    choices(
      label,
      ["off", "on"],
      () => (now() ? "on" : "off"),
      (option) => pick(option === "on"),
    );
  const themeSelect = (label: string, list: Theme[], now: () => string, pick: (name: string) => void) => {
    const select = el(
      "select",
      { onchange: () => pick(select.value) },
      ...list.map(({ name }) => el("option", { value: name }, name)),
    );
    updates.push(() => (select.value = now()));
    return el("label", { class: "field" }, label, select);
  };

  /** Something else to bring up to date after a change. */
  const onUpdate = (each: () => void) => updates.push(each);
  return { update, onUpdate, change, choices, onOff, themeSelect };
}
export type Controls = ReturnType<typeof createControls>;

export const section = (title: string, about: string, ...content: Node[]) =>
  el("section", { class: "setting" }, el("h2", {}, title), el("p", {}, ...withKeys(about)), ...content);
