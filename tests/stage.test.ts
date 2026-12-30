import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

const data = process.env.XDG_DATA_HOME ?? join(homedir(), ".local/share");
const running = (pid: number) => spawnSync("pgrep", ["-f", `/tmp/vm-${pid}-`], { encoding: "utf8" }).stdout.trim();

test.skipIf(!existsSync(join(data, "nvim/lazy/LazyVim")))(
  "LazyVim and tmux stop with the recorder, also when it stops in the middle",
  async () => {
    const code = `
      const { openStage } = await import("./generators/screens/stage.ts");
      const stage = await openStage();
      await Promise.all(["", "tmux "].map((id) => stage.open(id)));
      console.log("open");
      process.stdin.once("data", () => process.exit());`;
    const server = spawn("node", ["--input-type=module", "-e", code]);
    await new Promise((open) => server.stdout.once("data", open));
    expect(running(server.pid!)).not.toBe("");
    server.stdin.write("stop");
    await new Promise((closed) => server.once("close", closed));
    await expect.poll(() => running(server.pid!), { timeout: 3000 }).toBe("");
  },
  30_000,
);
