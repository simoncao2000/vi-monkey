import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Window } from "happy-dom";

// Writes every page of the built site to a file of its own, with its text, so that search engines and link previews
// can read it without running the app. The app then draws the same page again over it.
const dist = process.argv[2] ?? "dist";
// shortcut: the site must be at the root of its domain, set Vite's `base` and use it in every link when it is not.
const site = process.env.SITE_URL && new URL(process.env.SITE_URL).origin;

const font = readdirSync(join(dist, "assets")).find((file) => file.startsWith("roboto-mono-latin-wght"));
const template = readFileSync(join(dist, "index.html"), "utf8");
const window = new Window({ url: site || "http://localhost" });
window.document.write(template);
for (const name of ["window", "document", "localStorage"] as const)
  Object.defineProperty(globalThis, name, { value: name === "window" ? window : window[name], configurable: true });
// These need the document from above.
const { el } = await import("../src/dom.ts");
const { lessonById } = await import("../src/lessons/index.ts");
const { pages, show } = await import("../src/pages.ts");

const COURSES = ["/", "/lazyvim/", "/tmux/"];
const NAMES: Record<string, string> = { "/": "Vim", "/lazyvim/": "LazyVim", "/tmux/": "tmux" };
/** Other ways people write the name in a search. */
const SPELLINGS = ["Vimonkey", "Vi Monkey", "VimMonkey", "Vim Monkey", "Vim-monkey"];
const address = (path: string) => `${site}${path}`;

/** What the page is, in the form Google reads: https://developers.google.com/search/docs/appearance/structured-data */
function facts(path: string) {
  const { title, description, section } = pages.get(path)!;
  const list = (items: object[]) => items.map((item, i) => ({ "@type": "ListItem", position: i + 1, ...item }));
  const course = {
    "@type": "Course",
    name: `Learn ${NAMES[path]}`,
    description,
    url: address(path),
    isAccessibleForFree: true,
    provider: { "@type": "Organization", name: "Vi-monkey", url: address("/") },
  };
  if (path === "/")
    return [
      { "@type": "WebSite", name: "Vi-monkey", alternateName: SPELLINGS, url: address("/") },
      { "@type": "ItemList", itemListElement: list(COURSES.map((p) => ({ url: address(p) }))) },
      course,
    ];
  if (COURSES.includes(path)) return [course];
  if (!NAMES[section]) return [];
  const name = lessonById.get(path.split("/")[2]!)?.title ?? title;
  return [
    {
      "@type": "BreadcrumbList",
      itemListElement: list([
        { name: NAMES[section], item: address(section) },
        { name, item: address(path) },
      ]),
    },
  ];
}

function write(file: string, path: string) {
  const controller = new AbortController();
  const { title, description, personal } = show(path, controller.signal);
  // Whether the chapters list is open depends on the window, so until the app runs the styles decide.
  document.querySelector(".with-chapters")?.classList.remove("closed");
  document.querySelector(".toggle")?.removeAttribute("aria-expanded");
  // Until the app runs, this button would do nothing.
  document.querySelector(".door")?.remove();
  const graph = site && !personal ? facts(path) : [];
  const head = [
    el("title", {}, document.title),
    el("meta", { name: "description", content: description }),
    // Otherwise the browser finds out about the font only after it has read the styles.
    el("link", { rel: "preload", as: "font", type: "font/woff2", crossorigin: true, href: `/assets/${font}` }),
    ...(personal
      ? [el("meta", { name: "robots", content: "noindex" })]
      : [
          el("meta", { property: "og:type", content: "website" }),
          el("meta", { property: "og:site_name", content: "Vi-monkey" }),
          el("meta", { property: "og:title", content: title }),
          el("meta", { property: "og:description", content: description }),
          el("meta", { name: "twitter:card", content: "summary_large_image" }),
        ]),
    // These must be full addresses.
    ...(site && !personal
      ? [
          el("link", { rel: "canonical", href: address(path) }),
          el("meta", { property: "og:url", content: address(path) }),
          el("meta", { property: "og:image", content: address("/share.png") }),
          el("meta", { property: "og:image:alt", content: "Vi-monkey: free Vim, LazyVim and tmux practice" }),
        ]
      : []),
    ...(graph.length > 0
      ? [
          el(
            "script",
            { type: "application/ld+json" },
            JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c"),
          ),
        ]
      : []),
  ]
    .map((node) => node.outerHTML)
    .join("\n    ");
  // Functions, because "$" in a plain replacement has a meaning, and "$" is a Vim key.
  const html = template
    .replace(/<title>.*<\/title>/, () => head)
    .replace(/<body>[^]*<\/body>/, () => document.body.outerHTML);
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), html);
  controller.abort();
}

for (const [path, page] of pages) {
  // An editor needs a real browser, and progress is not known yet. These get a heading and a line of text.
  if (page.personal || path === "/run/")
    page.show = (root) => root.append(el("h1", {}, page.title), el("p", {}, page.description));
  write(`${path}index.html`, path);
}
// Most hosts send this one, with the right status, for an address that does not exist.
write("404.html", "/404/");

// The big files of LazyVim wait until a page needs them.
const assets = readdirSync(join(dist, "assets")).filter((file) => !file.endsWith(".gzip"));
const saved = ["/logo.svg", "/tmux.conf", ...assets.map((file) => `/assets/${file}`)];
const version = createHash("sha256").update(template);
for (const file of saved) version.update(readFileSync(join(dist, file)));
const values = { CACHE: version.digest("hex").slice(0, 12), FILES: saved, SHELL: template };
writeFileSync(
  join(dist, "sw.js"),
  Object.entries(values)
    .map(([name, value]) => `const ${name} = ${JSON.stringify(value)};\n`)
    .join("") + readFileSync(new URL("sw.js", import.meta.url), "utf8"),
);

// Vite lists the licences of what the scripts import, but not of the fonts that only the styles name, nor of what the
// worker of the LazyVim lab imports.
const licences = join(dist, "licenses.txt");
const root = new URL("../", import.meta.url);
const textOf = (path: string) => readFileSync(new URL(path, root), "utf8");
const listedAlready = readFileSync(licences, "utf8");
const { dependencies } = JSON.parse(textOf("package.json")) as { dependencies: Record<string, string> };
for (const name of Object.keys(dependencies).filter((each) => !listedAlready.includes(`## ${each} `))) {
  const folder = `node_modules/${name}/`;
  const { license } = JSON.parse(textOf(`${folder}package.json`)) as { license: string };
  const files = readdirSync(new URL(folder, root)).filter((file) => file.startsWith("LICENSE"));
  const texts = files.map((file) => textOf(folder + file));
  appendFileSync(licences, `\n## ${name} (${license})\n\n${texts.join("\n")}`);
}
appendFileSync(
  licences,
  `\n## OpenDyslexic Mono (CC-BY-3.0, Bitstream-Vera)\n\n${textOf("src/styles/opendyslexic-mono.txt")}`,
);
appendFileSync(licences, textOf("src/lab/lazyvim/files/licenses.txt"));

const listed = [...pages].filter(([, p]) => !p.personal).map(([path]) => path);
writeFileSync(
  join(dist, "robots.txt"),
  `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${address("/sitemap.xml")}\n` : ""}`,
);
if (site)
  writeFileSync(
    join(dist, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map((p) => `  <url><loc>${address(p)}</loc></url>\n`).join("")}</urlset>\n`,
  );
else
  console.warn(
    "SITE_URL is not set, so there is no sitemap, no canonical address and no share image. Before publishing, build with SITE_URL=https://your-domain",
  );
console.log(`Wrote ${pages.size} pages.`);
await window.happyDOM.close();
