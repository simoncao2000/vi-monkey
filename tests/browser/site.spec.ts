import type { Page } from "@playwright/test";
import { expect, test } from "./app.ts";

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

test("the header stays in view, and the exercises start below it", async ({ page }) => {
  await page.goto("/lesson/till-char/");
  await page.getByRole("button", { name: "start the exercises" }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const header = (await page.locator(".top").boundingBox())!;
  expect(header.y).toBe(0);
  await expect.poll(async () => (await page.locator(".exercise-top").boundingBox())!.y).toBeGreaterThan(header.height);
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

test("every kind of page fits a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  for (const path of [
    "/tmux/",
    "/lesson/words/",
    "/exam/vim-first-steps/",
    "/vim-keys/",
    "/run/",
    "/stats/",
    "/settings/",
    "/feedback/",
  ]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
  }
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
