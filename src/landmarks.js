import * as T from "three";
import { surface } from "./surfaces.js";
import { lakeView } from "./lakeside.js";
import { lanes, junctions, offset, world, lake } from "./network.js";

export function buildRoads(scene, put) {
  const lawn = new T.Mesh(new T.PlaneGeometry(1600, 1400), surface("grass"));
  lawn.position.set(world.width / 20, -0.045, world.height / 20);
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  scene.add(lawn);
  // Shared edge vertices keep the shoulders continuous through a turn.
  const paving = surface("pavers");
  const tar = surface("road");
  const roadPaint = new T.MeshBasicMaterial({ vertexColors: true });
  const paintVertices = [],
    colors = [];
  for (const { line } of lanes) {
    function ribbon(width, y, material) {
      const coordinates = [],
        uv = [],
        idx = [];
      line.forEach((p, i) => {
        for (const s of [-1, 1]) {
          const a = offset(p, s * width);
          coordinates.push(a.x / 10, y, a.y / 10);
          uv.push(s === -1 ? 0 : 2, p.along / 128);
        }
        const j = i * 2;
        if (i) idx.push(j - 2, j - 1, j, j, j - 1, j + 1);
      });
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(coordinates, 3));
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geometry.setIndex(idx);
      geometry.computeVertexNormals();
      const mesh = new T.Mesh(geometry, material);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    ribbon(146, -0.022, paving);
    ribbon(129, 0, tar);
    for (let i = 1; i < line.length; i++) {
      const p = line[i - 1],
        q = line[i];
      if (junctions.some((j) => Math.hypot(p.x - j.x, p.y - j.y) < 176)) continue;
      function stripe(a, b, color, end = 1) {
        const c = new T.Color(color);
        const A = offset(p, a),
          B = offset(p, b),
          C = offset(q, a),
          D = offset(q, b);
        for (const [v, f] of [
          [C, A],
          [D, B],
        ]) {
          v.x = f.x + (v.x - f.x) * end;
          v.y = f.y + (v.y - f.y) * end;
        }
        for (const v of [A, B, C, C, B, D]) {
          paintVertices.push(v.x / 10, 0.022, v.y / 10);
          colors.push(c.r, c.g, c.b);
        }
      }
      for (const s of [-1, 1]) {
        stripe(1.3 * s, 2.7 * s, "#ffd370");
        stripe(56 * s, 57.4 * s, "#fff5dc", 0.46);
        stripe(118 * s, 119.6 * s, "#fff4d7");
        stripe(122 * s, 129 * s, i % 2 ? "#fe6646" : "#ffe6c8");
      }
    }
  }
  const paint = new T.BufferGeometry();
  paint.setAttribute("position", new T.Float32BufferAttribute(paintVertices, 3));
  paint.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  roadPaint.side = T.DoubleSide;
  scene.add(new T.Mesh(paint, roadPaint));
  for (const j of junctions)
    for (let i = -5; i <= 5; i++)
      for (const s of [-1, 1])
        put(j.x / 10 + i * 1.82, 0.036, j.y / 10 + s * 10.7, 0.8, 0.022, 2, "#efe5cd");
  return { tar, roadPaint };
}

function placard(scene, x, y, z, w, h, draw, angle = 0) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = Math.round((1024 * h) / w);
  const ctx = c.getContext("2d");
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const board = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
  board.position.set(x, y, z);
  board.rotation.y = angle;
  scene.add(board);
  draw(ctx, c.width, c.height, () => (map.needsUpdate = true));
}
export function logoBoard(scene, id, x, y, z, w, angle = 0) {
  placard(
    scene,
    x,
    y,
    z,
    w,
    w * 0.36,
    (c, W, H, refresh) => {
      c.fillStyle = "#fffaf1";
      c.fillRect(0, 0, W, H);
      const logo = new Image();
      logo.onload = () => {
        const scale = Math.min((W - 120) / logo.width, (H - 64) / logo.height);
        const w = logo.width * scale,
          h = logo.height * scale;
        c.drawImage(logo, (W - w) / 2, (H - h) / 2, w, h);
        refresh();
      };
      logo.src = new URL("brands/" + id + ".svg", document.baseURI).href;
    },
    angle,
  );
}

export function campus(scene, { put, strip, drum, litPane }) {
  const stone = "#efd7ad",
    shadow = "#af866a",
    tile = "#b04f2e",
    window = "#344056";
  const X = 460,
    Z = 47;
  for (const s of [-1, 1]) {
    const x = X + s * 27;
    put(x, 6, Z, 24, 12, 26, stone);
    put(x, 12.3, Z, 25, 0.75, 27, shadow);
    for (let j = 0; j < 5; j++) put(x, 12.9 + j * 0.48, Z, 24 - j * 1.9, 0.56, 26 - j * 2.8, tile);
    for (let i = -4; i <= 4; i++)
      for (let j = 0; j < 3; j++) {
        const wx = x + i * 2.44, wy = 2.4 + j * 3.64;
        put(wx, wy, Z + 13.05, 1.13, 2.32, 0.18, window);
        if ((i * i + j * 7 + s * i) % 5 < 2) litPane(wx, wy, Z + 13.16, 1.02, 2.1, 0.03);
        put(wx, wy + 0.43, Z + 13.2, 1.13, 0.09, 0.08, shadow);
        put(x + i * 2.44, 1.18 + j * 3.64, Z + 13.12, 1.53, 0.17, 0.36, shadow);
      }
  }
  put(X, 8, Z, 32, 16, 31, stone);
  for (let i = -5; i <= 5; i++) {
    put(X + i * 2.55, 6, Z + 15.6, 1.95, 10, 0.3, window);
    drum(X + i * 2.55, 7, Z + 17, 0.95, 13, 0.95, stone);
    for (const height of [1.97, 12.62]) {
      drum(X + i * 2.55, height, Z + 17, 1.38, 0.42, 1.38, stone);
      put(X + i * 2.55, height + 0.24, Z + 17, 1.56, 0.14, 1.56, shadow);
    }
  }
  put(X, 14, Z + 16, 33, 2.2, 5, stone);
  put(X, 15.5, Z + 16, 34, 0.6, 5.6, shadow);
  for (let i = 0; i < 6; i++)
    put(X, 0.16 + i * 0.28, Z + 18.5 - i * 0.46, 34 - i * 0.7, 0.32, 7 - i * 0.8, stone);
  put(X, 32, Z, 14, 39, 14, stone);
  for (const side of [-1, 1])
    for (let j = -2; j <= 2; j++) {
      put(X + j * 2.25, 30, Z + side * 7.03, 1.1, 26, 0.22, window);
      put(X + side * 7.03, 30, Z + j * 2.25, 0.22, 26, 1.1, window);
    }
  for (let floor = 0; floor < 9; floor++) {
    const y = 18.5 + floor * 2.7;
    for (let bay = -2; bay <= 2; bay++) {
      const x = X + bay * 2.25;
      put(x, y - 1.13, Z + 7.16, 1.22, 0.38, 0.18, shadow);
      if ((floor * 3 + bay * bay + bay) % 7 < 2) litPane(x, y, Z + 7.16, 0.92, 1.82, 0.05);
    }
  }
  for (const side of [-1, 1]) {
    litPane(X, 56, Z + 6.46 * side, 12.9, 5.9, 0.04);
    litPane(X + 6.46 * side, 56, Z, 0.04, 5.9, 12.9);
    for (let i = 0; i < 3; i++) {
      const x = X + side * (19 + i * 6);
      put(x, 0.45, 65, 5.75, 0.88, 2.8, shadow);
      put(x, 1.05, 65, 5.46, 0.69, 2.54, "#3c6445");
      drum(x, 1.69, 65, 0.15, 1.4, 0.15, "#413c40");
      litPane(x, 2.43, 65, 0.42, 0.63, 0.42);
      put(x, 2.83, 65, 0.65, 0.15, 0.65, "#352c28");
    }
  }
  for (const y of [17, 41.6, 43, 51.5, 53, 59]) put(X, y, Z, 15.6, 0.76, 15.6, shadow);
  put(X, 55.9, Z, 12.9, 6.2, 12.9, window);
  for (let i = -3; i <= 3; i++)
    for (const s of [-1, 1]) {
      put(X + i * 2, 56, Z + 6.5 * s, 1.1, 6.4, 0.85, stone);
      put(X + 6.5 * s, 56, Z + i * 2, 0.85, 6.4, 1.1, stone);
    }
  for (let j = 0; j < 7; j++) put(X, 60 + j * 0.57, Z, 14 - j * 1.85, 0.62, 14 - j * 1.85, tile);
  strip(X, 65, Z, 0.18, 4, 0.18, "#f1b456");
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    placard(
      scene,
      X + 7.08 * Math.sin(a),
      47.2,
      Z + 7.08 * Math.cos(a),
      6.5,
      6.5,
      (c, W, H) => {
        c.fillStyle = stone;
        c.fillRect(0, 0, W, H);
        c.translate(512, 512);
        c.beginPath();
        c.arc(0, 0, 456, 0, 2 * Math.PI);
        c.fillStyle = "#fff3c5";
        c.fill();
        c.lineWidth = 42;
        c.strokeStyle = "#af7925";
        c.stroke();
        c.fillStyle = "#272533";
        for (let i = 0; i < 12; i++) {
          c.fillRect(-14, -410, 28, 87);
          c.rotate(Math.PI / 6);
        }
        c.rotate(-1);
        c.fillRect(-20, -260, 40, 278);
        c.rotate(2);
        c.fillRect(-13, -350, 26, 356);
      },
      a,
    );
  }
  logoBoard(scene, "ut", X, 8, 66, 16);
  for (let j = 0; j < 3; j++) {
    const x = X + (j - 1) * 36;
    placard(scene, x, 3.1, 70, [15, 18, 21][j], j === 1 ? 3.2 : 2.45, (c, W, H) => {
      c.fillStyle = "#b64d0a";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "white";
      c.textAlign = "center";
      c.font = "bold 68px Arial";
      c.fillText(["ECONOMICS", "DATA SCIENCE", "COMPUTATIONAL ENGINEERING"][j], W / 2, H * 0.65, W - 80);
    });
    put(x, 1, 69.8, 14, 2.1, 0.65, stone);
  }
}

export function waterfront(scene, { put, strip, drum }, hdr) {
  const x = lake.x / 10,
    z = lake.y / 10;
  drum(x, -0.02, z, 140, 0.18, 104, "#c6af83");
  const water = lakeView(scene, x, z, hdr);
  for (let j = 0; j < 36; j++)
    put(x, 0.42, 396 - j * 0.53, j > 28 ? 13 : 5, 0.43, 0.5, j % 3 ? "#a67856" : "#ce9963");
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
      drum(x + s * 2.25, 1.05, 396 - i * 3.46, 0.31, 2.05, 0.31, "#764936");
      strip(x + s * 2.25, 2.1, 396 - i * 3.46, 0.32, 0.17, 0.32, "#ffe3a4");
      if (i < 5) put(x + s * 2.25, 1.5, 394.3 - i * 3.46, 0.09, 0.08, 3.5, "#eac091");
    }
  return water;
}

export function stadiumDetails(scene, ax, az, { put, strip, drum }) {
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = ax + 36 * s,
        z = az + 23 * t;
      put(x, 10, z, 7, 20, 8, "#37465c");
      for (let i = 0; i < 6; i++) strip(x, 3 + i * 3, z, 7.15, 0.34, 8.2, i % 2 ? "#75e2ff" : "#f4fafb");
      put(x, 21, z, 9, 1.45, 10, "#d8e4ef");
      strip(x, 22.1, z, 8, 0.68, 9, "#ffedc6");
    }
    for (let i = 0; i < 16; i++) {
      const x = ax - 37.5 + i * 5,
        y = 18 + 6 * Math.sin((i * Math.PI) / 15);
      put(x, y, az + 19 * s, 5.5, 0.82, 1.5, "#e8e9e8");
      put(x, (y + 14) / 2, az + 19 * s, 0.25, y - 14, 0.32, "#97acc4");
    }
    put(ax + 21 * s, 14, az, 31, 1, 53, "#a1adbb");
    for (let i = -6; i <= 6; i++) put(ax + 21 * s, 14.7, az + i * 4, 31.7, 0.49, 0.51, "#f0ede4");
    strip(ax + 6 * s, 14.5, az, 0.55, 0.38, 52, "#9bedff");
  }
  for (let i = -6; i <= 6; i++) {
    const x = ax + i * 5;
    put(x, 4, az + 30, 3.9, 8, 1.8, "#193653");
    strip(x, 7.9, az + 31, 3.9, 0.4, 0.4, i % 2 ? "#51e1fb" : "#ff8ba2");
    put(x, 0.18, az + 34, 4.9, 0.36, 6, "#9fa8b5");
  }
  placard(scene, ax, 11.5, az + 32, 43, 6.5, (c, w, h) => {
    c.fillStyle = "#0c233a";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "white";
    c.font = "bold 100px Arial";
    c.fillText("nrg", 44, 101);
    ["#31b6e6", "#f34289", "#ffb128", "#53bc89"].forEach((color, i) => {
      c.fillStyle = color;
      c.fillRect(217 + i * 20, 21, 13, 45 + 15 * i);
    });
    c.fillStyle = "#fff";
    c.font = "bold 74px Arial";
    c.fillText("S T A D I U M", 335, 105, 620);
  });
}

// Original bronze figure, with the ball and fingertips over the rim.
export function dunk(scene, x, z) {
  const group = new T.Group();
  scene.add(group);
  group.position.set(x, 0.62, z);
  group.rotation.y = -0.08;
  const bronze = new T.MeshStandardMaterial({ color: 0xc18147, metalness: 0.68, roughness: 0.33 });
  const kit = new T.MeshStandardMaterial({ color: 0x45302b, metalness: 0.52, roughness: 0.43 });
  const ball = new T.MeshStandardMaterial({ color: 0xf07122 });
  function part(geo, mat, pos) {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(...pos);
    group.add(mesh);
    return mesh;
  }
  function limb(a, b, r, s = r, m = bronze) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      axis = B.clone().sub(A);
    const piece = part(new T.CylinderGeometry(s, r, axis.length(), 10), m, A.lerp(B, 0.5).toArray());
    piece.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
  }
  function sphere(p, r, m = bronze) {
    return part(new T.SphereGeometry(r, 16, 12), m, p);
  }
  const hip = [-0.25, 2.7, 0],
    shoulder = [0.26, 4.23, 0];
  limb(hip, shoulder, 0.46, 0.68, kit);
  sphere(hip, 0.48, kit);
  limb(shoulder, [0.41, 4.72, 0], 0.24);
  sphere([0.48, 4.99, 0], 0.39).scale.y = 1.18;
  for (const [knee, ankle, side] of [
    [[0.95, 2.82, 0.42], [0.12, 1.65, 0.54], 1],
    [[-1.32, 1.52, -0.36], [-2.55, 1.23, -0.4], -1],
  ]) {
    const joint = [-0.25, 2.7, side * 0.23];
    limb(joint, knee, 0.36, 0.255, kit);
    sphere(knee, 0.24);
    limb(knee, ankle, 0.23, 0.115);
    sphere(ankle, 0.21, kit).scale.set(1.86, 0.77, 1);
  }
  for (const [elbow, hand, side] of [
    [[1.16, 5.3, 0.38], [2.04, 6.04, 0.32], 1],
    [[-0.99, 3.79, -0.52], [-1.98, 3.18, -0.68], -1],
  ]) {
    const joint = [0.21, 4.19, side * 0.44];
    sphere(joint, 0.25);
    limb(joint, elbow, 0.23, 0.17);
    sphere(elbow, 0.17);
    limb(elbow, hand, 0.17, 0.105);
    sphere(hand, 0.16);
  }
  sphere([2.29, 6.12, 0.3], 0.43, ball);
  for (let i = 0; i < 3; i++)
    part(new T.TorusGeometry(0.432, 0.014, 5, 36), kit, [2.29, 6.12, 0.3]).rotation.y = i * 1.05;
  part(new T.TorusGeometry(0.62, 0.055, 8, 36), ball, [2.35, 5.51, 0.3]).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    limb(
      [2.35 + 0.61 * Math.cos(a), 5.51, 0.3 + 0.61 * Math.sin(a)],
      [2.35 + 0.36 * Math.cos(a + 0.45), 4.8, 0.3 + 0.36 * Math.sin(a + 0.45)],
      0.018,
    );
  }
  limb([3.8, 0, 0.3], [3.8, 6, 0.3], 0.14, 0.14, kit);
  part(new T.BoxGeometry(0.16, 2.1, 3.2), kit, [3.18, 6.25, 0.3]);
  limb([3.8, 5.55, 0.3], [2.9, 5.55, 0.3], 0.11);
  limb([-0.85, 0, -0.3], [-1.31, 1.6, -0.36], 0.21, 0.1, kit);
}

// Two open portals, a painted pit box, paired service walls and overhead lights.
export function pitBuilding(scene, { put, strip, drum }, pit) {
  const x = pit.x / 10,
    z = pit.y / 10,
    L = pit.halfLength / 10,
    W = pit.wall / 10;
  const slate = "#20293a",
    steel = "#414e62",
    white = "#fffcdf",
    red = "#ff4c2f",
    mint = "#56f2dd";
  put(x, 10, z, L * 2 + 0.8, 0.8, W * 2 + 1.5, slate);
  put(x, 0.037, z, L * 2, 0.05, W * 2, "#474f5b");
  for (const side of [-1, 1]) {
    const wall = z + side * W;
    put(x, 5, wall, L * 2, 10, 0.8, slate);
    for (let j = -3; j <= 3; j++) {
      const a = x + j * 4;
      put(a, 4.5, wall - side * 0.42, 3.78, 8.8, 0.2, steel);
      strip(a, 6, wall - side * 0.55, 3.68, 0.26, 0.12, red);
      put(a, 1.2, wall - side * 1.05, 3.65, 2.4, 1.35, "#162136");
      for (let k = 0; k < 4; k++)
        put(a, 0.38 + k * 0.5, wall - side * 1.76, 3.45, 0.38, 0.07, "#ce3629");
      strip(a, 9.49, z + side * 4, 2.95, 0.14, 6, white);
    }
    for (const s of [-1, 1]) {
      const door = x + s * L;
      put(door, 4.9, z + side * (W - 0.2), 1.4, 9.8, 2.2, steel);
      strip(door + s * 0.74, 4.3, z + side * (W - 0.85), 0.14, 8.6, 0.35, mint);
      strip(door, 4.3, z + side * (W - 1.34), 1.55, 8.6, 0.12, mint);
      for (let k = 0; k < 4; k++) drum(x + s * 9, 0.46 + k * 0.83, z + side * 7, 2, 0.76, 2, "#17202e");
    }
    strip(x, 0.082, z + side * 5.4, 2 * L + 15, 0.025, 0.19, white);
    strip(x, 0.081, z + side * 5.85, 2 * L + 15, 0.022, 0.45, red);
    const gate = x + side * L;
    put(gate, 9.67, z, 1.5, 3.8, 2 * W + 1.3, slate);
    strip(gate, 7.79, z, 1.65, 0.16, 2 * W, mint);
    strip(gate, 11.58, z, 1.65, 0.18, 2 * W + 1.3, red);
    placard(
      scene,
      gate + side * 0.78,
      9.68,
      z,
      20,
      3.45,
      (c, w, h) => {
        c.fillStyle = "#101722";
        c.fillRect(0, 0, w, h);
        c.fillStyle = red;
        c.fillRect(40, 30, 18, h - 60);
        c.fillStyle = "#fff";
        c.font = "italic 900 128px Arial";
        c.fillText("GRID", 82, 135);
        c.fillStyle = mint;
        c.font = "bold 63px monospace";
        c.fillText("PIT LANE", 485, 111);
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 4; j++)
            if ((i + j) % 2 === 0) c.fillRect(865 + 30 * i, 29 + 30 * j, 30, 30);
      },
      (side * Math.PI) / 2,
    );
  }
  for (const dir of [-1, 1])
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 2; j++)
        strip(
          x + dir * (L + 1 + j * 0.84),
          0.083,
          z - 4.62 + i * 0.84,
          0.84,
          0.02,
          0.84,
          (i + j) % 2 ? white : slate,
        );
}

export function marinaEntrance(scene, { put, strip }) {
  // Incoming drivers approach from the north. Leave both carriageways clear.
  for (const x of [238, 270]) {
    put(x, 3.9, 395, 0.37, 7.8, 0.37, "#24394b");
    strip(x, 7.8, 395, 0.59, 0.3, 0.59, "#affff4");
  }
  put(254, 8, 395, 32.5, 0.45, 0.44, "#263449");
  placard(
    scene,
    254,
    8.4,
    394.6,
    25,
    4.4,
    (c, w, h) => {
      c.fillStyle = "#103343";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#75efdb";
      c.lineWidth = 6;
      c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = "#fff";
      c.font = "bold 72px Arial";
      c.fillText("TxFlood", 48, 91);
      c.fillText("↗", 888, 112);
      c.fillStyle = "#88f1e6";
      c.font = "bold 39px monospace";
      c.fillText("LAKE SHORE DRIVE    /    PIER 01", 50, 146);
    },
    Math.PI,
  );
  for (const x of [174, 183, 192, 212, 221, 230]) {
    put(x, 1.55, 396, 0.26, 3.1, 0.26, "#584536");
    strip(x, 3.22, 396, 0.53, 0.42, 0.53, "#ffecb4");
  }
}
