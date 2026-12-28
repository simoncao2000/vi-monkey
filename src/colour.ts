/** Sums on colours written as #rrggbb. */
const parts = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** `share` of the first colour in the second, the way CSS mixes them in srgb. */
export const mix = (a: string, b: string, share: number) => {
  const from = parts(b);
  return `#${parts(a)
    .map((v, i) =>
      Math.round(v * share + from[i]! * (1 - share))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

/** How far apart two colours are, from 0 to 441. */
export const distance = (a: string, b: string) => {
  const other = parts(b);
  return Math.hypot(...parts(a).map((v, i) => v - other[i]!));
};

const luminance = (hex: string) => {
  const [r, g, b] = parts(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
export const isLight = (hex: string) => luminance(hex) > 0.18;

/** The contrast ratio of WCAG. Text needs 4.5. */
export const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].toSorted((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
};
