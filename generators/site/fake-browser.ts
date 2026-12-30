// A page to draw on without a browser. Import this before anything from src/ that draws.
import { Window } from "happy-dom";
import { site, template } from "./built-site.ts";

const window = new Window({ url: site || "http://localhost" });
window.document.write(template);
for (const name of ["window", "document", "localStorage"] as const)
  Object.defineProperty(globalThis, name, { value: name === "window" ? window : window[name], configurable: true });

export const closeBrowser = () => window.happyDOM.close();
