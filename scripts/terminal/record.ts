// Writes src/data/screens.json: real LazyVim and tmux screens, before each command in the drills and after each of its keys.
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
import { tokens } from "../../src/keys.ts";
import keymap from "../../src/data/lazyvim.json" with { type: "json" };
import { startsOf } from "../../src/vim/commands.ts";
import { keysOf, MENU, MENUS_FROM, panelOf, screenId, type Cursor, type Screens } from "../../src/terminal/screens.ts";
import { scenes } from "./scenes.ts";
import { cursorOf, paint, type Shot } from "./paint.ts";
import { openStage } from "./stage.ts";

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

/** What opens that menu here. The other windows take their text in Insert mode, and tmux has none. */
const menusOf = (id: string) => {
  const panel = panelOf(id);
  if (!MENUS_FROM[panel]) return [];
  return [...startsOf(Object.keys(panel === "tree" ? keymap.panels.tree : keymap.keys))];
};

type Session = Awaited<ReturnType<typeof stage.open>>;
/** Presses the start of a command, key by key, and waits for each menu it opens. Returns the screen after each key. */
async function open(session: Session, keys: string[], menus: boolean) {
  const shots: Shot[] = [];
  for (const key of keys) {
    await session.press(key);
    if (menus) await session.until(MENU, 5000, shots.at(-1));
    shots.push(await session.still(250, 3000));
  }
  return shots;
}

/** The screen before the command, and after each of its keys. */
async function record(id: string): Promise<Shot[]> {
  const session = await stage.open(id);
  try {
    const keys = tokens(keysOf(id));
    const before = await session.still(500);
    const between = await open(session, keys.slice(0, -1), menusOf(id).length > 0);
    await session.press(keys.at(-1)!);
    await session.still(200, 1000);
    return [before, ...between, await session.still()];
  } finally {
    await session.close();
  }
}

/** What each start of any command opens, on the screen where this command starts. The page adds these to other screens. */
async function recordMenus(id: string): Promise<Record<string, Shot>> {
  const session = await stage.open(id);
  try {
    const shots: Record<string, Shot> = {};
    for (const keys of menusOf(id)) {
      shots[keys] = (await open(session, tokens(keys), true)).at(-1)!;
      await session.press("<Esc>");
      await session.still(250, 3000);
    }
    return shots;
  } finally {
    await session.close();
  }
}

const failed: string[] = [];
/** Runs a job for each command, some at a time. */
async function each<T>(ids: string[], job: (id: string) => Promise<T>) {
  const results: Record<string, T> = {};
  const queue = [...ids];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let id = queue.shift(); id !== undefined; id = queue.shift())
        // A busy computer can make one recording late, so each gets a second try.
        for (const last of [false, true]) {
          try {
            results[id] = await job(id);
            break;
          } catch (error) {
            if (last) failed.push(`${job.name} "${id}": ${(error as Error).message.split("\n")[0]}`);
          }
        }
    }),
  );
  return results;
}

// ---- Sharing every style, row and screen

const file = "src/data/screens.json";
const out: Screens = { styles: [], rows: [], screens: [], starts: {}, after: {} };
const known = new Map<string, number>();
const share = <T>(list: T[], item: T, kind: string) => {
  const key = kind + JSON.stringify(item);
  if (!known.has(key)) known.set(key, list.push(item) - 1);
  return known.get(key)!;
};
const store = ({ rows, ...rest }: { rows: string[][]; cursor?: Cursor }) =>
  share(
    out.screens,
    {
      rows: rows.map((runs) =>
        share(
          out.rows,
          runs.map((part, i) => (i % 2 ? share(out.styles, part, "style") : part)),
          "row",
        ),
      ),
      ...rest,
    },
    "screen",
  );
const storeShot = (shot: Shot) => {
  const cursor = cursorOf(shot);
  return store({ rows: paint(shot.text), ...(cursor && { cursor }) });
};
/** Copies what was recorded before, for when only some keys are asked for or some fail. */
function keep(old: Screens) {
  const again = (n: number) => {
    const { rows, ...rest } = old.screens[n]!;
    return store({
      rows: rows.map((r) => old.rows[r]!.map((part, i) => (i % 2 ? old.styles[part as number]! : String(part)))),
      ...rest,
    });
  };
  for (const id of all) {
    const start = old.starts[id];
    if (id in out.starts || start === undefined) continue;
    const from = (out.starts[id] = again(start));
    for (const [keys, n] of Object.entries(old.after[start]!)) (out.after[from] ??= {})[keys] ??= again(n);
  }
}

const began = Date.now();
const stage = await openStage();
try {
  console.log(`Ready after ${Math.round((Date.now() - began) / 1000)}s`);
  const commands = await each(wanted, record);
  const menus = await each(
    Object.values(MENUS_FROM).filter((id) => wanted.includes(id)),
    recordMenus,
  );
  for (const [id, [before, ...rest]] of Object.entries(commands)) {
    const start = (out.starts[id] = storeShot(before!));
    const after = (out.after[start] ??= {});
    const keys = tokens(keysOf(id));
    rest.forEach((shot, i) => (after[keys.slice(0, i + 1).join("")] = storeShot(shot)));
  }
  for (const [id, shots] of Object.entries(menus))
    for (const [keys, shot] of Object.entries(shots)) out.after[out.starts[id]!]![keys] = storeShot(shot);
  if (failed.length) {
    console.error(`Could not record\n${failed.join("\n")}`);
    process.exitCode = 1;
  }
  if ((only.length || failed.length) && existsSync(file)) keep(JSON.parse(readFileSync(file, "utf8")) as Screens);

  const json = JSON.stringify(out);
  for (const secret of [userInfo().username, homedir(), hostname().split(".")[0]!])
    if (json.includes(secret)) throw new Error(`A recording shows "${secret}"`);
  writeFileSync(file, `${json}\n`);
  // The page's own font has no icons or box lines, so the characters of this one that the screens use come along.
  const special = [...new Set(out.rows.flat().join(""))].filter((c) => c > "~").join("");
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
    `Recorded ${Object.keys(commands).length} commands in ${Math.round((Date.now() - began) / 1000)}s: ${out.screens.length} screens, ${out.rows.length} rows, ${Math.round(json.length / 1024)} KB`,
  );
  const same = Object.keys(commands).filter((id) => out.starts[id] === out.after[out.starts[id]!]![keysOf(id)]);
  if (same.length) console.log(`Nothing changed on screen: ${same.map((id) => `"${id}"`).join(" ")}`);
} finally {
  await stage.close();
}
