// Writes src/data/tmux.json: the keys of public/tmux.conf and the names tmux gives them, read from tmux itself.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type TmuxKeys = { version: string; tmux: Record<string, string>; copy: Record<string, string> };

/** Names that say it better than tmux's own, or that two keys with the same effect share. */
const BETTER: Record<string, string> = {
  "Split window horizontally": "Split into left and right",
  "Split window vertically": "Split into top and bottom",
  "Switch to previous client": "Switch to the previous session",
  "Switch to next client": "Switch to the next session",
  "Display pane numbers": "Show the pane numbers",
  "List all paste buffers": "List everything you copied",
  "Choose a paste buffer from a list": "Pick what to paste from a list",
  "Paste the most recent paste buffer": "Paste what you copied last",
  "Break pane to a new window": "Move the pane to a window of its own",
  "Prompt for window index to select": "Go to a window by its number",
};
/** Copy mode's keys have no names in tmux, only commands. */
const COPY: Record<string, string> = {
  "cursor-left": "Left",
  "cursor-down": "Down",
  "cursor-up": "Up",
  "cursor-right": "Right",
  "next-word": "Next word",
  "previous-word": "Previous word",
  "next-word-end": "End of the word",
  "start-of-line": "Start of the line",
  "end-of-line": "End of the line",
  "back-to-indentation": "First character of the line",
  "next-paragraph": "Next paragraph",
  "previous-paragraph": "Previous paragraph",
  "next-matching-bracket": "Matching bracket",
  "top-line": "Top of the screen",
  "middle-line": "Middle of the screen",
  "bottom-line": "Bottom of the screen",
  "history-top": "Go to the oldest line",
  "history-bottom": "Go to the newest line",
  "halfpage-up": "Half a page up",
  "halfpage-down": "Half a page down",
  "page-up": "A page up",
  "page-down": "A page down",
  "scroll-up": "Scroll one line up",
  "scroll-down": "Scroll one line down",
  "scroll-middle": "Put this line in the middle",
  "search-again": "Next match",
  "search-reverse": "Previous match",
  "begin-selection": "Start selecting",
  "select-line": "Select the line",
  "rectangle-toggle": "Turn block selection on or off",
  "other-end": "Go to the other end of the selection",
  "clear-selection": "Drop the selection",
  "copy-pipe-and-cancel": "Copy the selection and leave copy mode",
  "copy-pipe-end-of-line-and-cancel": "Copy to the end of the line and leave copy mode",
  "append-selection-and-cancel": "Add the selection to the last copy",
  "set-mark": "Set a mark",
  "jump-to-mark": "Go to the mark",
  cancel: "Leave copy mode",
};
/** What to type at the shell, outside tmux. */
const SHELL = {
  "tmux new -s work<CR>": 'Start a session named "work"',
  "tmux ls<CR>": "List your sessions",
  "tmux a<CR>": "Go back into your last session",
  "tmux attach<CR>": "Go back into your last session",
  "tmux a -t blog<CR>": 'Go back into the session named "blog"',
  "tmux attach -t blog<CR>": 'Go back into the session named "blog"',
};

/** The key as the lessons write it, or undefined for arrow keys and others that the exercises do not use. */
const keyOf = (name: string) => {
  const key = name.replace(/^\\(?=.$)/, "");
  if (key.length === 1) return key;
  const named = ({ Space: " ", Tab: "<Tab>", Enter: "<CR>", Escape: "<Esc>" } as Record<string, string>)[key];
  return named ?? (/^[CM]-.$/.test(key) ? `<${key.replace("M-", "A-")}>` : undefined);
};
const sorted = (rows: (readonly [string | undefined, string | undefined])[], prefix = "") =>
  Object.fromEntries(
    rows
      .flatMap(([key, name]) => (key && name ? [[prefix + key, name] as const] : []))
      .toSorted(([a], [b]) => (a < b ? -1 : 1)),
  );

export function exportTmuxKeys(): TmuxKeys {
  // A server of its own, so the tmux you use is left alone.
  const folder = mkdtempSync(join(tmpdir(), "vm-tmux-"));
  const ask = (...command: string[]) =>
    execFileSync("tmux", ["-S", join(folder, "s"), "-f", "public/tmux.conf", "start-server", ";", ...command], {
      encoding: "utf8",
    })
      .trimEnd()
      .split("\n");
  try {
    const tmux = ask("list-keys", "-N").map((line) => {
      const [, key, name] = /^C-b (\S+) +(.+)$/.exec(line)!;
      return [keyOf(key!), BETTER[name!] ?? name] as const;
    });
    const copy = ask("list-keys", "-T", "copy-mode-vi").map((line) => {
      const [, key, command] = /^bind-key(?: +-r)? +-T copy-mode-vi +(\S+) +(.+)$/.exec(line)!;
      const search = /\(search (down|up)\)/.exec(command!)?.[1];
      // Both are the prefix, so copy mode never gets them.
      if (key === "C-b" || key === "C-a") return [undefined, undefined] as const;
      return [
        keyOf(key!),
        search ? `Search ${search}` : COPY[/^send-keys -X ([\w-]+)$/.exec(command!)?.[1] ?? ""],
      ] as const;
    });
    const out = {
      version: ask("display-message", "-p", "#{version}")[0]!,
      tmux: { ...sorted(tmux, "<C-b>"), ...SHELL },
      copy: sorted(copy),
    };
    writeFileSync("src/data/tmux.json", `${JSON.stringify(out, null, 1)}\n`);
    return out;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
