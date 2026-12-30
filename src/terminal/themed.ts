import { distance, mix } from "../colour.ts";
import { COLOURS, themes } from "../themes.ts";

const OWN: [css: string, value: string][] = [
  ...COLOURS.map((name, i): [string, string] => [`var(--${name})`, themes[0]!.colours[i]!]),
  // As base.css mixes it.
  ["var(--bg-dark)", mix(themes[0]!.colours[1]!, "#000000", 0.65)],
];
/** The colours, and their mixes in steps of 1%. */
const makeShades = () =>
  OWN.flatMap(([a, hexA]) =>
    OWN.flatMap(([b, hexB]) =>
      Array.from({ length: a === b ? 1 : 51 }, (_, share) => ({
        name: share ? `color-mix(in srgb,${a} ${share}%,${b})` : b,
        hex: mix(hexA, hexB, share / 100),
      })),
    ),
  );
let shades: ReturnType<typeof makeShades> | undefined;
const known = new Map<string, string>();
/**
 * The same colour, written so that it follows the theme. The programs run in Vi-monkey's own colours, and mix their other
 * shades from those, so nearly every colour is one of them or lies between two. Others, such as a file icon's, stay.
 */
export function themed(colour: string): string {
  const done = known.get(colour);
  if (done) return done;
  shades ??= makeShades();
  let [css, apart] = [colour, 14];
  for (const { name, hex } of shades) {
    const now = distance(hex, colour);
    // A plain colour comes before a mix that is closer by a hair.
    if (now < apart - 0.5) [css, apart] = [name, now];
  }
  known.set(colour, css);
  return css;
}
