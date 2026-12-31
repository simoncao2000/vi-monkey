// One running LazyVim or tmux, in a folder of its own.
import { execFile, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { tokens } from "../../src/keys.ts";
import { COLUMNS, ROWS } from "../../src/terminal/screens.ts";
import { fenced } from "./fence.ts";
import type { Shot } from "./paint.ts";
import { createControl, keyCommand } from "./tmux-control.ts";

const run = promisify(execFile);
const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));

export type Session = Awaited<ReturnType<typeof start>>;

/** Ends every program that runs from this folder, before the folder goes. */
const stop = (folder: string) => {
  // The tmux of an exercise runs on its own, so it has to be told.
  for (const name of existsSync(folder) ? readdirSync(folder).filter((n) => n.startsWith("tmux-")) : [])
    spawnSync("tmux", ["-S", join(folder, name, "default"), "kill-server"], { stdio: "ignore" });
  // Neovim is not asked. If its folder goes while it quits, it shows an error and waits for a key forever.
  spawnSync("pkill", ["-9", "-f", `${folder}/`], { stdio: "ignore" });
};
export const remove = (root: string) => {
  for (const name of existsSync(root) ? readdirSync(root) : []) stop(join(root, name));
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
};

/** The folder of one session, copied from the one that all of them start from. */
async function copyBase(base: string, here: string, program: "nvim" | "tmux") {
  for (const part of ["data/nvim", "tmp"]) mkdirSync(join(here, part), { recursive: true });
  // The plugins are only read, so all sessions share them.
  if (program === "nvim")
    for (const shared of ["lazy", "site", "mason"])
      symlinkSync(join(base, "data/nvim", shared), join(here, "data/nvim", shared));
  await Promise.all(["home", "config", "bin"].map((part) => run("cp", ["-Rc", join(base, part), join(here, part)])));
}

/** Starts tmux in its control mode, with the program inside. */
function launch(base: string, here: string, env: Record<string, string>, program: "nvim" | "tmux") {
  const variables = Object.entries(env).flatMap(([name, value]) => ["-e", `${name}=${value}`]);
  const tmux = ["tmux", "-S", join(here, "tmux"), "-f", join(base, "tmux.conf"), "-C"];
  const session = ["new-session", "-x", String(COLUMNS), "-y", String(ROWS), ...variables];
  const [command, ...args] = fenced(here, [...tmux, ...session, join(here, "bin/start"), here, program]);
  return spawn(command!, args, {
    // Your own variables may hold tokens, so they stay out.
    env: { PATH: process.env.PATH, LANG: "en_US.UTF-8", TMPDIR: join(here, "tmp") },
    stdio: ["pipe", "pipe", "ignore"],
  });
}

/** Starts LazyVim or tmux. */
export async function start(root: string, name: string, env: Record<string, string>, program: "nvim" | "tmux") {
  const base = join(root, "base");
  const here = join(root, name);
  await copyBase(base, here, program);
  const { ask, hasEnded, end } = createControl(launch(base, here, env, program));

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
    for (let since = began; Date.now() - since < quiet && Date.now() - began < most && !hasEnded();) {
      await nap(40);
      const now = await look();
      if (now.text !== shot.text || now.cursor !== shot.cursor) since = Date.now();
      shot = now;
    }
    return shot;
  };
  /** Waits for this text, on a screen that is no longer the `old` one. */
  const until = async (text: string, most: number, old?: Shot) => {
    for (const began = Date.now(); Date.now() - began < most && !hasEnded(); await nap(40)) {
      const now = await look();
      if (now.text !== old?.text && now.text.replace(/\x1b\[[\d;:]*m/g, "").includes(text)) return;
    }
    throw new Error(`"${text}" did not show up`);
  };
  return {
    press,
    still,
    until,
    async close() {
      await end();
      stop(here);
      rmSync(here, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
