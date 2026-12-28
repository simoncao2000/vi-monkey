/** Splits "cwsku<Esc>" into one entry per key press. */
export const tokens = (keys: string): string[] => keys.match(/<(?:Esc|CR|BS|Tab|[CA]-.)>|[\s\S]/g) ?? [];

const NAMES: Record<string, string> = { "<Esc>": "esc", "<CR>": "enter", "<BS>": "bksp", "<Tab>": "tab", " ": "space" };

/** What a key press is called on screen. */
export const label = (token: string): string =>
  NAMES[token] ?? token.replace(/^<C-(.+)>$/, "ctrl+$1").replace(/^<A-(.+)>$/, "alt+$1");

/** Keys Vim does not need. The drills refuse them. */
export const BLOCKED = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Fn", "Dead"]);

export const isModifier = (e: KeyboardEvent) => MODIFIERS.has(e.key);
/** The key press as it is written in a drill. */
export const tokenOf = (e: KeyboardEvent, inPanel: boolean) => {
  // On a Mac, option+j types "∆", so go by the key itself. In code, only j and k: option types real characters too.
  if (e.altKey && !e.ctrlKey && (inPanel ? /^Key[A-Z]$/ : /^Key[JK]$/).test(e.code))
    return `<A-${e.code.slice(3).toLowerCase()}>`;
  if (e.key === "Escape") return "<Esc>";
  if (e.key === "Enter") return "<CR>";
  if (e.key === "Backspace") return "<BS>";
  if (e.key.length > 1) return `<${e.key}>`;
  return e.ctrlKey ? `<C-${e.key.toLowerCase()}>` : e.key;
};
