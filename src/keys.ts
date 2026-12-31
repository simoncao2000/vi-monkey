/** Splits "cwsku<Esc>" into one entry per key press. */
export const tokens = (keys: string): string[] => keys.match(/<(?:Esc|CR|BS|Tab|[CA]-.)>|[\s\S]/g) ?? [];

const NAMES: Record<string, string> = { "<Esc>": "esc", "<CR>": "enter", "<BS>": "bksp", "<Tab>": "tab", " ": "space" };

/** What a key press is called on screen. */
export const label = (token: string): string =>
  NAMES[token] ?? token.replace(/^<C-(.+)>$/, "ctrl+$1").replace(/^<A-(.+)>$/, "alt+$1");

/** Keys Vim does not need. The exercises refuse them. */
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

/** What can leave Insert mode in a Vim exercise. The first is Vim's own, and always works. */
export const ESCAPES = ["esc", "jk", "jj", "kj"] as const;
/** Other keys that many people change in their own Vim. `modes` are the names that the engine has for them. */
export const KEYMAPS: { keys: string; about: string; to: Record<string, string>; modes: string[] }[] = [
  {
    keys: "H L",
    about: "go to the start and the end of the line, as `^` and `$` do",
    to: { H: "^", L: "$" },
    modes: ["normal", "visual", "operatorPending"],
  },
  { keys: "Y", about: "copies to the end of the line, as `y$` does", to: { Y: "y$" }, modes: ["normal"] },
  { keys: ";", about: "opens the command line, as `:` does", to: { ";": ":" }, modes: ["normal", "visual"] },
];

const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Fn", "Dead"]);

export const isModifier = (e: KeyboardEvent) => MODIFIERS.has(e.key);
/** The key press as it is written in an exercise. */
export const tokenOf = (e: KeyboardEvent, inPanel: boolean) => {
  // On a Mac, option+j types "∆", so go by the key itself. In code, only j and k: option types real characters too.
  if (e.altKey && !e.ctrlKey && (inPanel ? /^Key[A-Z]$/ : /^Key[JK]$/).test(e.code))
    return `<A-${e.code.slice(3).toLowerCase()}>`;
  if (e.key === "Escape") return "<Esc>";
  if (e.key === "Enter") return "<CR>";
  if (e.key === "Backspace") return "<BS>";
  if (e.key.length > 1) return `<${e.key}>`;
  // Some keyboards type "|" or "@" with a key that also counts as ctrl and alt.
  return e.ctrlKey && !e.getModifierState("AltGraph") ? `<C-${e.key.toLowerCase()}>` : e.key;
};

/** The key press for a lab, which also takes the keys that the exercises refuse, such as arrows. */
export const labKeyOf = (e: KeyboardEvent) => {
  if (e.ctrlKey && e.key === " ") return "<C-Space>";
  if (e.key.length === 1 || e.key === "Escape") return tokenOf(e, true);
  const name = { Enter: "CR", Backspace: "BS", Delete: "Del" }[e.key] ?? e.key.replace("Arrow", "");
  return `<${e.ctrlKey ? "C-" : ""}${e.altKey ? "A-" : ""}${e.shiftKey ? "S-" : ""}${name}>`;
};
