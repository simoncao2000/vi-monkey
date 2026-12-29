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
      "In visual mode, you select text first and then decide what to do with it. Press `v` to start, then move the cursor with any motion. The text between the start and the cursor is selected.\n\nThis way, you can see exactly what you are going to change. Press `esc` to cancel.",
    table: [
      ["v", "start selecting"],
      ["w e f t", "select more text, with any motion"],
      ["esc", "cancel the selection"],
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
      "When the text is selected, press an operator. For example, `ved` selects to the end of the word and then deletes it.\n\nYou can select with text objects too. `viwc` selects the word under the cursor and then replaces it.",
    table: [
      ["v e d", "select to the end of the word, then delete it"],
      ["v i w c", "select the word, then replace it"],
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
      "When you move the cursor in visual mode, only one end of the selection moves. Press `o` to jump to the other end. Now you can move that end instead.\n\nUse this when you started the selection in the wrong place. You don't have to start again.",
    table: [["o", "jump to the other end of the selection"]],
    families: [otherEnd],
  },
  {
    id: "visual-lines",
    section,
    title: "Select lines",
    keys: "V",
    source,
    intro:
      "`V` selects the whole line, wherever the cursor is on it. Then press `j` to add the line below, or `k` to add the line above.\n\nUse `V` when you want to work with full lines, and `v` when you only need a part of a line.",
    table: [
      ["V", "select the whole line"],
      ["j k", "add the line below, or the line above"],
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
      "When the lines are selected, press one more key: `d` deletes them, `>` indents them and `y` copies them. For example, `Vjd` selects two lines and deletes them.\n\nAfter you copy, the cursor goes back to the first selected line. Press `P` to paste the copy right above it.",
    table: [
      ["V j d", "delete two lines"],
      ["V j >", "indent two lines"],
      ["V j y P", "copy two lines and paste them above"],
    ],
    families: [actLines],
  },
  {
    id: "visual-review",
    section,
    title: "Visual mode review",
    keys: "mixed",
    source,
    intro:
      "This lesson mixes all the visual mode commands. Use `v` to select a part of a line, and `V` to select whole lines.\n\nIn some exercises, you only select text. In others, you also delete, replace, copy or indent it. The prompt tells you what to do.",
    table: [
      ["v V", "select text, or whole lines"],
      ["o", "jump to the other end of the selection"],
      ["d c y >", "delete, replace, copy or indent the selection"],
    ],
    families: [selectText, selectAct, otherEnd, selectLines, actLines],
  },
];
