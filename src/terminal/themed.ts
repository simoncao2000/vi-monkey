import { distance, mix } from "../colour.ts";
import { COLOURS, themes } from "../themes.ts";

const OWN: [css: string, value: string][] = [
  ...COLOURS.map((name, i): [string, string] => [`var(--${name})`, themes[0]!.colours[i]!]),
  // As base.css mixes it.
  ["var(--bg-dark)", mix(themes[0]!.colours[1]!, "#000000", 0.65)],
];
const known = new Map<string, string>();
/**
 * The same colour, written so that it follows the theme. The programs run in Vi-monkey's own colours, and mix their other
 * shades from those, so nearly every colour is one of them or lies between two. Others, such as a file icon's, stay.
 */
export function themed(colour: string): string {
  const done = known.get(colour);
  if (done) return done;
  let [css, apart] = [colour, 14];
  for (const [a, hexA] of OWN)
    for (const [b, hexB] of OWN)
      for (let share = 0; share <= (a === b ? 0 : 50); share++) {
        const now = distance(mix(hexA, hexB, share / 100), colour);
        // A plain colour comes before a mix that is closer by a hair.
        if (now < apart - 0.5) [css, apart] = [share ? `color-mix(in srgb,${a} ${share}%,${b})` : b, now];
      }
  known.set(colour, css);
  return css;
}
