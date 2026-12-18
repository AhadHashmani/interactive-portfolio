import { test, expect } from "playwright/test";
import { projects, exhibits } from "../src/content.js";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("all project stops resolve and public links use HTTPS", () => {
  const ids = new Set(projects.map((project) => project.id));
  expect(ids.size).toBe(projects.length);
  for (const p of exhibits.filter((p) => p.type === "project"))
    expect(ids.has(p.contentId)).toBeTruthy();
  for (const p of projects)
    for (const url of [p.link, p.demo].filter(Boolean)) expect(new URL(url).protocol).toBe("https:");
});

test("tour loads 3D and effects, parks, opens GRID, and resumes", async ({ page }) => {
  const assets = [];
  page.on("response", (r) => {
    if (r.ok()) assets.push(r.url());
  });
  await page.goto("/");
  await expect(page.locator("#driveView")).toHaveClass(/has-city/);
  await page.click("#startHighlights");
  await expect.poll(() => assets.some((url) => url.endsWith("impact-ring.efk"))).toBeTruthy();
  await expect
    .poll(() => assets.some((url) => url.includes("jolt-physics") && url.endsWith(".wasm")))
    .toBeTruthy();
  await page.keyboard.down("w");
  await expect(page.locator("#speedValue")).not.toHaveText("000");
  await page.keyboard.up("w");
  await page.keyboard.press("r");
  await page.keyboard.press("v");
  await expect(page.locator("#driveView")).toHaveAttribute("data-camera", "close");
  await page.click("#quickJump");
  await expect(page.locator("#promptTitle")).toContainText("GRID");
  await page.keyboard.press("e");
  await expect(page.locator("#dialogTitle")).toContainText("Neuro Racing");
  await expect(page.locator(".demo-link")).toHaveAttribute(
    "href",
    "https://ahadhashmani.github.io/grid-f1-racing/",
  );
  await expect(page.getByRole("link", { name: /Open repository/ })).toHaveAttribute(
    "href",
    /AhadHashmani\/grid-f1-racing$/,
  );
  await page.keyboard.press("Escape");
  await expect(page.locator("#checkpointName")).toHaveText("TxFlood");
  await expect(page.locator("#driveView")).toBeFocused();
  await page.click(".wordmark");
  await expect(page.locator("#welcomeCard")).toBeVisible();
});

test("Canvas fallback can finish the full route without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.includes("webgl") ? null : original.call(this, kind, ...args);
    };
  });
  await page.goto("/");
  await page.click("#startHighlights");
  for (const id of ["grid-f1-racing", "tx-flood", "roboticsops", "scorecastml"]) {
    await page.click("#quickJump");
    await page.click("#promptOpen");
    await expect(page).toHaveURL(new RegExp("#project/" + id + "$"));
    await page.click("#dialogClose");
    await expect(page.locator("dialog")).toBeHidden();
  }
  await expect(page.locator("#checkpointName")).toHaveText("Highlights complete");
  await expect(page.locator("#quickJump")).toBeHidden();
});

test("project deep links and the full work archive are independent of driving", async ({ page }) => {
  await page.goto("/#project/football-value");
  await expect(page.locator("#dialogContent")).toContainText("1,538");
  await page.click("#dialogClose");
  await expect(page).toHaveURL(/#projects$/);
  await page.locator(".project-card-more").click();
  await expect(page.locator("#projectList .project-card")).toHaveCount(projects.length);
  await page.getByRole("button", { name: "Read about FuelLog" }).click();
  await expect(page.locator(".demo-link")).toHaveAttribute("href", /fuellog\/$/);
});

test("touch layout, reduced motion and direct project access", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  await page.goto("/");
  await page.tap("#carSpot");
  await expect(page.locator("#dialogTitle")).toContainText("GRID");
  await page.tap("#dialogClose");
  await page.tap("#startHighlights");
  await expect(page.locator("#touchControls")).toBeVisible();
  await page.tap("#quickJump");
  await page.tap("#promptOpen");
  await expect(page.locator(".demo-link")).toBeVisible();
  await page.close();
});

test("research table preserves the published measurements", async ({ page }) => {
  await page.goto("/#project/shared-mistake");
  const rows = page.locator(".research-results tbody tr");
  await expect(rows).toHaveCount(6);
  await expect(rows.last().locator("td")).toHaveText(["100%", "0.959", "0.071"]);
});
