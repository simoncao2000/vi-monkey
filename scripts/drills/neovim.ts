// Runs a Lua script in Neovim and returns the JSON it writes. Nothing here touches your own Neovim setup.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const PLUGINS = join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local/share"), "nvim/lazy");

export async function neovim<T>(
  script: string,
  options: { input?: unknown; env?: Record<string, string>; lazyvim?: boolean; timeout?: number } = {},
): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), "vimonkey-"));
  try {
    const [input, output] = [join(dir, "in.json"), join(dir, "out.json")];
    writeFileSync(input, JSON.stringify(options.input ?? null));
    const env: Record<string, string | undefined> = {
      ...process.env,
      ...options.env,
      DRILLS_IN: input,
      DRILLS_OUT: output,
    };
    const args = ["--headless", "--cmd", "luafile scripts/drills/clipboard.lua", "-S", script];
    if (options.lazyvim) {
      if (!existsSync(join(PLUGINS, "LazyVim")))
        throw new Error(`LazyVim is not installed in ${PLUGINS}. Install it and start Neovim once.`);
      // Only the installed plugins are shared. Settings, state and cache are new and thrown away.
      mkdirSync(join(dir, "data/nvim"), { recursive: true });
      symlinkSync(PLUGINS, join(dir, "data/nvim/lazy"));
      // LazyVim finds functions and classes with the JavaScript parser, which it installs on the first start.
      const site = join(PLUGINS, "../site");
      for (const part of [
        "parser/javascript.so",
        "parser-info/javascript.revision",
        "queries/javascript",
        "queries/ecma",
        "queries/jsx",
      ]) {
        if (!existsSync(join(site, part)))
          throw new Error(`${part} is missing from ${site}. Run :TSInstall javascript in Neovim.`);
        mkdirSync(join(dir, "data/nvim/site", part, ".."), { recursive: true });
        symlinkSync(join(site, part), join(dir, "data/nvim/site", part));
      }
      for (const kind of ["config", "data", "state", "cache"]) env[`XDG_${kind.toUpperCase()}_HOME`] = join(dir, kind);
      env.LAZYVIM = "1";
      args.unshift("-u", "scripts/keymaps/lazyvim-init.lua");
    } else args.unshift("--clean");
    await promisify(execFile)("nvim", args, { env, timeout: options.timeout ?? 20_000, maxBuffer: 1e8 });
    return JSON.parse(readFileSync(output, "utf8"));
  } finally {
    rmSync(dir, { recursive: true });
  }
}
