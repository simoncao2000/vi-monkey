import { findThings } from "./find-things.ts";
import { filesAndWindows } from "./files-and-windows.ts";
import { code } from "./code.ts";
import { git } from "./git.ts";
import { fasterEdits } from "./faster-edits.ts";
import { everydayReview } from "./everyday-review.ts";
import { moreFinding } from "./more-finding.ts";
import { insideTheFileTree } from "./inside-the-file-tree.ts";
import { insideTheSearchWindow } from "./inside-the-search-window.ts";
import { moreFilesAndWindows } from "./more-files-and-windows.ts";
import { moreCode } from "./more-code.ts";
import { moreGit } from "./more-git.ts";
import { codeAsObjects } from "./code-as-objects.ts";
import { lookAndSettings } from "./look-and-settings.ts";
import { allOfLazyvim } from "./all-of-lazyvim.ts";

const everyday = [...findThings, ...filesAndWindows, ...code, ...git, ...fasterEdits];
const more = [
  ...moreFinding,
  ...insideTheFileTree,
  ...insideTheSearchWindow,
  ...moreFilesAndWindows,
  ...moreCode,
  ...moreGit,
  ...codeAsObjects,
  ...lookAndSettings,
];

/** The chapters, in the order of the course. */
export const lazyvim = [...everyday, ...everydayReview, ...more, ...allOfLazyvim([...everyday, ...more])];
