import * as THREE from "three";
import { finish } from "../surfaces.js";

import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Bake the swarm car into one draw, with contrasting tires and aero. */
export function createSimpleCarMesh(color = 0xe10600): THREE.Group {
  const parts: THREE.BufferGeometry[] = [];
  const paint = (geometry: THREE.BufferGeometry, tint: number) => {
    const rgb = new THREE.Color(tint);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  };
  const box = (w: number, h: number, l: number, x: number, y: number, z: number, tint: number) =>
    paint(new THREE.BoxGeometry(w, h, l).translate(x, y, z), tint);
  box(0.85, 0.28, 2, 0, 0.26, 0, color);
  box(0.48, 0.2, 0.55, 0, 0.46, -0.05, 0x111318);
  box(1.4, 0.05, 0.22, 0, 0.68, -1.15, 0xe8ecf2);
  paint(new THREE.ConeGeometry(0.22, 1.1, 6).rotateX(Math.PI / 2).translate(0, 0.22, 1.55), color);
  box(1.7, 0.04, 0.28, 0, 0.1, 2, 0xe8ecf2);
  for (const x of [-0.76, 0.76]) {
    for (const z of [-1.15, 1.2]) {
      paint(
        new THREE.CylinderGeometry(0.31, 0.31, 0.32, 8).rotateZ(Math.PI / 2).translate(x, 0.31, z),
        0x15171a,
      );
    }
  }
  const mesh = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  parts.forEach((part) => part.dispose());
  const group = new THREE.Group();
  group.add(mesh);
  group.scale.setScalar(1.05);
  return group;
}

/** Authentic open-wheel F1 silhouette — pointed nose, halo, multi-element aero. */
export function createF1CarMesh(color = 0xe10600, detailed = true): THREE.Group {
  if (!detailed) return createSimpleCarMesh(color);

  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.32,
    roughness: 0.21,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    reflectivity: 0.7,
  });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    ...finish("carbon"),
    color: 0x31353d,
    metalness: 0.34,
    roughness: 0.6,
    clearcoat: 0.55,
    clearcoatRoughness: 0.3,
  });
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5f7fb,
    metalness: 0.22,
    roughness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xff5123,
    roughness: 0.45,
    metalness: 0.15,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    ...finish("rubber"),
    color: 0x29292d,
    roughness: 0.97,
    metalness: 0.02,
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8ced8,
    metalness: 0.96,
    roughness: 0.14,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a121c,
    metalness: 0.1,
    roughness: 0.04,
    transparent: true,
    opacity: 0.78,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xff1a1a,
    emissive: new THREE.Color(0xff0000),
    emissiveIntensity: 2.2,
  });
  // Cross sections along the length of the car: z, half-width, floor and crown.
  function fairing(sections: number[][], material: THREE.Material, offset = 0) {
    const points: number[] = [];
    const indices: number[] = [];
    const uv: number[] = [];
    sections.forEach(([z, w, b, t], i) => {
      for (let j = 0; j < 16; j++) {
        const theta = (j * Math.PI) / 8;
        const rounded = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.56);
        points.push(
          offset + w * rounded(Math.cos(theta)),
          (b + t) / 2 + ((t - b) / 2) * rounded(Math.sin(theta)),
          z,
        );
        uv.push(j / 16, i / (sections.length - 1));
        const a = i * 16 + j,
          next = i * 16 + ((j + 1) % 16);
        if (i) indices.push(a - 16, next - 16, a, next - 16, next, a);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, material));
  }
  fairing(
    [
      [-1.65, 0.05, 0.18, 0.35],
      [-1.2, 0.23, 0.14, 0.52],
      [-0.55, 0.39, 0.1, 0.62],
      [0, 0.38, 0.1, 0.54],
      [0.55, 0.34, 0.16, 0.51],
      [1.2, 0.21, 0.21, 0.46],
      [2, 0.145, 0.13, 0.31],
      [2.48, 0.112, 0.1, 0.21],
      [2.56, 0.025, 0.12, 0.17],
    ],
    bodyMat,
  );
  fairing(
    [
      [-1.63, 0.018, 0.27, 0.31],
      [-1.32, 0.05, 0.35, 0.63],
      [-0.75, 0.115, 0.44, 0.96],
      [-0.47, 0.14, 0.45, 0.99],
      [-0.4, 0.07, 0.52, 0.89],
    ],
    bodyMat,
  );
  fairing(
    [
      [-0.4, 0.075, 0.68, 0.92],
      [-0.386, 0.01, 0.71, 0.9],
    ],
    carbonMat,
  );
  for (const side of [-1, 1]) {
    fairing(
      [
        [-1.27, 0.013, 0.17, 0.2],
        [-0.89, 0.13, 0.13, 0.35],
        [-0.35, 0.255, 0.12, 0.5],
        [0.36, 0.26, 0.15, 0.5],
        [0.52, 0.216, 0.22, 0.48],
        [0.54, 0.01, 0.29, 0.39],
      ],
      bodyMat,
      side * 0.53,
    );
    const decal = document.createElement("canvas");
    decal.width = 512;
    decal.height = 128;
    const ctx = decal.getContext("2d")!;
    ctx.font = "italic 900 104px Arial";
    ctx.fillStyle = "#fff8e8";
    ctx.textAlign = "center";
    ctx.fillText("GRID   /   01", 256, 103, 484);
    const map = new THREE.CanvasTexture(decal);
    map.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.69, 0.17),
      new THREE.MeshBasicMaterial({ map, transparent: true }),
    );
    badge.position.set(side * 0.794, 0.325, 0);
    badge.rotation.y = (side * Math.PI) / 2;
    group.add(badge);
  }
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.164, 32, 18), whiteMat);
  helmet.position.set(0, 0.67, -0.025);
  group.add(helmet);
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 14), carbonMat);
  shield.scale.set(1, 0.44, 1);
  shield.position.set(0, 0.695, 0.004);
  group.add(shield);
  // Cockpit + halo
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.7), carbonMat);
  cockpit.position.set(0, 0.52, -0.05);
  group.add(cockpit);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.028, 10, 24, Math.PI), whiteMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, 0.72, 0);
  group.add(halo);
  const haloStem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.34, 8), whiteMat);
  haloStem.position.set(0, 0.58, -0.2);
  group.add(haloStem);

  // Mirrors on stalks
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.22), carbonMat);
    stalk.position.set(side * 0.42, 0.58, 0.28);
    stalk.rotation.y = side * 0.2;
    group.add(stalk);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.08), carbonMat);
    mir.position.set(side * 0.58, 0.62, 0.38);
    group.add(mir);
  }

  // Slotted cooling outlets sit flush with the curved sidepod crown.
  const vents = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const slot = new THREE.BoxGeometry(0.225, 0.012, 0.041);
      slot.rotateY(side * 0.26);
      slot.translate(side * 0.54, 0.499, -0.29 + i * 0.073);
      vents.push(slot);
    }
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.052, 0.006), rimMat);
    mirror.position.set(side * 0.58, 0.62, 0.338);
    group.add(mirror);
  }
  group.add(new THREE.Mesh(mergeGeometries(vents), carbonMat));

  // Sidepods (undercut / bottle shape)
  for (const side of [-1, 1]) {
    const inlet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.18), carbonMat);
    inlet.position.set(side * 0.58, 0.3, 0.55);
    group.add(inlet);
    const barge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.52), carbonMat);
    barge.position.set(side * 0.82, 0.15, 0.55);
    group.add(barge);
  }

  // Front wing — 3 elements + endplates
  const fwY = 0.09;
  const fwZ = 2.35;
  group.add(makeWing(1.98, 0.035, 0.3, whiteMat, 0, fwY, fwZ));
  group.add(makeWing(1.78, 0.028, 0.16, whiteMat, 0, fwY + 0.08, fwZ - 0.12, -0.28));
  group.add(makeWing(1.55, 0.025, 0.12, whiteMat, 0, fwY + 0.14, fwZ - 0.2, -0.4));
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.42), carbonMat);
    plate.position.set(side * 0.98, 0.24, fwZ);
    group.add(plate);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.35), carbonMat);
    foot.position.set(side * 0.9, 0.06, fwZ);
    group.add(foot);
  }

  // Rear wing — DRS main + flap + beam wing
  const rwZ = -1.72;
  for (const side of [-1, 1]) {
    group.add(makeWing(0.04, 0.68, 0.17, carbonMat, side * 0.25, 0.6, rwZ + 0.12, -0.18));
    group.add(makeWing(0.08, 0.03, 0.55, bodyMat, side * 0.81, 0.15, -0.1));
  }
  group.add(makeWing(1.54, 0.17, 0.055, bodyMat, 0, 0.97, rwZ - 0.1));
  group.add(makeWing(1.55, 0.04, 0.24, whiteMat, 0, 0.95, rwZ));
  group.add(makeWing(1.4, 0.032, 0.16, whiteMat, 0, 1.06, rwZ + 0.06, 0.15));
  group.add(makeWing(1.25, 0.03, 0.18, whiteMat, 0, 0.7, rwZ));
  for (const side of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.3), carbonMat);
    end.position.set(side * 0.78, 0.88, rwZ);
    group.add(end);
  }

  const wingLabel = document.createElement("canvas");
  wingLabel.width = 768;
  wingLabel.height = 96;
  const word = wingLabel.getContext("2d")!;
  word.fillStyle = "#fff9ea";
  word.textAlign = "center";
  word.font = "italic 900 86px Arial";
  word.fillText("G  R  I  D     /     0 1", 384, 79, 721);
  const decalMap = new THREE.CanvasTexture(wingLabel);
  decalMap.colorSpace = THREE.SRGBColorSpace;
  const wingDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(1.19, 0.142),
    new THREE.MeshBasicMaterial({ map: decalMap, transparent: true, depthWrite: false }),
  );
  wingDecal.rotation.y = Math.PI;
  wingDecal.position.set(0, 0.97, rwZ - 0.131);
  group.add(wingDecal);

  // Floor + diffuser strakes
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.035, 2.6), carbonMat);
  floor.position.set(0, 0.085, 0.02);
  group.add(floor);
  for (let i = -2; i <= 2; i++) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.32), carbonMat);
    strake.position.set(i * 0.22, 0.14, -1.55);
    group.add(strake);
  }

  // Rain light
  const rain = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.05), ledMat);
  rain.position.set(0, 0.52, -1.78);
  rain.name = "brake";
  group.add(rain);

  // Wheels — wider F1 slicks + compound stripe
  // A lathed shoulder picks up narrow highlights as the tire rolls.
  const tireGeo = new THREE.LatheGeometry(
    [
      [0.181, -0.17],
      [0.22, -0.19],
      [0.3, -0.19],
      [0.331, -0.182],
      [0.351, -0.158],
      [0.355, -0.134],
      [0.355, 0.134],
      [0.351, 0.158],
      [0.331, 0.182],
      [0.3, 0.19],
      [0.22, 0.19],
      [0.181, 0.17],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    48,
  );
  const lockGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.053, 8);
  const lipGeo = new THREE.TorusGeometry(0.198, 0.009, 6, 40);
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xc48a44, metalness: 0.73, roughness: 0.22 });
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.4, 40, 1, true);
  const rotorGeo = new THREE.RingGeometry(0.047, 0.164, 48);
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x6d7075, roughness: 0.47, metalness: 0.84, side: THREE.DoubleSide,
  });
  const caliperGeo = new THREE.BoxGeometry(0.065, 0.17, 0.064);
  const channels = [];
  for (let i = 0; i < 28; i++) {
    const hole = new THREE.CircleGeometry(0.007, 6);
    hole.translate(0.135, 0, 0.001);
    hole.rotateZ(i * Math.PI / 14);
    channels.push(hole);
  }
  const channelsGeo = mergeGeometries(channels);
  const stripeGeo = new THREE.TorusGeometry(0.301, 0.012, 8, 48);
  const axles: [number, number, number][] = [
    [-0.78, 0.355, 1.25],
    [0.78, 0.355, 1.25],
    [-0.78, 0.355, -1.2],
    [0.78, 0.355, -1.2],
  ];
  const spokeGeo = new THREE.BoxGeometry(0.026, 0.019, 0.37);
  for (const [i, [x, y, z]] of axles.entries()) {
    const steeringKnuckle = new THREE.Group();
    steeringKnuckle.name = `steering-knuckle-${i}`;
    steeringKnuckle.position.set(x, y, z);
    const wheel = new THREE.Group();
    wheel.name = `wheel-spin-${i}`;
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(rimGeo, carbonMat);
    rim.rotation.z = Math.PI / 2;
    const band = new THREE.Mesh(stripeGeo, yellowMat);
    band.rotation.y = Math.PI / 2;
    band.position.x = Math.sign(x) * 0.192;
    const lip = new THREE.Mesh(lipGeo, rimMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = Math.sign(x) * 0.205;
    const lock = new THREE.Mesh(lockGeo, hubMat);
    lock.rotation.z = Math.PI / 2;
    lock.position.x = Math.sign(x) * 0.226;
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    const holes = new THREE.Mesh(channelsGeo, carbonMat);
    rotor.rotation.y = holes.rotation.y = Math.sign(x) * Math.PI / 2;
    rotor.position.x = holes.position.x = Math.sign(x) * 0.134;
    const caliper = new THREE.Mesh(caliperGeo, bodyMat);
    caliper.position.set(Math.sign(x) * 0.14, 0, -0.135);
    steeringKnuckle.add(caliper);
    wheel.add(tire, rim, band, lip, lock, rotor, holes);
    for (let spoke = 0; spoke < 5; spoke++) {
      const spokeMesh = new THREE.Mesh(spokeGeo, rimMat);
      spokeMesh.rotation.x = (spoke * Math.PI) / 5;
      spokeMesh.position.x = Math.sign(x) * 0.208;
      wheel.add(spokeMesh);
    }
    steeringKnuckle.add(wheel);
    group.add(steeringKnuckle);
  }

  // Pushrod / wishbone suspension
  const rodGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.55, 5);
  for (const z of [1.1, -1.05]) {
    for (const side of [-1, 1]) {
      const upper = new THREE.Mesh(rodGeo, carbonMat);
      upper.position.set(side * 0.4, 0.42, z);
      upper.rotation.z = side * 0.85;
      group.add(upper);
      const lower = new THREE.Mesh(rodGeo, carbonMat);
      lower.position.set(side * 0.4, 0.22, z);
      lower.rotation.z = side * 1.05;
      group.add(lower);
    }
  }

  // Exhaust tips
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.12, 8), carbonMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(side * 0.18, 0.28, -1.55);
    group.add(tip);
  }

  group.scale.setScalar(1.18);
  return group;
}

function makeWing(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (rx) m.rotation.x = rx;
  return m;
}
