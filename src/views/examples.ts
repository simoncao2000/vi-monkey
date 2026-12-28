import { el, keyList } from "../dom.ts";
import { createEditor } from "../vim/editor.ts";
import { label, tokens } from "../keys.ts";
import type { Drill, Lesson } from "../lessons/types.ts";
import { createScreen, recordingId, recordingOf } from "../terminal/recording.ts";
import { drills } from "../practice/store.ts";

export type Example = { drill: Drill; keys: string[] };

/** Rows whose keys no drill needs: the drill to start from, and the keys to add to it. */
const MORE: Record<string, [from: RegExp, then: string]> = {
  "find-char ,": [/^[fF].;$/, ","],
  "repeat u": [/^dw\.$/, "u"],
  "search-again N": [/n$/, "N"],
  "visual w e f t": [/^ve$/, "e"],
  "visual esc": [/^ve$/, "<Esc>"],
  "visual-lines j k": [/^V$/, "jjk"],
  "redo u": [/^<C-r>$/, "u"],
  "marks m a": [/ma$/, "G`a"],
  'registers " a y y': [/^"ayy$/, '"ap'],
  'clipboard " + y y': [/^"\+yy$/, '"+p'],
  'clipboard " + y i w': [/^"\+yiw$/, '$"+p'],
  "replace-line : s / a / b / enter": [/^:s\/\w+\/\w+\/<CR>$/, ""],
  "replace-line : s / a / b / g enter": [/^:s\/.*\/g<CR>$/, ""],
  "replace-file : % s / a / b / g enter": [/^:%s/, ""],
  "play-macro @ @": [/^@a$/, "@@"],
};

/** The drill that shows a row of the key table best: one that starts with its keys, and is short. */
export function exampleFor(lesson: Lesson, row: string): Example | undefined {
  const more = MORE[`${lesson.id} ${row}`];
  // Leave out what changes nothing you can see: registers, marks, and some commands.
  const visible = (d: Drill) => {
    const screens = recordingOf(recordingId(d) ?? "");
    return screens !== undefined && screens[0] !== screens[1];
  };
  const own = drills.filter(
    (d) =>
      d.lessonId === lesson.id &&
      (d.goal.kind === "command" ? visible(d) : more || (d.goal.kind !== "register" && d.goal.kind !== "mark")),
  );
  const shown = (d: Drill) => ` ${tokens(d.keys).map(label).join(" ")} `;
  const best = (matches: (d: Drill) => boolean, keys: string) => {
    const rank = (d: Drill) => (shown(d).startsWith(` ${keys} `) ? 0 : 1000) + d.par * 20 + d.doc.split("\n").length;
    return own.filter(matches).toSorted((a, b) => rank(a) - rank(b))[0];
  };
  if (more) {
    const drill = best((d) => more[0].test(d.keys), "");
    return drill && { drill, keys: tokens(drill.keys + more[1]) };
  }
  // Shell commands are listed by the word, and typed by the letter.
  if (row.startsWith("tmux ")) row = tokens(`${row}<CR>`).map(label).join(" ");
  const parts = row.split(" ");
  // A row such as "] f [ f" lists two keys, so the first will do.
  const keys = parts.length === 4 && parts[1] === parts[3] ? parts.slice(0, 2).join(" ") : row;
  // Another count shows the same thing.
  const anyCount = new RegExp(
    ` ${keys
      .split(" ")
      .map((k) => (/^\d$/.test(k) ? "\\d" : k.replace(/[^\w\s]/g, "\\$&")))
      .join(" ")} `,
  );
  const drill =
    best((d) => shown(d).includes(` ${keys} `), keys) ??
    best((d) => anyCount.test(shown(d)), keys) ??
    // "ctrl+d ctrl+u" lists two keys, and here too the first will do.
    (/^ctrl\+\S+ (ctrl\+|or )/.test(row) ? best((d) => shown(d) === ` ${parts[0]} `, parts[0]!) : undefined);
  return drill && { drill, keys: tokens(drill.keys) };
}

type Stage = {
  load: () => void;
  type: (key: string, last: boolean) => void;
  typing: () => boolean;
  destroy: () => void;
};

function editorStage(drill: Drill, lesson: Lesson, code: HTMLElement): Stage {
  // Inert, so the search prompt cannot take the focus and your own keys cannot get in.
  code.className = "editor";
  code.inert = true;
  const nothing = () => {};
  const editor = createEditor(code, {
    onKey: nothing,
    onChange: nothing,
    onBlocked: nothing,
    onFocus: nothing,
  });
  return { ...editor, load: () => editor.load(drill, lesson) };
}
function recordedStage([before, after]: [number, number], code: HTMLElement): Stage {
  code.className = "recording";
  const { root, drawRecorded } = createScreen();
  code.append(root);
  return {
    load: () => drawRecorded(before),
    type: (_key, last) => {
      if (last) drawRecorded(after);
    },
    typing: () => false,
    destroy() {},
  };
}

/** Plays the keys over and over, in a small editor or on recorded screens. Returns what stops it. */
function play({ drill, keys }: Example, lesson: Lesson, box: HTMLElement) {
  const code = el("div");
  const slots = el("ol", { class: "slots" });
  box.replaceChildren(el("p", { class: "note" }, drill.prompt), code, slots);
  const recorded = recordingOf(recordingId(drill) ?? "");
  const stage = recorded ? recordedStage(recorded, code) : editorStage(drill, lesson, code);
  let pressed = -1;
  let timer = 0;
  const step = () => {
    pressed = pressed === keys.length ? 0 : pressed + 1;
    if (pressed === 0) stage.load();
    else stage.type(keys[pressed - 1]!, pressed === keys.length);
    slots.replaceChildren(
      ...keys.map((key, i) => el("li", { class: i < pressed ? "hit" : "open" }, i < pressed ? label(key) : "")),
    );
    timer = window.setTimeout(
      step,
      pressed === keys.length ? (recorded ? 3000 : 2200) : pressed === 0 ? 1000 : stage.typing() ? 140 : 700,
    );
  };
  step();
  return () => {
    clearTimeout(timer);
    stage.destroy();
  };
}

/** The lesson's keys. Each can show an example, one at a time because the Vim engine is shared. */
export function keyTable(lesson: Lesson, signal: AbortSignal) {
  let stop = () => false;
  signal.addEventListener("abort", () => stop());
  const rows = lesson.table.flatMap(([keys, meaning]) => {
    const cells = [el("dt", {}, keyList(keys)), el("dd", {}, meaning)];
    const example = exampleFor(lesson, keys);
    if (!example) return cells;
    const box = el("dd", { class: "example", hidden: true });
    const button = el("button", { type: "button", class: "quiet" });
    const name = (verb: string) => {
      button.textContent = `${verb} example`;
      button.setAttribute("aria-label", `${verb} example: ${keys}`);
    };
    name("show");
    button.addEventListener("click", () => {
      const opening = box.hidden;
      stop();
      if (!opening) return;
      box.hidden = false;
      name("hide");
      const end = play(example, lesson, box);
      box.scrollIntoView({ block: "nearest" });
      stop = () => {
        end();
        box.hidden = true;
        name("show");
        stop = () => false;
        return true;
      };
    });
    return [...cells, el("dd", { class: "show" }, button), box];
  });
  /** `stop` says whether an example was playing. */
  return { root: el("dl", {}, ...rows), stop: () => stop() };
}
