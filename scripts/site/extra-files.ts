// The files beside the pages: the service worker, the licences, and what search engines ask for.
import { createHash } from "node:crypto";
import { appendFileSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { address, dist, site, template } from "./built-site.ts";

/** Tells the service worker which files to save. The big files of LazyVim wait until a page needs them. */
export function writeServiceWorker() {
  const assets = readdirSync(join(dist, "assets")).filter((file) => !file.endsWith(".gzip"));
  const saved = ["/logo.svg", "/tmux.conf", ...assets.map((file) => `/assets/${file}`)];
  const version = createHash("sha256").update(template);
  for (const file of saved) version.update(readFileSync(join(dist, file)));
  const values = { CACHE: version.digest("hex").slice(0, 12), FILES: saved, SHELL: template };
  writeFileSync(
    join(dist, "sw.js"),
    Object.entries(values)
      .map(([name, value]) => `const ${name} = ${JSON.stringify(value)};\n`)
      .join("") + readFileSync(new URL("service-worker.js", import.meta.url), "utf8"),
  );
}

/**
 * Vite lists the licences of what the scripts import, but not of the fonts that only the styles name, nor of what the
 * worker of the LazyVim lab imports.
 */
export function addLicences() {
  const licences = join(dist, "licenses.txt");
  const root = new URL("../../", import.meta.url);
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
}

/** Writes robots.txt, and a sitemap with these pages. */
export function writeForSearch(listed: string[]) {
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
}
