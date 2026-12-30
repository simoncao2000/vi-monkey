// Reads the colours of popular Neovim themes out of the themes themselves, into src/data/themes.json.
// `pnpm make:themes` downloads them first. A folder of earlier downloads can be given instead.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { COLOURS, type Theme } from "../../src/themes.ts";
import { readTheme } from "./read-theme.ts";
import { SOURCES } from "./sources.ts";

const here = process.argv[2] ?? mkdtempSync(join(tmpdir(), "vm-themes-"));
const work = mkdtempSync(join(tmpdir(), "vm-themes-run-"));
const folderOf = (repo: string) => join(here, repo.replace("/", "__"));
const run = promisify(execFile);

try {
  mkdirSync(here, { recursive: true });
  await Promise.all(
    SOURCES.filter(({ repo }) => repo !== "neovim/neovim" && !existsSync(folderOf(repo))).map(({ repo }) =>
      run("git", ["clone", "--quiet", "--depth", "1", `https://github.com/${repo}`, folderOf(repo)]),
    ),
  );
  const styles = readFileSync("src/styles/base.css", "utf8");
  const own: Theme = {
    name: "vi-monkey",
    light: false,
    colours: COLOURS.map((colour) => styles.match(new RegExp(`--${colour}: (#[0-9a-f]{6});`))![1]!),
  };
  const queue = SOURCES.flatMap((source) => source.variants.map((variant) => ({ source, variant })));
  const themes: Theme[] = Array(queue.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < queue.length) {
        const at = next++;
        const { source, variant } = queue[at]!;
        themes[at] = await readTheme(source, variant, folderOf(source.repo), work).catch((error: Error) => {
          throw new Error(`${variant[0]}: ${error.message.slice(-600)}`);
        });
      }
    }),
  );
  writeFileSync(
    "src/data/themes.json",
    `${JSON.stringify([own, ...themes], null, 1)
      .replace(/\n {3,}/g, " ")
      .replace(/\n {2}\]/g, " ]")}\n`,
  );
  console.log(`Wrote ${themes.length + 1} themes.`);
} finally {
  rmSync(work, { recursive: true, force: true });
  if (!process.argv[2]) rmSync(here, { recursive: true, force: true });
}
