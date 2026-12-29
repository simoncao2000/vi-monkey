// Real LazyVim and real tmux on a small sample project, to record the screens. Your own setup is only read:
// everything runs from a copy, with a home folder and a tmux server of its own.
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sceneOf } from "../../src/terminal/scenes.ts";
import { inTmux } from "../../src/terminal/screens.ts";
import { remove, start, type Session } from "./session.ts";
import { copyLazyVim, prepare } from "./workspace.ts";

/** Prepares the folder, then opens sessions from it. */
export async function openStage() {
  for (const [name, pid] of readdirSync("/tmp").flatMap((n) => {
    const m = /^vm-(\d+)-\w{6}$/.exec(n);
    return m ? [[n, Number(m[1])] as const] : [];
  })) {
    // Left behind by a run that was killed.
    try {
      process.kill(pid, 0);
    } catch {
      remove(join("/tmp", name));
    }
  }
  // A short path, because some windows show it.
  const root = mkdtempSync(`/tmp/vm-${process.pid}-`);
  const clear = () => remove(root);
  process.on("exit", clear);
  const base = join(root, "base");
  prepare(base);
  let lazyvim: Promise<void> | undefined;
  writeFileSync(join(base, "tmux.conf"), "set -g status off\nset -g escape-time 0\n");
  let count = 0;
  const all = new Set<Session>();
  return {
    /** Opens LazyVim or tmux where the recording of `id` starts. */
    async open(id: string) {
      const scene = sceneOf(id);
      const tmux = inTmux(id);
      if (!tmux) await (lazyvim ??= copyLazyVim(base));
      const session = await start(root, `s${count++}`, scene.env ?? {}, tmux ? "tmux" : "nvim");
      all.add(session);
      try {
        for (const text of tmux ? ["[shop]"] : ["Cannot find name 'prise'", "This rate is written by hand"])
          await session.until(text, 15_000);
        await session.still(400);
        for (const part of [scene.before ?? []].flat().flatMap((step) => step.split(/(?<=<CR>|<Esc>|<Tab>)|(?=<C-)/))) {
          if (!part) continue;
          await session.press(part);
          await session.still(250, 4000);
        }
        if (scene.wait) await session.until(scene.wait, 5000);
        return session;
      } catch (error) {
        await session.close();
        throw error;
      }
    },
    async close() {
      await Promise.all([...all].map((session) => session.close()));
      process.off("exit", clear);
      clear();
    },
  };
}
