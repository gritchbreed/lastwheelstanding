import * as T from "three";
import { length, startLine } from "./race";

// One spectator. The clothes are consecutive instances of a shared mesh.
export type Fan = { s: number; mesh: T.InstancedMesh; index: number };
export const clothes = 4;

const section = 10,
  // Points needed to win over everybody in a section.
  full = 220,
  // The cheer runs ahead of the karts, so drivers can see it (m/s).
  pace = 90;

// A fixed value from 0 to 1. A simple sequence would line up with the seats and
// split the colours by side of the road.
function hash(i: number) {
  let n = Math.imul(i ^ (i >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 2 ** 32;
}

// Spectators take the colour of the racer who excites them. This is drawn only
// and never changes the race. Any number of racers can take part.
export function crowdColors(fans: Fan[], teams: number[]) {
  const colors = teams.map((c) => new T.Color(c));
  const people = fans.map((fan, i) => ({
    ...fan,
    base: Array.from({ length: clothes }, (_, k) => {
      const color = new T.Color();
      fan.mesh.getColorAt(fan.index + k, color);
      return color;
    }),
    // Fixed personal values, so neighbours change one after another.
    mood: hash(i * 2 + 1),
    taste: hash(i * 2 + 2),
    team: -1,
  }));
  const last = Math.floor((length - startLine) / section);
  const place = (s: number) =>
    Math.max(0, Math.min(last, Math.floor((s - startLine) / section)));
  const blocks = Array.from({ length: last + 1 }, () => ({
    people: [] as typeof people,
    support: teams.map(() => 0),
  }));
  for (const person of people) blocks[place(person.s)].people.push(person);
  const seen = teams.map(() => 0);
  let waves: {
    team: number;
    from: number;
    next: number;
    front: number;
    reach: number;
    points: number;
  }[] = [];

  function paint(block: (typeof blocks)[number]) {
    const total = block.support.reduce((a, b) => a + b, 0);
    for (const person of block.people) {
      let team = -1;
      if (total && person.mood < total / full) {
        // Share the converted fans in proportion to the points.
        let rest = person.taste * total;
        team = block.support.findIndex((points) => (rest -= points) < 0);
      }
      if (team === person.team) continue;
      person.team = team;
      person.base.forEach((color, k) =>
        person.mesh.setColorAt(person.index + k, colors[team] ?? color),
      );
      person.mesh.instanceColor!.needsUpdate = true;
    }
  }
  function reset() {
    waves = [];
    seen.fill(0);
    for (const block of blocks) {
      block.support.fill(0);
      paint(block);
    }
  }
  function update(dt: number, racers: ({ s: number; crowd: number } | null)[]) {
    racers.forEach((racer, team) => {
      if (!racer) return;
      const points = racer.crowd - seen[team];
      if (points < 1) return;
      seen[team] = racer.crowd;
      const from = place(racer.s);
      waves.push({
        team,
        from,
        next: from,
        front: from * section,
        reach: Math.min(360, 120 + points * 0.6),
        points,
      });
    });
    for (const wave of waves) {
      wave.front += pace * dt;
      const end = Math.min(last, wave.from + Math.floor(wave.reach / section));
      while (wave.next <= end && wave.next * section <= wave.front) {
        const distance = (wave.next - wave.from) * section;
        const block = blocks[wave.next++];
        block.support[wave.team] +=
          wave.points * Math.max(0, 1 - distance / wave.reach);
        paint(block);
      }
      if (wave.next > end) wave.reach = 0;
    }
    waves = waves.filter((wave) => wave.reach);
  }
  // Number of fans for each team between two positions.
  function count(from = 0, to = Infinity) {
    const near = people.filter((p) => p.s >= from && p.s < to);
    return teams.map((_, team) => near.filter((p) => p.team === team).length);
  }
  return { update, reset, count };
}
