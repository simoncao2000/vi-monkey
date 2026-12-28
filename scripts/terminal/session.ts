// One running LazyVim or tmux, in a folder of its own.
import { execFile, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { tokens } from "../../src/keys.ts";
import { COLUMNS, ROWS } from "../../src/terminal/screens.ts";
import { fenced } from "./fence.ts";
import type { Shot } from "./paint.ts";

const run = promisify(execFile);
const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));

export type Session = Awaited<ReturnType<typeof start>>;

const NAMES: Record<string, string> = {
  "<Esc>": "Escape",
  "<CR>": "Enter",
  "<BS>": "BSpace",
  "<Tab>": "Tab",
  " ": "Space",
  "<ArrowUp>": "Up",
  "<ArrowDown>": "Down",
  "<ArrowLeft>": "Left",
  "<ArrowRight>": "Right",
};
const quote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`;
const keyCommand = (token: string) => {
  const name = NAMES[token] ?? (/^<[CA]-.>$/.test(token) ? token.slice(1, -1).replace("A-", "M-") : undefined);
  return name
    ? `send-keys ${quote(name)}`
    : token.length > 1 && token.startsWith("<")
      ? null
      : `send-keys -l ${quote(token)}`;
};

/** Ends every program that runs from this folder, before the folder goes. */
const stop = (folder: string) => {
  // The tmux of a drill runs on its own, so it has to be told.
  for (const name of existsSync(folder) ? readdirSync(folder).filter((n) => n.startsWith("tmux-")) : [])
    spawnSync("tmux", ["-S", join(folder, name, "default"), "kill-server"], { stdio: "ignore" });
  // Neovim is not asked. If its folder goes while it quits, it shows an error and waits for a key forever.
  spawnSync("pkill", ["-9", "-f", `${folder}/`], { stdio: "ignore" });
};
export const remove = (root: string) => {
  for (const name of existsSync(root) ? readdirSync(root) : []) stop(join(root, name));
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
};

/** Starts LazyVim or tmux. tmux's control mode takes commands on its input, and says when the screen changes. */
export async function start(root: string, name: string, env: Record<string, string>, program: "nvim" | "tmux") {
  const base = join(root, "base");
  const here = join(root, name);
  // The plugins are only read, so all sessions share them.
  for (const part of ["data/nvim", "tmp"]) mkdirSync(join(here, part), { recursive: true });
  if (program === "nvim")
    for (const shared of ["lazy", "site", "mason"])
      symlinkSync(join(base, "data/nvim", shared), join(here, "data/nvim", shared));
  await Promise.all(["home", "config", "bin"].map((part) => run("cp", ["-Rc", join(base, part), join(here, part)])));

  const [command, ...args] = fenced(here, [
    "tmux",
    "-S",
    join(here, "tmux"),
    "-f",
    join(base, "tmux.conf"),
    "-C",
    "new-session",
    "-x",
    String(COLUMNS),
    "-y",
    String(ROWS),
    ...Object.entries(env).flatMap(([k, v]) => ["-e", `${k}=${v}`]),
    join(here, "bin/start"),
    here,
    program,
  ]);
  // Your own variables may hold tokens, so they stay out.
  const client = spawn(command!, args, {
    env: { PATH: process.env.PATH, LANG: "en_US.UTF-8", TMPDIR: join(here, "tmp") },
    stdio: ["pipe", "pipe", "ignore"],
  });
  let onOutput = () => {};
  let ended = false;
  // Answers come in the order of the commands. The first one belongs to new-session itself.
  const waiting: ((lines: string[]) => void)[] = [() => {}];
  let block: { end: RegExp; lines: string[] } | null = null;
  createInterface({ input: client.stdout }).on("line", (line) => {
    if (block?.end.test(line)) {
      waiting.shift()!(block.lines);
      block = null;
    } else if (block) block.lines.push(line);
    else if (line.startsWith("%begin ")) block = { end: new RegExp(`^%(end|error) ${line.slice(7)}$`), lines: [] };
    else if (line.startsWith("%output ")) onOutput();
  });
  const over = () => {
    ended = true;
    for (const answer of waiting.splice(0)) answer([]);
    onOutput();
  };
  client.on("error", over).on("close", over);
  client.stdin.on("error", () => {});
  const ask = (line: string) =>
    new Promise<string[]>((answer) => {
      if (ended) return answer([]);
      waiting.push(answer);
      client.stdin.write(`${line}\n`);
    });

  // Without its client the session ends, so nothing keeps running after this process.
  void ask("set destroy-unattached on");
  void ask(`refresh-client -C ${COLUMNS}x${ROWS}`);

  const key = async (token: string) => {
    const send = keyCommand(token);
    if (send) await ask(send);
  };
  const press = (keys: string) => Promise.all(tokens(keys).map(key));
  const look = async (): Promise<Shot> => {
    const [text, cursor] = await Promise.all([
      ask("capture-pane -p -e -N"),
      ask('display-message -p "#{cursor_x} #{cursor_y} #{cursor_flag} #{cursor_shape}"'),
    ]);
    // Links are written as codes around the text. Only the text is wanted.
    return { text: text.join("\n").replace(/\x1b\]8;[^\x1b]*\x1b\\/g, ""), cursor: cursor.join("") };
  };
  /** Waits until nothing has moved for a while. Some windows load in steps. */
  const still = async (quiet = 700, most = 9000) => {
    let shot = await look();
    const began = Date.now();
    for (let since = began; Date.now() - since < quiet && Date.now() - began < most && !ended;) {
      await nap(40);
      const now = await look();
      if (now.text !== shot.text || now.cursor !== shot.cursor) since = Date.now();
      shot = now;
    }
    return shot;
  };
  const until = async (text: string, most: number) => {
    for (const began = Date.now(); Date.now() - began < most && !ended; await nap(40))
      if ((await look()).text.replace(/\x1b\[[\d;:]*m/g, "").includes(text)) return;
    throw new Error(`"${text}" did not show up`);
  };
  return {
    key,
    press,
    look,
    still,
    until,
    ended: () => ended,
    /** Calls back when the screen may have changed, or the program has quit. */
    watch: (callback: () => void) => (onOutput = callback),
    async close() {
      onOutput = () => {};
      client.stdin.end();
      if (!ended) await new Promise((done) => client.on("close", done));
      stop(here);
      rmSync(here, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
