import { FILE_KEYS } from "../../data/file-keys.ts";
import { MARKED, chapter, help, int, names, on, pick } from "../kit.ts";
import type { Family } from "../types.ts";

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

export const tags: Family = (rng) => {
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

export const files = FILES.map(([prompt, keys]) =>
  on((rng, doc) => ({ prompt, cursor: pick(rng, names(doc)).start, keys })),
);

export const tagsAndFiles = chapter("Tags and files", [
  {
    id: "tags",
    title: "Tags",
    keys: "cit dat",
    source: help("motion"),
    intro:
      "HTML and JSX use tags, such as `<p>` and `</p>`. Vim has a text object for them. `it` is the text between the two tags, and `at` is the text and the tags.\n\nFor example, `cit` replaces the text between the tags, and `dat` deletes the tags too. The cursor can be anywhere between the tags.",
    table: [
      ["c i t", "replace the text between the tags"],
      ["d i t", "delete the text between the tags"],
      ["d a t", "delete the text and the tags"],
    ],
    families: [tags],
  },
  {
    id: "save-quit",
    title: "Save and quit",
    keys: ":w :q",
    source: help("editing"),
    intro:
      "To save or quit, type a command that starts with `:` and press `enter`. `:w` saves the file, `:q` quits, and `:wq` saves and then quits.\n\nIf you have changes that are not saved, `:q` shows an error and Vim stays open. To quit without saving, use `:q!`.",
    table: [
      [": w enter", "save the file"],
      [": q enter", "quit"],
      [": w q enter", "save the file, then quit"],
      [": q ! enter", "quit without saving"],
    ],
    families: files,
  },
]);
