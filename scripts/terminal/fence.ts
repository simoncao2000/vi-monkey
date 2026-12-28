// Whoever types in the sandbox has a real shell. This keeps what they do there away from the rest of the computer.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname } from "node:path";

/** The folders of the programs the sandbox runs. Some, such as Node from nvm, are inside your home folder. */
const programs = () =>
  ["node", "nvim", "tmux", "git", "lazygit", "rg", "fd"].flatMap((name) => {
    const path = spawnSync("which", [name], { encoding: "utf8" }).stdout.trim();
    return path ? [dirname(path), dirname(dirname(realpathSync(path)))] : [];
  });

// The last rule that fits wins. Mach services are how a program reaches the clipboard, other apps and the keychain, so only
// the few that look up users and write logs stay open.
const profile = (folders: string[]) => `(version 1)
(allow default)
(deny network*)
(allow network-bind network-outbound network-inbound (subpath (param "HERE")))
(deny file-write*)
(allow file-write* (subpath (param "HERE")) (subpath "/dev"))
(deny file-read* (subpath (param "HOME")))
(allow file-read-metadata)
(allow file-read* ${folders.map((folder) => `(subpath ${JSON.stringify(folder)})`).join(" ")})
(deny mach-lookup)
(allow mach-lookup (global-name "com.apple.system.opendirectoryd.libinfo") (global-name "com.apple.system.notification_center") (global-name "com.apple.system.logger") (global-name "com.apple.logd"))
(deny job-creation)
(deny appleevent-send)
(deny signal)
(allow signal (target same-sandbox))
`;

/**
 * The command, fenced in: it writes only in `here`, reads nothing of yours, and has no network, clipboard or other apps.
 * shortcut: macOS only, because it comes with this tool. On Linux use bwrap once somebody runs the sandbox there.
 */
export const fenced = (here: string, command: string[]) =>
  process.platform === "darwin"
    ? [
        "/usr/bin/sandbox-exec",
        "-p",
        profile(programs()),
        "-D",
        `HERE=${realpathSync(here)}`,
        "-D",
        `HOME=${homedir()}`,
        ...command,
      ]
    : command;
