/** Splits "cwsku<Esc>" into one entry per key press. */
export const tokens = (keys: string): string[] => keys.match(/<(?:Esc|CR|BS|Tab|[CA]-.)>|[\s\S]/g) ?? [];

const NAMES: Record<string, string> = { "<Esc>": "esc", "<CR>": "enter", "<BS>": "bksp", "<Tab>": "tab", " ": "space" };

/** What a key press is called on screen. */
export const label = (token: string): string => NAMES[token] ?? token.replace(/^<C-(.+)>$/, "ctrl+$1").replace(/^<A-(.+)>$/, "alt+$1");
