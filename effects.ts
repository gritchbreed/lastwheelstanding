import * as T from "three";
import { course } from "./courses";
import { scene, cart, camera, lean } from "./scene";
import {
  center,
  elevation,
  surface,
  grade,
  heading,
  length,
  extra,
  type Race,
} from "./race";

const calm = matchMedia("(prefers-reduced-motion: reduce)");

// Recycle a single draw call for cardboard strips, sparks and paint chips.
const pool = new T.InstancedMesh(
  new T.BoxGeometry(),
  new T.MeshBasicMaterial(),
  1000,
);
pool.frustumCulled = false;
// Create the colour buffer now, because adding it later needs another shader.
pool.setColorAt(0, new T.Color());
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
  gravity: 21,
  bounce: false,
}));
let cursor = 0,
  shake = 0,
  kick = 0,
  lastFlash = -10,
  streaks = 0,
  grit = 0,
  dustDue = 0,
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
// Always visible, because changing the number of lights rebuilds every shader.
scene.add(flare);
let age = 2,
  glow = 0;
blast.visible = false;
const banner = document.getElementById("impact")!;
const flash = document.getElementById("flash")!;
// How hard the kart was hit in this step, from 0 to 1. A wrecked frame has no
// strength left to lose, so its impact energy is used instead.
export function severity(r: Race) {
  if (r.time - r.damageAt > 0.02) return 0;
  return Math.min(1, Math.max(r.lastDamage / 35, r.lastEnergy / 20000));
}
export function resetFx() {
  for (const f of fragments) f.life = 0;
  shake = kick = streaks = grit = dustDue = 0;
  lastFlash = -10;
  lastBox = -10;
  flash.className = "";
  age = 2;
  blast.visible = false;
  banner.className = "";
}
function next() {
  const f = fragments[cursor++ % fragments.length];
  f.gravity = 21;
  f.bounce = false;
  return f;
}
// Fragments are drawn only. They never touch the karts, crates or loose tires.
// Power runs from 0 to 1 and scales the pieces, camera shake, light and title.
export function burst(
  r: Race,
  box: boolean,
  title: string,
  power: number,
  major = false,
  origin = cart.position,
) {
  const own = origin === cart.position;
  if (box && r.time - lastBox < 0.1) return;
  if (box) lastBox = r.time;
  const neon = course.theme === "neon";
  const colors = title.startsWith("HAY")
    ? neon
      ? [0xb6ff2e, 0x8fd420, 0x1c1836, 0xd6ff8a]
      : [0xffe08a, 0xd9a83f, 0xf6d775, 0xb98a35]
    : box
      ? neon
        ? [0xff6a24, 0xfff4ff, 0x2a1233, 0xff9258]
        : [0xffce75, 0xfff6c9, 0xb05b26, 0xe69238]
      : [0xff4224, 0xffd72a, 0xffffff, 0xff8a00, 0x243456];
  if (own) shake = Math.max(shake, major ? 1.25 : 0.2 + power * 0.8);
  if (own && major && !calm.matches) {
    kick = 1;
    // Leave time between flashes when several wheels go in quick succession.
    if (r.time - lastFlash > 0.6) {
      lastFlash = r.time;
      flash.className = "";
      void flash.offsetWidth;
      flash.className = "on";
    }
  }
  if (!box && power > 0.15) {
    glow = power;
    age = 0;
    blast.visible = true;
    blast.position.copy(origin);
    blast.position.y += 0.35;
    blast.rotation.set(-Math.atan(grade(r.s)), 0, 0);
    lean(blast, r.s, r.x);
    flare.position
      .set(0, 1.3, 0)
      .applyEuler(blast.rotation)
      .add(blast.position);
  }
  const pieces = Math.round(
    (box ? 50 + power * 100 : 30 + power * 270) * (major ? 1.2 : 1),
  );
  const force = 0.5 + power * 0.5;
  for (let i = 0; i < pieces; i++) {
    const f = next();
    const a = Math.random() * Math.PI * 2,
      k = (3 + Math.random() * (box ? 12 : 20)) * force;
    f.p.copy(origin);
    f.p.y += box ? 1.15 : 0.6;
    f.p.z -= box ? 1.6 : 0;
    f.v.set(
      r.v * heading(r.s, r.route) + Math.cos(a) * k,
      Math.random() * (box ? 13 : 19) * force - 2 - grade(r.s) * r.v * 0.48,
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
  // Body panels tumble along the road for longer than the sparks.
  const panels = box ? 0 : Math.round(power * 9) + (major ? 7 : 0);
  for (let i = 0; i < panels; i++) {
    const f = next();
    f.p.copy(origin);
    f.p.y += 0.5;
    f.v.set(
      r.v * heading(r.s, r.route) + Math.random() * 14 - 7,
      4 + Math.random() * 6 - grade(r.s) * r.v * 0.7,
      -r.v * (0.6 + Math.random() * 0.35),
    );
    f.size
      .set(0.55, 0.1, 0.42)
      .multiplyScalar(0.7 + Math.random() * (major ? 1.1 : 0.6));
    f.color.setHex([0xc58a4c, 0x148786, 0xffbd19, 0xe72e24][i % 4]);
    f.life = 1 + Math.random() * 0.6;
    f.twist = 6 + Math.random() * 12;
    f.bounce = true;
  }
  if (!own || !title) return;
  banner.textContent = title.replace("HAY", course.hay);
  banner.style.setProperty("--power", String(0.8 + power * 0.45));
  banner.className = "";
  void banner.offsetWidth;
  banner.className = (box ? "blast" : "wreck") + (major ? " major" : "");
}
// Entry throws two sheets of spray. Smaller drops trail the wet tires.
export function spray(r: Race, count: number, power: number) {
  if (calm.matches) return;
  for (let i = 0; i < count; i++) {
    const f = next(),
      side = i % 2 ? 1 : -1;
    const s = r.s + Math.random() * 1.8 - 0.9;
    const x = center(s) + r.x + (side * r.spec.track) / 2;
    f.p.set(x, surface(s, x) + 0.15, -s);
    const forward = r.v * (0.2 + Math.random() * 0.6);
    f.v.set(
      heading(s) * forward + side * (1 + Math.random() * 8 * power),
      (3 + Math.random() * 11) * power - grade(s) * forward,
      -forward,
    );
    const size = (0.035 + Math.random() * 0.115) * Math.sqrt(power);
    f.size.set(size, size * 1.8, size);
    f.twist = Math.random() * 8;
    f.color.setHex(i % 3 === 0 ? 0xf4ffff : i % 3 === 1 ? 0x62cffd : 0xa0efff);
    f.life = 0.16 + power * (0.22 + Math.random() * 0.48);
  }
}

export function wetTrail(r: Race, dt: number) {
  if (!r.wet || !r.grounded || r.result || r.v < 2) return;
  const rate = r.inWater ? 240 : 24 * r.wet;
  spray(
    r,
    2 * Math.floor((dt * rate * Math.min(1, r.v / 25)) / 2 + Math.random()),
    r.inWater ? 0.57 : 0.21,
  );
}

// Wind streaks beside the road and grit from the tires while driving.
export function rush(r: Race, dt: number) {
  const speed = Math.min(1, Math.max(0, (r.v - 19) / 14));
  if (!calm.matches) streaks += dt * (speed * 150 + r.draft * 60);
  while (streaks >= 1) {
    streaks--;
    const f = next();
    const drafting = r.draft > 0 && Math.random() < 0.4 * r.draft;
    const s = Math.min(
      length + 100,
      r.s + (drafting ? 3 + Math.random() * 7 : 14 + Math.random() * 26),
    );
    // Stay outside the lanes so the next bend remains visible.
    const side = Math.random() < 0.5 ? -1 : 1;
    const x =
      center(s, r.route) +
      (drafting
        ? r.pose.across + side * (1.6 + Math.random())
        : side * (5.8 + Math.random() * 3.4 + (r.route ? 0 : extra(s))));
    f.p.set(x, surface(s, x) + 0.7 + Math.random() * (drafting ? 1 : 4.2), -s);
    f.v.set(-heading(s, r.route), grade(s), 1).multiplyScalar(8 + speed * 10);
    f.size.set(0.045, 0.045, 1.4 + speed * 2.6);
    f.color.setHex(drafting ? 0x80f5ff : 0xfff8df);
    f.life = drafting ? 0.24 : 0.55;
    f.gravity = 0;
  }
  const loose = r.offRoad;
  if (r.grounded && r.v > 9 && !r.inWater)
    grit += dt * Math.min(1, r.v / 28) * (loose ? 150 : 28);
  while (grit >= 1) {
    grit--;
    const f = next();
    const side = Math.random() < 0.5 ? -1 : 1;
    const s = r.s - r.spec.wheelbase / 2;
    const x = center(s, r.route) + r.x + (side * r.spec.track) / 2;
    f.p.set(x, surface(s, x) + 0.12, -s);
    f.v.set(
      side * Math.random() * 2.4,
      1 + Math.random() * 2.6 - grade(s) * r.v * 0.6,
      -r.v * 0.6,
    );
    f.size.setScalar(0.05 + Math.random() * (loose ? 0.16 : 0.08));
    f.color.setHex(
      loose && course.theme !== "neon"
        ? course.theme === "canyon"
          ? 0xc4703f
          : 0xdca865
        : 0x9b8d80,
    );
    f.life = 0.25 + Math.random() * 0.25;
    f.twist = 9;
    f.gravity = 12;
  }
}
// Dust from the wheels of a kart losing its speed on a climb.
export function labour(r: Race, effort: number, dt: number) {
  dustDue += dt * effort * 70;
  while (dustDue >= 1) {
    dustDue--;
    const f = next();
    const side = Math.random() < 0.5 ? -1 : 1;
    const s = r.s - r.spec.wheelbase / 2;
    const x = center(s, r.route) + r.x + (side * r.spec.track) / 2;
    f.p.set(x, surface(s, x) + 0.15, -s);
    f.v.set(
      side * (0.4 + Math.random() * 1.8),
      0.8 + Math.random() * 1.8,
      1 + Math.random() * 2.5,
    );
    f.size.setScalar(0.1 + Math.random() * 0.2);
    f.color.setHex(course.theme === "canyon" ? 0xe0a070 : 0xcbb79c);
    f.life = 0.4 + Math.random() * 0.45;
    f.twist = 4;
    f.gravity = 1.5;
  }
}
export function updateFx(dt: number) {
  age += dt;
  blast.visible = age < 0.7;
  flare.intensity = 150 * glow * Math.max(0, 1 - age * 3.8) ** 2;
  if (blast.visible) {
    rings.forEach((ring, i) => {
      ring.scale.setScalar(0.5 + age * (18 - i * 5) * (0.4 + glow * 0.8));
      ring.material.opacity = glow * Math.max(0, 1 - age * 2.55);
    });
    dust.forEach((m, i) => {
      const a = i * 2.4,
        r = 1 + age * (3 + (i % 5));
      m.position.set(
        Math.cos(a) * r,
        0.25 + age * (1 + (i % 4)),
        Math.sin(a) * r,
      );
      m.scale.setScalar((0.15 + age * (1.8 + (i % 3))) * (0.4 + glow * 0.7));
      m.material.opacity = (0.2 + glow * 0.4) * Math.max(0, 1 - age / 0.7);
    });
  }
  pool.count = 0;
  for (const f of fragments) {
    if (f.life <= 0) continue;
    f.life -= dt;
    f.v.y -= f.gravity * dt;
    f.p.addScaledVector(f.v, dt);
    if (f.bounce) {
      const floor = surface(Math.min(length + 140, -f.p.z), f.p.x) + 0.08;
      if (f.p.y < floor) {
        f.p.y = floor;
        // Reflect relative to the slope so the panel keeps rolling downhill.
        const slope = grade(Math.min(length + 140, -f.p.z)) * f.v.z;
        f.v.y = slope + Math.max(0, slope - f.v.y) * 0.4;
      }
    }
    chip.position.copy(f.p);
    if (!f.bounce && f.size.z > 0.62)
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
  kick = Math.max(0, kick - 3 * dt);
  if (kick > 0) {
    // Widen the view for a moment. The camera itself keeps following the road.
    camera.fov += 9 * kick ** 2;
    camera.updateProjectionMatrix();
  }
  if (shake > 0 && !calm.matches) {
    camera.rotateZ(0.038 * shake * Math.sin(shake * 32));
    camera.translateY(0.19 * shake * Math.cos(shake * 25));
  }
}
