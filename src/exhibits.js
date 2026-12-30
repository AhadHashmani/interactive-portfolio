const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  return node;
};
const asset = (path) => new URL(path, document.baseURI).href;
export function brand(id) {
  const img = el("img", "stop-brand");
  img.src = asset("brands/" + id + ".svg");
  img.alt = {
    togetherwork: "Togetherwork",
    ut: "The University of Texas at Austin",
    launchcode: "LaunchCode",
  }[id];
  return img;
}

const themes = {
  "grid-f1-racing": ["#ff5947", "grid"],
  "tx-flood": ["#60e4df", "water"],
  "ecoli-capstone": ["#81d38e", "sample"],
  scorecastml: ["#ff9c55", "court"],
  roboticsops: ["#be9aff", "robot"],
  fuellog: ["#83d9ff", "launchcode"],
  "shared-mistake": ["#68e5bf", "motion"],
  togetherwork: ["#85db6e", "togetherwork"],
  foodscope: ["#fdb296", "food"],
  axiom: ["#7dd9ff", "finance"],
  "maxel-lab": ["#92e8cc", "nodes"],
  fifa: ["#fac85c", "stadium"],
  education: ["#ffab61", "ut"],
  experience: ["#9fd2ff", "skyline"],
  contact: ["#73d7cf", "letter"],
  skills: ["#cca4ff", "terminal"],
  projects: ["#ffc056", "archive"],
  "football-value": ["#9be4ad", "pitch"],
};
function motif(kind) {
  const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  switch (kind) {
    case "sample":
      return (
        '<circle cx="150" cy="90" r="79"/><circle cx="150" cy="90" r="69"/>' +
        repeat(
          11,
          (i) =>
            `<rect x="${145 + 45 * Math.cos(i * 2.4)}" y="${80 + 45 * Math.sin(i * 2.4)}" width="9" height="19" rx="4.5" transform="rotate(${i * 38} 150 90)"/>`,
        )
      );
    case "skyline":
      return repeat(
        8,
        (i) => `<path d="M${25 + i * 31} 170v-${[68, 109, 87, 145, 105, 60, 115, 48][i]}h29V170"/>`,
      );
    case "letter":
      return '<path d="M44 36h207v117H44zM44 36l104 82 103-82M44 153l67-62M251 153l-67-62"/>';
    case "terminal":
      return '<rect x="27" y="19" width="235" height="148" rx="14"/><path d="M29 50h231M67 79l29 26-29 26M124 131h59"/><circle cx="49" cy="35" r="3"/><circle cx="66" cy="35" r="3"/>';
    case "archive":
      return '<path d="M61 124V22h62l22 21h98v90M40 157V47h64l22 21h98v89zM65 99h121M65 122h77"/>';
    case "water":
      return (
        repeat(8, (i) => `<path d="M-10 ${41 + i * 15}q32 -22 64 0t64 0t64 0t64 0t64 0"/>`) +
        '<path stroke-width="6" d="M202 23V145M183 32h19M190 49h12M183 66h19M190 83h12M183 100h19"/>'
      );
    case "court":
      return '<circle cx="166" cy="89" r="77"/><path d="M89 89h154M166 12v154M120 28q52 61 0 122M212 28q-52 61 0 122"/>';
    case "robot":
      return (
        '<rect x="75" y="38" width="140" height="95" rx="20"/><path d="M145 38V11M110 76v14M180 76v14M129 111h32M60 68v35M230 68v35M0 151h290"/>' +
        repeat(8, (i) => `<circle cx="${25 + i * 35}" cy="168" r="8"/>`)
      );
    case "food":
      return '<circle cx="145" cy="95" r="63"/><circle cx="145" cy="95" r="44"/><path d="M63 32v51H41V32M52 32v125M234 157V30l-13 68h13"/>';
    case "finance":
      return (
        repeat(8, (i) => `<path d="M${48 + i * 28} 167v-${34 + i * 9}" stroke-width="11"/>`) +
        '<path d="M22 116l46-40 31 12 52-56 24 18 62-33"/>'
      );
    case "motion":
      return repeat(
        24,
        (i) =>
          `<path d="M0 ${155 - i * 4}C60 ${110 + i * 5},105 ${23 - i * 4},265 ${60 + i * 4}" stroke-width="1.2"/>`,
      );
    case "stadium":
      return (
        '<ellipse cx="145" cy="66" rx="121" ry="42"/><ellipse cx="145" cy="66" rx="78" ry="19"/><path d="M24 66l14 62q108 64 214 0l14-62"/>' +
        repeat(
          12,
          (i) => `<path d="M${40 + i * 19} ${83 + 25 * Math.sin((i * Math.PI) / 11)}v43"/>`,
        )
      );
    case "nodes":
      return repeat(6, (i) =>
        repeat(
          4,
          (j) => `<path stroke-width="1.3" d="M44 ${18 + i * 29}L150 ${35 + j * 39}L248 90"/>`,
        ),
      );
    case "pitch":
      return '<rect x="22" y="18" width="245" height="146"/><circle cx="145" cy="91" r="30"/><path d="M145 18v146M22 54h43v74H22M267 54h-43v74h43"/>';
    default:
      return "";
  }
}
export function decorateStop(dialog, container, id) {
  const [color, kind] = themes[id] || ["#ff8858", "default"];
  dialog.dataset.scene = kind;
  dialog.style.setProperty("--stop", color);
  const heading = container.querySelector("h2");
  if (!heading || kind === "default") return;
  const hero = el("div", "stop-hero");
  const kicker = container.querySelector(".eyebrow");
  container.prepend(hero);
  if (kicker) hero.append(kicker);
  hero.append(heading);
  if (["ut", "launchcode", "togetherwork"].includes(kind)) hero.append(brand(kind));
  else if (kind !== "grid") {
    const art = el("div", "stop-illustration");
    art.setAttribute("aria-hidden", "true");
    art.innerHTML = `<svg viewBox="0 0 290 180" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round">${motif(kind)}</svg>`;
    hero.append(art);
  }
}

export function gridMedia(container, reduced) {
  const frame = el("section", "grid-screen");
  frame.setAttribute("aria-label", "GRID gameplay and screenshots");
  const video = el("video", "grid-movie");
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.controls = true;
  video.preload = reduced ? "none" : "metadata";
  video.poster = asset("grid/GRID-Video-Cover.jpg");
  video.src = asset("grid/GRID-Silent-Demo.mp4");
  video.setAttribute(
    "aria-label",
    "Silent demo of GRID circuit design, training, qualification and racing",
  );
  const still = el("img", "grid-still");
  still.hidden = true;
  const tabs = el("div", "grid-chapters");
  const sources = [
    "",
    "01-Track-Editor",
    "02-Learning-Lab",
    "03-Training-Report",
    "04-Champion-Race",
  ];
  const names = ["Demo", "Build", "Learn", "Qualify", "Race"];
  const descriptions = [
    "",
    "Circuit editor showing the Suzuka track and adjustable control points.",
    "Learning Lab showing wall sensors, hidden activations and driving commands.",
    "Training report showing the best clean lap falling from 24.16 to 21.83 seconds over 112 trials.",
    "Champion race with side-by-side telemetry and sector times.",
  ];
  const select = (i) => {
    [...tabs.children].forEach((button, j) => button.setAttribute("aria-pressed", String(i === j)));
    video.hidden = !!i;
    still.hidden = !i;
    if (i) {
      video.pause();
      still.src = asset("grid/" + sources[i] + ".png");
      still.alt = descriptions[i];
    } else if (!reduced) video.play().catch(() => {});
  };
  names.forEach((name, i) => {
    const button = el("button", "", name);
    button.type = "button";
    button.addEventListener("click", () => select(i));
    tabs.append(button);
  });
  frame.append(tabs, video, still);
  container.append(frame);
  select(0);
}

// Archived monitor output, 2026-11-21. See the pinned README in docs/research.md.
// Site, configured stage (ft), fraction (%), model label, score, discharge z, synthetic.
const gauges = [
  ["Colorado River · Austin", 28, 57, "High", "0.611", "+4.7", false],
  ["Shoal Creek · Steck Ave", 8.5, 66, "Elevated", "0.587", "+1.2", true],
  ["Wilbarger Creek", 10, 60, "Elevated", "0.470", "−0.8", true],
  ["Waller Creek · 38th St", 7, 23, "Elevated", "0.374", "+2.4", true],
  ["Shoal Creek · W 12th St", 9, 20, "Normal", "0.190", "−1.5", false],
  ["Barton Creek · SH 71", 13, 17, "Normal", "0.182", "−1.2", false],
];

export function floodSnapshot() {
  const panel = el("section", "snapshot flood-snapshot");
  panel.setAttribute("aria-label", "Archived TxFlood output");
  const header = el("header", "");
  const source = el("a", "", "Terminal output ↗");
  source.href =
    "https://github.com/AhadHashmani/tx-flood/blob/204c25e99399dedf4abf82e346abc58230626f56/README.md#example-terminal-output";
  source.target = "_blank";
  source.rel = "noreferrer";
  header.append(el("strong", "", "Austin watershed"), source);
  const details = el("div", "gauge-inspector");
  details.setAttribute("aria-live", "polite");
  const list = el("div", "gauge-list");
  list.setAttribute("role", "group");
  list.setAttribute("aria-label", "Select a gauge to inspect the model inputs");
  const labels = el("div", "gauge-line gauge-head");
  for (const name of ["Gauge", "Stage", "Model", "Score"]) labels.append(el("span", "", name));
  panel.append(
    header,
    el("small", "", "Archived run · 21 Nov 2026, 23:05 UTC · Demo only"),
    labels,
    list,
    details,
  );
  const buttons = gauges.map(([name, stage, pct, level, score, z, fallback]) => {
    const row = el("button", "gauge-line");
    row.type = "button";
    row.dataset.level = level;
    const meter = el("span", "gauge-percent", pct + "%");
    meter.style.setProperty("--pct", pct + "%");
    const site = el("span", "", name);
    if (fallback) site.append(el("small", "synthetic", "Sim"));
    row.append(site, meter, el("span", "model-level", level), el("span", "", score));
    const origin = fallback ? "Synthetic fallback" : "USGS";
    row.setAttribute(
      "aria-label",
      `${name}, ${origin}, ${pct}% of configured stage, ${level}, score ${score}`,
    );
    row.addEventListener("click", () => {
      for (const button of buttons) button.setAttribute("aria-pressed", String(button === row));
      details.replaceChildren(
        el("strong", "", name),
        el("span", "", `${origin}  ·  Stage threshold ${stage} ft  ·  24h discharge z ${z}`),
      );
    });
    list.append(row);
    return row;
  });
  buttons[0].click();
  panel.append(
    el(
      "small",
      "",
      "Sim marks synthetic readings. Rainfall was missing and stored as zero. Model labels are for demonstration only.",
    ),
  );
  return panel;
}

export function fleetSnapshot() {
  const panel = el("section", "snapshot fleet-snapshot");
  panel.setAttribute("aria-label", "Simulated vehicle battery levels");
  const header = el("header", "");
  header.append(el("strong", "", "Warehouse fleet"), el("small", "", "FastAPI · sample data"));
  const fleet = el("div", "fleet-list");
  for (const [id, state, charge] of [
    ["001", "Active", 85],
    ["002", "Active", 92],
    ["003", "Idle", 78],
    ["004", "Charging", 45],
  ]) {
    const vehicle = el("div", "");
    vehicle.style.setProperty("--pct", charge + "%");
    vehicle.append(
      el("strong", "", "AGV-" + id),
      el("span", "", charge + "%"),
      el("small", "", state),
    );
    fleet.append(vehicle);
  }
  panel.append(header, fleet);
  return panel;
}

// Reuse the destination artwork and accent colors in the portfolio index.
export function projectArt(id) {
  if (!themes[id]) return null;
  const [color, kind] = themes[id];
  const art = el("span", "project-art");
  art.setAttribute("aria-hidden", "true");
  art.style.setProperty("--accent", color);
  if (kind === "grid") {
    const car = el("img", "");
    car.src = asset("grid-car.png");
    car.alt = "";
    car.loading = "lazy";
    art.append(car);
  } else if (kind === "launchcode") {
    art.append(brand("launchcode"));
  } else {
    art.innerHTML = `<svg viewBox="0 0 290 180" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">${motif(kind)}</svg>`;
  }
  return art;
}
