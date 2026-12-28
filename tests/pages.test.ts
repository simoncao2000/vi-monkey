import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
  execFileSync("node", ["node_modules/vite/bin/vite.js", "build", "--outDir", dist, "--logLevel", "error"]);
  execFileSync("node", ["scripts/pages.ts", dist], { env: { ...process.env, SITE_URL: "https://example.com/" } });
}, 60_000);
afterAll(() => rmSync(dist, { recursive: true }));

test("the sitemap lists every lesson and leaves out the reader's own pages", () => {
  expect(listed()).toEqual(
    expect.arrayContaining(["/", "/lazyvim/", "/tmux/", "/vim-keys/", ...lessons.map((l) => `/lesson/${l.id}/`)]),
  );
  expect(listed().filter((path) => /review\/$|stats/.test(path) && !path.startsWith("/lesson/"))).toEqual([]);
  expect(read("robots.txt")).toContain("Sitemap: https://example.com/sitemap.xml");
  for (const file of ["review/index.html", "stats/index.html", "404.html"])
    expect(read(file)).toContain('name="robots" content="noindex"');
});

test("every listed page has its own title, description, heading, address and text", () => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of listed()) {
    const html = read(`${path}index.html`);
    titles.add(one(html, /<title>(.*?)<\/title>/g));
    const description = one(html, /<meta name="description" content="(.*?)">/g);
    descriptions.add(description);
    expect(description.length, path).toBeGreaterThan(50);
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

test("a lesson's file holds its text and links to the others", () => {
  const html = read("lesson/line-ends/index.html");
  const lesson = lessons.find((l) => l.id === "line-ends")!;
  for (const [, meaning] of lesson.table) expect(html).toContain(meaning);
  expect(html).toContain('href="/lesson/words/"');
});
