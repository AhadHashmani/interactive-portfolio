import * as T from "three";

// Ground pools use one instanced draw instead of a separate light per lamp.
export function nightLights(scene, lamps) {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d");
  const fade = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  fade.addColorStop(0, "#fff");
  fade.addColorStop(0.34, "#ffffff96");
  fade.addColorStop(0.77, "#ffffff22");
  fade.addColorStop(1, "#ffffff00");
  g.fillStyle = fade;
  g.fillRect(0, 0, 96, 96);
  const glow = new T.CanvasTexture(c);
  const mat = new T.MeshBasicMaterial({
    map: glow,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    color: 0xffc583,
  });
  const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pools = new T.InstancedMesh(plane, mat, lamps.length);
  const obj = new T.Object3D();
  for (const [i, [x, z, r]] of lamps.entries()) {
    obj.position.set(x, 0.065, z);
    obj.scale.set(r, 1, r);
    obj.updateMatrix();
    pools.setMatrixAt(i, obj.matrix);
  }
  // Camera-facing halos share one draw call. Depth testing hides lights behind buildings.
  const points = new T.BufferGeometry().setFromPoints(
    lamps.filter(([, , r]) => r === 19).map(([x, z]) => new T.Vector3(x, 7.81, z)),
  );
  const halos = new T.Points(
    points,
    new T.PointsMaterial({
      map: glow,
      size: 4.4,
      color: 0xffbb69,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  // One moving cone illuminates actual road normals, trackside walls and the garage.
  const headlight = new T.SpotLight(0xcde6ff, 0, 47, 0.42, 0.67, 1.45);
  scene.add(halos, pools, headlight, headlight.target);
  return ({ car, atmosphere }) => {
    const strength = atmosphere === "night" ? 1 : atmosphere === "blue-hour" ? 0.46 : 0;
    headlight.visible = halos.visible = pools.visible = strength > 0;
    mat.opacity = strength * 0.21;
    halos.material.opacity = strength * 0.94;
    headlight.intensity = strength * 320;
    if (!strength) return;
    const x = car.x / 10,
      z = car.y / 10;
    headlight.position.set(x + Math.cos(car.heading) * 3.8, 1.05, z + Math.sin(car.heading) * 3.8);
    const aim = car.heading + car.steering * 0.1;
    headlight.target.position.set(x + Math.cos(aim) * 21, 0, z + Math.sin(aim) * 21);
  };
}
