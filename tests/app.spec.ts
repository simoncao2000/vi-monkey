import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import drillsJson from "../src/data/drills.json" with { type: "json" };
import { press } from "../scripts/play.ts";
import keymap from "../src/data/lazyvim.json" with { type: "json" };
import tmux from "../src/data/tmux.json" with { type: "json" };
import type { Drill } from "../src/lessons/types.ts";

const drills = drillsJson as Drill[];

/** The keys that solve the drill on screen. */
const answer = async (page: Page) => (await drillOn(page)).keys;
const drillOn = async (page: Page) => {
  const prompt = await page.locator(".prompt").textContent();
  const doc = (await page.locator(".cm-line").allTextContents()).join("\n");
  const found = drills.find((d) => d.prompt === prompt && d.doc === doc);
  if (!found) throw new Error(`No drill matches "${prompt}"`);
  return found;
};
/** The same keys from the app's own hint, for lessons where two drills share a prompt and code. */
const shownKeys = async (page: Page) => {
  await page.keyboard.press("Control+/");
  const names: Record<string, string> = { esc: "<Esc>", enter: "<CR>", space: " ", tab: "<Tab>", bksp: "<BS>" };
  const keys = await page.locator(".slots li").allTextContents();
  return keys.map((k) => names[k] ?? k.replace(/^ctrl\+(.)$/, "<C-$1>").replace(/^alt\+(.)$/, "<A-$1>"));
};
const openLesson = async (page: Page, id: string) => {
  await page.goto(`/lesson/${id}/`);
  await expect(page.locator(".door")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator(".status")).toContainText(/^1\//);
};
/** Opens a lesson and waits until LazyVim itself runs the exercises, not the recordings. */
const openLive = async (page: Page, id: string) => {
  await page.goto(`/lesson/${id}/`);
  await expect(page.locator(".door")).toBeVisible();
  const runs = () =>
    page.evaluate(async () => {
      // The name is in a variable, because this is a file for the browser and not for the test.
      const path = "/src/practice/live.ts";
      return ((await import(path)) as typeof import("../src/practice/live.ts")).runsNow(" e");
    });
  await expect.poll(runs, { timeout: 15_000 }).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator(".status")).toContainText(/^1\//);
};
const seed = (page: Page, lessons: object, runs: object[] = []) =>
  page.addInitScript((d) => {
    if (!localStorage.getItem("vimmonkey.v1")) localStorage.setItem("vimmonkey.v1", d);
  }, JSON.stringify({ lessons, runs }));
test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});
const passed = (due: string) => ({ attempts: 10, clean: 9, fastestMs: 45_000, passed: true, box: 1, due });

test("Enter starts the drills without typing into the first one", async ({ page }) => {
  await openLesson(page, "change-words");
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("solving at par is clean and brings the next drill", async ({ page }) => {
  await openLesson(page, "change-words");
  await press(page, await answer(page));
  await expect(page.locator(".message")).toHaveText("Clean");
  await expect(page.locator(".status")).toContainText(/^2\//);
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("extra keys still solve the drill and say how far over par", async ({ page }) => {
  await openLesson(page, "change-words");
  const keys = await answer(page);
  await press(page, "lh" + keys);
  await expect(page.locator(".message")).toHaveText("Solved, 2 over par");
});

test("a mistake can be undone with u", async ({ page }) => {
  await openLesson(page, "change-words");
  const keys = await answer(page);
  await press(page, "xu" + keys);
  await expect(page.locator(".message")).toHaveText("Solved, 2 over par");
});

test("showing the keys or starting over means the drill is not clean", async ({ page }) => {
  await openLesson(page, "change-words");
  let keys = await answer(page);
  await page.keyboard.press("Control+/");
  await expect(page.locator(".slots .hint").first()).toHaveText("c");
  await press(page, keys);
  await expect(page.locator(".message")).toHaveText("Solved with the keys shown");
  await expect(page.locator(".status")).toContainText(/^2\//);
  keys = await answer(page);
  await press(page, "x");
  await page.keyboard.press("Control+Enter");
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await expect(page.locator(".slots .hint")).toHaveCount(0);
  await press(page, keys);
  await expect(page.locator(".message")).toHaveText("Solved on another try");
});

test("the reset icon starts the drill again, also right after it is solved", async ({ page }) => {
  await openLesson(page, "lazyvim-files");
  const reset = page.getByRole("button", { name: "reset this exercise" });
  const keys = await shownKeys(page);
  await page.keyboard.press(keys[0] === " " ? "Space" : keys[0]!);
  await expect(page.locator(".count")).toContainText(/^1 \//);
  await reset.click();
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await press(page, keys.join(""));
  await expect(page.locator(".message")).toContainText("Solved");
  await reset.click();
  await expect(page.locator(".message")).toHaveText("");
  await expect(page.locator(".count")).toContainText(/^0 \//);
  // Longer than a solved drill stays, so the old one can no longer bring the next.
  await page.waitForTimeout(2300);
  await expect(page.locator(".status")).toContainText(/^1\//);
  await press(page, keys.join(""));
  await expect(page.locator(".status")).toContainText(/^2\//);
});

/** What still moves in the logo. */
const logoMoves = (page: Page) =>
  page.evaluate(() => {
    const logo = document.querySelector(".brand")!;
    return logo.getAnimations({ subtree: true }).map((a) => [(a as CSSAnimation).animationName, a.playState]);
  });

test("the monkey winks, then the logo types its name once and only blinks", async ({ page }) => {
  await page.goto("/");
  const cut = () => page.locator(".brand span").evaluate((name) => getComputedStyle(name).clipPath);
  expect(await logoMoves(page)).toContainEqual(["wink", "running"]);
  expect(await cut()).toBe("inset(0px 100% 0px 0px)");
  // Half of the time for typing shows four of the nine letters, and the cursor is right behind them.
  const [letters, cursor] = await page.evaluate(() => {
    const logo = document.querySelector(".brand")!;
    const typing = logo.getAnimations({ subtree: true }).map((a) => a as CSSAnimation);
    for (const a of typing) {
      a.pause();
      if (a.animationName === "type" || a.animationName === "follow") a.currentTime = 2050 + 720 / 2;
    }
    const shown = [
      parseFloat(getComputedStyle(logo.querySelector("span")!).clipPath.split(" ")[1]!),
      parseFloat(getComputedStyle(logo, "::after").translate) / logo.querySelector("span")!.offsetWidth,
    ];
    for (const a of typing) a.play();
    return shown;
  });
  expect(letters).toBeCloseTo((100 * 5) / 9, 1);
  expect(cursor).toBeCloseTo(-5 / 9, 1);
  const blinks = [
    ["blink", "running"],
    ["blink", "running"],
  ];
  await expect.poll(() => logoMoves(page)).toEqual(blinks);
  expect(await cut()).toBe("none");
  // Another page of the app is no new load.
  await page.getByRole("link", { name: "tmux", exact: true }).first().click();
  expect(await logoMoves(page)).toEqual(blinks);
});

test("the monkey looks at the pointer when it is near", async ({ page }) => {
  await page.goto("/");
  const eyes = page.locator(".brand .eye").first();
  const { x, y, width, height } = (await page.locator(".brand svg").boundingBox())!;
  const [middle, level] = [x + width / 2, y + height / 2];
  await page.mouse.move(middle + 100, level);
  await expect(eyes).toHaveCSS("translate", "2px");
  await page.mouse.move(middle, level + 100);
  // The turned head is a little off its middle, so the eyes are too.
  await expect(eyes).toHaveCSS("translate", /^-?0(\.0\d)?px 1\.6px$/);
  await page.mouse.move(middle + 500, level + 300);
  await expect(eyes).toHaveCSS("translate", "0px");
});

test("the logo stands still for those who asked for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".brand span")).toBeVisible();
  expect(await logoMoves(page)).toEqual([]);
});

test("the header stays in view, and the drills start below it", async ({ page }) => {
  await page.goto("/lesson/till-char/");
  await page.getByRole("button", { name: "start the exercises" }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const header = (await page.locator(".top").boundingBox())!;
  expect(header.y).toBe(0);
  await expect.poll(async () => (await page.locator(".drill-top").boundingBox())!.y).toBeGreaterThan(header.height);
});

test("on a phone the links stay in view and the row with the name does not", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/lazyvim-keys/");
  await page.evaluate(() => window.scrollTo(0, 600));
  const links = (await page.getByRole("link", { name: "lazyvim", exact: true }).first().boundingBox())!;
  expect(links.y).toBeCloseTo(0, 0);
  expect(links.height).toBeLessThan(60);
  await expect(page.locator(".brand")).not.toBeInViewport();
  await page.getByRole("link", { name: "stats" }).click();
  await expect(page.locator(".top [aria-current]")).toHaveText("stats");
});

test("a theme saved under the site's first name is still the picked one", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("vimonkey.settings", '{"theme":"vimonkey"}'));
  await page.goto("/settings/");
  await expect(page.locator('.theme .pick[aria-pressed="true"]')).toHaveCount(1);
});

test("a timed run has one set for each course and part of Vim", async ({ page }) => {
  await page.goto("/run/");
  const sets = page.getByRole("group", { name: "Exercises" }).getByRole("button");
  await expect(sets).toHaveText([
    "basics",
    "motions",
    "operators",
    "search",
    "objects",
    "visual",
    "power",
    "lazyvim",
    "tmux",
  ]);
  await sets.filter({ hasText: "lazyvim" }).click();
  await expect(sets.filter({ hasText: "lazyvim" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".drill .prompt")).not.toBeEmpty();
});

test("the reset icon in a timed run resets the drill, not the run", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  const clock = page.locator(".status strong");
  await expect(clock).toHaveText("30");
  const prompt = await page.locator(".prompt").textContent();
  await page.keyboard.press("l");
  await page.clock.runFor(5000);
  await page.getByRole("button", { name: "reset this exercise" }).click();
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await expect(page.locator(".prompt")).toHaveText(prompt!);
  await page.clock.runFor(1000);
  await expect(clock).toHaveText(/^2[2-5]$/);
});

test("the current Vim mode is always shown", async ({ page }) => {
  await openLesson(page, "change-words");
  const mode = page.locator(".mode");
  await expect(mode).toHaveText("normal");
  await press(page, "i");
  await expect(mode).toHaveText("insert");
  await press(page, "<Esc>V");
  await expect(mode).toHaveText("visual line");
});

test("arrow keys and the mouse do not move the cursor or count as keys", async ({ page }) => {
  await openLesson(page, "change-words");
  const before = await page.locator(".cm-fat-cursor").boundingBox();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".message")).toContainText("Arrow keys are off");
  await page.locator(".cm-line").first().click();
  await expect(page.locator(".message")).toContainText("mouse is off");
  await expect(page.locator(".count")).toContainText(/^0 \//);
  expect(await page.locator(".cm-fat-cursor").boundingBox()).toEqual(before);
});

test("after leaving the editor any key brings it back without counting", async ({ page }) => {
  await openLesson(page, "change-words");
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect(page.locator(".resume")).toBeVisible();
  await page.keyboard.press("j");
  await expect(page.locator(".resume")).toBeHidden();
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("passing a lesson is saved and leads to the next one, in another theme if asked", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("vimonkey.settings", localStorage.getItem("vimonkey.settings") ?? '{"random":"light"}'),
  );
  await openLesson(page, "change-words");
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator(".status")).toContainText(`${i}/10`);
    await press(page, await answer(page));
  }
  await expect(page.locator(".summary > h2")).toHaveText("Change words: passed");
  await expect(page.locator(".summary")).toContainText("comes back for review tomorrow");
  await expect(page.locator("h1")).toHaveText("Change words");
  await expect(page.getByRole("link", { name: /^passed Change words/ })).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator("a.button")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("h1")).toHaveText("Whole lines");
  // The random theme stays after the page loads again, until something else is picked.
  const shown = () => page.evaluate(() => document.documentElement.style.cssText);
  const drawn = await shown();
  await page.goto("/");
  await page.reload();
  await expect(page.getByRole("link", { name: /^passed Change words/ })).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  expect(await shown()).toBe(drawn);
});

test("a lesson shows its time, and a faster round is the new best", async ({ page }) => {
  await seed(page, { "lazyvim-files": { ...passed("2099-01-01"), fastestMs: 900_000 } });
  const figures = page.locator(".figures");
  const best = async () =>
    (await page.evaluate(() => JSON.parse(localStorage.getItem("vimmonkey.v1")!))).lessons["lazyvim-files"].fastestMs;
  await openLesson(page, "lazyvim-files");
  for (let i = 1; i <= 4; i++) {
    await expect(page.locator(".status")).toContainText(`${i}/4`);
    // The time to read a drill counts too.
    if (i === 1) await page.waitForTimeout(1000);
    await press(page, (await drillOn(page)).keys);
  }
  await expect(figures).toContainText(/^new best time\d+\.\dsbest before900\.0s$/);
  expect(await best()).toBeGreaterThanOrEqual(1000);
  expect(await best()).toBeLessThan(900_000);
  // Its review keeps the date it had.
  await expect(page.locator(".summary")).not.toContainText("tomorrow");
});

test("a timed run counts down from the first key, reports results and restarts", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  await page.getByRole("button", { name: "operators" }).click();
  const clock = page.locator(".status strong");
  await expect(page.getByRole("button", { name: "operators", pressed: true })).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.clock.runFor(5000);
  await expect(clock).toHaveText("30");
  for (let i = 0; i < 3; i++) {
    await press(page, (await shownKeys(page)).join(""));
    await expect(page.locator(".message")).toHaveText("Solved with the keys shown");
    await page.clock.runFor(200);
    await expect(page.locator(".message")).toHaveText("");
  }
  await page.clock.runFor(10_000);
  await expect(clock).toHaveText(/^(19|20)$/);
  await page.clock.runFor(25_000);
  await expect(page.locator("h1")).toHaveText("Run finished");
  await expect(page.locator(".figures")).toContainText("exercises per minute6clean0%");
  await page.keyboard.press("Control+Enter");
  await expect(clock).toHaveText("30");
  await page.goto("/stats/");
  await expect(page.getByRole("table", { name: "Latest runs" })).toContainText("operators");
});

test("a run with nothing solved is not saved", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  await expect(page.locator(".prompt")).not.toBeEmpty();
  await page.keyboard.press("z");
  await page.clock.runFor(31_000);
  await expect(page.locator("h1")).toHaveText("No exercises solved this time");
  expect(await page.evaluate(() => localStorage.getItem("vimmonkey.v1"))).toBeNull();
});

test("leaving during a run stops its clock", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  await expect(page.locator(".prompt")).not.toBeEmpty();
  await page.keyboard.press("z");
  await page.goto("/stats/");
  await page.clock.runFor(40_000);
  await expect(page.locator("h1")).toHaveText("No stats yet");
});

test("review serves due lessons, then schedules them later", async ({ page }) => {
  await seed(page, { "change-words": passed("2020-01-01"), "whole-lines": passed("2099-01-01") });
  await page.goto("/");
  await page.getByRole("link", { name: "review", exact: true }).click();
  for (let i = 1; i <= 4; i++) {
    await expect(page.locator(".status")).toContainText(`${i}/4`);
    await press(page, await answer(page));
  }
  await expect(page.locator("h1")).toHaveText("4 of 4 clean");
  await page.goto("/review/");
  await expect(page.locator("h1")).toHaveText("Nothing to review today");
});

test("unreadable saved data does not break the app", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("vimmonkey.v1", "{broken"));
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("Learn Vim by pressing the keys");
  expect(await page.evaluate(() => localStorage.getItem("vimmonkey.v1.backup"))).toBe("{broken");
});

test("each course has a start page, which goes on where you left", async ({ page }) => {
  await seed(page, { modes: passed("2099-01-01"), "lazyvim-files": passed("2099-01-01") });
  for (const [address, heading, next, count] of [
    ["/", "Learn Vim by pressing the keys", "continue: left, down, up, right", "You have passed 1 of 69 lessons."],
    ["/lazyvim/", "Learn LazyVim's keymaps", "continue: search the project", "You have passed 1 of 46 lessons."],
    [
      "/tmux/",
      "Learn tmux's key bindings",
      "start: leave and come back",
      "Vi-monkey, the Vim monkey, is free, with no account.",
    ],
  ] as const) {
    await page.goto(address);
    await expect(page.locator("h1")).toHaveText(heading);
    await expect(page.locator("main")).toContainText(count);
    await expect(page.getByRole("link", { name: next })).toBeFocused();
  }
});

test("an unknown address explains itself", async ({ page }) => {
  await page.goto("/lesson/nope/");
  await expect(page.locator("h1")).toHaveText("There is no page here");
});

test("each page has its own address and title, and the back button and old links work", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "start: modes" }).press("Enter");
  await expect(page).toHaveURL("/lesson/modes/");
  await page.getByRole("link", { name: "next: left, down, up, right" }).click();
  await expect(page).toHaveTitle("Vim hjkl: move left, down, up and right");
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Modes");
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Learn Vim by pressing the keys");
  await page.goto("/#/lesson/words");
  await expect(page).toHaveURL("/lesson/words/");
  await expect(page.locator("h1")).toHaveText("Word by word");
  await page.goto("/#/keys");
  await expect(page.locator("h1")).toHaveText("Every LazyVim key");
  // The address some hosts and people leave the slash off.
  await page.goto("/tmux");
  await expect(page.locator(".top nav [aria-current]")).toHaveText("tmux");
});

test("the result appears within 50 ms of the last key", async ({ page }) => {
  await openLesson(page, "change-words");
  const keys = await answer(page);
  await page.evaluate(() => {
    const seen = window as unknown as { last: number; took: number };
    document.addEventListener("keydown", () => (seen.last = performance.now()), true);
    new MutationObserver(() => {
      if (document.querySelector(".message")!.textContent)
        requestAnimationFrame(() => (seen.took ??= performance.now() - seen.last));
    }).observe(document.querySelector(".message")!, { childList: true });
  });
  await press(page, keys);
  await expect(page.locator(".message")).toHaveText("Clean");
  await page.waitForFunction(() => "took" in window);
  const took = await page.evaluate(() => (window as unknown as { took: number }).took);
  console.log(`result shown after ${took.toFixed(1)} ms`);
  expect(took).toBeLessThan(50);
});

test("selected code keeps its own colour", async ({ page }) => {
  await openLesson(page, "visual-lines");
  await press(page, "V");
  const selected = await page
    .locator(".cm-activeLine")
    .evaluate((line) => getComputedStyle(line, "::selection").color === getComputedStyle(line).color);
  expect(selected).toBe(true);
});

test("the search prompt shows only the search", async ({ page }) => {
  await openLesson(page, "search");
  await press(page, "/");
  await expect(page.locator(".cm-vim-panel input")).toBeVisible();
  await expect(page.getByText("JavaScript regexp")).toBeHidden();
});

test("the header comes back when a lesson ends, without touching the mouse", async ({ page }) => {
  await openLesson(page, "change-words");
  await press(page, "x");
  await expect(page.locator(".brand")).toHaveCSS("opacity", "0.25");
  await page.evaluate(() => document.querySelector(".drill")!.remove());
  await expect(page.locator(".brand")).toHaveCSS("opacity", "1");
});

test("a letter key also resumes the drill from a focused button", async ({ page }) => {
  await openLesson(page, "change-words");
  await page.getByRole("button", { name: "start over" }).focus();
  await expect(page.locator(".resume")).toBeVisible();
  await page.keyboard.press("j");
  await expect(page.locator(".resume")).toBeHidden();
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("the clock note goes away once the clock runs", async ({ page }) => {
  await page.goto("/run/");
  await expect(page.getByText("The clock starts with your first key")).toBeVisible();
  await press(page, "x");
  await expect(page.getByText("The clock starts with your first key")).toHaveCount(0);
});

test("stats fit a phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, { modes: { attempts: 20, clean: 19, fastestMs: 45_000, passed: true, box: 1, due: "2027-01-05" } }, [
    { at: "2026-12-26T09:00:00Z", seconds: 60, group: "operators", solved: 14, clean: 9 },
  ]);
  await page.goto("/stats/");
  for (const box of await page.locator(".scroll").all())
    expect(await box.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await expect(page.getByText("Jan 5")).toBeInViewport();
});

test("the results of a run fit a phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.clock.install();
  await page.goto("/run/");
  await page.getByRole("button", { name: "operators" }).click();
  for (let i = 0; i < 12; i++) {
    await press(page, (await shownKeys(page)).join(""));
    await page.clock.runFor(200);
  }
  await page.clock.runFor(31_000);
  const table = page.locator(".scroll");
  await expect(table).toBeVisible();
  expect(await table.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});

test("a marked block of lines has no gap at blank lines", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => "load" in window);
  await page.evaluate(() =>
    (window as any).load({
      doc: "a\n\nb\nc",
      cursor: 0,
      keys: "Vjj",
      par: 3,
      goal: { kind: "select", mode: "line", from: 0, to: 3 },
    }),
  );
  await expect(page.locator(".mark-line")).toHaveCount(3);
});

test("a marked selection also marks the blank line inside it", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => "load" in window);
  await page.evaluate(() =>
    (window as any).load({
      doc: "ab\n\ncd",
      cursor: 0,
      keys: "vjj",
      par: 3,
      goal: { kind: "select", mode: "visual", from: 0, to: 4 },
    }),
  );
  await expect(page.locator(".cm-line").nth(1).locator(".mark-empty")).toHaveCount(1);
});

test("the page stays dim when the mouse shakes a little while you type, and comes back when it moves", async ({
  page,
}) => {
  await openLesson(page, "hjkl");
  const body = page.locator("body");
  await page.mouse.move(600, 400);
  await page.keyboard.press("l");
  await expect(body).toHaveClass("typing");
  await page.mouse.move(601, 400);
  await expect(body).toHaveClass("typing");
  await page.mouse.move(700, 500);
  await expect(body).not.toHaveClass("typing");
});

test("each course has its own chapters and progress", async ({ page }) => {
  await seed(page, { "lazyvim-files": passed("2099-01-01") });
  await page.goto("/");
  const list = page.getByRole("navigation", { name: "Chapters" });
  await expect(page.locator("h1")).toHaveText("Learn Vim by pressing the keys");
  await expect(list.locator("li")).toHaveCount(69);
  await expect(list.locator("h2").nth(1)).toHaveText("2. Into insert mode");
  await page.getByRole("navigation", { name: "Courses" }).getByRole("link", { name: "lazyvim" }).click();
  await expect(page.locator("h1")).toHaveText("Learn LazyVim's keymaps");
  await expect(list.locator("li")).toHaveCount(47); // 46 lessons and the lab
  await expect(list.getByRole("link", { name: /^passed / })).toHaveCount(1);
});

test("back and next walk through the chapters, and the list marks and shows the open lesson", async ({ page }) => {
  await page.goto("/lesson/play-macro/");
  const current = page.locator(".chapters [aria-current]");
  await expect(current).toContainText("Play a macro");
  await expect(current).toBeInViewport({ ratio: 1 });
  await page.getByRole("link", { name: "next: record a macro" }).click();
  await expect(current).toContainText("Record a macro");
  await page.getByRole("link", { name: "next: " }).click();
  await expect(current).toContainText("Tags");
  await expect(current).toBeInViewport({ ratio: 1 });
  await page.getByRole("link", { name: "back: record a macro" }).click();
  await expect(page.locator("h1")).toHaveText("Record a macro");
});

test("an example plays its keys by itself, one at a time, until the drills start", async ({ page }) => {
  await page.goto("/lesson/till-char/");
  await page.getByRole("button", { name: "show example: t", exact: true }).click();
  const slots = page.locator(".example:visible .slots li");
  await expect(slots).toHaveCount(2);
  const before = await page.locator(".example:visible .cm-fat-cursor").boundingBox();
  await expect(slots.first()).toHaveText("t");
  await expect(slots.nth(1)).toHaveClass("hit");
  await expect.poll(() => page.locator(".example:visible .cm-fat-cursor").boundingBox()).not.toEqual(before);
  // It plays again from the start.
  await expect(slots.nth(1)).toHaveClass("open");
  await page.getByRole("button", { name: "show example: T", exact: true }).click();
  await expect(page.locator(".example:visible")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^hide example/ })).toHaveCount(1);
  await page.getByRole("button", { name: "start the exercises" }).click();
  await expect(page.locator(".example:visible")).toHaveCount(0);
  await page.waitForTimeout(1200);
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("an example goes one key at a time, or at a lower speed", async ({ page }) => {
  await page.goto("/lesson/till-char/");
  await page.getByRole("button", { name: "show example: t", exact: true }).click();
  const hit = page.locator(".example:visible .slots .hit");
  const button = (name: string) => page.locator(".example:visible").getByRole("button", { name, exact: true });
  const opened = () =>
    expect
      .poll(() => page.locator(".example").evaluateAll((all) => all.flatMap((e) => e.getAnimations()).length))
      .toBe(0);
  await opened();
  await button("next key").click();
  await expect(hit).toHaveCount(1);
  await page.waitForTimeout(1200);
  await expect(hit).toHaveCount(1);
  const cursor = page.locator(".example:visible .cm-fat-cursor");
  const before = await cursor.boundingBox();
  await button("next key").click();
  await expect(hit).toHaveCount(2);
  await expect.poll(() => cursor.boundingBox()).not.toEqual(before);
  await button("prev key").click();
  await expect(hit).toHaveCount(1);
  await expect.poll(() => cursor.boundingBox()).toEqual(before);
  await button("next key").click();
  await expect(hit).toHaveCount(2);
  // After the last key it starts again.
  await button("next key").click();
  await expect(hit).toHaveCount(0);
  await button("playback speed 0.5x").click();
  await button("play").click();
  await expect(hit).toHaveCount(1);
  await page.waitForTimeout(1200);
  await expect(hit).toHaveCount(1);
  await expect(hit).toHaveCount(2);
  await button("pause").click();
  await page.waitForTimeout(2600);
  await expect(hit).toHaveCount(2);
  // The next example keeps the speed.
  await page.getByRole("button", { name: "show example: T", exact: true }).click();
  await opened();
  await button("playback speed 0.25x").click();
  await expect(button("playback speed 1x")).toBeVisible();
});

test("an example opens and closes over a moment, also when you change your mind", async ({ page }) => {
  await page.goto("/lesson/till-char/");
  const button = page.getByRole("button", { name: / example: t$/ });
  const box = page.locator(".example").first();
  /** The height of the box on every frame until it rests. */
  const heights = () =>
    box.evaluate(async (e: HTMLElement) => {
      const seen = [e.offsetHeight];
      while (e.getAnimations().length > 0) {
        await new Promise(requestAnimationFrame);
        seen.push(e.offsetHeight);
      }
      return seen;
    });
  const click = () => button.evaluate((e) => (e as HTMLElement).click());
  await expect(page.locator(".door")).toBeVisible();
  await click();
  const opening = await heights();
  const full = opening.at(-1)!;
  expect(full).toBeGreaterThan(200);
  expect(opening.some((h) => h > 0 && h < full)).toBe(true);
  expect(opening).toEqual(opening.toSorted((a, b) => a - b));
  await click();
  const closing = await heights();
  expect(closing.some((h) => h > 0 && h < full)).toBe(true);
  await expect(box).toBeHidden();
  // Opened again before it is closed, it stays open.
  await click();
  await click();
  await click();
  await heights();
  await expect(button).toHaveText("hide example");
  await expect(box.locator(".slots .hit").first()).toBeVisible();
  expect(await box.evaluate((e: HTMLElement) => e.offsetHeight)).toBe(full);
});

test("an example during the drills starts the drill again when you come back to it", async ({ page }) => {
  await openLesson(page, "change-words");
  const keys = await answer(page);
  await press(page, keys[0]!);
  await expect(page.locator(".count")).toContainText(/^1 \//);
  await page
    .getByRole("button", { name: /^show example/ })
    .first()
    .click();
  await expect(page.locator(".example:visible .slots .hit").first()).toBeVisible();
  await page.locator(".drill .stage").click();
  await expect(page.locator(".example:visible")).toHaveCount(0);
  await expect(page.locator(".count")).toContainText(/^0 \//);
  // Also one that you closed yourself, because its text is still in the registers.
  await press(page, keys[0]!);
  const button = page.getByRole("button", { name: / example/ }).first();
  await button.click();
  await expect(page.locator(".example:visible .slots .hit").first()).toBeVisible();
  await button.click();
  await expect(page.locator(".example:visible")).toHaveCount(0);
  await page.locator(".drill .stage").click();
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await press(page, keys);
  await expect(page.locator(".message")).toHaveText("Clean");
});

test("the drill waits below the lesson's text and leaves the keys to the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 500 });
  await page.goto("/lesson/words/");
  const door = page.locator(".door");
  await expect(door).toBeVisible();
  const top = async (selector: string) => (await page.locator(selector).boundingBox())!.y;
  expect(await top(".prompt")).toBeGreaterThan(await top(".intro .note"));
  await page.keyboard.press("w");
  await page.keyboard.press("Control+Enter");
  await expect(door).toBeVisible();
  // Chrome adds the rest of a scroll that still runs to the jump that Enter makes.
  const scrolled = page.evaluate(() => new Promise((done) => addEventListener("scrollend", done, { once: true })));
  await page.keyboard.press("Space");
  await scrolled;
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  await expect(door).toBeHidden();
  await expect(page.locator(".drill .cm-content")).toBeFocused();
  await expect(page.locator(".prompt")).toBeInViewport();
  // Away from the drill and out of its sight, they are for the page again.
  await page.evaluate(() => {
    (document.activeElement as HTMLElement).blur();
    window.scrollTo(0, 0);
  });
  await page.keyboard.press("w");
  await expect(page.locator(".drill .cm-content")).not.toBeFocused();
});

test("an example with a search leaves the focus alone", async ({ page }) => {
  await page.goto("/lesson/search/");
  const button = page.getByRole("button", { name: "show example: /", exact: true });
  await button.click();
  await expect(page.locator(".example:visible .cm-vim-panel input")).toHaveValue(/^\w{2,}/);
  await expect(page.getByRole("button", { name: "hide example: /", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".example:visible")).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("no heading of a cheat sheet is left alone at the end of a column", async ({ page }) => {
  for (const path of ["/vim-keys/", "/lazyvim-keys/", "/tmux-keys/"])
    for (const width of [820, 1000, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator(".reference h2").first()).toBeVisible();
      const alone = await page.locator(".reference section").evaluateAll((all) =>
        all
          .filter((s) => {
            const title = s.querySelector("h2")!.getClientRects()[0]!;
            // Safari also counts an empty piece of the key in the column before.
            const key = [...s.querySelector("dt")!.getClientRects()].at(-1)!;
            return title.left !== key.left || key.top < title.top;
          })
          .map((s) => s.querySelector("h2")!.textContent),
      );
      expect(alone, `${path} at ${width}`).toEqual([]);
    }
});

test("the open lesson's own row leads out of its drills", async ({ page }) => {
  await openLesson(page, "change-words");
  await page.locator(".chapters [aria-current]").click();
  await expect(page.locator("h1")).toHaveText("Change words");
  await expect(page.getByRole("button", { name: "start the exercises" })).toBeVisible();
  await expect(page.locator("main")).toBeFocused();
});

test("the chapters list closes, and stays closed", async ({ page }) => {
  await page.goto("/lesson/change-words/");
  const toggle = page.getByRole("button", { name: "chapters" });
  const list = page.locator(".chapters");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const width = async () => (await page.locator(".drill").boundingBox())!.width;
  const before = await width();
  await toggle.click();
  await expect(list).toBeHidden();
  expect(await width()).toBeGreaterThan(before);
  // The lesson is in the middle then, and its text, its drill and the footer have the same edges.
  await page.setViewportSize({ width: 1700, height: 900 });
  const edges = (part: string) =>
    page.locator(part).evaluate((e) => [e.getBoundingClientRect().left, innerWidth - e.getBoundingClientRect().right]);
  for (const part of [".intro", ".practice", ".foot"]) await expect.poll(() => edges(part)).toEqual([338, 338]);
  await page.getByRole("link", { name: /^next:/ }).click();
  await expect(page.locator("h1")).toHaveText("Whole lines");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(list).toBeHidden();
  await toggle.click();
  await expect(page.locator(".chapters [aria-current]")).toBeFocused();
  // The start pages do the same, but in a small window the list is what they are for, so there it always shows.
  await toggle.click();
  for (const start of ["/", "/lazyvim/", "/tmux/"]) {
    await page.setViewportSize({ width: 1700, height: 900 });
    await page.goto(start);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(list).toBeHidden();
    await page.setViewportSize({ width: 390, height: 800 });
    await page.reload();
    await expect(list).toBeVisible();
    await expect(toggle).toBeHidden();
  }
});

test("only the open lesson's chapter stands out, until the list is used", async ({ page }) => {
  await page.goto("/lesson/words/");
  const chapters = page.locator(".chapters section");
  const own = chapters.filter({ has: page.locator("[aria-current]") });
  const other = chapters.last();
  await expect(own).toHaveCSS("opacity", "1");
  await expect(other).toHaveCSS("opacity", "0.45");
  await page.locator(".chapters").hover();
  await expect(other).toHaveCSS("opacity", "1");
  await page.mouse.move(1200, 400);
  await expect(other).toHaveCSS("opacity", "0.45");
  await page.locator(".chapters input").focus();
  await expect(other).toHaveCSS("opacity", "1");
});

test("the chapters stay as they are when you click another lesson", async ({ page }) => {
  await page.goto("/lesson/words/");
  const list = await page.locator(".chapters").elementHandle();
  await page.locator(".chapters a", { hasText: "Fix one letter" }).hover();
  const other = page.locator(".chapters section").first();
  await expect(other).toHaveCSS("opacity", "1");
  await page.locator(".chapters a", { hasText: "Fix one letter" }).click();
  await expect(page.locator("h1")).toHaveText("Fix one letter");
  await expect(page.locator(".chapters [aria-current]")).toContainText("Fix one letter");
  expect(await list.evaluate((old) => old.isConnected)).toBe(true);
  expect(await other.evaluate((chapter) => getComputedStyle(chapter).opacity)).toBe("1");
});

test("the link to every key stays at the bottom of the chapters", async ({ page }) => {
  await page.goto("/lesson/words/");
  const link = page.locator(".chapters").getByRole("link", { name: "See every key on one page" });
  await expect(link).toBeInViewport();
  await page.locator(".chapters").evaluate((list) => list.scrollTo(0, list.scrollHeight));
  await expect(link).toBeInViewport();
  // The last lesson ends above it.
  const last = (await page.locator(".chapters li").last().boundingBox())!;
  expect(last.y + last.height).toBeLessThan((await link.boundingBox())!.y);
});

test("the chapters list finds a lesson by its key or its name, also during a drill", async ({ page }) => {
  await openLesson(page, "words");
  const search = page.getByRole("searchbox", { name: "find a key or a lesson" });
  const rows = page.locator(".chapters li:visible");
  await search.click();
  // Typed key by key: the drill must not take them.
  await page.keyboard.type("ctrl+v");
  await expect(search).toHaveValue("ctrl+v");
  await expect(rows).toHaveCount(2);
  await search.fill("QUOTES");
  await expect(rows.first()).toContainText("Delete inside quotes");
  await search.fill("no such key");
  await expect(rows).toHaveCount(0);
  await expect(page.locator(".chapters")).toContainText("No lesson has that key or name.");
  await search.fill("");
  await expect(rows).toHaveCount(69);
  await search.fill("whole lines");
  await rows.first().click();
  await expect(page.locator("h1")).toHaveText("Whole lines");
});

test("on a narrow window the list opens above the lesson, and closes when you pick one", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto("/lesson/change-words/");
  const list = page.locator(".chapters");
  await expect(page.locator(".door")).toBeVisible();
  await expect(list).toBeHidden();
  await page.getByRole("button", { name: "chapters" }).click();
  await expect(list).toBeVisible();
  await page.locator(".chapters a", { hasText: "Whole lines" }).click();
  await expect(page.locator("h1")).toHaveText("Whole lines");
  await expect(list).toBeHidden();
});

const colour = (page: Page, name: string) =>
  page.evaluate((v) => getComputedStyle(document.documentElement).getPropertyValue(v), `--${name}`);

test("a picked theme is there before the app runs, on every page", async ({ page }) => {
  await page.goto("/settings/");
  await page.getByRole("button", { name: "everforest light", exact: true }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  const bg = await colour(page, "bg");
  expect(bg).not.toBe("#2b2d31");
  // The logo in the browser's tab has the theme's colours too.
  const icon = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute("href");
  expect(decodeURIComponent(icon!)).toContain(`--bg:${bg};`);
  await page.route("**/src/main.ts", (route) => route.abort());
  await page.goto("/lesson/words/");
  expect(await colour(page, "bg")).toBe(bg);
});

test("a picked font is there before the app runs, and the LazyVim screens still fit", async ({ page }) => {
  await page.goto("/settings/");
  const fonts = page.getByRole("group", { name: "font" }).getByRole("button");
  const names = await fonts.allTextContents();
  // Every font is there, and its characters are as wide as those of the first one.
  const widths = await page.evaluate(
    async (families) => {
      const pen = document.createElement("canvas").getContext("2d")!;
      return Promise.all(
        families.map(async (family) => {
          const loaded = await document.fonts.load(`100px "${family}"`);
          pen.font = `100px "${family}"`;
          return [loaded.length > 0, Math.round(pen.measureText("0").width), Math.round(pen.measureText("i").width)];
        }),
      );
    },
    ["Roboto Mono Variable", ...names.slice(1)],
  );
  expect(widths).toEqual(names.map(() => [true, 60, 60]));

  await page.getByRole("button", { name: "jetbrains mono" }).click();
  await expect(page.getByRole("button", { name: "jetbrains mono" })).toHaveAttribute("aria-pressed", "true");
  await page.route("**/src/main.ts", (route) => route.abort());
  await page.goto("/lesson/words/");
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--font"))).toBe('"jetbrains mono"');
});

test("a favourite theme moves to the top and can be the random one", async ({ page }) => {
  await page.goto("/settings/");
  const favourites = page.getByRole("list", { name: "Favourite themes" });
  await expect(favourites).toBeHidden();
  const star = page.getByRole("button", { name: "favourite: rose pine", exact: true });
  await star.focus();
  await page.keyboard.press("Enter");
  await expect(favourites.getByRole("button", { name: "rose pine", exact: true })).toBeVisible();
  await expect(star).toBeFocused();
  await page.reload();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await star.click();
  await expect(favourites).toBeHidden();
});

test("feedback is sent, and stays in the form when that fails", async ({ page }) => {
  let status = 502;
  const sent: string[] = [];
  await page.route("**/api/feedback", (route) => {
    sent.push(route.request().postData()!);
    return route.fulfill({ status });
  });
  await page.goto("/lesson/words/");
  await page.locator(".top").getByRole("link", { name: "feedback" }).click();
  await expect(page).toHaveURL(/\/feedback\/$/);
  const message = page.getByLabel("message");
  const send = page.getByRole("button", { name: "send" });
  await send.click();
  await expect(message).toBeFocused();
  expect(sent).toHaveLength(0);

  await message.fill("dw does nothing");
  await page.getByLabel("your email").fill("reader@example.com");
  await send.click();
  await expect(page.getByRole("status")).toContainText("was not sent");
  await expect(message).toHaveValue("dw does nothing");
  status = 204;
  await send.click();
  await expect(page.getByRole("status")).toContainText("Thank you");
  await expect(message).toHaveValue("");
  expect(sent[1]).toContain("dw does nothing");
  expect(sent[1]).toContain("reader@example.com");
});

test("the theme can follow the computer", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/settings/");
  await page.getByRole("group", { name: "auto switch theme" }).getByRole("button", { name: "on" }).click();
  await page.getByLabel(/^light/).selectOption("rose pine dawn");
  await page.getByLabel(/^dark/).selectOption("everforest");
  await expect(page.getByRole("button", { name: "everforest", exact: true, pressed: true })).toBeVisible();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.getByRole("button", { name: "rose pine dawn", exact: true, pressed: true })).toBeVisible();
  // Picking one by hand ends that.
  await page.getByRole("button", { name: "nord", exact: true }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.getByLabel(/^light/)).toBeHidden();
});

test("a theme of your own starts from another one and is saved", async ({ page }) => {
  await page.goto("/settings/");
  await page.getByRole("button", { name: "nord", exact: true }).click();
  const nord = await colour(page, "bg");
  await page.getByRole("button", { name: "custom" }).click();
  expect(await colour(page, "bg")).toBe(nord);
  await page.getByLabel("start from").selectOption("dracula");
  const text = await colour(page, "text");
  await page.getByLabel("accent").fill("#12ab34");
  await page.goto("/lesson/words/");
  await page.reload();
  expect(await colour(page, "accent")).toBe("#12ab34");
  expect(await colour(page, "text")).toBe(text);
});

test("a Vim keymap from the settings works in the drills and counts as the key it stands for", async ({ page }) => {
  await page.goto("/settings/");
  await page.getByRole("button", { name: "nord", exact: true }).click();
  const nord = await colour(page, "bg");
  const option = (group: string, name: string) =>
    page.getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true });
  await expect(option("leave insert mode", "esc")).toHaveAttribute("aria-pressed", "true");
  await option("leave insert mode", "jk").click();
  await option("H L", "on").click();
  await page.reload();
  await expect(option("leave insert mode", "jk")).toHaveAttribute("aria-pressed", "true");
  await expect(option("H L", "on")).toHaveAttribute("aria-pressed", "true");
  await expect(option("Y", "off")).toHaveAttribute("aria-pressed", "true");
  expect(await colour(page, "bg")).toBe(nord);
  await openLesson(page, "change-words");
  const { keys, par } = await drillOn(page);
  expect(keys).toMatch(/<Esc>$/);
  await press(page, keys.replace("<Esc>", "j"));
  // Longer than the 200 ms that the engine waits by itself.
  await page.waitForTimeout(400);
  await press(page, "k");
  await expect(page.locator(".message")).toHaveText("Clean");
  await expect(page.locator(".count")).toHaveText(`${par} / ${par} keys`);
  await expect(page.locator(".status")).toContainText(/^2\//);
});

test("settings that make no sense are left alone", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "vimonkey.settings",
      '{"theme":"gone","custom":true,"colours":["red;--x:url(//a)"],"favourites":3,"font":"x;--bg:red","esc":"q"}',
    ),
  );
  await page.goto("/settings/");
  await expect(page.locator("h1")).toHaveText("Settings");
  expect(await colour(page, "bg")).toBe("#2b2d31");
});

test("showing the file tree opens LazyVim's real one, and any key moves on", async ({ page }) => {
  await expect(async () => {
    await page.goto("/");
    await openLesson(page, "lazyvim-files");
    expect(await answer(page)).toBe(" e");
  }).toPass();
  const screen = page.locator(".screen");
  await expect(screen).toContainText("export function checkout");
  await expect(screen).not.toContainText("Explorer");
  // The real menu of what can follow space.
  await press(page, " ");
  await expect(screen).toContainText("+buffer");
  // All of it, without scrolling.
  await expect(screen).toContainText("+file/find");
  await expect(screen).toContainText("+tabs");
  await press(page, "e");
  await expect(screen).toContainText("Explorer");
  await expect(screen).toContainText("package.json");
  await page.waitForTimeout(350);
  await page.keyboard.press("j");
  await expect(page.locator(".status")).toContainText(/^2\//);
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await expect(screen).toBeVisible();
});

test("a LazyVim example shows the screen after each of its keys", async ({ page }) => {
  await page.goto("/lesson/lazyvim-files/");
  await page.getByRole("button", { name: "show example: space e", exact: true }).click();
  const screen = page.locator(".example:visible .screen");
  await expect(screen).toContainText("export function checkout");
  await expect(screen).not.toContainText("Explorer");
  await expect(screen).toContainText("+buffer");
  await expect(screen).toContainText("package.json");
  await expect(page.locator(".example:visible .slots li")).toHaveText(["space", "e"]);
  await expect(screen).not.toContainText("Explorer");
});

test("a LazyVim command says what a wrong key is for, then takes the right one", async ({ page }) => {
  await openLive(page, "lazyvim-files");
  const { goal, keys } = await drillOn(page);
  await press(page, " l");
  await expect(page.locator(".message")).toHaveText("That key is for: Lazy");
  await expect(page.locator(".status")).toContainText(/^1\//);
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("Solved, 2 over par: ");
  expect(goal.kind).toBe("command");
});

test("a wrong key in LazyVim shows its menu, and esc closes it", async ({ page }) => {
  await openLive(page, "lazyvim-tabs");
  const { keys, par } = await drillOn(page);
  const typed = page.locator(".slots .hit, .slots .over");
  const screen = page.locator(".screen");
  await press(page, " x");
  await expect(screen).toContainText("Quickfix List");
  await expect(typed).toHaveCount(0);
  await press(page, "<Esc>");
  await expect(screen).not.toContainText("Quickfix List");
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("Solved, 3 over par: ");
  await expect(screen).not.toContainText("Quickfix List");
  expect(par).toBe(3);
});

test("in a live exercise you can go anywhere and change anything first", async ({ page }) => {
  await openLive(page, "lazyvim-files");
  const { keys } = await drillOn(page);
  const screen = page.locator(".screen");
  await press(page, "ggdd");
  await expect(screen).not.toContainText("./api/orders");
  await press(page, "jji");
  await expect(screen).toContainText("INSERT");
  // Here the right keys are only text.
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("not in this place");
  await press(page, "<Esc>");
  await expect(screen).toContainText("NORMAL");
  await expect(screen).not.toContainText("./api/orders");
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("Solved, ");
});

test("an exercise that began with recorded screens goes live once LazyVim is there", async ({ page }) => {
  let go = () => {};
  const held = new Promise<void>((resolve) => (go = resolve));
  await page.route("**/*.gzip*", async (route) => {
    await held;
    await route.continue();
  });
  await openLesson(page, "lazyvim-files");
  const screen = page.locator(".screen");
  await press(page, "gg");
  await expect(page.locator(".message")).toContainText("This is a recording");
  go();
  await expect(page.locator(".message")).toHaveText("", { timeout: 15_000 });
  await press(page, "ggdd");
  await expect(screen).not.toContainText("./api/orders");
});

test("exercises for LazyVim start at once with recorded screens, also if Neovim never comes", async ({ page }) => {
  await page.route("**/*.gzip*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.abort();
  });
  await openLesson(page, "lazyvim-files");
  for (let i = 1; i <= 4; i++) {
    const { keys } = await drillOn(page);
    await press(page, keys);
    await expect(page.locator(".message")).toContainText("Clean");
    if (i < 4) await expect(page.locator(".status")).toContainText(`${i + 1}/4`);
  }
});

test("any key for the same LazyVim command counts", async ({ page }) => {
  await openLesson(page, "lazyvim-buffers");
  const names = new Set<string>();
  for (let i = 1; i <= 5; i++) {
    const drill = await drillOn(page);
    names.add(drill.prompt);
    await press(page, drill.best ?? drill.keys);
    await expect(page.locator(".message")).toContainText("Clean");
    if (i < 5) await expect(page.locator(".status")).toContainText(`${i + 1}/5`);
  }
  // Five commands, so five drills, and each one is another.
  expect(names.size).toBe(5);
  await expect(page.getByText("No shorter solution is known.")).toHaveCount(5);
  await expect(page.locator("h2", { hasText: "Switch files: passed" })).toBeVisible();
});

test("a drill that asks for one key does not take another key with the same command", async ({ page }) => {
  await openLesson(page, "tmux-split");
  for (let i = 1; i <= 5; i++) {
    const { prompt, keys } = await drillOn(page);
    if (prompt === "Open a pane on the right with tmux's own key") {
      await press(page, "<C-b>|");
      await expect(page.locator(".message")).toContainText("That works too");
      await press(page, "<C-b>%");
      await expect(page.locator(".message")).toContainText("Solved");
    } else {
      // Without that wish, tmux's own key is as good as the other one.
      await press(page, prompt === "Open a pane on the right" ? "<C-b>%" : keys);
      await expect(page.locator(".message")).toContainText("Clean");
    }
    if (i < 5) await expect(page.locator(".status")).toContainText(`${i + 1}/5`);
  }
  await expect(page.locator(".figures")).toBeVisible();
});

test("Vim keys that start like a LazyVim key still work", async ({ page }) => {
  await openLesson(page, "lazyvim-move-lines");
  await press(page, "G");
  await expect(page.locator(".cm-activeLineGutter")).not.toHaveText("1");
  await press(page, "gg");
  await expect(page.locator(".cm-activeLineGutter")).toHaveText("1");
});

test("flash labels the matches and jumps to one", async ({ page }) => {
  await openLesson(page, "lazyvim-flash");
  const keys = await shownKeys(page);
  await press(page, keys.slice(0, 3).join(""));
  await expect(page.locator(".flash-label", { hasText: keys[3]! })).toBeVisible();
  await press(page, keys[3]!);
  await expect(page.locator(".message")).toHaveText("Solved with the keys shown");
});

test("LazyVim keys stay out of the Vim lessons", async ({ page }) => {
  await openLesson(page, "words");
  await press(page, "s");
  await expect(page.locator(".flash-label")).toHaveCount(0);
  await expect(page.locator(".mode")).toHaveText(/insert/i);
});

test("LazyVim's text objects stay out of the Vim lessons", async ({ page }) => {
  await openLesson(page, "change-words");
  const code = await page.locator(".cm-content").textContent();
  await press(page, "daf");
  await expect(page.locator(".mode")).toHaveText("normal");
  expect(await page.locator(".cm-content").textContent()).toBe(code);
});

test("in the file tree a key acts on the file and never on the text", async ({ page }) => {
  await openLesson(page, "lazyvim-tree");
  await expect(page.locator(".mode")).toHaveText("file tree");
  const { keys } = await drillOn(page);
  const text = await page.locator(".cm-content").textContent();
  await press(page, keys === "d" ? "r" : "d");
  await expect(page.locator(".message")).toHaveText(`That key is for: ${keys === "d" ? "Rename" : "Delete"} this file`);
  expect(await page.locator(".cm-content").textContent()).toBe(text);
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("Solved, 1 over par: ");
});

test("tab belongs to LazyVim after space, and moves the focus otherwise", async ({ page }) => {
  await openLesson(page, "lazyvim-tabs");
  await press(page, " <Tab>l");
  await expect(page.locator(".message")).toContainText("Last Tab");
  await openLesson(page, "lazyvim-buffers");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "start over" })).toBeFocused();
});

test("every LazyVim key is on the reference page once, with a link to its lesson", async ({ page }) => {
  await page.goto("/lazyvim/");
  await page.getByRole("link", { name: "See every key on one page" }).click();
  await expect(page.locator("h1")).toHaveText("Every LazyVim key");
  await expect(page.getByText("191 of its 191 commands have an exercise")).toBeVisible();
  const { keys, panels } = keymap;
  const listed = await page
    .locator(".reference section")
    .evaluateAll((all) =>
      all.map((s) => [s.querySelector("h2")!.textContent, s.querySelectorAll("dt").length] as const),
    );
  const groups = listed.slice(
    0,
    listed.findIndex(([title]) => title === "Flash jumps"),
  );
  expect(groups.reduce((sum, [, n]) => sum + n, 0)).toBe(Object.keys(keys).length);
  expect(Object.fromEntries(listed)["Inside the file tree"]).toBe(Object.keys(panels.tree).length);
  await page.getByRole("link", { name: "Lazygit (Root Dir)" }).click();
  await expect(page.locator("h1")).toHaveText("History and lazygit");
});

test("the tmux course drills its keys, with either prefix, and shows examples", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "tmux", exact: true }).click();
  await page.getByRole("link", { name: "start: leave and come back" }).click();
  await expect(page.locator("h1")).toHaveText("Leave and come back");
  await page.getByRole("button", { name: "show example: tmux ls" }).click();
  const example = page.locator(".example:visible");
  await expect(example.locator(".screen")).toContainText("shop: 3 windows", { timeout: 12_000 });
  await openLesson(page, "tmux-split");
  await expect(page.locator(".screen")).toContainText("[shop]");
  await press(page, (await answer(page)).replace("<C-b>", "<C-a>"));
  await expect(page.locator(".message")).toContainText("Clean: ");
  await expect(page.locator(".status")).toContainText(/^2\//);
});

test("the chapters stand still beside a lesson, down to its footer", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/lesson/words/");
  const box = async (part: string) => (await page.locator(part).boundingBox())!;
  const before = await box(".side");
  expect(before.y + before.height).toBe(900);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(page.locator(".foot")).toBeInViewport({ ratio: 0.95 });
  expect((await box(".side")).y).toBeCloseTo(before.y, 0);
  expect((await box(".foot")).x).toBe((await box(".lesson")).x);
});

test("every kind of page fits a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  for (const path of ["/tmux/", "/lesson/words/", "/vim-keys/", "/run/", "/stats/", "/settings/", "/feedback/"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
  }
});

test("a shell command can be typed again after a mistake", async ({ page }) => {
  await expect(async () => {
    await page.goto("/");
    await openLesson(page, "tmux-leave");
    expect(await answer(page)).toBe("tmux ls<CR>");
  }).toPass();
  await press(page, "tmux lx<CR>");
  await expect(page.locator(".status")).toContainText(/^1\//);
  await press(page, "tmux ls<CR>");
  await expect(page.locator(".message")).toContainText("Solved, 8 over par: List your sessions");
});

test("the Vim cheat sheet links each key to its lesson", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See every key on one page" }).click();
  await expect(page).toHaveTitle("Vim cheat sheet: commands and motions to print");
  await page.getByRole("link", { name: "every a in the file" }).click();
  await expect(page.locator("h1")).toHaveText("Replace in the file");
});

test("the tmux page lists every key once and offers the settings", async ({ page }) => {
  await page.goto("/tmux-keys/");
  await expect(page.locator("h1")).toHaveText("Every tmux key");
  await expect(page.locator(".top nav [aria-current]")).toHaveText("tmux");
  const listed = await page
    .locator(".reference section")
    .evaluateAll((all) =>
      all.map((s) => [s.querySelector("h2")!.textContent, s.querySelectorAll("dt").length] as const),
    );
  const copyMode = listed.findIndex(([title]) => title === "In copy mode");
  expect(listed.slice(0, copyMode).reduce((sum, [, n]) => sum + n, 0)).toBe(Object.keys(tmux.tmux).length);
  expect(listed[copyMode]![1]).toBe(Object.keys(tmux.copy).length);
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "the settings from this course" }).click(),
  ]);
  expect(readFileSync(await file.path(), "utf8")).toContain("set -g prefix2 C-a");
});

test("a run ends with your keys next to the shortest ones, most wasted first", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  await page.getByRole("button", { name: "lazyvim", exact: true }).click();
  const prompts: string[] = [];
  // More extra keys than any lesson's own answer wastes.
  for (const extra of ["", "<Esc>".repeat(6)]) {
    await expect(page.locator(".prompt")).not.toBeEmpty();
    prompts.push((await page.locator(".prompt").textContent())!);
    const keys = await shownKeys(page);
    await press(page, extra + keys.join(""));
    // It is there for a moment only, too short for `expect` to see it for sure.
    await page.waitForFunction(() => document.querySelector(".message")!.textContent.includes("Solved"));
    await page.clock.runFor(200);
    await expect(page.locator(".message")).toHaveText("");
  }
  await page.clock.runFor(31_000);
  const rows = page.locator(".solutions li");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText(prompts[1]!);
  await expect(rows.first()).toContainText("shortest");
  await expect(rows.nth(1)).toContainText(prompts[0]!);
});

test("the + register works without touching the real clipboard", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).touched = 0;
    for (const name of ["readText", "writeText"])
      Object.defineProperty(navigator.clipboard, name, {
        value: async () => {
          (window as any).touched++;
          return "";
        },
      });
  });
  await openLesson(page, "clipboard");
  for (let i = 1; i <= 10; i++) {
    await press(page, (await shownKeys(page)).join(""));
    await expect(page.locator(".message")).toHaveText("Solved with the keys shown");
    if (i < 10) await expect(page.locator(".status")).toContainText(`${i + 1}/10`);
  }
  await expect(page.locator(".solutions li")).toHaveCount(10);
  expect(await page.evaluate(() => (window as any).touched)).toBe(0);
});

test("a file command says what a wrong one is for, and ZZ counts as :wq", async ({ page }) => {
  await expect(async () => {
    await page.goto("/");
    await openLesson(page, "save-quit");
    expect(await page.locator(".prompt").textContent()).toBe("Save the file and close it");
  }).toPass();
  await press(page, ":w<CR>");
  await expect(page.locator(".message")).toHaveText("That key is for: Save");
  await press(page, "ZZ");
  await expect(page.locator(".message")).toContainText("Save and quit");
});

test("scrolling with zz solves a drill on its own", async ({ page }) => {
  await openLesson(page, "scroll-line");
  const keys = await shownKeys(page);
  await press(page, "l");
  await expect(page.locator(".message")).toHaveText("");
  await press(page, keys.join(""));
  await expect(page.locator(".message")).toHaveText("Solved, 1 over par");
});

test("every place a replace has to change is marked", async ({ page }) => {
  await openLesson(page, "replace-file");
  const word = (await page.locator(".prompt").textContent())!.match(/every "(\w+)"/)![1]!;
  const marked = await page.locator(".mark-cut").allTextContents();
  expect(marked.length).toBeGreaterThan(2);
  expect(new Set(marked)).toEqual(new Set([word]));
});
