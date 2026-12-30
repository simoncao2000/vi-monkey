import { changes, commits } from "../project.ts";

/** The sample project, by path. Nothing in the lab changes it. */
const files: Record<string, string> = Object.assign({}, ...commits.map((commit) => commit.files), changes);

/** A path from the top of the project, without "." and "..". The top itself is "". */
export function resolve(folder: string, path: string) {
  const parts = /^[~/]/.test(path) ? [] : folder.split("/").filter(Boolean);
  for (const part of path.split("/")) {
    if (part === "..") parts.pop();
    else if (!["", ".", "~"].includes(part)) parts.push(part);
  }
  return parts.join("/");
}

export const textOf = (path: string): string | undefined => files[path];

/** The names in a folder, with a "/" after those of folders. There are none if the folder does not exist. */
export function namesIn(folder: string) {
  const start = folder && `${folder}/`;
  const below = Object.keys(files).filter((path) => path.startsWith(start));
  return [...new Set(below.map((path) => path.slice(start.length).replace(/\/.*/, "/")))].toSorted();
}
