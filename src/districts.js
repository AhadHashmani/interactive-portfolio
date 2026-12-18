import * as T from "three";
import { createF1CarMesh } from "./grid/CarMesh.ts";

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
    lit = new T.MeshBasicMaterial();
  function put(x, y, z, w, h, d, color, angle = 0, geometry = boxGeo, material = solid) {
    object.position.set(x, y, z);
    object.rotation.set(0, angle, 0);
    object.scale.set(w, h, d);
    object.updateMatrix();
    const key = geometry.uuid + material.uuid;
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
  const sky = new T.Mesh(
    new T.SphereGeometry(520, 36, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new T.Color() },
        bottom: { value: new T.Color() },
        sun: { value: new T.Color() },
      },
      vertexShader: `varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray; uniform vec3 top,bottom,sun;
      void main(){
        vec3 n=normalize(ray);
        float r=distance(n,normalize(vec3(-1.,.185,-.27)));
        vec3 col=mix(bottom,top,smoothstep(-.05,.46,n.y));
        col+=sun*(.24*exp(-5.*r)+1.-smoothstep(.069,.071,r));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  scene.add(sky);
  scene.fog = new T.FogExp2(0xffb382, 0.0062);
  const ground = paint(256, 256, (c, w, h) => {
    c.fillStyle = "#454252";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 13000; i++) {
      c.fillStyle = random() > 0.5 ? "#fbd4b317" : "#15152636";
      c.fillRect(random() * w, random() * h, 1 + random() * 1.5, 1);
    }
  });
  ground.wrapS = ground.wrapT = T.RepeatWrapping;
  ground.repeat.set(36, 36);
  const road = new T.Mesh(new T.PlaneGeometry(380, 380), new T.MeshLambertMaterial({ map: ground }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(148, 0, 99);
  scene.add(road);
  // Plazas between the intersecting roads. Leave the road surface continuous at junctions.
  for (const [x, z, w, d] of [
    [49, 26, 132, 90],
    [222, 26, 160, 90],
    [49, 164, 132, 133],
    [222, 169, 160, 80],
  ]) {
    put(x, 0.04, z, w, 0.08, d, "#bd9d82");
    put(x, 0.083, z, w - 7, 0.04, d - 7, "#768066");
  }
  const intersections = [
    [128.7, 84.15],
    [128.7, 115.5],
  ];
  for (const r of layout.roads) {
    const alongX = r.y1 === r.y2;
    const length = Math.hypot(r.x2 - r.x1, r.y2 - r.y1) / 10;
    const line = (u, v, a, b, color, y = 0.026) =>
      strip(
        r.x1 / 10 + (alongX ? u : v),
        y,
        r.y1 / 10 + (alongX ? v : u),
        alongX ? a : b,
        0.018,
        alongX ? b : a,
        color,
      );
    for (let u = 1; u < length; u += 2) {
      const x = r.x1 / 10 + (alongX ? u : 0),
        z = r.y1 / 10 + (alongX ? 0 : u);
      if (intersections.some(([a, b]) => Math.hypot(x - a, z - b) < 14)) continue;
      for (const side of [-1, 1]) {
        line(u, side * 0.2, 2.01, 0.12, "#ffbc5a");
        line(u, side * 11.9, 2.01, 0.14, "#ffefd5");
        line(u, side * 12.58, 2.01, 0.69, u % 4 === 1 ? "#fa633e" : "#ffefd5");
        if (u % 6 === 1) line(u, side * 5.6, 2.45, 0.13, "#fff4dc");
      }
    }
  }
  for (const [x, z] of intersections)
    for (let i = -5; i <= 5; i++)
      for (const side of [-1, 1]) {
        strip(x + side * 12.3, 0.041, z + i * 1.87, 2, 0.018, 0.83, "#e6d6bd");
        strip(x + i * 1.87, 0.041, z + side * 12.3, 0.83, 0.018, 2, "#e6d6bd");
      }
  // Individually scaled glass and terracotta buildings, colonnades and stepped roofs.
  const panes = paint(512, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#8893a7");
    g.addColorStop(0.55, "#495370");
    g.addColorStop(1, "#282c40");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32)
      for (let y = 0; y < h; y += 64) {
        c.fillStyle = random() < 0.18 ? "#ffc289" : "#202b433b";
        c.fillRect(x + 2, y + 3, 28, 52);
        c.fillStyle = "#1d2339";
        c.fillRect(x, y, 3, 64);
        c.fillRect(x, y + 55, 32, 9);
      }
  });
  const glass = new T.MeshLambertMaterial({ map: panes });
  function building(x, z, w, h, d, color, i) {
    put(x, h / 2, z, w, h, d, i % 2 ? "#d1b29b" : "#9da7bb", 0, boxGeo, glass);
    const floors = Math.max(2, Math.floor(h / 4));
    for (let j = 0; j <= floors; j++)
      put(x, (j * h) / floors + 0.25, z, w + 0.65, 0.45, d + 0.65, color);
    for (const side of [-1, 1])
      for (const t of [-0.48, -0.19, 0.19, 0.48]) {
        put(x + t * w, h / 2, z + (side * d) / 2, 0.51, h, 0.65, color);
        put(x + (side * w) / 2, h / 2, z + t * d, 0.65, h, 0.51, color);
      }
    put(x, h + 0.85, z, w * 0.73, 1.35, d * 0.7, "#4d4856");
    put(x, h + 1.7, z, w * 0.76, 0.36, d * 0.73, color);
    if (i % 3 === 1) {
      put(x, h + 3.3, z, w * 0.59, 3, d * 0.62, "#69728b", 0, boxGeo, glass);
      strip(x, h + 4.9, z, w * 0.62, 0.21, d * 0.65, "#ffc588");
    }
    put(x, 3, z, w + 1.7, 0.29, d + 1.7, "#4b3e4a");
  }
  layout.buildings.forEach(({ x, y, w, d, h, color }, i) =>
    building((x + w / 2) / 10, (y + d / 2) / 10, w / 10, h / 10, d / 10, color, i),
  );
  for (let i = 0; i < 110; i++) {
    const a = i * 2.4,
      r = 201 + random() * 49;
    const x = 148 + Math.cos(a) * r,
      z = 99 + Math.sin(a) * r,
      h = 16 + random() ** 2 * 68,
      b = 9 + random() * 16;
    put(x, h / 2, z, b, h, b, i % 3 ? "#81839b" : "#e09589", 0, boxGeo, glass);
    put(x, h + 1, z, b * 0.71, 2, b * 0.71, "#645872");
    if (i % 3 === 0) put(x, h + 5, z, 0.22, 10, 0.22, "#483c58");
  }
  for (const { x, y, radius, variant } of layout.trees) {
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
    drum(a + 0.5, 0.135, b + 0.5, s * 0.93, 0.025, s * 0.7, "#525447");
  }
  for (const { x, y } of layout.lamps) {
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
  for (const side of [-1, 1]) {
    put(ax + side * 14, 13.4, az, 23, 0.8, 34, "#d5d3ce");
    for (let i = -3; i <= 3; i++) put(ax + side * 14, 14, az + i * 5, 24, 0.64, 0.38, "#9095a1");
    put(ax + side * 22, 14.8, az, 1.25, 2.6, 41, "#534d5d");
    strip(ax + side * 22, 16.25, az, 1.18, 0.25, 41, "#fffbd3");
  }
  label(
    ax,
    8.6,
    az + d / 20 + 2.9,
    20,
    signTexture("NRG STADIUM", "#ffba62", "HOUSTON  /  MATCH DAY", "26", "stadium"),
  );
  const fx = layout.fountain.x / 10,
    fz = layout.fountain.y / 10;
  drum(fx, 0.42, fz, 11, 0.8, 11, "#e3c0a0");
  drum(fx, 0.86, fz, 10, 0.12, 10, "#65ccde");
  drum(fx, 2, fz, 0.9, 4, 0.9, "#e9d4ab");
  drum(fx, 3.5, fz, 4, 0.56, 4, "#68bfc9");
  for (const p of layout.districts)
    label(
      p.signX / 10,
      8,
      p.signY / 10,
      10,
      signTexture(p.shortTitle, p.color, "DISTRICT  /  " + p.number, p.number, p.id),
    );
  let gauge;
  const parcels = [];
  for (const p of layout.exhibits) {
    const x = p.x / 10,
      z = p.y / 10;
    const grid = p.visual === "formula";
    label(x, grid ? 6.8 : 5.3, z, grid ? 10 : 9, signTexture(p.title, p.color, p.kicker, p.mark, p.id));
    put(x, 2.2, z, 0.25, 4.4, 0.25, "#333341");
    drum(x, 0.24, z, grid ? 9 : 5, 0.44, grid ? 9 : 5, "#232738");
    drum(x, 0.49, z, grid ? 8.9 : 4.9, 0.095, grid ? 8.9 : 4.9, p.color);
    if (grid) {
      const showCar = createF1CarMesh(0x00c4cf);
      showCar.scale.setScalar(1.54);
      showCar.position.set(x, 0.58, z);
      showCar.rotation.y = -0.44;
      scene.add(showCar);
      drum(x, 0.56, z, 8.45, 0.05, 8.45, "#28273b");
    } else if (p.visual === "flood") {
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
      put(x, 1.7, z, 2.3, 2.3, 2.3, "#f68538", 0, crownGeo);
      for (let j = -1; j <= 1; j++) put(x + j * 0.49, 1.67, z, 0.06, 1.9, 2.09, "#382d35");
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
    "golden-hour": [0x756490, 0xffb17c, 0xffe2a1, 1.45, 1.66, 1.15],
    midday: [0x388bd2, 0xc6eeff, 0xffffff, 1.9, 2.3, 0.28],
    "blue-hour": [0x172553, 0xb6809a, 0xff996a, 0.86, 0.73, 0.61],
    night: [0x050920, 0x263056, 0x202442, 0.38, 0.25, 0.32],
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
      scene.fog.color.set(bottom);
      lights.hemi.intensity = ambient;
      lights.key.intensity = key;
      lights.rim.intensity = rim;
      glass.emissiveMap = panes;
      glass.emissive.setScalar(atmosphere === "night" ? 0.54 : 0.08);
    }
    if (gauge) {
      gauge.scale.y = game.txFloodScenario === "higher" ? 2.2 : 0.85;
      gauge.position.y = 0.75 + gauge.scale.y / 2;
    }
    parcels.forEach((parcel, i) => {
      parcel.position.z = parcel.userData.origin + ((i * 1.4 + game.visualTime * 0.9) % 4.2) - 2.1;
    });
    sky.position.copy(camera.position);
    const view = new T.Vector3();
    camera.getWorldDirection(view);
    for (const board of labels) {
      const delta = object.position.subVectors(board.position, camera.position);
      board.visible = delta.dot(view) > 8 && delta.length() < 94;
      board.rotation.y = Math.atan2(-delta.x, -delta.z);
    }
    bay.visible = !!target;
    if (target) {
      bay.position.set(target.x / 10, 0.09, target.y / 10);
      bay.rotation.y = target.parkingRoad?.x1 === target.parkingRoad?.x2 ? Math.PI / 2 : 0;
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
