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
    return far.length > 0 ? { prompt: "Jump to the matching bracket", cursor: pick(rng, far).from, keys: "%" } : null;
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
    "You already know that `u` undoes your last change. If you undo too much, press `ctrl+r` to get the change back. This is called redo.\n\nYou can press each key more than once to go back and forward through your changes.",
    [
      ["u", "undo your last change"],
      ["ctrl+r", "redo the change you undid"],
    ],
    [redos],
  ),
  lesson(
    edits,
    "join-lines",
    "Join lines",
    "J",
    "change",
    "To join two lines into one, press `J`. It moves the next line to the end of the current line and puts a space between them.\n\nYou can add a number to join more lines. The current line counts too, so `3J` joins three lines.",
    [
      ["J", "join this line and the next one"],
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
    "`~` changes one letter from small to capital, or from capital to small.\n\nTo change more text, use `gU` for capital letters and `gu` for small letters. They are operators like `d`, so you add a motion or a text object. For example, `gUiw` changes the whole word to capitals.",
    [
      ["~", "change the case of one letter"],
      ["g U i w", "change the word to capital letters"],
      ["g u i w", "change the word to small letters"],
      ["g U U", "change the line to capital letters"],
    ],
    cases,
  ),
  lesson(
    edits,
    "indent-lines",
    "Indent lines",
    ">> <<",
    "change",
    "`>>` indents the line: it moves the text one step to the right. `<<` moves it one step back to the left. The cursor can be anywhere on the line.\n\nAdd a number to move more lines. For example, `3>>` indents the current line and the two lines below it.",
    [
      ["> >", "indent the line"],
      ["< <", "move the line back to the left"],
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
    "To change a number, you don't have to type it again. `ctrl+a` adds 1 to it, and `ctrl+x` subtracts 1. Type a number first to add more: `5` and then `ctrl+a` adds 5.\n\nYou don't have to move to the number first. If the cursor is not on one, Vim uses the next number on the line.",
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
    "When you move far, for example with a search or with `G`, Vim remembers where you were. Press `ctrl+o` to go back to that place, and `ctrl+i` to go forward again.\n\nVim calls these big moves jumps. Small moves, such as `j` and `w`, are not jumps.",
    [
      ["ctrl+o", "go back to where you were"],
      ["ctrl+i", "go forward again"],
      ["2 ctrl+o", "go back two jumps"],
    ],
    jumpBacks,
  ),
  lesson(
    back,
    "match-bracket",
    "Matching bracket",
    "%",
    "motion",
    "`%` moves from a bracket to the one that belongs to it. Press it again to go back. Use it to see where a block of code starts or ends.\n\nIt works after an operator too. `d%` deletes both brackets and everything between them.",
    [
      ["%", "go to the matching bracket"],
      ["d %", "delete both brackets and the text between them"],
    ],
    matches,
  ),
  lesson(
    back,
    "marks",
    "Marks",
    "m ` '",
    "motion",
    "A mark saves a place in the file, so you can come back to it later. Press `m` and then a letter to set a mark. For example, `ma` sets mark a.\n\nTo go back, press a backtick and the letter. This takes you to the exact place. If you use `'` instead of the backtick, you go to the start of that line.",
    [
      ["m a", "set mark a here"],
      ["` a", "go to the exact place of mark a"],
      ["' a", "go to the line of mark a"],
      ["d ' a", "delete from this line to the line of mark a"],
    ],
    marks,
  ),
  lesson(
    screen,
    "scroll-line",
    "Move the view",
    "zz zt zb",
    "scroll",
    "Sometimes the line you are working on is at the edge of the screen. These commands scroll the screen, but the cursor stays on the same line.\n\n`zz` moves the line to the middle of the screen, `zt` moves it to the top and `zb` moves it to the bottom.",
    [
      ["z z", "move this line to the middle of the screen"],
      ["z t", "move this line to the top of the screen"],
      ["z b", "move this line to the bottom of the screen"],
    ],
    scrolls,
  ),
  lesson(
    screen,
    "screen-lines",
    "Top, middle, bottom",
    "H M L",
    "motion",
    "You can move the cursor to a line on the screen without counting. `H` goes to the top line, `M` goes to the middle line and `L` goes to the bottom line. The letters stand for high, middle and low.\n\nIn LazyVim, `H` and `L` switch between open files instead. `M` stays the same.",
    [
      ["H", "go to the top line of the screen"],
      ["M", "go to the middle line of the screen"],
      ["L", "go to the bottom line of the screen"],
    ],
    screenLines,
  ),
  lesson(
    registers,
    "registers",
    "Named registers",
    '"a "0',
    "change",
    'When you copy or delete something, it replaces the text you copied before. If you want to keep that text, save it in a register. A register is a place where Vim stores text, and its name is one letter or number.\n\nType `"` and the name before the command. For example, `"ayy` copies the line to register a, and `"ap` pastes it. Vim also saves your last copy in register 0, and a delete does not replace it.',
    [
      ['" a y y', "copy the line to register a"],
      ['" a p', "paste from register a"],
      ['" 0 P', "paste your last copy, even after a delete"],
    ],
    [...copies("a", "into register a"), pastes("a", "Paste register a below this line"), pasteCopied],
  ),
  lesson(
    registers,
    "clipboard",
    "System clipboard",
    '"+y "+p',
    "change",
    'Text that you copy in Vim stays in Vim. To use it in another app, copy it to the `+` register. That register is the clipboard of your computer.\n\nFor example, `"+yy` copies the line to the clipboard, and `"+p` pastes from it. In LazyVim, `y` and `p` use the clipboard on their own. These exercises do not change your real clipboard.',
    [
      ['" + y y', "copy the line to the clipboard"],
      ['" + y i w', "copy the word to the clipboard"],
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
    "You can replace text without moving to it. Type `:s/old/new/` and press `enter`. Vim finds the first `old` on the current line and replaces it with `new`.\n\nTo replace every match on the line, and not only the first one, add a `g` at the end: `:s/old/new/g`.",
    [
      [": s / a / b / enter", "replace the first a on this line with b"],
      [": s / a / b / g enter", "replace every a on this line with b"],
    ],
    [replaceLine],
  ),
  lesson(
    replace,
    "replace-file",
    "Replace in the file",
    ":%s",
    "change",
    "`:s` only works on the current line. To replace text in the whole file, add a `%` before the `s`.\n\nFor example, `:%s/old/new/g` replaces every `old` in the file with `new`. The cursor can be anywhere in the file.",
    [[": % s / a / b / g enter", "replace every a in the file with b"]],
    [replaceFile],
  ),
  lesson(
    many,
    "visual-block",
    "Select a block",
    "ctrl+v",
    "visual",
    "`ctrl+v` selects a block of text: the same columns on several lines. Press `j` to add more lines, and `l` to make the block wider.\n\nThen press an operator. `d` deletes the block. `c` replaces it, and the text you type goes on every line when you press `esc`.",
    [
      ["ctrl+v", "start selecting a block"],
      ["2 j", "add two lines below"],
      ["d", "delete the block"],
      ["c", "replace the block on every line"],
    ],
    blocks,
  ),
  lesson(
    many,
    "block-insert",
    "Type on many lines",
    "ctrl+v I A",
    "visual",
    "You can add the same text to many lines at once. Press `ctrl+v` and select the lines with `j`. Then press `I`, type the text and press `esc`. The text goes on every line after you press `esc`.\n\nTo add text at the end of the lines, press `$` and then `A` instead of `I`.",
    [
      ["ctrl+v 2 j I", "add text in front of three lines"],
      ["ctrl+v 2 j $ A", "add text at the end of three lines"],
      ["esc", "finish, and add the text to every line"],
    ],
    blockInserts,
  ),
  lesson(
    many,
    "play-macro",
    "Play a macro",
    "@a",
    "repeat",
    "A macro is a list of keys that Vim has recorded. When you play it, Vim presses those keys for you. In this lesson, a macro is already recorded in register a. Press `@a` to play it.\n\nThis macro changes one line and then moves to the next one. So `3@a` changes three lines.",
    [
      ["@ a", "play macro a"],
      ["3 @ a", "play macro a three times"],
      ["@ @", "play the last macro again"],
    ],
    [playMacros],
  ),
  lesson(
    many,
    "record-macro",
    "Record a macro",
    "q",
    "repeat",
    "To record a macro, press `q` and then a letter. For example, `qa` starts recording in register a. Make your change, move to the next line and press `q` to stop.\n\nNow you can play it on the other lines. Because the macro ends on the next line, `3@a` makes the same change on three more lines.",
    [
      ["q a", "start recording macro a"],
      ["q", "stop recording"],
      ["3 @ a", "play macro a three times"],
    ],
    [recordMacros],
  ),
  lesson(
    outside,
    "tags",
    "Tags",
    "cit dat",
    "motion",
    "HTML and JSX use tags, such as `<p>` and `</p>`. Vim has a text object for them. `it` is the text between the two tags, and `at` is the text and the tags.\n\nFor example, `cit` replaces the text between the tags, and `dat` deletes the tags too. The cursor can be anywhere between the tags.",
    [
      ["c i t", "replace the text between the tags"],
      ["d i t", "delete the text between the tags"],
      ["d a t", "delete the text and the tags"],
    ],
    [tags],
  ),
  lesson(
    outside,
    "save-quit",
    "Save and quit",
    ":w :q",
    "editing",
    "To save or quit, type a command that starts with `:` and press `enter`. `:w` saves the file, `:q` quits, and `:wq` saves and then quits.\n\nIf you have changes that are not saved, `:q` shows an error and Vim stays open. To quit without saving, use `:q!`.",
    [
      [": w enter", "save the file"],
      [": q enter", "quit"],
      [": w q enter", "save the file, then quit"],
      [": q ! enter", "quit without saving"],
    ],
    files,
  ),
  lesson(
    all,
    "power-review",
    "Power review",
    "mixed",
    "index",
    "This lesson mixes everything from redo to macros. Read the prompt, then choose the command that fits.\n\nYou may have forgotten some of them. That is normal. Go back to the lesson if you need to read it again.",
    [
      ["ctrl+r J ~ >> ctrl+a", "make a small edit"],
      ["ctrl+o % `", "go back to a place, or to a matching bracket"],
      ['" :s', "use a register, or replace text"],
      ["ctrl+v @", "change many lines at once"],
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
