import "../../src/style.css";
import { createEditor, reached } from "../../src/editor.ts";
import { lessonById, lessons } from "../../src/lessons/index.ts";
import { exampleFor } from "../../src/views/examples.ts";

let keys = 0;
let current: any;
let early = false;
const editor = createEditor(document.querySelector("#editor")!, {
  onKey: () => keys++,
  onChange: () => { if (current && keys < current.par && reached(current.goal, editor.snapshot())) early = true; },
  onBlocked: () => {},
  onFocus: () => {},
});
Object.assign(window, {
  load(drill: any) { current = undefined; editor.load(drill, lessonById.get(drill.lessonId)); editor.focus(); keys = 0; early = false; current = drill; return editor.snapshot(); },
  result: () => ({ ok: reached(current.goal, editor.snapshot()), early, keys, now: editor.snapshot() }),
  /** Plays every example without a keyboard, as the lesson page does. */
  examples: () => lessons.flatMap((lesson) => lesson.table.flatMap(([row]) => {
    const example = exampleFor(lesson, row);
    if (!example) return [];
    const { drill, keys } = example;
    editor.load(drill, lesson);
    let ok = false;
    keys.forEach((key, i) => {
      editor.type(key);
      if (i === drill.par - 1) ok = reached(drill.goal, editor.snapshot());
    });
    const { doc, cursor } = editor.snapshot();
    return [{ lesson: lesson.id, row, keys: keys.join(""), drill, ok, doc, cursor }];
  })),
});
