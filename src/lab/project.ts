// The sample project in the recordings. It has something for every command: changes, errors, to-dos, uses in other files.
const cart = (o: { imports: string; body: string; checkout: string }) => `import { save } from "./api/orders";
import type { User } from "./api/users";
import { ${o.imports} } from "./tax";

// TODO: load the rate from the settings
const RATE = 0.2;

interface Priced { total(): number }

export class Cart implements Priced {
  items: { name: string; price: number }[] = [];

  total() {
    const sum = this.items.reduce((n, item) => n + item.price, 0);
    return ${o.body};
  }
}

// FIX: an empty cart should not get this far
export function checkout(cart: Cart, user: User) {
${o.checkout}
}
`;

const first: Record<string, string> = {
  "package.json": `{\n  "name": "shop",\n  "type": "module",\n  "scripts": { "test": "node --test" }\n}\n`,
  "tsconfig.json": `{\n  "compilerOptions": { "strict": true, "target": "es2022", "module": "esnext", "moduleResolution": "bundler", "jsx": "preserve", "skipLibCheck": true }\n}\n`,
  ".gitignore": "node_modules\n",
  ".env": "PORT=3000\n",
  "README.md": `# Shop

A small shop. The [cart](src/cart.ts) adds up the prices, and the [orders](src/api/orders.ts) keep what was **sold**.

Start it with \`npm start\` and open https://example.com/shop in a browser. The prices come from \`prices.json\`, which the *import* script writes every night.
`,
  "src/tax.ts": `export function tax(sum: number, rate: number) {\n  return sum * rate;\n}\n\n/** The tax alone, as some countries print it. */\nexport function vat(sum: number) {\n  return tax(sum, 0.25);\n}\n`,
  "src/main.ts": `import { Cart, checkout } from "./cart";\nimport { users } from "./api/users";\n\nconst cart = new Cart();\ncart.items.push({ name: "tea", price: 5 });\nconsole.log(cart.total(), checkout(cart, users[0]!));\n`,
  "src/cart.ts": cart({ imports: "tax", body: "sum", checkout: "  return save(user, cart.total());" }),
  "src/api/users.ts": `export type User = { id: number; name: string };\n\nexport const users: User[] = [\n  { id: 1, name: "Mia" },\n  { id: 2, name: "Leo" },\n];\n`,
  "src/api/orders.ts": `import type { User } from "./users";\n\n// NOTE: orders are kept in memory for now\nconst orders: { id: number; total: number }[] = [];\n\n/** Saves an order and returns it. */\nexport function save(user: User, total: number) {\n  const order = { id: user.id, total };\n  orders.push(order);\n  return order;\n}\n`,
  "src/views/cart-page.tsx": `import { Cart } from "../cart";\n\nexport const CartPage = (cart: Cart) => cart.total();\n`,
  "src/views/header.tsx": `export const Header = () => "Shop";\n`,
  "tests/cart.test.ts": `import { Cart } from "../src/cart";\n\nconst cart = new Cart();\ncart.items.push({ name: "tea", price: 5 });\nconsole.log(cart.total() === 6);\n`,
  "docs/prices.md": `# Prices\n\nEvery price is in euros.\n`,
};

/** Commits, oldest first, and then the changes nobody has committed yet. */
export const commits = [
  { by: "Mia", at: "2026-10-05T09:12:00Z", message: "Add the shop", files: first },
  {
    by: "Leo",
    at: "2026-11-02T14:40:00Z",
    message: "Add tax to the total",
    files: {
      "src/cart.ts": cart({
        imports: "tax",
        body: "sum + tax(sum, RATE)",
        checkout: "  return save(user, cart.total());",
      }),
    },
  },
  {
    by: "Mia",
    at: "2026-12-01T08:05:00Z",
    message: "Explain the prices",
    files: { "docs/prices.md": `# Prices\n\nEvery price is in euros, without tax.\n` },
  },
];
export const stash = { "src/views/header.tsx": `export const Header = () => "The shop";\n` };
export const ignored = { "node_modules/tea/index.js": "export {};\n" };
export const changes = {
  "src/cart.ts": cart({
    imports: "tax, vat",
    body: "sum + tax(sum, RATE)",
    checkout: "  const price = cart.total();\n  return save(user, prise);",
  }),
  "docs/prices.md": `# Prices\n\nEvery price is in euros, without tax. Tea is cheap.\n`,
  "src/api/client.ts": `export const url = "https://example.com/api";\n`,
};

type Item = { number: number; title: string; by: string; state: "OPEN" | "CLOSED"; day: string; label: string };
/** An issue or a pull request, as GitHub gives it. */
const github = ({ number, title, by, state, day, label }: Item) => ({
  id: `X${number}`,
  number,
  title,
  state,
  author: { login: by, name: by, is_bot: false },
  body: `${title}.`,
  url: `https://github.com/mia/shop/issues/${number}`,
  labels: [{ id: label, name: label, color: label === "bug" ? "d73a4a" : "a2eeef", description: "" }],
  reactionGroups: [],
  comments: [],
  reviews: [],
  statusCheckRollup: [],
  createdAt: `2026-12-${day}T09:00:00Z`,
  updatedAt: `2026-12-${day}T09:00:00Z`,
  closedAt: state === "OPEN" ? null : `2026-12-${day}T10:00:00Z`,
  mergedAt: null,
  stateReason: "",
});
const pull = {
  changedFiles: 2,
  mergeable: "MERGEABLE",
  mergeStateStatus: "CLEAN",
  isDraft: false,
  additions: 12,
  deletions: 3,
  baseRefName: "main",
  headRefName: "tax",
  headRefOid: "abc",
};
/** What the stand-in for GitHub's command line tool answers. */
export const answers = {
  issue: [
    github({
      number: 14,
      title: "An empty cart can be checked out",
      by: "leo",
      state: "OPEN",
      day: "18",
      label: "bug",
    }),
    github({ number: 12, title: "Show prices in dollars too", by: "mia", state: "OPEN", day: "15", label: "feature" }),
    github({ number: 9, title: "Total is wrong for free items", by: "ana", state: "CLOSED", day: "08", label: "bug" }),
  ],
  pr: [
    github({
      number: 15,
      title: "Load the tax rate from the settings",
      by: "mia",
      state: "OPEN",
      day: "19",
      label: "feature",
    }),
    github({ number: 13, title: "Stop empty carts at checkout", by: "leo", state: "OPEN", day: "17", label: "bug" }),
    github({ number: 10, title: "Add a cart page", by: "ana", state: "CLOSED", day: "09", label: "feature" }),
  ].map((made) => ({ ...made, ...pull })),
};

/** What `man -k .` answers. A Mac has no such list until someone builds it. */
export const manuals = [
  "cat(1) - print files",
  "git(1) - the stupid content tracker",
  "grep(1) - search for text",
  "ls(1) - list a folder",
  "man(1) - show a manual page",
  "sort(1) - sort lines",
  "tar(1) - pack files",
  "tmux(1) - terminal multiplexer",
];
/** Your settings, laid out as in LazyVim's starter. The settings for recording are in lua/config/lazy.lua. */
export const settings = {
  "init.lua": `-- bootstrap lazy.nvim, LazyVim and your plugins\nrequire("config.lazy")\n`,
  "lua/config/autocmds.lua": "-- Add any additional autocmds here\n",
  "lua/config/keymaps.lua": "-- Add any additional keymaps here\n",
  "lua/config/options.lua": "-- Add any additional options here\n",
  "lua/plugins/example.lua": `-- Add your own plugins here\nreturn {\n  { "ellisonleao/gruvbox.nvim" },\n}\n`,
};

/** What the made-up server in the tmux exercises printed. */
export const serverLog = `Shop is ready on http://localhost:3000

GET  /            200  12 ms
GET  /cart        200   8 ms
POST /cart/items  201  21 ms
GET  /cart        200   7 ms
POST /checkout    500  34 ms
  ReferenceError: prise is not defined
    at checkout (src/cart.ts:22:21)
`;
