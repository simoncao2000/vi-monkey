// The site that Vite has built, and the address it will have.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const dist = process.argv[2] ?? "dist";
// shortcut: the site must be at the root of its domain, set Vite's `base` and use it in every link when it is not.
export const site = process.env.SITE_URL && new URL(process.env.SITE_URL).origin;
export const address = (path: string) => `${site}${path}`;
export const template = readFileSync(join(dist, "index.html"), "utf8");
