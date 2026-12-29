import { el, keyList } from "../dom.ts";
import { createEditor } from "../vim/editor.ts";
import { label, tokens } from "../keys.ts";
import type { Drill, Lesson } from "../lessons/types.ts";
import { createScreen, recordingId, screenAfter } from "../terminal/recording.ts";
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
    const id = recordingId(d) ?? "";
    return screenAfter(id, "") !== screenAfter(id, d.keys);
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
  type: (key: string) => void;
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
function recordedStage(id: string, code: HTMLElement): Stage {
  code.className = "recording";
  const screen = createScreen();
  code.append(screen.root);
  let typed = "";
  return {
    load: () => screen.draw(screenAfter(id, (typed = ""))!),
    type: (key) => screen.draw(screenAfter(id, (typed += key))!),
    typing: () => false,
    destroy() {},
  };
}

const ICONS = {
  play: '<path fill="currentColor" d="M6 4v12l10-6z"/>',
  pause: '<path d="M7 4.5v11M13 4.5v11" stroke-width="2.5"/>',
  "prev key": '<path fill="currentColor" d="M16 4v12l-9-6z"/><path d="M4 4v12" stroke-width="2"/>',
  "next key": '<path fill="currentColor" d="M4 4v12l9-6z"/><path d="M16 4v12" stroke-width="2"/>',
  "playback speed": '<path d="M4 15.5a7.5 7.5 0 1 1 12 0M10 11 6.5 7.5"/>',
};

const SPEEDS = [1, 0.5, 0.25];
/** How fast examples play. It holds for the next one too. */
let speed = 0.5;

/**
 * Plays the keys over and over, in a small editor or on recorded screens, or one key forward or back for each click.
 * Returns what stops the keys, and what then takes the editor away.
 */
function play({ drill, keys }: Example, lesson: Lesson, box: HTMLElement) {
  const code = el("div");
  const slots = el("ol", { class: "slots" });
  const recorded = recordingId(drill);
  const stage = recorded ? recordedStage(recorded, code) : editorStage(drill, lesson, code);
  let pressed = -1;
  let timer = 0;
  let paused = false;
  /** Sets when the next key follows, unless the reader steps through. */
  const wait = () => {
    clearTimeout(timer);
    if (paused) return;
    const gap = pressed === 0 ? 1000 : (stage.typing() ? 140 : 700) / speed;
    timer = window.setTimeout(step, pressed === keys.length ? (recorded ? 3000 : 2200) : gap);
  };
  /** Shows the example after that many keys. Nothing can be unpressed, so going back starts over and types up to there. */
  const show = (count: number) => {
    const on = count > 0 && count > pressed;
    if (!on) stage.load();
    for (const key of keys.slice(on ? pressed : 0, count)) stage.type(key);
    pressed = count;
    slots.replaceChildren(
      ...keys.map((key, i) => el("li", { class: i < pressed ? "hit" : "open" }, i < pressed ? label(key) : "")),
    );
    wait();
  };
  const step = () => show(pressed === keys.length ? 0 : pressed + 1);
  const name = (button: HTMLElement, text: keyof typeof ICONS, value = "") => {
    button.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[text]}</svg><span>${text}${value}</span>`;
  };
  const control = (text: keyof typeof ICONS, onclick: () => void) => {
    const button = el("button", { type: "button", class: "button second small", onclick });
    name(button, text);
    return button;
  };
  const setPaused = (on: boolean) => {
    paused = on;
    name(pause, on ? "play" : "pause");
  };
  const previous = control("prev key", () => {
    setPaused(true);
    show(pressed === 0 ? keys.length : pressed - 1);
  });
  const next = control("next key", () => {
    setPaused(true);
    step();
  });
  const pause = control("pause", () => {
    setPaused(!paused);
    if (paused) clearTimeout(timer);
    else step();
  });
  const showSpeed = () => name(pace, "playback speed", ` ${speed}x`);
  const pace = control("playback speed", () => {
    speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!;
    showSpeed();
    wait();
  });
  showSpeed();
  box.replaceChildren(
    el("p", { class: "note" }, drill.prompt),
    code,
    slots,
    el("div", { class: "actions" }, previous, pause, next, pace),
  );
  step();
  return { halt: () => clearTimeout(timer), destroy: stage.destroy };
}

/** An example takes its room bit by bit, or gives it back, so what is below it moves along. A second click goes on from there. */
function fold(box: HTMLElement, open: boolean) {
  const { height, marginTop, paddingBlock, opacity } = getComputedStyle(box);
  const now = { height, marginTop, paddingBlock, opacity };
  // The margin takes away the gap above the row.
  const shut = { height: "0", marginTop: "-0.7rem", paddingBlock: "0", opacity: 0 };
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return box.animate(open ? [shut, now] : [now, shut], {
    duration: still ? 0 : open ? 260 : 180,
    // As --ease-slide in base.css.
    easing: "cubic-bezier(0.32, 0.72, 0, 1)",
    fill: open ? "none" : "forwards",
  });
}

/** The lesson's keys. Each can show an example, one at a time because the Vim engine is shared. */
export function keyTable(lesson: Lesson, signal: AbortSignal) {
  /** Closes the open example, at once or bit by bit. */
  let stop = (_folding = false) => {};
  let played = false;
  signal.addEventListener("abort", () => stop());
  const rows = lesson.table.flatMap(([keys, meaning]) => {
    const cells = [el("dt", {}, keyList(keys)), el("dd", {}, meaning)];
    const found = exampleFor(lesson, keys);
    if (!found) return cells;
    const box = el("dd", { class: "example", hidden: true });
    const button = el("button", { type: "button", class: "quiet" });
    const name = (verb: string) => {
      button.textContent = `${verb} example`;
      button.setAttribute("aria-label", `${verb} example: ${keys}`);
    };
    name("show");
    let open = false;
    let clear = () => {};
    button.addEventListener("click", () => {
      const opening = !open;
      stop(true);
      if (!opening) return;
      // It may still be closing.
      clear();
      open = played = true;
      box.hidden = false;
      box.inert = false;
      name("hide");
      const example = play(found, lesson, box);
      let motion = fold(box, true);
      const follow = () => {
        if (!open) return;
        box.scrollIntoView({ block: "nearest" });
        if (motion.playState === "running") requestAnimationFrame(follow);
      };
      follow();
      clear = () => {
        clear = () => {};
        motion.cancel();
        example.destroy();
        box.hidden = true;
      };
      stop = (folding) => {
        stop = () => {};
        open = false;
        name("show");
        example.halt();
        if (!folding) clear();
        else {
          box.inert = true;
          motion = fold(box, false);
          motion.onfinish = clear;
        }
      };
    });
    return [...cells, el("dd", { class: "show" }, button), box];
  });
  return {
    root: el("dl", {}, ...rows),
    /** Says whether an example has played since the last time, also one that is closed again. */
    stop() {
      stop();
      const had = played;
      played = false;
      return had;
    },
  };
}
