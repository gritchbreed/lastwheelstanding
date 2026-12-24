import * as T from "three";
import { scene, cart, camera } from "./scene";
import { grade, heading, type Race } from "./race";

// Recycle a single draw call for cardboard strips, sparks and paint chips.
const pool = new T.InstancedMesh(
  new T.BoxGeometry(),
  new T.MeshBasicMaterial(),
  640,
);
pool.frustumCulled = false;
pool.count = 0;
scene.add(pool);
const axis = new T.Vector3(0, 0, 1),
  direction = new T.Vector3();
const chip = new T.Object3D();
const fragments = Array.from({ length: pool.instanceMatrix.count }, () => ({
  p: new T.Vector3(),
  v: new T.Vector3(),
  size: new T.Vector3(),
  color: new T.Color(),
  life: 0,
  twist: 0,
}));
let cursor = 0,
  shake = 0,
  lastBox = -10;

// World-space shock rings and a short cloud of hot dust at the point of impact.
const blast = new T.Group();
scene.add(blast);
const rings = [0xffd32c, 0xff6422].map((color) => {
  const m = new T.Mesh(
    new T.RingGeometry(0.945, 1, 64),
    new T.MeshBasicMaterial({
      color,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  blast.add(m);
  return m;
});
const puffGeo = new T.IcosahedronGeometry(1, 1);
const dust = Array.from({ length: 18 }, (_, i) => {
  const m = new T.Mesh(
    puffGeo,
    new T.MeshBasicMaterial({
      color: i % 2 ? 0x453f4c : 0xffc591,
      transparent: true,
      depthWrite: false,
    }),
  );
  blast.add(m);
  return m;
});
const flare = new T.PointLight(0xff9d27, 0, 10);
blast.add(flare);
let age = 2;
blast.visible = false;
const banner = document.getElementById("impact")!;
export function resetFx() {
  for (const f of fragments) f.life = 0;
  shake = 0;
  lastBox = -10;
  age = 2;
  blast.visible = false;
  banner.className = "";
}
export function burst(r: Race, box: boolean, title: string) {
  if (box && r.time - lastBox < 0.1) return;
  if (box) lastBox = r.time;
  const colors = box
    ? [0xffce75, 0xfff6c9, 0xb05b26, 0xe69238]
    : [0xff4224, 0xffd72a, 0xffffff, 0xff8a00, 0x243456];
  const strength = box ? 0.65 : 1;
  shake = Math.max(shake, strength);
  if (!box) {
    age = 0;
    blast.visible = true;
    blast.position.copy(cart.position);
    blast.position.y += 0.35;
    blast.rotation.x = -Math.atan(grade(r.s));
    flare.position.y = 1.3;
  }
  for (let i = 0; i < (box ? 115 : 290); i++) {
    const f = fragments[cursor++ % fragments.length];
    const a = Math.random() * Math.PI * 2,
      k = 3 + Math.random() * (box ? 12 : 20);
    f.p.copy(cart.position);
    f.p.y += box ? 1.15 : 0.6;
    f.p.z -= box ? 1.6 : 0;
    f.v.set(
      r.v * heading(r.s) + Math.cos(a) * k,
      Math.random() * (box ? 13 : 19) - 2 - grade(r.s) * r.v * 0.48,
      -r.v * 0.83 + Math.sin(a) * k,
    );
    f.size.set(
      box ? 0.08 + Math.random() * 0.14 : 0.045,
      0.034,
      0.12 + Math.random() * 0.46,
    );
    if (!box && i % 3 === 0) {
      f.size.set(0.038, 0.045, 0.5 + Math.random() * 1.35);
      f.color.setHex(0xffe46e);
    } else if (!box && i % 5 === 0) {
      f.size.set(0.26, 0.085, 0.46);
      f.color.setHex(i % 2 ? 0xe62f0c : 0x232536);
    } else f.color.setHex(colors[i % colors.length]);
    f.life = 0.45 + Math.random() * 0.57;
    f.twist = Math.random() * 19;
  }
  banner.textContent = title;
  banner.className = "";
  void banner.offsetWidth;
  banner.className = box ? "blast" : "wreck";
}
export function updateFx(dt: number) {
  age += dt;
  blast.visible = age < 0.7;
  if (blast.visible) {
    flare.intensity = 115 * Math.max(0, 1 - age * 3.8) ** 2;
    rings.forEach((ring, i) => {
      ring.scale.setScalar(0.5 + age * (18 - i * 5));
      ring.material.opacity = Math.max(0, 1 - age * 2.55);
    });
    dust.forEach((m, i) => {
      const a = i * 2.4,
        r = 1 + age * (3 + (i % 5));
      m.position.set(
        Math.cos(a) * r,
        0.25 + age * (1 + (i % 4)),
        Math.sin(a) * r,
      );
      m.scale.setScalar(0.15 + age * (1.8 + (i % 3)));
      m.material.opacity = 0.55 * Math.max(0, 1 - age / 0.7);
    });
  }
  pool.count = 0;
  for (const f of fragments) {
    if (f.life <= 0) continue;
    f.life -= dt;
    f.v.y -= 21 * dt;
    f.p.addScaledVector(f.v, dt);
    chip.position.copy(f.p);
    if (f.size.z > 0.62)
      chip.quaternion.setFromUnitVectors(axis, direction.copy(f.v).normalize());
    else chip.rotation.set(f.life * f.twist, f.twist, f.life * 14);
    chip.scale
      .copy(f.size)
      .multiplyScalar(Math.min(1, Math.max(0, f.life) * 4));
    chip.updateMatrix();
    pool.setMatrixAt(pool.count, chip.matrix);
    pool.setColorAt(pool.count++, f.color);
  }
  pool.instanceMatrix.needsUpdate = true;
  if (pool.instanceColor) pool.instanceColor.needsUpdate = true;
  shake = Math.max(0, shake - 3.4 * dt);
  if (shake > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    camera.rotateZ(0.038 * shake * Math.sin(shake * 32));
    camera.translateY(0.19 * shake * Math.cos(shake * 25));
  }
}
