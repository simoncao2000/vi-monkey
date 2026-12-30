// What tmux asks you and tells you, and its own keys.
import { aboutKey, allKeys } from "../keys.ts";
import { oneKey } from "../questions.ts";
import { expand, type Commands } from "./kit.ts";

export const messageCommands: Commands = {
  "command-prompt": {
    flags: "kI:p:",
    run(tmux, { k: key, I: start = "", p: label }, [template = "%%"]) {
      const shown = typeof label === "string" ? `${label} ` : ":";
      // Without a command to put the answer in, the answer is the command.
      const answered = (answer: string) => (template === "%%" ? tmux.run(answer) : tmux.run(template, answer));
      if (key) tmux.mode = oneKey(shown, answered, tmux.closeMode);
      else tmux.ask(shown, answered, expand(tmux, String(start)));
    },
  },
  "confirm-before": {
    flags: "p:",
    run(tmux, { p: label }, words) {
      const answered = (key: string) => {
        if (key === "y") tmux.run(words.join(" "));
      };
      tmux.mode = oneKey(`${expand(tmux, String(label))} `, answered, tmux.closeMode);
    },
  },
  "display-message": {
    run(tmux, _, words) {
      tmux.message = expand(tmux, words.join(" ") || "[#S] #I:#W, current pane #P");
    },
  },
  "list-keys": {
    flags: "1N",
    run(tmux, { 1: one }, [key = ""]) {
      if (one) return void (tmux.message = aboutKey(key) ?? "That key does nothing");
      const nameOf = (each: string) => (each === " " ? "Space" : each.replace(/^<(.+)>$/, "$1").replace("CR", "Enter"));
      return allKeys.map(({ key: each, text }) => `C-b ${nameOf(each).padEnd(8)}${text}`);
    },
  },
  "send-prefix": { flags: "2", run: ({ pane }, { 2: second }) => pane.shell.press(second ? "<C-a>" : "<C-b>") },
  // The settings are those of the lessons already.
  "source-file": { run: () => {} },
};
