import type { Draft, Family, Rng } from "./types.ts";

export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
export const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
export const times = (key: string, n: number) => key.repeat(n);

export const SNIPPETS = [
  `function cartTotal(items, rate) {
  const net = items.map((item) => item.price);
  const sum = net.reduce(add, 0);
  if (sum > limit) return "over budget";

  const tax = sum * rate;
  log.info("total", { sum, tax });
  return round(sum + tax, 2);
}`,
  `const router = createRouter({ strict: true });

router.get("/users", listUsers);
router.get("/users/:id", showUser);
router.post("/users", guard(admin), addUser);

router.listen(port, () => {
  console.log("ready on", port);
});`,
  `export async function loadUser(id) {
  const key = ["user", id].join(":");
  const hit = await cache.get(key);
  if (hit) return JSON.parse(hit);

  const user = await db.find({ id: id });
  await cache.set(key, JSON.stringify(user));
  return user;
}`,
  `let score = 0;
let lives = 3;
const keys = new Set(["left", "right"]);

function tick(delta) {
  player.x += speed * delta;
  if (hits(player, wall)) lives -= 1;
  if (lives === 0) stop("game over");
  score += level * 10;
}`,
  `const theme = {
  name: "night",
  colors: ["black", "white", "amber"],
  font: { size: 16, face: "mono" },
};

const root = document.querySelector("#app");
root.style.setProperty("color", theme.colors[1]);
root.dataset.theme = theme.name;`,
  `test("adds two numbers", () => {
  const result = add(2, 3);
  expect(result).toBe(5);
});

test("sorts names", () => {
  const names = sort(["Mia", "Ben", "Zoe"]);
  expect(names[0]).toBe("Ben");
  expect(names).toHaveLength(3);
});`,
  `const form = readForm(event.target);
const errors = validate(form, rules);
if (errors.length > 0) show(errors[0]);

const reply = await fetch("/api/orders", {
  method: "POST",
  body: JSON.stringify(form),
});

const order = await reply.json();
redirect("/orders/" + order.id);`,
  `class Queue {
  jobs = [];
  busy = false;

  push(job) {
    this.jobs.push(job);
    if (!this.busy) this.next();
  }

  next() {
    const job = this.jobs.shift();
    if (job) run(job, { retries: 3 });
  }
}`,
  `const words = text.split(" ");
const counts = new Map();

for (const word of words) {
  const seen = counts.get(word) ?? 0;
  counts.set(word, seen + 1);
}

const top = [...counts].sort(byCount);
print("most common:", top[0]);
print("total words:", words.length);`,
  `export function slug(title) {
  const lower = title.trim().toLowerCase();
  const safe = lower.replace("&", "and");
  return safe.split(" ").join("-");
}

const post = { title: "Hello World", tags: ["news"] };
const path = "/blog/" + slug(post.title);
save(path, post);`,
  `const socket = connect("wss://chat.local");
let retries = 0;

socket.on("open", () => (retries = 0));
socket.on("message", (data) => render(data));
socket.on("close", () => {
  retries += 1;
  wait(retries * 500).then(connect);
});`,
  `const start = performance.now();
const image = await load("cover.png");
const small = resize(image, { width: 320 });

await write("out/cover.png", small);
const spent = performance.now() - start;

report({ name: "resize", ms: spent });
report({ name: "bytes", size: small.length });`,
] as const;

export const LONG = Array.from({ length: 5 }, (_, i) => SNIPPETS[(i * 5) % SNIPPETS.length]).join("\n\n");

export const NAMES = ["sku", "total", "user", "count", "index", "value", "node", "path", "size", "label"];

export type Span = { start: number; end: number; text: string };
const spans = (doc: string, re: RegExp): Span[] =>
  [...doc.matchAll(re)].map((m) => ({ start: m.index, end: m.index + m[0].length, text: m[0] }));

/** Vim words: runs of keyword characters or runs of punctuation. */
export const words = (doc: string) => spans(doc, /\w+|[^\w\s]+/g);
export const bigWords = (doc: string) => spans(doc, /\S+/g);
export const names = (doc: string, min = 3) => spans(doc, /[A-Za-z]\w+/g).filter((w) => w.text.length >= min);
export const lines = (doc: string) => {
  let start = 0;
  return doc.split("\n").map((text, i) => {
    const line = { i, start, end: start + text.length, text, indent: text.length - text.trimStart().length };
    start += text.length + 1;
    return line;
  });
};
export const fullLines = (doc: string) => lines(doc).filter((l) => l.text.trim() !== "");
export const paragraphs = (doc: string) => spans(doc, /[^\n]+(?:\n[^\n]+)*/g);
export const cut = (doc: string, from: number, to: number, put = "") => doc.slice(0, from) + put + doc.slice(to);

/** Innermost single-line bracket pairs that hold something. */
export const pairs = (doc: string, open: string, close: string) => {
  const inner = `[^\\n\\${open}\\${close}]+`;
  return spans(doc, new RegExp(`\\${open}${inner}\\${close}`, "g")).filter((p) => p.text.slice(1, -1).trim() !== "");
};
export const quoted = (doc: string) => spans(doc, /"[^"\n]+"/g);

export const MARKED = "Delete the marked text";

/** A drill family over the shared snippets. */
export const on =
  (build: (rng: Rng, doc: string) => (Omit<Draft, "doc"> & { doc?: string }) | null): Family =>
  (rng) => {
    const doc = pick(rng, SNIPPETS);
    const draft = build(rng, doc);
    return draft && { doc, ...draft };
  };

export const swapName = (rng: Rng, old: string) =>
  pick(
    rng,
    NAMES.filter((n) => n !== old),
  );
