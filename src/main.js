import "@fontsource/barlow-condensed/latin-800-italic.css";
import { animate, stagger } from "motion";
import { navigate } from "./navigation.js";
import { setupAtlas, positionOnMap, drawMapRoute } from "./atlas.js";
import { paintSunset } from "./sunset.js";

import {
  community,
  districts as districtData,
  education,
  exhibits as exhibitData,
  experience,
  profile,
  projects,
  skillGroups,
} from "./content.js";

import {
  world, start, roads as ROAD_SEGMENTS, lanes, junctions as ROAD_INTERSECTIONS,
  buildings as BUILDINGS, stadium as STADIUM, fountain as FOUNTAIN,
  positionStop, parking, reserved, inLake, pit, onPitPad, hitsPitWall, offset,
} from "./network.js";
import { brand, decorateStop, gridMedia, floodSnapshot, fleetSnapshot } from "./exhibits.js";
const districts = districtData.map(positionStop);
const exhibits = exhibitData.map(positionStop);
const WORLD_SCALE = 1.65;
const DRIVE = {
  worldWidth: world.width,
  worldHeight: world.height,
  cameraDistance: 160 * WORLD_SCALE,
  cameraHeight: 125 * WORLD_SCALE,
  roadWidth: 156 * WORLD_SCALE,
  exhibitOffset: 96 * WORLD_SCALE,
  horizon: 0.28,
  focalLength: 0.72,
  maxForwardSpeed: 245,
  maxReverseSpeed: 72,
  acceleration: 375,
  braking: 600,
  coast: 245,
  maxSteering: 2.18,
  driftSteering: 2.8,
  offRoadSpeedRatio: 0.85,
  interactionRadius: 128 * WORLD_SCALE,
  interactionExitRadius: 160 * WORLD_SCALE,
  interactionSpeed: 48,
  cameraSmoothing: 5.8,
  boostDrain: 12.5,
  boostRecharge: 16,
  boostSpeedMultiplier: 1.5,
  fixedStep: 1 / 60,
};

const engineAudio = { context: null, oscillator: null, gain: null, enabled: false };
let skipHashChange = false;

const CAMERA_PRESETS = {
  chase: { label: "CHASE", distance: 1, height: 1, focal: 1, horizon: 0.28, carY: 0.82, carScale: 0.96 },
  close: { label: "CLOSE", distance: 0.64, height: 0.78, focal: 1.14, horizon: 0.255, carY: 0.84, carScale: 1.14 },
  wide: { label: "WIDE", distance: 1.42, height: 1.45, focal: 0.84, horizon: 0.32, carY: 0.78, carScale: 0.82 },
};

const CHECKPOINT_ORDER = ["experience", "education", "projects", "skills", "contact"];
const FEATURED_PROJECTS = ["grid-f1-racing", "tx-flood", "roboticsops", "scorecastml"];
const HIGHLIGHT_ORDER = [...FEATURED_PROJECTS, "education", "togetherwork", "maxel-lab", "fifa", "foodscope", "axiom"];
const CHECKPOINT_STORAGE_KEY = "portfolio-drive-checkpoints-v1";
const STICKER_STORAGE_KEY = "portfolio-drive-stickers-v1";

const STICKERS = [
  { id: "grid-f1-racing", label: "GRID", mark: "01", color: "#ff6033" },
  { id: "togetherwork", label: "Togetherwork", mark: "TW", color: "#b9e68a" },
  { id: "maxel-lab", label: "Maxel Lab", mark: "M", color: "#90d6bd" },
  { id: "fifa", label: "World Cup", mark: "🏆", color: "#e2c774", trophy: true },
  { id: "foodscope", label: "FoodScope", mark: "FS", color: "#e8a480" },
  { id: "axiom", label: "Axiom", mark: "AX", color: "#8bb8e7" },
  { id: "education", label: "UT Austin", mark: "UT", color: "#e39b75" },
  { id: "projects", label: "Projects", mark: "H₂O", color: "#8bd8e2" },
  { id: "skills", label: "Toolkit", mark: "</>", color: "#d4a5f5" },
  { id: "contact", label: "Contact", mark: "AH", color: "#8bd8e2" },
];

const EMPLOYER_BRANDS = {
  togetherwork: { name: "TOGETHERWORK", mark: "t", color: "#a9cf72", style: "together" },
  "maxel-lab": { name: "MAXEL LAB", mark: "M", color: "#76cbb5", style: "maxel" },
  fifa: { name: "FIFA WORLD CUP 26", mark: "26", color: "#d7b24e", style: "fifa" },
  foodscope: { name: "FOODSCOPE AI", mark: "F", color: "#db9373", style: "food" },
  axiom: { name: "AXIOM FINANCE", mark: "A", color: "#83a9d8", style: "axiom" },
};

const PARKING_BAY = {
  offset: 53 * WORLD_SCALE,
  halfWidth: 12 * WORLD_SCALE,
  halfLength: 30 * WORLD_SCALE,
  interactionRadius: 48 * WORLD_SCALE,
  interactionExitRadius: 66 * WORLD_SCALE,
};

const RENDER_DISTANCE = 2600 * WORLD_SCALE;
const SCENERY_TREES = [];
const SCENERY_STREETLIGHTS = [];
const canvas = document.querySelector("#worldCanvas");
const context = canvas.getContext("2d");
const TREE_SPRITES = createTreeSprites();
const driveView = document.querySelector("#driveView");
const atmosphereCanvas = document.querySelector("#atmosphereCanvas");
let atmosphereRenderer;
let city;
let fallback = false;
function useFallback(error) {
  console.warn("Using Canvas driving view", error);
  city = null;
  fallback = true;
  driveView.classList.remove("has-city");
  document.querySelector("#city").hidden = true;
  atmosphereRenderer = createAtmosphereRenderer(atmosphereCanvas);
  resizeCanvas();
}
const portfolioView = document.querySelector("#portfolioView");
const welcomeCard = document.querySelector("#welcomeCard");
const driveHud = document.querySelector("#driveHud");
const driveHelp = document.querySelector("#driveHelp");
const mapLegend = document.querySelector("#mapLegend");
const dialog = document.querySelector("#contentDialog");
const dialogContent = document.querySelector("#dialogContent");
const dialogKicker = document.querySelector("#dialogKicker");
const announcer = document.querySelector("#announcer");
const stickerShelf = document.querySelector("#stickerShelf");

const game = {
  width: 0,
  height: 0,
  pixelRatio: 1,
  qualityScale: 1,
  averageFrameTime: 16.7,
  lastQualityCheck: 0,
  lastWorldRender: 0,
  renderElapsed: 0,
  visualTime: 0,
  lastFrame: 0,
  accumulator: 0,
  running: false,
  driving: false,
  dialogOpen: false,
  previousView: "drive",
  previousHash: "#home",
  dialogOrigin: null,
  dialogHistoryEntry: false,
  activePrompt: null,
  completedStop: null,
  previousPrompt: null,
  district: null,
  atmosphere: "golden-hour",
  cameraMode: "chase",
  hudVisible: true,
  checkpointIndex: 0,
  highlightIndex: 0,
  routeMode: "highlights",
  txFloodScenario: "lower",
  car: { x: start.x, y: start.y, heading: -Math.PI / 2, speed: 0, steering: 0, visualSteer: 0, visualRoll: 0, visualPitch: 0, braking: false, driftAngle: 0, boosting: false },
  camera: { x: start.x, y: start.y, heading: -Math.PI / 2 },
  previousCamera: { x: start.x, y: start.y, heading: -Math.PI / 2 },
  keys: new Set(),
  pointers: new Map(),
  completedCheckpoints: new Set(),
  earnedStickers: new Set(),
  boostCharge: 0,
  boostUnlocked: false,
  garage: null,
  pitVisit: false,
  navigation: null,
  destination: null,
  effects: [],
  frameError: "",
  lastHudUpdate: 0,
  stuckTimer: 0,
};

const projection = {
  forwardX: 0,
  forwardY: -1,
  rightX: 1,
  rightY: 0,
  cameraX: 0,
  cameraY: 0,
  focal: 0,
  cameraHeight: DRIVE.cameraHeight,
  horizon: DRIVE.horizon,
};

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const isMobile = window.matchMedia("(max-width: 700px), (pointer: coarse)");
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
const lerpAngle = (from, to, amount) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const safeStorage = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // The portfolio remains usable when storage is blocked.
    }
  },
};

for (let x = 45; x < DRIVE.worldWidth; x += 216) {
  for (let y = 40; y < DRIVE.worldHeight; y += 226) {
    const tx = x + Math.sin(x * .017 + y * .011) * 20;
    const ty = y + Math.cos(x * .013 - y * .015) * 18;
    if (reserved(tx, ty, 26) || ROAD_SEGMENTS.some(r => Math.hypot(r.x1-tx,r.y1-ty)<192)) continue;
    if (BUILDINGS.some((building) => tx > building.x - 22 && tx < building.x + building.w + 22
      && ty > building.y - 22 && ty < building.y + building.d + 22)) continue;
    SCENERY_TREES.push({
      x: tx,
      y: ty,
      radius: 10 + ((x + y) % 5),
      variant: Math.abs(Math.floor((x + y) / 120)) % 3,
    });
  }
}

for (const {line} of lanes) {
  for (let i=4;i<line.length;i+=6) {
    const point=offset(line[i],i%12===4?151:-151);
    if (!reserved(point.x,point.y) && !ROAD_INTERSECTIONS.some(j=>distance(point,j)<240))
      SCENERY_STREETLIGHTS.push({...point,height:90});
  }
}

const SCENE_STRUCTURES = [
  ...BUILDINGS.map((building) => ({
    kind: "building",
    item: building,
    x: building.x + building.w / 2,
    y: building.y + building.d / 2,
    depth: 0,
  })),
  { kind: "stadium", x: STADIUM.x + STADIUM.w / 2, y: STADIUM.y + STADIUM.d / 2, depth: 0 },
  { kind: "fountain", x: FOUNTAIN.x, y: FOUNTAIN.y, depth: 0 },
  ...SCENERY_STREETLIGHTS.map((light) => ({
    kind: "streetlight",
    item: light,
    x: light.x,
    y: light.y,
    depth: 0,
  })),
];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function updateStickerShelf() {
  if (!stickerShelf) return;
  const items = document.querySelector("#stickerItems");
  items.replaceChildren();
  STICKERS.filter((sticker) => game.earnedStickers.has(sticker.id)).forEach((sticker) => {
    const badge = element("span", "sticker-chip is-earned", sticker.mark);
    badge.title = `${sticker.label} sticker earned`;
    badge.setAttribute("aria-label", badge.title);
    badge.style.setProperty("--sticker-color", sticker.color);
    items.append(badge);
  });
  document.querySelector("#stickerCount").textContent = `${game.earnedStickers.size} / ${STICKERS.length}`;
  document.querySelector("#stickerEmpty").hidden = game.earnedStickers.size > 0;
  stickerShelf.hidden = !game.driving || game.earnedStickers.size === 0;
}

function awardSticker(id) {
  const sticker = STICKERS.find((item) => item.id === id);
  if (!sticker || game.earnedStickers.has(id)) return;
  game.earnedStickers.add(id);
  safeStorage.set(STICKER_STORAGE_KEY, [...game.earnedStickers].join(","));
  updateStickerShelf();
  announce(`${sticker.label} car sticker collected.`);
}

function exhibitWorldPoint(exhibit) {
  return {x:exhibit.signX, y:exhibit.signY};
}

const SCENE_EXHIBITS = exhibits.map(exhibit => ({exhibit,position:exhibitWorldPoint(exhibit)}));
const SCENE_DESTINATIONS = exhibits.map(exhibit=>({...exhibit,...exhibitWorldPoint(exhibit),targetType:"exhibit"}));
const SCENE_HIGHLIGHTS = HIGHLIGHT_ORDER.map((id) => {
  const stop = exhibits.find(p => p.id === id) ?? districts.find(p => p.id === id);
  return { ...parking(stop), contentId: stop.contentId ?? id, targetType: "highlight" };
});
const SCENE_CHECKPOINTS = districts.map(district=>({...parking(district),targetType:"checkpoint"}));
const FREE_STOPS = [
  ...exhibits.map(p=>({...parking(p),targetType:"exhibit"})),
  ...SCENE_CHECKPOINTS.map(p=>({...p,targetType:"district"})),
];
const SCENE_WORLD_OBJECTS = [
  ...SCENE_STRUCTURES,
  ...SCENERY_TREES.map((tree) => ({
    kind: "tree",
    item: tree,
    x: tree.x,
    y: tree.y,
    depth: 0,
  })),
  ...SCENE_EXHIBITS.map((entry) => ({
    kind: "exhibit",
    item: entry,
    x: entry.position.x,
    y: entry.position.y,
    depth: 0,
  })),
  ...SCENE_CHECKPOINTS.flatMap((checkpoint) => [
    { kind: "district-marker", item: checkpoint, x: checkpoint.x, y: checkpoint.y, depth: 0 },
    { kind: "district-sign", item: checkpoint, x: checkpoint.signX, y: checkpoint.signY, depth: 0 },
  ]),
];

function makeTagRow(values) {
  const row = element("div", "tag-row");
  values.forEach((value) => row.append(element("span", "tag", value)));
  return row;
}

function renderExperience() {
  const list = document.querySelector("#experienceList");
  experience.forEach((item) => {
    const card = element("article", "experience-card");
    const meta = element("div", "experience-meta");
    const logo = element("span", "job-logo", item.mark.replace("\n", " "));
    logo.setAttribute("role", "img");
    logo.setAttribute("aria-label", `${item.organization} mark`);
    logo.style.setProperty("--brand-color", item.brandColor);
    meta.append(item.id === "togetherwork" ? brand("togetherwork") : logo);
    meta.append(element("time", "", item.dates));
    if (item.location) meta.append(element("span", "", item.location));
    const main = element("div", "experience-main");
    main.append(element("h3", "", item.organization));
    main.append(element("p", "experience-role", item.role));
    main.append(element("p", "experience-summary", item.summary));
    const bullets = element("ul", "experience-bullets");
    item.contributions.forEach((contribution) => bullets.append(element("li", "", contribution)));
    main.append(bullets, makeTagRow(item.tools));
    card.append(meta, main);
    list.append(card);
  });
}

function renderEducation() {
  const list = document.querySelector("#educationList");
  education.forEach((item) => {
    const card = element("article", "education-card");
    card.append(brand(item.id === "launchcode" ? "launchcode" : "ut"));
    card.append(
      element("time", "", item.dates),
      element("h3", "", item.institution),
      element("p", "degree", item.credential),
      element("p", "education-note", item.note),
    );
    list.append(card);
  });
}

function renderProjectCard(project) {
  const card = element("button", "project-card");
  card.dataset.project = project.id;
  card.type = "button";
  card.setAttribute("aria-label", `Read about ${project.title}`);
  card.addEventListener("click", () => openProject(project.id));
  const topline = element("div", "project-topline");
  topline.append(element("span", "project-category", project.category));
  topline.append(element("span", "project-link-mark", project.link ? "↗" : "＋"));
  card.append(
    topline,
    element("h3", "", project.title),
    element("p", "", project.summary),
    element("span", "project-status", project.status),
  );
  return card;
}

function renderProjects(showAll = false) {
  const list = document.querySelector("#projectList");
  list.replaceChildren();
  const visibleProjects = showAll
    ? projects
    : projects
      .filter((project) => project.featured)
      .sort((a, b) => (a.highlightOrder ?? Infinity) - (b.highlightOrder ?? Infinity));
  visibleProjects.forEach((project) => list.append(renderProjectCard(project)));
  if (!showAll) {
    const button = element("button", "project-card-more", `View all ${projects.length} project records ↓`);
    button.type = "button";
    button.addEventListener("click", () => {
      renderProjects(true);
    });
    list.append(button);
  } else {
    list.append(createCollapseProjectsButton());
  }
}

function createCollapseProjectsButton() {
  const button = element("button", "project-card-more", "Show selected projects ↑");
  button.type = "button";
  button.addEventListener("click", () => renderProjects(false));
  return button;
}

function renderSkills() {
  const list = document.querySelector("#skillsList");
  skillGroups.forEach((group) => {
    const card = element("article", "skill-card");
    card.append(element("h3", "", group.name), makeTagRow(group.skills), element("p", "", group.evidence));
    list.append(card);
  });
}

function renderCommunity() {
  const list = document.querySelector("#communityList");
  community.forEach((item) => {
    const card = element("article", "community-card");
    card.append(
      element("time", "", item.dates),
      element("h3", "", item.organization),
      element("p", "community-role", item.role),
      element("p", "", item.details),
    );
    list.append(card);
  });
}

function hydratePortfolioCopy() {
  document.querySelector(".about-copy").textContent = profile.about;
  document.querySelector(".portfolio-intro h1").firstChild.textContent = profile.name;
  document.querySelector(".portfolio-lede").textContent = `${profile.headline}—connecting thoughtful analysis with practical tools.`;
  renderExperience();
  renderEducation();
  renderProjects();
  renderSkills();
  renderCommunity();
}

function appendHeading(container, eyebrow, title, subtitle) {
  container.append(element("div", "eyebrow", eyebrow));
  container.append(element("h2", "", title));
  if (subtitle) container.append(element("p", "dialog-subtitle", subtitle));
}

function appendBullets(container, label, bullets) {
  container.append(element("h3", "", label));
  const list = element("ul", "");
  bullets.forEach((bullet) => list.append(element("li", "", bullet)));
  container.append(list);
}

function appendExternalLink(container, href, label) {
  if (!href) return;
  const link = element("a", "", label);
  link.href = href;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.append(document.createTextNode(" ↗"));
  container.append(link);
}

function openDialog(contentId, title, render, route = contentId) {
  game.previousView = portfolioView.hidden ? "drive" : "portfolio";
  if (!game.dialogOpen) {
    game.dialogHistoryEntry = false;
    const currentHash = window.location.hash || (game.previousView === "portfolio" ? "#portfolio" : "#home");
    const routeHash = route ? `#${route}` : null;
    const currentProjectRoute = routeHash === currentHash && route?.startsWith("project/");
    const directProjectRoute = currentProjectRoute
      && !history.state?.portfolioDrive;
    if (directProjectRoute) {
      history.replaceState({ portfolioDrive: true }, "", `${window.location.pathname}${window.location.search}#projects`);
      history.pushState({ portfolioDrive: true }, "", `${window.location.pathname}${window.location.search}${routeHash}`);
    }
    game.dialogHistoryEntry = currentProjectRoute;
    game.previousHash = currentHash;
    game.dialogOrigin = {
      view: game.previousView,
      hash: currentProjectRoute ? "#projects" : currentHash,
      scrollY: window.scrollY,
      focus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    };
  }
  game.dialogOpen = true;
  game.previousPrompt = game.activePrompt;
  clearInput();
  const stopId = route?.split("/").at(-1) || contentId;
  const touring = game.driving && game.routeMode === "highlights" && game.completedStop?.id === stopId;
  const nextButton = document.querySelector("#tourNext");
  nextButton.hidden = !touring || game.pitVisit;
  if (touring) {
    const next = getNextCheckpoint();
    dialogKicker.textContent = `TOUR  ${String(game.highlightIndex).padStart(2, "0")} / ${SCENE_HIGHLIGHTS.length}`;
    nextButton.textContent = next ? `Next · ${next.title} →` : "Finish tour ✓";
  } else {
    dialogKicker.textContent = contentId.toUpperCase();
  }
  dialogContent.replaceChildren();
  render(dialogContent);
  decorateStop(dialog, dialogContent, stopId);
  dialogContent.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
  if (!reducedMotion.matches) animate(dialogContent, { opacity: [0, 1], y: [10, 0] }, { duration: .23 });
  const heading = dialogContent.querySelector("h2");
  dialog.setAttribute("aria-labelledby", heading ? "dialogTitle" : "dialogTitle");
  if (heading) {
    heading.id = "dialogTitle";
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  } else {
    const fallbackHeading = element("h2", "screen-reader-only", title);
    fallbackHeading.id = "dialogTitle";
    dialogContent.prepend(fallbackHeading);
  }
  if (route) {
    const hash = `#${route}`;
    if (window.location.hash !== hash) {
      history.pushState({ portfolioDrive: true }, "", hash);
      game.dialogHistoryEntry = true;
    }
  }
  announce(`${title} opened`);
}

function appendDialogActions(container, actions) {
  if (!actions.length) return;
  const row = element("div", "dialog-actions");
  actions.forEach((action) => {
    if (action.kind === "drive") {
      const button = element("button", "");
      button.type = "button";
      button.textContent = game.checkpointIndex >= CHECKPOINT_ORDER.length
        ? "Return to the drive"
        : game.driving ? "Continue to next checkpoint" : "Start guided route";
      button.addEventListener("click", resumeCheckpointRoute);
      row.append(button);
    } else if (action.kind === "share") {
      const link = element("a", "", action.label);
      link.href = new URL(`#project/${action.projectId}`, window.location.href).href;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.append(document.createTextNode(" ↗"));
      row.append(link);
    } else {
      appendExternalLink(row, action.href, action.label);
    }
  });
  container.append(row);
}

function renderProjectDetail(container, project) {
  const label = exhibits.find(entry => entry.contentId === project.id)?.kicker;
  appendHeading(container, label || `${project.category} / PROJECT`, project.title, project.summary);
  if (project.id === "grid-f1-racing") gridMedia(container, reducedMotion.matches);
  const links = [];
  if (project.demo) links.push({ kind: "link", href: project.demo, label: project.demoLabel });
  if (project.link) links.push({ kind: "link", href: project.link, label: "Open repository" });
  if (project.featured) links.push({ kind: "share", projectId: project.id, label: "Shareable exhibit link" });
  if (links.length) {
    appendDialogActions(container, links);
    const row = container.querySelector(".dialog-actions");
    if (project.demo) row.querySelector("a").classList.add("demo-link");
    else row.classList.add("project-links");
  }
  if (project.id === "tx-flood") container.append(floodSnapshot());
  if (project.id === "roboticsops") container.append(fleetSnapshot());
  if (project.observations) {
    const table = element("table", "research-results");
    table.createCaption().textContent = "Collective motion · five runs per condition";
    const header = table.createTHead().insertRow();
    for (const name of ["Shared noise", "Alignment", "Transport"]) {
      const cell = element("th", "", name);
      cell.scope = "col";
      header.append(cell);
    }
    const body = table.createTBody();
    for (const [fraction, alignment, transport] of project.observations) {
      const row = body.insertRow();
      row.insertCell().textContent = fraction + "%";
      for (const value of [alignment, transport]) {
        const cell = row.insertCell();
        cell.style.setProperty("--value", (value * 100) + "%");
        cell.textContent = value.toFixed(3);
      }
    }
    container.append(table);
  }
  if (project.story) {
    const story = element("div", "project-story");
    [
      ["The problem", project.story.problem],
      ["Approach", project.story.built],
      ["Evidence", project.story.evidence],
    ].forEach(([label, copy]) => {
      const item = element("section", "");
      item.append(element("h3", "", label), element("p", "", copy));
      story.append(item);
    });
    container.append(story);
  }
  const status = element("p", "dialog-note");
  status.append(element("strong", "", project.status), project.note);
  container.append(status);
  if (project.demoScenarios) renderTxFloodDemo(container, project);
  if (project.technologies.length) {
    container.append(element("h3", "", "Technologies"));
    container.append(makeTagRow(project.technologies));
  }
}

function renderTxFloodDemo(container, project, focusScenarioId = null) {
  const demo = element("section", "txflood-demo");
  demo.setAttribute("aria-label", "Illustrative TxFlood water-level scenarios");
  demo.append(
    element("h3", "", "Explore a water-level scenario"),
    element("p", "", "Schematic interaction only — these levels are illustrative, not live readings or validated thresholds."),
  );
  const controls = element("div", "scenario-controls");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Choose an illustrative water-level scenario");
  project.demoScenarios.forEach((scenario) => {
    const button = element("button", "", scenario.label);
    button.type = "button";
    button.dataset.scenario = scenario.id;
    button.setAttribute("aria-pressed", String(game.txFloodScenario === scenario.id));
    button.addEventListener("click", () => {
      game.txFloodScenario = scenario.id;
      renderTxFloodDemo(container, project, scenario.id);
      announce(`${scenario.label} selected. The schematic gauge and map updated.`);
    });
    controls.append(button);
  });
  const scenario = project.demoScenarios.find((item) => item.id === game.txFloodScenario)
    ?? project.demoScenarios[0];
  const waterLine = `${Math.round((1 - scenario.level) * 100)}%`;
  const gauge = element("div", "gauge-demo");
  const map = element("div", "gauge-map");
  map.setAttribute("role", "img");
  map.setAttribute("aria-label", `${scenario.label}; schematic stream channel`);
  map.style.setProperty("--water-level", waterLine);
  map.append(
    element("span", "gauge-map-label", "SCHEMATIC CREEK MAP"),
    element("span", "gauge-wet-area", ""),
    element("span", "gauge-stick", ""),
    element("span", "gauge-marker", ""),
  );
  const reading = element("div", "gauge-reading");
  reading.append(
    element("span", "", "WATER LEVEL"),
    element("strong", "", scenario.id === "higher" ? "HIGHER" : "LOWER"),
    element("span", "", scenario.detail),
  );
  gauge.append(map, reading);
  demo.append(controls, gauge);
  const previousDemo = container.querySelector(".txflood-demo");
  if (previousDemo) previousDemo.replaceWith(demo);
  else container.append(demo);
  if (focusScenarioId) {
    [...container.querySelectorAll(".scenario-controls button")]
      .find((button) => button.dataset.scenario === focusScenarioId)
      ?.focus({ preventScroll: true });
  }
}

function openProject(projectId, route = `project/${projectId}`) {
  const project = projects.find((item) => item.id === projectId);
  if (!project) {
    openDialog("projects", "Project not found", (container) => {
      appendHeading(container, "PROJECT ARCHIVE", "Project not found", "That project link does not match a project in this portfolio.");
      appendDialogActions(container, [{ kind: "drive" }]);
    }, "projects");
    return;
  }
  openDialog("projects", project.title, (container) => renderProjectDetail(container, project), route);
}

function openExperienceItem(experienceId, route = `experience/${experienceId}`) {
  const item = experience.find((entry) => entry.id === experienceId);
  if (!item) {
    openSection("experience", "experience");
    return;
  }
  openDialog("experience", item.organization, (container) => {
    appendHeading(
      container,
      "EXPERIENCE HIGHWAY",
      item.organization,
      item.role,
    );
    container.append(element("div", "role-meta", [item.dates, item.location].filter(Boolean).join("  ·  ")));
    container.append(element("p", "", item.summary));
    appendBullets(container, "Selected contributions", item.contributions);
    container.append(element("h3", "", "Tools & capabilities"), makeTagRow(item.tools));
  }, route);
}

function openSection(sectionId, route = sectionId) {
  const district = districts.find((item) => item.id === sectionId);
  if (sectionId === "about") {
    openDialog("about", "About Ahad", (container) => {
      appendHeading(container, "WELCOME PLAZA / ABOUT", profile.name, profile.headline);
      container.append(element("p", "", profile.about));
      container.append(element("p", "dialog-note", `Based in ${profile.location}.`));
      appendDialogActions(container, [
        { kind: "link", href: profile.linkedin, label: "Connect on LinkedIn" },
        { kind: "link", href: profile.github, label: "Explore GitHub" },
      ]);
    }, route);
    return;
  }

  if (sectionId === "experience") {
    openDialog(sectionId, "Experience", (container) => {
      appendHeading(container, "EXPERIENCE HIGHWAY", "Experience", "Product reporting, applied research, stadium operations and data engineering.");
      experience.forEach((item) => {
        const entry = element("div", "dialog-entry");
        entry.append(element("h3", "", item.organization));
        entry.append(element("p", "dialog-subtitle", `${item.role} · ${item.dates}${item.location ? ` · ${item.location}` : ""}`));
        entry.append(element("p", "", item.summary));
        appendBullets(entry, "Selected contributions", item.contributions);
        entry.append(makeTagRow(item.tools));
        container.append(entry);
      });
      appendDialogActions(container, [{ kind: "drive" }]);
    });
    return;
  }

  if (sectionId === "education") {
    openDialog(sectionId, "Education", (container) => {
      appendHeading(container, "UNIVERSITY LANE  /  EDUCATION", "UT Austin", "I study Data Science at The University of Texas at Austin, where I earned my degree in Economics.");
      education.forEach((item) => {
        const entry = element("section", "dialog-entry study-card");
        const launchCode = item.id === "launchcode";
        if (launchCode) entry.append(brand("launchcode"));
        entry.append(element("h3", "", item.credential));
        entry.append(element("p", "dialog-subtitle", launchCode ? `${item.institution} · ${item.dates}` : item.dates));
        if (item.id !== "ut-ms") entry.append(element("p", "", item.note));
        if (launchCode) {
          const seeFuel = element("button", "fuel-link", "Open FuelLog ↗");
          seeFuel.addEventListener("click", () => openProject("fuellog"));
          entry.append(seeFuel);
        }
        container.append(entry);
      });
      if (!game.driving || game.routeMode !== "highlights") appendDialogActions(container, [{ kind: "drive" }]);
    });
    return;
  }

  if (sectionId === "projects") {
    openDialog(sectionId, "Project archive", (container) => {
      appendHeading(container, "PROJECT EXPRESSWAY", "Project archive", `${projects.length} project records. Descriptions preserve source limitations and contribution status.`);
      projects.forEach((project) => {
        const entry = element("article", "dialog-project-entry");
        const button = element("button", "dialog-project-link", project.title);
        button.type = "button";
        button.addEventListener("click", () => openProject(project.id));
        entry.append(button, element("p", "dialog-subtitle", `${project.status} · ${project.summary}`));
        container.append(entry);
      });
      appendDialogActions(container, [{ kind: "drive" }]);
    });
    return;
  }

  if (sectionId === "skills") {
    openDialog(sectionId, "Skills", (container) => {
      appendHeading(container, "SKILLS GARAGE", "Tools of the trade", "Grouped by practice, without unsupported proficiency scores.");
      skillGroups.forEach((group) => {
        const entry = element("div", "dialog-entry");
        entry.append(element("h3", "", group.name), makeTagRow(group.skills), element("p", "", group.evidence));
        container.append(entry);
      });
      appendDialogActions(container, [{ kind: "drive" }]);
    });
    return;
  }

  if (sectionId === "contact") {
    openDialog(sectionId, "Contact", (container) => {
      appendHeading(container, "CONTACT PIT STOP", "Let’s make something useful.", "For professional conversations, collaboration, or just to say hello.");
      container.append(element("p", "dialog-note", "Email and phone are not shown here until public-use preferences are confirmed."));
      appendDialogActions(container, [
        { kind: "link", href: profile.linkedin, label: "Connect on LinkedIn" },
        { kind: "link", href: profile.github, label: "Explore GitHub" },
        ...(district ? [{ kind: "drive" }] : []),
      ]);
    });
    return;
  }

  if (sectionId === "help") {
    openDialog("help", "Controls", (container) => {
      appendHeading(container, "DRIVING MANUAL", "Controls", "Follow the next checkpoint to tour each career area. Driving is optional; every section is also available from the navigation.");
      const rows = [
        ["W / ↑", "Accelerate"],
        ["S / ↓", "Brake, then reverse"],
        ["A / ← · D / →", "Steer"],
        ["Shift", "Unlock boost at the GRID garage. Hold Shift for up to eight seconds, then release to recharge."],
        ["Hold Space + steer", "Drift through turns and leave tire smoke"],
        ["E / Enter", "Open a nearby checkpoint or exhibit"],
        ["Checkpoints", "Collect a career sticker; role billboards have their own rewards"],
        ["Stadium", "Follow Experience Highway to the FIFA World Cup destination at NRG Stadium"],
        ["Route panel", "Follow the arrow to the next career checkpoint"],
        ["R", "Reset car to Welcome Plaza"],
        ["Escape", "Close this panel"],
      ];
      rows.forEach(([keys, action]) => {
        const row = element("p", "control-row");
        row.append(element("strong", "", keys), element("span", "", action));
        container.append(row);
      });
    }, null);
  }
}

function restoreDialogOrigin(origin) {
  if (!origin) return;
  if (game.pitVisit) {
    game.pitVisit=false;
    showDrive(false,true);
    startPitScene("install");
    return;
  }
  if (origin.view === "portfolio") showPortfolio(false, true);
  else showDrive(false, true);
  window.scrollTo({ top: origin.scrollY, behavior: "auto" });
  requestAnimationFrame(() => {
    const fallback = origin.view === "portfolio"
      ? document.querySelector("#projects .section-heading h2")
      : driveView;
    const focusTarget = origin.view === "drive" && game.driving ? driveView : origin.focus?.isConnected ? origin.focus : fallback;
    if (focusTarget instanceof HTMLElement) {
      if (!focusTarget.matches("button, a, input, select, textarea, [tabindex]")) focusTarget.tabIndex = -1;
      focusTarget.focus({ preventScroll: true });
    }
  });
}

function closeDialog({ fromHistory = false, restoreOrigin = false } = {}) {
  if (!game.dialogOpen) return;
  dialogContent.querySelector("video")?.pause();
  const origin = game.dialogOrigin;
  if (!fromHistory && game.dialogHistoryEntry) {
    history.back();
    return;
  }
  // The native close event is queued and could clear the next driving input.
  clearInput();
  game.dialogOpen = false;
  if (dialog.open) dialog.close();
  game.dialogHistoryEntry = false;
  game.dialogOrigin = null;
  game.activePrompt = null;
  if (!fromHistory) {
    const targetHash = origin?.hash ?? (game.previousView === "portfolio" ? "#portfolio" : "#home");
    history.replaceState(history.state, "", `${window.location.pathname}${window.location.search}${targetHash}`);
    restoreDialogOrigin(origin);
  }
  announce("Details closed");
  return restoreOrigin ? origin : null;
}

function announce(message) {
  announcer.textContent = "";
  window.setTimeout(() => {
    announcer.textContent = message;
  }, 20);
}

function showPortfolio(scrollToId = false, preserveScroll = false) {
  document.body.classList.remove("drive-mode");
  if (engineAudio.enabled) engineAudio.gain.gain.setTargetAtTime(0, engineAudio.context.currentTime, .05);
  document.querySelector("#portfolioToggle span:last-child").textContent = "Back to drive";
  driveView.hidden = true;
  portfolioView.hidden = false;
  clearInput();
  if (!preserveScroll) window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
  if (scrollToId) {
    requestAnimationFrame(() => {
      document.getElementById(scrollToId)?.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
    });
  }
}

function showDrive(showWelcome = false, preserveScroll = false) {
  document.body.classList.toggle("drive-mode", !showWelcome && game.driving);
  document.querySelector("#portfolioToggle span:last-child").textContent = "View portfolio";
  portfolioView.hidden = true;
  driveView.hidden = false;
  if (showWelcome) {
    setDriving(false);
    game.activePrompt = null;
    document.querySelector("#interactionPrompt").hidden = true;
    welcomeCard.hidden = false;
    driveHud.hidden = true;
    driveHelp.hidden = true;
  }
  if (!game.driving || game.width !== driveView.clientWidth || game.height !== driveView.clientHeight) resizeCanvas();
  else render();
  mapLegend.hidden = true;
  document.querySelector("#sceneMapToggle").setAttribute("aria-expanded", String(!mapLegend.hidden));
  updateTouchControls();
  updateCheckpointNavigation();
  if (!preserveScroll) window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
}

function resumeCheckpointRoute() {
  if (game.dialogOpen) closeDialog({ fromHistory: true });
  showDrive(false);
  setDriving(true, "career");
  history.replaceState({ portfolioDrive: true }, "", "#home");
  const checkpoint = getNextCheckpoint();
  announce(checkpoint
    ? `Follow navigation to ${checkpoint.title}.`
    : "All career checkpoints are complete. Keep exploring the exhibits.");
}

function resetCar() {
  game.completedStop = null;
  game.car.x = start.x;
  game.car.y = start.y;
  game.car.heading = game.routeMode === "highlights" ? Math.PI : 0;
  if (game.routeMode === "route") game.car.heading = Math.atan2(game.destination.y-start.y,game.destination.x-start.x);
  game.car.speed = 0;
  game.car.steering = 0;
  game.car.visualSteer = 0;
  game.car.visualRoll = 0;
  game.car.visualPitch = 0;
  game.car.driftAngle = 0;
  game.car.boosting = false;
  game.boostCharge = game.boostUnlocked ? 100 : 0;
  game.car.braking = false;
  game.stuckTimer = 0;
  game.effects.length = 0;
  game.frameError = "";
  game.camera.x = game.car.x;
  game.camera.y = game.car.y;
  game.camera.heading = game.car.heading;
  game.previousCamera.x = game.camera.x;
  game.previousCamera.y = game.camera.y;
  game.previousCamera.heading = game.camera.heading;
  game.activePrompt = null;
  clearInput();
  if (game.driving) {
    driveView.focus({ preventScroll: true });
    updateInteraction();
    announce("Car reset to Welcome Plaza");
  }
}

function clearInput() {
  game.keys.clear();
  game.pointers.clear();
}

function isEditableTarget(target) {
  return target instanceof Element && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

function readControls() {
  const has = (...names) => names.some((name) => game.keys.has(name));
  const pointerHas = (name) => [...game.pointers.values()].includes(name);
  return {
    accelerate: has("w", "arrowup") || pointerHas("accelerate"),
    brake: has("s", "arrowdown") || pointerHas("brake"),
    left: has("a", "arrowleft") || pointerHas("left"),
    right: has("d", "arrowright") || pointerHas("right"),
    boost: has("shift") || pointerHas("boost"),
    drift: has(" ") || pointerHas("drift"),
  };
}

function accelerateTowardZero(speed, amount) {
  if (Math.abs(speed) <= amount) return 0;
  return speed - Math.sign(speed) * amount;
}

function updateCar(dt) {
  const controls = readControls();
  const car = game.car;
  const onRoad = ROAD_SEGMENTS.some((segment) => distanceToSegment(car.x, car.y, segment) < DRIVE.roadWidth * 0.57);
  const boosting = game.boostUnlocked && controls.boost && !controls.brake && game.boostCharge > 0 && car.speed >= 0;
  car.boosting = boosting;
  if (boosting) game.boostCharge = Math.max(0, game.boostCharge - DRIVE.boostDrain * dt);
  else if (game.boostUnlocked) game.boostCharge = Math.min(100, game.boostCharge + DRIVE.boostRecharge * dt);
  const limit = (onRoad ? DRIVE.maxForwardSpeed : DRIVE.maxForwardSpeed * DRIVE.offRoadSpeedRatio)
    * (boosting ? DRIVE.boostSpeedMultiplier : 1);
  const reverseLimit = onRoad ? DRIVE.maxReverseSpeed : DRIVE.maxReverseSpeed * DRIVE.offRoadSpeedRatio;

  if (controls.brake) {
    if (car.speed > 0) car.speed = accelerateTowardZero(car.speed, DRIVE.braking * dt);
    else car.speed = Math.max(-reverseLimit, car.speed - DRIVE.acceleration * 0.7 * dt);
  } else if (controls.accelerate) {
    if (car.speed < 0) car.speed = accelerateTowardZero(car.speed, DRIVE.braking * dt);
    else car.speed = Math.min(limit, car.speed + DRIVE.acceleration * (boosting ? 2 : 1) * dt);
  } else if (boosting) {
    car.speed = Math.min(limit, car.speed + DRIVE.acceleration * 1.35 * dt);
  } else {
    car.speed = accelerateTowardZero(car.speed, DRIVE.coast * dt);
  }

  if (!onRoad && Math.abs(car.speed) > limit) car.speed = Math.sign(car.speed) * limit;
  const steerInput = Number(controls.right) - Number(controls.left);
  car.steering = lerp(car.steering, steerInput, 1 - Math.exp(-11 * dt));
  car.visualSteer = car.steering;
  car.braking = controls.brake && car.speed > 0;
  const speedRatio = clamp(Math.abs(car.speed) / DRIVE.maxForwardSpeed, 0, 1);
  const leanBlend = 1 - Math.exp(-8 * dt);
  car.visualRoll = lerp(car.visualRoll, -car.steering * speedRatio * 0.075, leanBlend);
  car.visualPitch = lerp(car.visualPitch, car.braking ? 0.055 : controls.accelerate && car.speed > 0 ? -0.022 : 0, leanBlend);
  const drifting = controls.drift && Math.abs(car.speed) > 28 && Math.abs(car.steering) > 0.03;
  if (car.steering && Math.abs(car.speed) > 1) {
    const speedFactor = Math.min(1, Math.abs(car.speed) / 63) * (1 - .28 * speedRatio);
    car.heading += car.steering * (drifting ? DRIVE.driftSteering : DRIVE.maxSteering) * speedFactor * Math.sign(car.speed) * dt;
  }

  const driftAngle = drifting ? car.steering * (0.14 + speedRatio * 0.25) : 0;
  car.driftAngle = lerp(car.driftAngle, driftAngle, Math.min(1, (drifting ? 5 : 6) * dt));
  const movementHeading = car.heading - car.driftAngle;
  const dx = Math.cos(movementHeading) * car.speed * dt;
  const dy = Math.sin(movementHeading) * car.speed * dt;
  const previousX = car.x;
  const previousY = car.y;
  const nextX = clamp(car.x + dx, 22, DRIVE.worldWidth - 22);
  const nextY = clamp(car.y + dy, 22, DRIVE.worldHeight - 22);
  const blockedX = nextX !== car.x && collidingBuildings(nextX, car.y);
  if (!blockedX) car.x = nextX;
  const blockedY = nextY !== car.y && collidingBuildings(car.x, nextY);
  if (!blockedY) car.y = nextY;
  if (blockedX || blockedY || nextX !== previousX + dx || nextY !== previousY + dy) {
    const nx = blockedX || nextX !== previousX + dx ? Math.sign(dx) : 0;
    const nz = blockedY || nextY !== previousY + dy ? Math.sign(dy) : 0;
    if (Math.abs(car.speed) > 98 && !reducedMotion.matches) city?.impact(car, nx, nz);
    car.speed *= Math.abs(nx * Math.cos(movementHeading) + nz * Math.sin(movementHeading)) > .7 ? .38 : .87;
  }

  const requestedDistance = Math.hypot(dx, dy);
  const traveledDistance = Math.hypot(car.x - previousX, car.y - previousY);
  if (requestedDistance > 1 && traveledDistance < requestedDistance * 0.08) {
    game.stuckTimer += dt;
    if (game.stuckTimer >= 1.1) recoverCarToRoad();
  } else {
    game.stuckTimer = 0;
  }

  if (drifting && game.effects.length < 24 && Math.random() < dt * 30) {
    game.effects.push({
      x: car.x - Math.cos(car.heading) * 23,
      y: car.y - Math.sin(car.heading) * 23,
      life: 0.65,
      radius: 5 + Math.random() * 5,
    });
  }
  game.effects = game.effects
    .map((effect) => ({ ...effect, life: effect.life - dt, radius: effect.radius + dt * 13 }))
    .filter((effect) => effect.life > 0);

  const cameraBlend = reducedMotion.matches ? 1 : 1 - Math.exp(-DRIVE.cameraSmoothing * dt);
  game.camera.x = lerp(game.camera.x, car.x, cameraBlend);
  game.camera.y = lerp(game.camera.y, car.y, cameraBlend);
  game.camera.heading = lerpAngle(game.camera.heading, car.heading, cameraBlend);
  updateInteraction();
}

function collidingBuildings(x, y) {
  const radius = 13 * WORLD_SCALE;
  if (hitsPitWall(x,y,radius) || inLake(x,y,radius) || (x>4210 && x<4990 && y>260 && y<711)) return true;
  for (const building of BUILDINGS) {
    const closestX = clamp(x, building.x, building.x + building.w);
    const closestY = clamp(y, building.y, building.y + building.d);
    if (Math.hypot(x - closestX, y - closestY) < radius) return true;
  }
  const stadiumX = clamp(x, STADIUM.x, STADIUM.x + STADIUM.w);
  const stadiumY = clamp(y, STADIUM.y, STADIUM.y + STADIUM.d);
  if (Math.hypot(x - stadiumX, y - stadiumY) < radius) return true;
  if (Math.hypot(x - FOUNTAIN.x, y - FOUNTAIN.y) < FOUNTAIN.radius + radius) return true;
  return false;
}

function recoverCarToRoad() {
  const car = game.car;
  const radius = DRIVE.roadWidth * 0.42;
  let closestPoint = null;
  let closestDistance = Infinity;
  for (const road of ROAD_SEGMENTS) {
    const dx = road.x2 - road.x1;
    const dy = road.y2 - road.y1;
    const lengthSquared = dx * dx + dy * dy;
    const along = lengthSquared
      ? clamp(((car.x - road.x1) * dx + (car.y - road.y1) * dy) / lengthSquared, 0, 1)
      : 0;
    const centerX = road.x1 + dx * along;
    const centerY = road.y1 + dy * along;
    const roadLength = Math.sqrt(lengthSquared);
    const normalX = roadLength ? -dy / roadLength : 0;
    const normalY = roadLength ? dx / roadLength : 0;
    for (const alongOffset of [-.8, -.4, 0, .4, .8]) {
      const sampleAlong = lengthSquared
        ? clamp(along + alongOffset * DRIVE.roadWidth / roadLength, 0, 1)
        : 0;
      for (const offset of [-radius, 0, radius]) {
        const x = road.x1 + dx * sampleAlong + normalX * offset;
        const y = road.y1 + dy * sampleAlong + normalY * offset;
        const distanceFromCar = Math.hypot(x - car.x, y - car.y);
        if (distanceFromCar >= closestDistance || distanceFromCar > DRIVE.roadWidth * 2.2
          || collidingBuildings(x, y)) continue;
        closestPoint = { x, y };
        closestDistance = distanceFromCar;
      }
    }
  }
  if (!closestPoint) {
    game.stuckTimer = 0;
    return;
  }
  car.x = closestPoint.x;
  car.y = closestPoint.y;
  car.speed = 0;
  game.stuckTimer = 0;
  game.camera.x = car.x;
  game.camera.y = car.y;
  game.previousCamera.x = car.x;
  game.previousCamera.y = car.y;
  announce("Car freed from an obstruction and returned to the nearest clear road.");
}

function distanceToSegment(x, y, segment) {
  const dx = segment.x2 - segment.x1;
  const dy = segment.y2 - segment.y1;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? clamp(((x - segment.x1) * dx + (y - segment.y1) * dy) / lengthSquared, 0, 1) : 0;
  return Math.hypot(x - (segment.x1 + t * dx), y - (segment.y1 + t * dy));
}

function updateInteraction() {
  if (!game.driving || game.dialogOpen || game.garage) return;
  const checkpoint = getNextCheckpoint();
  // Only the centre pad, reached by driving between the two walls, opens GRID.
  if (onPitPad(game.car) && game.completedStop?.id !== "grid-f1-racing"
      && (!checkpoint || checkpoint.id === "grid-f1-racing")) {
    const stop = checkpoint || FREE_STOPS.find(p => p.id === "grid-f1-racing");
    game.completedStop = stop;
    game.car.speed = 0;
    game.car.boosting = false;
    game.car.steering = game.car.visualSteer = 0;
    clearInput();
    if (game.routeMode === "highlights") game.highlightIndex++;
    if (game.routeMode === "route") game.routeMode = "free";
    if (game.boostUnlocked) openProject(stop.id);
    else startPitScene("showcase");
    return;
  }
  let closest = null;
  let closestRange = Infinity;
  const consider = (target) => {
    if (target.id === "grid-f1-racing") return;
    const range = distance(game.car, target);
    const interactionRadius = ["checkpoint", "highlight"].includes(target.targetType)
      ? PARKING_BAY.interactionRadius
      : DRIVE.interactionRadius;
    const interactionExitRadius = ["checkpoint", "highlight"].includes(target.targetType)
      ? PARKING_BAY.interactionExitRadius
      : DRIVE.interactionExitRadius;
    const threshold = game.activePrompt?.id === target.id
      ? interactionExitRadius
      : interactionRadius;
    if (range < threshold && range < closestRange) {
      closest = target;
      closestRange = range;
    }
  };
  if (checkpoint && ["highlights", "route"].includes(game.routeMode)) {
    consider(checkpoint);
  } else if (checkpoint && game.routeMode === "career") {
    for (const target of SCENE_CHECKPOINTS) {
      if (target.id === checkpoint.id) {
        consider(target);
        break;
      }
    }
  }
  if (game.completedStop && distance(game.car, game.completedStop) > DRIVE.interactionExitRadius) game.completedStop = null;
  if (!["highlights","route"].includes(game.routeMode) || !checkpoint) {
    for (const destination of FREE_STOPS) {
      if (destination.id !== checkpoint?.id && destination.id !== game.completedStop?.id) consider(destination);
    }
  }
  const next = closest && Math.abs(game.car.speed) < DRIVE.interactionSpeed ? closest : null;
  driveView.classList.toggle("parked",!!next);
  driveView.classList.toggle("pit-approach",Math.abs(game.car.x-pit.x)<540 && Math.abs(game.car.y-pit.y)<140);
  if (game.activePrompt === next && document.querySelector("#interactionPrompt").hidden === !next) return;
  game.activePrompt = next;
  const prompt = document.querySelector("#interactionPrompt");
  prompt.hidden = !next;
  if (next) {
    document.querySelector("#promptTitle").textContent = ["checkpoint", "highlight"].includes(next.targetType)
      ? `Parked at ${next.shortTitle}`
      : `Explore ${next.title}`;
    document.querySelector("#promptHint").textContent = isMobile.matches
      ? ["checkpoint", "highlight"].includes(next.targetType) ? "Tap Explore to view this stop" : "Tap Open"
      : ["checkpoint", "highlight"].includes(next.targetType) ? "Press E or Enter to view this stop" : "Press E or Enter to open";
    document.querySelector("#promptOpen").innerHTML = ["checkpoint", "highlight"].includes(next.targetType)
      ? 'EXPLORE <span aria-hidden="true">↗</span>'
      : 'OPEN <span aria-hidden="true">↗</span>';
    if (game.previousPrompt !== next.id) {
      announce(isMobile.matches
        ? `Parked at ${next.shortTitle ?? next.title}. Tap to explore.`
        : `Parked at ${next.shortTitle ?? next.title}. Press E or Enter to explore.`);
      game.previousPrompt = next.id;
    }
  } else {
    game.previousPrompt = null;
  }
}

function openActivePrompt() {
  if (!game.activePrompt) return;
  if (game.routeMode === "route") {
    game.routeMode = "free";
    game.destination = null;
    updateCheckpointNavigation();
  }
  if (game.activePrompt.targetType === "highlight") {
    const exhibit = game.activePrompt;
    game.highlightIndex += 1;
    game.completedStop = exhibit;
    game.activePrompt = null;
    document.querySelector("#interactionPrompt").hidden = true;
    game.previousPrompt = null;
    updateCheckpointNavigation();
    awardSticker(exhibit.contentId);
    if (exhibit.type === "experience") openExperienceItem(exhibit.contentId);
    else if (exhibit.type === "project") openProject(exhibit.contentId);
    else openSection(exhibit.id);
    return;
  }
  if (game.activePrompt.targetType === "checkpoint") {
    const checkpoint = game.activePrompt;
    const completedNumber = game.checkpointIndex + 1;
    game.checkpointIndex += 1;
    game.completedStop = checkpoint;
    game.completedCheckpoints.add(checkpoint.id);
    safeStorage.set(CHECKPOINT_STORAGE_KEY, [...game.completedCheckpoints].join(","));
    awardSticker(checkpoint.id === "experience" ? "togetherwork" : checkpoint.id);
    const nextCheckpoint = getNextCheckpoint();
    game.activePrompt = null;
    document.querySelector("#interactionPrompt").hidden = true;
    game.previousPrompt = null;
    updateCheckpointNavigation();
    openSection(checkpoint.id);
    announce(nextCheckpoint
      ? `Checkpoint ${completedNumber} reached. Next: ${nextCheckpoint.shortTitle}.`
      : `All ${CHECKPOINT_ORDER.length} career checkpoints reached. Journey complete.`);
    return;
  }
  if (game.activePrompt.targetType === "exhibit") {
    awardSticker(game.activePrompt.contentId);
    if (game.activePrompt.type === "experience") openExperienceItem(game.activePrompt.contentId);
    else openProject(game.activePrompt.contentId);
    return;
  }
  openSection(game.activePrompt.id);
}

function getNextCheckpoint() {
  if (game.routeMode === "route") return game.destination;
  if (game.routeMode === "highlights") {
    return SCENE_HIGHLIGHTS[game.highlightIndex] ?? null;
  }
  if (game.routeMode === "free") return null;
  while (game.checkpointIndex < CHECKPOINT_ORDER.length
    && game.completedCheckpoints.has(CHECKPOINT_ORDER[game.checkpointIndex])) {
    game.checkpointIndex += 1;
  }
  const nextId = CHECKPOINT_ORDER[game.checkpointIndex];
  return SCENE_CHECKPOINTS.find((checkpoint) => checkpoint.id === nextId) ?? null;
}

function updateCheckpointNavigation() {
  const panel = document.querySelector("#checkpointNav");
  if (!panel) return;
  if (!game.driving || game.routeMode === "free") {
    game.navigation=null;
    drawMapRoute(null);
    panel.hidden = true;
    document.querySelector("#routeMiniMap").hidden = !game.driving;
    return;
  }
  panel.hidden = false;
  const isHighlights = game.routeMode === "highlights";
  const miniMap = document.querySelector("#routeMiniMap");
  miniMap.hidden = false;
  document.querySelector("#quickJump").hidden = (!isHighlights && game.routeMode!=="route") || !getNextCheckpoint();
  const checkpoint = getNextCheckpoint();
  const progress = document.querySelector("#checkpointProgress");
  const name = document.querySelector("#checkpointName");
  const distanceLabel = document.querySelector("#checkpointDistance");
  const directionLabel = document.querySelector("#checkpointDirection");
  const arrow = document.querySelector("#checkpointArrow");
  const fill = document.querySelector("#checkpointProgressFill");
  const routeIndex = isHighlights ? game.highlightIndex : game.checkpointIndex;
  const routeLength = isHighlights ? HIGHLIGHT_ORDER.length : CHECKPOINT_ORDER.length;
  progress.textContent = isHighlights
    ? `${String(Math.min(routeIndex + 1, routeLength)).padStart(2, "0")} / ${String(routeLength).padStart(2, "0")} HIGHLIGHTS`
    : `${String(Math.min(routeIndex + 1, routeLength)).padStart(2, "0")} / ${String(routeLength).padStart(2, "0")} CHECKPOINTS`;
  fill.style.width = `${(routeIndex / routeLength) * 100}%`;
  if (!checkpoint) {
    game.navigation=null;
    drawMapRoute(null);
    name.textContent = isHighlights ? "Highlights complete" : "Career route complete";
    distanceLabel.textContent = `${routeLength} / ${routeLength}`;
    directionLabel.textContent = isHighlights ? `ALL ${routeLength} STOPS VISITED` : "ALL AREAS EXPLORED";
    arrow.hidden = true;
    document.querySelector("#quickJump").hidden = true;
    return;
  }
  arrow.hidden = false;
  name.textContent = checkpoint.title;
  const route = navigate(game.car,checkpoint);
  game.navigation = route;
  drawMapRoute(route);
  if(game.routeMode==="route"){
    progress.textContent="NAVIGATION";
    fill.style.width="0%";
  }
  const jump = document.querySelector("#quickJump");
  const grid = checkpoint.id === "grid-f1-racing";
  const nearPit = grid && distance(game.car,checkpoint)<360;
  const jumpCopy = game.routeMode==="route" ? "End route" : grid ? "Jump to entrance" : "Jump to stop";
  if (jump.firstChild.textContent.trim() !== jumpCopy) jump.firstChild.textContent = jumpCopy + " ";
  if(isHighlights && nearPit) jump.hidden=true;
  distanceLabel.textContent = Math.round(route.total/10)+" m left";
  directionLabel.textContent = (nearPit ? (isMobile.matches?"Hold ↑ to drive in":"Hold W to drive in")
    : route.instruction + (route.meters>4?" · "+route.meters+" m":""));
  arrow.textContent = route.symbol;

}

function resizeCanvas() {
  const bounds = driveView.getBoundingClientRect();
  game.width = Math.max(1, bounds.width);
  game.height = Math.max(1, bounds.height);
  game.pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile.matches ? 1.5 : 2) * game.qualityScale;
  canvas.width = Math.round(game.width * game.pixelRatio);
  canvas.height = Math.round(game.height * game.pixelRatio);
  canvas.style.width = `${game.width}px`;
  canvas.style.height = `${game.height}px`;
  context?.setTransform(game.pixelRatio, 0, 0, game.pixelRatio, 0, 0);
  if (!game.driving && !driveView.hidden) paintSunset(document.querySelector("#sunset"), game.width, game.height);
  resizeAtmosphereRenderer();
  render();
}

function createCarGeometry() {
  const vertices = [];
  const faces = [
    { corners: [0, 3, 2, 1], normal: [0, 0, -1] },
    { corners: [4, 5, 6, 7], normal: [0, 0, 1] },
    { corners: [0, 1, 5, 4], normal: [0, -1, 0] },
    { corners: [1, 2, 6, 5], normal: [1, 0, 0] },
    { corners: [2, 3, 7, 6], normal: [0, 1, 0] },
    { corners: [3, 0, 4, 7], normal: [-1, 0, 0] },
  ];
  const addBox = (center, size, color) => {
    const [x, y, z] = center;
    const [width, length, height] = size;
    const x0 = x - width / 2;
    const x1 = x + width / 2;
    const y0 = y - length / 2;
    const y1 = y + length / 2;
    const z0 = z - height / 2;
    const z1 = z + height / 2;
    const corners = [
      [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
    ];
    for (const { corners: indices, normal } of faces) {
      const points = [indices[0], indices[1], indices[2], indices[0], indices[2], indices[3]];
      for (const index of points) vertices.push(...corners[index], ...normal, ...color);
    }
  };
  const addPrism = (outline, bottom, top, color) => {
    const center = outline.reduce((point, vertex) => [point[0] + vertex[0] / outline.length, point[1] + vertex[1] / outline.length], [0, 0]);
    for (let index = 0; index < outline.length; index += 1) {
      const current = outline[index];
      const next = outline[(index + 1) % outline.length];
      const sideX = (current[0] + next[0]) / 2 - center[0];
      const sideY = (current[1] + next[1]) / 2 - center[1];
      const sideLength = Math.hypot(sideX, sideY) || 1;
      const normal = [sideX / sideLength, sideY / sideLength, 0];
      const lowCurrent = [current[0], current[1], bottom];
      const lowNext = [next[0], next[1], bottom];
      const highNext = [next[0], next[1], top];
      const highCurrent = [current[0], current[1], top];
      for (const point of [lowCurrent, lowNext, highNext, lowCurrent, highNext, highCurrent]) {
        vertices.push(...point, ...normal, ...color);
      }
      const centerPoint = [center[0], center[1], top];
      for (const point of [centerPoint, highCurrent, highNext]) vertices.push(...point, 0, 0, 1, ...color);
    }
  };

  addBox([0, 0, .13], [.9, 1.76, .2], [.035, .047, .058]);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      addBox([side * .43, end * .54, .14], [.2, .34, .23], [.018, .023, .028]);
      addBox([side * .43, end * .54, .14], [.075, .2, .235], [.43, .49, .5]);
    }
  }
  addPrism([
    [-.24, -.94], [.24, -.94], [.36, -.77], [.43, -.35], [.41, .61],
    [.33, .88], [-.33, .88], [-.41, .61], [-.43, -.35], [-.36, -.77],
  ], .19, .39, [.23, .29, .33]);
  addBox([0, -.54, .415], [.59, .58, .045], [.38, .45, .48]);
  addBox([0, .62, .405], [.61, .38, .045], [.29, .36, .4]);
  addBox([0, -.03, .43], [.59, .83, .25], [.14, .21, .26]);
  addBox([0, -.22, .565], [.49, .39, .025], [.065, .17, .21]);
  addBox([0, .26, .565], [.47, .24, .025], [.06, .13, .17]);
  for (const side of [-1, 1]) {
    addBox([side * .14, .56, .447], [.045, .43, .018], [.78, .61, .34]);
    addBox([side * .49, -.34, .39], [.17, .14, .11], [.16, .23, .28]);
    addBox([side * .27, .87, .31], [.19, .035, .07], [.92, .16, .11]);
    addBox([side * .23, -.87, .31], [.15, .035, .065], [.95, .74, .44]);
  }
  addBox([0, .87, .43], [1.02, .075, .08], [.35, .43, .47]);
  addBox([0, .82, .37], [.88, .055, .055], [.055, .07, .08]);
  return new Float32Array(vertices);
}

function createAtmosphereRenderer(target) {
  const gl = target?.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: true,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) {
    driveView.classList.add("shader-fallback");
    return null;
  }

  const compileShader = (type, source) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    console.error("Portfolio Drive atmosphere shader failed to compile.", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  };
  const vertexShader = compileShader(gl.VERTEX_SHADER, `
    attribute vec2 a_position;
    varying vec2 v_uv;
    void main() {
      v_uv = a_position * 0.5 + 0.5;
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `);
  const fragmentShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform float u_time;
    varying vec2 v_uv;
    void main() {
      float wave = 0.36 + 0.1 * sin(v_uv.x * 4.2 + u_time * 0.14);
      float glow = 1.0 - smoothstep(0.01, 0.16, abs(v_uv.y - wave));
      float sweep = 0.5 + 0.5 * sin(v_uv.x * 5.0 - u_time * 0.2);
      float contours = sin((v_uv.y * 19.0 + sin(v_uv.x * 7.0 + u_time * 0.08) * 0.22) * 6.283);
      float contourGlow = (1.0 - smoothstep(0.94, 1.0, abs(contours))) * smoothstep(0.15, 0.72, v_uv.y);
      vec3 cool = vec3(0.22, 0.64, 0.61);
      vec3 warm = vec3(0.92, 0.67, 0.42);
      vec3 tint = mix(cool, warm, smoothstep(0.58, 0.96, v_uv.x));
      float alpha = 0.002 + glow * (0.007 + sweep * 0.009) + contourGlow * 0.003;
      gl_FragColor = vec4(tint * alpha, alpha);
    }
  `);

  if (!vertexShader || !fragmentShader) {
    if (vertexShader) gl.deleteShader(vertexShader);
    if (fragmentShader) gl.deleteShader(fragmentShader);
    driveView.classList.add("shader-fallback");
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    console.error("Portfolio Drive atmosphere shader could not create a WebGL program.");
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    driveView.classList.add("shader-fallback");
    return null;
  }
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Portfolio Drive atmosphere shader failed to link.", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    driveView.classList.add("shader-fallback");
    return null;
  }

  const positionLocation = gl.getAttribLocation(program, "a_position");
  const positionBuffer = gl.createBuffer();
  if (positionLocation < 0 || !positionBuffer) {
    console.error("Portfolio Drive atmosphere shader could not initialize its vertex buffer.");
    gl.deleteProgram(program);
    if (positionBuffer) gl.deleteBuffer(positionBuffer);
    driveView.classList.add("shader-fallback");
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.useProgram(program);
  gl.enableVertexAttribArray(positionLocation);
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);

  const carVertexShader = compileShader(gl.VERTEX_SHADER, `
    precision mediump float;
    attribute vec3 a_position;
    attribute vec3 a_normal;
    attribute vec3 a_color;
    uniform vec2 u_resolution;
    uniform float u_size;
    uniform float u_car_y;
    uniform float u_turn;
    uniform float u_drift;
    uniform float u_roll;
    uniform float u_pitch;
    uniform float u_speed;
    uniform float u_time;
    varying vec3 v_color;
    varying vec3 v_normal;
    varying vec3 v_view;
    void main() {
      float angle = u_turn * 0.075 + u_drift * 0.24;
      float c = cos(angle);
      float s = sin(angle);
      vec2 rotated = vec2(
        a_position.x * c - a_position.y * s,
        a_position.x * s + a_position.y * c
      );
      float bodyHeight = a_position.z + a_position.x * u_roll + a_position.y * u_pitch;
      float bounce = sin(u_time * 9.0) * min(u_speed, 1.0) * 0.006;
      float screenY = rotated.y * 0.9 - bodyHeight * 0.48 + bounce;
      float centerY = 1.0 - 2.0 * u_car_y;
      float clipX = rotated.x * u_size * 2.0 / u_resolution.x;
      float clipY = centerY - screenY * u_size * 2.0 / u_resolution.y;
      float depth = 0.52 - bodyHeight * 0.65 - rotated.y * 0.018;
      gl_Position = vec4(clipX, clipY, depth, 1.0);
      v_color = a_color;
      vec3 bodyNormal = normalize(vec3(a_normal.x - a_normal.z * u_roll, a_normal.y - a_normal.z * u_pitch, a_normal.z));
      v_normal = normalize(vec3(bodyNormal.x * c - bodyNormal.y * s, bodyNormal.x * s + bodyNormal.y * c, bodyNormal.z));
      v_view = normalize(vec3(-rotated.x * 0.24, -rotated.y * 0.18, 1.0));
    }
  `);
  const carFragmentShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform float u_boost;
    uniform float u_time;
    varying vec3 v_color;
    varying vec3 v_normal;
    varying vec3 v_view;
    void main() {
      vec3 n = normalize(v_normal);
      vec3 light = normalize(vec3(-0.42, -0.5, 0.82));
      float diffuse = max(dot(n, light), 0.0);
      float specular = pow(max(dot(reflect(-light, n), normalize(v_view)), 0.0), 22.0);
      float rim = pow(1.0 - max(dot(n, normalize(v_view)), 0.0), 2.0);
      vec3 color = v_color * (0.46 + diffuse * 0.72) + vec3(0.52, 0.64, 0.7) * specular * 0.38;
      color += vec3(0.045, 0.13, 0.15) * rim;
      if (v_color.r > 0.7 && v_color.g < 0.25) {
        color += vec3(0.28, 0.025, 0.01) * (0.6 + 0.4 * sin(u_time * 17.0));
      }
      if (v_color.r > 0.8 && v_color.g > 0.6) {
        color += vec3(0.12, 0.07, 0.025) * u_boost;
      }
      gl_FragColor = vec4(color, 1.0);
    }
  `);
  let carProgram = null;
  let carBuffer = null;
  let carAttributes = null;
  if (carVertexShader && carFragmentShader) {
    carProgram = gl.createProgram();
    if (carProgram) {
      gl.attachShader(carProgram, carVertexShader);
      gl.attachShader(carProgram, carFragmentShader);
      gl.linkProgram(carProgram);
      if (!gl.getProgramParameter(carProgram, gl.LINK_STATUS)) {
        console.error("Portfolio Drive car shader failed to link.", gl.getProgramInfoLog(carProgram));
        gl.deleteProgram(carProgram);
        carProgram = null;
      }
    } else {
      console.error("Portfolio Drive car shader could not create a WebGL program.");
    }
    gl.deleteShader(carVertexShader);
    gl.deleteShader(carFragmentShader);
  } else {
    if (carVertexShader) gl.deleteShader(carVertexShader);
    if (carFragmentShader) gl.deleteShader(carFragmentShader);
  }
  if (carProgram) {
    carBuffer = gl.createBuffer();
    if (carBuffer) {
      const carGeometry = createCarGeometry();
      gl.bindBuffer(gl.ARRAY_BUFFER, carBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, carGeometry, gl.STATIC_DRAW);
      carAttributes = {
        position: gl.getAttribLocation(carProgram, "a_position"),
        normal: gl.getAttribLocation(carProgram, "a_normal"),
        color: gl.getAttribLocation(carProgram, "a_color"),
        resolution: gl.getUniformLocation(carProgram, "u_resolution"),
        size: gl.getUniformLocation(carProgram, "u_size"),
        carY: gl.getUniformLocation(carProgram, "u_car_y"),
        turn: gl.getUniformLocation(carProgram, "u_turn"),
        drift: gl.getUniformLocation(carProgram, "u_drift"),
        roll: gl.getUniformLocation(carProgram, "u_roll"),
        pitch: gl.getUniformLocation(carProgram, "u_pitch"),
        speed: gl.getUniformLocation(carProgram, "u_speed"),
        time: gl.getUniformLocation(carProgram, "u_time"),
        boost: gl.getUniformLocation(carProgram, "u_boost"),
        vertexCount: carGeometry.length / 9,
      };
      if ([carAttributes.position, carAttributes.normal, carAttributes.color].some((location) => location < 0)) {
        console.error("Portfolio Drive car shader attributes are unavailable.");
        gl.deleteBuffer(carBuffer);
        gl.deleteProgram(carProgram);
        carBuffer = null;
        carProgram = null;
        carAttributes = null;
      }
    } else {
      console.error("Portfolio Drive car shader could not initialize its vertex buffer.");
      gl.deleteProgram(carProgram);
      carProgram = null;
    }
  }

  return {
    gl,
    program,
    positionLocation,
    positionBuffer,
    timeLocation: gl.getUniformLocation(program, "u_time"),
    carProgram,
    carBuffer,
    carAttributes,
    lastRenderedAt: -Infinity,
  };
}

function resizeAtmosphereRenderer() {
  if (!atmosphereRenderer) return;
  const { gl } = atmosphereRenderer;
  const width = Math.max(1, Math.round(game.width * 0.65));
  const height = Math.max(1, Math.round(game.height * 0.65));
  if (atmosphereCanvas.width === width && atmosphereCanvas.height === height) return;
  atmosphereCanvas.width = width;
  atmosphereCanvas.height = height;
  gl.viewport(0, 0, width, height);
}

function drawAtmosphere(timestamp) {
  if (!atmosphereRenderer || driveView.classList.contains("shader-fallback")) return;
  const targetFrameInterval = 1000 / (game.driving ? 60 : reducedMotion.matches ? 1 : 30);
  if (timestamp - atmosphereRenderer.lastRenderedAt < targetFrameInterval) return;
  if (atmosphereRenderer.gl.isContextLost()) {
    driveView.classList.add("shader-fallback");
    return;
  }
  atmosphereRenderer.lastRenderedAt = timestamp;
  const { gl, program, positionLocation, positionBuffer, timeLocation } = atmosphereRenderer;
  gl.viewport(0, 0, atmosphereCanvas.width, atmosphereCanvas.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
  gl.enableVertexAttribArray(positionLocation);
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1f(timeLocation, reducedMotion.matches ? 0 : timestamp * 0.001);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  if (!atmosphereRenderer.carProgram || !atmosphereRenderer.carBuffer || !atmosphereRenderer.carAttributes) return;

  const { carProgram, carBuffer, carAttributes } = atmosphereRenderer;
  const camera = CAMERA_PRESETS[game.cameraMode];
  const size = clamp(game.width * .075, 48, 92) * camera.carScale;
  gl.useProgram(carProgram);
  gl.bindBuffer(gl.ARRAY_BUFFER, carBuffer);
  gl.enableVertexAttribArray(carAttributes.position);
  gl.enableVertexAttribArray(carAttributes.normal);
  gl.enableVertexAttribArray(carAttributes.color);
  gl.vertexAttribPointer(carAttributes.position, 3, gl.FLOAT, false, 36, 0);
  gl.vertexAttribPointer(carAttributes.normal, 3, gl.FLOAT, false, 36, 12);
  gl.vertexAttribPointer(carAttributes.color, 3, gl.FLOAT, false, 36, 24);
  gl.uniform2f(carAttributes.resolution, game.width, game.height);
  gl.uniform1f(carAttributes.size, size);
  gl.uniform1f(carAttributes.carY, camera.carY);
  gl.uniform1f(carAttributes.turn, game.car.visualSteer);
  gl.uniform1f(carAttributes.drift, game.car.driftAngle);
  gl.uniform1f(carAttributes.roll, game.car.visualRoll);
  gl.uniform1f(carAttributes.pitch, game.car.visualPitch);
  gl.uniform1f(carAttributes.speed, Math.min(Math.abs(game.car.speed) / DRIVE.maxForwardSpeed, 1));
  gl.uniform1f(carAttributes.time, reducedMotion.matches ? 0 : timestamp * .001);
  gl.uniform1f(carAttributes.boost, game.car.boosting ? 1 : 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.depthMask(true);
  gl.drawArrays(gl.TRIANGLES, 0, carAttributes.vertexCount);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
}

function projectWorldPoint(x, y, elevation = 0) {
  const relativeX = x - projection.cameraX;
  const relativeY = y - projection.cameraY;
  const depth = relativeX * projection.forwardX + relativeY * projection.forwardY;
  if (depth < 8 || depth > RENDER_DISTANCE) return null;
  const lateral = relativeX * projection.rightX + relativeY * projection.rightY;
  const scale = projection.focal / depth;
  return {
    x: game.width / 2 + lateral * scale,
    y: game.height * projection.horizon + projection.focal * (projection.cameraHeight - elevation) / depth,
    depth,
    scale,
  };
}

function prepareProjection(interpolation = 1) {
  const cameraX = lerp(game.previousCamera.x, game.camera.x, interpolation);
  const cameraY = lerp(game.previousCamera.y, game.camera.y, interpolation);
  const cameraHeading = lerpAngle(game.previousCamera.heading, game.camera.heading, interpolation);
  const camera = CAMERA_PRESETS[game.cameraMode];
  projection.forwardX = Math.cos(cameraHeading);
  projection.forwardY = Math.sin(cameraHeading);
  projection.rightX = -projection.forwardY;
  projection.rightY = projection.forwardX;
  projection.cameraX = cameraX - projection.forwardX * DRIVE.cameraDistance * camera.distance;
  projection.cameraY = cameraY - projection.forwardY * DRIVE.cameraDistance * camera.distance;
  projection.cameraHeight = DRIVE.cameraHeight * camera.height;
  const speedRatio = clamp(Math.abs(game.car.speed) / DRIVE.maxForwardSpeed, 0, 1);
  projection.focal = game.height * DRIVE.focalLength * camera.focal * (1 + speedRatio * 0.07);
  projection.horizon = camera.horizon;
}

function drawWorld() {
  const sky = context.createLinearGradient(0, 0, 0, game.height * .5);
  sky.addColorStop(0, "#7ca2b4");
  sky.addColorStop(.58, "#c7c2b1");
  sky.addColorStop(1, "#e4c49d");
  context.fillStyle = sky;
  context.fillRect(0, 0, game.width, game.height * .5);
  const ground = context.createLinearGradient(0, game.height * projection.horizon, 0, game.height);
  ground.addColorStop(0, "#c6b99f");
  ground.addColorStop(.55, "#b9ad99");
  ground.addColorStop(1, "#9d9589");
  context.fillStyle = ground;
  context.fillRect(0, game.height * projection.horizon, game.width, game.height * (1 - projection.horizon));
  drawDistantLandscape();
  drawRoads();
  const nextCheckpoint = getNextCheckpoint();
  for (const checkpoint of SCENE_CHECKPOINTS) {
    drawCheckpointParkingBay(
      checkpoint,
      checkpoint.id === nextCheckpoint?.id,
      game.completedCheckpoints.has(checkpoint.id),
    );
  }
  if (game.routeMode === "highlights" && nextCheckpoint?.type) {
    drawCheckpointParkingBay(nextCheckpoint, true, false);
  }
  for (const object of SCENE_WORLD_OBJECTS) {
    object.depth = projectedDepth(object.x, object.y);
  }
  SCENE_WORLD_OBJECTS.sort(compareSceneDepth);
  for (const object of SCENE_WORLD_OBJECTS) {
    if (object.depth < -400 || object.depth > RENDER_DISTANCE || Math.hypot(object.x-game.car.x,object.y-game.car.y) > RENDER_DISTANCE) continue;
    if (object.kind === "building") drawBuilding(object.item);
    else if (object.kind === "stadium") drawStadiumPerspective();
    else if (object.kind === "fountain") drawFountainPerspective();
    else if (object.kind === "streetlight") drawStreetLight(object.item);
    else if (object.kind === "tree") drawTree(object.item);
    else if (object.kind === "route-sign") drawRouteSign(object.item.sign, object.item.destination);
    else if (object.kind === "exhibit") drawExhibit(object.item.exhibit, object.item.position);
    else if (object.kind === "district-marker") drawDistrictMarker(object.item);
    else if (object.kind === "district-sign") drawSign(object.item);
  }
  drawCheckpointBeacon(getNextCheckpoint());
  drawCarEffects();
  drawPlayerCar();
}

function projectedDepth(x, y) {
  return (x - projection.cameraX) * projection.forwardX + (y - projection.cameraY) * projection.forwardY;
}

function compareSceneDepth(a, b) {
  return b.depth - a.depth;
}

function projectEllipse(x, y, radiusX, radiusY, elevation = 0, steps = 48) {
  const worldPoints = Array.from({ length: steps }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2;
    return {
      x: x + Math.cos(angle) * radiusX,
      y: y + Math.sin(angle) * radiusY,
      elevation,
    };
  });
  const nearDepth = 8.1;
  const farDepth = RENDER_DISTANCE - 0.1;
  let clipped = worldPoints;
  for (const [boundary, keepPoint] of [
    [nearDepth, (depth) => depth >= nearDepth],
    [farDepth, (depth) => depth <= farDepth],
  ]) {
    const output = [];
    clipped.forEach((point, index) => {
      const previous = clipped[(index + clipped.length - 1) % clipped.length];
      const pointDepth = projectedDepth(point.x, point.y);
      const previousDepth = projectedDepth(previous.x, previous.y);
      const pointInside = keepPoint(pointDepth);
      const previousInside = keepPoint(previousDepth);
      if (pointInside !== previousInside) {
        const ratio = (boundary - previousDepth) / (pointDepth - previousDepth);
        output.push({
          x: previous.x + (point.x - previous.x) * ratio,
          y: previous.y + (point.y - previous.y) * ratio,
          elevation,
        });
      }
      if (pointInside) output.push(point);
    });
    clipped = output;
    if (clipped.length < 3) return [null];
  }
  return clipped.map((point) => projectWorldPoint(point.x, point.y, point.elevation));
}

function traceProjectedPoints(points, reverse = false) {
  const ordered = reverse ? [...points].reverse() : points;
  ordered.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.closePath();
}

function drawDistantLandscape() {
  const horizon = game.height * projection.horizon;
  context.save();
  const scale = game.height / 900;
  const haze = context.createLinearGradient(0, horizon - 46 * scale, 0, horizon + 42 * scale);
  haze.addColorStop(0, "rgba(250, 213, 166, 0)");
  haze.addColorStop(.58, "rgba(245, 194, 143, .2)");
  haze.addColorStop(1, "rgba(227, 173, 124, .02)");
  context.fillStyle = haze;
  context.fillRect(0, horizon - 46 * scale, game.width, 88 * scale);

  context.fillStyle = "rgba(123, 112, 95, .2)";
  context.beginPath();
  context.moveTo(0, horizon + 20 * scale);
  context.bezierCurveTo(game.width * .2, horizon - 5 * scale, game.width * .32, horizon + 28 * scale, game.width * .52, horizon + 9 * scale);
  context.bezierCurveTo(game.width * .7, horizon - 12 * scale, game.width * .83, horizon + 25 * scale, game.width, horizon + 4 * scale);
  context.lineTo(game.width, horizon + 55 * scale);
  context.lineTo(0, horizon + 55 * scale);
  context.closePath();
  context.fill();

  const layers = [
    {
      baseline: horizon + 18 * scale,
      color: "rgba(150, 128, 104, .34)",
      buildings: [[.015,.035,.045],[.07,.025,.065],[.12,.05,.052],[.2,.03,.075],[.26,.055,.05],[.34,.04,.09],[.43,.03,.068],[.51,.05,.082],[.6,.035,.06],[.67,.055,.092],[.77,.035,.07],[.83,.06,.05],[.92,.035,.076],[.97,.04,.052]],
    },
    {
      baseline: horizon + 13 * scale,
      color: "rgba(100, 91, 79, .58)",
      buildings: [[0,.045,.055],[.055,.03,.09],[.105,.06,.07],[.19,.04,.11],[.255,.07,.078],[.35,.035,.13],[.405,.055,.095],[.48,.04,.12],[.545,.07,.086],[.64,.045,.14],[.71,.06,.105],[.795,.04,.12],[.86,.075,.08],[.955,.04,.11]],
    },
    {
      baseline: horizon + 8 * scale,
      color: "rgba(61, 68, 65, .72)",
      buildings: [[.025,.07,.042],[.115,.045,.072],[.18,.075,.05],[.275,.06,.08],[.35,.085,.057],[.46,.06,.095],[.535,.09,.062],[.64,.06,.085],[.72,.085,.05],[.82,.065,.09],[.9,.075,.058]],
    },
  ];
  for (const [layerIndex, layer] of layers.entries()) {
    context.fillStyle = layer.color;
    for (const [xRatio, widthRatio, heightRatio] of layer.buildings) {
      const x = xRatio * game.width;
      const width = Math.max(2, widthRatio * game.width);
      const height = heightRatio * game.height;
      context.fillRect(x, layer.baseline - height, width, height + 48 * scale);
      if (layerIndex === 1 && width > 28 * scale) {
        context.fillStyle = "rgba(255, 213, 158, .3)";
        for (let row = 0; row < 3; row += 1) {
          for (let column = 0; column < Math.min(4, Math.floor(width / (9 * scale))); column += 1) {
            context.fillRect(x + (5 + column * 8) * scale, layer.baseline - height + (8 + row * 11) * scale, 2 * scale, 3 * scale);
          }
        }
        context.fillStyle = layer.color;
      }
    }
  }

  const towerX = game.width * .445;
  const towerBase = horizon + 13 * scale;
  const towerWidth = 13 * scale;
  const towerHeight = 61 * scale;
  context.fillStyle = "rgba(54, 61, 58, .86)";
  context.fillRect(towerX - towerWidth / 2, towerBase - towerHeight, towerWidth, towerHeight + 8 * scale);
  context.fillRect(towerX - 10 * scale, towerBase - towerHeight, 20 * scale, 5 * scale);
  context.fillRect(towerX - 2 * scale, towerBase - towerHeight - 15 * scale, 4 * scale, 15 * scale);
  context.fillStyle = "rgba(248, 207, 146, .62)";
  context.fillRect(towerX - 3 * scale, towerBase - towerHeight + 14 * scale, 6 * scale, 5 * scale);

  const domeX = game.width * .69;
  const domeBase = horizon + 14 * scale;
  context.fillStyle = "rgba(71, 72, 64, .78)";
  context.fillRect(domeX - 35 * scale, domeBase - 13 * scale, 70 * scale, 15 * scale);
  context.beginPath();
  context.moveTo(domeX - 23 * scale, domeBase - 13 * scale);
  context.quadraticCurveTo(domeX - 18 * scale, domeBase - 37 * scale, domeX, domeBase - 37 * scale);
  context.quadraticCurveTo(domeX + 18 * scale, domeBase - 37 * scale, domeX + 23 * scale, domeBase - 13 * scale);
  context.lineTo(domeX - 23 * scale, domeBase - 13 * scale);
  context.closePath();
  context.fill();
  context.fillRect(domeX - 3 * scale, domeBase - 35 * scale, 6 * scale, 6 * scale);
  context.fillRect(domeX - 1 * scale, domeBase - 43 * scale, 2 * scale, 8 * scale);

  const sunX = game.width * .79;
  const sunY = horizon - 17 * scale;
  const sunGlow = context.createRadialGradient(sunX, sunY, 2 * scale, sunX, sunY, game.width * .29);
  sunGlow.addColorStop(0, "rgba(255, 220, 167, .4)");
  sunGlow.addColorStop(.35, "rgba(255, 202, 144, .12)");
  sunGlow.addColorStop(1, "rgba(255, 202, 144, 0)");
  context.fillStyle = sunGlow;
  context.fillRect(game.width * .48, 0, game.width * .55, horizon + 30 * scale);
  context.fillStyle = "rgba(255, 222, 175, .68)";
  context.beginPath();
  context.arc(sunX, sunY, Math.max(8 * scale, game.height * .017), 0, Math.PI * 2);
  context.fill();
  context.restore();
  context.restore();
}

function roadPoint(segment, along, offset = 0) {
  const dx = segment.x2 - segment.x1;
  const dy = segment.y2 - segment.y1;
  const length = Math.hypot(dx, dy);
  const normalX = -dy / length;
  const normalY = dx / length;
  return {
    x: segment.x1 + dx / length * along + normalX * offset,
    y: segment.y1 + dy / length * along + normalY * offset,
  };
}

function drawRoadRibbon(segment, halfWidth, color) {
  const length = Math.hypot(segment.x2 - segment.x1, segment.y2 - segment.y1);
  const polygon = [
    roadPoint(segment, -12, -halfWidth),
    roadPoint(segment, length+12, -halfWidth),
    roadPoint(segment, length+12, halfWidth),
    roadPoint(segment, -12, halfWidth),
  ];
  const points = projectClippedGroundPolygon(polygon);
  if (!points) return;
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
  context.closePath();
  context.fill();
}

function projectClippedGroundPolygon(polygon) {
  const nearDepth = DRIVE.roadWidth * .3;
  let clipped = polygon;
  for (const [boundary, isInside] of [
    [nearDepth, (depth) => depth >= nearDepth],
    [RENDER_DISTANCE, (depth) => depth <= RENDER_DISTANCE],
  ]) {
    const output = [];
    clipped.forEach((point, index) => {
      const previous = clipped[(index + clipped.length - 1) % clipped.length];
      const pointDepth = projectedDepth(point.x, point.y);
      const previousDepth = projectedDepth(previous.x, previous.y);
      const pointInside = isInside(pointDepth);
      const previousInside = isInside(previousDepth);
      if (pointInside !== previousInside) {
        const ratio = (boundary - previousDepth) / (pointDepth - previousDepth);
        output.push({
          x: lerp(previous.x, point.x, ratio),
          y: lerp(previous.y, point.y, ratio),
        });
      }
      if (pointInside) output.push(point);
    });
    clipped = output;
    if (clipped.length < 3) return null;
  }
  const projected = clipped.map((point) => projectWorldPoint(point.x, point.y));
  return projected.every(Boolean) ? projected : null;
}

function drawRoadMarkings() {
  const strokeLine = (start, end, color, width) => {
    const points = projectWorldLine(start, end, DRIVE.roadWidth * 0.3);
    if (!points) return;
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    context.lineTo(points[1].x, points[1].y);
    context.strokeStyle = color;
    context.lineWidth = clamp((points[0].scale + points[1].scale) * width, 0.8, 8);
    context.stroke();
  };
  context.lineCap = "round";
  for (const segment of ROAD_SEGMENTS) {
    const length = Math.hypot(segment.x2 - segment.x1, segment.y2 - segment.y1);
    for (const edgeOffset of [-DRIVE.roadWidth * .465, DRIVE.roadWidth * .465]) {
      strokeLine(
        roadPoint(segment, 0, edgeOffset),
        roadPoint(segment, length, edgeOffset),
        "rgba(237, 232, 214, .82)",
        1.3,
      );
    }
    for (const centerOffset of [-DRIVE.roadWidth * .014, DRIVE.roadWidth * .014]) {
      strokeLine(
        roadPoint(segment, 0, centerOffset),
        roadPoint(segment, length, centerOffset),
        "rgba(247, 198, 104, .96)",
        1.75,
      );
    }
    for (const laneOffset of [-DRIVE.roadWidth * .22, DRIVE.roadWidth * .22]) {
      for (let along = 0; along < length; along += 120 * WORLD_SCALE) {
        const dashEnd = Math.min(along + 38 * WORLD_SCALE, length);
        const center = roadPoint(segment, (along + dashEnd) / 2);
        if (ROAD_INTERSECTIONS.some((intersection) => distance(center, intersection) < DRIVE.roadWidth * 1.15)) continue;
        strokeLine(
          roadPoint(segment, along, laneOffset),
          roadPoint(segment, dashEnd, laneOffset),
          "rgba(229, 232, 223, .7)",
          1.1,
        );
      }
    }
  }
  context.lineCap = "butt";
}

function projectWorldLine(start, end, nearDepth = 8.1) {
  let startPoint = start;
  let endPoint = end;
  let startDepth = projectedDepth(startPoint.x, startPoint.y);
  let endDepth = projectedDepth(endPoint.x, endPoint.y);
  if ((startDepth < nearDepth && endDepth < nearDepth)
    || (startDepth > RENDER_DISTANCE && endDepth > RENDER_DISTANCE)) return null;
  if (startDepth < nearDepth || startDepth > RENDER_DISTANCE) {
    const boundary = startDepth < nearDepth ? nearDepth : RENDER_DISTANCE;
    const ratio = (boundary - startDepth) / (endDepth - startDepth);
    startPoint = { x: lerp(startPoint.x, endPoint.x, ratio), y: lerp(startPoint.y, endPoint.y, ratio) };
    startDepth = boundary;
  }
  if (endDepth < nearDepth || endDepth > RENDER_DISTANCE) {
    const boundary = endDepth < nearDepth ? nearDepth : RENDER_DISTANCE;
    const ratio = (boundary - startDepth) / (endDepth - startDepth);
    endPoint = { x: lerp(startPoint.x, endPoint.x, ratio), y: lerp(startPoint.y, endPoint.y, ratio) };
  }
  const projectedStart = projectWorldPoint(startPoint.x, startPoint.y);
  const projectedEnd = projectWorldPoint(endPoint.x, endPoint.y);
  return projectedStart && projectedEnd ? [projectedStart, projectedEnd] : null;
}

function drawRoads() {
  context.save();
  for (const segment of ROAD_SEGMENTS) drawRoadRibbon(segment, DRIVE.roadWidth * .61, "#79776f");
  for (const segment of ROAD_SEGMENTS) drawRoadRibbon(segment, DRIVE.roadWidth * .56, "#d4c8b3");
  for (const segment of ROAD_SEGMENTS) drawRoadRibbon(segment, DRIVE.roadWidth * .5, "#30363b");
  for (const segment of ROAD_SEGMENTS) drawRoadRibbon(segment, DRIVE.roadWidth * .465, "#373e43");
  drawRoadIntersections();
  drawRoadMarkings();

  context.restore();
}

function drawRoadIntersections() {
  const halfSize = DRIVE.roadWidth * .51;
  for (const intersection of ROAD_INTERSECTIONS) {
    const apron = projectClippedGroundPolygon([
      { x: intersection.x - halfSize, y: intersection.y - halfSize },
      { x: intersection.x + halfSize, y: intersection.y - halfSize },
      { x: intersection.x + halfSize, y: intersection.y + halfSize },
      { x: intersection.x - halfSize, y: intersection.y + halfSize },
    ]);
    if (!apron) continue;
    context.fillStyle = "#373e43";
    context.beginPath();
    context.moveTo(apron[0].x, apron[0].y);
    apron.slice(1).forEach((point) => context.lineTo(point.x, point.y));
    context.closePath();
    context.fill();
  }
}

function createTreeSprites() {
  const palettes = [
    { dark: "#375541", mid: "#54744a", light: "#82905a" },
    { dark: "#46533e", mid: "#6d7548", light: "#a18a55" },
    { dark: "#34564e", mid: "#4b7863", light: "#8e9a65" },
  ];
  return palettes.map((palette, variant) => {
    const sprite = document.createElement("canvas");
    sprite.width = 144;
    sprite.height = 176;
    const spriteContext = sprite.getContext("2d");
    const canopy = spriteContext.createRadialGradient(62, 48, 9, 70, 72, 67);
    canopy.addColorStop(0, palette.light);
    canopy.addColorStop(0.48, palette.mid);
    canopy.addColorStop(1, palette.dark);
    spriteContext.fillStyle = "rgba(35, 44, 35, .22)";
    spriteContext.beginPath();
    spriteContext.ellipse(82, 162, 46, 9, 0, 0, Math.PI * 2);
    spriteContext.fill();
    spriteContext.fillStyle = variant === 1 ? "#68513e" : "#755b42";
    spriteContext.beginPath();
    spriteContext.moveTo(64, 158);
    spriteContext.lineTo(59, 91);
    spriteContext.lineTo(73, 91);
    spriteContext.lineTo(83, 158);
    spriteContext.closePath();
    spriteContext.fill();
    spriteContext.strokeStyle = "rgba(220, 194, 139, .35)";
    spriteContext.lineWidth = 3;
    spriteContext.beginPath();
    spriteContext.moveTo(65, 122);
    spriteContext.lineTo(43, 91);
    spriteContext.moveTo(73, 117);
    spriteContext.lineTo(97, 82);
    spriteContext.stroke();
    spriteContext.fillStyle = palette.dark;
    const clusters = variant === 1
      ? [[69, 61, 48], [42, 70, 29], [97, 69, 31], [62, 34, 30]]
      : [[72, 66, 52], [43, 74, 32], [101, 73, 34], [57, 39, 34], [91, 42, 30]];
    for (const [x, y, radius] of clusters) {
      spriteContext.beginPath();
      spriteContext.arc(x, y, radius, 0, Math.PI * 2);
      spriteContext.fill();
    }
    spriteContext.fillStyle = canopy;
    spriteContext.beginPath();
    spriteContext.ellipse(70, 61, variant === 1 ? 46 : 49, 51, 0, 0, Math.PI * 2);
    spriteContext.fill();
    spriteContext.fillStyle = "rgba(212, 208, 145, .24)";
    spriteContext.beginPath();
    spriteContext.ellipse(50, 45, 18, 24, -.35, 0, Math.PI * 2);
    spriteContext.fill();
    spriteContext.fillStyle = "rgba(32, 54, 43, .22)";
    spriteContext.beginPath();
    spriteContext.ellipse(92, 82, 29, 22, .28, 0, Math.PI * 2);
    spriteContext.fill();
    return sprite;
  });
}

function drawTree({ x, y, radius, variant }) {
  const base = projectWorldPoint(x, y);
  if (!base || base.x < -70 || base.x > game.width + 70) return;
  const size = clamp(radius * base.scale, 2, 54);
  const width = size * 2.8;
  const height = size * 3.2;
  context.save();
  context.globalAlpha = clamp((RENDER_DISTANCE - base.depth) / (RENDER_DISTANCE * .24), .16, 1);
  context.drawImage(TREE_SPRITES[variant], base.x - width * .5, base.y - height, width, height);
  context.restore();
}

function drawStreetLight(light) {
  const base = projectWorldPoint(light.x, light.y);
  const top = projectWorldPoint(light.x, light.y, light.height);
  if (!base || !top || base.x < -40 || base.x > game.width + 40) return;
  const scale = clamp(base.scale, 0.3, 1.5);
  const armEnd = projectWorldPoint(light.x + 14 * WORLD_SCALE, light.y, light.height);
  if (!armEnd) return;
  context.save();
  context.globalAlpha = clamp((RENDER_DISTANCE - base.depth) / (RENDER_DISTANCE * .28), .2, .92);
  context.strokeStyle = "rgba(42, 48, 44, .75)";
  context.lineWidth = Math.max(1, 3 * scale);
  context.beginPath();
  context.moveTo(base.x, base.y);
  context.lineTo(top.x, top.y);
  context.lineTo(armEnd.x, armEnd.y);
  context.stroke();
  context.strokeStyle = "rgba(235, 219, 180, .78)";
  context.lineWidth = Math.max(1, 2 * scale);
  context.beginPath();
  context.moveTo(base.x - 4 * scale, base.y);
  context.lineTo(top.x - 1 * scale, top.y + 2 * scale);
  context.stroke();
  const lampGlow = context.createRadialGradient(armEnd.x, armEnd.y, 0, armEnd.x, armEnd.y, 13 * scale);
  lampGlow.addColorStop(0, "rgba(255, 232, 171, .9)");
  lampGlow.addColorStop(1, "rgba(255, 207, 123, 0)");
  context.fillStyle = lampGlow;
  context.beginPath();
  context.arc(armEnd.x, armEnd.y, 13 * scale, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#f3d28d";
  context.beginPath();
  context.arc(armEnd.x, armEnd.y, Math.max(1.5, 2.4 * scale), 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawBuilding(building) {
  const centerX = building.x + building.w / 2;
  const centerY = building.y + building.d / 2;
  const centerDepth = projectedDepth(centerX, centerY);
  const extent = Math.hypot(building.w, building.d) * 0.6;
  if (centerDepth < -extent || centerDepth > RENDER_DISTANCE + extent) return;
  const center = centerDepth > 8 ? projectWorldPoint(centerX, centerY, building.h / 2) : null;
  if (center && centerDepth > 0) {
    const projectedRadius = extent * projection.focal / centerDepth;
    if (center.x + projectedRadius < -120 || center.x - projectedRadius > game.width + 120) return;
  }
  const detailed = Boolean(center && center.scale > 0.22);
  const drawPolygon = (points, fill, stroke = null, lineWidth = 1) => {
    if (points.length < 3) return;
    context.beginPath();
    points.forEach((point, index) => {
      if (index === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    context.closePath();
    context.fillStyle = fill;
    context.fill();
    if (stroke) {
      context.strokeStyle = stroke;
      context.lineWidth = lineWidth;
      context.stroke();
    }
  };
  const projectBuildingPolygon = (vertices) => {
    let clipped = vertices.map(([x, y, z]) => ({ x, y, z }));
    for (const [boundary, keep] of [
      [8.1, (depth) => depth >= 8.1],
      [RENDER_DISTANCE - 0.1, (depth) => depth <= RENDER_DISTANCE - 0.1],
    ]) {
      const output = [];
      clipped.forEach((point, index) => {
        const previous = clipped[(index + clipped.length - 1) % clipped.length];
        const pointDepth = projectedDepth(point.x, point.y);
        const previousDepth = projectedDepth(previous.x, previous.y);
        const pointInside = keep(pointDepth);
        const previousInside = keep(previousDepth);
        if (pointInside !== previousInside) {
          const ratio = (boundary - previousDepth) / (pointDepth - previousDepth);
          output.push({
            x: lerp(previous.x, point.x, ratio),
            y: lerp(previous.y, point.y, ratio),
            z: lerp(previous.z, point.z, ratio),
          });
        }
        if (pointInside) output.push(point);
      });
      clipped = output;
      if (clipped.length < 3) return [];
    }
    return clipped.map(({ x, y, z }) => projectWorldPoint(x, y, z)).filter(Boolean);
  };
  const projectBuildingLine = (start, end) => {
    let clippedStart = { x: start[0], y: start[1], z: start[2] };
    let clippedEnd = { x: end[0], y: end[1], z: end[2] };
    let startDepth = projectedDepth(clippedStart.x, clippedStart.y);
    let endDepth = projectedDepth(clippedEnd.x, clippedEnd.y);
    const nearDepth = 8.1;
    const farDepth = RENDER_DISTANCE - 0.1;
    if (startDepth < nearDepth && endDepth < nearDepth) return [];
    if (startDepth > farDepth && endDepth > farDepth) return [];
    if (startDepth < nearDepth || startDepth > farDepth) {
      const boundary = startDepth < nearDepth ? nearDepth : farDepth;
      const ratio = (boundary - startDepth) / (endDepth - startDepth);
      clippedStart = {
        x: lerp(clippedStart.x, clippedEnd.x, ratio),
        y: lerp(clippedStart.y, clippedEnd.y, ratio),
        z: lerp(clippedStart.z, clippedEnd.z, ratio),
      };
      startDepth = boundary;
    }
    if (endDepth < nearDepth || endDepth > farDepth) {
      const boundary = endDepth < nearDepth ? nearDepth : farDepth;
      const ratio = (boundary - startDepth) / (endDepth - startDepth);
      clippedEnd = {
        x: lerp(clippedStart.x, clippedEnd.x, ratio),
        y: lerp(clippedStart.y, clippedEnd.y, ratio),
        z: lerp(clippedStart.z, clippedEnd.z, ratio),
      };
    }
    return [
      projectWorldPoint(clippedStart.x, clippedStart.y, clippedStart.z),
      projectWorldPoint(clippedEnd.x, clippedEnd.y, clippedEnd.z),
    ].filter(Boolean);
  };
  const facadeShade = (color, amount) => {
    const value = Number.parseInt(color.slice(1), 16);
    const channels = [16, 8, 0].map((shift) => Math.max(0, Math.min(255, ((value >> shift) & 255) * amount)));
    return `rgb(${channels.map(Math.round).join(",")})`;
  };
  const projectWall = (points, color, stroke = null) => {
    drawPolygon(projectBuildingPolygon(points), color, stroke);
  };

  context.save();
  context.globalAlpha = 1;
  if (detailed) {
    const shadow = projectEllipse(
      building.x + building.w * .58 + building.h * .13,
      building.y + building.d * .58 + building.h * .1,
      building.w * .7,
      building.d * .68,
      0,
      20,
    );
    if (shadow.every(Boolean)) {
      context.fillStyle = "rgba(55, 47, 39, .2)";
      context.beginPath();
      traceProjectedPoints(shadow);
      context.fill();
    }
  }

  const frontY = projection.cameraY >= building.y + building.d / 2
    ? building.y + building.d
    : building.y;
  const sideX = projection.cameraX >= building.x + building.w / 2
    ? building.x + building.w
    : building.x;
  const frontFace = [
    [building.x, frontY, 0],
    [building.x + building.w, frontY, 0],
    [building.x + building.w, frontY, building.h],
    [building.x, frontY, building.h],
  ];
  const sideFace = [
    [sideX, building.y, 0],
    [sideX, building.y + building.d, 0],
    [sideX, building.y + building.d, building.h],
    [sideX, building.y, building.h],
  ];
  const roofFace = [
    [building.x, building.y, building.h],
    [building.x + building.w, building.y, building.h],
    [building.x + building.w, building.y + building.d, building.h],
    [building.x, building.y + building.d, building.h],
  ];
  projectWall(sideFace, facadeShade(building.color, .57));
  projectWall(frontFace, facadeShade(building.color, .76));
  projectWall(roofFace, facadeShade(building.color, 1.08), "rgba(255, 246, 230, .45)");

  projectWall([
    [building.x, frontY, 2],
    [building.x + building.w, frontY, 2],
    [building.x + building.w, frontY, building.h * .07],
    [building.x, frontY, building.h * .07],
  ], facadeShade(building.color, .7), "rgba(241, 225, 199, .3)");

  const windowRows = detailed
    ? building.h > 78 ? [building.h * .27, building.h * .59] : [building.h * .42]
    : [];
  const frontColumns = detailed ? building.w > 120 ? 3 : 2 : 0;
  for (let column = 0; column < frontColumns; column += 1) {
    const centerX = building.x + building.w * ((column + 1) / (frontColumns + 1));
    for (const sill of windowRows) {
      const halfWindow = building.w / (frontColumns * 7.5);
      const glazing = [
        [centerX - halfWindow, frontY, sill],
        [centerX + halfWindow, frontY, sill],
        [centerX + halfWindow, frontY, sill + building.h * .2],
        [centerX - halfWindow, frontY, sill + building.h * .2],
      ];
      projectWall(glazing, "#34505b", "rgba(238, 222, 194, .68)");
      projectWall([
        [centerX - halfWindow * .66, frontY, sill + building.h * .025],
        [centerX - halfWindow * .32, frontY, sill + building.h * .025],
        [centerX - halfWindow * .32, frontY, sill + building.h * .17],
        [centerX - halfWindow * .66, frontY, sill + building.h * .17],
      ], "rgba(211, 227, 222, .58)");
    }
  }
  const sideColumns = 2;
  for (let column = 0; column < sideColumns; column += 1) {
    const centerY = building.y + building.d * ((column + 1) / (sideColumns + 1));
    for (const sill of windowRows) {
      const halfWindow = building.d / 8;
      projectWall([
        [sideX, centerY - halfWindow, sill],
        [sideX, centerY + halfWindow, sill],
        [sideX, centerY + halfWindow, sill + building.h * .2],
        [sideX, centerY - halfWindow, sill + building.h * .2],
      ], "#2f4852", "rgba(238, 222, 194, .55)");
    }
  }

  for (const fraction of detailed ? [.09, .91] : []) {
    const columnX = building.x + building.w * fraction;
    const columnWidth = building.w * .025;
    projectWall([
      [columnX - columnWidth / 2, frontY, building.h * .08],
      [columnX + columnWidth / 2, frontY, building.h * .08],
      [columnX + columnWidth / 2, frontY, building.h * .9],
      [columnX - columnWidth / 2, frontY, building.h * .9],
    ], "rgba(244, 224, 187, .26)");
  }

  const doorWidth = building.w * .15;
  const doorCenterX = building.x + building.w * .5;
  if (detailed) projectWall([
    [doorCenterX - doorWidth / 2, frontY, 0],
    [doorCenterX + doorWidth / 2, frontY, 0],
    [doorCenterX + doorWidth / 2, frontY, building.h * .36],
    [doorCenterX - doorWidth / 2, frontY, building.h * .36],
  ], "#51463c", "rgba(239, 218, 183, .6)");
  if (detailed) projectWall([
    [doorCenterX - doorWidth * .85, frontY, building.h * .4],
    [doorCenterX + doorWidth * .85, frontY, building.h * .4],
    [doorCenterX + doorWidth * .85, frontY + (frontY === building.y + building.d ? building.d : -building.d) * .12, building.h * .4],
    [doorCenterX - doorWidth * .85, frontY + (frontY === building.y + building.d ? building.d : -building.d) * .12, building.h * .4],
  ], facadeShade(building.color, .8), "rgba(247, 235, 211, .64)");
  if (detailed) projectWall([
    [doorCenterX - doorWidth * .8, frontY, building.h * .4],
    [doorCenterX + doorWidth * .8, frontY, building.h * .4],
    [doorCenterX + doorWidth * .8, frontY + (frontY === building.y + building.d ? building.d : -building.d) * .13, building.h * .4],
    [doorCenterX - doorWidth * .8, frontY + (frontY === building.y + building.d ? building.d : -building.d) * .13, building.h * .4],
  ], facadeShade(building.color, 1.2), "rgba(255, 237, 197, .78)");
  for (const elevation of detailed ? windowRows.slice(1).map((sill) => sill - building.h * .07) : []) {
    const band = projectBuildingLine(
      [building.x, frontY, elevation],
      [building.x + building.w, frontY, elevation],
    );
    if (band.length === 2) {
      context.strokeStyle = "rgba(241, 225, 199, .44)";
      context.lineWidth = Math.max(1, band[0].scale * 2.2);
      context.beginPath();
      context.moveTo(band[0].x, band[0].y);
      context.lineTo(band[1].x, band[1].y);
      context.stroke();
    }
  }

  if (detailed) projectWall([
    [building.x, frontY, building.h],
    [building.x + building.w, frontY, building.h],
    [building.x + building.w, frontY, building.h + 5],
    [building.x, frontY, building.h + 5],
  ], facadeShade(building.color, 1.15));

  const roofUnitX = building.x + building.w * .67;
  const roofUnitY = building.y + building.d * .34;
  if (detailed) projectWall([
    [roofUnitX, roofUnitY, building.h],
    [roofUnitX + building.w * .18, roofUnitY, building.h],
    [roofUnitX + building.w * .18, roofUnitY + building.d * .13, building.h],
    [roofUnitX, roofUnitY + building.d * .13, building.h],
  ], "#817e76", "rgba(255, 247, 230, .42)");

  const roofCenter = detailed ? projectWorldPoint(centerX, centerY, building.h) : null;
  if (roofCenter && roofCenter.x > -170 && roofCenter.x < game.width + 170) {
    context.fillStyle = "rgba(43, 48, 48, .92)";
    context.font = `600 ${clamp(8 * roofCenter.scale, 5, 9)}px 'DM Mono', monospace`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(building.label, roofCenter.x, roofCenter.y);
  }
  context.restore();
}

function drawFountain() {
  const base = projectWorldPoint(FOUNTAIN.x, FOUNTAIN.y);
  if (!base || base.x < -140 || base.x > game.width + 140) return;
  const radius = FOUNTAIN.radius * base.scale;
  context.save();
  context.fillStyle = "rgba(27, 44, 31, .3)";
  context.beginPath();
  context.ellipse(base.x, base.y + radius * .12, radius * 1.65, radius * .58, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#b8b49a";
  context.beginPath();
  context.ellipse(base.x, base.y, radius * 1.55, radius * .58, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#eee2bd";
  context.lineWidth = Math.max(1, base.scale * 5);
  context.stroke();
  context.fillStyle = "#5ba8a1";
  context.beginPath();
  context.ellipse(base.x, base.y - radius * .04, radius * 1.28, radius * .43, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(219, 250, 231, .75)";
  context.lineWidth = Math.max(1, base.scale * 2);
  context.beginPath();
  context.ellipse(base.x, base.y - radius * .05, radius * .76, radius * .25, 0, Math.PI * .08, Math.PI * .88);
  context.stroke();
  context.fillStyle = "#ded4b6";
  context.beginPath();
  context.ellipse(base.x, base.y - radius * .15, radius * .32, radius * .15, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(224, 252, 240, .84)";
  context.lineWidth = Math.max(1, base.scale * 2);
  context.beginPath();
  context.moveTo(base.x, base.y - radius * .2);
  context.quadraticCurveTo(base.x - radius * .13, base.y - radius * 1.25, base.x, base.y - radius * 1.85);
  context.quadraticCurveTo(base.x + radius * .12, base.y - radius * 1.25, base.x, base.y - radius * .2);
  context.stroke();
  context.restore();
}

function drawNRGStadium() {
  const center = projectWorldPoint(STADIUM.x + STADIUM.w / 2, STADIUM.y + STADIUM.d / 2);
  if (!center || center.x < -STADIUM.w || center.x > game.width + STADIUM.w) return;
  const scale = clamp(center.scale, 0.28, 1.35);
  const rx = STADIUM.w * scale * 0.49;
  const ry = STADIUM.d * scale * 0.39;
  const height = STADIUM.h * scale;
  context.save();
  context.translate(center.x, center.y);
  context.fillStyle = "rgba(30, 43, 34, .35)";
  context.beginPath();
  context.ellipse(6 * scale, 4 * scale, rx * 1.12, ry * 1.17, 0, 0, Math.PI * 2);
  context.fill();

  const facade = context.createLinearGradient(0, -height * .2, 0, ry * .72);
  facade.addColorStop(0, "#adb6aa");
  facade.addColorStop(1, "#58685d");
  context.fillStyle = facade;
  context.beginPath();
  context.ellipse(0, height * .12, rx, ry, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#e8dcb9";
  context.lineWidth = Math.max(1, scale * 8);
  context.stroke();
  context.fillStyle = "#313e38";
  context.beginPath();
  context.ellipse(0, -height * .04, rx * .88, ry * .87, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#a8b7a5";
  context.beginPath();
  context.ellipse(0, -height * .12, rx * .78, ry * .72, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#385c43";
  context.beginPath();
  context.ellipse(0, -height * .13, rx * .51, ry * .4, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(242, 244, 216, .8)";
  context.lineWidth = Math.max(1, scale * 2);
  context.beginPath();
  context.ellipse(0, -height * .13, rx * .42, ry * .3, 0, 0, Math.PI * 2);
  context.moveTo(-rx * .48, -height * .13);
  context.lineTo(rx * .48, -height * .13);
  context.stroke();

  const roof = context.createLinearGradient(-rx, -ry, rx, ry);
  roof.addColorStop(0, "#f1e4c4");
  roof.addColorStop(.4, "#c8c4ad");
  roof.addColorStop(1, "#8d9c8d");
  context.fillStyle = roof;
  context.beginPath();
  context.ellipse(0, -height * .26, rx, ry * .79, 0, 0, Math.PI * 2);
  context.ellipse(0, -height * .26, rx * .57, ry * .43, 0, 0, Math.PI * 2, true);
  context.fill("evenodd");
  context.strokeStyle = "#f3e7c7";
  context.lineWidth = Math.max(1, scale * 4);
  context.beginPath();
  context.ellipse(0, -height * .26, rx, ry * .79, 0, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = "rgba(91, 107, 95, .72)";
  context.lineWidth = Math.max(1, scale * 2);
  for (let rib = -3; rib <= 3; rib += 1) {
    const offset = rib * rx * .2;
    context.beginPath();
    context.moveTo(offset, -height * .26 - ry * .78);
    context.lineTo(offset * .58, -height * .26 - ry * .38);
    context.stroke();
  }
  context.fillStyle = "#1a2921";
  context.fillRect(-rx * .34, -ry * .68 - height * .26, rx * .68, Math.max(20 * scale, 11));
  context.fillStyle = "#f0d98f";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${clamp(15 * scale, 8, 20)}px 'DM Mono', monospace`;
  context.fillText("NRG STADIUM", 0, -ry * .68 - height * .26 + Math.max(10 * scale, 6), rx * .64);
  context.restore();
}

function drawFountainPerspective() {
  const center = projectWorldPoint(FOUNTAIN.x, FOUNTAIN.y);
  if (!center || center.x < -140 || center.x > game.width + 140) return;
  const rim = projectEllipse(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.radius * 1.55, FOUNTAIN.radius * 1.12);
  const water = projectEllipse(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.radius * 1.28, FOUNTAIN.radius * 0.9, 2);
  if ([...rim, ...water].some((point) => !point)) return;
  const pedestal = projectWorldPoint(FOUNTAIN.x, FOUNTAIN.y, 10);
  const jetTop = projectWorldPoint(FOUNTAIN.x, FOUNTAIN.y, 72);
  const jetControl = projectWorldPoint(FOUNTAIN.x + 5, FOUNTAIN.y, 46);
  if (!pedestal || !jetTop || !jetControl) return;

  context.save();
  context.fillStyle = "rgba(27, 44, 31, .22)";
  context.beginPath();
  traceProjectedPoints(rim);
  context.fill();
  context.fillStyle = "#d5cfb6";
  context.beginPath();
  traceProjectedPoints(rim);
  context.fill();
  context.fillStyle = "#448f8d";
  context.beginPath();
  traceProjectedPoints(water);
  context.fill();

  const ripple = projectEllipse(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.radius * 0.76, FOUNTAIN.radius * 0.52, 4);
  if (ripple.every(Boolean)) {
    context.strokeStyle = "rgba(219, 250, 231, .7)";
    context.lineWidth = Math.max(1, center.scale * 2);
    context.beginPath();
    traceProjectedPoints(ripple);
    context.stroke();
  }
  context.strokeStyle = "rgba(224, 252, 240, .84)";
  context.lineWidth = Math.max(1, center.scale * 2.5);
  context.beginPath();
  context.moveTo(pedestal.x, pedestal.y);
  context.quadraticCurveTo(jetControl.x, jetControl.y, jetTop.x, jetTop.y);
  context.stroke();
  context.fillStyle = "#ded4b6";
  context.beginPath();
  context.ellipse(pedestal.x, pedestal.y, Math.max(2, center.scale * 14), Math.max(1, center.scale * 7), 0, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawStadiumPerspective() {
  const centerX = STADIUM.x + STADIUM.w / 2;
  const centerY = STADIUM.y + STADIUM.d / 2;
  const center = projectWorldPoint(centerX, centerY);
  if (!center || center.x < -STADIUM.w || center.x > game.width + STADIUM.w) return;

  const radiusX = STADIUM.w * 0.5;
  const radiusY = STADIUM.d * 0.5;
  const roofHeight = STADIUM.h;
  const segments = 48;
  const ground = projectEllipse(centerX, centerY, radiusX, radiusY, 0, segments);
  const top = projectEllipse(centerX, centerY, radiusX, radiusY, roofHeight, segments);
  const roofOpening = projectEllipse(centerX, centerY, radiusX * 0.57, radiusY * 0.5, roofHeight, segments);
  const bowlTop = projectEllipse(centerX, centerY, radiusX * 0.59, radiusY * 0.52, roofHeight * 0.72, segments);
  const bowlBase = projectEllipse(centerX, centerY, radiusX * 0.49, radiusY * 0.41, 12, segments);
  const field = projectEllipse(centerX, centerY, radiusX * 0.47, radiusY * 0.38, 8, segments);
  const shadow = projectEllipse(centerX, centerY, radiusX * 1.1, radiusY * 1.1, 0, segments);
  if ([...ground, ...top, ...roofOpening, ...bowlTop, ...bowlBase, ...field, ...shadow].some((point) => !point)) return;

  context.save();
  context.fillStyle = "rgba(30, 43, 34, .22)";
  context.beginPath();
  traceProjectedPoints(shadow);
  context.fill();

  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const nextAngle = ((index + 1) / segments) * Math.PI * 2;
    const groundStart = projectWorldPoint(
      centerX + Math.cos(angle) * radiusX,
      centerY + Math.sin(angle) * radiusY,
    );
    const groundEnd = projectWorldPoint(
      centerX + Math.cos(nextAngle) * radiusX,
      centerY + Math.sin(nextAngle) * radiusY,
    );
    const roofStart = projectWorldPoint(
      centerX + Math.cos(angle) * radiusX,
      centerY + Math.sin(angle) * radiusY,
      roofHeight,
    );
    const roofEnd = projectWorldPoint(
      centerX + Math.cos(nextAngle) * radiusX,
      centerY + Math.sin(nextAngle) * radiusY,
      roofHeight,
    );
    if (!groundStart || !groundEnd || !roofStart || !roofEnd) continue;
    const nearSide = groundStart.depth < center.depth;
    context.fillStyle = nearSide
      ? index % 2 ? "#58685d" : "#718176"
      : index % 2 ? "#7b897d" : "#8a9588";
    context.beginPath();
    context.moveTo(groundStart.x, groundStart.y);
    context.lineTo(groundEnd.x, groundEnd.y);
    context.lineTo(roofEnd.x, roofEnd.y);
    context.lineTo(roofStart.x, roofStart.y);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(38, 53, 44, .25)";
    context.lineWidth = 1;
    context.stroke();
  }

  context.fillStyle = "#35443a";
  context.beginPath();
  traceProjectedPoints(bowlTop);
  traceProjectedPoints(bowlBase, true);
  context.fill("evenodd");
  context.fillStyle = "#b09b7d";
  context.beginPath();
  const upperSeats = projectEllipse(centerX, centerY, radiusX * 0.565, radiusY * 0.49, roofHeight * 0.62, segments);
  const lowerSeats = projectEllipse(centerX, centerY, radiusX * 0.52, radiusY * 0.45, roofHeight * 0.4, segments);
  if (upperSeats.every(Boolean) && lowerSeats.every(Boolean)) {
    traceProjectedPoints(upperSeats);
    traceProjectedPoints(lowerSeats, true);
    context.fill("evenodd");
  }
  context.fillStyle = "#426e4e";
  context.beginPath();
  traceProjectedPoints(field);
  context.fill();

  const pitch = [
    projectWorldPoint(centerX - radiusX * 0.3, centerY - radiusY * 0.22, 9),
    projectWorldPoint(centerX + radiusX * 0.3, centerY - radiusY * 0.22, 9),
    projectWorldPoint(centerX + radiusX * 0.3, centerY + radiusY * 0.22, 9),
    projectWorldPoint(centerX - radiusX * 0.3, centerY + radiusY * 0.22, 9),
  ];
  if (pitch.every(Boolean)) {
    context.strokeStyle = "rgba(236, 238, 205, .72)";
    context.lineWidth = Math.max(1, center.scale * 1.6);
    context.beginPath();
    traceProjectedPoints(pitch);
    context.stroke();
    const halfway = projectWorldPoint(centerX, centerY, 9);
    const circle = projectEllipse(centerX, centerY, radiusX * 0.075, radiusY * 0.11, 9, 20);
    if (halfway && circle.every(Boolean)) {
      context.beginPath();
      context.moveTo(halfway.x, pitch[0].y);
      context.lineTo(halfway.x, pitch[2].y);
      context.stroke();
      context.beginPath();
      traceProjectedPoints(circle);
      context.stroke();
    }
  }

  context.fillStyle = "#e4d7b6";
  context.beginPath();
  traceProjectedPoints(top);
  traceProjectedPoints(roofOpening, true);
  context.fill("evenodd");
  context.strokeStyle = "rgba(250, 240, 216, .86)";
  context.lineWidth = Math.max(1, center.scale * 4);
  context.beginPath();
  traceProjectedPoints(top);
  context.stroke();
  context.strokeStyle = "rgba(75, 92, 81, .78)";
  context.lineWidth = Math.max(1, center.scale * 2);
  for (let rib = 0; rib < segments; rib += 4) {
    const angle = (rib / segments) * Math.PI * 2;
    const outer = projectWorldPoint(
      centerX + Math.cos(angle) * radiusX,
      centerY + Math.sin(angle) * radiusY,
      roofHeight,
    );
    const inner = projectWorldPoint(
      centerX + Math.cos(angle) * radiusX * 0.57,
      centerY + Math.sin(angle) * radiusY * 0.5,
      roofHeight,
    );
    if (!outer || !inner) continue;
    context.beginPath();
    context.moveTo(outer.x, outer.y);
    context.lineTo(inner.x, inner.y);
    context.stroke();
  }

  const sign = projectWorldPoint(centerX, centerY + radiusY * 0.89, roofHeight * 0.34);
  if (sign) {
    const signWidth = Math.max(36, sign.scale * 128);
    const signHeight = Math.max(10, sign.scale * 24);
    context.fillStyle = "#24382c";
    context.fillRect(sign.x - signWidth / 2, sign.y - signHeight / 2, signWidth, signHeight);
    context.fillStyle = "#f0d98f";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `700 ${clamp(sign.scale * 18, 7, 13)}px 'DM Mono', monospace`;
    context.fillText("NRG", sign.x, sign.y, signWidth - 8);
  }
  context.restore();
}

function drawSign(district) {
  const base = projectWorldPoint(district.signX, district.signY);
  if (!base || base.x < -170 || base.x > game.width + 170) return;
  const scale = clamp(base.scale, .34, 1.45);
  const boardWidth = clamp(155 * scale, 54, 176);
  const boardHeight = clamp(55 * scale, 23, 52);
  const postHeight = clamp(66 * scale, 20, 70);
  const x = base.x;
  const y = base.y - postHeight;
  context.save();
  context.fillStyle = "rgba(25, 37, 28, .28)";
  context.beginPath();
  context.ellipse(x, base.y, boardWidth * .54, Math.max(2, scale * 7), 0, 0, Math.PI * 2);
  context.fill();
  const postGradient = context.createLinearGradient(x - boardWidth * .28, 0, x + boardWidth * .28, 0);
  postGradient.addColorStop(0, "#394039");
  postGradient.addColorStop(.5, "#a39a7d");
  postGradient.addColorStop(1, "#45483e");
  context.fillStyle = postGradient;
  for (const side of [-1, 1]) {
    const postX = x + side * boardWidth * .25;
    context.fillRect(postX, y + boardHeight * .66, Math.max(2, 3.5 * scale), postHeight * .36);
    context.fillStyle = district.color;
    context.fillRect(postX, y + boardHeight * .66, Math.max(1, scale), postHeight * .36);
    context.fillStyle = postGradient;
  }
  context.fillStyle = "#10191a";
  context.fillRect(x - boardWidth / 2 - scale * 2, y + scale * 2, boardWidth + scale * 4, boardHeight + scale * 3);
  const boardGradient = context.createLinearGradient(x, y, x, y + boardHeight);
  boardGradient.addColorStop(0, "#263634");
  boardGradient.addColorStop(.52, "#142320");
  boardGradient.addColorStop(1, "#101b1a");
  context.fillStyle = boardGradient;
  context.fillRect(x - boardWidth / 2, y, boardWidth, boardHeight);
  context.fillStyle = `${district.color}22`;
  context.fillRect(x - boardWidth / 2 + scale * 2, y + scale * 2, boardWidth - scale * 4, Math.max(1, boardHeight * .09));
  context.strokeStyle = district.color;
  context.lineWidth = Math.max(1, scale * 1.5);
  context.strokeRect(x - boardWidth / 2, y, boardWidth, boardHeight);
  context.strokeStyle = "rgba(237, 241, 220, .2)";
  context.lineWidth = Math.max(.6, scale * .6);
  context.strokeRect(x - boardWidth / 2 + scale * 3, y + scale * 3, boardWidth - scale * 6, boardHeight - scale * 6);
  context.fillStyle = district.color;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const headingFont = clamp(10 * scale, 7, 13);
  context.font = `600 ${headingFont}px 'DM Mono', monospace`;
  context.fillText(`${district.number}  ${district.shortTitle.toUpperCase()}`, x, y + boardHeight * .4, boardWidth - 8);
  context.font = `400 ${clamp(7 * scale, 6, 9)}px 'DM Mono', monospace`;
  context.fillStyle = "#d5dece";
  context.fillText("SLOW + E TO OPEN", x, y + boardHeight * .73, boardWidth - 8);
  context.fillStyle = district.color;
  const boltRadius = Math.max(.8, scale);
  for (const side of [-1, 1]) {
    context.beginPath();
    context.arc(x + side * (boardWidth / 2 - scale * 5), y + boardHeight * .5, boltRadius, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawRouteSign(sign, destination) {
  const segment = ROAD_SEGMENTS.find((road) => road.id === sign.roadId);
  if (!segment) return;
  const point = roadPoint(segment, sign.along, sign.side * (DRIVE.roadWidth * .78));
  const base = projectWorldPoint(point.x, point.y);
  if (!base || base.x < -180 || base.x > game.width + 180) return;
  const scale = clamp(base.scale, .4, 1.35);
  const width = 178 * scale;
  const height = 49 * scale;
  const post = 76 * scale;
  const x = base.x;
  const y = base.y - post;
  context.save();
  context.fillStyle = "rgba(20, 32, 24, .26)";
  context.beginPath();
  context.ellipse(x, base.y, width * .48, Math.max(2, scale * 6), 0, 0, Math.PI * 2);
  context.fill();
  const postGradient = context.createLinearGradient(x - width * .34, 0, x + width * .34, 0);
  postGradient.addColorStop(0, "#343a33");
  postGradient.addColorStop(.5, "#968e71");
  postGradient.addColorStop(1, "#41443a");
  context.fillStyle = postGradient;
  for (const side of [-1, 1]) {
    context.fillRect(x + side * width * .34, y + height * .62, 4 * scale, post * .4);
  }
  context.fillStyle = "#10191a";
  context.fillRect(x - width / 2 - scale * 2, y + scale * 2, width + scale * 4, height + scale * 3);
  const boardGradient = context.createLinearGradient(x, y, x, y + height);
  boardGradient.addColorStop(0, "#263634");
  boardGradient.addColorStop(.55, "#142320");
  boardGradient.addColorStop(1, "#101b1a");
  context.fillStyle = boardGradient;
  context.fillRect(x - width / 2, y, width, height);
  context.fillStyle = `${destination.color}24`;
  context.fillRect(x - width / 2 + scale * 2, y + scale * 2, width - scale * 4, Math.max(1, height * .1));
  context.strokeStyle = destination.color;
  context.lineWidth = Math.max(1, scale * 1.6);
  context.strokeRect(x - width / 2, y, width, height);
  context.strokeStyle = "rgba(237, 241, 220, .22)";
  context.lineWidth = Math.max(.6, scale * .6);
  context.strokeRect(x - width / 2 + scale * 3, y + scale * 3, width - scale * 6, height - scale * 6);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = destination.color;
  context.font = `500 ${clamp(9 * scale, 7, 12)}px 'DM Mono', monospace`;
  const arrow = segment.id === "projects" ? "←" : segment.id === "education" ? "↑" : segment.id === "skills" ? "↓" : "→";
  context.fillText(`${destination.number}  ${destination.shortTitle.toUpperCase()} ${arrow}`, x, y + height * .38, width - 10);
  context.fillStyle = "#f3f0df";
  context.font = `400 ${clamp(7 * scale, 6, 9)}px 'DM Mono', monospace`;
  context.fillText(segment.name, x, y + height * .72, width - 10);
  context.fillStyle = destination.color;
  for (const side of [-1, 1]) {
    context.beginPath();
    context.arc(x + side * (width / 2 - scale * 5), y + height * .5, Math.max(.8, scale), 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawBillboardArtwork(exhibit, x, y, width, height) {
  context.save();
  context.fillStyle = `${exhibit.color}26`;
  context.fillRect(x, y, width, height);
  context.strokeStyle = `${exhibit.color}88`;
  context.lineWidth = 1;
  context.strokeRect(x, y, width, height);
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  context.translate(centerX, centerY);
  const unit = Math.min(width, height) / 50;
  context.scale(unit, unit);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = exhibit.color;
  context.fillStyle = exhibit.color;

  switch (exhibit.visual) {
    case "dashboard":
      context.strokeStyle = "rgba(231, 239, 215, .8)";
      context.strokeRect(-20, -15, 40, 30);
      context.fillStyle = exhibit.color;
      context.fillRect(-15, 4, 6, 7);
      context.fillRect(-4, -3, 6, 14);
      context.fillRect(7, -10, 6, 21);
      context.beginPath();
      context.moveTo(-15, -7);
      context.lineTo(-4, -12);
      context.lineTo(5, -8);
      context.lineTo(15, -13);
      context.stroke();
      break;
    case "agent":
      context.beginPath();
      context.arc(0, -8, 7, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(-13, 17);
      context.quadraticCurveTo(-12, 1, 0, 1);
      context.quadraticCurveTo(12, 1, 13, 17);
      context.closePath();
      context.fill();
      context.strokeStyle = "#23352c";
      context.beginPath();
      context.moveTo(-3, -8);
      context.lineTo(0, -6);
      context.lineTo(3, -8);
      context.stroke();
      break;
    case "foodscope":
      context.beginPath();
      context.ellipse(0, 1, 17, 12, -.18, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(-1, 9);
      context.quadraticCurveTo(0, -13, 14, -18);
      context.quadraticCurveTo(15, -4, -1, 9);
      context.fill();
      context.strokeStyle = "#334438";
      context.beginPath();
      context.moveTo(1, 6);
      context.lineTo(10, -10);
      context.stroke();
      break;
    case "finance":
      context.beginPath();
      context.moveTo(-18, 14);
      context.lineTo(-18, -8);
      context.lineTo(-8, -8);
      context.lineTo(-8, 14);
      context.moveTo(-3, 14);
      context.lineTo(-3, -16);
      context.lineTo(7, -16);
      context.lineTo(7, 14);
      context.moveTo(12, 14);
      context.lineTo(12, -1);
      context.lineTo(22, -1);
      context.lineTo(22, 14);
      context.stroke();
      context.beginPath();
      context.moveTo(-18, -18);
      context.lineTo(-2, -22);
      context.lineTo(9, -15);
      context.lineTo(20, -24);
      context.stroke();
      break;
    case "water":
    case "flood":
      context.beginPath();
      context.moveTo(0, -22);
      context.bezierCurveTo(-6, -11, -17, 1, -17, 9);
      context.arc(0, 9, 17, Math.PI, 0);
      context.bezierCurveTo(17, 1, 6, -11, 0, -22);
      context.fill();
      context.strokeStyle = "#294a4a";
      context.beginPath();
      context.moveTo(-9, 8);
      context.quadraticCurveTo(-4, 2, 0, 8);
      context.quadraticCurveTo(5, 14, 10, 7);
      context.stroke();
      break;
    case "robot":
      context.strokeRect(-15, -15, 30, 27);
      context.fillRect(-10, -8, 5, 5);
      context.fillRect(5, -8, 5, 5);
      context.beginPath();
      context.moveTo(-5, 4);
      context.lineTo(5, 4);
      context.moveTo(0, -15);
      context.lineTo(0, -21);
      context.arc(0, -23, 2, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(-9, 12);
      context.lineTo(-12, 19);
      context.moveTo(9, 12);
      context.lineTo(12, 19);
      context.stroke();
      break;
    case "basketball":
      context.beginPath();
      context.arc(0, 0, 20, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#6f482d";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-19, -4);
      context.quadraticCurveTo(0, -12, 19, -4);
      context.moveTo(-19, 5);
      context.quadraticCurveTo(0, 13, 19, 5);
      context.moveTo(-5, -19);
      context.quadraticCurveTo(5, 0, -5, 19);
      context.moveTo(6, -19);
      context.quadraticCurveTo(-6, 0, 6, 19);
      context.stroke();
      break;
    case "world-cup-trophy":
      drawWorldCupTrophy(0, 0, .75);
      break;
    default:
      context.beginPath();
      context.arc(0, 0, 17, 0, Math.PI * 2);
      context.fill();
  }
  context.restore();
}

function drawWorldCupTrophy(x, y, scale = 1) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  const gold = context.createLinearGradient(-15, -28, 17, 26);
  gold.addColorStop(0, "#fff1b1");
  gold.addColorStop(.32, "#e5bd55");
  gold.addColorStop(.68, "#b47a26");
  gold.addColorStop(1, "#f1d77c");
  context.fillStyle = gold;
  context.strokeStyle = "#ffe9a1";
  context.lineWidth = 1.25;

  context.beginPath();
  context.arc(0, -20, 7.3, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.strokeStyle = "rgba(255, 242, 188, .76)";
  context.lineWidth = .7;
  context.beginPath();
  context.ellipse(0, -20, 3.2, 7.1, 0, 0, Math.PI * 2);
  context.moveTo(-6.7, -20);
  context.quadraticCurveTo(0, -23.4, 6.7, -20);
  context.moveTo(-6.7, -20);
  context.quadraticCurveTo(0, -16.6, 6.7, -20);
  context.stroke();

  context.fillStyle = gold;
  context.beginPath();
  context.moveTo(-5.3, -15.7);
  context.bezierCurveTo(-12, -14, -13, -5, -7, 0);
  context.bezierCurveTo(-4, 3, -3.4, 7, -5.8, 12);
  context.lineTo(-12.2, 20);
  context.quadraticCurveTo(-4, 17.4, 0, 13);
  context.quadraticCurveTo(4, 17.4, 12.2, 20);
  context.lineTo(5.8, 12);
  context.bezierCurveTo(3.4, 7, 4, 3, 7, 0);
  context.bezierCurveTo(13, -5, 12, -14, 5.3, -15.7);
  context.quadraticCurveTo(3.4, -10, 0, -10.2);
  context.quadraticCurveTo(-3.4, -10, -5.3, -15.7);
  context.closePath();
  context.fill();
  context.stroke();

  context.strokeStyle = "rgba(255, 239, 181, .82)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(-6.2, -8.7);
  context.quadraticCurveTo(-13.2, -14, -13.1, -7);
  context.quadraticCurveTo(-12.8, -2.7, -7, -.2);
  context.moveTo(6.2, -8.7);
  context.quadraticCurveTo(13.2, -14, 13.1, -7);
  context.quadraticCurveTo(12.8, -2.7, 7, -.2);
  context.stroke();

  const base = context.createLinearGradient(-8, 18, 8, 29);
  base.addColorStop(0, "#286044");
  base.addColorStop(.5, "#163d30");
  base.addColorStop(1, "#102a24");
  context.fillStyle = base;
  context.beginPath();
  context.moveTo(-7.3, 19);
  context.lineTo(7.3, 19);
  context.lineTo(8.7, 27);
  context.lineTo(-8.7, 27);
  context.closePath();
  context.fill();
  context.strokeStyle = "#b79645";
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = "#e7c764";
  context.fillRect(-7.4, 22, 14.8, 1.2);
  context.restore();
}

function drawEmployerLogo(exhibit, x, y, size) {
  const brand = EMPLOYER_BRANDS[exhibit.contentId];
  if (!brand) return;
  const height = Math.max(13, size * .2);
  const width = Math.max(32, size - 4);
  const left = x + 2;
  const top = y + size - height - 2;
  context.save();
  context.fillStyle = "rgba(16, 23, 27, .94)";
  context.fillRect(left, top, width, height);
  context.fillStyle = brand.color;
  context.fillRect(left, top, Math.max(2, size * .045), height);

  const badgeSize = height * .78;
  const badgeX = left + badgeSize * .78;
  const badgeY = top + height / 2;
  context.fillStyle = brand.color;
  context.strokeStyle = "rgba(247, 241, 220, .78)";
  context.lineWidth = Math.max(.7, size * .013);
  if (brand.style === "fifa") {
    context.beginPath();
    context.arc(badgeX, badgeY, badgeSize * .44, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = "#18364a";
    context.font = `800 ${Math.max(5, badgeSize * .58)}px 'DM Sans', sans-serif`;
  } else {
    context.beginPath();
    context.roundRect(badgeX - badgeSize * .44, badgeY - badgeSize * .44, badgeSize * .88, badgeSize * .88, brand.style === "food" ? badgeSize : 2);
    context.fill();
    context.stroke();
    context.fillStyle = "#17242a";
    context.font = `800 ${Math.max(6, badgeSize * .62)}px 'DM Sans', sans-serif`;
  }
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(brand.mark, badgeX, badgeY + .2);
  if (brand.style === "together") {
    context.strokeStyle = brand.color;
    context.lineWidth = Math.max(1, badgeSize * .11);
    context.beginPath();
    context.arc(badgeX, badgeY, badgeSize * .3, -.65, .65);
    context.stroke();
  } else if (brand.style === "maxel") {
    context.fillStyle = "#17242a";
    context.beginPath();
    context.arc(badgeX + badgeSize * .22, badgeY - badgeSize * .22, badgeSize * .09, 0, Math.PI * 2);
    context.fill();
  } else if (brand.style === "axiom") {
    context.strokeStyle = "rgba(237, 244, 246, .8)";
    context.lineWidth = Math.max(.6, badgeSize * .06);
    context.beginPath();
    context.moveTo(badgeX - badgeSize * .25, badgeY + badgeSize * .19);
    context.lineTo(badgeX, badgeY - badgeSize * .22);
    context.lineTo(badgeX + badgeSize * .25, badgeY + badgeSize * .19);
    context.stroke();
  }
  context.fillStyle = "#f4f1e7";
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.font = `700 ${Math.max(4.5, Math.min(7, size * .095))}px 'DM Mono', monospace`;
  context.fillText(brand.name, left + badgeSize * 1.55, badgeY, width - badgeSize * 1.8);
  context.restore();
}

function drawProjectLandmark(exhibit, basePoint) {
  const base = projectWorldPoint(basePoint.x, basePoint.y);
  if (!base || base.x < -280 || base.x > game.width + 280) return;
  const scale = clamp(base.scale, .55, 1.25);
  const width = 196 * scale;
  const height = 88 * scale;
  context.save();
  context.globalAlpha = clamp((RENDER_DISTANCE - base.depth) / (RENDER_DISTANCE * .2), .35, 1);
  const shadow = context.createRadialGradient(base.x, base.y + 7 * scale, 2, base.x, base.y + 7 * scale, width * .7);
  shadow.addColorStop(0, "rgba(45, 37, 27, .32)");
  shadow.addColorStop(1, "rgba(45, 37, 27, 0)");
  context.fillStyle = shadow;
  context.beginPath();
  context.ellipse(base.x, base.y + 7 * scale, width * .72, 15 * scale, 0, 0, Math.PI * 2);
  context.fill();

  if (exhibit.visual === "formula") {
    context.translate(base.x, base.y);
    context.scale(scale, scale);
    context.fillStyle = "#22cdd8";
    context.beginPath();
    context.moveTo(-93,0); context.lineTo(-12,-18); context.lineTo(14,-38);
    context.lineTo(60,-13); context.lineTo(78,2); context.lineTo(-93,5); context.fill();
    context.fillRect(67,-39,9,40); context.fillRect(56,-43,32,6);
    context.fillRect(-98,0,32,6);
    for (const x of [-53,51]) {
      context.fillStyle = "#15182a"; context.beginPath(); context.arc(x,-4,17,0,2*Math.PI); context.fill();
      context.strokeStyle="#ff7842"; context.lineWidth=2;context.beginPath();context.arc(x,-4,13,0,2*Math.PI);context.stroke();
    }
  } else if (exhibit.id === "tx-flood") {
    const waterTop = base.y + (game.txFloodScenario === "higher" ? 9 : 22) * scale;
    context.fillStyle = "#625948";
    context.beginPath();
    context.moveTo(base.x - width * .7, base.y + 5 * scale);
    context.lineTo(base.x - width * .5, base.y - 16 * scale);
    context.lineTo(base.x + width * .55, base.y - 12 * scale);
    context.lineTo(base.x + width * .73, base.y + 6 * scale);
    context.closePath();
    context.fill();
    context.fillStyle = "#527a78";
    context.beginPath();
    context.moveTo(base.x - width * .66, waterTop);
    context.quadraticCurveTo(base.x - width * .28, waterTop - 3 * scale, base.x, waterTop);
    context.quadraticCurveTo(base.x + width * .35, waterTop + 3 * scale, base.x + width * .68, waterTop);
    context.lineTo(base.x + width * .75, base.y + 12 * scale);
    context.lineTo(base.x - width * .72, base.y + 12 * scale);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(218, 227, 199, .45)";
    context.lineWidth = Math.max(1, scale);
    context.beginPath();
    context.moveTo(base.x - width * .54, waterTop - 3 * scale);
    context.quadraticCurveTo(base.x - width * .08, waterTop - 6 * scale, base.x + width * .5, waterTop - 2 * scale);
    context.stroke();
    const hutX = base.x + width * .35;
    context.fillStyle = "#b98f69";
    context.fillRect(hutX - 18 * scale, base.y - height * .48, 36 * scale, 24 * scale);
    context.fillStyle = "#634d3b";
    context.beginPath();
    context.moveTo(hutX - 22 * scale, base.y - height * .48);
    context.lineTo(hutX, base.y - height * .72);
    context.lineTo(hutX + 22 * scale, base.y - height * .48);
    context.closePath();
    context.fill();
    const gaugeX = base.x - width * .26;
    const gaugeY = base.y - height * .82;
    context.fillStyle = "#e7d8b8";
    context.fillRect(gaugeX - 3 * scale, gaugeY, 6 * scale, height * .96);
    context.fillStyle = "#a74f42";
    context.fillRect(gaugeX - 3 * scale, gaugeY + height * .15, 6 * scale, height * .08);
    context.fillRect(gaugeX - 3 * scale, gaugeY + height * .38, 6 * scale, height * .08);
    context.fillRect(gaugeX - 3 * scale, gaugeY + height * .61, 6 * scale, height * .08);
    context.fillStyle = "#f4e3bf";
    context.font = `700 ${clamp(7 * scale, 5, 8)}px 'DM Mono', monospace`;
    context.textAlign = "center";
    context.fillText("TXFLOOD GAUGE", gaugeX, gaugeY - 5 * scale);
  } else if (exhibit.id === "roboticsops") {
    const x = base.x - width * .55;
    const y = base.y - height * .92;
    context.fillStyle = "#594b42";
    context.fillRect(x, y + height * .3, width * 1.08, height * .7);
    context.fillStyle = "#b88866";
    context.beginPath();
    context.moveTo(x, y + height * .3);
    context.lineTo(x + width * .2, y + height * .05);
    context.lineTo(x + width * 1.08, y + height * .05);
    context.lineTo(x + width * .88, y + height * .3);
    context.closePath();
    context.fill();
    context.fillStyle = "#3e4543";
    context.fillRect(x + width * .72, y + height * .42, width * .22, height * .58);
    context.fillStyle = "rgba(242, 208, 155, .72)";
    for (let index = 0; index < 3; index += 1) {
      context.fillRect(x + width * (.13 + index * .2), y + height * .39, width * .1, height * .16);
    }
    const beltX = x + width * .05;
    const beltY = base.y + 2 * scale;
    context.fillStyle = "#272f31";
    context.fillRect(beltX, beltY, width * .77, 9 * scale);
    context.strokeStyle = "#d4c2a0";
    context.lineWidth = 2 * scale;
    context.beginPath();
    context.moveTo(beltX, beltY + 9 * scale);
    context.lineTo(beltX + width * .77, beltY + 9 * scale);
    context.stroke();
    for (let index = 0; index < 4; index += 1) {
      const progress = (game.visualTime * .22 + index * .27) % 1;
      const parcelX = beltX + progress * width * .7;
      context.fillStyle = index % 2 ? "#d8aa6d" : "#c9784e";
      context.fillRect(parcelX, beltY - 10 * scale, 12 * scale, 10 * scale);
    }
    context.fillStyle = "#f0d7b1";
    context.font = `700 ${clamp(7 * scale, 5, 8)}px 'DM Mono', monospace`;
    context.textAlign = "center";
    context.fillText("ROBOTICS OPS · PROTOTYPE", base.x, y - 4 * scale);
  } else if (exhibit.id === "scorecastml") {
    context.fillStyle = "#53483f";
    context.beginPath();
    context.ellipse(base.x, base.y - 4 * scale, width * .64, height * .48, 0, Math.PI, Math.PI * 2);
    context.lineTo(base.x + width * .64, base.y + 5 * scale);
    context.ellipse(base.x, base.y + 5 * scale, width * .64, height * .3, 0, 0, Math.PI);
    context.closePath();
    context.fill();
    context.strokeStyle = "#c8aa7b";
    context.lineWidth = 4 * scale;
    context.beginPath();
    context.ellipse(base.x, base.y - 3 * scale, width * .58, height * .38, 0, Math.PI, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#3f724b";
    context.beginPath();
    context.ellipse(base.x, base.y + 2 * scale, width * .34, height * .18, 0, 0, Math.PI * 2);
    context.fill();
    for (let index = 0; index < 10; index += 1) {
      const angle = Math.PI + (index / 9) * Math.PI;
      const lightX = base.x + Math.cos(angle) * width * .55;
      const lightY = base.y - 4 * scale + Math.sin(angle) * height * .35;
      context.fillStyle = "#f4d18e";
      context.beginPath();
      context.arc(lightX, lightY, 1.5 * scale, 0, Math.PI * 2);
      context.fill();
    }
    const boardWidth = width * .45;
    const boardX = base.x + width * .08;
    const boardY = base.y - height * .78;
    context.fillStyle = "#202d38";
    context.fillRect(boardX, boardY, boardWidth, height * .38);
    context.strokeStyle = "#e7bd72";
    context.lineWidth = Math.max(1, scale);
    context.strokeRect(boardX, boardY, boardWidth, height * .38);
    context.fillStyle = "#ecc98a";
    context.textAlign = "center";
    context.font = `700 ${clamp(6 * scale, 5, 7)}px 'DM Mono', monospace`;
    context.fillText("SIM", boardX + boardWidth / 2, boardY + 8 * scale);
    const gameTick = Math.floor(game.visualTime / 5);
    const home = 82 + gameTick % 3;
    const away = 79 + Math.floor(gameTick / 2) % 3;
    context.font = `700 ${clamp(9 * scale, 6, 10)}px 'DM Mono', monospace`;
    context.fillText(`${home} — ${away}`, boardX + boardWidth / 2, boardY + height * .25);
    context.fillStyle = "#f3e7d1";
    context.font = `700 ${clamp(7 * scale, 5, 8)}px 'DM Mono', monospace`;
    context.fillText("SCORECASTML ARENA", base.x, boardY - 4 * scale);
  }
  context.restore();
}

function drawExhibit(exhibit, basePoint = exhibitWorldPoint(exhibit)) {
  if (!basePoint) return;
  const base = projectWorldPoint(basePoint.x, basePoint.y);
  if (!base || base.x < -250 || base.x > game.width + 250) return;
  if (FEATURED_PROJECTS.includes(exhibit.id)) drawProjectLandmark(exhibit, basePoint);
  const scale = clamp(base.scale, .48, 1.55);
  const width = 180 * scale;
  const height = 104 * scale;
  const postHeight = 48 * scale;
  const x = base.x;
  const y = base.y - postHeight;
  const artWidth = width * .38;
  const titleFont = clamp(10 * scale, 7, 15);
  const kickerFont = clamp(6.5 * scale, 5, 9);
  context.save();
  context.fillStyle = "rgba(20, 31, 24, .25)";
  context.fillRect(x - width * .4, base.y - 1, width * .8, Math.max(2, scale * 3));
  context.fillStyle = "#4c4a38";
  context.fillRect(x - width * .34, y + height * .7, Math.max(2, 4 * scale), postHeight * .48);
  context.fillRect(x + width * .28, y + height * .7, Math.max(2, 4 * scale), postHeight * .48);
  context.fillStyle = "#18251c";
  context.fillRect(x - width / 2, y, width, height);
  context.fillStyle = exhibit.color;
  context.fillRect(x - width / 2, y, width, Math.max(3, 4 * scale));
  context.strokeStyle = `${exhibit.color}b8`;
  context.lineWidth = Math.max(1, scale);
  context.strokeRect(x - width / 2, y, width, height);
  drawBillboardArtwork(exhibit, x - width / 2 + 7 * scale, y + 11 * scale, artWidth, height - 20 * scale);
  const textX = x - width / 2 + artWidth + 15 * scale;
  const textWidth = width - artWidth - 22 * scale;
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillStyle = exhibit.color;
  context.font = `500 ${kickerFont}px 'DM Mono', monospace`;
  context.fillText(exhibit.kicker, textX, y + 20 * scale, textWidth);
  context.fillStyle = "#f4f0df";
  context.font = `600 ${titleFont}px 'DM Sans', sans-serif`;
  context.fillText(exhibit.title, textX, y + 43 * scale, textWidth);
  context.fillStyle = "#b8c5b5";
  context.font = `400 ${kickerFont}px 'DM Mono', monospace`;
  context.fillText("SLOW DOWN · E TO READ", textX, y + 72 * scale, textWidth);
  drawEmployerLogo(exhibit, x - width / 2 + 7 * scale, y + 11 * scale, artWidth);
  context.restore();

  if (exhibit.visual === "world-cup-trophy") {
    const trophyPoint = projectWorldPoint(
      basePoint.x,
    basePoint.y + exhibit.side * 58,
    );
    if (trophyPoint) {
      const trophyScale = clamp(trophyPoint.scale * 1.65, .48, 1.8);
      context.save();
      context.fillStyle = "rgba(29, 40, 26, .23)";
      context.beginPath();
      context.ellipse(trophyPoint.x, trophyPoint.y, 19 * trophyScale, 6 * trophyScale, 0, 0, Math.PI * 2);
      context.fill();
      drawWorldCupTrophy(trophyPoint.x, trophyPoint.y - 35 * trophyScale, trophyScale);
      context.restore();
    }
  }
}

function drawDistrictMarker(district) {
  const point = projectWorldPoint(district.x, district.y);
  if (point && point.x > -50 && point.x < game.width + 50) {
    const radius = clamp(point.scale * 14, 3, 24);
    context.fillStyle = `${district.color}50`;
    context.beginPath();
    context.ellipse(point.x, point.y, radius * 1.6, radius * .55, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = district.color;
    context.beginPath();
    context.arc(point.x, point.y - radius, clamp(radius * .38, 2, 6), 0, Math.PI * 2);
    context.fill();
  }
}

function drawCheckpointParkingBay(checkpoint, isCurrent, isComplete) {
  const { parkingRoad: road, parkingAlong: along, parkingSide: side } = checkpoint;
  if (!road) return;
  const inside = side * (PARKING_BAY.offset - PARKING_BAY.halfWidth);
  const outside = side * (PARKING_BAY.offset + PARKING_BAY.halfWidth);
  const start = along - PARKING_BAY.halfLength;
  const end = along + PARKING_BAY.halfLength;
  const polygon = projectClippedGroundPolygon([
    roadPoint(road, start, inside),
    roadPoint(road, end, inside),
    roadPoint(road, end, outside),
    roadPoint(road, start, outside),
  ]);
  if (!polygon) return;
  const center = projectWorldPoint(checkpoint.x, checkpoint.y);
  if (!center || center.x < -140 || center.x > game.width + 140) return;

  context.save();
  context.fillStyle = isCurrent
    ? "rgba(14, 24, 25, .78)"
    : isComplete ? "rgba(22, 34, 30, .58)" : "rgba(20, 27, 29, .45)";
  context.beginPath();
  context.moveTo(polygon[0].x, polygon[0].y);
  polygon.slice(1).forEach((point) => context.lineTo(point.x, point.y));
  context.closePath();
  context.fill();

  const strokeBayLine = (lineStart, lineEnd) => {
    const line = projectWorldLine(lineStart, lineEnd, DRIVE.roadWidth * .3);
    if (!line) return;
    context.beginPath();
    context.moveTo(line[0].x, line[0].y);
    context.lineTo(line[1].x, line[1].y);
    context.stroke();
  };
  context.strokeStyle = isCurrent
    ? `${checkpoint.color}f0`
    : isComplete ? `${checkpoint.color}a0` : "rgba(239, 239, 225, .62)";
  context.lineWidth = clamp(center.scale * 1.5, .8, 3);
  context.lineCap = "round";
  strokeBayLine(roadPoint(road, start, inside), roadPoint(road, end, inside));
  strokeBayLine(roadPoint(road, start, outside), roadPoint(road, end, outside));
  strokeBayLine(roadPoint(road, end, inside), roadPoint(road, end, outside));

  context.fillStyle = isCurrent || isComplete ? checkpoint.color : "rgba(245, 244, 230, .78)";
  context.font = `700 ${clamp(center.scale * 16, 8, 17)}px 'DM Sans', sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("P", center.x, center.y);
  context.restore();
}

function drawCheckpointBeacon(checkpoint) {
  if (!checkpoint) return;
  const point = projectWorldPoint(checkpoint.x, checkpoint.y);
  if (!point || point.x < -90 || point.x > game.width + 90) return;
  const scale = clamp(point.scale, .55, 1.5);
  const radius = clamp(13 * scale, 7, 18);
  const beaconTop = point.y - 62 * scale;
  const pulse = reducedMotion.matches ? 0 : (Math.sin(game.visualTime * 2.4) + 1) / 2;
  context.save();
  context.strokeStyle = "rgba(255, 232, 160, .5)";
  context.lineWidth = Math.max(1, scale);
  context.beginPath();
  context.moveTo(point.x, beaconTop);
  context.lineTo(point.x, point.y - radius);
  context.stroke();
  context.globalAlpha = .2 + pulse * .32;
  context.strokeStyle = "rgba(255, 222, 151, .88)";
  context.lineWidth = Math.max(1, scale);
  context.beginPath();
  context.arc(point.x, point.y - radius, radius * (1.7 + pulse * .7), 0, Math.PI * 2);
  context.stroke();
  context.globalAlpha = 1;
  context.fillStyle = "rgba(255, 232, 160, .16)";
  context.beginPath();
  context.arc(point.x, point.y - radius, radius * 1.8, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#f4d477";
  context.beginPath();
  context.arc(point.x, point.y - radius, radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#243326";
  context.font = `600 ${clamp(10 * scale, 7, 11)}px 'DM Mono', monospace`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const routeIndex = game.routeMode === "highlights" ? game.highlightIndex : game.checkpointIndex;
  context.fillText(String(routeIndex + 1).padStart(2, "0"), point.x, point.y - radius);
  context.restore();
}

function drawCarEffects() {
  for (const effect of game.effects) {
    const point = projectWorldPoint(effect.x, effect.y);
    if (!point) continue;
    context.save();
    context.globalAlpha = clamp(effect.life / 0.65, 0, 0.52);
    context.fillStyle = "#e0e0d2";
    context.beginPath();
    context.ellipse(point.x, point.y, effect.radius * point.scale * 3, effect.radius * point.scale * 1.4, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function drawBoostPlume(width, length) {
  const phase = performance.now() * .02;
  const pulse = .9 + Math.sin(phase * 1.7) * .08;
  const flicker = Math.sin(phase * 3.1) * .055 + Math.cos(phase * 2.3) * .035;
  context.save();
  context.globalCompositeOperation = "lighter";

  const glow = context.createRadialGradient(0, length * .53, 1, 0, length * .67, width * .48);
  glow.addColorStop(0, "rgba(255, 202, 117, .42)");
  glow.addColorStop(.38, "rgba(255, 111, 54, .24)");
  glow.addColorStop(1, "rgba(72, 152, 205, 0)");
  context.fillStyle = glow;
  context.beginPath();
  context.ellipse(0, length * .67, width * .48, length * .54, 0, 0, Math.PI * 2);
  context.fill();

  for (const side of [-1, 1]) {
    const originX = side * width * .105;
    const baseY = length * .465;
    const tipY = length * (1.02 + flicker) * pulse;
    const flameGradient = context.createLinearGradient(originX, baseY, originX, tipY);
    flameGradient.addColorStop(0, "rgba(255, 255, 233, .98)");
    flameGradient.addColorStop(.12, "rgba(255, 220, 146, .98)");
    flameGradient.addColorStop(.42, "rgba(255, 136, 60, .92)");
    flameGradient.addColorStop(.76, "rgba(242, 73, 38, .68)");
    flameGradient.addColorStop(1, "rgba(244, 83, 47, 0)");
    context.fillStyle = flameGradient;
    context.beginPath();
    context.moveTo(originX - width * .07, baseY);
    context.quadraticCurveTo(originX - width * (.09 + flicker), length * .66, originX + width * .015, tipY);
    context.quadraticCurveTo(originX + width * (.08 - flicker), length * .68, originX + width * .07, baseY);
    context.closePath();
    context.fill();

    context.fillStyle = "rgba(196, 233, 255, .76)";
    context.beginPath();
    context.moveTo(originX - width * .025, baseY);
    context.quadraticCurveTo(originX - width * .028, length * .61, originX, length * (.78 + flicker * .4));
    context.quadraticCurveTo(originX + width * .028, length * .61, originX + width * .025, baseY);
    context.closePath();
    context.fill();

    for (let streak = 0; streak < 3; streak += 1) {
      const streakPhase = (phase * .045 + streak * .31 + (side + 1) * .17) % 1;
      const streakY = lerp(length * .51, tipY, streakPhase);
      const streakWidth = width * (.018 + (1 - streakPhase) * .018);
      context.globalAlpha = (1 - streakPhase) * .68;
      context.fillStyle = streak % 2 ? "#ffd28c" : "#b8e4ff";
      context.beginPath();
      context.moveTo(originX - streakWidth, streakY);
      context.lineTo(originX + streakWidth, streakY);
      context.lineTo(originX, streakY + length * (.07 + (1 - streakPhase) * .08));
      context.closePath();
      context.fill();
    }
    context.globalAlpha = 1;
  }
  context.restore();
}

function drawHeadlightBeams(width, length) {
  const intensity = clamp(Math.abs(game.car.speed) / DRIVE.maxForwardSpeed, 0, 1);
  if (intensity < 0.08) return;
  context.save();
  context.globalCompositeOperation = "screen";
  context.globalAlpha = intensity * 0.2;
  for (const side of [-1, 1]) {
    const originX = side * width * 0.23;
    const originY = -length * 0.43;
    const endY = -length * (1.55 + intensity * 0.45);
    const beam = context.createLinearGradient(originX, originY, originX, endY);
    beam.addColorStop(0, "rgba(227, 242, 207, .62)");
    beam.addColorStop(.38, "rgba(190, 228, 213, .22)");
    beam.addColorStop(1, "rgba(135, 195, 190, 0)");
    context.fillStyle = beam;
    context.beginPath();
    context.moveTo(originX - width * .08, originY);
    context.lineTo(originX - width * (.27 + intensity * .12), endY);
    context.quadraticCurveTo(originX, endY - length * .12, originX + width * (.27 + intensity * .12), endY);
    context.lineTo(originX + width * .08, originY);
    context.closePath();
    context.fill();
  }
  context.restore();
}

function drawPlayerCar() {
  const camera = CAMERA_PRESETS[game.cameraMode];
  if (atmosphereRenderer?.carProgram && !driveView.classList.contains("shader-fallback")) {
    const width = clamp(game.width * .075, 48, 92) * camera.carScale;
    const length = width * 1.86;
    context.save();
    context.translate(game.width / 2, game.height * camera.carY);
    context.rotate(-game.car.visualSteer * .045 + game.car.driftAngle * .18);
    const contactShadow = context.createRadialGradient(4, length * .19, 2, 4, length * .19, width * .86);
    contactShadow.addColorStop(0, "rgba(18, 22, 27, .5)");
    contactShadow.addColorStop(.58, "rgba(18, 22, 27, .24)");
    contactShadow.addColorStop(1, "rgba(18, 22, 27, 0)");
    context.fillStyle = contactShadow;
    context.beginPath();
    context.ellipse(4, length * .19, width * .78, length * .58, 0, 0, Math.PI * 2);
    context.fill();
    drawHeadlightBeams(width, length);
    if (game.car.boosting) drawBoostPlume(width, length);
    context.restore();
    return;
  }

  const width = clamp(game.width * .075, 48, 92) * camera.carScale;
  const length = width * 1.86;
  const x = game.width / 2;
  const y = game.height * camera.carY + game.car.visualPitch * length * 0.15;
  context.save();
  context.translate(x, y);
  context.rotate(-game.car.visualSteer * .045 + game.car.driftAngle * .18 + game.car.visualRoll);
  const contactShadow = context.createRadialGradient(4, length * .19, 2, 4, length * .19, width * .86);
  contactShadow.addColorStop(0, "rgba(18, 22, 27, .5)");
  contactShadow.addColorStop(.58, "rgba(18, 22, 27, .24)");
  contactShadow.addColorStop(1, "rgba(18, 22, 27, 0)");
  context.fillStyle = contactShadow;
  context.beginPath();
  context.ellipse(4, length * .19, width * .78, length * .58, 0, 0, Math.PI * 2);
  context.fill();
  drawHeadlightBeams(width, length);

  if (game.car.boosting) drawBoostPlume(width, length);

  const wingGradient = context.createLinearGradient(-width * .68, 0, width * .68, length * .3);
  wingGradient.addColorStop(0, "#11171d");
  wingGradient.addColorStop(.25, "#59636a");
  wingGradient.addColorStop(.5, "#252d34");
  wingGradient.addColorStop(.76, "#59636a");
  wingGradient.addColorStop(1, "#11171d");
  context.fillStyle = wingGradient;
  context.beginPath();
  context.moveTo(-width * .37, length * .15);
  context.lineTo(-width * .68, length * .29);
  context.lineTo(-width * .55, length * .31);
  context.lineTo(-width * .62, length * .39);
  context.lineTo(-width * .4, length * .37);
  context.lineTo(-width * .32, length * .3);
  context.lineTo(width * .32, length * .3);
  context.lineTo(width * .4, length * .37);
  context.lineTo(width * .62, length * .39);
  context.lineTo(width * .55, length * .31);
  context.lineTo(width * .68, length * .29);
  context.lineTo(width * .37, length * .15);
  context.closePath();
  context.fill();
  context.strokeStyle = "rgba(209, 218, 222, .5)";
  context.lineWidth = Math.max(1, width * .018);
  context.stroke();

  const tireGradient = context.createLinearGradient(-width * .58, 0, width * .58, 0);
  tireGradient.addColorStop(0, "#111719");
  tireGradient.addColorStop(.24, "#343a3b");
  tireGradient.addColorStop(.5, "#171b1d");
  tireGradient.addColorStop(.76, "#343a3b");
  tireGradient.addColorStop(1, "#111719");
  context.fillStyle = tireGradient;
  context.beginPath();
  context.roundRect(-width * .57, -length * .26, width * .2, length * .68, width * .07);
  context.roundRect(width * .37, -length * .26, width * .2, length * .68, width * .07);
  context.fill();

  const shell = new Path2D();
  shell.moveTo(-width * .4, -length * .45);
  shell.quadraticCurveTo(-width * .35, -length * .51, -width * .2, -length * .52);
  shell.lineTo(width * .2, -length * .52);
  shell.quadraticCurveTo(width * .35, -length * .51, width * .4, -length * .45);
  shell.lineTo(width * .48, -length * .12);
  shell.quadraticCurveTo(width * .52, length * .06, width * .47, length * .35);
  shell.quadraticCurveTo(width * .45, length * .47, width * .34, length * .49);
  shell.lineTo(-width * .34, length * .49);
  shell.quadraticCurveTo(-width * .45, length * .47, -width * .47, length * .35);
  shell.quadraticCurveTo(-width * .52, length * .06, -width * .48, -length * .12);
  shell.closePath();

  const bodyGradient = context.createLinearGradient(-width * .48, -length * .35, width * .48, length * .38);
  bodyGradient.addColorStop(0, "#4b555e");
  bodyGradient.addColorStop(.18, "#929ba0");
  bodyGradient.addColorStop(.31, "#303840");
  bodyGradient.addColorStop(.52, "#11171d");
  bodyGradient.addColorStop(.72, "#46515a");
  bodyGradient.addColorStop(.88, "#252d34");
  bodyGradient.addColorStop(1, "#0e1318");
  context.fillStyle = bodyGradient;
  context.fill(shell);
  context.strokeStyle = "rgba(195, 205, 211, .78)";
  context.lineWidth = Math.max(1, width * .025);
  context.stroke(shell);

  context.fillStyle = "#252e34";
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(side * width * .4, -length * .2);
    context.lineTo(side * width * .57, -length * .17);
    context.lineTo(side * width * .55, -length * .08);
    context.lineTo(side * width * .42, -length * .1);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(193, 205, 207, .62)";
    context.lineWidth = Math.max(1, width * .013);
    context.stroke();
  }

  const glassGradient = context.createLinearGradient(0, -length * .39, 0, length * .04);
  glassGradient.addColorStop(0, "#080f15");
  glassGradient.addColorStop(.48, "#1c2b35");
  glassGradient.addColorStop(1, "#647681");
  context.beginPath();
  context.moveTo(-width * .31, -length * .35);
  context.quadraticCurveTo(0, -length * .41, width * .31, -length * .35);
  context.lineTo(width * .26, -length * .08);
  context.quadraticCurveTo(0, -length * .015, -width * .26, -length * .08);
  context.closePath();
  context.fillStyle = glassGradient;
  context.fill();
  context.strokeStyle = "rgba(210, 228, 230, .7)";
  context.lineWidth = Math.max(1, width * .018);
  context.stroke();

  context.save();
  context.beginPath();
  context.moveTo(-width * .28, -length * .34);
  context.quadraticCurveTo(0, -length * .4, width * .28, -length * .34);
  context.lineTo(width * .24, -length * .1);
  context.quadraticCurveTo(0, -length * .04, -width * .24, -length * .1);
  context.closePath();
  context.clip();
  const glassReflection = context.createLinearGradient(-width * .28, -length * .33, width * .24, -length * .1);
  glassReflection.addColorStop(0, "rgba(236, 245, 240, .45)");
  glassReflection.addColorStop(.28, "rgba(236, 245, 240, .08)");
  glassReflection.addColorStop(.6, "rgba(236, 245, 240, .26)");
  glassReflection.addColorStop(1, "rgba(236, 245, 240, .02)");
  context.fillStyle = glassReflection;
  context.fillRect(-width * .4, -length * .44, width * .8, length * .48);
  context.restore();

  context.save();
  context.beginPath();
  context.moveTo(-width * .29, length * .035);
  context.quadraticCurveTo(0, length * .09, width * .29, length * .035);
  context.lineTo(width * .22, length * .34);
  context.quadraticCurveTo(0, length * .39, -width * .22, length * .34);
  context.closePath();
  context.clip();
  context.strokeStyle = "rgba(232, 188, 120, .82)";
  context.lineWidth = Math.max(1.2, width * .035);
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(side * width * .09, length * .04);
    context.lineTo(side * width * .13, length * .36);
    context.stroke();
  }
  context.restore();

  context.strokeStyle = "rgba(30, 48, 57, .68)";
  context.lineWidth = Math.max(1, width * .02);
  context.beginPath();
  context.moveTo(-width * .32, -length * .05);
  context.quadraticCurveTo(0, length * .015, width * .32, -length * .05);
  context.stroke();

  const trunkGradient = context.createLinearGradient(0, 0, 0, length * .3);
  trunkGradient.addColorStop(0, "#58636b");
  trunkGradient.addColorStop(.48, "#303941");
  trunkGradient.addColorStop(1, "#11171d");
  context.fillStyle = trunkGradient;
  context.beginPath();
  context.moveTo(-width * .39, length * .02);
  context.quadraticCurveTo(0, length * .08, width * .39, length * .02);
  context.lineTo(width * .42, length * .27);
  context.quadraticCurveTo(0, length * .34, -width * .42, length * .27);
  context.closePath();
  context.fill();

  context.strokeStyle = "rgba(201, 210, 213, .48)";
  context.lineWidth = Math.max(1, width * .018);
  context.beginPath();
  context.moveTo(-width * .37, length * .08);
  context.quadraticCurveTo(0, length * .13, width * .37, length * .08);
  context.moveTo(-width * .4, length * .27);
  context.quadraticCurveTo(0, length * .32, width * .4, length * .27);
  context.stroke();

  const bumperGradient = context.createLinearGradient(0, length * .34, 0, length * .49);
  bumperGradient.addColorStop(0, "#414b53");
  bumperGradient.addColorStop(.42, "#171e24");
  bumperGradient.addColorStop(.55, "#7b8589");
  bumperGradient.addColorStop(1, "#293239");
  context.fillStyle = bumperGradient;
  context.beginPath();
  context.moveTo(-width * .42, length * .35);
  context.quadraticCurveTo(0, length * .4, width * .42, length * .35);
  context.lineTo(width * .4, length * .46);
  context.quadraticCurveTo(0, length * .51, -width * .4, length * .46);
  context.closePath();
  context.fill();

  const lampGlow = game.car.braking ? "#ff4d43" : "#982f35";
  const lampGradient = context.createLinearGradient(0, length * .2, 0, length * .32);
  lampGradient.addColorStop(0, "#ffb2a1");
  lampGradient.addColorStop(.24, lampGlow);
  lampGradient.addColorStop(1, "#842e31");
  context.fillStyle = lampGradient;
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(side * width * .41, length * .19);
    context.lineTo(side * width * .18, length * .21);
    context.lineTo(side * width * .17, length * .3);
    context.lineTo(side * width * .4, length * .32);
    context.closePath();
    context.fill();
    context.fillStyle = "rgba(255, 196, 146, .9)";
    context.fillRect(side < 0 ? -width * .37 : width * .3, length * .235, width * .07, length * .025);
    context.fillStyle = lampGradient;
  }

  context.fillStyle = "#aeb6b7";
  context.beginPath();
  context.roundRect(-width * .15, length * .34, width * .3, length * .105, width * .018);
  context.fill();
  context.strokeStyle = "rgba(42, 54, 60, .75)";
  context.lineWidth = 0.8;
  context.stroke();
  context.fillStyle = "#222b31";
  context.fillRect(-width * .11, length * .36, width * .22, length * .065);
  context.fillStyle = "#d5c7aa";
  context.font = `700 ${clamp(width * .075, 3.5, 5.2)}px 'DM Mono', monospace`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("AH 26", 0, length * .393);

  context.fillStyle = "#20272a";
  context.beginPath();
  context.roundRect(-width * .13, length * .455, width * .09, length * .025, 2);
  context.roundRect(width * .04, length * .455, width * .09, length * .025, 2);
  context.fill();
  context.fillStyle = "#8b969a";
  for (const side of [-1, 1]) {
    context.beginPath();
    context.ellipse(side * width * .23, length * .465, width * .075, length * .027, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = game.car.boosting ? "#f8c56d" : "#59646b";
    context.beginPath();
    context.ellipse(side * width * .23, length * .465, width * .045, length * .016, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#8b969a";
  }

  game.earnedStickers.forEach((id, index) => {
    const sticker = STICKERS.find((item) => item.id === id);
    if (!sticker) return;
    const column = index % 3;
    const row = Math.floor(index / 3);
    const stickerWidth = width * .13;
    const stickerHeight = length * .05;
    const stickerX = (column - 1) * width * .15;
    const stickerY = length * (.1 + row * .055);
    context.fillStyle = "rgba(239, 240, 226, .9)";
    context.beginPath();
    context.roundRect(stickerX - stickerWidth / 2, stickerY, stickerWidth, stickerHeight, 2);
    context.fill();
    context.fillStyle = sticker.color;
    context.fillRect(stickerX - stickerWidth / 2, stickerY, stickerWidth, stickerHeight);
    context.strokeStyle = "rgba(28, 39, 45, .8)";
    context.lineWidth = 0.7;
    context.strokeRect(stickerX - stickerWidth / 2, stickerY, stickerWidth, stickerHeight);
    if (sticker.trophy) {
      drawWorldCupTrophy(stickerX, stickerY + stickerHeight * .42, stickerHeight / 34);
    } else {
      context.fillStyle = "#24343b";
      context.font = `700 ${clamp(stickerHeight * .82, 3, 4.5)}px 'DM Mono', monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(sticker.mark, stickerX, stickerY + stickerHeight * .52, stickerWidth);
    }
  });
  context.restore();
}

function render(interpolation = 1) {
  if (!context || !game.width || !game.height) return;
  if (city) {
    try {
      city.render(game, getNextCheckpoint());
      return;
    } catch (error) {
      useFallback(error);
      return;
    }
  }
  if (!fallback || !game.driving) return;
  prepareProjection(interpolation);
  context.setTransform(game.pixelRatio, 0, 0, game.pixelRatio, 0, 0);
  context.clearRect(0, 0, game.width, game.height);
  drawWorld();
}

function drawFrameRecovery() {
  context.setTransform(game.pixelRatio, 0, 0, game.pixelRatio, 0, 0);
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
  context.fillStyle = "#1c252b";
  context.fillRect(0, 0, game.width, game.height);
  context.fillStyle = "#343e43";
  context.fillRect(0, game.height * .6, game.width, game.height * .4);
  context.fillStyle = "#e7bb78";
  context.font = "600 11px 'DM Mono', monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("SCENE RECOVERING · PRESS R TO RESET", game.width / 2, game.height * .2);
  context.save();
  context.translate(game.width / 2, game.height * .82);
  context.fillStyle = "#11171d";
  context.beginPath();
  context.moveTo(-24, -25);
  context.lineTo(24, -25);
  context.lineTo(30, 20);
  context.lineTo(22, 38);
  context.lineTo(-22, 38);
  context.lineTo(-30, 20);
  context.closePath();
  context.fill();
  context.fillStyle = "#7b8990";
  context.beginPath();
  context.moveTo(-16, -18);
  context.lineTo(16, -18);
  context.lineTo(12, 4);
  context.lineTo(-12, 4);
  context.closePath();
  context.fill();
  context.fillStyle = "#ef5b4e";
  context.fillRect(-22, 20, 12, 6);
  context.fillRect(10, 20, 12, 6);
  context.restore();
}

function reportFrameError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (game.frameError === message) return;
  game.frameError = message;
  console.error("Portfolio Drive frame failed; showing recovery scene.", error);
  canvas.width = Math.round(game.width * game.pixelRatio);
  canvas.height = Math.round(game.height * game.pixelRatio);
  context.setTransform(game.pixelRatio, 0, 0, game.pixelRatio, 0, 0);
  document.querySelector("#drivingStatus").textContent = "SCENE RECOVERING · PRESS R TO RESET";
  announce("The driving scene encountered a rendering error. Press R to reset the car.");
}

function updateMiniMap() {
  const car = document.querySelector("#miniMapCar");
  if (!car) return;
  document.querySelectorAll(".mini-stop").forEach((stop, index) => {
    stop.classList.toggle("is-next", game.routeMode === "highlights" && index === game.highlightIndex);
    stop.classList.toggle("is-visited", index < game.highlightIndex);
  });
  positionOnMap(game.car);
}

function updateEngineAudio() {
  if (!engineAudio.enabled || !engineAudio.context || !engineAudio.oscillator || !engineAudio.gain) return;
  const speedRatio = clamp(Math.abs(game.car.speed) / DRIVE.maxForwardSpeed, 0, 1);
  const now = engineAudio.context.currentTime;
  engineAudio.oscillator.frequency.setTargetAtTime(42 + speedRatio * 82, now, 0.08);
  engineAudio.gain.gain.setTargetAtTime(speedRatio ? 0.012 + speedRatio * 0.035 : 0.0001, now, 0.1);
}

async function toggleEngineAudio() {
  const button = document.querySelector("#engineAudioToggle");
  if (engineAudio.enabled) {
    try {
      engineAudio.oscillator.stop();
      await engineAudio.context.close();
      engineAudio.context = null;
      engineAudio.oscillator = null;
      engineAudio.gain = null;
      engineAudio.enabled = false;
      button.setAttribute("aria-pressed", "false");
      button.querySelector("span:last-child").textContent = "AUDIO OFF";
      button.title = "Enable optional engine audio";
      announce("Engine audio disabled");
    } catch (error) {
      console.error("Portfolio Drive could not disable engine audio.", error);
      announce("Engine audio could not be disabled. Reload the page to stop it.");
    }
    return;
  }
  const AudioContextClass = window.AudioContext;
  if (!AudioContextClass) {
    announce("Engine audio is unavailable in this browser.");
    return;
  }
  let audioContext;
  try {
    audioContext = new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = 42;
    gain.gain.value = 0.0001;
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    await audioContext.resume();
    engineAudio.context = audioContext;
    engineAudio.oscillator = oscillator;
    engineAudio.gain = gain;
    engineAudio.enabled = true;
    button.setAttribute("aria-pressed", "true");
    button.querySelector("span:last-child").textContent = "AUDIO ON";
    button.title = "Disable optional engine audio";
    updateEngineAudio();
    announce("Engine audio enabled");
  } catch (error) {
    if (audioContext && audioContext.state !== "closed") await audioContext.close();
    console.error("Portfolio Drive could not start engine audio.", error);
    announce("Engine audio could not start. Check browser audio permissions and try again.");
  }
}

function frame(timestamp) {
  if (!game.running) return;
  try {
    if (document.hidden) {
      game.lastFrame = 0;
      clearInput();
      return;
    }
    if (!game.lastFrame) game.lastFrame = timestamp;
    const frameDuration = timestamp - game.lastFrame;
    const elapsed = Math.min(frameDuration / 1000, 0.1);
    game.lastFrame = timestamp;
    if (!reducedMotion.matches) game.visualTime += elapsed;
    if (frameDuration > 0 && game.driving && !driveView.hidden && !game.dialogOpen) {
      game.averageFrameTime = lerp(game.averageFrameTime, frameDuration, 0.06);
      if (timestamp - game.lastQualityCheck >= 2500) {
        game.lastQualityCheck = timestamp;
        const nextQualityScale = game.averageFrameTime > 22
          ? Math.max(0.7, game.qualityScale * 0.88)
          : game.averageFrameTime < 16.5
            ? Math.min(1, game.qualityScale + 0.04)
            : game.qualityScale;
        if (nextQualityScale !== game.qualityScale) {
          game.qualityScale = nextQualityScale;
          resizeCanvas();
        }
      }
    }
    if (game.garage) {
      const stage=game.garage;
      stage.elapsed += Math.min(.5,frameDuration/1000);
      const t=stage.elapsed;
      document.querySelector("#garagePhase").textContent = stage.kind==="showcase" ? "GRID · F1 Neuro Racing" : t<5.55 ? "Fitting the booster" : "Boost unlocked";
      document.querySelector("#garageProgress").style.transform = `scaleX(${Math.min(1,(t-stage.start)/(stage.end-stage.start))})`;
      render();
      if (t>=stage.end || !city || reducedMotion.matches) finishGarage();
      return;
    }
    if (game.driving && !game.dialogOpen && portfolioView.hidden) {
      game.accumulator += elapsed;
      game.renderElapsed += elapsed * 1000;
      while (game.accumulator >= DRIVE.fixedStep) {
        game.previousCamera.x = game.camera.x;
        game.previousCamera.y = game.camera.y;
        game.previousCamera.heading = game.camera.heading;
        updateCar(DRIVE.fixedStep);
        game.accumulator -= DRIVE.fixedStep;
        if(game.garage || game.dialogOpen) {game.accumulator=0;break;}
      }
    }
    if (game.driving && !driveView.hidden) {
      if (!game.lastHudUpdate || timestamp - game.lastHudUpdate >= 100) {
        game.lastHudUpdate = timestamp;
        document.querySelector("#speedValue").textContent = String(Math.round(Math.abs(game.car.speed) * .36)).padStart(3, "0");
        const boostPercent = Math.round(game.boostCharge);
        document.querySelector("#boostValue").textContent = game.boostUnlocked ? `${boostPercent}%` : "LOCKED";
        document.querySelector("#boostFill").style.width = `${boostPercent}%`;
        document.querySelector("#boostFill").classList.toggle("is-depleted", boostPercent === 0);
        updateEngineAudio();
        updateMiniMap();
        let nearestDistrict = null;
        let nearestRange = Infinity;
        for (const district of districts) {
          const range = distance(game.car, district);
          if (range < nearestRange) {
            nearestDistrict = district;
            nearestRange = range;
          }
        }
        game.district = nearestRange < DRIVE.interactionExitRadius * 1.7 ? nearestDistrict : null;
        const nearestRoad = ROAD_SEGMENTS.reduce((best, road) =>
          distanceToSegment(game.car.x, game.car.y, road) < distanceToSegment(game.car.x, game.car.y, best) ? road : best);
        document.querySelector("#currentDistrict").textContent = distance(game.car,start)<155 ? "WELCOME PLAZA" : game.district?.shortTitle.toUpperCase() ?? nearestRoad.name;
        if (!game.frameError) {
          document.querySelector("#drivingStatus").textContent = game.district ? `EXPLORING ${game.district.shortTitle.toUpperCase()}` : "CRUISING PORTFOLIO DRIVE";
        }
        updateCheckpointNavigation();
      }
    }
    if (!driveView.hidden && game.driving && !game.dialogOpen) {
      const renderInterval = 1000 / 60;
      if (game.renderElapsed >= renderInterval) {
        game.renderElapsed %= renderInterval;
        game.lastWorldRender = timestamp;
        render(game.accumulator / DRIVE.fixedStep);
      }
    }
    if (fallback && game.driving && !driveView.hidden) drawAtmosphere(timestamp);
  } catch (error) {
    reportFrameError(error);
    drawFrameRecovery();
  } finally {
    requestAnimationFrame(frame);
  }
}

function startLoop() {
  if (game.running) return;
  game.running = true;
  requestAnimationFrame(frame);
}

function setDriving(active, routeMode = game.routeMode) {
  if (active && routeMode === "highlights" && game.highlightIndex >= HIGHLIGHT_ORDER.length) {
    game.highlightIndex = 0;
  }
  game.driving = active;
  driveView.classList.remove("parked");
  game.routeMode = routeMode;
  document.body.classList.toggle("drive-mode", active);
  driveView.classList.toggle("is-driving", active);
  mapLegend.hidden = true;
  if (!active) {
    if (engineAudio.enabled) engineAudio.gain.gain.setTargetAtTime(0, engineAudio.context.currentTime, .05);
    game.hudVisible = true;
    driveView.classList.remove("hud-hidden");
    document.querySelector("#sceneHudToggle").setAttribute("aria-pressed", "true");
    document.querySelector("#sceneHudToggle span:last-child").textContent = "HIDE UI";
    document.querySelector("#sceneHudToggle").title = "Hide interface";
  }
  document.querySelector("#sceneMapToggle").setAttribute("aria-expanded", String(!mapLegend.hidden));
  welcomeCard.hidden = active;
  driveHud.hidden = !active;
  driveHelp.hidden = !active;
  updateTouchControls();
  updateStickerShelf();
  updateCheckpointNavigation();
  updateMiniMap();
  if (active) {
    window.scrollTo({ top: 0, behavior: "auto" });
    game.lastFrame = 0;
    game.accumulator = 0;
    game.renderElapsed = 0;
    driveView.focus({ preventScroll: true });
    announce(isMobile.matches
      ? "Driving started. Use the on-screen controls. Visit GRID to unlock boost. Hold drift and steer."
      : "Driving started. Use WASD to drive, Space plus steering to drift. Visit GRID to unlock boost.");
  }
}

function updateTouchControls() {
  const controls = document.querySelector("#touchControls");
  controls.hidden = !isMobile.matches || !game.driving;

}

function setCameraMode(mode) {
  if (!(mode in CAMERA_PRESETS)) return;
  game.cameraMode = mode;
  driveView.dataset.camera = mode;
  document.querySelectorAll(".camera-control button[data-camera]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.camera === mode));
  });
  if (!driveView.hidden && portfolioView.hidden) render();
  if (game.driving) announce(`${CAMERA_PRESETS[mode].label.toLowerCase()} camera selected`);
}

function handleKeyDown(event) {
  const key = event.key.toLowerCase();
  const drivingKeys = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift", " "];
  const gameSurfaceFocused = driveView.contains(event.target)
    && !isEditableTarget(event.target)
    && !(event.target instanceof Element && event.target.closest("button, a, [role='button']"));
  if (key === "escape" && game.dialogOpen && !event.repeat) {
    event.preventDefault();
    closeDialog();
    return;
  }
  if (key === "escape" && !mapLegend.hidden && !game.dialogOpen) {
    document.querySelector("#sceneMapToggle").click();
    driveView.focus({preventScroll:true});
    return;
  }
  if (game.garage) {
    if (key === "escape") finishGarage();
    return;
  }
  if (!game.driving || game.dialogOpen || !portfolioView.hidden || !gameSurfaceFocused) return;
  if (drivingKeys.includes(key)) {
    event.preventDefault();
    game.keys.add(key);
    return;
  }
  if (event.repeat) return;
  if ((key === "e" || key === "enter") && game.activePrompt) {
    event.preventDefault();
    openActivePrompt();
  } else if (key === "r") {
    event.preventDefault();
    resetCar();
  } else if (key === "v") {
    event.preventDefault();
    const modes = Object.keys(CAMERA_PRESETS);
    setCameraMode(modes[(modes.indexOf(game.cameraMode) + 1) % modes.length]);
  }
}

function handleKeyUp(event) {
  game.keys.delete(event.key.toLowerCase());
}

function configureTouchControls() {
  const controls = document.querySelector("#touchControls");
  updateTouchControls();
  controls.querySelectorAll("[data-control]").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      if (!game.driving || game.dialogOpen || game.garage) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      game.pointers.set(event.pointerId, button.dataset.control);
    });
    const release = (event) => game.pointers.delete(event.pointerId);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });
  isMobile.addEventListener("change", () => {
    updateTouchControls();
    resizeCanvas();
    mapLegend.hidden = true;
    mapLegend.classList.remove("is-open");
    document.querySelector("#sceneMapToggle").setAttribute("aria-expanded", String(!mapLegend.hidden));
  });
}

function goToPortfolioSection(sectionId) {
  const valid = document.getElementById(sectionId);
  if (!valid || valid === driveView) return;
  if (game.dialogOpen) closeDialog({ fromHistory: true });
  showPortfolio(sectionId);
  history.pushState({ portfolioDrive: true }, "", `#${sectionId}`);
  const heading = valid.querySelector("h1, h2");
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  announce(`${valid.querySelector("h1, h2")?.textContent ?? sectionId} section`);
}

function handleRoute() {
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash || hash === "home") {
    showDrive(hash === "home" && game.driving === false);
    return;
  }
  if (hash === "portfolio") {
    showPortfolio(false);
    return;
  }
  if (hash.startsWith("project/")) {
    const projectId = hash.slice("project/".length);
    showPortfolio(false);
    openProject(projectId, hash);
    return;
  }
  if (hash.startsWith("experience/")) {
    const experienceId = hash.slice("experience/".length);
    showPortfolio(false);
    openExperienceItem(experienceId, hash);
    return;
  }
  if (["experience", "education", "projects", "skills", "contact"].includes(hash)) {
    showPortfolio(false);
    document.getElementById(hash)?.scrollIntoView({ behavior: "auto", block: "start" });
    return;
  }
  if (["about", "help"].includes(hash)) {
    showDrive(false);
    openSection(hash, null);
    return;
  }
  showDrive(false);
  openDialog("about", "Page not found", (container) => {
    appendHeading(container, "PORTFOLIO DRIVE", "That destination is not on the map.", "Choose a section from the navigation to continue.");
  }, null);
}

function parkAt(stop) {
  resetCar();
  game.car.x = game.camera.x = game.previousCamera.x = stop.id === "grid-f1-racing" ? pit.apron : stop.x;
  game.car.y = game.camera.y = game.previousCamera.y = stop.y;
  game.car.heading = game.camera.heading = game.previousCamera.heading = stop.heading;
  updateInteraction();
  updateCheckpointNavigation();
  updateMiniMap();
  driveView.focus({preventScroll:true});
  render();
}

function updateBoost() {
  const enabled=game.boostUnlocked;
  const button=document.querySelector('[data-control="boost"]');
  button.disabled=!enabled;
  button.title=enabled?"Hold for boost":"Visit the GRID garage to unlock boost";
  button.setAttribute("aria-label",button.title);
  document.querySelector("#boostValue").textContent=enabled?"100%":"LOCKED";
  document.querySelector("#boostFill").style.width=enabled?"100%":"0%";
  document.querySelector("#boostHint").textContent=enabled?"SHIFT · boost":"GRID · unlock boost";
}

function startPitScene(kind) {
  clearInput();
  game.car.speed=0;
  const showcase=kind==="showcase";
  const start=showcase?1.55:3.65;
  game.garage={kind,start,elapsed:start,end:showcase?3.65:6.8};
  document.querySelector("#garagePhase").textContent=showcase?"GRID · F1 Neuro Racing":"Fitting the booster";
  document.querySelector("#garageProgress").style.transform="scaleX(0)";
  document.querySelector("#garageStage").hidden=false;
  driveView.classList.add("in-garage");
  document.querySelector(".topbar").inert=true;
  const skip=document.querySelector("#skipGarage");
  skip.textContent=showcase?"View project →":"Skip installation →";
  skip.focus();
  if (!city || reducedMotion.matches) finishGarage();
}

function finishGarage() {
  if (!game.garage) return;
  const {kind}=game.garage;
  game.garage=null;
  document.querySelector("#garageStage").hidden=true;
  document.querySelector(".topbar").inert=false;
  driveView.classList.remove("in-garage");
  driveView.focus({preventScroll:true});
  if(kind==="showcase"){
    game.pitVisit=true;
    awardSticker("grid-f1-racing");
    openProject("grid-f1-racing");
    const leave=element("button","pit-leave","Fit booster & return to drive →");
    leave.addEventListener("click",()=>closeDialog());
    dialogContent.querySelector(".stop-hero").append(leave);
    return;
  }
  game.boostUnlocked=true;
  game.boostCharge=100;
  updateBoost();
  updateCheckpointNavigation();
  render();
  const notice=document.querySelector("#boostNotice");
  notice.textContent=isMobile.matches?"Boost unlocked · Hold B to boost":"Boost unlocked · Hold Shift to boost";
  notice.hidden=false;
  window.setTimeout(()=>{notice.hidden=true;},4500);
  announce(notice.textContent);
}

function installEvents() {
  document.querySelector("#skipGarage").addEventListener("click",finishGarage);
  const strip = document.querySelector(".launch-strip");
  FEATURED_PROJECTS.forEach((id, index) => {
    const button = element("button", "");
    button.type = "button";
    button.append(element("span", "", `0${index + 1}`), index ? projects.find(p => p.id === id).title : "GRID F1");
    button.addEventListener("click", () => openProject(id));
    strip.append(button);
  });
  document.querySelector("#carSpot").addEventListener("click", () => openProject("grid-f1-racing"));
  document.querySelector(".wordmark").addEventListener("click", event => {
    event.preventDefault();
    showDrive(true);
    history.pushState({ portfolioDrive: true }, "", "#home");
  });
  driveView.addEventListener("pointerdown", event => {
    if (game.driving && !event.target.closest("button,a")) driveView.focus({ preventScroll: true });
  });
  driveView.querySelector(".scene-toolbar").addEventListener("click", event => {
    if (event.detail && game.driving) driveView.focus({ preventScroll: true });
  });
  document.querySelectorAll(".camera-control button[data-camera]").forEach((button) => {
    button.addEventListener("click", () => setCameraMode(button.dataset.camera));
  });
  document.querySelectorAll(".atmosphere-control button[data-atmosphere]").forEach((button) => {
    button.addEventListener("click", () => {
      game.atmosphere = button.dataset.atmosphere;
      driveView.dataset.atmosphere = game.atmosphere;
      document.querySelectorAll(".atmosphere-control button[data-atmosphere]").forEach((preset) => {
        preset.setAttribute("aria-pressed", String(preset === button));
      });
      announce(`${button.getAttribute("aria-label")} atmosphere selected`);
    });
  });
  document.querySelector("#sceneHudToggle").addEventListener("click", (event) => {
    game.hudVisible = !game.hudVisible;
    driveView.classList.toggle("hud-hidden", !game.hudVisible);
    const button = event.currentTarget;
    button.setAttribute("aria-pressed", String(game.hudVisible));
    button.querySelector("span:last-child").textContent = game.hudVisible ? "HIDE UI" : "SHOW UI";
    button.title = game.hudVisible ? "Hide interface" : "Show interface";
    announce(game.hudVisible ? "Interface shown" : "Interface hidden");
  });
  document.querySelector("#sceneMapToggle").addEventListener("click", (event) => {
    mapLegend.hidden = !mapLegend.hidden;
    mapLegend.classList.toggle("is-open", !mapLegend.hidden);
    if (!mapLegend.hidden) mapLegend.scrollTop = 0;
    event.currentTarget.setAttribute("aria-expanded", String(!mapLegend.hidden));
    announce(mapLegend.hidden ? "Destinations hidden" : "Destinations shown");
  });
  document.querySelector("#engineAudioToggle").addEventListener("click", toggleEngineAudio);
  document.querySelector("#quickJump").addEventListener("click", () => {
    if (game.routeMode==="route") {
      game.destination=null;
      setDriving(true,"free");
      return;
    }
    const exhibit = getNextCheckpoint();
    if (!exhibit?.contentId) return;
    if (game.activePrompt?.id === exhibit.id) return openActivePrompt();
    parkAt(exhibit);
  });
  document.querySelector("#tourNext").addEventListener("click", () => closeDialog());
  document.querySelector("#startHighlights").addEventListener("click", () => {
    game.highlightIndex = 0;
    setDriving(true, "highlights");
    resetCar();
  });
  document.querySelector("#freeDrive").addEventListener("click", () => {
    setDriving(true, "free");
    resetCar();
  });
  document.querySelector("#welcomePortfolio").addEventListener("click", () => {
    goToPortfolioSection("projects");
  });
  document.querySelector("#portfolioToggle").addEventListener("click", () => {
    if (portfolioView.hidden) {
      showPortfolio(false);
      history.pushState({ portfolioDrive: true }, "", "#portfolio");
    } else {
      showDrive(false);
      history.pushState({ portfolioDrive: true }, "", "#home");
    }
  });
  document.querySelector("#backToMap").addEventListener("click", () => {
    showDrive(false);
    history.pushState({ portfolioDrive: true }, "", "#home");
  });
  document.querySelector("#resetCar").addEventListener("click", resetCar);
  document.querySelector("#promptOpen").addEventListener("click", openActivePrompt);
  document.querySelector("#helpButton").addEventListener("click", () => openSection("help", null));
  document.querySelector("#dialogClose").addEventListener("click", () => closeDialog());
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDialog();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog();
  });
  document.querySelectorAll("[data-open-section]").forEach((button) => {
    button.addEventListener("click", () => openSection(button.dataset.openSection));
  });
  document.querySelector(".skip-link").addEventListener("click", (event) => {
    event.preventDefault();
    goToPortfolioSection("about");
  });
  document.querySelectorAll('.primary-nav a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const section = link.getAttribute("href").slice(1);
      if (section === "home") {
        event.preventDefault();
        showDrive(true);
        history.pushState({ portfolioDrive: true }, "", "#home");
      } else {
        event.preventDefault();
        goToPortfolioSection(section);
      }
    });
  });
  document.querySelectorAll('.social-links [data-open-section]').forEach((button) => {
    button.addEventListener("click", () => openSection(button.dataset.openSection));
  });
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInput();
      game.lastFrame = 0;
    }
  });
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("popstate", () => {
    skipHashChange = true;
    window.setTimeout(() => { skipHashChange = false; }, 0);
    const origin = game.dialogOpen
      ? closeDialog({ fromHistory: true, restoreOrigin: true })
      : null;
    handleRoute();
    if (origin) restoreDialogOrigin(origin);
  });
  window.addEventListener("hashchange", () => {
    if (skipHashChange) {
      skipHashChange = false;
      return;
    }
    handleRoute();
  });
}

function initializeScrollAnimations() {
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;
  const sections = document.querySelectorAll(".portfolio-section, .contact-section");
  const observer = new IntersectionObserver((entries, activeObserver) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      activeObserver.unobserve(entry.target);
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
  sections.forEach((section) => {
    section.classList.add("motion-ready");
    observer.observe(section);
  });
}

function initialize() {
  const storedCheckpoints = safeStorage.get(CHECKPOINT_STORAGE_KEY);
  if (storedCheckpoints) {
    storedCheckpoints.split(",")
      .filter((id) => CHECKPOINT_ORDER.includes(id))
      .forEach((id) => game.completedCheckpoints.add(id));
  }
  const storedStickers = safeStorage.get(STICKER_STORAGE_KEY);
  if (storedStickers) {
    const validStickerIds = new Set(STICKERS.map((sticker) => sticker.id));
    storedStickers.split(",")
      .filter((id) => validStickerIds.has(id))
      .forEach((id) => game.earnedStickers.add(id));
  }
  if (game.completedCheckpoints.has("experience")) game.earnedStickers.add("togetherwork");
  ["education", "projects", "skills", "contact"].forEach((id) => {
    if (game.completedCheckpoints.has(id)) game.earnedStickers.add(id);
  });
  if (game.earnedStickers.size) safeStorage.set(STICKER_STORAGE_KEY, [...game.earnedStickers].join(","));
  getNextCheckpoint();
  setupAtlas(SCENE_HIGHLIGHTS, FREE_STOPS, (stop,route) => {
    mapLegend.classList.remove("is-open");
    game.destination=route?stop:null;
    clearInput();
    setDriving(true, route?"route":"free");
    if(!route) parkAt(stop);
    else {
      game.car.speed=0;
      updateInteraction();
      updateCheckpointNavigation();
      announce("Route to "+stop.title+" started");
    }
  });
  updateBoost();
  hydratePortfolioCopy();
  configureTouchControls();
  installEvents();
  initializeScrollAnimations();
  updateStickerShelf();
  if (!context) {
    document.querySelector("#startHighlights").disabled = true;
    document.querySelector("#freeDrive").disabled = true;
    document.querySelector("#startHighlights").textContent = "Canvas unavailable";
    document.querySelector("#drivingStatus").textContent = "CANVAS UNAVAILABLE · BROWSE THE PORTFOLIO";
  }
  resizeCanvas();
  startLoop();
  if (window.location.hash) handleRoute();
  if (!reducedMotion.matches) animate(".welcome-card > *", { y: [14, 0], opacity: [0, 1] }, { delay: stagger(.055), duration: .46 });
  import("./city.js").then(({ createCity }) => {
    city = createCity(document.querySelector("#city"), {
      roads: ROAD_SEGMENTS, buildings: BUILDINGS, stadium: STADIUM, trees: SCENERY_TREES,
      lamps: SCENERY_STREETLIGHTS, fountain: FOUNTAIN, districts, exhibits: SCENE_DESTINATIONS,
      checkpoints: [...SCENE_HIGHLIGHTS.filter(p => p.type), ...SCENE_CHECKPOINTS], reducedMotion,
    });
    driveView.classList.add("has-city");
    if (!driveView.hidden) render();
  }).catch(useFallback);
}

initialize();
