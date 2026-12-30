import { test, expect } from "playwright/test";
import { projects, exhibits, districts } from "../src/content.js";

import { navigate } from "../src/navigation.js";
import {
  lanes,
  roads,
  parking,
  buildings,
  stadium,
  inLake,
  positionStop,
  start,
  tourStart,
  pit,
  hitsPitWall,
  onPitPad,
} from "../src/network.js";

test("all 17 parking bays align with open road and the tour has room to drive", () => {
  const stops = [...exhibits, ...districts].map(positionStop).map(parking);
  expect(stops).toHaveLength(17);
  expect(lanes.reduce((n, r) => n + r.line.at(-1).along, 0)).toBeGreaterThan(38000);
  for (const p of stops) {
    expect(Number.isFinite(p.heading)).toBeTruthy();
    expect(inLake(p.x, p.y)).toBeFalsy();
    expect(
      [...buildings, stadium].some(
        (b) => p.x > b.x - 22 && p.x < b.x + b.w + 22 && p.y > b.y - 22 && p.y < b.y + b.d + 22,
      ),
    ).toBeFalsy();
    expect(roads.some((r) => Math.hypot(p.x - r.x1, p.y - r.y1) < 100)).toBeTruthy();
  }
});

const bay = (id) => parking(positionStop({ id }));
test("route planner follows road junctions, recovers from missed turns and reaches every stop", () => {
  const garage = bay("grid-f1-racing"),
    dock = bay("tx-flood");
  const exit = navigate(garage, dock);
  expect([...new Set(exit.path.map((p) => p.lane?.id).filter(Boolean))]).toEqual([
    "pit",
    "projects",
    "marina",
  ]);
  expect(exit.total).toBeGreaterThan(1900);
  expect(exit.path.some((p) => inLake(p.x, p.y, 22))).toBeFalsy();
  const fork = navigate({ x: 2750, y: 4200, heading: 2.1 }, dock);
  expect(fork.instruction).toMatch(/Right.*Lake Shore/i);
  expect(fork.meters).toBeLessThan(24);
  expect(navigate({ x: 2410, y: 4500, heading: 2.8 }, dock).instruction).toMatch(/U-turn/);
  const reverse = navigate({ x: 1540, y: 4460, heading: -2.6 }, dock);
  expect(reverse.path.some((p) => p.x === 1140 && p.y === 4080)).toBeTruthy();
  for (const { id } of [...exhibits, ...districts]) {
    const stop = bay(id);
    const route = navigate({ ...start, heading: Math.PI }, stop);
    expect(route.path.at(-1).x).toBeCloseTo(stop.x);
    expect(route.path.at(-1).y).toBeCloseTo(stop.y);
    expect(route.path.every((p, i) => !i || p.at >= route.path[i - 1].at)).toBeTruthy();
  }
  expect(onPitPad({ x: pit.apron, y: pit.y })).toBeFalsy();
  expect(onPitPad(garage)).toBeTruthy();
  for (const sign of [-1, 1]) expect(hitsPitWall(pit.x, pit.y + pit.wall * sign, 22)).toBeTruthy();
  for (let x = pit.apron; x > pit.x - pit.halfLength - 30; x -= 10)
    expect(hitsPitWall(x, pit.y, 22)).toBeFalsy();
});

test("westbound opening leg gives the correct parking side and flows into the garage", () => {
  const lab = bay("maxel-lab");
  const work = bay("togetherwork");
  expect(navigate(tourStart, lab).instruction).toBe("Park on the left");
  expect(navigate({ ...lab, heading: lab.heading + Math.PI }, work).instruction).toBe(
    "Park on the right",
  );
  const toGrid = navigate({ ...work, heading: work.heading + Math.PI }, bay("grid-f1-racing"));
  expect(toGrid.instruction).not.toMatch(/U-turn/);
  expect(toGrid.path.some((p) => p.lane?.id === "pit")).toBe(true);
});

async function visitCurrentRoles(page) {
  for (const [id, title] of [
    ["maxel-lab", "Maxel Lab · UPenn"],
    ["togetherwork", "Togetherwork"],
  ]) {
    await expect(page.locator("#checkpointName")).toHaveText(title);
    await expect(page.locator("#checkpointDirection")).not.toContainText("U-turn");
    await page.click("#quickJump", { timeout: 20000 });
    await page.click("#promptOpen");
    await expect(page).toHaveURL(new RegExp("#experience/" + id + "$"));
    await page.click("#tourNext");
    await expect(page.locator("dialog")).toBeHidden();
  }
  await expect(page.locator("#checkpointName")).toContainText("GRID");
  await expect(page.locator("#checkpointDirection")).not.toContainText("U-turn");
  await expect(page.locator("#boostValue")).toHaveText("LOCKED");
}

async function enterPit(page) {
  await page.click("#quickJump");
  await expect(page.locator("#interactionPrompt")).toBeHidden();
  await expect(page.locator("#checkpointDirection")).toContainText("drive in");
  await page.keyboard.press("e");
  await expect(page.locator("dialog")).toBeHidden();
  await page.keyboard.down("w");
  await page.locator("#garageStage:not([hidden]),dialog[open]").first().waitFor({ timeout: 15000 });
  await page.keyboard.up("w");
}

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
    for (const url of [p.link, p.demo].filter(Boolean))
      expect(new URL(url).protocol).toBe("https:");
});

test("tour loads 3D and effects, parks, opens GRID, and resumes", async ({ page }) => {
  test.setTimeout(90000);
  const assets = [];
  const shaderErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && /WebGL|shader|framebuffer/i.test(msg.text()))
      shaderErrors.push(msg.text().slice(-450));
  });
  page.on("response", (r) => {
    if (r.ok()) assets.push(r.url());
  });
  await page.goto("/");
  await expect(page.locator("#driveView")).toHaveClass(/has-city/);
  await page.click("#startHighlights");
  // Software WebGL can spend several seconds compiling the first HDR frame.
  await expect
    .poll(() => assets.some((url) => url.endsWith("impact-ring.efk")), { timeout: 15000 })
    .toBeTruthy();
  await expect
    .poll(() => assets.some((url) => url.includes("jolt-physics") && url.endsWith(".wasm")))
    .toBeTruthy();
  await expect(page.locator("#boostValue")).toHaveText("LOCKED");
  await page.keyboard.down("Shift");
  await page.waitForTimeout(350);
  await expect(page.locator("#speedValue")).toHaveText("000");
  await page.keyboard.up("Shift");
  await page.keyboard.down("w");
  await expect(page.locator("#speedValue")).not.toHaveText("000");
  await page.keyboard.up("w");
  await page.keyboard.press("r");
  await page.keyboard.press("v");
  await expect(page.locator("#driveView")).toHaveAttribute("data-camera", "close");
  await visitCurrentRoles(page);
  await enterPit(page);
  await expect(page.locator("#garageStage")).toBeVisible();
  await page.click("#skipGarage");
  await expect(page.locator("#boostValue")).toHaveText("LOCKED");
  await expect(page.locator(".pit-leave")).toBeVisible();
  await expect.poll(() => page.locator("video").evaluate((v) => v.currentTime)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Qualify" }).click();
  await expect(page.locator(".grid-still")).toHaveAttribute("src", /Training-Report.png$/);
  await expect
    .poll(() => page.locator(".grid-still").evaluate((img) => img.naturalWidth))
    .toBeGreaterThan(0);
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
  await expect(page.locator("#garagePhase")).toHaveText("Fitting the booster");
  await expect(page.locator("#boostValue")).toHaveText("LOCKED");
  await expect(page.locator("#boostNotice")).toBeVisible({ timeout: 12000 });
  await expect(page.locator("#boostValue")).toHaveText("100%");
  await expect(page.locator("#checkpointName")).toHaveText("TxFlood");
  await expect(page.locator("#driveView")).toBeFocused();
  await page.keyboard.down("Shift");
  await expect(page.locator("#speedValue")).not.toHaveText("000");
  await expect(page.locator("#boostValue")).not.toHaveText("100%");
  await page.keyboard.up("Shift");
  expect(shaderErrors).toEqual([]);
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
  await expect(page.locator(".mini-stop")).toHaveCount(10);
  const tour = [
    "maxel-lab",
    "togetherwork",
    "grid-f1-racing",
    "tx-flood",
    "roboticsops",
    "scorecastml",
    "education",
    "fifa",
    "foodscope",
    "axiom",
  ];
  for (const [index, id] of tour.entries()) {
    if (id === "education")
      await expect(page.locator("#checkpointName")).toHaveText("University Lane");
    if (id === "grid-f1-racing") await enterPit(page);
    else {
      await page.click("#quickJump");
      await page.click("#promptOpen");
    }
    if (id === "education") {
      await expect(page.locator("#dialogTitle")).toHaveText("UT Austin");
      await expect(page.locator(".study-card").first()).toContainText("M.S. Data Science");
      await expect(page.locator("#tourNext")).toContainText("FIFA");
    } else {
      const category = exhibits.find((entry) => entry.id === id).type;
      await expect(page).toHaveURL(new RegExp("#" + category + "/" + id + "$"));
    }
    if (id === "roboticsops") {
      await expect(page.locator("#dialogContent")).toContainText("NVIDIA Developer Program");
      await expect(page.locator(".fleet-list > div")).toHaveCount(4);
    }
    await expect(page.locator("#dialogKicker")).toContainText(
      String(index + 1).padStart(2, "0") + " / 10",
    );
    if (id === "axiom") {
      await expect(page.locator("#tourNext")).toContainText("Finish tour");
      await expect(page.locator("#dialogContent a")).toHaveCount(2);
    }
    await page.click(id === "grid-f1-racing" ? "#dialogClose" : "#tourNext");
    await expect(page.locator("dialog")).toBeHidden();
  }
  await expect(page.locator("#checkpointName")).toHaveText("Highlights complete");
  await expect(page.locator("#checkpointName")).toBeVisible();
  await expect(page.locator("#quickJump")).toBeHidden();
});

test("project deep links and the full work archive are independent of driving", async ({
  page,
}) => {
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
  test.setTimeout(60000);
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
  await expect(page.locator('[data-control="boost"]')).toBeDisabled();
  await visitCurrentRoles(page);
  await page.tap("#quickJump", { timeout: 20000 });
  const pedal = await page.locator('[data-control="accelerate"]').boundingBox();
  await page.mouse.move(pedal.x + pedal.width / 2, pedal.y + pedal.height / 2);
  await page.mouse.down();
  await page.waitForSelector("dialog[open]", { timeout: 15000 });
  await page.mouse.up();
  await expect(page.locator('[data-control="boost"]')).toBeDisabled();
  await expect(page.locator(".demo-link")).toBeVisible();
  await page.tap(".pit-leave");
  await expect(page.locator('[data-control="boost"]')).toBeEnabled();
  await expect(page.locator("#garageStage")).toBeHidden();
  await page.close();
});

test("TxFlood deep link shows archived output and works on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/#project/tx-flood");
  await expect(page.locator("#tourNext")).toBeHidden();
  await expect(page.locator(".flood-snapshot")).toContainText("21 Nov 2026");
  await expect(page.locator(".gauge-line .synthetic")).toHaveCount(3);
  await expect(page.locator(".gauge-list button").first()).toContainText("0.611");
  await expect(page.getByRole("link", { name: /Terminal output/ })).toHaveAttribute(
    "href",
    /tx-flood\/blob\/[a-f0-9]+\/README.md#example-terminal-output$/,
  );
  const content = page.locator("#dialogContent");
  expect(await content.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole("button", { name: /Waller Creek/ }).press("Enter");
  await expect(page.locator(".gauge-inspector")).toContainText("7 ft");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#projects$/);
});

test("research table preserves the published measurements", async ({ page }) => {
  await page.goto("/#project/shared-mistake");
  const rows = page.locator(".research-results tbody tr");
  await expect(rows).toHaveCount(6);
  await expect(rows.last().locator("td")).toHaveText(["100%", "0.959", "0.071"]);
});

test("map travel opens the right campus, employer and project panels", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page.click("#freeDrive");
  await expect(page.locator("#atlas .atlas-pin")).toHaveCount(17);
  for (const [stop, theme] of [
    ["education", "ut"],
    ["launchcode", "launchcode"],
    ["togetherwork", "togetherwork"],
    ["scorecastml", "court"],
    ["tx-flood", "water"],
    ["fifa", "stadium"],
  ]) {
    await page.click("#sceneMapToggle", { timeout: 20000 });
    if (stop === "scorecastml")
      await page.getByRole("button", { name: "Travel to ScorecastML" }).click();
    else await page.click('[data-stop="' + stop + '"]');
    await page.click("#promptOpen");
    await expect(page.locator("dialog")).toHaveAttribute("data-scene", theme);
    if (stop === "education") {
      for (const name of ["Computational Engineering", "Economics", "Data Science", "LaunchCode"])
        await expect(page.locator("#dialogContent")).toContainText(name);
    }
    if (["ut", "launchcode", "togetherwork"].includes(theme))
      await expect
        .poll(() => page.locator(".stop-hero img").evaluate((img) => img.naturalWidth))
        .toBeGreaterThan(0);
    if (stop === "tx-flood") {
      await expect(page.locator("#dialogContent")).toContainText(
        "Computational Engineering capstone",
      );
      await expect(page.locator(".gauge-list button")).toHaveCount(6);
      await expect(page.locator(".gauge-inspector")).toContainText("USGS");
      await page.getByRole("button", { name: /Shoal Creek · Steck/ }).click();
      await expect(page.locator(".gauge-inspector")).toContainText("Synthetic fallback");
      await expect(page.locator(".gauge-inspector")).toContainText("8.5 ft");
      await page.click('[data-scenario="higher"]');
      await expect(page.locator(".gauge-reading strong")).toHaveText("HIGHER");
    }
    await page.click("#dialogClose");
    await expect(page.locator("dialog")).toBeHidden();
  }
});

test("Map can route to a destination without moving the car", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page.click("#freeDrive");
  const marker = page.locator("#miniMapCar");
  const x = await marker.getAttribute("cx");
  await page.click("#sceneMapToggle", { timeout: 20000 });
  await page.click('[data-travel="route"]');
  await page.click('[data-stop="education"]');
  await expect(marker).toHaveAttribute("cx", x);
  await expect(page.locator("#checkpointName")).toContainText("University Lane");
  await expect(page.locator("#routeMiniMap .active-route")).toHaveAttribute("d", /^M.+L/);
  await expect(page.locator("#interactionPrompt")).toBeHidden();
  await page.click("#quickJump");
  await expect(page.locator("#checkpointNav")).toBeHidden();
  await expect(page.locator("#routeMiniMap .active-route")).toHaveAttribute("d", "");
});

test("short screens can switch to night and opt in to driving audio", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 960, height: 600 });
  await page.addInitScript(() => {
    // Monitor the rendered output without requesting microphone permission.
    window.outputMeters = [];
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (output, ...args) {
      if (output === this.context.destination) {
        const meter = this.context.createAnalyser();
        connect.call(this, meter);
        window.outputMeters.push(meter);
      }
      return connect.call(this, output, ...args);
    };
  });
  await page.goto("/");
  await page.click("#freeDrive");
  await page.click('button[data-atmosphere="night"]', { timeout: 20000 });
  await expect(page.locator("#driveView")).toHaveAttribute("data-atmosphere", "night");
  const toggle = page.locator("#engineAudioToggle");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  // A library may have connected a silent node. Check samples across every output.
  const audible = () =>
    page.evaluate(() =>
      window.outputMeters.some((meter) => {
        if (meter.context.state !== "running") return false;
        const data = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(data);
        return data.some((v) => Math.abs(v) > 0.0001);
      }),
    );
  expect(await audible()).toBe(false);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  await expect.poll(audible).toBe(true);
  await page.keyboard.up("w");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect.poll(audible).toBe(false);
  expect(
    await page.evaluate(() => window.outputMeters.some((m) => m.context.state === "closed")),
  ).toBe(true);
});

test("recruiter view searches the archive without loading the driving scene", async ({ page }) => {
  const resources = [];
  page.on("request", (request) => resources.push(request.url()));
  await page.goto("/#portfolio");
  await expect(page.locator("#currentRoles button")).toHaveCount(3);
  await page.getByRole("button", { name: /Togetherwork/ }).click();
  await expect(page.locator("#dialogTitle")).toContainText("Togetherwork");
  await page.keyboard.press("Escape");
  await expect(page.locator("#currentRoles button").first()).toBeFocused();
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await page.locator("#projectQuery").fill("warehouse FastAPI");
  await expect(page.locator(".project-card")).toHaveCount(1);
  const card = page.locator('[data-project="roboticsops"]');
  await card.click();
  await expect(page).toHaveURL(/#project\/roboticsops$/);
  await expect(page.locator(".copy-link")).toBeVisible();
  await page.goBack();
  await expect(card).toBeFocused();
  await expect(page.locator("#projectQuery")).toHaveValue("warehouse FastAPI");
  await page.locator("#projectQuery").fill("not-a-match");
  await expect(page.locator(".no-projects")).toBeVisible();
  await page.locator(".project-card-more").click();
  await page.locator("#projectFilters").getByText("Live demos").click();
  await expect(page.locator(".project-card")).toHaveCount(projects.filter((p) => p.demo).length);
  expect(resources.filter((url) => /\/city[-.]|\.wasm|\.mp4/.test(url))).toEqual([]);
  await page.locator("#portfolioToggle").click();
  await expect(page.locator("#driveView")).toHaveClass(/has-city/);
});

test("phone navigation, filters and printable profile work independently of the current search", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/#portfolio");
  await expect(page.locator('.primary-nav a[href="#contact"]')).toBeInViewport({ ratio: 0.98 });
  await page.locator('.primary-nav a[href="#projects"]').click();
  await page.selectOption("#compactFilter", "Research");
  await expect(page.locator('[data-project="football-value"]')).toBeVisible();
  await page.locator("#projectQuery").fill("XGBoost");
  await expect(page.locator(".project-card")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#printSummary")).toContainText("Axiom Finance");
  await expect(page.locator("#printSummary")).toContainText("TxFlood");
  const pdf = await page.pdf({ format: "Letter" });
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
});
