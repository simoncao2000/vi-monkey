// What is drawn over the code: the target of an exercise, and flash's labels.
import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, type DecorationSet } from "@codemirror/view";
import type { Flash } from "./flash.ts";
import type { Mark } from "./goals.ts";

export const setMarks = StateEffect.define<Mark[]>();
class EndOfLine extends WidgetType {
  toDOM() {
    const el = document.createElement("span");
    el.className = "mark-goal mark-empty";
    return el;
  }
}
export const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    value = value.map(tr.changes);
    for (const effect of tr.effects) {
      if (!effect.is(setMarks)) continue;
      const doc = tr.state.doc;
      value = Decoration.set(
        effect.value.flatMap((m) => {
          if (m.kind === "lines") {
            const first = doc.lineAt(m.from).number;
            const last = doc.lineAt(m.to).number;
            return Array.from({ length: last - first + 1 }, (_, i) =>
              Decoration.line({
                class: `mark-line${i === 0 ? " mark-first" : ""}${first + i === last ? " mark-last" : ""}`,
              }).range(doc.line(first + i).from),
            );
          }
          const box = (at: number) => Decoration.widget({ widget: new EndOfLine(), side: 1 }).range(at);
          if (m.kind === "goal" && m.to - m.from === 1 && doc.lineAt(m.from).to === m.from) return box(m.from);
          // A mark has nothing to draw on a blank line, so a selection target gets a box there.
          const blanks =
            m.kind === "goal"
              ? [...doc.sliceString(m.from, m.to).matchAll(/\n(?=\n)/g)].map((b) => box(m.from + b.index + 1))
              : [];
          return [Decoration.mark({ class: `mark-${m.kind}` }).range(m.from, Math.min(m.to, doc.length)), ...blanks];
        }),
        true,
      );
    }
    return value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export const setFlash = StateEffect.define<Flash | null>();
class Label extends WidgetType {
  readonly letter: string;
  constructor(letter: string) {
    super();
    this.letter = letter;
  }
  override eq(other: Label) {
    return other.letter === this.letter;
  }
  toDOM() {
    const el = document.createElement("span");
    el.className = "flash-label";
    el.textContent = this.letter;
    return el;
  }
}
/** Flash draws each label over the character after its match. */
export const flashes = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (!effect.is(setFlash)) continue;
      if (!effect.value || effect.value.length === 0) return Decoration.none;
      const { found, labels, length } = effect.value;
      const doc = tr.state.doc;
      return Decoration.set(
        found.flatMap((at) => {
          const end = at + length;
          const letter = labels.get(at);
          const match = Decoration.mark({ class: "flash-match" }).range(at, end);
          if (!letter) return match;
          const widget = new Label(letter);
          return [
            match,
            doc.lineAt(at).to === end
              ? Decoration.widget({ widget, side: 1 }).range(end)
              : Decoration.replace({ widget }).range(end, end + 1),
          ];
        }),
        true,
      );
    }
    return value.map(tr.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});
