// A deterministic screen-print skyline. Paint once per resize, including without WebGL.
export function paintSunset(canvas, width, height) {
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  const c = canvas.getContext("2d");
  if (!c) return;
  const narrow = width / height < 0.92;
  const w = (width / height) * 900,
    horizon = narrow ? 507 : 427;
  const sun = w * (narrow ? 0.77 : 0.744);
  c.scale((height * scale) / 900, (height * scale) / 900);
  let seed = 81921;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function rect(color, x, y, a, b) {
    c.fillStyle = color;
    c.fillRect(x, y, a, b);
  }
  function path(color, ...points) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.fill();
  }
  function gradient(y, end, stops) {
    const g = c.createLinearGradient(0, y, 0, end);
    stops.forEach(([p, color]) => g.addColorStop(p, color));
    return g;
  }
  const sky = gradient(0, horizon, [
    [0, "#222440"],
    [0.32, "#6c577a"],
    [0.57, "#c9797e"],
    [0.82, "#ff996c"],
    [1, "#ffc187"],
  ]);
  rect(sky, 0, 0, w, horizon);
  const sy = horizon - (narrow ? 102 : 132);
  const glow = c.createRadialGradient(sun, sy, 5, sun, sy, 395);
  glow.addColorStop(0, "#ffe78e");
  glow.addColorStop(0.44, "#ff925495");
  glow.addColorStop(1, "#ff805500");
  rect(glow, 0, 0, w, horizon);
  for (let i = 0; i < 95; i++) {
    const x = rand() * w,
      y = rand() * horizon * 0.89,
      len = 18 + rand() * 220;
    path(
      i % 3 ? "#ffd2b025" : "#64446722",
      x - len,
      y + 2,
      x - 20,
      y - 2,
      x + 5,
      y - 4 - rand() * 6,
      x + 30,
      y - 3,
      x + len * 0.6,
      y,
    );
  }
  c.fillStyle = "#fff3c2";
  c.beginPath();
  c.arc(sun, sy, narrow ? 59 : 94, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 6; i++) rect("#ffb37699", sun - 98, sy + 22 + i * 12, 196, 1 + i * 0.6);
  // Layered hill country, then glass towers with warm edge reflections.
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(0, horizon);
    for (let x = 0; x < w + 8; x += 6)
      c.lineTo(x, horizon - 64 + i * 22 + 14 * Math.sin(x * 0.014 + i) + rand() * 3);
    c.lineTo(w, horizon);
    c.fillStyle = ["#bf6d72", "#a95968", "#72405a"][i];
    c.fill();
  }
  const tower = (x, b, h, color, side, windows = true) => {
    const y = horizon - h;
    rect(color, x, y, b, h);
    rect(side, x + b * 0.72, y, b * 0.28, h);
    rect(x < sun ? "#ffac73" : "#ff8964", x < sun ? x + b - 1 : x, y, 1, h);
    if (!windows) return;
    rect(color, x + b * 0.15, y - 5, b * 0.55, 6);
    for (let j = y + 5; j < horizon; j += 6) {
      rect("#ffaa8130", x + 1, j, b - 2, 1);
      for (let k = x + 3; k < x + b - 3; k += 5)
        if (rand() > 0.77) rect(rand() > 0.6 ? "#ffb579" : "#b48491", k, j, 2.4, 1.8);
    }
  };
  for (let i = 0; i < 3; i++) {
    for (let x = -20; x < w; ) {
      const b = 10 + rand() * (i === 2 ? 48 : 30);
      const h = (20 + rand() ** 2 * (i === 1 ? 159 : 104)) * (Math.abs(x - sun) < 79 ? 0.45 : 1);
      tower(x, b, h, ["#b46971", "#754b65", "#42364e"][i], ["#d07b76", "#935365", "#302d45"][i], i > 0);
      x += b + rand() * 9;
    }
  }
  const unit = Math.min(w / 1250, 1);
  c.save();
  c.translate(sun, horizon);
  c.scale(narrow ? 0.53 : unit, narrow ? 0.63 : 1);
  c.translate(0, -horizon);
  const hi = (x, b, h) => tower(x, b, h, "#302f49", "#513952");
  hi(-289, 59, 187);
  hi(-265, 49, 200);
  hi(-211, 36, 130);
  hi(159, 75, 216);
  hi(181, 54, 231);
  hi(250, 46, 154);
  hi(325, 63, 240);
  // Frost-style crown and the staggered terraces of the Independent.
  const tx = -156,
    top = horizon - 213;
  hi(tx, 52, 213);
  path("#343049", tx, top + 1, tx + 8, top - 38, tx + 26, top - 60, tx + 45, top - 38, tx + 52, top + 1);
  path("#f49c73", tx + 8, top - 38, tx + 26, top - 19, tx + 45, top - 38, tx + 26, top - 23);
  for (let i = 0; i < 5; i++) rect("#cf847b", tx + 7 + i * 9, top, 1, 205);
  for (let i = 0; i < 6; i++) {
    const x = 82 + [0, 7, -4, 5, -3, 3][i],
      y = horizon - 41 * (i + 1);
    rect("#39314b", x, y, 48, 42);
    rect("#8b5060", x, y, 12, 40);
    for (let j = 1; j < 9; j++) rect("#ef896b77", x, y + j * 4, 47, 1);
    rect("#262840", x - 2, y, 52, 2);
  }
  for (let j = 0; j < 11; j++) {
    const x = -36 + rand() * 162,
      y = sy - 102 + rand() * 55;
    path("#54394b", x - 6, y - 2, x, y, x + 5, y - 4, x, y + 2);
  }
  c.restore();
  const bridge = horizon + 35;
  rect(
    gradient(horizon, horizon + 110, [
      [0, "#c17578"],
      [0.5, "#7a526d"],
      [1, "#313044"],
    ]),
    0,
    horizon,
    w,
    110,
  );
  for (let i = 0; i < 1400; i++) {
    const x = rand() * w;
    rect(
      Math.abs(x - sun) < rand() * 110 ? "#ffd594b0" : "#ffaf832e",
      x,
      horizon + rand() * 95,
      rand() * 31,
      0.5 + rand(),
    );
  }
  rect("#29283e", 0, bridge - 9, w, 9);
  for (let x = 0; x < w; x += 16) rect("#37334b", x, bridge - 15, 1, 7);
  rect("#44324a", 0, bridge - 15, w, 1.6);
  for (let x = 0; x < w; x += 126) {
    c.beginPath();
    c.moveTo(x, bridge - 1);
    c.lineTo(x, bridge + 35);
    c.lineTo(x + 8, bridge + 35);
    c.bezierCurveTo(x + 10, bridge - 5, x + 116, bridge - 5, x + 118, bridge + 35);
    c.lineTo(x + 126, bridge + 35);
    c.lineTo(x + 126, bridge - 1);
    c.fillStyle = "#29283e";
    c.fill();
    rect("#332f42", x, bridge - 34, 2, 24);
    rect("#ffd494", x - 2, bridge - 35, 7, 3);
  }
  const road = horizon + 90;
  rect("#222436", 0, road - 14, w, 30);
  rect("#c48279", 0, road - 15, w, 2);
  const tar = gradient(road, 900, [
    [0, "#474052"],
    [0.35, "#2a2839"],
    [0.85, "#12131e"],
    [1, "#0c1019"],
  ]);
  rect(tar, 0, road, w, 900 - road);
  for (let i = 0; i < 17000; i++)
    rect(rand() > 0.5 ? "#ffc7a90d" : "#090d1725", rand() * w, road + rand() * 335, rand() * 6, 0.8);
  for (let i = -4; i < 9; i++) {
    const x = (i * w) / 6;
    path(
      i % 2 ? "#ec593e" : "#d8ad9e",
      x,
      road + 5,
      x + w / 6,
      road + 5,
      x + w / 6 + 24,
      road + 15,
      x + 24,
      road + 15,
    );
  }
  path("#ff7446", w * 0.21, road + 61, w * 0.21, road + 59, w, road + 215, w, road + 232);
  path("#edc5ac", 0, road + 70, 0, road + 67, w, road + 258, w, road + 267);
}
