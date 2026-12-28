// Writes src/data/screens.json: real LazyVim screens, before and after each command in the drills.
// Each command gets a new LazyVim in its own copy of a sample project, inside tmux. Your own setup is only read.
// It also makes src/terminal/icons.woff2, the characters in those screens that the page's font lacks.
// Run it with keys to record only those again: node scripts/terminal/record.ts " e" "tree a"
import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, hostname, userInfo } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { lessonById } from "../../src/lessons/index.ts";
import type { Drill } from "../../src/lessons/types.ts";
import { screenId, type Screens } from "../../src/terminal/screens.ts";
import { keysOf, scenes } from "./scenes.ts";
import { cursorOf, paint, type Shot } from "./paint.ts";
import { openStage } from "./stage.ts";
import { pluginText } from "./workspace.ts";

const run = promisify(execFile);
const ICON_FONT = join(homedir(), "Library/Fonts/FiraCodeNerdFontMono-Regular.ttf");
const AT_ONCE = 6;

// ---- What to record

const drills = JSON.parse(readFileSync("src/data/drills.json", "utf8")) as Drill[];
const all = [
  ...new Set(
    drills.flatMap((d) => {
      const { panel, course } = lessonById.get(d.lessonId)!;
      return course && d.goal.kind === "command" ? [screenId(panel, d.keys)] : [];
    }),
  ),
];
const only = process.argv.slice(2);
const unknown = [...only, ...Object.keys(scenes)].filter(
  (id) => !all.includes(id) && !["tree", "picker", "menu", "tmux", "copy"].includes(id),
);
if (unknown.length) throw new Error(`No drill uses ${unknown.map((id) => `"${id}"`).join(", ")}`);
const wanted = only.length ? only : all;

async function record(id: string): Promise<[Shot, Shot]> {
  const session = await stage.open(id);
  try {
    const before = await session.still(500);
    await session.press(keysOf(id));
    await session.still(200, 1000);
    return [before, await session.still()];
  } finally {
    await session.close();
  }
}

// ---- Sharing every style, row and screen

const file = "src/data/screens.json";
const out: Screens = { styles: [], rows: [], screens: [], keys: {} };
const known = new Map<string, number>();
const share = <T>(list: T[], item: T, kind: string) => {
  const key = kind + JSON.stringify(item);
  if (!known.has(key)) known.set(key, list.push(item) - 1);
  return known.get(key)!;
};
const store = (shot: Shot) => {
  const rows = paint(shot.text).map((runs) =>
    share(
      out.rows,
      runs.map((part, i) => (i % 2 ? share(out.styles, part, "style") : part)),
      "row",
    ),
  );
  const cursor = cursorOf(shot);
  return share(out.screens, { rows, ...(cursor && { cursor }) }, "screen");
};

const began = Date.now();
const stage = await openStage();
try {
  console.log(`Ready after ${Math.round((Date.now() - began) / 1000)}s`);
  const shots: Record<string, [Shot, Shot]> = {};
  const failed: string[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next < wanted.length) {
        const id = wanted[next++]!;
        // A busy computer can make one recording late, so each gets a second try.
        for (const last of [false, true]) {
          try {
            shots[id] = await record(id);
            break;
          } catch (error) {
            if (last) failed.push(`"${id}": ${(error as Error).message.split("\n")[0]}`);
          }
        }
      }
    }),
  );
  // Keep what was recorded before when only some keys are asked for, or when some fail.
  const old =
    (only.length || failed.length) && existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as Screens)
      : undefined;
  const keep = (n: number) => {
    const { rows, ...rest } = old!.screens[n]!;
    return share(
      out.screens,
      {
        rows: rows.map((r) =>
          share(
            out.rows,
            old!.rows[r]!.map((part, i) => (i % 2 ? share(out.styles, old!.styles[part as number]!, "style") : part)),
            "row",
          ),
        ),
        ...rest,
      },
      "screen",
    );
  };
  for (const id of all) {
    const kept = old?.keys[id];
    if (shots[id]) out.keys[id] = [store(shots[id][0]), store(shots[id][1])];
    else if (kept) out.keys[id] = [keep(kept[0]), keep(kept[1])];
  }
  const json = JSON.stringify(out);
  for (const secret of [userInfo().username, homedir(), hostname().split(".")[0]!])
    if (json.includes(secret)) throw new Error(`A recording shows "${secret}"`);
  writeFileSync(file, `${json}\n`);
  // The page's own font has no icons or box lines, so some characters of this one come along. Live LazyVim can show more
  // than the recordings, so take every character its plugins mention.
  const special = [...new Set(out.rows.flat().join("") + pluginText())].filter((c) => c > "~").join("");
  await run("uvx", [
    "--from",
    "fonttools[woff]",
    "pyftsubset",
    ICON_FONT,
    `--text=${special}`,
    "--flavor=woff2",
    "--layout-features=",
    "--name-IDs=*",
    "--output-file=src/terminal/icons.woff2",
  ]);
  console.log(
    `Recorded ${Object.keys(shots).length} commands in ${Math.round((Date.now() - began) / 1000)}s: ${out.screens.length} screens, ${out.rows.length} rows, ${Math.round(json.length / 1024)} KB`,
  );
  const same = Object.keys(shots).filter((id) => out.keys[id]![0] === out.keys[id]![1]);
  if (same.length) console.log(`Nothing changed on screen: ${same.map((id) => `"${id}"`).join(" ")}`);
  if (failed.length) {
    console.error(`Could not record\n${failed.join("\n")}`);
    process.exitCode = 1;
  }
} finally {
  await stage.close();
}
