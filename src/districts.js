import * as T from "three";
import { finish, randomStream } from "./surfaces.js";
import { nightLights } from "./night-lights.js";
import { atmosphereDome } from "./sky.js";
import {
  buildRoads,
  campus,
  stadiumDetails,
  waterfront,
  logoBoard,
  dunk,
  pitBuilding,
  marinaEntrance,
} from "./landmarks.js";
import { pit } from "./network.js";
import { routeMarkers } from "./route-markers.js";

function paint(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function signTexture(label, accent, tag, mark, id) {
  return paint(768, 208, (c, w, h) => {
    c.fillStyle = "#101523";
    c.fillRect(0, 0, w, h);
    c.fillStyle = accent;
    c.fillRect(0, h - 10, w, 10);
    c.fillRect(22, 22, 152, 152);
    c.fillStyle = "#101523";
    c.strokeStyle = "#101523";
    c.lineWidth = 10;
    c.textAlign = "center";
    c.save();
    c.translate(98, 98);
    if (id === "grid-f1-racing") {
      c.transform(1, 0, -0.25, 1, 0, 0);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          if ((i + j) % 2 === 0) c.fillRect(-48 + i * 24, -48 + j * 24, 24, 24);
    } else if (id === "tx-flood" || id === "ecoli-capstone") {
      for (let y = -24; y <= 24; y += 24) {
        c.beginPath();
        c.moveTo(-50, y);
        c.bezierCurveTo(-24, y - 30, 21, y + 30, 50, y);
        c.stroke();
      }
    } else if (id === "togetherwork") {
      for (const x of [-21, 21]) {
        c.beginPath();
        c.arc(x, 0, 29, 0, Math.PI * 2);
        c.stroke();
      }
    } else if (id === "scorecastml") {
      c.beginPath();
      c.arc(0, 0, 48, 0, 2 * Math.PI);
      c.moveTo(-48, 0);
      c.lineTo(48, 0);
      c.moveTo(0, -48);
      c.lineTo(0, 48);
      c.stroke();
      for (const x of [-30, 30]) {
        c.beginPath();
        c.moveTo(x, -37);
        c.quadraticCurveTo(x / 5, 0, x, 37);
        c.stroke();
      }
    } else if (id === "roboticsops") {
      c.fillRect(-46, -32, 92, 73);
      c.fillRect(-5, -53, 10, 25);
      c.fillStyle = accent;
      for (const x of [-24, 10]) c.fillRect(x, -10, 15, 19);
    } else {
      c.font = "italic 1000 70px Arial";
      c.fillText(mark, 0, 25, 132);
    }
    c.restore();
    c.textAlign = "left";
    c.font = "bold 26px monospace";
    c.fillStyle = accent;
    c.fillText(tag, 204, 67, 533);
    c.fillStyle = "#fff8ef";
    c.font = "bold 58px Arial";
    c.fillText(label, 202, 142, 538);
  });
}

export function buildDistricts(scene, layout, lights) {
  let seed = 291;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Reuse box, cylinder and foliage geometry across the whole city.
  const batches = new Map();
  const boxGeo = new T.BoxGeometry(),
    crownGeo = new T.DodecahedronGeometry(0.5);
  const roundGeo = new T.CylinderGeometry(0.5, 0.5, 1, 48);
  const object = new T.Object3D();
  const solid = new T.MeshLambertMaterial(),
    lit = new T.MeshBasicMaterial({ color: new T.Color(1.72, 1.72, 1.72) });
  function put(x, y, z, w, h, d, color, angle = 0, geometry = boxGeo, material = solid) {
    object.position.set(x, y, z);
    object.rotation.set(0, angle, 0);
    object.scale.set(w, h, d);
    object.updateMatrix();
    // Partition the static instances into tiles for view and shadow culling.
    const key = geometry.uuid + material.uuid + ":" + Math.floor(x / 110) + ":" + Math.floor(z / 110);
    if (!batches.has(key)) batches.set(key, { geometry, material, items: [] });
    batches.get(key).items.push([object.matrix.clone(), new T.Color(color)]);
  }
  const strip = (x, y, z, w, h, d, color, rotation = 0) =>
    put(x, y, z, w, h, d, color, rotation, boxGeo, lit);
  const drum = (x, y, z, w, h, d, color) => put(x, y, z, w, h, d, color, 0, roundGeo);
  const labels = [];
  function label(x, y, z, width, texture) {
    const board = new T.Mesh(
      new T.PlaneGeometry(width, (width * 208) / 768),
      new T.MeshBasicMaterial({ map: texture }),
    );
    board.position.set(x, y, z);
    scene.add(board);
    labels.push(board);
  }
  const sky = atmosphereDome(scene);
  scene.fog = new T.FogExp2(0xffb382, 0.0044);
  const street = buildRoads(scene, put);
  const campusGlass = new T.MeshStandardMaterial({
    color: 0x536681, roughness: 0.22, metalness: 0.35, emissive: 0xffb058,
  });
  const litPane = (x, y, z, w, h, d) => put(x, y, z, w, h, d, "#ffffff", 0, boxGeo, campusGlass);
  const kit = { put, strip, drum };
  campus(scene, { ...kit, litPane });
  const waterUpdate = waterfront(scene, kit, layout.hdr);
  // Individually scaled glass and terracotta buildings, colonnades and stepped roofs.
  // The reflection and interior light masks are independent. Mullions stay dark.
  const interiors = paint(512, 512, (c, w, h) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    const light = randomStream(748);
    for (let y = 0; y < h; y += 64) {
      const tint = light() < 0.34 ? "#bddcff" : "#ffd899";
      for (let x = 0; x < w; x += 32) {
        if (light() > 0.42) continue;
        c.globalAlpha = 0.3 + light() * 0.7;
        c.fillStyle = tint;
        c.fillRect(x + 3, y + 4, 27, 50);
        c.fillStyle = "#070e22";
        c.fillRect(x + 3, y + 4, 27, Math.floor(light() * 30));
        c.fillRect(x + 3, y + 44, 12, 10);
      }
    }
  });
  const panes = paint(512, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#8893a7");
    g.addColorStop(0.55, "#495370");
    g.addColorStop(1, "#282c40");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32)
      for (let y = 0; y < h; y += 64) {
        c.fillStyle = random() < 0.18 ? "#b5c4d540" : "#202b433b";
        c.fillRect(x + 2, y + 3, 28, 52);
        c.fillStyle = "#1d2339";
        c.fillRect(x, y, 3, 64);
        c.fillRect(x, y + 55, 32, 9);
      }
  });
  const glass = new T.MeshStandardMaterial({
    map: panes,
    roughness: 0.27,
    metalness: 0.26,
    emissiveMap: interiors,
  });
  const stone = new T.MeshStandardMaterial({ ...finish("stone"), roughness: 0.94 });
  function building(x, z, w, h, d, color, i) {
    put(x, h / 2, z, w, h, d, i % 2 ? "#d1b29b" : "#9da7bb", 0, boxGeo, glass);
    const floors = Math.max(2, Math.floor(h / 4));
    for (let j = 0; j <= floors; j++)
      put(x, (j * h) / floors + 0.25, z, w + 0.65, 0.45, d + 0.65, color, 0, boxGeo, stone);
    for (const side of [-1, 1])
      for (const t of [-0.48, -0.19, 0.19, 0.48]) {
        put(x + t * w, h / 2, z + (side * d) / 2, 0.51, h, 0.65, color, 0, boxGeo, stone);
        put(x + (side * w) / 2, h / 2, z + t * d, 0.65, h, 0.51, color, 0, boxGeo, stone);
      }
    put(x, h + 0.85, z, w * 0.73, 1.35, d * 0.7, "#4d4856");
    put(x, h + 1.7, z, w * 0.76, 0.36, d * 0.73, color);
    if (i % 3 === 1) {
      put(x, h + 3.3, z, w * 0.59, 3, d * 0.62, "#69728b", 0, boxGeo, glass);
      strip(x, h + 4.9, z, w * 0.62, 0.21, d * 0.65, "#ffc588");
    }
    put(x, 3, z, w + 1.7, 0.29, d + 1.7, "#4b3e4a");
    // Recessed lobby doors, vertical handles and a light under each entrance canopy.
    for (const side of [-1, 1]) {
      const front = z + side * (d / 2 + 0.08);
      put(x, 1.39, front, 3.45, 2.78, 0.18, "#262b37");
      put(x, 2.97, front + side * 0.72, 5, 0.24, 1.84, "#515666");
      strip(x, 2.82, front + side * 1.35, 4.7, 0.05, 0.1, "#ffe1a0");
      for (const edge of [-1, 1]) {
        put(x + edge * 0.8, 1.32, front + side * 0.12, 1.51, 2.48, 0.1, "#4d6881");
        put(x + edge * 0.17, 1.2, front + side * 0.22, 0.05, 0.65, 0.08, "#dec89e");
        put(x + edge * 2.2, 1.45, front + side * 1.1, 0.23, 2.9, 0.23, color, 0, boxGeo, stone);
      }
    }
    // Rooftop parapets and louvred mechanical plant.
    for (const side of [-1, 1]) {
      put(x, h + 0.75, z + side * d * 0.49, w, 0.68, 0.19, color);
      put(x + side * w * 0.49, h + 0.75, z, 0.19, 0.68, d, color);
    }
    if (i % 3 !== 1) {
      put(x, h + 2.6, z, 4, 1.6, 2.6, "#37404d");
      for (let j = -3; j <= 3; j++) put(x + j * 0.48, h + 3.42, z, 0.16, 0.1, 2.45, "#929da8");
    }
  }
  layout.buildings.forEach(({ x, y, w, d, h, color }, i) =>
    building((x + w / 2) / 10, (y + d / 2) / 10, w / 10, h / 10, d / 10, color, i),
  );
  for (let i = 0; i < 110; i++) {
    const a = i * 2.4,
      r = 625 + random() * 59;
    const x = 500 + Math.cos(a) * r,
      z = 340 + Math.sin(a) * r,
      h = 16 + random() ** 2 * 68,
      b = 9 + random() * 16;
    put(x, h / 2, z, b, h, b, i % 3 ? "#81839b" : "#e09589", 0, boxGeo, glass);
    put(x, h + 1, z, b * 0.71, 2, b * 0.71, "#645872");
    if (i % 3 === 0) put(x, h + 5, z, 0.22, 10, 0.22, "#483c58");
  }
  for (const { x, y, radius, variant } of layout.trees) {
    if ((Math.abs(x - 4600) < 390 && y < 1750) || (Math.abs(x - 8500) < 550 && y < 3150)) continue;
    if (layout.exhibits.some((p) => Math.hypot(p.x - x, p.y - y) < 68)) continue;
    if (
      x > layout.stadium.x - 20 &&
      x < layout.stadium.x + layout.stadium.w + 20 &&
      y > layout.stadium.y - 20 &&
      y < layout.stadium.y + layout.stadium.d + 20
    )
      continue;
    const a = x / 10,
      b = y / 10,
      s = radius * 0.38;
    put(a, 1.9, b, 0.44, 3.8, 0.44, "#57403e");
    put(a, s, b, s, s * 1.18, s, ["#54735b", "#a17549", "#456b61"][variant], s, crownGeo);
    put(
      a + 0.65,
      s + 1.2,
      b - 0.3,
      s * 0.8,
      s * 0.78,
      s * 0.8,
      ["#839451", "#d79243", "#729862"][variant],
      s,
      crownGeo,
    );
    for (let j = 0; j < 6; j++) {
      const t = j * 2.4 + a,
        h = s * (0.65 + random() * 0.57);
      put(
        a + Math.sin(t) * s * 0.38,
        s * 0.97 + random() * s * 0.52,
        b + Math.cos(t) * s * 0.36,
        h * 0.82,
        h * 0.91,
        h * 0.88,
        ["#49603a", "#5d8047", "#75904e", "#396148"][j % 4],
        t,
        crownGeo,
      );
    }
  }
  const lamps = [];
  for (const { x, y } of layout.lamps) {
    if ((Math.abs(x - 4600) < 260 && y < 1750) || (Math.abs(x - 8500) < 370 && y < 3150)) continue;
    lamps.push([x / 10, y / 10, 19]);
    put(x / 10, 4, y / 10, 0.16, 8, 0.16, "#2e3245");
    put(x / 10, 8, y / 10, 2, 0.21, 0.5, "#373648");
    strip(x / 10, 7.85, y / 10, 1.9, 0.12, 0.45, "#fff1a3");
  }
  const { x: sx, y: sz, w, d } = layout.stadium;
  const ax = (sx + w / 2) / 10,
    az = (sz + d / 2) / 10;
  drum(ax, 6, az, w / 10, 12, d / 10, "#36415a");
  for (let i = 0; i < 4; i++)
    drum(ax, 3 + i * 3, az, w / 10 + i * 0.75, 0.58, d / 10 + i * 0.65, "#ddd4bd");
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30,
      x = ax + Math.cos(a) * (w / 20 + 0.9),
      z = az + Math.sin(a) * (d / 20 + 0.8);
    put(x, 7, z, 0.5, 14, 0.65, "#e6d2bc", -a);
    if (i % 3 === 0) strip(x, 11, z, 0.58, 3, 0.72, "#ff9853", -a);
  }
  stadiumDetails(scene, ax, az, kit);
  const fx = layout.fountain.x / 10,
    fz = layout.fountain.y / 10;
  drum(fx, 0.42, fz, 11, 0.8, 11, "#e3c0a0");
  drum(fx, 0.86, fz, 10, 0.12, 10, "#65ccde");
  drum(fx, 2, fz, 0.9, 4, 0.9, "#e9d4ab");
  drum(fx, 3.5, fz, 4, 0.56, 4, "#68bfc9");
  for (const p of layout.districts.filter((p) => p.id !== "education"))
    label(
      p.signX / 10,
      8,
      p.signY / 10,
      10,
      signTexture(p.shortTitle, p.color, "DISTRICT  /  " + p.number, p.number, p.id),
    );
  for (const x of [174, 183, 192, 212, 221, 230]) lamps.push([x, 396, 9]);
  const illuminate = nightLights(scene, lamps);
  const showRoute = routeMarkers(scene);
  pitBuilding(scene, kit, pit);
  marinaEntrance(scene, kit);
  let gauge;
  const parcels = [];
  for (const p of layout.exhibits) {
    const x = p.x / 10,
      z = p.y / 10;
    if (p.visual === "formula") continue;
    const branded = ["togetherwork", "launchcode"].includes(p.id);
    if (branded) {
      const angle = -p.heading + (p.side === 1 ? Math.PI : 0);
      const outX = Math.sin(angle),
        outZ = Math.cos(angle);
      const bx = x - outX * 5,
        bz = z - outZ * 5;
      const facade = (u, y, v, w, h, d, c) =>
        put(bx + u * outZ + v * outX, y, bz - u * outX + v * outZ, w, h, d, c, angle);
      facade(0, 4.6, 0, 18, 9.2, 9, "#223654");
      facade(0, 9.25, 0, 18.8, 0.35, 9.8, "#dad6ce");
      facade(0, 0.08, 5.4, 18.7, 0.16, 3.7, "#baa997");
      for (let i = -5; i <= 5; i++) {
        facade(i * 1.55, 1.54, 4.55, 1.45, 2.8, 0.12, Math.abs(i) <= 1 ? "#799ba6" : "#294761");
        facade(i * 1.55 + 0.76, 1.54, 4.69, 0.075, 2.9, 0.17, "#ded2bf");
      }
      for (const side of [-1, 1]) {
        facade(side * 8.62, 4.6, 4.65, 0.56, 9.2, 0.54, "#cec4b4");
        for (let j = 0; j < 3; j++)
          facade(side * 7.42, 4.4 + j * 1.64, 4.56, 1.36, 1.45, 0.21, "#527893");
        facade(side * 5.4, 0.38, 6, 4, 0.75, 1.15, "#d0c6b6");
        facade(side * 5.4, 1.04, 6, 3.9, 0.72, 1.02, "#416342");
      }
      facade(0, 3.08, 5.25, 17.7, 0.3, 2.15, "#e7dfce");
      strip(bx + outX * 6.37, 3.06, bz + outZ * 6.37, 17.7, 0.1, 0.08, p.color, angle);
      logoBoard(scene, p.id, bx + outX * 4.68, 6.2, bz + outZ * 4.68, 12.6, angle);
      continue;
    } else
      label(
        x,
        p.id === "scorecastml" ? 9.4 : 5.7,
        z,
        9,
        signTexture(p.title, p.color, p.kicker, p.mark, p.id),
      );
    if (p.id !== "scorecastml") put(x, 2.2, z, 0.25, 4.4, 0.25, "#333341");
    drum(x, 0.24, z, 5, 0.44, 5, "#232738");
    drum(x, 0.49, z, 4.9, 0.095, 4.9, p.color);

    if (p.visual === "flood") {
      drum(x, 0.64, z, 4.6, 0.21, 4.6, "#35526d");
      gauge = new T.Mesh(
        new T.CylinderGeometry(1.95, 1.95, 1, 32),
        new T.MeshStandardMaterial({
          color: 0x1489bc,
          roughness: 0.18,
          transparent: true,
          opacity: 0.86,
        }),
      );
      gauge.position.set(x, 0.76, z);
      scene.add(gauge);
      put(x + 1.2, 1.89, z + 0.65, 0.4, 2.86, 0.42, "#f9eacd");
      for (let j = 0; j < 9; j++)
        put(x + 1.2, 0.81 + j * 0.28, z + 0.65, 0.42, 0.12, 0.44, j > 5 ? "#f15338" : "#203049");
    } else if (p.visual === "robot") {
      put(x, 1, z, 1.65, 0.36, 4.6, "#31384a");
      for (const side of [-1, 1]) put(x + side * 0.8, 1.14, z, 0.11, 0.28, 4.6, "#b6bbd4");
      for (let i = 0; i < 3; i++) {
        const parcel = new T.Mesh(
          new T.BoxGeometry(0.9, 0.84, 0.9),
          new T.MeshLambertMaterial({ color: 0xffad58 }),
        );
        parcel.userData.origin = z;
        parcel.position.set(x, 1.61, z);
        scene.add(parcel);
        parcels.push(parcel);
      }
    } else if (p.visual === "basketball") {
      drum(x, 0.34, z, 8, 0.56, 8, "#343240");
      dunk(scene, x, z);
    } else if (p.visual === "world-cup-trophy") {
      drum(x, 1.23, z, 0.82, 1.47, 0.82, "#dd983b");
      put(x, 2.35, z, 1.7, 1.7, 1.7, "#ffcc53", 0, crownGeo);
    } else {
      for (let i = -1; i <= 1; i++) {
        const h = 1.5 + i * 0.58;
        put(x + i, 0.54 + h / 2, z, 0.8, h, 1.5, p.color);
      }
    }
  }
  for (const { geometry, material, items } of batches.values()) {
    const batch = new T.InstancedMesh(geometry, material, items.length);
    items.forEach(([matrix, color], i) => {
      batch.setMatrixAt(i, matrix);
      batch.setColorAt(i, color);
    });
    batch.castShadow = batch.receiveShadow = material !== lit;
    batch.computeBoundingSphere();
    scene.add(batch);
  }
  const bay = new T.Group();
  const light = new T.MeshBasicMaterial({ color: 0xff723b });
  for (const side of [-1, 1])
    for (const axis of [0, 1]) {
      const line = new T.Mesh(new T.BoxGeometry(axis ? 0.16 : 8, 0.055, axis ? 4.5 : 0.16), light);
      line.position.set(axis ? side * 4 : 0, 0, axis ? 0 : side * 2.25);
      bay.add(line);
    }
  const marker = new T.Mesh(new T.ConeGeometry(0.76, 1.17, 4), light);
  marker.rotation.x = Math.PI;
  bay.add(marker);
  scene.add(bay);
  const smoke = new T.InstancedMesh(
    crownGeo,
    new T.MeshBasicMaterial({ color: 0xffe7d7, transparent: true, opacity: 0.21, depthWrite: false }),
    24,
  );
  smoke.frustumCulled = false;
  scene.add(smoke);
  const themes = {
    "golden-hour": [0x305c97, 0xf6bf96, 0xffdb8d, 1.53, 3.35, 0.44],
    midday: [0x2969b0, 0xc1e0f4, 0xfff4da, 1.64, 3.12, 0.32],
    "blue-hour": [0x1c3371, 0xd69591, 0xff9669, 0.98, 1.38, 0.46],
    night: [0x03091c, 0x263456, 0x344869, 0.43, 0.52, 0.15],
  };
  let atmosphere;
  function update(game, target, camera) {
    if (atmosphere !== game.atmosphere) {
      atmosphere = game.atmosphere;
      const [top, bottom, sun, ambient, key, rim] = themes[atmosphere];
      const uniforms = sky.material.uniforms;
      uniforms.top.value.set(top);
      uniforms.bottom.value.set(bottom);
      uniforms.sun.value.set(sun);
      scene.fog.color.set(bottom).lerp(new T.Color(top), 0.22);
      const night = atmosphere === "night";
      const day = atmosphere === "midday";
      uniforms.sunDir.value
        .set(-1, day ? 0.85 : night ? 0.42 : atmosphere === "blue-hour" ? 0.09 : 0.24, -0.41)
        .normalize();
      scene.environmentIntensity = night ? 0.145 : day ? 0.75 : 0.57;
      lights.key.color.set(night ? 0x8097e5 : day ? 0xfff5de : 0xffd4a2);
      lights.hemi.color.set(night ? 0xa8b7ff : 0xd5e4ff);
      lights.hemi.groundColor.set(night ? 0x545372 : 0xb8a38c);
      lights.hemi.intensity = ambient;
      lights.key.intensity = key;
      lights.rim.intensity = rim;
      const twilight = atmosphere === "blue-hour";
      glass.emissive.setScalar(night ? 1.85 : twilight ? 0.93 : day ? 0.025 : 0.22);
      campusGlass.emissiveIntensity = night ? 1.45 : twilight ? 0.72 : day ? 0 : 0.15;
      street.tar.roughness = night ? 0.78 : twilight ? 0.83 : 1;
      street.roadPaint.color.setScalar(night ? 0.4 : twilight ? 0.7 : 1);
      uniforms.night.value = night ? 1 : twilight ? 0.15 : 0;
    }
    if (gauge) {
      gauge.scale.y = game.txFloodScenario === "higher" ? 2.2 : 0.85;
      gauge.position.y = 0.75 + gauge.scale.y / 2;
    }
    parcels.forEach((parcel, i) => {
      parcel.position.z = parcel.userData.origin + ((i * 1.4 + game.visualTime * 0.9) % 4.2) - 2.1;
    });
    const focus = lights.key.target.position;
    focus.set(Math.round(game.car.x / 20) * 2, 0, Math.round(game.car.y / 20) * 2);
    lights.key.position.copy(focus).addScaledVector(sky.material.uniforms.sunDir.value, 139);
    sky.material.uniforms.time.value = game.visualTime;
    waterUpdate(game.visualTime, lights.key, atmosphere === "night");
    sky.position.copy(camera.position);
    const view = new T.Vector3();
    camera.getWorldDirection(view);
    for (const board of labels) {
      const delta = object.position.subVectors(board.position, camera.position);
      board.visible = delta.dot(view) > 8 && delta.length() < 94;
      board.rotation.y = Math.atan2(-delta.x, -delta.z);
    }
    illuminate(game);
    showRoute(game.navigation);
    bay.visible = !!target;
    if (target) {
      bay.position.set(target.x / 10, 0.09, target.y / 10);
      bay.rotation.y = -target.heading;
      marker.position.y = 2.4 + 0.3 * Math.sin(game.visualTime * 3);
      marker.visible = game.activePrompt?.id !== target.id;
    }
    smoke.count = layout.reducedMotion.matches ? 0 : game.effects.length;
    game.effects.forEach((p, i) => {
      object.position.set(p.x / 10, (0.69 - p.life) * 1.8, p.y / 10);
      object.scale.setScalar(p.radius * 0.13);
      object.updateMatrix();
      smoke.setMatrixAt(i, object.matrix);
    });
    smoke.instanceMatrix.needsUpdate = true;
  }
  return { update };
}
