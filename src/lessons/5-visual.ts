import { MARKED, int, lines, names, on, pick, swapName, times, words } from "./kit.ts";
import type { Family, Lesson } from "./types.ts";

const source = "https://vimhelp.org/visual.txt.html";
const section = "Visual mode";
const SELECT = "Select the marked text";
const SELECT_LINES = "Select the marked lines";

const selectText: Family = on((rng, doc) => {
  const all = words(doc);
  const i = int(rng, 0, all.length - 4);
  const word = all[i]!;
  const line = lines(doc).find((l) => l.end > word.start)!;
  const close = pick(rng, [")", ";", ",", '"']);
  const at = line.text.indexOf(close, word.start - line.start + 1);
  const keys = pick(rng, ["ve", "vee", "veee", at > 0 ? `vf${close}` : "ve", at > 0 ? `vt${close}` : "vee"]);
  return { prompt: SELECT, cursor: word.start, keys };
});

const selectAct: Family = on((rng, doc) => {
  const word = pick(rng, names(doc, 4));
  const inside = rng() < 0.5;
  const cursor = inside ? word.start + 1 : word.start;
  const select = inside ? "viw" : pick(rng, ["ve", "vee"]);
  if (select === "vee" || rng() < 0.5) return { prompt: MARKED, cursor, keys: `${select}d` };
  const next = swapName(rng, word.text);
  return { prompt: `Change "${word.text}" to "${next}"`, cursor, keys: `${select}c${next}<Esc>` };
});

const otherEnd: Family = on((rng, doc) => {
  const all = words(doc);
  const i = int(rng, 2, all.length - 4);
  return {
    prompt: SELECT,
    cursor: all[i]!.start,
    keys: `v${times("e", int(rng, 1, 2))}o${times("b", int(rng, 1, 2))}`,
  };
});

const someLine = (keys: string[], prompt: (keys: string) => string): Family =>
  on((rng, doc) => {
    const all = lines(doc);
    const key = pick(rng, keys);
    const line = all[int(rng, 2, all.length - 3)]!;
    if (!line.text) return null;
    return { prompt: prompt(key), cursor: line.start + int(rng, line.indent, line.text.length - 1), keys: key };
  });

const selectLines = someLine(["V", "Vj", "Vjj", "Vk", "Vkk"], () => SELECT_LINES);
const actLines = someLine(["Vjd", "Vjjd", "Vkd", "Vj>", "Vjj>", "VjyP"], (keys) =>
  keys.endsWith("d")
    ? "Delete the marked lines"
    : keys.endsWith(">")
      ? `Indent this line and the next${keys === "Vjj>" ? " two" : ""}`
      : "Duplicate this line and the next as a pair",
);

export const visual: Lesson[] = [
  {
    id: "visual",
    section,
    title: "Select text",
    keys: "v",
    source,
    intro:
      "`v` starts a selection and any motion stretches it. You see what you are about to change before you change it.",
    table: [
      ["v", "start selecting"],
      ["w e f t", "stretch the selection"],
      ["esc", "cancel"],
    ],
    families: [selectText],
  },
  {
    id: "visual-act",
    section,
    title: "Act on a selection",
    keys: "v d c",
    source,
    intro:
      "Here the order flips: select first, then press the operator once. Text objects work too, so `viw` selects the word under the cursor.",
    table: [
      ["v e d", "select to the end of the word, delete"],
      ["v i w c", "select the word, change it"],
    ],
    families: [selectAct],
  },
  {
    id: "visual-other-end",
    section,
    title: "Move the other end",
    keys: "o",
    source,
    intro:
      "If you started in the wrong place, you don't have to begin again. `o` moves the cursor to the other end of the selection so you can stretch that side.",
    table: [["o", "jump to the other end"]],
    families: [otherEnd],
  },
  {
    id: "visual-lines",
    section,
    title: "Select lines",
    keys: "V",
    source,
    intro: "`V` selects whole lines, wherever the cursor is. Add `j` or `k` for more.",
    table: [
      ["V", "select this line"],
      ["j k", "add lines below or above"],
    ],
    families: [selectLines],
  },
  {
    id: "visual-lines-act",
    section,
    title: "Act on lines",
    keys: "V d y >",
    source,
    intro:
      "Select the lines, then press one key. After `y` the cursor returns to the top of the selection, so `P` pastes a copy right above it.",
    table: [
      ["V j d", "delete two lines"],
      ["V j >", "indent two lines"],
      ["V j y P", "duplicate two lines"],
    ],
    families: [actLines],
  },
  {
    id: "visual-review",
    section,
    title: "Visual mode review",
    keys: "mixed",
    source,
    intro: "Letters or lines, select only or act. The prompt tells you which.",
    table: [
      ["v V", "select text or lines"],
      ["o", "other end"],
      ["d c y >", "act on the selection"],
    ],
    families: [selectText, selectAct, otherEnd, selectLines, actLines],
  },
];
