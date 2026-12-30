import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

const FONT = join(homedir(), "Library/Fonts/FiraCodeNerdFontMono-Regular.ttf");

/** Makes a font with only the icons and box lines that a text has. The page's own font lacks them. */
export function saveIcons(text: string, to: string) {
  const special = [...new Set(text)].filter((c) => c > "~").join("");
  execFileSync("uvx", [
    "--from",
    "fonttools[woff]",
    "pyftsubset",
    FONT,
    `--text=${special}`,
    "--flavor=woff2",
    "--layout-features=",
    "--name-IDs=*",
    `--output-file=${to}`,
  ]);
}
