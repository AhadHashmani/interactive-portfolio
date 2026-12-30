// The control points are metres on the plan. Convert once to simulation decimetres.
// Named waypoints anchor the exhibits, their bays and the map to the same curve.
export const world = { width: 10000, height: 6800 };
export const lake = { x: 2020, y: 3440, rx: 670, ry: 490 };
export const stadium = { x: 8130, y: 1610, w: 860, d: 610, h: 250 };
export const fountain = { x: 4100, y: 1550, radius: 55 };
export const start = { x: 4600, y: 3300 };
// Westbound on Experience Highway, lined up with the Maxel Lab parking bay.
export const tourStart = { x: 8250, y: 2604, heading: Math.PI };
export const junctions = [
  [460, 330],
  [460, 94],
  [720, 250],
  [460, 588],
  [202, 464],
  [410, 330], [285, 396], [265, 434], [114, 408],
  [895, 352],
].map(([x, y]) => ({ x: x * 10, y: y * 10 }));
const routes = [
  [
    "projects",
    "PROJECT EXPRESSWAY",
    "#ff8253",
    [
      [460, 330],
      [427,330],
      [410,330],
      [363,375],
      [318,376],
      [285,396],
      [265,434],
      [202,464],
      [145,440],
      [114,408],
      [85, 381],
      [65, 322],
      [72, 259, "roboticsops", -1],
      [80, 188],
      [128, 131],
      [210, 116, "scorecastml", -1],
      [278, 137],
      [345, 129, "projects", 1],
      [401, 96],
      [460, 94],
    ],
  ],
  ["pit","PIT LANE","#ff5440",[
    [410,330],[384,330],[355,330,"grid-f1-racing",1],[331,330],[299,350],[285,396],
  ]],
  ["marina","LAKE SHORE DRIVE","#52deed",[
    [265,434],[245,413],[225,411],[202,411,"tx-flood",1],[170,411],[141,417],[114,408],
  ]],
  [
    "experience",
    "EXPERIENCE HIGHWAY",
    "#93daa5",
    [
      [460, 330],
      [515, 330],
      [583, 330, "togetherwork", -1],
      [625, 320],
      [667, 268],
      [720, 250],
      [770, 252, "maxel-lab", 1],
      [825, 252],
      [858, 252, "fifa", -1],
      [913, 273],
      [926, 315],
      [895, 352],
      [888, 421, "foodscope", -1],
      [908, 491],
      [867, 552],
      [764, 564, "axiom", 1],
      [695, 534, "experience", -1],
      [622, 542, "contact", 1],
      [531, 584],
      [460, 588],
    ],
  ],
  [
    "education",
    "UNIVERSITY LANE",
    "#ffab69",
    [
      [460, 330],
      [448, 272],
      [474, 203],
      [460, 146],
      [460, 94, "education", -1],
      [531, 85],
      [596, 113, "launchcode", -1],
      [666, 164],
      [720, 250],
    ],
  ],
  [
    "skills",
    "SOUTH LOOP",
    "#c2a3ff",
    [
      [202, 464],
      [224, 504],
      [285, 551, "ecoli-capstone", -1],
      [353, 602],
      [460, 588],
      [486, 510, "skills", 1],
      [452, 426],
      [460, 330],
    ],
  ],
  [
    "river",
    "RIVERSIDE DRIVE",
    "#6fcee2",
    [
      [460, 330],
      [524, 389],
      [600, 400],
      [688, 374, "shared-mistake", -1],
      [777, 402],
      [840, 394],
      [895, 352],
    ],
  ],
];
export const roads = [],
  lanes = [],
  stops = new Map();
const point = (a, b, c, d, t) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
for (const [id, name, color, points] of routes) {
  const line = [];
  let traveled = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [
      points[i - 1] || points[i],
      points[i],
      points[i + 1],
      points[i + 2] || points[i + 1],
    ];
    const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 6);
    for (let j = 0; j < n; j++) {
      const coord = (k) => 10 * point(a[k], b[k], c[k], d[k], j / n);
      line.push({ x: coord(0), y: coord(1), anchor: j === 0 ? b[2] : null, side: b[3] });
    }
  }
  line.push({ x: points.at(-1)[0] * 10, y: points.at(-1)[1] * 10 });
  for (let i = 0; i < line.length; i++) {
    const p = line[i],
      a = line[i - 1] || p,
      b = line[i + 1] || p;
    p.heading = Math.atan2(b.y - a.y, b.x - a.x);
    p.along = traveled;
    if (p === b) break;
    const segment = {
      id,
      name,
      color,
      x1: p.x,
      y1: p.y,
      x2: b.x,
      y2: b.y,
      heading: p.heading,
      along: traveled,
    };
    roads.push(segment);
    if (p.anchor) stops.set(p.anchor, { ...p, segment });
    traveled += Math.hypot(b.x - p.x, b.y - p.y);
  }
  lanes.push({ id, name, color, line });
}
export function offset(p, d) {
  return { x: p.x - Math.sin(p.heading) * d, y: p.y + Math.cos(p.heading) * d };
}
export function positionStop(entry) {
  const p = stops.get(entry.id);
  const sign = offset(p, 178 * p.side);
  return {
    ...entry,
    x: p.x,
    y: p.y,
    heading: p.heading,
    side: p.side,
    roadId: p.segment.id,
    signX: sign.x,
    signY: sign.y,
  };
}
export function parking(entry) {
  const p = stops.get(entry.id);
  return {
    ...entry,
    ...offset(p, entry.id==="grid-f1-racing" ? 0 : 84 * p.side),
    heading: p.heading,
    parkingRoad: p.segment,
    parkingAlong: 0,
    parkingSide: p.side,
    shortTitle: entry.shortTitle || entry.title,
  };
}
export function inLake(x, y, margin = 0) {
  return ((x - lake.x) / (lake.rx + margin)) ** 2 + ((y - lake.y) / (lake.ry + margin)) ** 2 < 1;
}
export function reserved(x, y, r = 0) {
  return (
    inLake(x, y, r) ||
    (x > stadium.x - r - 60 &&
      x < stadium.x + stadium.w + r + 60 &&
      y > stadium.y - r - 60 &&
      y < stadium.y + stadium.d + r + 60) ||
    (Math.abs(x - 4600) < 510 + r && Math.abs(y - 535) < 320 + r) ||
    Math.hypot(x - fountain.x, y - fountain.y) < r + 80 ||
    [...stops.values()].some((p) => Math.hypot(p.x - x, p.y - y) < r + 283)
  );
}
export const buildings = [];
for (let x = 290; x < world.width - 210; x += 435)
  for (let y = 275; y < world.height - 180; y += 420) {
    const i = Math.floor(x / 435) + 11 * Math.floor(y / 420);
    const cx = x + Math.sin(i * 43) * 52,
      cy = y + Math.cos(i * 34) * 51;
    const w = 145 + ((i * 31) % 105),
      d = 144 + ((i * 19) % 95);
    const radius = Math.hypot(w, d) * 0.5 + 15;
    if (reserved(cx, cy, radius) || roads.some((s) => Math.hypot(s.x1 - cx, s.y1 - cy) < radius + 186))
      continue;
    if (i % 5 === 2) continue;
    buildings.push({
      x: cx - w / 2,
      y: cy - d / 2,
      w,
      d,
      h: 85 + ((i * 37) % 225),
      color: ["#a09db2", "#cd9673", "#d9b697", "#8f9da8"][i % 4],
      label: ["STUDIO", "GALLERY", "LIBRARY", "MARKET"][i % 4],
    });
  }


// The garage has open ends along the x axis. The centre pad is inside both doors.
export const pit = {x:3550,y:3300,halfLength:143,wall:101,apron:3830};
export function hitsPitWall(x,y,r) {
  return Math.abs(x-pit.x)<pit.halfLength+r && Math.abs(Math.abs(y-pit.y)-pit.wall)<r+6;
}
export function onPitPad(car){
  return Math.abs(car.x-pit.x)<=30 && Math.abs(car.y-pit.y)<pit.wall-24;
}
