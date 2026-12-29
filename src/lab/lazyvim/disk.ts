import { Directory, File, OpenFile, PreopenDirectory, wasi, type Inode } from "@bjorn3/browser_wasi_shim";

/** The files in a tar archive, by path. */
export function unpack(tar: Uint8Array<ArrayBuffer>) {
  const files = new Map<string, Uint8Array<ArrayBuffer>>();
  const text = (from: number, length: number) =>
    new TextDecoder().decode(tar.subarray(from, from + length)).replace(/\0.*$/s, "");
  // Each file has a block of 512 bytes about it, and then its text in as many blocks as it needs.
  for (let at = 0; tar[at];) {
    const [name, folder] = [text(at, 100), text(at + 345, 155)];
    const size = Number.parseInt(text(at + 124, 12), 8);
    files.set(folder ? `${folder}/${name}` : name, tar.slice(at + 512, at + 512 + size));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

/**
 * What is in "/". Neovim takes that for the open folder and cannot go to another, so `:e README.md` looks here. Any name
 * that the system does not use is therefore one in the project.
 */
class Top extends Map<string, Inode> {
  readonly #project: Map<string, Inode>;

  constructor(system: Map<string, Inode>, project: Directory) {
    super();
    for (const [name, item] of system) super.set(name, item);
    this.#project = project.contents;
  }
  override get(name: string) {
    return super.get(name) ?? this.#project.get(name);
  }
  override has(name: string) {
    return this.get(name) !== undefined;
  }
  override set(name: string, item: Inode) {
    this.#project.set(name, item);
    return this;
  }
  override delete(name: string) {
    return this.#project.delete(name);
  }
}

/** The folder "/" that Neovim sees. It is in memory, so every start has fresh files. */
export class Disk extends PreopenDirectory {
  constructor(files: Map<string, Uint8Array<ArrayBuffer>>) {
    super("/", new Map());
    for (const [path, bytes] of files) {
      const parts = path.split("/");
      const name = parts.pop()!;
      this.folder(parts).contents.set(name, new File(bytes));
    }
  }

  /** Names that are not in "/" now lead to this folder. */
  openProject(parts: string[]) {
    this.dir.contents = new Top(this.dir.contents, this.folder(parts));
  }

  /** Finds a folder, or makes it. */
  folder(parts: string[]): Directory {
    let folder = this.dir;
    for (const part of parts) {
      if (!folder.contents.has(part)) folder.contents.set(part, new Directory(new Map()));
      folder = folder.contents.get(part) as Directory;
    }
    return folder;
  }

  /** "/.list/src" is a file with the names in "/src", for nvim/lua/lab/files.lua. The folders among them end with a slash. */
  override path_open(...call: Parameters<PreopenDirectory["path_open"]>) {
    const [, path] = call;
    if (!path.startsWith(".list/")) return super.path_open(...call);
    let folder: Inode | undefined = this.dir;
    for (const part of path.split("/").slice(1).filter(Boolean))
      folder = folder instanceof Directory ? folder.contents.get(part) : undefined;
    if (!(folder instanceof Directory)) return { ret: wasi.ERRNO_NOENT, fd_obj: null };
    const names = [...folder.contents].map(([name, item]) => (item instanceof Directory ? `${name}/` : name));
    return {
      ret: wasi.ERRNO_SUCCESS,
      fd_obj: new OpenFile(new File(new TextEncoder().encode(names.toSorted().join("\n")))),
    };
  }

  /** The library says that nothing here may be read or written, and Neovim believes it. */
  override fd_fdstat_get() {
    const all = (1n << 30n) - 1n;
    const fdstat = new wasi.Fdstat(wasi.FILETYPE_DIRECTORY, 0);
    fdstat.fs_rights_base = all;
    fdstat.fs_rights_inherited = all;
    return { ret: wasi.ERRNO_SUCCESS, fdstat };
  }
}
