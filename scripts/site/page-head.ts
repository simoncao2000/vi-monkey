// What the head of a page says to search engines and link previews.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { el } from "../../src/dom.ts";
import { lessonById } from "../../src/lessons/index.ts";
import { pages, type Page } from "../../src/pages.ts";
import { address, dist, site } from "./built-site.ts";

const font = readdirSync(join(dist, "assets")).find((file) => file.startsWith("roboto-mono-latin-wght"));
const COURSES = ["/", "/lazyvim/", "/tmux/"];
const NAMES: Record<string, string> = { "/": "Vim", "/lazyvim/": "LazyVim", "/tmux/": "tmux" };
/** Other ways people write the name in a search. */
const SPELLINGS = ["Vimonkey", "Vi Monkey", "VimMonkey", "Vim Monkey", "Vim-monkey"];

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

const factsScript = (path: string) => {
  const graph = facts(path);
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c");
  return graph.length > 0 ? [el("script", { type: "application/ld+json" }, json)] : [];
};

/** For pages that a search may find. */
const forEveryone = (path: string, { title, description }: Page) => [
  el("meta", { property: "og:type", content: "website" }),
  el("meta", { property: "og:site_name", content: "Vi-monkey" }),
  el("meta", { property: "og:title", content: title }),
  el("meta", { property: "og:description", content: description }),
  el("meta", { name: "twitter:card", content: "summary_large_image" }),
  // These must be full addresses.
  ...(site
    ? [
        el("link", { rel: "canonical", href: address(path) }),
        el("meta", { property: "og:url", content: address(path) }),
        el("meta", { property: "og:image", content: address("/share.png") }),
        el("meta", { property: "og:image:alt", content: "Vi-monkey: free Vim, LazyVim and tmux practice" }),
        ...factsScript(path),
      ]
    : []),
];

/** Everything in the head that differs from page to page. */
export const headOf = (path: string, page: Page) => [
  el("title", {}, document.title),
  el("meta", { name: "description", content: page.description }),
  // Otherwise the browser finds out about the font only after it has read the styles.
  el("link", { rel: "preload", as: "font", type: "font/woff2", crossorigin: true, href: `/assets/${font}` }),
  ...(page.personal ? [el("meta", { name: "robots", content: "noindex" })] : forEveryone(path, page)),
];
