/** The code in the exercises. */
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
