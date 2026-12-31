import "@fontsource-variable/roboto-mono";
import "./styles/index.css";
import { followPointer } from "./logo.ts";
import { pages, show } from "./pages.ts";
import { startThemes } from "./settings.ts";

let page = new AbortController();

function open() {
  // Links saved before each page had its own address, such as /#/lesson/words.
  if (location.hash.startsWith("#/"))
    history.replaceState(
      null,
      "",
      location.hash
        .slice(1)
        .replace(/^\/keys$/, "/lazyvim-keys")
        .replace(/\/*$/, "/"),
    );
  page.abort();
  page = new AbortController();
  window.scrollTo(0, 0);
  show(location.pathname, page.signal);
}

document.querySelector(".skip")!.addEventListener("click", (e) => {
  e.preventDefault();
  document.querySelector<HTMLElement>("#main")!.focus();
});
// Safari does not focus a clicked button, and then the next key would go to the exercises. The button's own click comes
// after this one, so it can still move the focus on.
document.addEventListener(
  "click",
  (e) => (e.target as Element).closest("button")?.focus({ preventScroll: true }),
  true,
);
document.addEventListener("click", (e) => {
  const link = (e.target as Element).closest("a");
  // Everything but a plain click on one of our own pages is for the browser.
  if (
    !link ||
    e.defaultPrevented ||
    e.button ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey ||
    link.origin !== location.origin ||
    !pages.has(link.pathname)
  )
    return;
  e.preventDefault();
  // The open page's own link shows it again, so a lesson's row leads out of its exercises.
  if (link.pathname !== location.pathname) history.pushState(null, "", link.pathname);
  open();
});
addEventListener("popstate", open);
startThemes();
followPointer();
open();
// Keeps the site for when there is no network, and lets the browser install it. Only a build has this file.
if (import.meta.env.PROD) addEventListener("load", () => void navigator.serviceWorker?.register("/sw.js"));
