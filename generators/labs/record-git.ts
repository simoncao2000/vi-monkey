// Writes src/lab/tmux/git.json: what git says about the sample project, for the shells of the tmux lab. Part of `pnpm make:labs`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepare } from "../screens/workspace.ts";

const COMMANDS = ["status", "log", "log --oneline", "diff", "branch", "stash list"];

const base = mkdtempSync(join(tmpdir(), "git-"));
try {
  prepare(base);
  const env = { ...process.env, HOME: join(base, "home"), GIT_CONFIG_GLOBAL: "/dev/null", TZ: "UTC" };
  const answers = COMMANDS.map((command) => {
    const args = ["--no-pager", "-c", "log.decorate=short", ...command.split(" ")];
    const text = execFileSync("git", args, { cwd: join(base, "home/shop"), env, encoding: "utf8" });
    // The shells of the lab have no tabs.
    return [command, text.trimEnd().replaceAll("\t", " ".repeat(8)).split("\n")];
  });
  writeFileSync("src/lab/tmux/git.json", `${JSON.stringify(Object.fromEntries(answers), null, 1)}\n`);
} finally {
  rmSync(base, { recursive: true, force: true });
}
