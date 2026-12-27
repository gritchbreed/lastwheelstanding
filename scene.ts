import {
  print,
  timber,
  cardboard,
  straw,
  tape,
  plate,
  cpuPlate,
  freight,
  warning,
  wing,
  enamel,
  decal,
  paint,
  inkEdge,
  banner,
} from "./materials";
import * as T from "three";
import type { Fan } from "./crowd";
import { course } from "./courses";
import { canyonLand, dusk } from "./canyon";
import { caseSkin, foamSkin, neonCity, night } from "./neon";
import {
  turns,
  banks,
  bankAt,
  pipe,
  pipeAt,
  pipeHalf,
  curl,
  isBank,
  isGentle,
  bumps,
  outside,
  reach,
  rise,
  crossSlope,
  cushionAt,
  center,
  ground,
  length,
  boxes,
  rampSide,
  ramps,
  fork,
  spread,
  apron,
  startLine,
  roadStart,
  lanes,
  type Route,
  grade,
  heading,
  elevation,
} from "./race";
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(60, 1, 0.1, 340);
const neon = course.theme === "neon",
  canyon = course.theme === "canyon";
scene.background = new T.Color(neon ? night.sky : canyon ? dusk.sky : 0x83d5df);
scene.fog = neon
  ? new T.Fog(night.fog, 55, 215)
  : canyon
    ? new T.Fog(dusk.fog, 60, 225)
    : new T.Fog(0xffe2ab, 42, 184);
scene.add(
  neon
    ? new T.HemisphereLight(0xd9d2ff, 0x8a5fb8, 1.9)
    : canyon
      ? new T.HemisphereLight(0xffeedd, 0xb98a86, 1.75)
      : new T.HemisphereLight(0xfffcf4, 0xb6b5cd, 1.85),
);
export const sun = new T.DirectionalLight(
  neon ? 0xffd6f2 : canyon ? 0xffd29c : 0xfff2db,
  neon ? 1.7 : 2.15,
);
sun.position.set(45, 80, 28);
scene.add(sun, sun.target);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -15,
  right: 15,
  top: 17,
  bottom: -17,
  near: 1,
  far: 90,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.024;
sun.shadow.bias = -0.0002;

const cube = new T.BoxGeometry(),
  cone = new T.ConeGeometry(1, 1, 7),
  ball = new T.IcosahedronGeometry(1, 1),
  wheel = new T.CylinderGeometry(1, 1, 1, 32);
const ink = 0x192137,
  red = 0xdf3a22,
  yellow = 0xffbd09,
  white = 0xfff9df;
// Yellow and blue are left out, because they show whose fans have been won.
const colors = neon
  ? [0xc22a78, 0x6f5aa8, 0x1c9a90, 0x3b3364, white, 0x7fae2e]
  : [red, 0xb9a58c, 0x148886, 0x256157, white, 0xd66545];
export function part(
  parent: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  g: T.BufferGeometry = cube,
) {
  const m = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ color: c, flatShading: true }),
  );
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}
// Signs with the same text and colours share one texture.
const prints = new Map<string, T.CanvasTexture>();
function lettering(str: string, bg: string, fg: string) {
  const key = [str, bg, fg].join();
  const saved = prints.get(key);
  if (saved) return saved;
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 256;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.font = "italic 1000 195px Arial";
  ctx.fillText(str, 512, 199, 975);
  const map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  prints.set(key, map);
  return map;
}
function sign(
  parent: T.Object3D,
  str: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bg: string,
  fg: string,
) {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: lettering(str, bg, fg) }),
  );
  m.position.set(x, y, z);
  parent.add(m);
}
let seed = 71;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// Scenery is placed relative to this line. The fork swaps it for each route.
let line = (s: number) => center(s);
// Tilt an object standing on the road's grade to match a bank.
const level = new T.Vector3(),
  normal = new T.Vector3(),
  tiltBy = new T.Quaternion();
export function lean(o: T.Object3D, s: number, x: number) {
  if (bankAt(s) === undefined) return;
  const across = crossSlope(s, x);
  // Height along the world's z axis, where the centre line moves sideways.
  const along =
    rise(s + 0.5, x) - rise(s - 0.5, x) - across * heading(s) - grade(s);
  level.set(0, 1, -grade(s)).normalize();
  normal.set(-across, 1, along).normalize();
  o.quaternion.premultiply(tiltBy.setFromUnitVectors(level, normal));
}
// Geometries with a finish of their own. All others are plainly painted.
const finishes = new Map<T.BufferGeometry, T.Material>();
const batches = new Map<T.BufferGeometry, [T.Matrix4, T.Color][]>();
function prop(
  c: number,
  s: number,
  x: number,
  y: number,
  w: number,
  h: number,
  d: number,
  g: T.BufferGeometry = cube,
  tilt = 0,
) {
  const m = new T.Object3D();
  // Low items beside a bank lean with it. Posts and flags stay upright.
  const angle = y < 2.5 && Math.abs(x) < 7.9 ? Math.atan(crossSlope(s, x)) : 0;
  m.position.set(
    line(s) + x - Math.sin(angle) * y,
    elevation(s) + rise(s, x) + Math.cos(angle) * y,
    -s,
  );
  m.scale.set(w, h, d);
  m.rotation.z = tilt + angle;
  // Barriers follow the start hill, which is too steep for level pieces.
  if (s < 0 && y < 2.5 && Math.abs(x) < 8) {
    m.rotation.x = -Math.atan(grade(s));
    m.scale.z *= Math.hypot(1, grade(s));
  }
  m.updateMatrix();
  if (!batches.has(g)) batches.set(g, []);
  batches.get(g)!.push([m.matrix, new T.Color(c)]);
}
// Spectators, for crowd.ts. New ones wait here until their mesh exists.
export const fans: Fan[] = [];
let seats: Omit<Fan, "mesh">[] = [];
function flush(parent: T.Object3D = scene) {
  batches.forEach((arr, g) => {
    const finish = finishes.get(g);
    const mesh = new T.InstancedMesh(
      g,
      finish ?? new T.MeshLambertMaterial(),
      arr.length,
    );
    arr.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = mesh.receiveShadow = !finish;
    parent.add(mesh);
    if (g === cube) for (const seat of seats) fans.push({ ...seat, mesh });
  });
  seats = [];
  batches.clear();
}
const verts: number[] = [],
  cols: number[] = [];
// Glowing lines on the road ignore the light.
const glowVerts: number[] = [],
  glowCols: number[] = [];
function strip(
  a: number,
  b: number,
  l: number,
  r: number,
  h: number,
  c: number,
  dh = 0,
  glow = false,
) {
  const points = glow ? glowVerts : verts,
    tints = glow ? glowCols : cols;
  const col = new T.Color(c);
  const cuts = [l, r];
  // Follow the curved surface of a bank in steps of one metre.
  if (bankAt(a) !== undefined || bankAt(b) !== undefined)
    for (let x = Math.max(-19, Math.floor(l) + 1); x < Math.min(19, r); x++)
      cuts.splice(-1, 0, x);
  for (let i = 1; i < cuts.length; i++)
    for (const [s, x] of [
      [a, cuts[i - 1]],
      [a, cuts[i]],
      [b, cuts[i - 1]],
      [b, cuts[i - 1]],
      [a, cuts[i]],
      [b, cuts[i]],
    ]) {
      points.push(
        line(s) + x,
        h + elevation(s) + rise(s, x) + (s === b ? dh : 0),
        -s,
      );
      tints.push(col.r, col.g, col.b);
    }
}
// Distance from the road at which a block clears it over its whole depth.
function beside(s: number, side: number, w: number, d: number, gap: number) {
  let x = 0;
  for (let t = s - d / 2; t <= s + d / 2; t += 2)
    x = Math.max(x, gap + w / 2 + side * (line(t) - line(s)));
  return x * side;
}
const kit = {
  scene,
  cube,
  cone,
  ball,
  strip,
  prop,
  part,
  sign,
  finishes,
  rand,
  spectators,
  beside,
  line: (s: number) => line(s),
};
export type Kit = typeof kit;
const nightCity = neon ? neonCity(kit) : undefined;
// Scenery of its own. Scrap Hill is built by this file.
const city = nightCity ?? (canyon ? canyonLand(kit) : undefined);
const planks = (s: number) =>
  neon ? (s % 2 ? 0x574a96 : 0x4d4187) : s % 2 ? 0x9c7048 : 0x8a603b;
function pave(s: number, dashes = true) {
  // The start hill is built from boards.
  const color =
    s < course.apron.hold
      ? planks(s)
      : neon
        ? night.asphalt
        : canyon
          ? dusk.road
          : 0x615956;
  strip(s, s + 1, -5.6, 5.6, 0, color);
  // Planks cover the raised side of a bank.
  const bank = bankAt(s);
  if (bank !== undefined && Math.abs(s + 0.5 - bank) < 36) {
    const side = outside(bank);
    strip(s, s + 1, side > 0 ? 1 : -5.6, side > 0 ? 5.6 : -1, 0.014, planks(s));
  }
  if (dashes && s % 6 < 3)
    strip(s, s + 1, -0.065, 0.065, 0.018, white, 0, neon);
}
// The wide road at the start. Each side is drawn along its own line.
function widen(s: number) {
  for (const side of [-1, 1]) {
    line = (p) => center(p) + side * apron(p);
    pave(s, false);
    roadside(s, side);
    if (!neon && s < course.apron.hold) {
      prop(s % 2 ? red : white, s, side * 7, 0.72, 0.06, 0.5, 1);
      if (s % 4 === 0) prop(0x75432c, s, side * 8.15, 1.6, 0.26, 3.6, 0.26);
    }
  }
  line = (p) => center(p);
  pave(s);
}
function land(s: number) {
  if (city) city.ground(s);
  else
    strip(
      s,
      s + 1,
      -160,
      160,
      -0.08,
      Math.floor(s / 9) % 2 ? 0xb6bd55 : 0xa7b655,
    );
}
for (let s = -16; s < length + 100; s++) {
  land(s);
  if (apron(s)) {
    widen(s);
    if (s % 80 === 0) flush();
    continue;
  }
  if (s >= fork.start && s < fork.end) {
    divide(s);
    if (s % 80 === 0) flush();
    continue;
  }
  pave(s);
  const bend = turns.find(
    (t) => !isBank(t) && !isGentle(t) && t - s > 20 && t - s <= 55,
  );
  if (bend && (bend - s) % 8 === 0) {
    for (const d of [-1, 1])
      strip(
        s,
        s + 0.35,
        Math.min(5.35 * d, 3.6 * d),
        Math.max(5.35 * d, 3.6 * d),
        0.024,
        neon ? night.lime : 0xffbd21,
        0,
        neon,
      );
  }
  for (const side of [-1, 1]) roadside(s, side);
  if (s % 80 === 0) flush();
}
flush();
// Keep each overhead span separate so it can be hidden behind the kart.
export const overhead: { s: number; group: T.Group }[] = [];
for (let s = 20; s < length + 100; s += 72) {
  if (s >= fork.start && s < fork.end) continue;
  if (s > pipe.start - 12 && s < pipe.end + 4) continue;
  const group = new T.Group();
  scene.add(group);
  overhead.push({ s, group });
  if (city) {
    city.arch(s);
    flush(group);
    continue;
  }
  const wide = 1 + apron(s) / 7.81;
  for (const d of [-1, 1]) prop(ink, s, d * 7.81 * wide, 3.2, 0.09, 6.4, 0.09);
  for (let i = -14; i <= 14; i++) {
    const y = 5.25 + i * i * 0.005;
    prop(
      ink,
      s,
      i * 0.54 * wide,
      y,
      0.58 * wide,
      0.035,
      0.045,
      cube,
      i * 0.019,
    );
    prop(
      [0xffc327, 0xe83c19, 0x007974, white][(i + 14) % 4],
      s,
      i * 0.54 * wide,
      y - 0.33,
      0.245,
      0.66,
      0.035,
      cone,
      Math.PI + i * 0.019,
    );
  }
  flush(group);
}
function roadside(s: number, side: number) {
  if (city) return city.roadside(s, side);
  const x = side * 6.7;
  strip(s, s + 1, x - 1.1, x + 1.1, -0.02, 0xdca865);
  strip(
    s,
    s + 1,
    x - 1.18 * side - 0.085,
    x - 1.18 * side + 0.085,
    0.03,
    white,
  );
  strip(
    s,
    s + 1,
    x - 0.8 * side - 0.37,
    x - 0.8 * side + 0.37,
    0.02,
    Math.floor(s / 2) % 2 ? red : white,
  );

  const fence = side * 7.95;
  prop(0x697787, s, fence, 0.84, 0.075, 1.8, 0.075);
  prop(0xc3c9ca, s, fence, 1.54, 0.09, 0.08, 1.21);
  prop(s % 2 ? 0xcf902f : 0xe4ae51, s, side * 7.49, 0.39, 0.92, 0.98, 1.06);
  for (const k of [-0.31, 0.31])
    prop(0x885429, s + k, side * 7.49, 0.39 + k * 0.22, 0.95, 1.01, 0.044);
  for (let k = 0; k < 9; k++)
    prop(
      k % 2 ? 0xffd677 : 0xb58039,
      s + rand() - 0.5,
      side * 7.018,
      0.1 + rand() * 0.72,
      0.035,
      0.025,
      0.22,
    );
  const turn = turns.find((t) => Math.abs(t - s) <= reach(t));
  if (turn !== undefined && s % 4 === 0) {
    // Stand further back on a bank, where karts pass close to the edge.
    const x = side * (isBank(turn) && side === outside(turn) ? 8.05 : 7.25);
    prop(ink, s, x, 1.48, 1.25, 1.18, 0.12);
    for (const d of [-1, 1])
      prop(
        yellow,
        s - 0.09,
        x,
        1.48 + d * 0.195,
        0.68,
        0.21,
        0.16,
        cube,
        d * outside(turn) * 0.61,
      );
  }
  if (s % 4 === 0) {
    const t = 10 + rand() * 10;
    prop(0x75432c, s, t * side, 1, 0.5, 3, 0.5);
    const size = 1.3 + rand() * 2;
    prop(
      rand() > 0.5 ? 0x1b6256 : 0x22715a,
      s,
      t * side,
      2.4,
      size,
      size * 2.3,
      size,
      cone,
    );
    prop(
      0x619d53,
      s,
      t * side,
      2.4 + size * 0.8,
      size * 0.75,
      size * 1.9,
      size * 0.75,
      cone,
    );
    prop(
      0x829d4c,
      s,
      side * (24 + rand() * 28),
      -1,
      12,
      3 + rand() * 13,
      12,
      ball,
    );
  }
  spectators(s, side);
  if (s % 14 === 0) {
    prop(ink, s, side * 7.95, 2.1, 0.09, 4.3, 0.09);
    prop(s % 28 ? yellow : red, s, side * 7.95, 3.52, 0.85, 1.95, 0.12);
    prop(white, s, side * 7.95, 3.55, 0.68, 0.22, 0.14, cube, 0.5);
  }
}
function spectators(s: number, side: number, rows = 2) {
  for (let row = 0; row < (s % 21 < 15 ? rows : 1); row++) {
    const px = side * (8.5 + row * 0.85 + rand() * 0.45),
      h = rand() * 0.35 + row * 0.28,
      c = colors[Math.floor(rand() * 6)];
    prop(ink, s, px, 0.4, 0.42, 0.85, 0.32);
    // The next cubes are the clothes: body, hat and two arms.
    seats.push({ s, index: batches.get(cube)!.length });
    prop(c, s, px, 1 + h, 0.55, 0.75, 0.4);
    prop(
      [0xffbe8b, 0xa65936, 0xe49865][Math.floor(rand() * 3)],
      s,
      px,
      1.56 + h,
      0.23,
      0.26,
      0.22,
      ball,
    );
    prop(c, s, px, 1.79 + h, 0.51, 0.14, 0.5);
    for (const d of [-1, 1])
      prop(
        c,
        s,
        px + d * 0.37,
        1.32 + h,
        0.15,
        0.68,
        0.18,
        cube,
        -d * (0.18 + rand() * 1.6),
      );
  }
}
// Kerb and bales between the routes, without a fence or crowd.
function island(s: number, side: number) {
  if (city) return city.island(s, side);
  strip(
    s,
    s + 1,
    side > 0 ? 5.6 : -7.4,
    side > 0 ? 7.4 : -5.6,
    -0.02,
    0xdca865,
  );
  strip(
    s,
    s + 1,
    side * 5.9 - 0.37,
    side * 5.9 + 0.37,
    0.02,
    Math.floor(s / 2) % 2 ? red : white,
  );
  prop(s % 2 ? 0xcf902f : 0xe4ae51, s, side * 7.49, 0.39, 0.92, 0.98, 1.06);
  for (const k of [-0.31, 0.31])
    prop(0x885429, s + k, side * 7.49, 0.39 + k * 0.22, 0.95, 1.01, 0.044);
}
function divide(s: number) {
  const gap = spread(s);
  for (const route of [-1, 1] as Route[]) {
    line = (p) => center(p, route);
    pave(s, gap > 5);
    roadside(s, route);
    if (gap > 7.9) island(s, -route);
  }
  line = (p) => center(p);
  if (gap <= 7.5) pave(s, gap < 0.6);
  // Trees fill the island once it is wide enough.
  if (gap > 13.5 && s % 5 === 0) {
    const x = (rand() - 0.5) * 5,
      size = 1.1 + rand() * 1.1;
    if (city) return city.palm(s, x);
    prop(0x75432c, s, x, 0.8, 0.4, 2, 0.4);
    prop(0x22715a, s, x, 2.2, size, size * 2.2, size, cone);
    prop(
      0x619d53,
      s,
      x,
      2.2 + size * 0.8,
      size * 0.75,
      size * 1.8,
      size * 0.75,
      cone,
    );
  }
  // A striped barrier marks the point where the road divides and meets.
  if (gap > 6.6 && gap <= 7.9)
    for (let k = 0; k < 3; k++)
      prop(
        k % 2 ? white : neon ? night.pink : red,
        s,
        0,
        0.25 + k * 0.45,
        0.55 + (gap - 6.6) * 0.8,
        0.45,
        0.95,
        city?.glow,
      );
}

for (const r of [...ramps, fork.ramp]) {
  line = (s) => center(s, r === fork.ramp ? -1 : 0);
  const side = rampSide(r),
    mid = side * 3.4,
    left = mid - 3.4,
    right = mid + 3.4;
  city?.rampSign(r - 9, side);
  for (let j = 0; j < 9; j++) {
    const a = r - 9 + j,
      h = ground(a, side, r === fork.ramp ? -1 : 0);
    strip(a, a + 1, left, right, h + 0.03, neon ? 0x4b3f8f : 0xe6d7c1, 0.245);
    for (let k = 0; k < 3; k++) {
      const q = a + k / 3;
      for (let i = -1; i < 9; i++) {
        const l = left + i * 0.78 + ((k + j) % 2) * 0.39;
        if (l >= right || l + 0.74 <= left) continue;
        strip(
          q,
          q + 0.303,
          Math.max(left, l),
          Math.min(right, l + 0.74),
          ground(q, side, r === fork.ramp ? -1 : 0) + 0.043,
          neon
            ? rand() > 0.5
              ? 0x7a62e0
              : 0x6d55d1
            : rand() > 0.5
              ? 0xba593d
              : 0xa64629,
          0.303 * 0.245,
        );
      }
    }
    for (const edge of [left, right]) {
      const x = edge === left ? edge + 0.14 : edge - 0.14;
      strip(
        a,
        a + 1,
        x - 0.14,
        x + 0.14,
        h + 0.06,
        neon ? night.pink : j % 2 ? ink : yellow,
        0.245,
        neon,
      );

      for (const [t, z] of [
        [a, 0],
        [a + 1, 0],
        [a, h + 0.04],
        [a, h + 0.04],
        [a + 1, 0],
        [a + 1, h + 0.285],
      ]) {
        verts.push(line(t) + edge, z + elevation(t), -t);
        if (neon) cols.push(0.12, 0.07, 0.36);
        else cols.push(0.28, 0.08, 0.025);
      }
    }
  }
  for (const d of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const a = r - 14 + i * 0.2,
        x = mid + d * (12 - i) * 0.14;
      strip(
        a,
        a + 0.23,
        x - 0.32,
        x + 0.32,
        0.04,
        neon ? night.pink : yellow,
        0,
        neon,
      );
    }
  }
}
line = (s) => center(s);
if (city && "landmarks" in city) {
  city.landmarks();
  flush();
}
// Painted arrows sweep along the raised side of each bank.
for (const t of banks) {
  const side = outside(t);
  for (let s = t - 36; s < t + 34; s += 6)
    for (let i = 0; i < 24; i++) {
      // Narrow steps form one smooth arrow pointing downhill.
      const from = side * (1.6 + i * 0.15),
        to = from + side * 0.15,
        ahead = 1.8 - Math.abs(i - 11.5) * 0.15;
      strip(
        s + ahead,
        s + ahead + 1.1,
        Math.min(from, to),
        Math.max(from, to),
        0.026,
        neon ? night.lime : yellow,
        0,
        neon,
      );
    }
}
for (let s = bumps.start; s < bumps.end; s += 0.5)
  strip(
    s,
    s + 0.5,
    -5.6,
    5.6,
    ground(s) + 0.04,
    neon ? 0xa3b6b8 : 0xba8664,
    ground(s + 0.5) - ground(s),
  );
// Frame and lettering of the signs across the road.
const frame = (mesh: T.Mesh, map: T.Texture) =>
  neon ? mesh : paint(mesh, map);
const board = neon ? ["#17142e", "#ff5fae"] : ["#df3a22", "#fff9df"];
{
  const gantry = new T.Group();
  overhead.push({ s: fork.start, group: gantry });
  gantry.position.set(center(fork.start), elevation(fork.start), -fork.start);
  scene.add(gantry);
  for (const side of [-1, 1])
    frame(part(gantry, ink, side * 7.6, 3, 0, 0.45, 6, 0.45), timber);
  frame(part(gantry, ink, 0, 5.9, -0.1, 15.6, 0.3, 0.4), warning);
  sign(gantry, "◀ JUMP", -3.75, 5.05, 0.16, 6.9, 1.6, board[0], board[1]);
  sign(
    gantry,
    "SLALOM ▶",
    3.75,
    5.05,
    0.16,
    6.9,
    1.6,
    neon ? "#17142e" : "#057bc9",
    neon ? "#2ff3e0" : "#fff9df",
  );
  const s = fork.split + 9;
  const nose = new T.Group();
  nose.position.set(center(s), elevation(s), -s);
  scene.add(nose);
  sign(
    nose,
    "◀  ▶",
    0,
    2.3,
    0.1,
    3.4,
    1.3,
    neon ? "#b6ff2e" : "#ffbd09",
    "#192137",
  );
  for (const d of [-1, 1])
    frame(part(nose, ink, d * 1.4, 1.2, 0, 0.16, 2.6, 0.16), timber);
}
{
  // The pipe is one sheet of planks, bent by the same function as the physics.
  const points: number[] = [],
    tints: number[] = [];
  const around = 56,
    step = 0.5;
  for (let s = pipe.start; s < pipe.end; s += step)
    for (let i = 0; i < around; i++) {
      const u = (i + 0.5) / around - 0.5;
      const hoop = (s - pipe.start) % 8 < 1;
      const color = new T.Color(
        hoop
          ? Math.floor((s - pipe.start) / 8) % 2
            ? neon
              ? night.pink
              : canyon
                ? dusk.rust
                : 0xe83c19
            : neon
              ? night.cyan
              : canyon
                ? dusk.ink
                : 0x00877f
          : i % 2
            ? neon
              ? 0x55747c
              : canyon
                ? 0x8d5c38
                : 0xb98350
            : neon
              ? 0x4a676f
              : canyon
                ? 0x7c4e2e
                : 0xa8733f,
      );
      // Daylight from above. The material itself is unlit.
      if (!neon || !hoop)
        color.multiplyScalar(0.72 + 0.28 * Math.cos(u * 2 * Math.PI));
      const corner = (at: number, k: number) => {
        const { across, up } = curl(
          at,
          (k / around - 0.5) * 2 * pipeHalf(at, 5.6),
        );
        return [center(at) + across, elevation(at) + up + 0.03, -at];
      };
      const [a, b, c, d] = [
        corner(s, i),
        corner(s, i + 1),
        corner(s + step, i),
        corner(s + step, i + 1),
      ];
      points.push(...a, ...b, ...c, ...c, ...b, ...d);
      for (let n = 0; n < 6; n++) tints.push(color.r, color.g, color.b);
    }
  // A yellow line each way spirals once round the wall to show the way.
  const gold = new T.Color(neon ? night.lime : yellow);
  for (const side of [-1, 1])
    for (let i = 0; i < 120; i++) {
      const corner = (n: number, edge: number) => {
        const s = pipe.start + 20 + n * 0.62;
        const { across, up, angle } = curl(
          s,
          side * ((n / 120) * 2 * Math.PI * pipe.radius + edge * 0.16),
        );
        return [
          center(s) + across - Math.sin(angle) * 0.05,
          elevation(s) + up + Math.cos(angle) * 0.05,
          -s,
        ];
      };
      const [a, b, c, d] = [
        corner(i, -1),
        corner(i, 1),
        corner(i + 1, -1),
        corner(i + 1, 1),
      ];
      points.push(...a, ...b, ...c, ...c, ...b, ...d);
      for (let n = 0; n < 6; n++) tints.push(gold.r, gold.g, gold.b);
    }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  shape.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  scene.add(
    new T.Mesh(
      shape,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
  const s = pipe.start - 3;
  const gantry = new T.Group();
  overhead.push({ s, group: gantry });
  gantry.position.set(center(s), elevation(s), -s);
  scene.add(gantry);
  for (const side of [-1, 1])
    frame(part(gantry, ink, side * 7.6, 3.6, 0, 0.45, 7.2, 0.45), timber);
  frame(part(gantry, ink, 0, 7.1, -0.1, 15.6, 0.3, 0.4), warning);
  sign(
    gantry,
    canyon ? "◀ THE SHAFT ▶" : "◀ THE PIPE ▶",
    0,
    6.2,
    0.16,
    9,
    1.6,
    board[0],
    board[1],
  );
}
// Lights above the start: red, yellow and green. Only their colours change.
const lamps = [0xff3b30, 0xffc21f, 0x4cff5a].map((c) => ({
  on: new T.Color(c),
  off: new T.Color(c).multiplyScalar(0.12),
  material: new T.MeshBasicMaterial(),
}));
// 2 shows red, 1 yellow and 0 green. Anything else turns them off.
export function signal(step: number) {
  lamps.forEach(({ on, off, material }, i) =>
    material.color.copy(i === 2 - step ? on : off),
  );
}
signal(-1);
for (const s of [startLine + 7, length]) {
  const first = s !== length,
    // The start is wider than the finish.
    wide = apron(s);
  for (let j = 0; j < 3; j++)
    for (let i = -10; i < 10; i++)
      strip(
        s + j * 0.56,
        s + (j + 1) * 0.56,
        i * 0.56,
        (i + 1) * 0.56,
        0.05,
        (i + j) % 2 ? white : ink,
      );
  const gate = new T.Group();
  overhead.push({ s, group: gate });
  gate.position.set(center(s), elevation(s), -s);
  scene.add(gate);
  if (first) {
    // One set on each side, where the karts in the middle do not hide it.
    for (const side of [-1, 1]) {
      part(gate, ink, side * 5.4, 4.5, 0.2, 4.6, 1.4, 0.3);
      lamps.forEach(({ material }, i) => {
        const x = side * 5.4 + (i - 1) * 1.4;
        part(gate, white, x, 4.5, 0.4, 0.55, 0.55, 0.2, ball).material =
          material as never;
      });
    }
  }
  if (nightCity) {
    nightCity.gate(gate, first ? "START" : "FINISH", wide);
    continue;
  }
  for (const side of [-1, 1]) {
    paint(part(gate, ink, side * (7 + wide), 3.3, 0, 0.55, 6.6, 0.58), timber);
    paint(
      part(gate, ink, side * (6.25 + wide), 4.72, 0, 0.27, 2.52, 0.32),
      timber,
    ).rotation.z = side * 0.82;
    for (let k = 0; k < 5; k++)
      part(gate, yellow, side * (7 + wide), k + 0.6, 0, 0.58, 0.45, 0.61);
  }
  paint(part(gate, ink, 0, 6.2, 0, 14.6 + 2 * wide, 1.68, 0.6), enamel);
  paint(part(gate, red, 0, 5.32, 0, 14.65 + 2 * wide, 0.18, 0.68), warning);
  decal(
    gate,
    banner(first ? "START" : "FINISH"),
    0,
    6.2,
    0.326,
    6.1,
    1.6,
    -0.018,
  );
  for (const d of [-1, 1]) {
    const brace = paint(
      part(gate, ink, d * 3.06, 6.2, 0.34, 0.23, 1.83, 0.07),
      tape,
    );
    brace.rotation.z = d * 0.17;
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 4; j++)
        if ((i + j) % 2)
          part(
            gate,
            white,
            side * (3.35 + i * 0.41),
            5.59 + j * 0.41,
            0.32,
            0.41,
            0.41,
            0.04,
          );
}
// The gate holds the front wheels, then falls forward onto the boards. It is
// only drawn, because karts cannot move before it drops.
const hinges: T.Group[] = [];
{
  const s = startLine + 1.35,
    stop = new T.Group();
  stop.position.set(center(s), elevation(s), -s);
  stop.rotation.x = -Math.atan(grade(s));
  scene.add(stop);
  lanes.forEach((x, i) => {
    const hinge = new T.Group();
    hinge.position.set(x, 0.06, 0);
    stop.add(hinge);
    hinges.push(hinge);
    const board = part(
      hinge,
      neon ? night.dark : white,
      0,
      0.42,
      0,
      4.5,
      0.78,
      0.08,
    );
    board.castShadow = true;
    const rim = part(
      hinge,
      neon ? night.lime : yellow,
      0,
      0.84,
      0,
      4.5,
      0.1,
      0.12,
    );
    if (neon)
      rim.material = new T.MeshBasicMaterial({ color: night.lime }) as never;
    else paint(rim, warning);
    sign(
      hinge,
      String(i + 1),
      0,
      0.42,
      0.05,
      3,
      0.72,
      neon ? "#17142e" : "#fff9df",
      neon ? "#2ff3e0" : "#df3a22",
    );
    // A painted box marks each place.
    const mark = (a: number, b: number, l: number, r: number) =>
      strip(
        startLine + a,
        startLine + b,
        x + l,
        x + r,
        0.02,
        neon ? night.cyan : white,
        0,
        neon,
      );
    mark(-1.9, -1.78, -1.8, 1.8);
    for (const side of [-1.8, 1.7]) mark(-1.78, 1.2, side, side + 0.1);
  });
}
// Swing the gate down by the time since it was released.
export function dropGate(time: number) {
  const angle = (Math.PI / 2) * Math.min(1, (time / 0.2) ** 2);
  for (const hinge of hinges) hinge.rotation.x = -angle;
}
// Build the hill last with random numbers of its own, so that the scenery after
// it stays as it was.
{
  const saved = seed;
  for (let s = roadStart; s < -16; s++) {
    land(s);
    widen(s);
  }
  seed = saved;
}
flush();
const geo = new T.BufferGeometry();
geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
geo.computeVertexNormals();

const noise = document.createElement("canvas");
noise.width = noise.height = 256;
const ctx = noise.getContext("2d")!;
const grain = ctx.createImageData(256, 256);
for (let i = 0; i < grain.data.length; i += 4) {
  const value = 125 + 130 * rand();
  grain.data.set([value, value, value, 255], i);
}
ctx.putImageData(grain, 0, 0);
const texture = new T.CanvasTexture(noise);
texture.wrapS = texture.wrapT = T.RepeatWrapping;
texture.anisotropy = 4;
const uv = [];
for (let i = 0; i < verts.length; i += 3)
  uv.push(verts[i] / 5, verts[i + 2] / 5);
geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
const road = new T.Mesh(
  geo,
  new T.MeshLambertMaterial({
    vertexColors: true,
    map: texture,
    side: T.DoubleSide,
  }),
);
road.receiveShadow = true;
scene.add(road);
if (neon) {
  const lines = new T.BufferGeometry();
  lines.setAttribute("position", new T.Float32BufferAttribute(glowVerts, 3));
  lines.setAttribute("color", new T.Float32BufferAttribute(glowCols, 3));
  scene.add(
    new T.Mesh(
      lines,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
}

export const crates = boxes.map(({ s, x, route, hay, level }) => {
  const g = new T.Group();
  scene.add(g);
  g.rotation.x = -Math.atan(grade(s));
  const height = hay ? 0.475 + level * 0.95 : 0.7 + level * 1.405;
  g.position.set(
    center(s, route) + x,
    elevation(s) + height * Math.cos(g.rotation.x),
    -s + height * Math.sin(g.rotation.x),
  );
  if (hay) {
    const turn = (rand() - 0.5) * 0.09;
    const bale = part(g, white, 0, 0, 0, 1.48, 0.94, 1);
    if (neon) bale.material = foamSkin;
    else paint(bale, straw);
    bale.rotation.y = turn;
    bale.castShadow = bale.receiveShadow = true;
    // The innermost bale carries an arrow towards the open side.
    if (Math.abs(x) < 1.5) {
      sign(
        g,
        hay < 0 ? "▶ ▶" : "◀ ◀",
        0,
        0.98,
        0.1,
        1.5,
        0.72,
        board[0],
        neon ? "#b6ff2e" : board[1],
      );
      part(g, ink, 0, 0.75, 0.04, 0.1, 0.7, 0.08);
    }
    return g;
  }
  if (neon) {
    const box = part(g, white, 0, 0, 0, 2, 1.4, 1.3);
    box.material = caseSkin;
    box.castShadow = box.receiveShadow = true;
    return g;
  }
  paint(part(g, white, 0, 0, 0, 2, 1.4, 1.3), cardboard);
  part(g, 0xe7bb7d, 0, 0, 0, 0.26, 1.414, 1.316);
  for (const d of [-1, 1])
    part(g, 0x99602d, 0, d * 0.565, 0.653, 1.98, 0.012, 0.012);
  sign(g, "↑↑", -0.63, 0.19, 0.66, 0.47, 0.46, "#dba868", "#482c1a");
  decal(g, freight, 0.47, -0.21, 0.663, 0.84, 0.48, level ? -0.13 : 0.08);
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
});
export const sky = new T.Group();
scene.add(sky);
if (city) city.backdrop(sky);
else
  for (let i = -6; i <= 6; i++) {
    const h = 45 + rand() * 50,
      x = i * 23;
    part(sky, 0x4a8082, x, -32, -117, 36, h, 38, cone);
    part(sky, white, x, h * 0.38 - 32, -117, 9, h * 0.25, 9.6, cone);
    for (let j = -1; j <= 1; j++)
      part(
        sky,
        0xffffff,
        x + j * 6,
        18 + Math.cos(i * 7) * 10,
        -89,
        8,
        3 + rand() * 4,
        5,
        ball,
      );
  }
export const cart = new T.Group();
scene.add(cart);
export const chassis = new T.Group();
cart.add(chassis);
const add = (
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  g: T.BufferGeometry = cube,
) => part(chassis, c, x, y, z, w, h, d, g);
export const panels: T.Object3D[] = [];
export const wheels: {
  pivot: T.Group;
  rotor: T.Group;
  front: boolean;
  side: number;
}[] = [];
const rubber = 0x161826,
  steel = 0x9caab5;
const torus = new T.TorusGeometry(0.362, 0.09, 12, 48).rotateY(Math.PI / 2);
const rim = new T.TorusGeometry(0.287, 0.027, 8, 40).rotateY(Math.PI / 2);
const axles: T.Mesh[] = [];
for (const z of [-1.06, 1.06]) {
  axles.push(part(cart, ink, 0, 0.45, z, 2.38, 0.09, 0.1));
  for (const d of [-1, 1]) {
    const pivot = new T.Group(),
      rotor = new T.Group();
    cart.add(pivot);
    pivot.add(rotor);
    pivot.position.set(d * (z < 0 ? 1.39 : 0.95), 0.452, z);
    wheels.push({ pivot, rotor, side: d, front: z < 0 });
    part(rotor, rubber, 0, 0, 0, 1.32, 1, 1, torus);
    part(rotor, steel, 0, 0, 0, 1, 1, 1, rim);
    for (let i = 0; i < 8; i++)
      part(rotor, steel, 0, 0, 0, 0.014, 0.57, 0.014).rotation.x =
        (i * Math.PI) / 8;
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9;
      part(
        rotor,
        i === 0 ? yellow : 0x303342,
        0,
        0.449 * Math.cos(a),
        0.449 * Math.sin(a),
        0.106,
        0.009,
        0.03,
      ).rotation.x = a;
    }
    part(rotor, red, 0, 0, 0, 0.09, 0.21, 0.09, wheel).rotation.z = Math.PI / 2;
    part(rotor, white, d * 0.11, 0, 0, 0.05, 0.035, 0.05, wheel).rotation.z =
      Math.PI / 2;
  }
}

// Reclaimed floorboards, packing case, exposed tub and bolted outriggers.
const wood = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => paint(add(white, x, y, z, w, h, d), timber);
const band = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => paint(add(white, x, y, z, w, h, d), tape);
inkEdge(wood(0, 0.4, 0, 1.43, 0.17, 2.76));
export const casing: T.Object3D[] = [];
const bodyWidth = 1.56;
const tail = paint(
  add(white, 0, 0.835, 1.285, bodyWidth, 0.78, 0.11),
  cardboard,
);
inkEdge(tail);
casing.push(tail);
for (const y of [0.52, 1.17]) inkEdge(wood(0, y, 1.36, 1.68, 0.12, 0.12));
const number = decal(chassis, plate, -0.03, 0.845, 1.44, 0.77, 0.51, -0.092);
tail.attach(number);
const sleeves: T.Mesh[] = [];
for (const d of [-1, 1]) {
  const x = d * (bodyWidth / 2 - 0.05);
  const rail = paint(add(white, x, 0.828, 0, 0.1, 0.77, 2.57), cardboard);
  inkEdge(rail);
  casing.push(rail);
  const trim = paint(add(white, x, 1.21, 0, 0.155, 0.125, 2.76), enamel);
  inkEdge(trim);
  for (const z of [-1.13, 0.68]) {
    band(x, 0.825, z, 0.186, 0.925, 0.19).rotation.x = z < 0 ? 0.13 : -0.1;
  }
  const brace = wood(x, 0.81, 1.38, 0.13, 0.84, 0.135);
  brace.rotation.z = d * 0.072;
  for (const y of [0.55, 1.08]) add(steel, x, y, 1.46, 0.05, 0.05, 0.035, ball);
  const plateTape = band(
    d * 0.336 - 0.026,
    1.058 - d * 0.034,
    1.453,
    0.109,
    0.185,
    0.018,
  );
  plateTape.rotation.z = -d * 0.73;
  tail.attach(plateTape);
  const mount = paint(
    add(white, d * 0.548, 0.818, 1.395, 0.156, 0.115, 0.156, wheel),
    enamel,
  );
  mount.rotation.x = Math.PI / 2;
  add(0xff341a, d * 0.548, 0.818, 1.47, 0.108, 0.063, 0.108, wheel).rotation.x =
    Math.PI / 2;
  add(0xffc077, d * 0.563, 0.85, 1.505, 0.047, 0.022, 0.023, ball);
  const graphic = decal(chassis, plate, d * 0.79, 0.84, -0.41, 0.78, 0.48);
  graphic.rotation.y = (d * Math.PI) / 2;
  rail.attach(graphic);
  const sticker = decal(chassis, freight, d * 0.79, 0.78, 0.29, 0.49, 0.29);
  sticker.rotation.y = (d * Math.PI) / 2;
  rail.attach(sticker);
  wood(0.874 * d, 0.54, 0, 0.09, 0.1, 2.21).rotation.x = 0.084;
  const support = paint(
    add(ink, d * 0.64, 1.358, 1.04, 0.085, 0.59, 0.09),
    enamel,
  );
  support.rotation.x = 0.33;
  panels.push(support);
  const wrap = band(d * 0.64, 1.345, 1.038, 0.104, 0.16, 0.11);
  wrap.rotation.x = 0.33;
  support.attach(wrap);
  sleeves.push(add(0x196065, d * 0.393, 1.3, -0.26, 0.149, 0.165, 0.508, ball));
}
const spoiler = paint(add(white, 0, 1.625, 1.142, 1.91, 0.19, 0.324), enamel);
spoiler.rotation.z = 0.037;
inkEdge(spoiler);
const tag = decal(chassis, wing, 0, 1.625, 1.313, 1.9, 0.19, 0.037);
spoiler.attach(tag);
for (const d of [-1, 1]) {
  const wrap = band(0.764 * d, 1.63 + d * 0.028, 1.146, 0.106, 0.21, 0.355);
  wrap.rotation.z = -0.18 * d;
  spoiler.attach(wrap);
}
panels.push(spoiler);
// Cross-bracing remains visible after the cardboard skin is lost.
for (const d of [-1, 1]) {
  wood(d * 0.644, 0.815, 0.014, 0.07, 0.087, 2.57).rotation.x = d * 0.265;
  wood(d * 0.644, 0.815, 0.014, 0.07, 0.085, 2.57).rotation.x = -d * 0.265;
  wood(0.343 * d, 0.82, 1.253, 0.069, 0.84, 0.081).rotation.z = 0.88 * d;
}
const hood = paint(add(white, 0, 1, -1.008, 1.38, 0.4, 0.67), enamel);
inkEdge(hood);
casing.push(hood);
add(ink, 0, 1.122, 0.425, 1, 0.68, 0.18);
const steeringWheel = new T.Group();
chassis.add(steeringWheel);
steeringWheel.position.set(0, 1.38, -0.64);
steeringWheel.rotation.x = -0.24;
const rimRadius = 0.312;
part(
  steeringWheel,
  ink,
  0,
  0,
  0,
  1,
  1,
  1,
  new T.TorusGeometry(rimRadius, 0.036, 8, 24),
);
part(steeringWheel, steel, 0, 0, 0, 0.604, 0.054, 0.06);
part(steeringWheel, steel, 0, -rimRadius / 2, 0, 0.056, rimRadius, 0.054);
part(steeringWheel, yellow, 0, 0, 0.019, 0.086, 0.086, 0.05, ball);
// Centre mark remains visible above the dashboard at small steering angles.
part(steeringWheel, yellow, 0, rimRadius, 0, 0.056, 0.077, 0.077);
const hands = [-1, 1].map((side) =>
  part(steeringWheel, 0x513327, side * rimRadius, 0, 0, 0.14, 0.14, 0.13, ball),
);
decal(chassis, warning, 0, 0.98, -1.35, 1.27, 0.15).rotation.y = Math.PI;
const smooth = new T.SphereGeometry(1, 32, 20);
const torsoStart = chassis.children.length;
add(0x11636b, 0, 1.36, 0.035, 0.48, 0.5, 0.35, smooth);
add(ink, 0, 1.786, 0.06, 0.453, 0.18, 0.46, smooth);
const helmet = add(0xffad09, 0, 2.024, 0.06, 0.48, 0.475, 0.48, smooth);
helmet.material.flatShading = false;
add(0xffe7b1, 0, 2.031, 0.06, 0.171, 0.49, 0.49, smooth);
add(red, 0, 2.033, 0.06, 0.105, 0.497, 0.498, smooth);
add(0x522d26, 0, 2.011, 0.05, 0.493, 0.127, 0.497, smooth);
add(0x224152, 0, 2.026, -0.165, 0.488, 0.163, 0.425, smooth);
for (const d of [-1, 1]) {
  const lens = add(
    0x91d0cc,
    d * 0.208,
    2.032,
    -0.483,
    0.178,
    0.151,
    0.11,
    smooth,
  );
  lens.rotation.y = -d * 0.34;
  add(ink, 0.485 * d, 2.013, 0.063, 0.04, 0.079, 0.079, ball);
}
add(red, 0, 1.685, 0.046, 0.445, 0.126, 0.463, smooth);
export const scarf = new T.Mesh(
  new T.PlaneGeometry(0.218, 1.35, 1, 14),
  new T.MeshStandardMaterial({ color: 0xf53717, side: T.DoubleSide }),
);
chassis.add(scarf);
// Pivot at the hips. Sleeves connect the shoulders to the rotating grips.
const driver = new T.Group();
driver.position.set(0, 1.04, 0.035);
const upperBody = chassis.children.slice(torsoStart);
chassis.add(driver);
for (const mesh of upperBody) driver.attach(mesh);
const shoulder = new T.Vector3(),
  grip = new T.Vector3(),
  forward = new T.Vector3(0, 0, 1);
export function poseDriver(
  lean: number,
  steer: number,
  view = playerView,
  rocking = 0,
) {
  const { driver: body, steeringWheel: wheel, hands, sleeves } = view;
  body.rotation.set(-rocking, 0, -lean);
  wheel.rotation.z = -steer * (Math.PI / 3);
  for (let i = 0; i < sleeves.length; i++) {
    const sleeve = sleeves[i];
    const hand = hands[i];
    const side = Math.sign(hand.position.x);
    shoulder
      .set(side * 0.36, 0.34, 0)
      .applyQuaternion(body.quaternion)
      .add(body.position);
    grip
      .copy(hand.position)
      .applyQuaternion(wheel.quaternion)
      .add(wheel.position);
    sleeve.position.lerpVectors(grip, shoulder, 0.5);
    sleeve.scale.z = shoulder.distanceTo(grip) * 0.59;
    sleeve.quaternion.setFromUnitVectors(
      forward,
      shoulder.sub(grip).normalize(),
    );
  }
}
export function flutter(time: number, speed: number) {
  const pos = scarf.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.floor(i / 2) / 14;
    const v = Math.min(1, speed / 24);
    pos.setXYZ(
      i,
      -0.29 +
        ((i % 2) - 0.5) * 0.217 -
        u * 0.58 +
        Math.sin(u * 6 - time * 10) * u * 0.12,
      1.68 +
        u * (0.17 + v * 0.45) +
        Math.sin(u * 8 - time * 12) * u * (0.058 + 0.118 * v),
      0.35 + u * (1.04 + 0.72 * v),
    );
  }
  pos.needsUpdate = true;
  scarf.geometry.computeVertexNormals();
}
flutter(0, 0);
const scars = print(512, 256, (c) => {
  for (let i = 0; i < 21; i++) {
    c.strokeStyle = i % 2 ? "#381811cf" : "#fff1b99c";
    c.lineWidth = 1 + (i % 6);
    c.beginPath();
    const x = i % 2 ? i * 5 : 512 - i * 3,
      y = (i * 51) % 240;
    c.moveTo(x, y);
    c.lineTo(x + (i % 2 ? 1 : -1) * (33 + i * 4), y - 35);
    c.stroke();
  }
});
export const scratches = decal(chassis, scars, 0, 0.83, 1.462, 1.58, 0.8);
scratches.material.transparent = true;
scratches.material.depthWrite = false;
const stripe = paint(add(white, 0, 0.414, 1.458, 1.87, 0.125, 0.123), warning);
inkEdge(stripe);
panels.push(stripe);
cart.traverse((o) => {
  if (o instanceof T.Mesh) {
    o.castShadow = true;
    o.receiveShadow = true;
  }
});
const fade = document.createElement("canvas");
fade.width = fade.height = 128;
const brush = fade.getContext("2d")!,
  gradient = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
gradient.addColorStop(0, "#000e");
gradient.addColorStop(0.52, "#0008");
gradient.addColorStop(1, "#0000");
brush.fillStyle = gradient;
brush.fillRect(0, 0, 128, 128);
const shade = new T.CanvasTexture(fade);
export const shadow = new T.Group();
scene.add(shadow);
for (const p of [null, ...wheels]) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: shade,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(p?.pivot.position.x ?? 0, 0, p?.pivot.position.z ?? 0);
  mesh.scale.set(p ? 0.65 : 3.7, p ? 1.15 : 4.6, 1);
  shadow.add(mesh);
}

const bumper = add(ink, 0, 0.46, -1.45, bodyWidth, 0.14, 0.2);
const ends = [-1, 1].map((side) => ({
  side,
  cap: add(yellow, 0, 0.46, -1.45, 0.14, 0.15, 0.21),
}));
export function fitCart(p: import("./race").Spec) {
  const sx = p.width / 2.7,
    sz = p.length / 3.1;
  chassis.scale.set(sx, 1, sz);
  // Allow for full steering lock and 4 cm of clearance on each side.
  const sweep = p.diameter * Math.sin((p.lock * Math.PI) / 180);
  const clearWidth = p.track - p.tireWidth - sweep - 0.08;
  bumper.scale.x = Math.min(bodyWidth, clearWidth / sx);
  for (const { side, cap } of ends)
    cap.position.x = (side * (bumper.scale.x - cap.scale.x)) / 2;
  axles.forEach((a, i) => {
    a.position.set(0, p.diameter / 2, ((i ? 1 : -1) * p.wheelbase) / 2);
    a.scale.x = p.track;
  });
  wheels.forEach(({ pivot, rotor, front, side }, i) => {
    pivot.position.set(
      (side * p.track) / 2,
      p.diameter / 2,
      ((front ? -1 : 1) * p.wheelbase) / 2,
    );
    rotor.scale.set(
      p.tireWidth / 0.2376,
      p.diameter / 0.904,
      p.diameter / 0.904,
    );
    const shade = shadow.children[i + 1];
    shade.position.set(pivot.position.x, 0, pivot.position.z);
    shade.scale.set(p.tireWidth * 2.7, p.diameter * 1.27, 1);
  });
  shadow.children[0].scale.set(3.7 * sx, 4.6 * sz, 1);
}

// Inflatable arrest barrier. Its front face is the runout contact plane.
export const cushion = new T.Group();
scene.add(cushion);
cushion.position.set(center(cushionAt), elevation(cushionAt), -cushionAt);
cushion.rotation.x = -Math.atan(grade(cushionAt));
const padShape = new T.SphereGeometry(1, 18, 14);
for (let i = -4; i <= 4; i++) {
  const pad = part(
    cushion,
    neon ? (i % 2 ? night.cyan : night.pink) : i % 2 ? 0xffb814 : 0xe64626,
    i * 1.64,
    1.14,
    -1.36,
    1.13,
    1.65,
    1.48,
    padShape,
  );
  pad.material.flatShading = false;
  pad.castShadow = true;
}
paint(part(cushion, white, 0, 0.36, -0.04, 14.9, 0.46, 0.34), warning);
decal(cushion, banner("SOFT LANDING"), 0, 1.43, 0.17, 5.6, 1.16);

// Clone once at the standard dimensions. Keep the CPU independent of garage changes.
export const playerView = {
  cart,
  chassis,
  wheels,
  panels,
  casing,
  scratches,
  shadow,
  driver,
  steeringWheel,
  hands,
  sleeves,
};
export function makeRival() {
  const objects = new Map<T.Object3D, T.Object3D>();
  function clone<G extends T.Object3D>(original: G): G {
    const copy = original.clone(false);
    objects.set(original, copy);
    if (copy instanceof T.Mesh) {
      copy.material = copy.material.clone();
      const m = copy.material;
      if (m.map === plate) m.map = cpuPlate;
      if (m.map === enamel) {
        m.map = null;
        m.color.set(0x057bc9);
      }
      if (original.id === helmet.id) m.color.set(0x08caff);
      if (original.id === scarf.id) m.color.set(0x1de2ff);
    }
    for (const child of original.children) copy.add(clone(child));
    return copy;
  }
  const model = clone(cart),
    shade = clone(shadow);
  scene.add(model, shade);
  model.visible = shade.visible = false;
  const get = <G extends T.Object3D>(o: G) => objects.get(o) as G;
  return {
    cart: model,
    shadow: shade,
    chassis: get(chassis),
    driver: get(driver),
    steeringWheel: get(steeringWheel),
    hands: hands.map(get),
    sleeves: sleeves.map(get),
    wheels: wheels.map((w) => ({
      ...w,
      rotor: get(w.rotor),
      pivot: get(w.pivot),
    })),
    panels: panels.map(get),
    casing: casing.map(get),
    scratches: get(scratches),
  };
}
