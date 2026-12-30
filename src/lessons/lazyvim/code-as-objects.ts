import { type Side, textObject } from "../../vim/objects.ts";
import { command } from "../commands.ts";
import { int, pick, swapName } from "../kit.ts";
import type { Draft, Family, Rng } from "../types.ts";
import { lazyvimChapter } from "./kit.ts";

const OBJECT_DOCS = "https://github.com/nvim-mini/mini.ai";

const MOVE_DOCS = "https://github.com/nvim-treesitter/nvim-treesitter-textobjects";

const CODE = [
  `class Cart {
  items = [];

  add(item, count) {
    if (count < 1) {
      throw new Error("bad count");
    }
    this.items.push({ item, count });
  }

  total(rate) {
    return this.items.reduce(sum, 0) * rate;
  }
}

class Order {
  constructor(cart, user) {
    this.cart = cart;
    this.user = user;
  }
}`,
  `const cache = new Map();

function load(id, options) {
  if (cache.has(id)) {
    return cache.get(id);
  }
  const user = fetchUser(id, { retries: 3 });
  cache.set(id, user);
  return user;
}

function clear(ids) {
  for (const id of ids) {
    cache.delete(id);
  }
}`,
  `export function render(list, target) {
  const rows = list.map((item) => toRow(item, "compact"));
  if (rows.length === 0) {
    showEmpty(target, "nothing yet");
    return;
  }
  target.replaceChildren(rows);
}

class Timer {
  start(seconds) {
    this.left = seconds * 1000;
    while (this.left > 0) {
      this.tick(100);
    }
  }
}`,
  `class Player {
  move(dx, dy) {
    this.x = clamp(this.x + dx, 0, 320);
    this.y = clamp(this.y + dy, 0, 200);
  }

  hit(power) {
    this.lives -= power;
    if (this.lives < 1) {
      stopGame("game over", this.score);
    }
  }
}

function findPlayer(players, name) {
  return players.find((player) => player.name === name);
}`,
];

const LISTS = [
  `const theme = {
  name: "night",
  colors: ["black", "white", "amber"],
  font: { size: 16, face: "mono" },
};

setColor("text", "white");
setColor("page", mixColors("black", "amber", 20));
resizeTo(320, 200);`,
  `router.get("/users", listUsers);
router.get("/users/:id", showUser);
router.post("/users", guard("admin"), addUser);

const reply = await fetch("/api/orders", { method: "POST", body: makeBody(form, 2) });
redirect("/orders/" + reply.id, 302);`,
  `const words = splitWords(text, " ");
const longest = Math.max(countWords(words), 12);

print("most common:", topWord(words), 5);
print("total words:", words.length);
saveReport("words", { count: longest, limit: 50 });`,
  `test("sorts names", () => {
  const names = sortNames(["Mia", "Ben", "Zoe"], "up");
  expect(names[0]).toBe("Ben");
  expect(names).toHaveLength(3);
  expect(joinNames(names, ", ")).toBe("Ben, Mia, Zoe");
});`,
];

const VALUES = ["dark", "small", "ready", "home", "blue", "done"];

type Made = Pick<Draft, "prompt" | "keys" | "watch">;

/** A drill with the cursor somewhere inside the text object `id`. `side` asks for the next or previous one from there. */
const object =
  (docs: string[], id: string, build: (rng: Rng, text: string) => Made | null, side: Side = ""): Family =>
  (rng) => {
    const doc = pick(rng, docs);
    const at = pick(rng, [...doc.matchAll(/[\w"]/g)]).index;
    const here = textObject(doc, [at, at], id, false);
    if (!here || at < here[0] || at >= here[1]) return null;
    const target = side ? textObject(doc, [at, at], id, true, side) : textObject(doc, [at, at], id, true);
    // The next one can be far away. Keep it on the same line, where you would really use it.
    if (side && target && doc.slice(Math.min(at, target[0]), Math.max(at, target[1])).includes("\n")) return null;
    const made = target && target[0] < target[1] && build(rng, doc.slice(...target));
    return made ? { doc, cursor: at, ...made } : null;
  };

/** Replaces what is in the object with something of the same kind. */
const swap =
  (keys: string, prompt: string) =>
  (rng: Rng, text: string): Made | null => {
    const now = !/^[\w.]+$/.test(text)
      ? null
      : /^\d+$/.test(text)
        ? String(int(rng, 2, 9) * 10)
        : prompt.includes("quotes")
          ? pick(rng, VALUES)
          : swapName(rng, text);
    return now === null || now === text ? null : { prompt: prompt.replace("NEW", now), keys: `${keys}${now}<Esc>` };
  };

const move =
  (keys: string, prompt: string): Family =>
  (rng) => {
    const doc = pick(rng, /[aA]$/.test(keys) ? LISTS : CODE);
    return { doc, cursor: pick(rng, [...doc.matchAll(/\w+/g)]).index, keys, prompt };
  };

export const codeAsObjects = lazyvimChapter("Code as objects", [
  {
    id: "code-objects",
    title: "Functions, classes, blocks",
    keys: "daf cif",
    source: OBJECT_DOCS,
    intro:
      "LazyVim has text objects for code. `f` is a function, `c` is a class and `o` is a block, such as an if or a loop. You use them like the other text objects, with `i` for inside and `a` for around.\n\nFor example, `daf` deletes the whole function, and `cif` replaces its body. The cursor can be anywhere in the function. If it is not in a function, LazyVim uses the next one.",
    table: [
      ["a f", "the whole function"],
      ["i f", "the body of the function"],
      ["a c i c", "the whole class, or its body"],
      ["a o i o", "the whole block, or its body"],
      ["a g", "the whole file"],
      ["S", "show labels around the cursor, and select one"],
    ],
    families: [
      object(CODE, "f", () => ({ prompt: "Delete this function", keys: "daf" })),
      object(CODE, "f", () => ({ prompt: "Empty this function", keys: "dif" })),
      object(CODE, "o", () => ({ prompt: "Delete this block", keys: "dao" })),
      object(CODE, "f", () => ({ prompt: "Copy this function", keys: "yaf", watch: '"0' })),
      object(CODE, "c", () => ({ prompt: "Delete this class", keys: "dac" })),
      object(CODE, "o", () => ({ prompt: "Empty this block", keys: "dio" })),
      object(CODE, "f", () => ({ prompt: "Select this function", keys: "vaf" })),
      object(CODE, "c", () => ({ prompt: "Select everything inside this class", keys: "vic" })),
      object(CODE, "g", () => ({ prompt: "Copy the whole file", keys: "yag", watch: '"0' })),
      command("S", "Label the code around the cursor so you can pick a part"),
    ],
  },
  {
    id: "small-objects",
    title: "Arguments, calls, quotes",
    keys: "cia daa",
    source: OBJECT_DOCS,
    intro:
      "There are also text objects for the smaller parts of your code. `a` is an argument, `u` is a function call, `q` is any kind of quote and `b` is any kind of bracket.\n\nFor example, `cia` replaces an argument. `daa` deletes an argument and its comma, so you don't have to clean up after it.",
    table: [
      ["i a a a", "an argument, or an argument and its comma"],
      ["i u a u", "the arguments of a call, or the whole call"],
      ["i q", "the text inside any quotes"],
      ["i b", "the text inside any brackets"],
      ["i d", "a number"],
      ["i e", "one part of a camelCase name"],
    ],
    families: [
      object(LISTS, "a", () => ({ prompt: "Delete this argument and its comma", keys: "daa" })),
      object(LISTS, "a", swap("cia", 'Change this argument to "NEW"')),
      object(LISTS, "u", () => ({ prompt: "Delete this function call", keys: "dau" })),
      object(LISTS, "u", () => ({ prompt: "Remove everything this call is given", keys: "diu" })),
      object(LISTS, "q", swap("ciq", 'Change the text in these quotes to "NEW"')),
      object(LISTS, "b", () => ({ prompt: "Empty these brackets", keys: "dib" })),
      object(LISTS, "d", swap("cid", "Change this number to NEW")),
      object(LISTS, "e", (rng, text) =>
        /^[a-z]/.test(text)
          ? swap("cie", 'Change this part of the name to "NEW"')(rng, text)
          : { prompt: "Delete this part of the name", keys: "die" },
      ),
    ],
  },
  {
    id: "next-objects",
    title: "Next and previous ones",
    keys: "cinq",
    source: OBJECT_DOCS,
    intro:
      "You can change text without moving to it first. Add an `n` before the object to use the next one. For example, `cinq` replaces the text inside the next quotes.\n\nTo use the previous one, add an `l`, which stands for last. So `cilq` replaces the text inside the previous quotes.",
    table: [
      ["c i n q", "replace the text inside the next quotes"],
      ["c i l q", "replace the text inside the previous quotes"],
      ["d i n (", "delete the text inside the next ( )"],
      ["d i l (", "delete the text inside the previous ( )"],
      ["c i n a", "replace the next argument"],
      ["d a l a", "delete the previous argument"],
    ],
    families: [
      object(LISTS, "q", swap("cinq", 'Change the text in the next quotes to "NEW"'), "n"),
      object(LISTS, "q", swap("cilq", 'Change the text in the previous quotes to "NEW"'), "l"),
      object(LISTS, "(", () => ({ prompt: "Empty the next ( )", keys: "din(" }), "n"),
      object(LISTS, "(", () => ({ prompt: "Empty the previous ( )", keys: "dil(" }), "l"),
      object(LISTS, "a", swap("cina", 'Change the next argument to "NEW"'), "n"),
      object(LISTS, "a", () => ({ prompt: "Delete the previous argument and its comma", keys: "dala" }), "l"),
    ],
  },
  {
    id: "code-moves",
    title: "Jump by function",
    keys: "]f [f",
    source: MOVE_DOCS,
    intro:
      "You can move through your code by function, class or argument. `]f` goes to the start of the next function, and `[f` goes to the start of the previous one. Use a capital letter to go to the end instead.\n\nThese are motions, so they also work after an operator. For example, `d` and then `]f` deletes everything up to the next function.",
    table: [
      ["] f [ f", "go to the start of the next, previous function"],
      ["] F [ F", "go to the end of the next, previous function"],
      ["] c [ c", "go to the next, previous class"],
      ["] a [ a", "go to the next, previous argument"],
      ["2 ] f", "go two functions down"],
    ],
    families: [
      move("]f", "Go to the next function"),
      move("[f", "Go back to the nearest function start"),
      move("]a", "Go to the next argument"),
      move("[a", "Go back to the nearest argument start"),
      move("]c", "Go to the next class"),
      move("[c", "Go back to the nearest class start"),
      move("]F", "Go to the next function end"),
      move("[F", "Go back to the nearest function end"),
      move("2]f", "Go down two function starts"),
    ],
  },
]);
