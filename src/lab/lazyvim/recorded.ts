/**
 * The exercises that LazyVim cannot run in a browser, by what they need. They show recorded screens instead, and so do
 * those of the completion menu. The ids are those of src/terminal/screens.ts, with commas between them, so a space at the
 * start of one is LazyVim's leader key.
 */
const NEEDS = {
  git: [
    " gg, gG, gb, gB, gY, gl, gL, gd, gD, gf, gi, gI, gp, gP, gs, gS, fg, uG",
    " ghp, ghs, ghr, ghS, ghR, ghu, ghb, ghB, ghd, ghD",
    "]h,[h,]H,[H,tree [g,tree ]g,tree I,picker <A-i>",
  ],
  "a language server": ["gd,gD,gI,gr,gy,K,gK,[[,]],gai,gao", " ca, cA, cr, cR, cc, cC, cl, cs, cS, co, ss, sS, uh, ?"],
  "a parser for the code": ["S, uT, uI, dps"],
  "another program": [" cf, cF, cm, sr, ft, fT, sM, K,tree <C-t>"],
  "to change the open folder": ["tree <C-c>,picker <A-c>"],
  "files too big to download": [" sh, si, L, fp, fc, uC"],
};
const recorded = new Set(Object.values(NEEDS).flatMap((lines) => lines.flatMap((line) => line.split(","))));

export const runsInBrowser = (id: string) => !recorded.has(id) && !id.startsWith("menu ");
