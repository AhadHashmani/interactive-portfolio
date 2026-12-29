import * as T from "three";
import { optics } from "./optics.js";
import { pit } from "./network.js";
import { makeBooster, buildGarage } from "./garage.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createF1CarMesh } from "./grid/CarMesh.ts";
import { buildDistricts } from "./districts.js";

// Simulation coordinates are decimetres. Three and the rigid bodies use metres.
function contactShadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 64);
  g.addColorStop(0, "#050510ff");
  g.addColorStop(0.56, "#04030bce");
  g.addColorStop(1, "#08061600");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(3.9, 7.2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.025, 0.25);
  return mesh;
}

function lights(scene, environment) {
  scene.environment = environment;
  scene.environmentIntensity = 0.72;
  const hemi = new T.HemisphereLight(0xfff2ec, 0x9893c7, 1.4);
  const key = new T.DirectionalLight(0xffe3bf, 2.1);
  key.position.set(-36, 64, 24);
  const rim = new T.DirectionalLight(0xff8850, 3);
  rim.position.set(-3, 2, -4);
  scene.add(hemi, key, rim);
  return { hemi, key, rim };
}

export function createCity(canvas, layout) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) throw new Error("WebGL 2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  // CPU rasterizers pay for every HDR sample. Keep all effects and reduce the pixel budget.
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const software = debugInfo && /swiftshader|llvmpipe|softpipe/i.test(
    gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL),
  );
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  layout.hdr = renderer.extensions.has("EXT_color_buffer_float");
  const env = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(env, 0.06).texture;
  pmrem.dispose();
  env.dispose();
  const poster = new T.Scene(),
    world = new T.Scene();
  const studio = lights(poster, environment);
  studio.hemi.intensity = 1.04;
  studio.key.intensity = 1.65;
  studio.rim.intensity = 2.1;
  poster.environmentIntensity = 0.59;
  const daylight = lights(world, environment);
  const sun = daylight.key;
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(
    software ? 768 : layout.reducedMotion.matches || window.innerWidth < 760 ? 1024 : 1536,
  );
  Object.assign(sun.shadow.camera, { left: -64, right: 64, bottom: -64, top: 64, near: 0.5, far: 270 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00028;
  sun.shadow.normalBias = 0.065;
  sun.shadow.radius = 2;
  world.add(sun.target);
  sun.shadow.autoUpdate = false;
  let shadowX, shadowZ, shadowMode, shadowHeading;
  const composite = layout.hdr ? optics(renderer, sun) : null;
  const camera = new T.PerspectiveCamera(56, 1, 0.1, 750);
  const car = createF1CarMesh(0xff3809);
  car.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  car.add(contactShadow());
  const wheels = Array.from({ length: 4 }, (_, i) => car.getObjectByName("wheel-spin-" + i));
  const fronts = [0, 1].map((i) => car.getObjectByName("steering-knuckle-" + i));
  const brake = car.getObjectByName("brake");
  const exhaust = new T.Group();
  for (const side of [-1, 1]) {
    const jet = new T.Mesh(
      new T.ConeGeometry(0.095, 1.7, 12),
      new T.MeshBasicMaterial({
        color: new T.Color(0.45, 2.8, 4.5),
        transparent: true,
        opacity: 0.83,
        blending: T.AdditiveBlending,
      }),
    );
    jet.rotation.x = -Math.PI / 2;
    jet.position.set(0.32 * side, 0.35, -3);
    exhaust.add(jet);
  }
  const booster = makeBooster();
  car.add(exhaust, booster);
  const brakeGlow = new T.PointLight(0xff2007, 0, 3.4);
  brakeGlow.position.set(0, 0.42, -2.12);
  car.add(brakeGlow);
  let garage;
  let lastStop;
  let accelerationView = 0,
    cornerView = 0;
  let city,
    debris,
    flare,
    lastImpact = -Infinity,
    previous = 0,
    parkingBlend = 0;
  function startDrive() {
    city = buildDistricts(world, layout, daylight);
    if (layout.reducedMotion.matches) return;
    import("./grid/loadJoltDebris.ts")
      .then((m) => m.loadJoltDebris())
      .then((result) => {
        debris = result;
        world.add(debris.group);
      })
      .catch((error) => console.warn("Debris unavailable", error));
    import("./grid/EffekseerImpact.ts")
      .then((m) => m.loadEffekseerImpact(renderer))
      .then((result) => {
        flare = result;
      })
      .catch((error) => console.warn("Impact effect unavailable", error));
  }
  function impact(vehicle, nx, nz) {
    if (performance.now() - lastImpact < 450) return;
    lastImpact = performance.now();
    const x = vehicle.x / 10 + nx * 1.85,
      z = vehicle.y / 10 + nz * 1.85;
    const strength = Math.min(1, Math.abs(vehicle.speed) / 245);
    debris?.burst({ x, y: 0.08, z, nx, nz, strength, pitch: 0, yaw: 0 });
    flare?.burst(x, 0.62, z, nx, nz, strength);
  }
  function render(game, target) {
    const { width: w, height: h, car: v, camera: follow, visualTime: time } = game;
    const drivingRatio = software ? Math.min(1, Math.sqrt(500000 / (w * h))) : 1.6;
    const ratio = Math.min(game.pixelRatio, game.driving ? drivingRatio : 2);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
    }
    const dt = Math.min(0.1, Math.max(0, time - previous));
    previous = time;
    camera.aspect = w / h;
    camera.clearViewOffset();
    booster.visible = game.boostUnlocked && game.driving;
    brakeGlow.intensity = 0;
    brake.material.emissiveIntensity = 1.18;
    if (game.garage) {
      garage ??= buildGarage(environment);
      booster.visible = false;
      exhaust.visible = false;
      garage.draw(renderer, camera, car, game.garage.elapsed, camera.aspect);
      return;
    }
    if (!game.driving) {
      if (car.parent !== poster) poster.add(car);
      car.position.set(0, 0, 0);
      car.rotation.set(0, -1.05, 0);
      car.scale.setScalar(1);
      fronts.forEach((w) => (w.rotation.y = -0.13));
      exhaust.visible = false;
      const narrow = w / h < 0.92;
      const span = narrow ? 5.65 : Math.max(9.35, (w / h) * 5.55);
      camera.fov = 26;
      camera.position.set(0, 0, span / (2 * Math.tan((13 * Math.PI) / 180) * camera.aspect));
      camera.position.y = camera.position.z * 0.28;
      camera.lookAt(0, 0.39, 0);
      camera.setViewOffset(w, h, w * (narrow ? -0.055 : -0.217), h * (narrow ? -0.219 : -0.151), w, h);
      camera.updateProjectionMatrix();
      renderer.render(poster, camera);
      return;
    }
    if (!city) startDrive();
    if (car.parent !== world) world.add(car);
    const yaw = Math.PI / 2 - v.heading;
    car.scale.setScalar(1.48);
    car.position.set(v.x / 10, 0.055, v.y / 10);
    car.rotation.set(v.visualPitch, yaw, v.visualRoll, "YXZ");
    wheels.forEach((w) => (w.rotation.x += (v.speed * dt) / 5.25));
    fronts.forEach((w) => (w.rotation.y = -v.steering * 0.41));
    brake.material.emissiveIntensity = v.braking ? 9 : 1.18;
    brakeGlow.color.set(v.boosting ? 0x28dbff : 0xff2109);
    brakeGlow.intensity = v.boosting ? 5.7 : v.braking ? 3.75 : 0;
    exhaust.visible = v.boosting;
    exhaust.scale.z = 1 + 0.08 * Math.sin(time * 35);
    exhaust.position.z = (exhaust.scale.z - 1) * 2.15;
    const [back, up, fov] = { chase: [11.8, 5.45, 58], close: [8.4, 3.05, 61], wide: [17, 9, 63] }[
      game.cameraMode
    ];
    const dx = Math.cos(follow.heading),
      dz = Math.sin(follow.heading);
    const x = car.position.x,
      z = car.position.z;
    const portrait = w / h < 0.92;
    const parking = !!game.activePrompt && Math.abs(v.speed) < 16;
    if (parking) lastStop = game.activePrompt;
    const blend = layout.reducedMotion.matches ? 1 : 1 - Math.exp(-8 * Math.max(0.016, dt));
    parkingBlend += (Number(parking) - parkingBlend) * blend;
    const ease = layout.reducedMotion.matches ? 1 : 1 - Math.exp(-5 * dt);
    const rush = layout.reducedMotion.matches ? 0 : v.boosting ? 1 : v.braking ? -0.23 : 0;
    accelerationView += (rush - accelerationView) * ease;
    cornerView +=
      ((layout.reducedMotion.matches ? 0 : v.visualSteer * Math.min(1, Math.abs(v.speed) / 180)) -
        cornerView) *
      ease;
    const chase = back * (portrait ? 1.38 : 1) + accelerationView * 0.67;
    camera.position.set(x - dx * chase, up + (portrait ? 2 : 0), z - dz * chase);
    if (Math.abs(v.x - pit.x) < 420 && Math.abs(v.y - pit.y) < 130) {
      const lightwell = 1 - T.MathUtils.smoothstep(Math.abs(v.x - pit.x), 260, 420);
      camera.position.y = T.MathUtils.lerp(
        camera.position.y,
        Math.min(camera.position.y, 4.8),
        lightwell,
      );
    }
    const look = new T.Vector3(
      x + dx * 8 - dz * cornerView * 1.65,
      0.5,
      z + dz * 8 + dx * cornerView * 1.65,
    );
    camera.fov =
      fov + accelerationView * 4.3 + (layout.reducedMotion.matches ? 0 : Math.abs(v.speed) * 0.017);
    if (lastStop && parkingBlend > 0.001) {
      const p = lastStop;
      const fx = Math.cos(p.heading),
        fz = Math.sin(p.heading);
      const nx = -fz * p.side,
        nz = fx * p.side;
      const sx = p.signX / 10,
        sz = p.signY / 10;
      const range = portrait ? 35 : 23;
      const position = new T.Vector3(
        sx - nx * range - fx * 9,
        portrait ? 9 : 6,
        sz - nz * range - fz * 9,
      );
      const focus = new T.Vector3(sx - nx * 3, 3, sz - nz * 3);
      let angle = portrait ? 59 : 46;
      if (p.id === "education") {
        position.set(448, 26, portrait ? 169 : 132);
        focus.set(460, 24, 48);
        angle = portrait ? 68 : 63;
      } else if (p.id === "fifa") {
        position.set(843, 24, portrait ? 322 : 281);
        focus.set(856, 10, 203);
        angle = portrait ? 69 : 52;
      } else if (p.id === "tx-flood") {
        position.set(220, 12, portrait ? 433 : 424);
        focus.set(201, 2.6, 390);
      } else if (p.id === "scorecastml") {
        position.set(sx + 6, 5, sz + (portrait ? 32 : 23));
        focus.set(sx, 3.65, sz + 2);
      }
      camera.position.lerp(position, parkingBlend);
      look.lerp(focus, parkingBlend);
      camera.fov = T.MathUtils.lerp(camera.fov, angle, parkingBlend);
    }
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    city.update(game, target, camera);
    debris?.update(dt);
    if (
      shadowMode !== game.atmosphere ||
      shadowX !== v.x ||
      shadowZ !== v.y ||
      shadowHeading !== v.heading
    ) {
      sun.shadow.needsUpdate = true;
      shadowMode = game.atmosphere;
      shadowX = v.x;
      shadowZ = v.y;
      shadowHeading = v.heading;
    }
    if (composite) composite(world, camera, game.atmosphere);
    else renderer.render(world, camera);
    flare?.draw(renderer, camera, dt);
  }
  return { render, impact };
}
