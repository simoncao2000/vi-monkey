// Asks Neovim for the colours of one theme.
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { contrast, isLight, mix } from "../../src/colour.ts";
import { COLOURS, type Theme } from "../../src/themes.ts";
import { fenced } from "../screens/fence.ts";
import type { Source, Variant } from "./sources.ts";

/** Where each colour comes from: the first of these highlight groups that has one. */
const GROUPS: Partial<Record<(typeof COLOURS)[number], string[]>> = {
  bg: ["Normal.bg"],
  text: ["Normal.fg"],
  dim: ["Comment.fg"],
  line: ["LineNr.fg", "NonText.fg"],
  error: ["DiagnosticError.fg", "ErrorMsg.fg"],
  "code-keyword": ["@keyword.fg", "Statement.fg"],
  "code-string": ["@string.fg", "Constant.fg"],
  "code-number": ["@number.fg", "Constant.fg"],
  "code-call": ["@function.fg", "Identifier.fg"],
  "code-punct": ["@punctuation.delimiter.fg", "Delimiter.fg", "Operator.fg"],
  teal: ["@type.fg", "Type.fg", "Special.fg"],
};
/** Panels are a little darker or lighter than the page. Not every theme has such a colour, and some use the page's. */
const PANELS = ["NormalFloat.bg", "StatusLine.bg", "CursorLine.bg", "ColorColumn.bg"];

const run = promisify(execFile);

/** The colours of these highlight groups, such as "Normal.bg". Groups without that colour are left out. */
async function askNeovim(wanted: string[], [, scheme, background, setup = ""]: Variant, folder: string, home: string) {
  const script = join(home, "read.lua");
  writeFileSync(
    script,
    `vim.o.termguicolors = true
vim.opt.rtp:prepend(${JSON.stringify(join(home, "theme"))})
${background ? `vim.o.background = "${background}"` : ""}
${setup}
vim.cmd.colorscheme("${scheme}")
local found = {}
for _, key in ipairs({ ${wanted.map((w) => JSON.stringify(w)).join(", ")} }) do
  local group, part = key:match("(.+)%.(.+)")
  local hl = vim.api.nvim_get_hl(0, { name = group, link = false })
  if hl.reverse then hl.fg, hl.bg = hl.bg, hl.fg end
  if hl[part] then found[key] = ("#%06x"):format(hl[part]) end
end
io.stdout:write(vim.json.encode(found))
`,
  );
  // The fence reads nothing outside its own folder, so the theme goes in there.
  if (existsSync(folder)) execFileSync("cp", ["-R", folder, join(home, "theme")]);
  const [command, ...args] = fenced(home, ["nvim", "--clean", "--headless", "-l", script]);
  const { stdout } = await run(command!, args, { env: { PATH: process.env.PATH, HOME: home, XDG_CACHE_HOME: home } });
  return JSON.parse(stdout) as Record<string, string>;
}

/** The colours of the site, in the order of COLOURS. */
function coloursFrom(found: Record<string, string>, accent: string) {
  const first = (groups: string[]) => groups.map((g) => found[g]).find(Boolean);
  const bg = first(GROUPS.bg!);
  const text = first(GROUPS.text!);
  if (!bg || !text) throw new Error("no page colour or no text colour");
  const light = isLight(bg);
  const panel = PANELS.map((g) => found[g]).find((c) => c && contrast(c, bg) > 1.03 && contrast(c, bg) < 1.25);
  const deep = panel ?? mix("#000000", bg, light ? 0.06 : 0.2);
  /** Makes a colour darker or lighter until it reads well on the page and on panels. */
  const legible = (colour: string, least: number) => {
    let next = colour;
    for (let share = 0.04; Math.min(contrast(next, bg), contrast(next, deep)) < least; share += 0.04)
      next = mix(light ? "#000000" : "#ffffff", colour, share);
    return next;
  };
  const colours = COLOURS.map((colour) => {
    if (colour === "bg") return bg;
    if (colour === "bg-deep") return deep;
    const own = colour === "accent" ? found[`${accent}.fg`] : first(GROUPS[colour]!);
    return legible(own ?? text, colour === "line" ? 3 : 4.5);
  });
  return { light, colours };
}

/** Reads a theme that was downloaded to `folder`. Neovim runs in a new folder below `work`. */
export async function readTheme(
  { repo, accent = "@function" }: Source,
  variant: Variant,
  folder: string,
  work: string,
): Promise<Theme> {
  const wanted = [...new Set([...Object.values(GROUPS).flat(), ...PANELS, `${accent}.fg`])];
  const found = await askNeovim(wanted, variant, folder, mkdtempSync(join(work, "home-")));
  return { name: variant[0], by: repo, ...coloursFrom(found, accent) };
}
