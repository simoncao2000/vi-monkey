import type { FILE_KEYS } from "../data/file-keys.ts";
import { LONG, MARKED, SNIPPETS, cut, fullLines, int, lines, names, on, pick, swapName, times } from "./kit.ts";
import type { Draft, Family, Lesson, Rng } from "./types.ts";

const help = (page: string) => `https://vimhelp.org/${page}.txt.html`;

// Small edits

const redos = on((rng, doc) => {
  const n = int(rng, 1, 3);
  const edit = pick(rng, ["dw", "x", "D"]);
  const count = edit === "D" ? 1 : n;
  return {
    prompt: count === 1 ? "You undid a delete. Redo it" : `You undid ${count} deletes. Redo them all`,
    cursor: pick(rng, names(doc, 4)).start,
    setup: times(edit, count) + times("u", count),
    keys: times("<C-r>", count),
  };
});

const joins = on((rng, doc) => {
  const all = lines(doc);
  const line = pick(rng, fullLines(doc));
  const n = int(rng, 1, 3);
  if (all.slice(line.i, line.i + n + 1).filter((l) => l.text.trim()).length <= n) return null;
  return {
    prompt: `Join this line with the next${n === 1 ? "" : ` ${n}`}`,
    cursor: line.start + int(rng, line.indent, line.text.length - 1),
    keys: n === 1 ? "J" : `${n + 1}J`,
  };
});

const cases: Family[] = [
  on((rng, doc) => {
    const word = pick(
      rng,
      names(doc, 4).filter((w) => /^[a-z]/.test(w.text)),
    );
    return { prompt: `Give "${word.text}" a capital first letter`, cursor: word.start, keys: "~" };
  }),
  on((rng, doc) => {
    const word = pick(rng, names(doc, 4));
    return {
      prompt: `Make "${word.text}" all capitals`,
      cursor: word.start + int(rng, 1, word.text.length - 1),
      keys: "gUiw",
    };
  }),
  on((rng, doc) => {
    const word = pick(rng, names(doc, 4));
    const loud = word.text.toUpperCase();
    return {
      prompt: `Make "${loud}" all lowercase`,
      doc: cut(doc, word.start, word.end, loud),
      cursor: word.start + int(rng, 1, loud.length - 1),
      keys: "guiw",
    };
  }),
  on((rng, doc) => {
    const line = pick(
      rng,
      fullLines(doc).filter((l) => l.text.length > 12),
    );
    return {
      prompt: "Make this whole line capitals",
      cursor: line.start + int(rng, line.indent, line.text.length - 1),
      keys: "gUU",
    };
  }),
];

const indents = on((rng, doc) => {
  const all = lines(doc);
  const line = pick(rng, fullLines(doc));
  const n = int(rng, 1, 3);
  const group = all.slice(line.i, line.i + n);
  if (group.length < n || group.some((l) => !l.text.trim())) return null;
  const out = group.every((l) => l.indent >= 2) && rng() < 0.6;
  return {
    prompt: `${out ? "Unindent" : "Indent"} ${n === 1 ? "this line" : these(n)}`,
    cursor: line.start + int(rng, line.indent, line.text.length - 1),
    keys: (n === 1 ? "" : n) + (out ? "<<" : ">>"),
  };
});

const numbers = on((rng, doc) => {
  const line = pick(
    rng,
    fullLines(doc).filter((l) => /\b\d+\b/.test(l.text)),
  );
  if (!line) return null;
  const at = line.text.search(/\d/);
  const from = Number(line.text.slice(at).match(/^\d+/)![0]);
  const by = pick(rng, [1, 1, 2, 5, 10]);
  const down = from >= by && rng() < 0.5;
  return {
    prompt: `Change ${from} to ${down ? from - by : from + by}`,
    cursor: line.start + int(rng, line.indent, at),
    keys: `${by === 1 ? "" : by}${down ? "<C-x>" : "<C-a>"}`,
  };
});

// Find your way back

const JUMPS: Record<string, string> = {
  G: "to the end",
  gg: "to the top",
  "}": "past this block",
  "{": "above this block",
};
const jumpBacks: Family[] = [
  on((rng, doc) => {
    const jump = pick(rng, Object.keys(JUMPS));
    return {
      prompt: `You jumped ${JUMPS[jump]} with ${jump}. Go back`,
      cursor: pick(rng, names(doc)).start,
      setup: jump,
      keys: "<C-o>",
    };
  }),
  on((rng, doc) => ({
    prompt: "You made two jumps. Go back to where you began",
    cursor: pick(rng, names(doc)).start,
    setup: pick(rng, ["Ggg", "ggG", "}G", "{gg"]),
    keys: "2<C-o>",
  })),
  on((rng, doc) => {
    const jump = pick(rng, ["G", "gg", "}", "{"]);
    return {
      prompt: "You went back one jump too many. Go forward",
      cursor: pick(rng, names(doc)).start,
      setup: `${jump}<C-o>`,
      keys: "<C-i>",
    };
  }),
];

const brackets = (doc: string) => {
  const open: number[] = [];
  const found: { from: number; to: number }[] = [];
  [...doc].forEach((c, i) => {
    if ("([{".includes(c)) open.push(i);
    if (")]}".includes(c)) found.push({ from: open.pop()!, to: i });
  });
  return found.filter((p) => p.to - p.from > 3);
};
const matches: Family[] = [
  on((rng, doc) => {
    const { from, to } = pick(rng, brackets(doc));
    return { prompt: "Jump to the matching bracket", cursor: rng() < 0.5 ? from : to, keys: "%" };
  }),
  on((rng, doc) => {
    const far = brackets(doc).filter((p) => doc.slice(p.from, p.to).includes("\n"));
    return far.length > 0 ? { prompt: "Jump to the end of this block", cursor: pick(rng, far).from, keys: "%" } : null;
  }),
  on((rng, doc) => {
    const { from, to } = pick(rng, brackets(doc));
    return { prompt: MARKED, cursor: rng() < 0.7 ? from : to, keys: "d%" };
  }),
];

const marks: Family[] = [
  on((rng, doc) => {
    const name = pick(rng, ["a", "b", "m"]);
    return {
      prompt: `Jump back to mark ${name}`,
      cursor: pick(rng, names(doc)).start,
      setup: `m${name}${pick(rng, ["G", "gg", "}", "{", "4j", "4k"])}`,
      keys: `\`${name}`,
    };
  }),
  on((rng, doc) => {
    const name = pick(rng, ["a", "b", "m"]);
    return {
      prompt: `Set mark ${name} on the marked spot`,
      cursor: pick(rng, names(doc)).start,
      keys: `${pick(rng, ["w", "b", "e", "}", "{", "$", "^"])}m${name}`,
      watch: `'${name}`,
    };
  }),
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    const n = int(rng, 1, 3);
    return {
      prompt: "Delete the lines from here to mark a",
      cursor: line.start + line.indent,
      setup: `ma${n}${pick(rng, ["j", "k"])}`,
      keys: "d'a",
    };
  }),
];

// On the screen

const HEIGHT = 14; // ROWS in src/vim/editor.ts
/** Starts with the cursor well away from `target`, so no drill begins at its goal. */
const screens =
  (target: number, draft: Omit<Draft, "doc" | "cursor" | "top">): Family =>
  (rng) => {
    const all = lines(LONG);
    const row = int(rng, 0, HEIGHT - 1);
    const line = all[int(rng, HEIGHT, all.length - HEIGHT * 2)]!;
    if (!line.text || Math.abs(row - target) < 3) return null;
    return { doc: LONG, cursor: line.start + line.indent, top: line.i - row + 1, ...draft };
  };
const scrolls = (
  [
    ["zz", "in the middle", 6],
    ["zt", "at the top", 0],
    ["zb", "at the bottom", 13],
  ] as const
).map(([keys, place, row]) =>
  screens(row, { prompt: `Scroll until this line is ${place} of the screen`, keys, watch: "view" }),
);
const screenLines = (
  [
    ["H", "top", 0],
    ["M", "middle", 6],
    ["L", "bottom", 13],
  ] as const
).map(([keys, place, row]) => screens(row, { prompt: `Go to the ${place} line of the screen`, keys }));

// Registers

const copies = (register: string, where: string): Family[] => [
  on((rng, doc) => {
    const word = pick(rng, names(doc, 4));
    return {
      prompt: `Copy "${word.text}" ${where}`,
      cursor: word.start + int(rng, 1, word.text.length - 1),
      keys: `"${register}yiw`,
      watch: `"${register}`,
    };
  }),
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    return {
      prompt: `Copy this line ${where}`,
      cursor: line.start + int(rng, line.indent, line.text.length - 1),
      keys: `"${register}yy`,
      watch: `"${register}`,
    };
  }),
];
/** Fills the register, then copies another line, so a plain p would paste the wrong text. */
const pastes = (register: string, prompt: string): Family =>
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    return {
      prompt,
      cursor: line.start + line.indent,
      setup: `"${register}yy${int(rng, 1, 3)}${pick(rng, ["j", "k"])}yy`,
      keys: `"${register}p`,
    };
  });
const pasteCopied = on((rng, doc) => {
  const word = pick(rng, names(doc, 4));
  return {
    prompt: `You copied "${word.text}", then deleted something. Paste "${word.text}" before the cursor`,
    cursor: word.start,
    setup: `yiw${pick(rng, ["w", "j", "2w", "k"])}dwu`,
    keys: '"0P',
  };
});

// Find and replace

const COPIES = [
  `const width = box.width - pad.width;
const height = box.height - pad.height;
if (width < min && width > 0) grow(width);

const left = mouse.x - left0(box, box.x);
move(left, height, left / width);`,
  `const price = item.price * item.count;
const tax = price * rate(price);

cart.add(item, item.id, price + tax);
cart.log("price", price, "tax", tax);
return cart.total(cart.items);`,
  `user.name = form.name || user.name;
user.email = form.email.trim();

if (user.age > 17) allow(user, user.email);
notify(user.email, "Hello " + user.name);
save(user, form, user.id);`,
];
const occurrences = (text: string, word: string) => [...text.matchAll(new RegExp(word, "g"))].map((m) => m.index);
const replaceLine: Family = (rng) => {
  const doc = pick(rng, [...COPIES, ...SNIPPETS]);
  const line = pick(rng, fullLines(doc));
  const word = pick(rng, names(line.text));
  if (!word) return null;
  const found = occurrences(line.text, word.text);
  if (found.length < 2 && rng() < 0.8) return null;
  const next = swapName(rng, word.text);
  const g = found.length > 1 ? "g" : "";
  return {
    prompt: `Change ${g ? "every " : ""}"${word.text}" on this line to "${next}"`,
    doc,
    cursor: line.start + line.indent,
    keys: `:s/${word.text}/${next}/${g}<CR>`,
    spots: found.map((at) => [line.start + at, line.start + at + word.text.length]),
  };
};
const replaceFile: Family = (rng) => {
  const doc = pick(rng, [...COPIES, ...SNIPPETS]);
  const word = pick(rng, names(doc)).text;
  const found = occurrences(doc, word);
  if (found.length < 3) return null;
  const next = swapName(rng, word);
  const line = pick(rng, fullLines(doc));
  return {
    prompt: `Change every "${word}" in the file to "${next}"`,
    doc,
    cursor: line.start + line.indent,
    keys: `:%s/${word}/${next}/g<CR>`,
    spots: found.map((at) => [at, at + word.length]),
  };
};

// Many lines at once

/** Lines in a row with the same indent. */
const block = (rng: Rng, doc: string) => {
  const all = lines(doc);
  const first = pick(rng, fullLines(doc));
  const group = all.slice(first.i, first.i + int(rng, 3, 4));
  return group.length > 2 && group.every((l) => l.text.trim() && l.indent === first.indent) ? group : null;
};
const LISTS = [
  ["apples", "bread", "coffee", "honey", "rice", "tea"],
  ["Hanoi", "Lima", "Oslo", "Paris", "Quito", "Tokyo"],
  ["login()", "loadCart()", "addCoupon()", "pay()", "printReceipt()", "logout()"],
  ["red", "orange", "yellow", "green", "blue", "violet"],
  ["const a = 1", "const bee = 22", "const sea = 333", "const dee = 4", "const e = 55", "const eff = 6"],
];
/** A plain list, starting on a line with at least `n` lines from there on. */
const inList = (rng: Rng, n: number) => {
  const list = pick(rng, LISTS);
  const doc = list.join("\n");
  return { doc, cursor: lines(doc)[int(rng, 0, list.length - n)]!.start };
};
const these = (n: number) => `this line and the next${n === 2 ? "" : ` ${n - 1}`}`;

const PREFIXES = ["// ", "- ", "# "];
const DECLARATIONS = [
  ["width = 320", "height = 180", "depth = 12", "margin = 8", "padding = 4", "border = 1"],
  ['first = "Mia"', 'last = "Tran"', "age = 31", 'city = "Hanoi"', "admin = false", "visits = 7"],
  ["row = 0", "column = 0", "score = 100", "lives = 3", 'level = "easy"', "paused = true"],
];
const prefixed = (rng: Rng, doc: string, prefix: string) => {
  const group = block(rng, doc);
  if (!group) return null;
  let text = doc;
  for (const l of group.toReversed()) text = cut(text, l.start + l.indent, l.start + l.indent, prefix);
  const starts = group.map((l, i) => l.start + l.indent + i * prefix.length);
  return { doc: text, starts };
};
const blocks: Family[] = [
  on((rng, plain) => {
    const prefix = pick(rng, PREFIXES);
    const made = prefixed(rng, plain, prefix);
    if (!made) return null;
    const { doc, starts } = made;
    return {
      prompt: MARKED,
      doc,
      cursor: starts[0]!,
      keys: `<C-v>${starts.length - 1}j${times("l", prefix.length - 1)}d`,
      spots: starts.map((s) => [s, s + prefix.length]),
    };
  }),
  (rng) => {
    const doc = pick(rng, DECLARATIONS)
      .map((l) => `let ${l};`)
      .join("\n");
    const first = int(rng, 0, 2);
    const starts = lines(doc)
      .slice(first, first + int(rng, 3, 4))
      .map((l) => l.start);
    const next = pick(rng, ["var", "const"]);
    return {
      prompt: `Change each marked "let" to "${next}"`,
      doc,
      cursor: starts[0]!,
      keys: `<C-v>${starts.length - 1}jec${next}<Esc>`,
      spots: starts.map((s) => [s, s + 3]),
    };
  },
];
const blockInserts: Family[] = [
  on((rng, doc) => {
    const group = block(rng, doc);
    const text = pick(rng, ["// ", "# ", "- "]);
    return (
      group && {
        prompt: `Put "${text}" in front of ${these(group.length)}`,
        cursor: group[0]!.start + group[0]!.indent,
        keys: `<C-v>${group.length - 1}jI${text}<Esc>`,
        spots: [],
      }
    );
  }),
  (rng) => {
    const n = int(rng, 3, 5);
    const text = pick(rng, [";", ",", " +"]);
    return {
      ...inList(rng, n),
      prompt: `Add "${text}" to the end of ${these(n)}`,
      keys: `<C-v>${n - 1}j$A${text}<Esc>`,
      spots: [],
    };
  },
];

const MACROS = [
  { does: 'adds ";" to a line', keys: "A;<Esc>j", undo: "u" },
  { does: 'puts "- " in front of a line', keys: "I- <Esc>j", undo: "u" },
  { does: "wraps a line in quotes", keys: 'I"<Esc>A"<Esc>j', undo: "uu" },
];
const playMacros: Family = (rng) => {
  const n = int(rng, 1, 5);
  const { does, keys, undo } = pick(rng, MACROS);
  return {
    ...inList(rng, Math.min(n + 1, 6)),
    prompt: `Macro a ${does} and moves down. Run it on ${n === 1 ? "this line" : these(n)}`,
    setup: `qa${keys}q${undo}`,
    keys: `${n === 1 ? "" : n}@a`,
    spots: [],
  };
};
const recordMacros: Family = (rng) => {
  const n = int(rng, 3, 5);
  const [prompt, keys] = pick(rng, [
    ["Wrap LINES in quotes, with a comma after each", 'I"<Esc>A",<Esc>j'],
    ["Put [ in front of LINES and ] after each", "I[<Esc>A]<Esc>j"],
    ["Put run( in front of LINES and ); after each", "Irun(<Esc>A);<Esc>j"],
  ] as const);
  return {
    ...inList(rng, Math.min(n + 1, 6)),
    prompt: prompt.replace("LINES", these(n)),
    keys: `qa${keys}q${n - 1}@a`,
    spots: [],
  };
};

// Tags and files

const PAGES = [
  `function Profile({ user }) {
  return (
    <article>
      <h2>Your profile</h2>
      <p>Joined in 2019</p>
      <a href="/edit">Edit</a>
    </article>
  );
}`,
  `export const Cart = () => (
  <section>
    <h1>Cart</h1>
    <ul>
      <li>Green tea</li>
      <li>Honey</li>
    </ul>
    <button type="submit">Pay now</button>
  </section>
);`,
  `const Login = ({ error }) => (
  <form action="/login">
    <label>Email</label>
    <strong>{error}</strong>
    <button>Sign in</button>
    <small>Forgot your password?</small>
  </form>
);`,
];
const LABELS = ["Save", "Account", "Tea", "Help", "Done"];
const tags: Family = (rng) => {
  const doc = pick(rng, PAGES);
  const at = pick(rng, [...doc.matchAll(/<(\w+)[^>\n]*>([^<\n]+)<\/\1>/g)]);
  const cursor = at.index + int(rng, 0, at[0].length - 1);
  if (rng() < 0.5) return { prompt: MARKED, doc, cursor, keys: pick(rng, ["dit", "dat"]) };
  const next = pick(rng, LABELS);
  return { prompt: `Change "${at[2]}" to "${next}"`, doc, cursor, keys: `cit${next}<Esc>` };
};

const FILES: [prompt: string, keys: keyof typeof FILE_KEYS][] = [
  ["Save the file", ":w<CR>"],
  ["Close the file. Nothing has changed", ":q<CR>"],
  ["Save the file and close it", ":wq<CR>"],
  ["Close the file and throw away your changes", ":q!<CR>"],
];
const files = FILES.map(([prompt, keys]) => on((rng, doc) => ({ prompt, cursor: pick(rng, names(doc)).start, keys })));

const lesson = (
  section: string,
  id: string,
  title: string,
  keys: string,
  page: string,
  intro: string,
  table: Lesson["table"],
  families: Family[],
): Lesson => ({ id, section, title, keys, intro, table, families, source: help(page) });
const [edits, back, screen, registers, replace, many, outside, all] = [
  "Small edits",
  "Find your way back",
  "On the screen",
  "Registers",
  "Find and replace",
  "Many lines at once",
  "Tags and files",
  "All the power keys",
] as const;

export const power: Lesson[] = [
  lesson(
    edits,
    "redo",
    "Redo",
    "ctrl+r",
    "undo",
    "`u` undoes a change, and `ctrl+r` brings it back. Press it again for the next one.",
    [
      ["u", "undo"],
      ["ctrl+r", "redo"],
    ],
    [redos],
  ),
  lesson(
    edits,
    "join-lines",
    "Join lines",
    "J",
    "change",
    "`J` pulls the next line up onto this one and puts a space between them. The number counts all the lines, this one included, so `3 J` turns three lines into one.",
    [
      ["J", "join with the next line"],
      ["3 J", "join three lines"],
    ],
    [joins],
  ),
  lesson(
    edits,
    "change-case",
    "Capitals",
    "~ gU gu",
    "change",
    "`~` flips the letter under the cursor. `gU` and `gu` are operators like `d`, so they take any motion or text object.",
    [
      ["~", "flip one letter"],
      ["g U i w", "word to capitals"],
      ["g u i w", "word to lowercase"],
      ["g U U", "whole line to capitals"],
    ],
    cases,
  ),
  lesson(
    edits,
    "indent-lines",
    "Indent lines",
    ">> <<",
    "change",
    "Double the arrow to move a whole line in or out. The cursor can be anywhere on it.",
    [
      ["> >", "indent"],
      ["< <", "unindent"],
      ["3 > >", "indent three lines"],
    ],
    [indents],
  ),
  lesson(
    edits,
    "numbers",
    "Count up and down",
    "ctrl+a ctrl+x",
    "change",
    "Both work on the number under the cursor, or the next one on the line, so you don't have to go there first.",
    [
      ["ctrl+a", "add 1"],
      ["ctrl+x", "subtract 1"],
      ["5 ctrl+a", "add 5"],
    ],
    [numbers],
  ),
  lesson(
    back,
    "jump-list",
    "Back and forward",
    "ctrl+o ctrl+i",
    "motion",
    "Vim remembers where you were before each big jump, like a browser's back button. Searches, `G`, `gg` and `}` count as jumps. `j` and `w` don't.",
    [
      ["ctrl+o", "back"],
      ["ctrl+i", "forward"],
      ["2 ctrl+o", "back two jumps"],
    ],
    jumpBacks,
  ),
  lesson(
    back,
    "match-bracket",
    "Matching bracket",
    "%",
    "motion",
    "`%` jumps between a bracket and its partner, however far apart they are. After an operator it covers everything between, brackets included.",
    [
      ["%", "to the other bracket"],
      ["d %", "delete the brackets and what is inside"],
    ],
    matches,
  ),
  lesson(
    back,
    "marks",
    "Marks",
    "m ` '",
    "motion",
    "`m` and a letter bookmarks a spot. A backtick and that letter takes you to the exact spot, and `'` takes you to the start of its line.",
    [
      ["m a", "set mark a"],
      ["` a", "go to the spot"],
      ["' a", "go to its line"],
      ["d ' a", "delete from here to its line"],
    ],
    marks,
  ),
  lesson(
    screen,
    "scroll-line",
    "Move the view",
    "zz zt zb",
    "scroll",
    "These scroll the page and leave the cursor on its line. Use `z z` after a jump to see what is around it.",
    [
      ["z z", "this line to the middle"],
      ["z t", "to the top"],
      ["z b", "to the bottom"],
    ],
    scrolls,
  ),
  lesson(
    screen,
    "screen-lines",
    "Top, middle, bottom",
    "H M L",
    "motion",
    "High, middle and low: these go to a line you can see now. In LazyVim `H` and `L` switch files instead, and `M` still works.",
    [
      ["H", "top line"],
      ["M", "middle line"],
      ["L", "bottom line"],
    ],
    screenLines,
  ),
  lesson(
    registers,
    "registers",
    "Named registers",
    '"a "0',
    "change",
    'A register is a named place for copied text. Start with `"` and a letter, then copy or paste as usual. `"0` always holds your last copy, even after you delete something.',
    [
      ['" a y y', "copy the line into a"],
      ['" a p', "paste from a"],
      ['" 0 P', "paste your last copy, not your last delete"],
    ],
    [...copies("a", "into register a"), pastes("a", "Paste register a below this line"), pasteCopied],
  ),
  lesson(
    registers,
    "clipboard",
    "System clipboard",
    '"+y "+p',
    "change",
    "The `+` register is the clipboard your other apps use. LazyVim already uses it for plain `y` and `p`. These drills never touch your real clipboard.",
    [
      ['" + y y', "copy the line to the clipboard"],
      ['" + y i w', "copy a word"],
      ['" + p', "paste from the clipboard"],
    ],
    [...copies("+", "to the clipboard"), pastes("+", "Paste the clipboard below this line")],
  ),
  lesson(
    replace,
    "replace-line",
    "Replace on a line",
    ":s",
    "change",
    "Type `:s`, then what to find and what to put there, with slashes between. Without `g` at the end only the first match changes.",
    [
      [": s / a / b / enter", "first a on this line"],
      [": s / a / b / g enter", "every a on this line"],
    ],
    [replaceLine],
  ),
  lesson(
    replace,
    "replace-file",
    "Replace in the file",
    ":%s",
    "change",
    "`%` means every line, so this changes the whole file from wherever you are.",
    [[": % s / a / b / g enter", "every a in the file"]],
    [replaceFile],
  ),
  lesson(
    many,
    "visual-block",
    "Select a block",
    "ctrl+v",
    "visual",
    "`ctrl+v` selects a rectangle instead of whole lines. Stretch it down, then sideways, then press an operator.",
    [
      ["ctrl+v", "start a block"],
      ["2 j", "stretch it down"],
      ["d", "delete the block"],
      ["c", "change it on every line"],
    ],
    blocks,
  ),
  lesson(
    many,
    "block-insert",
    "Type on many lines",
    "ctrl+v I A",
    "visual",
    "Select a block, press `I`, type, and press `esc`. The text shows up on every line only after `esc`. For line ends of different lengths, press `$` and then `A`.",
    [
      ["ctrl+v 2 j I", "type in front of three lines"],
      ["ctrl+v 2 j $ A", "type at the end of three lines"],
      ["esc", "finish on all lines"],
    ],
    blockInserts,
  ),
  lesson(
    many,
    "play-macro",
    "Play a macro",
    "@a",
    "repeat",
    "A macro is a recording of keys. Here one is already recorded in `a`, and it ends by moving down, so a number runs it on that many lines.",
    [
      ["@ a", "play macro a"],
      ["3 @ a", "play it three times"],
      ["@ @", "play the last one again"],
    ],
    [playMacros],
  ),
  lesson(
    many,
    "record-macro",
    "Record a macro",
    "q",
    "repeat",
    "`q a` starts recording into `a`, and `q` stops. Do the work once on the first line, end on the next line, then play it for the rest.",
    [
      ["q a", "start recording into a"],
      ["q", "stop"],
      ["3 @ a", "play it three times"],
    ],
    [recordMacros],
  ),
  lesson(
    outside,
    "tags",
    "Tags",
    "cit dat",
    "motion",
    "In HTML and JSX, `t` is the tag around the cursor. `i t` is what is between the tags, and `a t` includes the tags.",
    [
      ["c i t", "change the content"],
      ["d i t", "delete the content"],
      ["d a t", "delete the whole element"],
    ],
    [tags],
  ),
  lesson(
    outside,
    "save-quit",
    "Save and quit",
    ":w :q",
    "editing",
    "Commands that start with `:` end with `enter`. Vim refuses `:q` when you have unsaved changes. Add `!` to throw them away.",
    [
      [": w enter", "save"],
      [": q enter", "close"],
      [": w q enter", "save and close"],
      [": q ! enter", "close without saving"],
    ],
    files,
  ),
  lesson(
    all,
    "power-review",
    "Power review",
    "mixed",
    "index",
    "Everything from redo to macros, mixed.",
    [
      ["ctrl+r J ~ >> ctrl+a", "small edits"],
      ["ctrl+o % `", "ways back"],
      ['" :s', "registers and replace"],
      ["ctrl+v @", "many lines at once"],
    ],
    [
      redos,
      ...matches,
      ...blocks,
      tags,
      joins,
      ...jumpBacks,
      replaceLine,
      ...cases,
      marks[0]!,
      playMacros,
      indents,
      numbers,
      ...copies("a", "into register a"),
      ...blockInserts,
      replaceFile,
      ...files,
    ],
  ),
];
