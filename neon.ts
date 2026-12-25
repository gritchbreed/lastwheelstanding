// Scenery of the night course. All shop names, signs and murals are made up.
import * as T from "three";
import { print } from "./materials";
import {
  turns,
  isBank,
  isGentle,
  outside,
  reach,
  pace,
  rise,
  elevation,
  pipe,
  fork,
  apron,
} from "./race";
import type { Kit } from "./scene";

export const night = {
  sky: 0x0b0a2a,
  fog: 0x2c1758,
  asphalt: 0x7d999c,
  dark: 0x17142e,
  concrete: 0x57517f,
  pink: 0xff2f92,
  lime: 0xb6ff2e,
  cyan: 0x2ff3e0,
  violet: 0x9a5cff,
  orange: 0xff7a2e,
  white: 0xfff4ff,
};
const css = (c: number) => "#" + c.toString(16).padStart(6, "0");

// The raised highway stands this far above the city.
const drop = 24;
const highwayEnd = pipe.end + 40,
  alleyEnd = fork.start - 10,
  plazaEnd = fork.end + 20;
type Zone = "highway" | "alley" | "plaza" | "harbour";
const zoneAt = (s: number): Zone =>
  s < highwayEnd
    ? "highway"
    : s < alleyEnd
      ? "alley"
      : s < plazaEnd
        ? "plaza"
        : "harbour";
// Left and right edge of the road in each part of the city.
const edges: Record<Zone, [number, number]> = {
  highway: [night.pink, night.cyan],
  alley: [night.lime, night.pink],
  plaza: [night.orange, night.violet],
  harbour: [night.cyan, night.lime],
};
export const edgeColor = (s: number, side: number) =>
  edges[zoneAt(s)][side < 0 ? 0 : 1];

const unlit = (map: T.Texture) => new T.MeshBasicMaterial({ map });

// Windows of a whole building. The lowest 8 m are below the street.
function facade(height: number, wall: string, lights: string[]) {
  let seed = height * 91;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return print(256, 512, (c) => {
    c.fillStyle = wall;
    c.fillRect(0, 0, 256, 512);
    const metre = 512 / (height + 8),
      floor = 3.1 * metre;
    for (let y = metre; y < 512 - 12.5 * metre; y += floor)
      for (let x = 12; x < 240; x += 34) {
        c.fillStyle =
          random() < 0.42
            ? lights[Math.floor(random() * lights.length)]
            : "#0d0b22";
        c.fillRect(x, y, 23, floor * 0.52);
      }
    // A shop window at street level.
    const top = 512 - 11.6 * metre;
    c.fillStyle = lights[0];
    c.fillRect(0, top, 256, 0.35 * metre);
    c.fillStyle = "#0d0b22";
    c.fillRect(0, top + 0.35 * metre, 256, 512);
    c.fillStyle = "#ffd9f0";
    c.fillRect(18, top + metre, 94, 2 * metre);
    c.fillStyle = "#59507d";
    for (let i = 0; i < 6; i++)
      c.fillRect(134, top + metre * (0.9 + i * 0.4), 104, 0.24 * metre);
  });
}
// Bold flat shapes and letters, like a painted shop wall.
function mural(word: string, back: number, a: number, b: number) {
  return print(512, 256, (c) => {
    c.fillStyle = css(back);
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = css(a);
    for (let i = -1; i < 6; i++) {
      c.beginPath();
      c.moveTo(i * 110, 256);
      c.lineTo(i * 110 + 55, 256);
      c.lineTo(i * 110 + 155, 0);
      c.lineTo(i * 110 + 100, 0);
      c.fill();
    }
    c.fillStyle = css(b);
    c.beginPath();
    for (let i = 0; i < 24; i++) {
      const r = i % 2 ? 78 : 118,
        q = (i * Math.PI) / 12;
      c.lineTo(256 + Math.cos(q) * r * 1.8, 128 + Math.sin(q) * r);
    }
    c.fill();
    c.font = "italic 1000 124px Arial";
    c.textAlign = "center";
    c.lineJoin = "round";
    c.lineWidth = 26;
    c.strokeStyle = css(night.dark);
    c.strokeText(word, 256, 172, 440);
    c.fillStyle = "#fff4ff";
    c.fillText(word, 256, 172, 440);
  });
}
// Vertical shop sign with one letter below the other.
function blade(word: string, color: number) {
  return print(128, 512, (c) => {
    c.fillStyle = "#120f28";
    c.fillRect(0, 0, 128, 512);
    c.strokeStyle = css(color);
    c.lineWidth = 9;
    c.strokeRect(9, 9, 110, 494);
    c.fillStyle = css(color);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const letters = Array.from(word),
      step = 470 / letters.length;
    c.font = "900 " + Math.min(92, step * 0.98) + "px Arial, sans-serif";
    letters.forEach((l, i) => c.fillText(l, 64, 26 + step * (i + 0.5)));
  });
}
const caseMap = print(256, 180, (c) => {
  c.fillStyle = "#ff6a24";
  c.fillRect(0, 0, 256, 180);
  c.strokeStyle = "#fff4ff";
  c.lineWidth = 12;
  c.strokeRect(9, 9, 238, 162);
  c.fillStyle = "#2a1233";
  c.fillRect(22, 112, 212, 42);
  c.beginPath();
  for (const [x, y] of [
    [140, 24],
    [98, 70],
    [124, 70],
    [110, 104],
    [158, 56],
    [131, 56],
  ])
    c.lineTo(x, y);
  c.fill();
  c.fillStyle = "#fff4ff";
  c.font = "italic 1000 36px Arial";
  c.textAlign = "center";
  c.fillText("RUSH 24H", 128, 146);
});
const foamMap = print(256, 160, (c) => {
  c.fillStyle = "#b6ff2e";
  c.fillRect(0, 0, 256, 160);
  c.fillStyle = "#1c1836";
  for (let x = -100; x < 300; x += 84) {
    c.beginPath();
    c.moveTo(x, 160);
    c.lineTo(x + 38, 160);
    c.lineTo(x + 108, 0);
    c.lineTo(x + 70, 0);
    c.fill();
  }
});
const solid = (map: T.Texture) =>
  new T.MeshStandardMaterial({
    map,
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.5,
  });
export const caseSkin = solid(caseMap),
  foamSkin = solid(foamMap);

export function neonCity(kit: Kit) {
  const { cube, cone, ball, strip, prop, part, sign, finishes, rand } = kit;
  const variant = <G extends T.BufferGeometry>(g: G, m: T.Material) => {
    const copy = g.clone();
    finishes.set(copy, m);
    return copy;
  };
  const plain = new T.MeshBasicMaterial();
  const glow = variant(cube, plain),
    glowBall = variant(ball, plain);
  const towers = (
    [
      [14, "#2b2150", ["#ff5fae", "#ffd9f0", "#8f5cff"]],
      [22, "#1f2350", ["#35e8da", "#d8fff8", "#ff5fae"]],
      [32, "#33204d", ["#b98cff", "#ffe3f4", "#a8e83a"]],
    ] as [number, string, string[]][]
  ).map(([h, wall, lights]) => ({
    h,
    shape: variant(cube, unlit(facade(h, wall, lights))),
  }));
  const murals = [
    mural("VOLT!", 0x5b2bd6, night.pink, night.lime),
    mural("GO GO", night.pink, 0xff7ab8, 0x1fb9ae),
    mural("LOUD", 0x0f8f88, night.cyan, night.orange),
    mural("KICK", night.orange, 0xff9f5e, 0x6c33e0),
  ].map((map) => variant(cube, unlit(map)));
  const blades = (
    [
      ["オニギリ", night.orange],
      ["ARCADE", night.cyan],
      ["カラオケ", night.pink],
      ["DONUT", night.lime],
      ["ヤキニク", night.violet],
      ["SODA", night.cyan],
    ] as [string, number][]
  ).map(([word, color]) => ({
    color,
    shape: variant(cube, unlit(blade(word, color))),
  }));
  const softLight = print(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff9");
    g.addColorStop(0.45, "#fff3");
    g.addColorStop(1, "#fff0");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const halo = variant(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: softLight,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  const shine = (
    c: number,
    s: number,
    x: number,
    y: number,
    w: number,
    h = w,
  ) => prop(c, s, x, y, w, h, 1, halo);

  // Distance from the road at which a block clears it over its whole depth.
  function beside(s: number, side: number, w: number, d: number, gap: number) {
    let x = 0;
    for (let t = s - d / 2; t <= s + d / 2; t += 2)
      x = Math.max(x, gap + w / 2 + side * (kit.line(t) - kit.line(s)));
    return x * side;
  }
  function tower(s: number, side: number, gap: number, size: number, low = 0) {
    const { h, shape } = towers[size];
    const w = 9 + rand() * 3,
      d = 11.4;
    const x = beside(s, side, w, d, gap);
    prop(0xffffff, s, x, (h - 8) / 2 - low, w, h + 8, d, shape);
    return x - (side * w) / 2;
  }
  function lamp(s: number, side: number, c: number) {
    prop(night.dark, s, side * 10.7, 3.4, 0.16, 6.8, 0.16);
    prop(night.dark, s, side * 9.8, 6.8, 1.9, 0.12, 0.16);
    prop(c, s, side * 9, 6.68, 1, 0.14, 0.4, glow);
    shine(c, s, side * 9, 6.6, 4.2);
  }

  // Land under and beside the road.
  function ground(s: number) {
    const under = (at: number) =>
      -0.08 - drop * Math.min(1, Math.max(0, (highwayEnd - at) / 30));
    const h = under(s);
    const c = Math.floor(s / 6) % 2 ? 0x1d1938 : 0x211c40;
    strip(s, s + 1, -160, 160, h, c, under(s + 1) - h);
    if (s >= highwayEnd) return;
    const half = 12.2 + apron(s);
    strip(s, s + 1, -half, half, -0.07, 0x35305a);
    for (const side of [-1, 1]) {
      prop(night.concrete, s, side * half, -0.5, 0.4, 1.8, 1.08);
      prop(
        edgeColor(s, side),
        s,
        side * (half + 0.23),
        -0.2,
        0.06,
        0.16,
        1.08,
        glow,
      );
      if (s % 36 === 0) prop(0x3d3766, s, side * 8, -13, 2, 25, 2);
    }
  }
  function kerb(s: number, side: number, inner = false) {
    const c = edgeColor(s, side);
    const edge = (
      from: number,
      to: number,
      h: number,
      c: number,
      lit = false,
    ) =>
      strip(
        s,
        s + 1,
        Math.min(side * from, side * to),
        Math.max(side * from, side * to),
        h,
        c,
        0,
        lit,
      );
    edge(5.6, inner ? 7.4 : 7.8, -0.02, 0x4a4470);
    edge(5.44, 5.6, 0.03, c, true);
    edge(5.66, 6.3, 0.02, Math.floor(s / 2) % 2 ? 0xd9cdf5 : 0x5a2a8c);
    prop(s % 2 ? 0x5f588c : 0x554e80, s, side * 7.49, 0.39, 0.92, 0.98, 1.06);
    prop(c, s, side * 7.06, 0.72, 0.07, 0.13, 1.06, glow);
  }
  function arrows(s: number, side: number) {
    const turn = turns.find((t) => Math.abs(t - s) <= reach(t));
    if (turn === undefined || s % (isGentle(turn) ? 12 : 4)) return;
    // Only the outside of a gentle bend needs marking.
    if (isGentle(turn) && side !== outside(turn)) return;
    const x = side * (isBank(turn) && side === outside(turn) ? 8.05 : 7.25);
    prop(night.dark, s, x, 1.62, 1.5, 1.4, 0.12);
    for (const d of [-1, 1])
      prop(
        isGentle(turn) ? night.cyan : pace(turn) < 1 ? night.pink : night.lime,
        s - 0.09,
        x,
        1.62 + d * 0.23,
        0.82,
        0.26,
        0.3,
        glow,
        d * outside(turn) * 0.61,
      );
  }
  function roadside(s: number, side: number) {
    kerb(s, side);
    arrows(s, side);
    const zone = zoneAt(s);
    const fence = side * 7.95;
    prop(night.dark, s, fence, 0.84, 0.075, 1.8, 0.075);
    prop(0x8a80c0, s, fence, 1.54, 0.09, 0.08, 1.21);
    kit.spectators(s, side, zone === "highway" ? 1 : 2);
    const other = side < 0;
    if (zone === "highway") {
      if ((s + (other ? 18 : 0)) % 36 === 0) lamp(s, side, edgeColor(s, side));
      if (s % 14 === 0)
        tower(s, side, 19 + rand() * 9, 1 + Math.floor(rand() * 2), drop);
      if (s % 28 === 0) tower(s, side, 46 + rand() * 20, 2, drop - 14);
    } else if (zone === "alley") {
      if (s % 12 === 0) {
        const wall = tower(s, side, 11, Math.floor(rand() * 3));
        const k = Math.floor(rand() * 6),
          { color, shape } = blades[k];
        const y = 5.6 + rand() * 2.2,
          x = wall - side * 0.95;
        prop(0xffffff, s + 5, x, y, 1.7, 5.2, 0.3, shape);
        shine(color, s + 5.4, x, y, 6.5, 10);
        // Pipes and air conditioners break up the walls.
        prop(0x6a6299, s - 4, wall - side * 0.12, 5, 0.22, 10, 0.22);
        prop(0x7d74ab, s - 1, wall - side * 0.4, 5.4, 0.8, 0.8, 1.2);
        tower(s, side, 27 + rand() * 6, 2);
      }
      if (s % 24 === (other ? 6 : 18)) {
        const x = beside(s, side, 0.3, 7, 10.2);
        prop(0xffffff, s, x, 2, 0.3, 4.4, 7, murals[Math.floor(rand() * 4)]);
      }
    } else if (zone === "plaza") {
      if ((s + (other ? 12 : 0)) % 24 === 0) lamp(s, side, night.violet);
      if (s % 16 === 0) {
        // Vending machines and palms along the square.
        const x = side * 11.4,
          c = [night.pink, night.cyan, night.lime][Math.floor(rand() * 3)];
        prop(0x8f86c4, s, x, 1.2, 1.3, 2.5, 1.2);
        prop(c, s - 0.62, x, 1.5, 1.05, 1.4, 0.05, glow);
        shine(c, s - 0.7, x, 1.5, 4);
        palm(s + 8, side * 13);
      }
      if (s % 14 === 0) tower(s, side, 25 + rand() * 8, Math.floor(rand() * 3));
      if (s % 48 === 0) {
        prop(
          0xffffff,
          s,
          beside(s, side, 0.3, 12, 15),
          7,
          0.3,
          6,
          12,
          murals[Math.floor(rand() * 4)],
        );
      }
    } else {
      if ((s + (other ? 15 : 0)) % 30 === 0) lamp(s, side, edgeColor(s, side));
      if (s % 9 === 0) {
        const stack = 1 + Math.floor(rand() * 3);
        for (let i = 0; i < stack; i++) {
          const x = beside(s, side, 3, 8, 12) + side * rand() * 1.2;
          const c = [0xb52a74, 0x178f88, 0x6b3fc4, 0xc2561f][
            Math.floor(rand() * 4)
          ];
          // The lowest one reaches into the slope.
          prop(c, s, x, i * 2.7 + (i ? 1.35 : 0.1), 3, i ? 2.6 : 5.1, 7.8);
          for (let k = -3; k <= 3; k++)
            prop(
              night.dark,
              s + k * 1.1,
              x - side * 1.5,
              i * 2.7 + 1.35,
              0.05,
              2.2,
              0.12,
            );
        }
      }
      if (s % 90 === (other ? 0 : 45)) crane(s, side);
      if (s % 22 === 0)
        tower(s, side, 34 + rand() * 16, Math.floor(rand() * 3));
    }
  }
  function palm(s: number, x: number) {
    prop(0x6b4b8c, s, x, 2.4, 0.3, 5.4, 0.3);
    for (const [c, a] of [
      [0x1fa39a, -0.9],
      [0x23b8a0, 0.9],
      [0x1b8f8c, -0.35],
      [0x27c4a8, 0.35],
    ])
      prop(
        c,
        s,
        x + Math.sin(a) * -1.1,
        5.1 + Math.cos(a) * 0.5,
        0.5,
        2.6,
        0.9,
        cone,
        a,
      );
  }
  function crane(s: number, side: number) {
    const x = side * 24;
    for (const d of [-3, 3]) prop(0xd2447f, s + d, x, 8, 0.8, 26, 0.8);
    prop(0xd2447f, s, x - side * 5, 21, 20, 1, 1.4);
    prop(0xff4a4a, s, x, 22.2, 0.6, 0.6, 0.6, glowBall);
    shine(0xff4a4a, s + 0.6, x, 22.2, 5);
  }
  // Barrier of the island between the two routes.
  const island = (s: number, side: number) => kerb(s, side, true);

  // Light arches. Those over the alley carry a string of lanterns.
  function arch(s: number) {
    const [a, b] = edges[zoneAt(s)];
    if (zoneAt(s) === "alley") {
      for (const d of [-1, 1])
        prop(night.dark, s, d * 7.81, 3.4, 0.1, 6.8, 0.1);
      for (let i = -7; i <= 7; i++) {
        const y = 5.7 + i * i * 0.02;
        prop(night.dark, s, i * 1.08, y, 1.12, 0.04, 0.05, cube, i * 0.037);
        prop(i % 2 ? a : b, s, i * 1.08, y - 0.4, 0.3, 0.36, 0.3, glowBall);
      }
      return;
    }
    const half = 7.9 + apron(s);
    for (const [d, c] of [
      [-1, a],
      [1, b],
    ]) {
      prop(night.dark, s, d * half, 3.3, 0.5, 7.4, 0.5);
      prop(c, s - 0.28, d * half, 3.4, 0.16, 7, 0.06, glow);
      prop(night.dark, s, (d * half) / 2, 7, half, 0.5, 0.5);
      prop(c, s - 0.28, (d * half) / 2, 7, half - 0.2, 0.16, 0.06, glow);
    }
  }
  // Boards above the crowd show a ramp hidden behind the top of a slope.
  function rampSign(s: number, side: number) {
    const g = new T.Group();
    g.position.set(
      kit.line(s) + side * 8.3,
      elevation(s) + rise(s, side * 8.3),
      -s,
    );
    part(g, night.dark, 0, 1.6, -0.1, 0.2, 4.4, 0.2);
    part(g, night.pink, 0, 4.1, -0.1, 3.5, 1.7, 0.1).material =
      new T.MeshBasicMaterial({ color: night.pink }) as never;
    sign(g, "▲ JUMP", 0, 4.1, 0, 3.2, 1.4, "#17142e", "#ff5fae");
    kit.scene.add(g);
  }
  function gate(group: T.Group, text: string, wide = 0) {
    const lit = (c: number, x: number, y: number, w: number, h: number) => {
      const m = part(group, c, x, y, 0.36, w, h, 0.06);
      m.material = new T.MeshBasicMaterial({ color: c }) as never;
    };
    for (const side of [-1, 1]) {
      part(group, night.dark, side * (7.3 + wide), 3.3, 0, 0.9, 6.8, 0.66);
      lit(
        side < 0 ? night.pink : night.cyan,
        side * (7.3 + wide),
        3.2,
        0.24,
        6,
      );
    }
    part(group, night.dark, 0, 6.5, 0, 15.5 + 2 * wide, 2.3, 0.66);
    lit(night.lime, 0, 7.55, 15 + 2 * wide, 0.12);
    lit(night.lime, 0, 5.45, 15 + 2 * wide, 0.12);
    sign(group, text, 0, 6.5, 0.38, 7.4, 1.75, "#17142e", "#ff5fae");
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++)
        lit(
          i % 2 ? night.cyan : night.pink,
          side * (4.4 + i * 0.75),
          6.5,
          0.36,
          1.2,
        );
  }
  function backdrop(sky: T.Group) {
    // Stars and a far skyline all round. The lower part fades into the fog.
    const map = print(2048, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, css(night.sky));
      g.addColorStop(0.34, "#1b1147");
      g.addColorStop(0.58, "#5a2280");
      g.addColorStop(0.66, css(night.fog));
      c.fillStyle = g;
      c.fillRect(0, 0, 2048, 512);
      for (let i = 0; i < 420; i++) {
        c.globalAlpha = 0.3 + rand() * 0.7;
        c.fillStyle = "#fff4ff";
        const r = 0.7 + rand() * 1.1;
        c.fillRect(rand() * 2048, rand() * 230, r, r);
      }
      c.globalAlpha = 1;
      for (let x = 0; x < 2048;) {
        const w = 22 + rand() * 46,
          top = 318 - rand() ** 2 * 120;
        c.fillStyle = rand() > 0.5 ? "#1d1244" : "#251650";
        c.fillRect(x, top, w, 512);
        for (let y = top + 6; y < 345; y += 7)
          for (let k = x + 4; k < x + w - 5; k += 7)
            if (rand() < 0.3) {
              c.fillStyle = ["#ff5fae", "#35e8da", "#ffe3f4", "#a07bff"][
                Math.floor(rand() * 4)
              ];
              c.fillRect(k, y, 3, 3);
            }
        x += w;
      }
      const haze = c.createLinearGradient(0, 250, 0, 370);
      haze.addColorStop(0, "#2c175800");
      haze.addColorStop(1, css(night.fog));
      c.fillStyle = haze;
      c.fillRect(0, 250, 2048, 262);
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
    const moon = part(sky, 0xffd9f0, 70, 105, -200, 13, 13, 13, ball);
    moon.material = new T.MeshBasicMaterial({
      color: 0xffd9f0,
      fog: false,
    }) as never;
    moon.renderOrder = -1;
  }
  return {
    rampSign,
    ground,
    roadside,
    island,
    palm,
    arch,
    gate,
    backdrop,
    glow,
  };
}
