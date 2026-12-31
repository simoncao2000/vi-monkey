// Writes every page of the built site to a file of its own, with its text, so that search engines and link previews
// can read it without running the app. The app then draws the same page again over it.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { closeBrowser } from "./fake-browser.ts";
import { el } from "../../src/dom.ts";
import { pages, show } from "../../src/pages.ts";
import { dist, template } from "./built-site.ts";
import { addLicences, writeForSearch, writeServiceWorker } from "./extra-files.ts";
import { headOf } from "./page-head.ts";

function write(file: string, path: string) {
  const controller = new AbortController();
  const page = show(path, controller.signal);
  // Whether the chapters list is open depends on the window, so until the app runs the styles decide.
  document.querySelector(".with-chapters")?.classList.remove("closed");
  document.querySelector(".toggle")?.removeAttribute("aria-expanded");
  // Until the app runs, this button would do nothing.
  document.querySelector(".door")?.remove();
  const head = headOf(path, page).map((node) => node.outerHTML);
  // Functions, because "$" in a plain replacement has a meaning, and "$" is a Vim key.
  const html = template
    .replace(/<title>.*<\/title>/, () => head.join("\n    "))
    .replace(/<body>[^]*<\/body>/, () => document.body.outerHTML);
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), html);
  controller.abort();
}

for (const [path, page] of pages) {
  // An editor needs a real browser, and progress is not known yet. These get a heading and a line of text.
  if (page.personal || path === "/run/")
    page.show = (root) => root.replaceChildren(el("h1", {}, page.title), el("p", {}, page.description));
  write(`${path}index.html`, path);
}
// Most hosts send this one, with the right status, for an address that does not exist.
write("404.html", "/404/");

writeServiceWorker();
addLicences();
writeForSearch([...pages].filter(([, page]) => !page.personal).map(([path]) => path));
console.log(`Wrote ${pages.size} pages.`);
await closeBrowser();
