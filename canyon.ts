// Scenery of the mountain course: an old mine line through red rock, with
// trestles, timber frames and ore carts. All of it is made up.
import * as T from "three";
import { print } from "./materials";
import {
  turns,
  isBank,
  isGentle,
  outside,
  reach,
  elevation,
  rise,
  grade,
  pipe,
  apron,
  climbs,
} from "./race";
import type { Kit } from "./scene";

export const dusk = {
  sky: 0x5f6fa8,
  fog: 0xf0a878,
  road: 0x7a5648,
  dirt: 0xc4703f,
  ink: 0x2c1c1a,
  timber: 0x7b4d2c,
  pale: 0xa9713f,
  rust: 0xa8431f,
  gold: 0xffbd21,
  cactus: 0x4f7a4a,
};
const css = (c: number) => "#" + c.toString(16).padStart(6, "0");
// Layers of rock from the bottom to the top.
const layers = [0x9c4426, 0xb9552e, 0xcf6b3a, 0xa94b2a, 0xdc8450];

// The ground falls away below the trestles.
const trestle = { start: 612, end: 892, depth: 17 };
function deep(s: number) {
  const u = Math.min(s - trestle.start, trestle.end - s) / 34;
  return trestle.depth * (0.5 - 0.5 * Math.cos(Math.PI * clamp(u)));
}
const clamp = (u: number) => Math.min(1, Math.max(0, u));

export function canyonLand(kit: Kit) {
  const { ball, strip, prop, part, sign, rand, beside } = kit;
  const rock = new T.CylinderGeometry(0.82, 1, 1, 7);

  // Rock stands upright, so its foot reaches down into a sloping ground.
  function mesa(s: number, side: number, gap: number, w: number, h: number) {
    const x = beside(s, side, 2 * w, 2 * w, gap);
    const foot = deep(s) + 2 + Math.abs(grade(s)) * w;
    const first = Math.floor(rand() * layers.length);
    const count = 3 + Math.floor(rand() * 2);
    let y = -foot;
    for (let i = 0; i < count; i++) {
      const tall = i ? h / count : h / count + foot;
      const size = w * (1 - i * 0.13) * (i % 2 ? 1.05 : 0.94);
      prop(
        layers[(first + i) % layers.length],
        s,
        x,
        y + tall / 2,
        size,
        tall,
        size,
        rock,
      );
      y += tall;
    }
  }
  // A thin pillar with a boulder balanced on top.
  function hoodoo(s: number, side: number, gap: number) {
    const h = 5 + rand() * 6,
      x = beside(s, side, 3, 3, gap);
    prop(layers[1], s, x, h / 2 - 2, 1.1, h + 4, 1.1, rock);
    prop(layers[3], s, x, h * 0.62, 1.35, 0.8, 1.35, rock);
    prop(layers[4], s, x, h + 0.9, 1.9, 1.4, 1.8, ball);
  }
  function cactus(s: number, x: number) {
    const h = 2.2 + rand() * 1.4;
    prop(dusk.cactus, s, x, h / 2 - 0.4, 0.5, h + 0.8, 0.5);
    for (const d of [-1, 1]) {
      const y = h * (0.45 + rand() * 0.15);
      prop(dusk.cactus, s, x + d * 0.5, y, 0.6, 0.32, 0.34);
      prop(dusk.cactus, s, x + d * 0.72, y + 0.5, 0.32, 1.1, 0.34);
    }
  }
  function oreCart(s: number, x: number) {
    prop(dusk.rust, s, x, 0.95, 1.5, 1, 2.2);
    prop(dusk.ink, s, x, 1.5, 1.66, 0.12, 2.36);
    for (const a of [-0.7, 0.7])
      for (const d of [-1, 1])
        prop(dusk.ink, s + a, x + d * 0.6, 0.3, 0.14, 0.56, 0.56);
    for (let i = 0; i < 5; i++)
      prop(
        i % 2 ? 0xd9a441 : 0x6e5a58,
        s + rand() * 1.4 - 0.7,
        x + rand() * 0.8 - 0.4,
        1.6,
        0.36,
        0.34,
        0.36,
        ball,
      );
  }

  function ground(s: number) {
    const h = -0.08 - deep(s);
    strip(
      s,
      s + 1,
      -160,
      160,
      h,
      Math.floor(s / 7) % 2 ? dusk.dirt : 0xba6839,
      -0.08 - deep(s + 1) - h,
    );
    if (deep(s) < 0.3) return;
    // Deck, side beams and braced legs of the trestle.
    strip(s, s + 1, -10.2, 10.2, -0.07, s % 2 ? 0x6b4327 : 0x744a2c);
    for (const side of [-1, 1])
      prop(dusk.timber, s, side * 10.2, -0.45, 0.36, 0.9, 1.1);
    if (s % 10) return;
    const legs = deep(s) + 2;
    prop(dusk.timber, s, 0, -0.75, 20.4, 0.5, 0.5);
    for (const x of [-9.4, -3.2, 3.2, 9.4])
      prop(dusk.timber, s, x, -legs / 2 - 0.6, 0.5, legs, 0.5);
    for (let y = 5; y < legs; y += 5)
      prop(dusk.pale, s, 0, -y, 19.6, 0.34, 0.34);
  }
  function kerb(s: number, side: number, inner = false) {
    const edge = (from: number, to: number, h: number, c: number) =>
      strip(
        s,
        s + 1,
        Math.min(side * from, side * to),
        Math.max(side * from, side * to),
        h,
        c,
      );
    edge(5.6, inner ? 7.4 : 7.8, -0.02, 0xb36a3e);
    edge(5.44, 5.6, 0.03, 0xffe7c2);
    edge(5.66, 6.3, 0.02, Math.floor(s / 2) % 2 ? dusk.gold : dusk.ink);
    // Two logs on top of each other, held by posts.
    prop(s % 2 ? 0x8a5832 : 0x7f5030, s, side * 7.49, 0.26, 0.5, 0.52, 1.06);
    prop(s % 2 ? 0x95623a : 0x8a5832, s, side * 7.49, 0.76, 0.44, 0.46, 1.06);
    if (s % 4 === 0) prop(dusk.ink, s, side * 7.2, 0.6, 0.16, 1.3, 0.2);
  }
  function arrows(s: number, side: number) {
    const turn = turns.find((t) => Math.abs(t - s) <= reach(t));
    if (turn === undefined || s % (isGentle(turn) ? 12 : 4)) return;
    if (isGentle(turn) && side !== outside(turn)) return;
    const x = side * (isBank(turn) && side === outside(turn) ? 8.05 : 7.25);
    prop(dusk.ink, s, x, 1.62, 1.35, 1.25, 0.12);
    for (const d of [-1, 1])
      prop(
        dusk.gold,
        s - 0.09,
        x,
        1.62 + d * 0.2,
        0.74,
        0.23,
        0.16,
        undefined,
        d * outside(turn) * 0.61,
      );
  }
  function roadside(s: number, side: number) {
    kerb(s, side);
    arrows(s, side);
    prop(dusk.timber, s, side * 7.95, 1.5, 0.12, 0.12, 1.21);
    if (s % 3 === 0) prop(dusk.timber, s, side * 7.95, 0.84, 0.14, 1.8, 0.14);
    const bridge = deep(s) > 0.3;
    // Fewer people reach the trestles and the climbs.
    const lonely =
      bridge || climbs.some((c) => s > c.start - 30 && s < c.end - 25);
    kit.spectators(s, side, lonely ? 1 : 2);
    const other = side < 0;
    // Steep walls close in on the valleys. Elsewhere the view is open.
    const narrow = grade(s) > 0.5 || grade(s) < -0.15;
    if (s % 11 === 0)
      mesa(
        s,
        side,
        (narrow ? 12 : 19) + rand() * (narrow ? 4 : 16),
        5 + rand() * 4,
        (narrow ? 13 : 7) + rand() * 12,
      );
    if (s % 26 === (other ? 0 : 13))
      mesa(s, side, 48 + rand() * 30, 12 + rand() * 9, 22 + rand() * 26);
    if (bridge) return;
    if (s % 34 === (other ? 5 : 22)) hoodoo(s, side, 11.5 + rand() * 4);
    if (s % 13 === (other ? 3 : 9)) cactus(s, side * (11 + rand() * 3));
    if (s % 5 === 0) {
      const size = 0.3 + rand() * 0.6;
      prop(
        layers[Math.floor(rand() * 5)],
        s,
        side * (10.6 + rand() * 7),
        size * 0.3,
        size,
        size,
        size,
        ball,
      );
    }
    if (s % 90 === (other ? 20 : 65) && Math.abs(grade(s)) < 0.26)
      oreCart(s, side * 11.6);
    if (s % 30 === (other ? 0 : 15)) {
      prop(dusk.timber, s, side * 10.5, 2.2, 0.22, 4.6, 0.22);
      prop(dusk.timber, s, side * 10.1, 4.3, 1, 0.16, 0.16);
      prop(dusk.gold, s, side * 9.7, 3.9, 0.36, 0.5, 0.36, ball);
    }
  }
  const island = (s: number, side: number) => kerb(s, side, true);

  // Timber frames like the supports of a mine, with a lantern in the middle.
  function arch(s: number) {
    const half = 7.9 + apron(s);
    for (const d of [-1, 1]) {
      prop(dusk.timber, s, d * half, 3.1, 0.5, 7, 0.5);
      prop(
        dusk.pale,
        s,
        d * (half - 1),
        5.7,
        0.3,
        2.8,
        0.34,
        undefined,
        d * 0.8,
      );
    }
    prop(dusk.timber, s, 0, 6.8, 2 * half + 1.4, 0.55, 0.6);
    prop(dusk.pale, s, 0, 7.3, 2 * half - 2, 0.3, 0.4);
    prop(dusk.ink, s, 0, 6.2, 0.06, 0.8, 0.06);
    prop(dusk.gold, s, 0, 5.7, 0.36, 0.5, 0.36, ball);
  }
  // Boards above the crowd show a ramp hidden behind the top of a slope.
  function board(s: number, x: number, text: string) {
    const g = new T.Group();
    g.position.set(kit.line(s) + x, elevation(s) + rise(s, x), -s);
    part(g, dusk.timber, 0, 1.6, -0.1, 0.24, 4.4, 0.24);
    part(g, dusk.timber, 0, 4.1, -0.1, 3.7, 1.75, 0.12);
    sign(g, text, 0, 4.1, 0, 3.4, 1.45, "#f6d9a6", "#7a2413");
    kit.scene.add(g);
  }
  const rampSign = (s: number, side: number) => board(s, side * 8.3, "▲ JUMP");
  // The way into the shaft, and a warning before each climb.
  function landmarks() {
    for (const side of [-1, 1])
      for (const [s, gap, w, h] of [
        [pipe.start - 4, 8.6, 6, 15],
        [pipe.start + 14, 9, 9, 22],
        [pipe.end - 8, 9.5, 8, 14],
      ])
        mesa(s, side, gap, w, h);
    for (const { start } of climbs)
      for (const side of [-1, 1]) board(start - 95, side * 8.6, "▲ CLIMB");
  }
  function backdrop(sky: T.Group) {
    // Evening sky and far mesas all round. The lower part fades into the haze.
    const map = print(2048, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, css(dusk.sky));
      g.addColorStop(0.36, "#c98a96");
      g.addColorStop(0.54, "#ffc07a");
      g.addColorStop(0.68, css(dusk.fog));
      c.fillStyle = g;
      c.fillRect(0, 0, 2048, 512);
      c.fillStyle = "#ffe3bd55";
      for (let i = 0; i < 26; i++)
        c.fillRect(rand() * 2048, 90 + rand() * 170, 90 + rand() * 210, 3);
      for (const [color, base, height] of [
        ["#b5655a", 292, 74],
        ["#96452f", 326, 62],
      ] as [string, number, number][])
        for (let x = 0; x < 2048;) {
          const w = 40 + rand() * 120,
            top = base - rand() ** 2 * height;
          c.fillStyle = color;
          c.beginPath();
          c.moveTo(x, 512);
          c.lineTo(x + w * 0.14, top);
          c.lineTo(x + w * 0.86, top);
          c.lineTo(x + w, 512);
          c.fill();
          x += w * (0.7 + rand() * 0.8);
        }
      const haze = c.createLinearGradient(0, 270, 0, 385);
      haze.addColorStop(0, css(dusk.fog) + "00");
      haze.addColorStop(1, css(dusk.fog));
      c.fillStyle = haze;
      c.fillRect(0, 270, 2048, 242);
    });
    map.wrapS = T.RepeatWrapping;
    map.repeat.x = 2;
    const dome = new T.Mesh(
      new T.CylinderGeometry(245, 245, 360, 48, 1, true),
      new T.MeshBasicMaterial({
        map,
        side: T.BackSide,
        fog: false,
        depthWrite: false,
      }),
    );
    // Puts the horizon of the picture a little below the kart.
    dome.position.y = 30;
    dome.renderOrder = -2;
    dome.frustumCulled = false;
    sky.add(dome);
    const sun = part(sky, 0xfff0c4, -62, 62, -215, 12, 12, 12, ball);
    sun.material = new T.MeshBasicMaterial({
      color: 0xfff0c4,
      fog: false,
    }) as never;
    sun.renderOrder = -1;
  }
  return {
    ground,
    roadside,
    island,
    palm: cactus,
    arch,
    rampSign,
    landmarks,
    backdrop,
    glow: undefined,
  };
}
