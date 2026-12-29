// Packs what the LazyVim lab downloads, `pnpm lab`: Neovim built for the browser, its own files, LazyVim's plugins, the
// sample project, a font with their icons, and all their licences. Our own settings are in src/lab/lazyvim/nvim and need no packing.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { constants, gzipSync } from "node:zlib";
import { saveIcons } from "../terminal/icons.ts";
import { changes, commits } from "../../src/lab/project.ts";

const TO = "src/lab/lazyvim/files";
const OUR_LUA = "src/lab/lazyvim/nvim";
const RELEASE = "https://github.com/MuNeNiCK/nvim-wasm/releases/download/v0.1.1";
const NEOVIM = "0c002380cfe2510ee07948353a017015fb0b369faa86dc7251a192fa0b132012";
const RUNTIME = "3a4e21bd812b0e1b3f9e623427dfee5a2e379e9511b9cc8d3dc35ed2387a77af";
/** The licences of Neovim and of its build for the browser. Those of the plugins come with them. */
const LICENCES = {
  Neovim: "https://raw.githubusercontent.com/neovim/neovim/v0.11.0/LICENSE.txt",
  "nvim-wasm": "https://raw.githubusercontent.com/MuNeNiCK/nvim-wasm/v0.1.1/LICENSE",
};
/** The plugins of a plain LazyVim that are only Lua. src/lab/lazyvim/nvim/init.lua turns the others off. */
const PLUGINS = [
  "LazyVim",
  "bufferline.nvim",
  "flash.nvim",
  "lazy.nvim",
  "lualine.nvim",
  "mini.ai",
  "mini.icons",
  "mini.pairs",
  "noice.nvim",
  "nui.nvim",
  "persistence.nvim",
  "plenary.nvim",
  "snacks.nvim",
  "todo-comments.nvim",
  "tokyonight.nvim",
  "trouble.nvim",
  "which-key.nvim",
];
/** What a plugin needs to run. */
const PLUGIN_PARTS = /^(?:lua|plugin|autoload|after|ftplugin|syntax|queries|colors)$/;
/** The parts of Neovim's own files that the lab uses. The help is the biggest of the others. */
const RUNTIME_PARTS = [
  "autoload",
  "filetype.lua",
  "ftplugin.vim",
  "indent.vim",
  "lua",
  "plugin",
  "scripts.vim",
  "spell/en.utf-8.spl",
];
/** The languages of the project, and those that their files load: HTML has VBScript in it, XML has DTD, and Markdown has YAML. */
const LANGUAGES =
  "dtd|vb|yaml|typescript|typescriptreact|typescriptcommon|javascript|json|markdown|html|css|xml|lua|sh|conf|gitignore";
const LANGUAGE_FILES = new RegExp(`^(?:${LANGUAGES})\\.(?:vim|lua)$|^(?:syntax|synload|syncolor|nosyntax|shared)\\b`);
/** Types for editors, and word lists for completion. Markdown and HTML do not open without the one for HTML. */
const UNUSED = /\/_meta(?:\/|\.lua$)|^runtime\/autoload\/(?!html)\w+complete\.vim$/;

const plugins = join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local/share"), "nvim/lazy");
const work = mkdtempSync(join(tmpdir(), "lab-"));
const disk = join(work, "disk");

async function download(url: string) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return Buffer.from(await answer.arrayBuffer());
}
async function downloadKnown(name: string, sha256: string) {
  const bytes = await download(`${RELEASE}/${name}`);
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Error(`${name} is not the file we know`);
  return bytes;
}
/** The licence of a plugin, which has to travel with it. */
function licenceOf(plugin: string) {
  const file = readdirSync(join(plugins, plugin)).find((name) => /^LICEN[SC]E|^COPYING/.test(name));
  if (!file) throw new Error(`${plugin} has no licence`);
  return readFileSync(join(plugins, plugin, file), "utf8");
}

/** Every file below a folder, as paths from it. */
const filesBelow = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => relative(folder, join(item.parentPath, item.name)))
    .toSorted();

try {
  const [neovim, runtime] = await Promise.all([
    downloadKnown("nvim-asyncify.wasm", NEOVIM),
    downloadKnown("nvim-runtime.tar.gz", RUNTIME),
  ]);

  mkdirSync(join(work, "runtime"), { recursive: true });
  writeFileSync(join(work, "runtime.tar.gz"), runtime);
  execFileSync("tar", ["-xzf", join(work, "runtime.tar.gz"), "-C", join(work, "runtime")]);
  const from = join(work, "runtime", existsSync(join(work, "runtime/runtime")) ? "runtime" : ".");
  for (const part of RUNTIME_PARTS)
    if (existsSync(join(from, part))) cpSync(join(from, part), join(disk, "runtime", part), { recursive: true });
  for (const part of ["ftplugin", "indent", "syntax"])
    cpSync(join(from, part), join(disk, "runtime", part), {
      recursive: true,
      filter: (path) => statSync(path).isDirectory() || LANGUAGE_FILES.test(path.slice(path.lastIndexOf("/") + 1)),
    });

  for (const name of PLUGINS) {
    if (!existsSync(join(plugins, name))) throw new Error(`${join(plugins, name)} is missing. Install LazyVim first.`);
    for (const part of readdirSync(join(plugins, name)).filter((each) => PLUGIN_PARTS.test(each)))
      cpSync(join(plugins, name, part), join(disk, "home/.local/share/nvim/lazy", name, part), { recursive: true });
  }

  const project = Object.assign({}, ...commits.map((commit) => commit.files), changes) as Record<string, string>;
  for (const [name, text] of Object.entries(project)) {
    mkdirSync(dirname(join(disk, "home/shop", name)), { recursive: true });
    writeFileSync(join(disk, "home/shop", name), text);
  }

  // The same files give the same pack: one date, no owner, one order.
  writeFileSync(
    join(work, "names"),
    filesBelow(disk)
      .filter((path) => !UNUSED.test(path))
      .join("\n"),
  );
  execFileSync("find", [disk, "-exec", "touch", "-t", "200001010000", "{}", "+"]);
  const tar = execFileSync(
    "tar",
    [
      "--format",
      "ustar",
      "--uid",
      "0",
      "--gid",
      "0",
      "--uname",
      "",
      "--gname",
      "",
      "-cf",
      "-",
      "-C",
      disk,
      "-T",
      join(work, "names"),
    ],
    { env: { ...process.env, COPYFILE_DISABLE: "1" }, maxBuffer: 1e9 },
  );
  mkdirSync(TO, { recursive: true });
  for (const [name, bytes] of Object.entries({ "neovim.wasm.gzip": neovim, "disk.tar.gzip": tar })) {
    const packed = gzipSync(bytes, { level: constants.Z_BEST_COMPRESSION });
    writeFileSync(join(TO, name), packed);
    console.log(`${name}: ${(packed.length / 1e6).toFixed(2)} MB`);
  }
  // Many share a licence, so each text is there once, below the names it is for.
  const licences = new Map<string, string[]>();
  for (const [name, url] of Object.entries(LICENCES)) licences.set(String(await download(url)), [name]);
  for (const name of PLUGINS) licences.set(licenceOf(name), [...(licences.get(licenceOf(name)) ?? []), name]);
  writeFileSync(
    join(TO, "licenses.txt"),
    [...licences].map(([text, names]) => `\n## ${names.join(", ")}\n\n${text}`).join(""),
  );
  const code = [join(disk, "home"), OUR_LUA].flatMap((folder) => filesBelow(folder).map((path) => join(folder, path)));
  saveIcons(code.map((path) => readFileSync(path, "utf8")).join(""), join(TO, "icons.woff2"));
} finally {
  rmSync(work, { recursive: true });
}
