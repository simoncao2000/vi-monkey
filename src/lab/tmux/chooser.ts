import { CANCEL, type Mode } from "./mode.ts";

export type Choice = {
  name: string;
  about: string;
  /** What the box below the list shows of it. */
  preview: string[];
  choose(): void;
  /** What is in it, such as the windows of a session, and whether the list shows that. */
  inside?: Choice[];
  open?: boolean;
};

/** A list to choose from, with a look at the chosen thing below it. `order` says what it is sorted by. */
export function chooser(choices: Choice[], current: Choice | undefined, order: string, close: () => void): Mode {
  const rowsOf = () =>
    choices.flatMap((choice) => {
      const inside = (choice.open && choice.inside) || [];
      const sign = choice.inside ? (choice.open ? "- " : "+ ") : "";
      return [
        { choice, parent: choice, text: `${sign}${choice.name}: ${choice.about}` },
        ...inside.map((child, i) => ({
          choice: child,
          parent: choice,
          text: `${i === inside.length - 1 ? "└" : "├"}─> + ${child.name}: ${child.about}`,
        })),
      ];
    });
  const rowOf = (wanted?: Choice) =>
    Math.max(
      rowsOf().findIndex(({ choice }) => choice === wanted),
      0,
    );
  let at = rowOf(current);

  return {
    press(key) {
      const rows = rowsOf();
      const { parent } = rows[at]!;
      const go = (row: number) => (at = Math.min(Math.max(row, 0), rows.length - 1));
      const choose = (row: number) => {
        close();
        rows[row]!.choice.choose();
      };
      if (key === "j" || key === "<Down>") go(at + 1);
      else if (key === "k" || key === "<Up>") go(at - 1);
      else if (key === "g") go(0);
      else if (key === "G") go(rows.length);
      else if (key === "l" || key === "<Right>") parent.open = true;
      else if (key === "h" || key === "<Left>") {
        parent.open = false;
        at = rowOf(parent);
      } else if (key === "<CR>") choose(at);
      else if (/^\d$/.test(key) && rows[Number(key)]) choose(Number(key));
      else if (key === "q" || CANCEL.has(key)) close();
    },
    draw(canvas, box) {
      canvas.blank(box);
      const { width, height } = box;
      const listed = Math.floor(height / 2);
      const top = Math.max(at - listed + 1, 0);
      const rows = rowsOf();
      rows.slice(top, top + listed).forEach(({ text }, i) => canvas.text(0, i, `(${top + i}) ${text}`));
      canvas.colour(0, at - top, width, "selected");

      const { name, preview } = rows[at]!.choice;
      canvas.text(0, listed, `┌ ${name} (sort: ${order}) ${"─".repeat(width)}`, "plain", width - 1);
      canvas.text(width - 1, listed, "┐");
      for (let y = listed + 1; y < height - 1; y++) for (const x of [0, width - 1]) canvas.text(x, y, "│");
      canvas.text(0, height - 1, `└${"─".repeat(width - 2)}┘`);
      const inner = { x: 2, y: listed + 1, width: width - 4, height: height - listed - 2 };
      canvas.lines(preview.slice(-inner.height), inner);
    },
  };
}
