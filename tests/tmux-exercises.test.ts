// The exercises run in our tmux. Their recordings come from the real one, so both must show the same.
import { expect, test } from "vitest";
import { tokens } from "../src/keys.ts";
import { draw } from "../src/lab/tmux/draw.ts";
import { openScene } from "../src/lab/tmux/index.ts";
import type { Tmux } from "../src/lab/tmux/tmux.ts";
import { commandNamed } from "../src/vim/commands.ts";
import { screenAfter, type Picture } from "../src/terminal/recording.ts";
import { inTmux } from "../src/terminal/scenes.ts";
import { keysOf } from "../src/terminal/screens.ts";
import recorded from "../src/data/screens.json" with { type: "json" };

/** What our tmux shows in another way, and why that is fine. */
const DIFFERENT: Record<string, string> = {
  "tmux <C-b> ": "wrapped text in a narrow pane scrolls one row less",
  "tmux <C-b>w": "the box around the preview has no number in it",
  "tmux <C-b>s": "the preview shows one window of the session, not all three side by side",
  "tmux <C-b>]": "the real one took the first word only",
  "tmux <C-b>=": "the real one took the first word only",
  "tmux <C-b>#": "the real one took the first word only",
  "tmux <C-b>?": "the names of the keys are those of the lessons",
  "copy <C-v>": "the cursor starts in another place",
};

const exercises = Object.keys(recorded.starts).filter(inTmux);
const rowsOf = ({ rows }: Picture) =>
  rows.map((runs) =>
    runs
      .filter((_, i) => i % 2 === 0)
      .join("")
      // Times are those of the recording.
      .replace(/ \(created .*? \d{4}\)/, "")
      .replace(/ +\d\d:\d\d(?= \[\d+\/\d+\]$)/, (time) => " ".repeat(time.length))
      .trimEnd(),
  );
const lookOf = (picture: Picture) => ({ rows: rowsOf(picture), cursor: picture.cursor?.slice(0, 2) });

test("the exercises for tmux look as in the real tmux, before and after every key", () => {
  expect(exercises.length).toBeGreaterThan(60);
  for (const id of exercises.filter((each) => !(each in DIFFERENT))) {
    const tmux = openScene(id);
    let typed = "";
    const compare = () => expect(lookOf(draw(tmux)), `${id} after "${typed}"`).toEqual(lookOf(screenAfter(id, typed)!));
    compare();
    for (const key of tokens(keysOf(id))) {
      tmux.press(key);
      typed += key;
      compare();
    }
  }
});

test("tmux says which command ran, also the ones that have a difference", () => {
  const ranIn = (id: string, press: (tmux: Tmux) => void) => {
    const ran: string[] = [];
    const tmux = openScene(id);
    tmux.ran = (each) => ran.push(each);
    press(tmux);
    return ran;
  };
  for (const id of exercises) {
    expect(commandNamed(id), id).toBeDefined();
    expect(
      ranIn(id, (tmux) => tokens(keysOf(id)).forEach((key) => tmux.press(key))),
      id,
    ).toEqual([id]);
  }
  expect(ranIn("tmux <C-b>|", (tmux) => ["<C-a>", "|", "x"].forEach((key) => tmux.press(key)))).toEqual([
    "tmux <C-b>|",
  ]);
});
