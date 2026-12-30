import { chooser } from "../chooser.ts";
import { Problem } from "../state.ts";
import type { Tmux } from "../tmux.ts";
import type { Commands } from "./kit.ts";

function newestCopy({ copied }: Tmux) {
  if (!copied[0]) throw new Problem("no buffers");
  return copied[0];
}

const aboutCopy = ({ name, text }: { name: string; text: string }) =>
  `${name}: ${text.length} bytes: ${JSON.stringify(text)}`;

export const copyCommands: Commands = {
  "copy-mode": {
    flags: "u",
    run(tmux, { u: up }) {
      if (!tmux.pane.mode) tmux.read();
      if (up) tmux.pane.mode!.press("<C-b>");
    },
  },
  "paste-buffer": { run: (tmux) => tmux.paste(newestCopy(tmux).text) },
  "list-buffers": {
    run(tmux) {
      newestCopy(tmux);
      return tmux.copied.map(aboutCopy);
    },
  },
  "choose-buffer": {
    flags: "Z",
    run(tmux) {
      newestCopy(tmux);
      const choices = tmux.copied.map(({ name, text }) => ({
        name,
        about: JSON.stringify(text).slice(1, -1),
        preview: text.split("\n"),
        choose: () => tmux.paste(text),
      }));
      tmux.mode = chooser(choices, undefined, "time", tmux.closeMode);
    },
  },
};
