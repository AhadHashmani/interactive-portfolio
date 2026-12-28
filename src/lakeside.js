import * as T from "three";
import { Water } from "three/addons/objects/Water.js";
import { waterNormals, randomStream } from "./surfaces.js";

function sailboat(index) {
  const boat = new T.Group();
  const offwhite = new T.MeshStandardMaterial({ color: 0xfff7df, roughness: 0.64, side: T.DoubleSide });
  const sail = new T.MeshStandardMaterial({
    color: [0xef7841, 0xffefbf, 0x518ac2, 0xfffaf1][index],
    side: T.DoubleSide,
  });
  const hull = new T.Mesh(
    new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    offwhite,
  );
  hull.scale.set(1.18, 0.91, 3.8);
  hull.position.y = 0.61;
  const deck = new T.Mesh(new T.CircleGeometry(1, 24), new T.MeshStandardMaterial({ color: 0x945634 }));
  deck.scale.set(1.17, 3.77, 1);
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.62;
  const mast = new T.Mesh(new T.CylinderGeometry(0.043, 0.071, 9, 8), offwhite);
  mast.position.y = 5;
  boat.add(hull, mast, deck);
  for (const side of [-1, 1]) {
    const fabric = new T.BufferGeometry();
    fabric.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          0,
          1.15,
          side * 0.15,
          0,
          side > 0 ? 8.96 : 7.56,
          side * 0.15,
          0,
          1.26,
          side * 3.22,
          0.56,
          3,
          side * 1.16,
        ],
        3,
      ),
    );
    fabric.setIndex([0, 1, 3, 1, 2, 3, 2, 0, 3]);
    fabric.computeVertexNormals();
    boat.add(new T.Mesh(fabric, side > 0 ? sail : offwhite));
  }
  boat.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return boat;
}

export function lakeView(scene, x, z, hdr) {
  const geo = new T.CircleGeometry(1, 128);
  const water = hdr
    ? new Water(geo, {
        textureWidth: 512,
        textureHeight: 384,
        waterNormals: waterNormals(),
        waterColor: 0x137780,
        sunColor: 0xffd9ac,
        distortionScale: 5.4,
        fog: true,
        clipBias: 0.002,
      })
    : new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ color: 0x327885, normalMap: waterNormals(), roughness: 0.23 }),
      );
  water.rotation.x = -Math.PI / 2;
  water.scale.set(67, 49, 1);
  water.position.set(x, 0.105, z);
  scene.add(water);
  const uniforms = water.material.uniforms;
  if (hdr) {
    uniforms.size.value = 7.7;
    // Keep the mirror camera and clipping logic from Three's Water. The lake
    // uses a shallower edge and softer reflections than the default ocean.
    water.material.fragmentShader = water.material.fragmentShader.replace(
      "vec3 outgoingLight = albedo;",
      `
      float radius=length((worldPosition.xz-vec2(${x.toFixed(1)},${z.toFixed(1)}))/vec2(67.,49.));
      float shallows=smoothstep(.66,1.,radius);
      vec3 depthTint=waterColor*mix(.49,1.1,shallows)*(1.+surfaceNormal.z*1.2);
      float fresnel=.13+.56*pow(1.-theta,3.);
      vec3 outgoingLight=mix(depthTint,reflectionSample,fresnel)+specularLight*.65;
      outgoingLight+=vec3(.1,.13,.1)*smoothstep(.977,1.,radius);
    `,
    );
    const reflect = water.onBeforeRender;
    let last = -Infinity,
      oldMode;
    const eye = new T.Vector3();
    water.onBeforeRender = function (renderer, scene, camera, ...args) {
      const now = uniforms.time.value;
      const distance = camera.position.distanceTo(this.position);
      const moved = eye.distanceToSquared(camera.position) > 0.01;
      if (
        oldMode === scene.fog.color.getHex() &&
        now - last < (distance > 150 ? 0.45 : moved ? 0.033 : 0.15) &&
        (now !== last || !moved)
      )
        return;
      last = now;
      eye.copy(camera.position);
      oldMode = scene.fog.color.getHex();
      reflect.call(this, renderer, scene, camera, ...args);
    };
  }
  const boats = Array.from({ length: 4 }, (_, i) => {
    const boat = sailboat(i);
    scene.add(boat);
    return boat;
  });
  const rng = randomStream(553);
  const rock = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 0.94, flatShading: true }),
    380,
  );
  const dummy = new T.Object3D();
  for (let i = 0; i < 380; i++) {
    const angle = rng() * Math.PI * 2,
      r = 1 + rng() * 0.029;
    const s = 0.19 + rng() * 0.72;
    dummy.position.set(x + 67 * r * Math.cos(angle), 0.035, z + 49 * r * Math.sin(angle));
    dummy.rotation.set(rng(), rng() * 6.28, rng());
    dummy.scale.set(s, s * 0.56, s * 0.92);
    dummy.updateMatrix();
    rock.setMatrixAt(i, dummy.matrix);
    rock.setColorAt(i, new T.Color().setHSL(0.087, 0.12, 0.3 + 0.27 * rng()));
  }
  rock.receiveShadow = true;
  scene.add(rock);
  return (time, daylight, night) => {
    if (uniforms) {
      uniforms.time.value = time * 0.58;
      uniforms.sunDirection.value.subVectors(daylight.position, daylight.target.position).normalize();
      uniforms.sunColor.value.copy(daylight.color).multiplyScalar(daylight.intensity * 0.7);
      uniforms.waterColor.value.setHex(night ? 0x0a3549 : 0x0c7f90);
    }
    boats.forEach((b, i) => {
      const phase = i * 2.1 + time * 0.106;
      b.position.set(
        x - 37 + i * 22 + 3 * Math.sin(phase),
        0.15 + 0.088 * Math.sin(phase * 11),
        z - 10 + (i % 2) * 25 + Math.cos(phase) * 4,
      );
      b.rotation.set(
        0.038 * Math.sin(phase * 7),
        0.62 + i * 0.76 + 0.16 * Math.sin(phase),
        0.058 * Math.cos(phase * 9),
      );
    });
  };
}
