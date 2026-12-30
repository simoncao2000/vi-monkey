import { firstSteps } from "./first-steps.ts";
import { intoInsertMode } from "./into-insert-mode.ts";
import { alongTheLine } from "./along-the-line.ts";
import { operators } from "./operators.ts";
import { betweenLines } from "./between-lines.ts";
import { search } from "./search.ts";
import { brackets } from "./brackets.ts";
import { quotes } from "./quotes.ts";
import { wordsAsObjects } from "./words-as-objects.ts";
import { paragraphObjects } from "./paragraphs.ts";
import { allTextObjects } from "./all-text-objects.ts";
import { visualMode } from "./visual-mode.ts";
import { smallEdits } from "./small-edits.ts";
import { findYourWayBack } from "./find-your-way-back.ts";
import { onTheScreen } from "./on-the-screen.ts";
import { registers } from "./registers.ts";
import { findAndReplace } from "./find-and-replace.ts";
import { manyLinesAtOnce } from "./many-lines-at-once.ts";
import { tagsAndFiles } from "./tags-and-files.ts";
import { allThePowerKeys } from "./all-the-power-keys.ts";

/** The chapters for when you know the basics. */
export const power = [
  ...smallEdits,
  ...findYourWayBack,
  ...onTheScreen,
  ...registers,
  ...findAndReplace,
  ...manyLinesAtOnce,
  ...tagsAndFiles,
  ...allThePowerKeys,
];

/** The chapters, in the order of the course. */
export const vim = [
  ...firstSteps,
  ...intoInsertMode,
  ...alongTheLine,
  ...operators,
  ...betweenLines,
  ...search,
  ...brackets,
  ...quotes,
  ...wordsAsObjects,
  ...paragraphObjects,
  ...allTextObjects,
  ...visualMode,
  ...power,
];
