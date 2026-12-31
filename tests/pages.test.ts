import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { afterAll, beforeAll, expect, test } from "vitest";
import { lessons } from "../src/lessons/index.ts";

const dist = mkdtempSync(join(tmpdir(), "vimonkey-site-"));
const read = (file: string) => readFileSync(join(dist, file), "utf8");
const listed = () => [...read("sitemap.xml").matchAll(/<loc>https:\/\/example\.com(.*?)<\/loc>/g)].map((m) => m[1]!);
const one = (html: string, re: RegExp) => {
  const all = [...html.matchAll(re)];
  expect(all.length, String(re)).toBe(1);
  return all[0]![1]!;
};

beforeAll(() => {
  execFileSync("node", ["node_modules/vite/bin/vite.js", "build", "--outDir", dist, "--logLevel", "error"], {
    // Vitest sets this to "test", and the build would then leave out what is only for the real site.
    env: { ...process.env, NODE_ENV: "production" },
  });
  execFileSync("node", ["generators/site/build-pages.ts", dist], {
    env: { ...process.env, SITE_URL: "https://example.com/" },
  });
}, 60_000);
afterAll(() => rmSync(dist, { recursive: true }));

test("the sitemap lists every lesson and leaves out the reader's own pages", () => {
  expect(listed()).toEqual(
    expect.arrayContaining(["/", "/lazyvim/", "/tmux/", "/vim-keys/", ...lessons.map((l) => `/lesson/${l.id}/`)]),
  );
  expect(listed().filter((path) => /review\/$|stats/.test(path) && !path.startsWith("/lesson/"))).toEqual([]);
  expect(listed().filter((path) => path.startsWith("/exam/"))).toEqual([]);
  expect(read("robots.txt")).toContain("Sitemap: https://example.com/sitemap.xml");
  for (const file of ["exam/vim-first-steps/index.html", "review/index.html", "stats/index.html", "404.html"])
    expect(read(file)).toContain('name="robots" content="noindex"');
});

test("every listed page has its own title, description, heading, address and text", () => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of listed()) {
    const html = read(`${path}index.html`);
    const title = one(html, /<title>(.*?)<\/title>/g);
    titles.add(title);
    expect(title, path).toMatch(/^.{5,60}$/);
    expect(title, path).not.toContain("undefined");
    const description = one(html, /<meta name="description" content="(.*?)">/g);
    descriptions.add(description);
    expect(description.length, path).toBeGreaterThan(50);
    // Search results cut off what is longer.
    expect(description.replaceAll("&quot;", '"').length, path).toBeLessThanOrEqual(160);
    expect(one(html, /<link rel="canonical" href="https:\/\/example\.com(.*?)">/g)).toBe(path);
    one(html, /<h1[^>]*>(.*?)<\/h1>/g);
    expect(html).not.toContain("noindex");
    JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? "{}");
    for (const [, link] of html.matchAll(/<(?:a|link) [^>]*href="(\/[^"]*)"/g))
      expect(
        existsSync(join(dist, link!.endsWith("/") ? `${link}index.html` : link!)),
        `${path} links to ${link}`,
      ).toBe(true);
  }
  expect(titles.size).toBe(listed().length);
  expect(descriptions.size).toBe(listed().length);
});

test("the homepage exposes the branded title, alternate names, and contextual links", () => {
  const html = read("index.html");
  expect(one(html, /<title>(.*?)<\/title>/g)).toBe("Learn Vim online for free | Vi-monkey");
  const graph = (
    JSON.parse(one(html, /<script type="application\/ld\+json">(.*?)<\/script>/g)) as {
      "@graph": { "@type": string; alternateName?: string[] }[];
    }
  )["@graph"];
  const website = graph.find((node) => node["@type"] === "WebSite");
  expect(website?.alternateName).toEqual(expect.arrayContaining(["Vim Monkey", "Vi Monkey"]));
  const article = one(html, /<article class="intro">([\s\S]*?)<\/article>/g);
  expect(article).toContain('href="/lesson/change-words/"');
  expect(article).toContain('href="/vim-keys/"');
});

test("a lesson's file holds its text and links to the others", () => {
  const html = read("lesson/line-ends/index.html");
  const lesson = lessons.find((l) => l.id === "line-ends")!;
  for (const [, meaning] of lesson.table) expect(html).toContain(meaning);
  expect(html).toContain('href="/lesson/words/"');
});

test("the site can be installed, and works without a network after one visit", async () => {
  const manifest = JSON.parse(read("manifest.webmanifest")) as { icons: { src: string }[] };
  for (const { src } of manifest.icons) expect(existsSync(join(dist, src)), src).toBe(true);

  const server = await preview({
    build: { outDir: dist },
    preview: { port: 5327, strictPort: true },
    logLevel: "error",
  });
  // Chrome does not install a site from a private window, which is what a plain `newPage` opens.
  const browser = await chromium.launchPersistentContext(join(dist, ".profile"), {
    channel: "chrome",
    baseURL: "http://localhost:5327",
  });
  browser.setDefaultTimeout(5000);
  try {
    const page = browser.pages()[0]!;
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    const session = await browser.newCDPSession(page);
    expect((await session.send("Page.getInstallabilityErrors")).installabilityErrors).toEqual([]);

    await server.close();
    // A page that was not opened before.
    await page.goto("/lesson/lazyvim-files/");
    expect(await page.locator("h1").textContent()).toBe("Open files");
    await page.locator(".door").click();
    expect(await page.locator(".status").textContent()).toContain("1/4");
    await page.goto("/nope/");
    expect(await page.locator("h1").textContent()).toBe("There is no page here");
  } finally {
    await browser.close();
  }
}, 30_000);
