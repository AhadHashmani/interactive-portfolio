import * as T from "three";

const smooth = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
const metal = new T.MeshStandardMaterial({ color: 0x343c4b, metalness: 0.63, roughness: 0.32 });
const dark = new T.MeshStandardMaterial({ color: 0x151b27, roughness: 0.58 });
const suit = new T.MeshStandardMaterial({ color: 0xe94117, roughness: 0.48 });
const ivory = new T.MeshStandardMaterial({ color: 0xf8ede0 });
const cyan = new T.MeshBasicMaterial({ color: 0x53eff2 });
const white = new T.MeshBasicMaterial({ color: 0xffefde });
const orange = new T.MeshBasicMaterial({ color: 0xff4824 });
function add(g, geo, mat, x, y, z) {
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}
function box(g, mat, x, y, z, w, h, d) {
  return add(g, new T.BoxGeometry(w, h, d), mat, x, y, z);
}
function cylinder(g, mat, x, y, z, r, h) {
  return add(g, new T.CylinderGeometry(r, r, h, 32), mat, x, y, z);
}
function joint(g, mat, x, y, z, r) {
  return add(g, new T.SphereGeometry(r, 18, 12), mat, x, y, z);
}
function limb(g, mat, r) {
  const part = cylinder(g, mat, 0, 0, 0, r, 1),
    up = new T.Vector3(0, 1, 0);
  return (a, b) => {
    const direction = b.clone().sub(a);
    part.position.copy(a).lerp(b, 0.5);
    part.scale.y = direction.length();
    part.quaternion.setFromUnitVectors(up, direction.normalize());
  };
}
export function makeBooster() {
  const booster = new T.Group();
  box(booster, metal, 0, 0, 0, 0.96, 0.2, 0.26);
  for (const side of [-1, 1]) {
    const x = side * 0.32;
    for (const [z, r, h, material] of [
      [0, 0.19, 0.5, metal],
      [-0.17, 0.198, 0.05, cyan],
      [-0.265, 0.158, 0.054, dark],
      [-0.299, 0.115, 0.018, cyan],
    ]) {
      cylinder(booster, material, x, 0, z, r, h).rotation.x = Math.PI / 2;
    }
    add(booster, new T.TorusGeometry(0.17, 0.025, 8, 28), ivory, x, 0, -0.28);
  }
  booster.position.set(0, 0.35, -1.9);
  return booster;
}

export function buildGarage(environment) {
  const scene = new T.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.62;
  scene.background = new T.Color(0x0c111c);
  scene.add(new T.HemisphereLight(0xf9f5ee, 0x949fc2, 1.5));
  const spot = new T.DirectionalLight(0xffead4, 2.1);
  spot.position.set(2, 6, -3);
  scene.add(spot);
  const fill = new T.PointLight(0x57d9ff, 24, 15);
  fill.position.set(-2.5, 3.1, 2.4);
  scene.add(fill);
  box(scene, dark, 0, -0.23, 0, 30, 0.35, 40);
  box(scene, metal, 0, 3, 6, 17, 6, 0.3);
  box(scene, dark, 0, 6, 0, 17, 0.24, 14);
  for (const side of [-1, 1]) {
    box(scene, metal, side * 7.2, 3, 0, 0.25, 6, 13);
    for (let i = -3; i < 4; i++) {
      box(scene, dark, side * 7, 2.9, i * 1.9, 0.4, 5.9, 0.18);
      box(scene, white, side * 3.8, 5.8, i * 1.9, 5, 0.06, 0.18);
      box(scene, metal, side * 5.7, 0.8, i * 1.6, 1.6, 1.6, 1.51);
      for (let j = 0; j < 4; j++)
        box(scene, suit, side * 4.86, 0.3 + j * 0.35, i * 1.6, 0.08, 0.26, 1.45);
    }
    box(scene, cyan, side * 3.85, 0.015, 0, 0.045, 0.02, 23);
    box(scene, orange, side * 6.8, 3.3, 0, 0.042, 0.1, 13);
    for (let k = 0; k < 4; k++) cylinder(scene, dark, side * 4.15, 0.23 + 0.44 * k, 3.7, 0.64, 0.41);
    box(scene, metal, side * 5, 3, -6, 2.2, 6, 0.7);
    box(scene, white, side * 3.83, 2.9, -6, 0.085, 5.8, 0.2);
  }
  const shutter = box(scene, metal, 0, 3, -6, 8, 6, 0.22);
  for (let j = -6; j < 7; j++)
    box(shutter, j === -5 ? orange : dark, 0, j * 0.44, -0.14, 8, 0.046, 0.07);
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#111923";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = "#ff4825";
  ctx.fillRect(42, 46, 18, 160);
  ctx.fillStyle = "#fbf6ea";
  ctx.font = "italic 900 163px Arial";
  ctx.fillText("GRID", 99, 182);
  ctx.fillStyle = "#74e5e1";
  ctx.font = "bold 54px monospace";
  ctx.fillText("PIT   /   01", 596, 150);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  const board = add(
    scene,
    new T.PlaneGeometry(8, 2),
    new T.MeshBasicMaterial({ map: texture }),
    0,
    3.35,
    5.78,
  );
  board.rotation.y = Math.PI;
  cylinder(scene, metal, 0, 0.025, 0, 3.49, 0.16);
  for (const r of [3.29, 3.44])
    add(scene, new T.TorusGeometry(r, 0.022, 6, 96), r > 3.3 ? cyan : white, 0, 0.12, 0).rotation.x =
      Math.PI / 2;
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    box(
      scene,
      i % 4 ? ivory : orange,
      Math.sin(a) * 3.15,
      0.115,
      Math.cos(a) * 3.15,
      0.033,
      0.02,
      0.16,
    ).rotation.y = a;
  }
  const tech = new T.Group();
  scene.add(tech);
  const torso = new T.Group();
  tech.add(torso);
  box(torso, suit, 0, 0.32, 0, 0.49, 0.66, 0.34);
  box(torso, dark, 0, 0.08, 0, 0.51, 0.1, 0.36);
  box(torso, ivory, 0, 0.48, 0, 0.51, 0.083, 0.36);
  joint(torso, ivory, 0, 0.86, 0, 0.237).scale.y = 1.11;
  joint(torso, dark, 0, 0.868, 0.079, 0.218).scale.set(1, 0.56, 1);
  box(torso, orange, 0, 1.092, 0, 0.087, 0.041, 0.175);
  const legs = [],
    arms = [];
  for (const side of [-1, 1]) {
    legs.push({
      side,
      thigh: limb(tech, suit, 0.118),
      shin: limb(tech, dark, 0.102),
      shoe: box(tech, dark, 0, 0, 0, 0.21, 0.125, 0.37),
    });
    arms.push({
      side,
      upper: limb(scene, suit, 0.092),
      fore: limb(scene, ivory, 0.075),
      glove: joint(scene, dark, 0, 0, 0, 0.091),
    });
  }
  const part = makeBooster();
  scene.add(part);
  const flash = new T.PointLight(0x52edff, 0, 3.7);
  flash.position.set(0, 0.65, -2.4);
  scene.add(flash);
  function draw(renderer, camera, car, t, aspect) {
    if (car.parent !== scene) scene.add(car);
    car.scale.setScalar(1);
    const entry = smooth(t, 0.25, 1.55);
    car.position.set(0, 0.137, -8.8 * (1 - entry));
    for (let i = 0; i < 4; i++) car.getObjectByName("wheel-spin-" + i).rotation.x = entry * 25;
    car.rotation.set(0, Math.PI * 2 * smooth(t, 1.55, 3.65), 0);
    shutter.position.y = 3 + 6.4 * smooth(t, 0, 1);
    const arrival = smooth(t, 0, 1.9),
      close = smooth(t, 3, 4.95);
    const portrait = aspect < 0.94;
    camera.fov = portrait ? 58 : 43;
    camera.position.set(
      -2.6 * arrival - 0.57 * close,
      2.32 + 0.84 * arrival - 1.48 * close,
      -14 + arrival * (portrait ? 2.8 : 6.6) + close * (portrait ? 2.8 : 2),
    );
    camera.lookAt(0, 0.82, car.position.z - 1.68 * close);
    camera.updateProjectionMatrix();
    const walk = smooth(t, 2.9, 4.42),
      kneel = smooth(t, 4.13, 4.94) - smooth(t, 5.79, 6.6),
      fit = smooth(t, 4.6, 5.48),
      release = smooth(t, 5.58, 6.38);
    tech.position.set(4.6 - 3.84 * walk + 0.86 * release, 0.12, -2.79);
    tech.rotation.y = -1.35 + 0.62 * walk;
    const height = 0.86 - 0.39 * kneel;
    torso.position.y = height;
    torso.rotation.x = 0.45 * kneel;
    const stride = 0.2 * Math.sin(t * 14) * Math.sin(Math.PI * walk);
    for (const { side, shoe, thigh, shin } of legs) {
      const ankle = new T.Vector3(
        side * 0.15,
        0.1 + Math.max(0, stride * side) * 0.4,
        stride * side - 0.18 * kneel,
      );
      const knee = new T.Vector3(side * 0.16, height * 0.53, 0.06 + 0.3 * kneel + stride * side * 0.5);
      shoe.position.copy(ankle);
      thigh(new T.Vector3(side * 0.14, height, 0), knee);
      shin(knee, ankle);
    }
    part.position.set(
      (tech.position.x - 0.5) * (1 - fit),
      1.21 - 0.72 * kneel * (1 - fit) - 0.72 * fit,
      -2.49 + 0.59 * fit,
    );
    tech.updateMatrixWorld(true);
    for (const { side, upper, fore, glove } of arms) {
      const shoulder = torso.localToWorld(new T.Vector3(side * 0.26, 0.54, 0));
      const hand = part.position.clone().add(new T.Vector3(0.27 * side, 0, -0.12));
      hand.lerp(tech.localToWorld(new T.Vector3(side * 0.33, height - 0.04, 0.22)), release);
      const elbow = shoulder.clone().lerp(hand, 0.51);
      elbow.y -= 0.18;
      elbow.z -= 0.13;
      upper(shoulder, elbow);
      fore(elbow, hand);
      glove.position.copy(hand);
    }
    flash.intensity = 10 * Math.exp(-((t - 5.53) ** 2) / 0.033);
    renderer.render(scene, camera);
  }
  return { draw };
}
