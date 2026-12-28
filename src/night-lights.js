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
  const beam = new T.Mesh(plane, mat.clone());
  beam.material.color.setHex(0xc9e6ff);
  beam.scale.set(9, 1, 19);
  scene.add(beam, pools);
  return ({ car, atmosphere }) => {
    const intensity = atmosphere === "night" ? 0.31 : atmosphere === "blue-hour" ? 0.15 : 0;
    pools.visible = beam.visible = !!intensity;
    mat.opacity = intensity;
    beam.material.opacity = intensity * 0.64;
    beam.position.set(
      car.x / 10 + Math.cos(car.heading) * 10,
      0.087,
      car.y / 10 + Math.sin(car.heading) * 10,
    );
    beam.rotation.y = Math.PI / 2 - car.heading;
  };
}
