// Node runs this file directly in the checks, so the import needs its extension.
import { course } from "./courses.ts";

export const length = course.length;
// The karts wait here on the start hill, before the 0 m mark.
export const startLine = course.start;
// Karts wait in the middle of these painted lanes.
export const lanes = [-7.2, -2.4, 2.4, 7.2];
// The road and scenery begin a little behind them.
export const roadStart = startLine - 16;
// Distance from the start to the finish.
export const fullLength = length - startLine;
// A wrecked kart scrapes along walls and loses part of the usual speed.
const wreckedWallDrag = 0.6;
// Distance and downhill grade (positive downhill). Blend each change with
// a cosine and integrate it so road height and acceleration stay continuous.
const profile = course.profile;
const grades: number[] = [],
  heights: number[] = [];
// The road goes on level behind the start hill.
const top = profile[0][0];
let section = 0;
for (let s = top; s <= length + 150; s++) {
  while (section < profile.length - 2 && s > profile[section + 1][0]) section++;
  const [start, a] = profile[section],
    [end, b] = profile[section + 1];
  grades[s - top] =
    a +
    (b - a) *
      0.5 *
      (1 - Math.cos(Math.PI * Math.min(1, (s - start) / (end - start))));
}
// Heights are measured from the 0 m mark.
const drop = (k: number) => (grades[k - 1] + grades[k]) / 2;
heights[-top] = 0;
for (let k = 1 - top; k < grades.length; k++)
  heights[k] = heights[k - 1] - drop(k);
for (let k = -top; k > 0; k--) heights[k - 1] = heights[k] + drop(k);
function sample(values: number[], s: number) {
  const k = Math.floor(s),
    i = k - top;
  return values[i] + (values[i + 1] - values[i]) * (s - k);
}
export const grade = (s: number) => (s < top ? 0 : sample(grades, s));
export const elevation = (s: number) =>
  s < top ? heights[0] : sample(heights, s);
// Uphill sections steep enough to stop a kart which arrives without speed.
export const climbs: { start: number; end: number }[] = [];
for (let s = 0; s < length; s++) {
  if (grade(s) > -0.15) continue;
  const start = s;
  let steepest = 0;
  for (; s < length && grade(s) <= -0.15; s++)
    steepest = Math.min(steepest, grade(s));
  if (steepest < -0.2) climbs.push({ start, end: s });
}
export const climbAt = (s: number) =>
  climbs.find((c) => s >= c.start && s < c.end);
// How hard a kart struggles uphill, from 0 at speed to 1 at a crawl. Only for
// show: the physics slows every kart in the same way.
export const strain = (r: Race) =>
  climbAt(r.s) && r.grounded && r.wheelCount && !r.result && !r.roll
    ? Math.min(1, Math.max(0, (17 - r.v) / 8.5))
    : 0;
// Below this speed (m/s) a climb counts as stalled. The low-speed help then
// carries most of the kart.
export const stallSpeed = 10;
export const ramps = course.ramps.map(([s]) => s);
const lip = course.pit.ramp;
export const pit = {
  start: lip + 3,
  end: lip + 3 + course.pit.length,
  side: 0,
};
export const puddles = course.puddles.map(([start, side]) => ({
  start,
  end: start + 8,
  side,
}));
export const water = [pit, ...puddles];
// Half the road, with slightly rounded ends. Shared by tires and rendering.
export function waterBounds(zone: typeof pit, s: number) {
  if (!zone.side) return [-7.8, 7.8];
  const u = (s - zone.start) / 4 - 1;
  const half =
    2.65 * Math.sqrt(Math.max(0, 1 - u ** 4)) * (0.96 + 0.04 * Math.sin(4 * s));
  const mid = 2.85 * zone.side;
  return [mid - half, mid + half];
}
// The road widens from start, divides at split, meets at join and is back to
// its normal width at end. Route -1 has a jump. Route 1 has a slalom
// and a cardboard wall, which costs about as much speed as the landing.
export type Route = -1 | 0 | 1;
export const fork = {
  start: course.fork,
  end: course.fork + 240,
  split: 0,
  join: 0,
  ramp: course.fork + 105,
  wall: course.fork + 130,
};
const blend = 80;
export function spread(s: number) {
  const u = Math.min(s - fork.start, fork.end - s) / blend;
  return u <= 0 ? 0 : 8 * (1 - Math.cos(Math.PI * Math.min(1, u)));
}
// The start is wide enough for four karts side by side.
export function apron(s: number) {
  const { width, hold, end } = course.apron;
  const u = Math.min(1, Math.max(0, (end - s) / (end - hold)));
  return width * 0.5 * (1 - Math.cos(Math.PI * u));
}
// Extra half width of the undivided road.
export const extra = (s: number) => spread(s) + apron(s);
// Divide where the two half roads are wide enough to stand side by side.
fork.split = fork.start + (blend / Math.PI) * Math.acos(1 - 6.8 / 8);
fork.join = fork.start + fork.end - fork.split;
// Lateral distance from the main centre line to the centre of a route.
export function offset(s: number, route: Route) {
  if (!route) return 0;
  const t = (s - fork.start - 60) / 120;
  const slalom =
    route > 0 && t > 0 && t < 1
      ? 3.2 * Math.sin(3 * Math.PI * t) * Math.sin(Math.PI * t) ** 2
      : 0;
  return route * spread(s) + slalom;
}
const rate = (f: (s: number) => number, s: number) => f(s + 0.5) - f(s - 0.5);
export const rampsOn = (route: Route) =>
  route < 0 ? [fork.ramp] : route ? [] : ramps;
export const rampSide = (r: number) =>
  course.ramps.find(([s]) => s === r)?.[1] ?? -1;
export const walls = course.walls;
export const isWall = (s: number) => s === fork.wall || walls.includes(s);
// Rows of hay bales reach almost to the middle from alternating sides, so
// karts must weave through. Side -1 blocks the left and leaves the right open.
export const hayRows = course.hayRows;
const bale = { width: 1.5, count: 4 };
// Pass on the open side, close to the bales to keep the swing short.
export const hayGap = (side: number) => -side * 2;
const singles = course.singles.map(([s, x]) => [s, x, 0]);
// One loose crate on each route.
const routeSingles = [
  [fork.start + 158, 3, -1],
  [fork.start + 158, 3, 1],
];

// A wall spans both shoulders. Only the lower row is struck directly.
const wallRow = (s: number, route: Route) =>
  Array.from({ length: 7 }, (_, i) => [s, (i - 3) * 2.03, route]);
export const obstacles = [
  ...singles,
  ...routeSingles,
  ...walls.flatMap((s) => wallRow(s, 0)),
  ...wallRow(fork.wall, 1),
  ...hayRows.flatMap(([s, side]) =>
    Array.from({ length: bale.count }, (_, i) => [
      s,
      side * (5.75 - i * bale.width),
      0,
      side,
    ]),
  ),
];
export const boxes = obstacles.flatMap(([s, x, route, hay = 0], index) =>
  Array.from(
    {
      length:
        isWall(s) || Math.abs(x) > 2.5 * Math.abs(hay || Infinity) ? 2 : 1,
    },
    (_, level) => ({
      s,
      x,
      route: route as Route,
      // Side of a hay row, or 0 for cardboard.
      hay,
      level,
      index,
    }),
  ),
);
// Each bend changes the road's heading gradually over a fixed distance.
export const turns = course.bends.map((b) => b.at);
const bendAt = new Map(course.bends.map((b) => [b.at, b]));
// Banked bends are as tight as the others, but the outside rises like a bowl.
// A kart which rides up there needs no brakes, while the inside throws it out.
export const banks = turns.filter((t) => bendAt.get(t)!.bank);
export const isBank = (turn: number) => banks.includes(turn);
// Gentle bends need no brakes and no warning.
export const isGentle = (turn: number) => !!bendAt.get(turn)?.gentle;
// Share of the usual corner speed which a bend allows.
export const pace = (turn: number) => bendAt.get(turn)?.pace ?? 1;
// The next bend to prepare for, which is still ahead or less than a given
// distance behind.
export const nextBend = (s: number, behind = (t: number) => reach(t)) =>
  turns.find((t) => !isGentle(t) && t > s - behind(t));
// Shown before the start. Everything is worked out from the layout.
export const facts = {
  drop: elevation(startLine) - elevation(length),
  tight: turns.filter((t) => !isGentle(t) && !isBank(t) && pace(t) <= 1).length,
  climbs: climbs.length,
  // The fork adds one on its left route.
  jumps: ramps.length + 1,
};
// Half the length of a bend.
export const reach = (turn: number) => bendAt.get(turn)!.half;
// Direction of the outside: -1 is left.
export const outside = (turn: number) => -Math.sign(bendAt.get(turn)!.bend);
const bowl = { height: 4, inner: -4, rim: 7.9, back: 10.8, foot: 18 };
const bankEnd = 44;
export const bankAt = (s: number) =>
  banks.find((t) => Math.abs(s - t) < bankEnd);
const ease = (u: number) =>
  0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));
// Height of a bank above the road's own grade, x metres from the centre line.
// Behind the rim is a flat terrace for the crowd, then a slope to the ground.
export function rise(s: number, x: number) {
  const turn = bankAt(s);
  if (turn === undefined) return 0;
  const u = x * outside(turn);
  if (u <= bowl.inner) return 0;
  const curve =
    Math.min(1, (u - bowl.inner) / (bowl.rim - bowl.inner)) ** 2 *
    (1 - ease((u - bowl.back) / (bowl.foot - bowl.back)));
  return bowl.height * ease((bankEnd - Math.abs(s - turn)) / 26) * curve;
}
export const crossSlope = (s: number, x: number) =>
  rise(s, x + 0.5) - rise(s, x - 0.5);
// The road curls up into a closed pipe and flattens out again at the far end.
// Across it, x is measured along the surface, so it runs right round the wall.
export const pipe = { ...course.pipe, mouth: 16, radius: 5.5 };
// Share of the full curvature, from 0 on the flat road to 1 inside the pipe.
export const pipeAt = (s: number) =>
  ease(Math.min(s - pipe.start, pipe.end - s) / pipe.mouth);
// Half the surface from edge to edge. The sides first rise within the width of
// the road, then close over the top. A closed pipe has no edges.
export function pipeHalf(s: number, edge: number) {
  const bend = pipeAt(s),
    k = bend / pipe.radius;
  if (k < 1e-6) return edge;
  const upright = pipe.radius / edge;
  if (bend < upright) return Math.asin(k * edge) / k;
  return (Math.PI / 2 / k) * (1 + (bend - upright) / (1 - upright));
}
// Position across the road, height and lean of a point on the surface.
export function curl(s: number, x: number) {
  const k = pipeAt(s) / pipe.radius,
    angle = k * x;
  return k < 1e-6
    ? { across: x, up: 0, angle: 0 }
    : { across: Math.sin(angle) / k, up: (1 - Math.cos(angle)) / k, angle };
}
export const limit = 58;
export function center(s: number, route: Route = 0) {
  let x = 0;
  for (const { at, bend, half } of course.bends) {
    const d = s - at;
    if (d < -half) break;
    const a = Math.min(half, d);
    x +=
      (bend / 2) *
      (a +
        half -
        (Math.cos((a * Math.PI) / (2 * half)) * 2 * half) / Math.PI +
        2 * Math.max(0, d - half));
  }
  const u = Math.max(0, Math.min(44, s - 22));
  return (
    x + course.lead * ((u * u) / 88 + Math.max(0, s - 66)) + offset(s, route)
  );
}
export const heading = (s: number, route: Route = 0) =>
  center(s + 0.5, route) - center(s - 0.5, route);
// Height of the road including banks and the lower half of the pipe, for loose
// items in world coordinates.
export function surface(s: number, worldX: number) {
  const x = worldX - center(s),
    k = pipeAt(s) / pipe.radius;
  if (k > 1e-6 && Math.abs(x) < Math.min(5.6, 0.95 / k))
    return elevation(s) + (1 - Math.sqrt(1 - (k * x) ** 2)) / k;
  return elevation(s) + (bankAt(s) === undefined ? 0 : rise(s, x));
}
export const bumps = course.bumps;
export function ground(s: number, side = 0, route: Route = 0) {
  for (const r of rampsOn(route))
    if (side === rampSide(r) && s >= r - 9 && s <= r)
      return (s - r + 9) * 0.245;
  return s > bumps.start && s < bumps.end
    ? 0.035 * (1 - Math.cos(((s - bumps.start) * Math.PI) / 4))
    : 0;
}

// Lengths in metres, total mass in kg, front axle load in percent.
// Coefficients scale the original arcade handling around this reference kart.
export const standard = Object.freeze({
  wheelbase: 2.12,
  track: 2.38,
  mass: 140,
  durability: 100,
  length: 3.1,
  width: 2.7,
  front: 50,
  height: 0.72,
  diameter: 0.9,
  tireWidth: 0.24,
  lock: 28,
  braking: 100,
  brakeLife: 100,
  drag: 100,
  rolling: 100,
  spring: 100,
  damping: 100,
});
// How fast braking uses up the brakes, the same on every course. The standard
// kart, slowing to 58 km/h at each tight bend of Scrap Hill, runs out of them
// at about two thirds of the course.
const brakeWear = 2.24;
export type Spec = { -readonly [K in keyof typeof standard]: number };
export function dynamics(p: Spec) {
  const massRatio = standard.mass / p.mass;
  const roll = ((p.height / standard.height) * standard.track) / p.track;
  const radius = p.diameter / 2;
  const balance = p.front / 50;
  const steer =
    (((standard.wheelbase / p.wheelbase) * Math.tan((p.lock * Math.PI) / 180)) /
      Math.tan((standard.lock * Math.PI) / 180)) *
    Math.sqrt(balance);
  // Width stands for the whole tire, so it matters more than on a real kart.
  // Tires carry a heavier kart slightly less well for its weight.
  const grip =
    (Math.pow(massRatio, 0.1) *
      Math.pow(p.tireWidth / standard.tireWidth, 0.9)) /
    Math.sqrt(roll);
  const yaw =
    (massRatio * (standard.length ** 2 + standard.width ** 2)) /
    (p.length ** 2 + p.width ** 2);
  const brake = Math.min(
    1.35 * grip,
    ((p.braking / 100) * massRatio * standard.diameter) / p.diameter,
  );
  return {
    massRatio,
    roll,
    radius,
    balance,
    steer,
    grip,
    yaw,
    brake,
    // The same air force slows a heavy kart less.
    drag: 0.00265 * (p.drag / 100) * massRatio,
    // The gravity used here already includes the standard rolling resistance.
    rolling: 0.6 * (p.rolling / 100 - 1),
    wear: brakeWear / massRatio / (p.brakeLife / 100),
    spring: (p.spring / 100) * massRatio,
    damping: (p.damping / 100) * massRatio,
    edge: 6.65 + (standard.width - p.width) / 2,
    target: Math.round(limit * Math.sqrt(grip)),
  };
}
// A second loop pays more, because failing it wrecks the kart.
const loopPoints = [500, 1000];
// A wall blocks the whole road, so everybody gets these points. A single crate
// usually costs 0.1 to 0.2 s, or 15 to 30 time points, so it pays slightly.
const smashPoints = { wall: 100, box: 50 };
// Sliding tires waste some of the speed spent on going round the pipe. The
// standard kart gets round once from about 140 km/h, and twice from about
// 155 km/h if it turns in right at the entrance. climbSpeed, in m/s, is where
// its steering is as strong in the pipe as on the road.
const climbCost = 1.65;
const climbSpeed = 32;
// Hot tires slide more on the second lap. A kart that is too slow for it drops
// from the ceiling instead of getting round.
const secondLap = { cost: 2, speed: 1.3 };
// Speeds at which one side on a ramp turns the standard kart over: 133 km/h is
// enough to land on the roof and 142 km/h to roll all the way round. Karts pass
// most ramps at about 130 km/h, so a roll takes a fast run.
// Low and wide karts need more.
const roofSpeed = 37;
const rollSpeed = 39.5;
// Far enough for working brakes to slow a kart down to a gentle touch.
export const cushionAt = length + 50;
const runoutTime = 5;
const touchSpeed = 4;
// Faster than this (m/s), the cushion takes the rest of the kart apart.
const wreckSpeed = 15;
// A bare frame scraping along the road. Gravity still wins on steep slopes.
// Once slow it digs in, or it would creep down some hills for a long time.
const frameFriction = (v: number) => 0.6 + 0.35 * Math.max(0, 1 - v / 6);
const restitution = 0.36;
// With the tire gone the stub axle scrapes the road lower down, as a share of
// the tire radius.
const frameDrop = 0.65;
export class Race {
  distancePoints = 0;
  stuntPoints = 0;
  debrisPoints = 0;
  smashPoints = 0;
  // A kart can strike two columns of a wall at once. Each wall pays only once.
  private smashed = new Set<number>();
  rolls = 0;
  get damagePoints() {
    return Math.round((100 - this.body) * 10);
  }
  get wheelPoints() {
    return (4 - this.wheelCount) * 300;
  }
  get crowd() {
    return (
      this.distancePoints +
      this.stuntPoints +
      this.debrisPoints +
      this.smashPoints +
      this.waterPoints +
      this.damagePoints +
      this.wheelPoints
    );
  }
  // Where things first went wrong before the line, for the result screen.
  brakesGoneAt: number | null = null;
  wheelLostAt: number | null = null;
  stalledAt: number | null = null;
  cheerAt = -10;
  cheerText = "";
  private cheer(label: string, points: number) {
    this.cheerAt = this.time;
    this.cheerText = label + " +" + points;
    this.scored(label, points);
  }
  scored = (_label: string, _points: number) => {};
  result: ReturnType<Race["score"]> | null = null;
  coastTime = 0;
  impactTime = -1;
  impactSpeed = 0;
  // Time after the line at which the kart stopped or reached the cushion.
  restAt = -1;
  stopped = false;
  // Nothing more will happen to this kart.
  get over() {
    return this.stopped || this.gameOver;
  }
  private score() {
    const finished = this.s >= length;
    // Sliding on after the last wheel must not cost a retired kart any points.
    const time = finished ? this.time : this.lastWheelAt;
    const progress = Math.min(
      1,
      Math.max(0, (this.s - startLine) / fullLength),
    );
    const timePoints =
      time > 0 ? Math.round((1_000_000 * progress ** 2) / time) : 0;
    const lastWheelPoints = finished && this.wheelCount === 1 ? 2000 : 0;
    const slidePoints = finished && !this.wheelCount ? 2500 : 0;
    const finishPoints = finished ? 1500 : 0;
    const crowd = this.crowd + lastWheelPoints + slidePoints + finishPoints;
    return Object.freeze({
      finished,
      progress,
      time,
      // The cushion may still wreck the kart, but only for show.
      body: this.body,
      timePoints,
      distancePoints: this.distancePoints,
      stuntPoints: this.stuntPoints,
      debrisPoints: this.debrisPoints,
      smashPoints: this.smashPoints,
      waterPoints: this.waterPoints,
      damagePoints: this.damagePoints,
      wheelPoints: this.wheelPoints,
      lastWheelPoints,
      slidePoints,
      finishPoints,
      crowd,
      total: timePoints + crowd,
    });
  }
  // Full force unless less is needed (m/s²). Softer braking also wears less.
  private applyBrakes(dt: number, needed = Infinity) {
    const before = this.brake;
    const force = () =>
      this.tuning.brake * (this.brake > 40 ? 19 : 13 + this.brake * 0.15);
    const share = Math.min(1, needed / force());
    this.brake = Math.max(
      0,
      this.brake -
        // Stopping a heavier kart puts more energy into the brakes.
        dt *
          share *
          this.tuning.wear *
          Math.min(1, this.v / 2) *
          (1.8 + 0.0058 * this.v ** 2),
    );
    if (before && !this.brake && !this.result) this.brakesGoneAt = this.s;
    this.v = Math.max(0, this.v - dt * share * force());
  }
  // Height of the frame once the kart has settled on what is left of it.
  private rest = 0;
  // Runout is a separate phase. The driver still steers and brakes, but nothing
  // beyond the stripe changes the score.
  coast(dt: number, steer = 0, braking = false) {
    if (!this.result?.finished || this.stopped) return;
    if (!this.coastTime) this.rest = Math.min(0, this.y);
    this.coastTime += dt;
    this.suspension(dt, true);
    const rolls = this.wheelCount > 0,
      down = this.y <= this.rest && !this.roll;
    if (!rolls) steer = 0;
    if (this.restAt < 0) {
      this.steering += (steer - this.steering) * (1 - Math.exp(-14 * dt));
      if (down)
        this.vx +=
          dt *
          (this.steering * this.tuning.steer * Math.min(24, this.v * 2.8) -
            3.7 * this.vx);
    } else {
      this.steering *= Math.exp(-dt * 6);
      this.vx *= Math.exp(-dt * 6);
    }
    this.x += this.vx * dt;
    const side = this.tuning.edge - 0.01;
    if (Math.abs(this.x) > side) {
      this.x = Math.sign(this.x) * side;
      this.vx *= -restitution;
    }
    this.roll =
      Math.sign(this.roll) * Math.max(0, Math.abs(this.roll) - dt * 7);
    this.leanIntoTurn(dt, 0);
    this.heaveAlong(dt, 0);
    // A kart that crosses the line in the air drops back to the road.
    this.vy = this.y > this.rest ? Math.min(0, this.vy) - 20 * dt : 0;
    this.y = Math.max(this.rest, this.y + this.vy * dt);
    const limit = cushionAt - this.spec.length / 2;
    if (this.impactTime < 0) {
      const slope = grade(this.s);
      if (rolls) this.v = Math.max(0, this.v - 1.5 * dt);
      else if (down)
        this.v = Math.max(
          0,
          this.v +
            (dt * (21.64 * slope - 20 * frameFriction(this.v))) /
              Math.hypot(1, slope),
        );
      // Spread the braking over the way left, to nudge the cushion and stop.
      if (rolls && down && braking && this.brake > 0 && this.v > touchSpeed)
        this.applyBrakes(
          dt,
          (this.v ** 2 - touchSpeed ** 2) / (2 * Math.max(0.1, limit - this.s)),
        );
      this.s += this.v * dt;
      if (rolls) this.spin += (this.v * dt) / this.tuning.radius;
      if (this.s >= limit) {
        this.impactTime = this.restAt = this.coastTime;
        this.impactSpeed = this.v;
        this.pitchRate = -this.v * 0.15;
        this.shock = -this.v * 0.11;
        this.v = 0;
        if (this.impactSpeed >= wreckSpeed) this.fallApart();
        else this.event("POOF!", 0);
      } else {
        if (!this.v && this.restAt < 0) this.restAt = this.coastTime;
        // Leave a moment to see where the kart came to rest.
        if (
          (this.restAt >= 0 && this.coastTime - this.restAt > 0.8) ||
          this.coastTime >= runoutTime
        ) {
          this.v = 0;
          if (this.restAt < 0) this.restAt = this.coastTime;
          this.stopped = true;
        }
      }
    }
    if (this.impactTime >= 0) {
      const t = this.coastTime - this.impactTime;
      this.s =
        limit +
        Math.min(1.15, this.impactSpeed * 0.045) *
          Math.sin(t * 12) *
          Math.exp(-4 * t);
      if (t >= 1.3) {
        this.s = limit;
        this.stopped = true;
      }
    }
  }
  // The score is already fixed, so this is only for show.
  private fallApart() {
    this.body = 0;
    this.wheels.forEach((w, i) => {
      if (!w.attached) return;
      w.attached = false;
      this.wheelCount--;
      this.wheelLost(i);
    });
    this.rest = -frameDrop * this.tuning.radius;
    this.tilt = this.incline = 0;
    this.event("TOTAL WRECK!", 0);
  }
  private lastRollS = -Infinity;

  loops = 0;
  pipePlan?: { direction: number; goal: number };
  draft = 0;
  waterPoints = 0;
  wet = 0;
  inWater = false;
  splash = (_deep: boolean) => {};
  private pitDone = false;
  private clearedLip = false;
  private lastPuddle?: typeof pit;
  get tireGrip() {
    // Hold very little lateral grip for 0.8 s after leaving the puddle.
    if (this.lastPuddle) return 1 - 0.92 * Math.min(1, this.wet / 2.2);
    return 1 - this.wet * 0.15;
  }
  private puddleKick(lateralAcceleration: number) {
    // Use the axle weight split for grounded tires. Cornering transfers
    // weight to the outside tires (positive acceleration is a right turn).
    let total = 0;
    let difference = 0;
    for (const w of this.wheels) {
      if (!w.attached || w.gap > 0.003) continue;
      const weight = w.front ? this.spec.front : 100 - this.spec.front;
      total += weight;
      difference += w.side * weight;
    }
    if (!total) return;
    const transfer =
      (2 * this.spec.height * lateralAcceleration) / (this.spec.track * 20);
    const imbalance = difference / total - transfer;
    // Ignore solver noise near 50:50. Reach full kick at a 70:30 split.
    const strength = Math.min(1, (Math.abs(imbalance) - 0.02) / 0.38);
    if (strength <= 0) return;
    // The rear slides toward the loaded side, turning the nose away from it.
    const kick = Math.sign(imbalance) * strength * Math.min(1, this.v / 25);
    this.steering = -kick;
    this.yawRate -= 12 * kick;
    this.vx += 2.2 * kick;
  }
  private crossWater(from: number, dt: number, lateralAcceleration: number) {
    this.wet = Math.max(0, this.wet - dt);
    if (from < pit.start && this.s >= pit.start)
      this.clearedLip = !this.grounded && this.launched && this.y > 0;
    let touching = false;
    for (const zone of water) {
      if (
        from >= zone.end ||
        this.s < zone.start ||
        !this.grounded ||
        this.route
      )
        continue;
      const [left, right] = waterBounds(zone, this.s);
      if (
        this.x + this.spec.track / 2 < left ||
        this.x - this.spec.track / 2 > right
      )
        continue;
      const deep = zone === pit;
      const distance = Math.max(
        0,
        Math.min(this.s, zone.end) - Math.max(from, zone.start),
      );
      // Distance-based loss, independent of frame rate and entry speed.
      this.v *= (deep ? 0.7 : 0.925) ** (distance / (zone.end - zone.start));
      touching = true;
      this.wet = deep ? 2 : 3;
      // Skimming the same rippled edge twice must not give a second kick.
      if (deep) this.lastPuddle = undefined;
      else if (this.lastPuddle !== zone) {
        this.lastPuddle = zone;
        if (!this.roof) this.puddleKick(lateralAcceleration);
      }
      if (!this.inWater) this.splash(deep);
      if (deep && !this.pitDone) {
        this.pitDone = true;
        if (this.v >= 60 / 3.6 || this.clearedLip) {
          this.waterPoints += 100;
          this.cheer("BIG SPLASH!", 100);
        }
      }
    }
    this.inWater = touching;
    if (!this.pitDone && this.s >= pit.end) {
      this.pitDone = true;
      if (this.clearedLip) {
        this.waterPoints += 200;
        this.cheer("CLEAN JUMP!", 200);
      }
    }
  }
  // Angle travelled round the pipe since entering it or falling off its wall.
  turned = 0;
  // Lean left over from a fall, which settles onto the surface.
  private settle = 0;
  private airTime = 0;
  // Free flight inside the pipe, in the plane across the road.
  falling: null | {
    across: number;
    up: number;
    vx: number;
    vy: number;
    angle: number;
    spin: number;
  } = null;
  // Where the kart is across the road, for drawing and contacts.
  get pose() {
    if (this.falling) return this.falling;
    const at = curl(this.s, this.x);
    return { ...at, angle: at.angle + this.settle };
  }
  // The wall can only push. Once the kart is too slow to press against it,
  // gravity takes over.
  private detach() {
    const { across, up, angle } = curl(this.s, this.x);
    this.falling = {
      across,
      up,
      angle: angle + this.settle,
      vx: this.vx * Math.cos(angle),
      // Where the top opens, climbing speed must not throw the kart skyward.
      vy: Math.min(
        pipeAt(this.s) === 1 ? Infinity : 1,
        this.vx * Math.sin(angle),
      ),
      spin: (this.vx * pipeAt(this.s)) / pipe.radius,
    };
    this.settle = 0;
    this.airTime = 0;
    this.grounded = false;
  }
  private drop(dt: number) {
    const f = this.falling!;
    const k = pipeAt(this.s) / pipe.radius,
      half = pipeHalf(this.s, this.tuning.edge);
    f.vy -= 20 * dt;
    f.across += f.vx * dt;
    f.up += f.vy * dt;
    if (f.up > 2 * pipe.radius) {
      f.up = 2 * pipe.radius;
      f.vy = Math.min(0, f.vy);
    }
    // The rolled-up sides and the barriers keep the kart on the course.
    const wall =
      k * half > Math.PI / 2 ? 1 / k : Math.abs(curl(this.s, half).across);
    if (Math.abs(f.across) > wall) {
      f.across = Math.sign(f.across) * wall;
      f.vx = 0;
    }
    f.angle += f.spin * dt;
    const before = this.airTime;
    this.airTime += dt;
    if (before < 0.2 && this.airTime >= 0.2) this.event("LOSING GRIP!", 0);
    let angle = 0;
    if (k > 1e-6) {
      const radius = 1 / k;
      if (Math.hypot(f.across, radius - f.up) < radius) return;
      angle = Math.atan2(f.across, radius - f.up);
    } else if (f.up > 0) return;
    // Speed into the surface, and speed kept along it.
    const into = f.vx * Math.sin(angle) - f.vy * Math.cos(angle);
    if (into <= 0) return;
    const x = k > 1e-6 ? angle / k : f.across;
    this.x = Math.max(0.05 - half, Math.min(half - 0.05, x));
    const along = f.vx * Math.cos(angle) + f.vy * Math.sin(angle);
    const off = Math.atan2(
      Math.sin(f.angle - angle),
      Math.cos(f.angle - angle),
    );
    this.falling = null;
    this.grounded = true;
    this.y = this.vy = 0;
    this.settle = off;
    this.vx = along;
    // A short skip along the wall is no fall.
    if (into < 3 && Math.abs(off) < 0.6) return;
    this.vx *= 0.5;
    this.turned = 0;
    // Damage earns points, so a failed second lap must cost the first one.
    // Take it before the impact, which can end the race and fix the score.
    if (this.loops === 1) {
      this.loops = 0;
      this.stuntPoints -= loopPoints[0];
      this.cheerAt = this.time;
      this.cheerText = "LOOP LOST -" + loopPoints[0];
      this.scored("LOOP LOST", -loopPoints[0]);
    }
    // Too far over to land on the wheels.
    if (Math.abs(off) > 2) {
      this.roof = true;
      this.slide = 0.6;
      this.roll = Math.sign(off) * Math.PI;
      this.settle = off - this.roll;
    }
    const hard = Math.min(13, into);
    this.v *= 0.88;
    this.shock = -Math.min(3.8, hard * 0.36);
    this.recovery = Math.min(1, hard * 0.07);
    this.impact(
      0.5 * this.spec.mass * hard ** 2,
      900,
      0.9 + (0.5 * Math.abs(off)) / Math.PI,
      this.wheels.map((w) => (w.side === Math.sign(-off) ? 2 : 1)),
    );
    this.event(
      this.roof ? "UPSIDE DOWN!" : "PIPE CRASH!",
      this.lastDamage > 25 ? 4 : 0,
    );
  }

  readonly spec: Readonly<Spec>;
  readonly tuning: ReturnType<typeof dynamics>;
  constructor(spec: Spec = standard) {
    this.spec = Object.freeze({ ...spec });
    this.tuning = dynamics(this.spec);
  }

  // Steers along bends by itself, although not enough to replace the driver.
  assist = true;
  s = startLine;
  // Measured from the centre of the current route.
  x = 0;
  route: Route = 0;
  v = 0;
  vx = 0;
  y = 0;
  vy = 0;
  time = 0;
  brake = 100;
  body = 100;
  roll = 0;
  cool = 0;
  air = 0;
  bestJump = 0;
  steering = 0;
  driverLean = 0;
  private leanRate = 0;
  private leanIntoTurn(dt: number, lateralForcePerKg: number) {
    const target =
      0.48 * Math.tanh(lateralForcePerKg / 14) * Math.min(1, this.v / 10);
    this.leanRate +=
      dt * (145 * (target - this.driverLean) - 19 * this.leanRate);
    this.driverLean += dt * this.leanRate;
  }
  // How hard the driver heaves to keep a slow kart moving, from 0 to 1, and
  // where in the stroke they are. Only for show: it follows the low-speed help
  // and gives nothing back.
  heave = 0;
  private stroke = 0;
  private heaveAlong(dt: number, help: number) {
    const target = Math.min(1, Math.max(0, help / 3));
    this.heave += (target - this.heave) * (1 - Math.exp(-5 * dt));
    if (this.heave < 0.01) this.stroke = 0;
    else this.stroke += dt * 7.5;
  }
  // Forward lean in radians: a slow wind-up backwards, then a quick shove.
  get rocking() {
    const swing = Math.sin(this.stroke - 0.5 * Math.cos(this.stroke) + 0.5);
    return this.heave * (0.06 + 0.36 * swing);
  }
  load = 0;
  compression = 0;
  shock = 0;
  pitch = 0;
  pitchRate = 0;
  bank = 0;
  bankRate = 0;
  skid = 0;
  yawRate = 0;
  recovery = 0;
  rebound = false;
  // Resolve the landing impulse in road coordinates. The first axle to
  // touch compresses the suspension and the angled tires kick sideways.
  private land() {
    const impact = Math.min(14, Math.max(0, -this.vy));
    const slip = Math.tanh(this.vx / 6 + this.steering * 0.85 + this.bank * 2);
    this.shock = -Math.min(3.8, impact * 0.36);
    this.pitchRate +=
      (impact * 0.38 * this.tuning.balance * standard.wheelbase) /
      this.spec.wheelbase;
    this.bankRate -= impact * slip * 0.31 * this.tuning.roll;
    this.yawRate += impact * slip * 0.215 * this.tuning.yaw;
    this.vx += impact * slip * 0.39;
    if (this.body > 0)
      this.v *= 1 - Math.min(0.16, impact * (0.002 + 0.011 * slip ** 2));
    this.recovery = Math.min(1, impact * (0.055 + 0.055 * Math.abs(slip)));
    this.vy =
      impact *
      0.22 *
      Math.min(1.55, Math.sqrt(this.tuning.spring) / this.tuning.damping);
    this.rebound = true;
  }
  private suspension(dt: number, down: boolean) {
    this.recovery = Math.max(0, this.recovery - dt * 1.55);
    this.shock +=
      dt *
      (-215 * this.tuning.spring * this.compression -
        10 * this.tuning.damping * this.shock);
    this.compression += this.shock * dt;
    const airborne = !down && !this.rebound;
    const lean = airborne ? this.steering * 0.14 * this.tuning.roll : 0;
    this.bankRate += dt * ((lean - this.bank) * 84 - 7 * this.bankRate);
    this.bank += dt * this.bankRate;
    this.pitchRate += dt * (-127 * this.pitch - 8 * this.pitchRate);
    this.pitch += dt * this.pitchRate;
    this.yawRate += dt * (-48 * this.skid - 5.8 * this.yawRate);
    this.skid += dt * this.yawRate;
  }
  spin = 0;
  collisions = 0;
  peak = 0;
  // Wheel order matches the renderer: front left/right, rear left/right.
  wheels = [-1, 1, -1, 1].map((side, i) => ({
    side,
    front: i < 2,
    attached: true,
    h: 0,
    x: 0,
    z: 0,
    gap: 0,
    normal: 0,
    ramp: false,
  }));
  grounded = true;
  tilt = 0;
  tiltSpeed = 0;
  incline = 0;
  inclineSpeed = 0;
  lastDamage = 0;
  lastEnergy = 0;
  damageAt = -10;
  landings = 0;
  private launched = false;
  private climbing = false;
  private tumbling = false;
  // A roll that stops halfway slides on the roof before tipping back over.
  roof = false;
  private slide = 0;
  private lifted = 0;
  private liftedSide = 0;
  wheelCount = 4;
  // A kart without wheels slides on, and may still reach the finish.
  get gameOver() {
    return !!this.result && !this.result.finished;
  }
  wheelLost = (_i: number) => {};
  lastWheelAt = -10;
  pull = 0;
  // Joules above the absorption budget reach the frame. Transfer and
  // load concentration are gameplay approximations, not material constants.
  private impact(
    energy: number,
    absorption: number,
    transfer: number,
    weights: number[],
  ) {
    this.lastEnergy = energy;
    const amount = (Math.max(0, energy - absorption) * transfer) / 280;
    this.lastDamage = 0;
    if (amount <= 0 || !this.wheelCount) return;
    const before = this.body;
    this.body = Math.max(0, before - (amount * 100) / this.spec.durability);
    this.lastDamage = before - this.body;
    this.damageAt = this.time;
    // A broken frame sheds one wheel at a time, prioritising the loaded corner.
    if (
      !this.body &&
      (before > 0 || amount >= 7) &&
      this.time - this.lastWheelAt > 0.55
    ) {
      let index = -1;
      this.wheels.forEach((w, i) => {
        if (w.attached && (index < 0 || weights[i] > weights[index])) index = i;
      });
      const w = this.wheels[index];
      w.attached = false;
      this.wheelCount--;
      this.lastWheelAt = this.time;
      if (!this.result) this.wheelLostAt ??= this.s;
      this.pull = w.side;
      this.vx += w.side * 3;
      this.yawRate += w.side * 2.4;
      this.cheer("WHEEL LOST", 300);
      this.wheelLost(index);
      this.shock = -3;
    }
  }
  private vertical(dt: number) {
    const p = this.spec;
    const slope = grade(this.s);
    const dir = heading(this.s, this.route);
    const yaw =
      Math.atan2(dir + this.vx / Math.max(10, this.v), Math.hypot(1, slope)) +
      this.skid;
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    const half = p.track / 2;
    // Inertia per unit mass about the longitudinal and lateral axes.
    const ix = half ** 2 * 0.76 + p.height ** 2 * 0.6;
    const iz = p.wheelbase ** 2 * 0.21 + p.height ** 2 * 0.6;
    if (this.launched) {
      if (Math.abs(this.tilt) > this.lifted) {
        this.lifted = Math.abs(this.tilt);
        this.liftedSide = Math.sign(this.tilt);
      }
    }
    // Vertical velocity is relative to the road during a jump.
    if (!this.grounded)
      this.vy += this.v * (slope - grade(this.s - this.v * dt));
    this.vy -= 20 * dt;
    this.y += this.vy * dt;
    this.tilt += this.tiltSpeed * dt;
    this.incline += this.inclineSpeed * dt;
    const incoming = this.vy,
      omega = this.tiltSpeed,
      pitchSpeed = this.inclineSpeed;
    let deepest = 0;
    for (const w of this.wheels) {
      w.x = w.side * half;
      w.z = (w.front ? 1 - p.front / 100 : -p.front / 100) * p.wheelbase;
      const ahead = ((w.front ? 1 : -1) * p.wheelbase) / 2;
      const station = this.s + (ahead * cos - w.x * sin) / Math.hypot(1, slope);
      const lateral =
        this.x +
        center(this.s, this.route) -
        center(station, this.route) +
        w.x * cos +
        ahead * sin;
      const r = rampsOn(this.route).find(
        (r) => station >= r - 9 && station <= r,
      );
      const base = this.y + w.x * this.tilt + w.z * this.incline;
      const rise =
        r === undefined ? 0 : ground(station, rampSide(r), this.route);
      const overlap =
        r === undefined
          ? 0
          : Math.max(
              0,
              Math.min(1, 0.5 + (lateral * rampSide(r)) / p.tireWidth),
            );
      // Do not teleport a low wheel onto the tall vertical side of a ramp.
      w.ramp = overlap > 0 && (w.ramp || rise < base + 0.23);
      w.h = w.ramp ? rise * overlap : ground(station);
      w.gap = base - w.h + (w.attached ? 0 : this.tuning.radius * frameDrop);
      w.normal = w.ramp ? 0.245 * this.v * overlap : 0;
      deepest = Math.max(deepest, -w.gap);
    }
    // One side leaves the end of a ramp high above the other. With enough speed
    // the kart rolls right over instead of dropping back onto that side.
    const climbing = this.wheels.some((w) => w.ramp);
    const momentum = this.v * this.tuning.roll;
    if (
      this.climbing &&
      !climbing &&
      !this.roll &&
      Math.abs(this.tilt) > 0.5 &&
      momentum > roofSpeed
    ) {
      this.tumbling = true;
      this.launched = true;
      this.rebound = false;
      this.roof = momentum < rollSpeed;
      this.slide = this.roof ? 1.1 : 0;
      this.roll = -Math.sign(this.tilt) * 2 * Math.PI;
      // High enough to finish the half or the full turn before landing.
      this.vy = this.roof ? 5 : 9;
      this.y += 0.01;
      this.event(this.roof ? "ROLLING OVER!" : "BARREL ROLL!", 5);
      for (const w of this.wheels) w.gap = Math.max(w.gap, 0.01);
    }
    this.climbing = climbing;
    const contacts = this.wheels.filter((w) => w.gap <= 0.003);
    this.grounded = contacts.length > 0;
    if (!this.grounded) {
      if (!this.rebound) {
        this.air += this.v * dt;
        if (this.launched && this.air > 0.5) {
          this.inclineSpeed +=
            (-16 * this.incline - 5 * this.inclineSpeed) * dt;
          // The roll is drawn separately, so the frame levels out under it.
          const level = this.tumbling && !this.roof ? 4 : 1;
          this.tiltSpeed += level * (-8 * this.tilt - 3 * this.tiltSpeed) * dt;
        }
      }
      return;
    }
    const onRamp = contacts.some((w) => w.ramp);
    if (onRamp && !this.launched) {
      this.launched = true;
      this.lifted = 0;
      this.liftedSide = 0;
    }

    const sideDrop =
      this.lifted > 0.38 &&
      Math.abs(this.tilt) < 0.32 &&
      contacts.some(
        (w) =>
          w.x * this.liftedSide > 0 &&
          -incoming - w.x * omega - w.z * pitchSpeed > 1,
      );
    const landing =
      this.launched && !onRamp && (this.air > 0.5 || sideDrop) && !this.rebound;
    // Project closing velocities at each contact onto the supporting plane.
    // The off-centre impulses also change roll and pitch angular velocity.
    for (let pass = 0; pass < 8; pass++)
      for (let i = 0; i < contacts.length; i++) {
        const w = contacts[pass % 2 ? contacts.length - 1 - i : i];
        const closing =
          w.normal - this.vy - w.x * this.tiltSpeed - w.z * this.inclineSpeed;
        if (closing <= 0) continue;
        const impulse = closing / (1 + (w.x * w.x) / ix + (w.z * w.z) / iz);
        this.vy += impulse;
        this.tiltSpeed += (impulse * w.x) / ix;
        this.inclineSpeed += (impulse * w.z) / iz;
      }
    this.y += deepest;
    if (landing) {
      this.launched = false;
      this.landings++;
      const approach = Math.max(0, -incoming);
      // The roof also scrapes along the road, faster with more speed.
      const scrub =
        0.5 *
        p.mass *
        (0.07 * this.vx ** 2 + (this.roof ? 0.03 * this.v ** 2 : 0));
      const energy =
        scrub +
        0.5 * p.mass * (approach ** 2 + ix * omega ** 2 + iz * pitchSpeed ** 2);
      const share = this.wheels.map(
        (w) =>
          Math.max(0, 1 - (w.gap + deepest) / 0.38) *
          Math.max(0, -incoming - w.x * omega - w.z * pitchSpeed),
      );
      const total = share.reduce((a, b) => a + b, 0);
      const focus =
        share.reduce((a, b) => a + b * b, 0) / Math.max(0.001, total ** 2);
      const stiffness = Math.sqrt(p.spring / 100);
      const protection = 1 + 0.35 * (p.damping / 100 - 1);

      const concentration = 1 + 0.94 * Math.max(0, focus - 0.25);
      // A finished roll lands nearly level. The roof takes a hit badly.
      const lateralLoad = this.tumbling
        ? this.roof
          ? 3
          : 2.8
        : 1 + Math.min(1, this.lifted ** 2) * 2.7;
      // Four equally loaded shocks can absorb more work than a single corner.
      const effectiveWheels = 1 / Math.max(0.25, focus);
      // The roof has no suspension at all.
      const absorbed = this.roof
        ? 600
        : (1400 + 1000 * (effectiveWheels - 1)) * protection;
      const sideImpact =
        (Math.sin(this.tilt) +
          this.liftedSide * Math.min(0.85, this.lifted) * 0.75) *
        approach;
      if (sideDrop || this.tumbling) this.air = 0;
      const jump = Math.round(this.air * 12);
      this.distancePoints += jump;
      if (jump) this.cheer("AIR " + this.air.toFixed(1) + " m", jump);
      this.impact(
        energy,
        absorbed,
        (stiffness / protection) * concentration * lateralLoad,
        share,
      );
      this.bankRate -= sideImpact * 0.55;
      this.vx -= sideImpact * 0.58;
      this.yawRate -= sideImpact * 0.32;
      this.tiltSpeed = -this.tilt * 4;
      this.inclineSpeed = -this.incline * 4;
      this.vy = incoming;
      this.land();
      this.bestJump = Math.max(this.bestJump, this.air);
      this.event(
        this.tumbling
          ? this.roof
            ? "UPSIDE DOWN!"
            : "HARD LANDING!"
          : sideDrop
            ? "SIDE SLAM!"
            : "JUMP " + this.air.toFixed(1) + " m!",
        this.body === 0 ? 8 : this.lastDamage > 25 ? 4 : 0,
      );
      this.tumbling = false;
    } else if (!onRamp) {
      if (this.rebound) this.shock = incoming * 0.37;
      this.rebound = false;
      if (contacts.length === 4) {
        this.tiltSpeed *= 0.4;
        this.inclineSpeed *= 0.4;
        if (this.wheelCount === 4 && this.y < 0.004) {
          this.y = 0;
          this.tilt = 0;
          this.incline = 0;
          this.vy = 0;
        }
        this.launched = false;
      }
    }
    this.air = 0;
  }
  private nextDebrisHit = { box: 0, tire: 0, hay: 0 };
  // Rapier resolves the loose body against a kinematic hull. Feed a capped
  // reaction back into the suspension and the four-wheel contact model.
  strikeDebris(
    kind: "box" | "tire" | "hay",
    impulse: number,
    mass: number,
    offset: number,
    low: boolean,
    reward: boolean,
  ) {
    const tire = kind === "tire";
    const speed = Math.min(52, impulse / mass);
    if (this.result || speed < 3 || this.time < this.nextDebrisHit[kind])
      return false;
    this.nextDebrisHit[kind] = this.time + (tire ? 0.32 : 0.22);
    const side = Math.max(-1, Math.min(1, offset / (this.spec.track / 2)));
    const kick = Math.min(1, (speed / 32) * Math.sqrt(this.tuning.massRatio));
    const lift = low && this.grounded;
    const twist = kick * side * this.tuning.roll;
    if (this.body > 0)
      this.v = Math.max(
        0,
        this.v -
          Math.min(
            this.v * 0.13,
            (impulse / this.spec.mass) * (tire ? 1.6 : 3),
          ),
      );
    this.vx -= side * kick * (tire ? 3.4 : 1.1);
    this.yawRate -= side * kick * (tire ? 2.4 : 1.25) * this.tuning.yaw;
    this.bankRate += twist * (tire ? 4 : 1.7) * (low ? 1 : -1);
    this.pitchRate += kick * (tire ? 2.3 : 0.9);
    this.shock = -kick * (tire ? 2 : 1);
    if (lift) {
      this.vy = Math.max(this.vy, kick * (tire ? 4.1 : 1.85));
      this.tiltSpeed += twist * (tire ? 3.2 : 1);
      this.rebound = true;
    }
    const flip = tire && lift && !this.roll && Math.abs(twist) > 0.73;
    if (flip) this.roll = -Math.sign(side) * Math.PI * 2;
    if (reward) {
      const points = tire ? 150 : 75;
      this.debrisPoints += points;
      this.cheer(
        tire ? "TIRE HIT" : kind === "hay" ? "HAY HIT" : "BOX RETURN",
        points,
      );
    }
    const energy = 0.5 * mass * speed ** 2;
    this.impact(
      energy,
      tire ? 120 : 40,
      tire ? 0.34 : 0.12,
      this.wheels.map((w) => (w.side === Math.sign(side) ? 2 : 1)),
    );
    this.event(
      flip
        ? "TIRE FLIP!"
        : tire
          ? "TIRE HIT!"
          : kind === "hay"
            ? "HAY HIT!"
            : "BOX RETURN!",
      tire ? 3 : 0,
    );
    return true;
  }
  hitBox = (_index: number, _offset: number, _speed: number): boolean => true;
  // Heavy bales give way, but each one takes speed and strains the frame.
  private hitHay(bales: number, offset: number) {
    const before = this.v;
    this.v *= (1 - Math.min(0.3, 0.15 * this.tuning.massRatio)) ** bales;
    this.vx -= offset * 1.6;
    this.yawRate -= offset * this.tuning.yaw * 0.5;
    this.pitchRate += Math.min(1.6, before * 0.05);
    this.shock = -1.4;
    this.collisions++;
    // The hay itself soaks up most of the lost energy.
    this.impact(
      0.5 * this.spec.mass * (before ** 2 - this.v ** 2),
      450,
      0.2,
      this.wheels.map(
        (w) => (w.front ? 2 : 0) + (w.side === Math.sign(offset) ? 1 : 0),
      ),
    );
    this.event("HAY CRASH!", 0);
  }
  hits = new Set<number>();
  event = (msg: string, _pieces: number) => {};
  collide(energy: number, dir: number, axis: "wall" | "side" | "end") {
    if (energy <= 450 || this.result) return;
    const side = axis !== "end";
    const severe = side && !this.roof && energy * this.tuning.roll > 7000;
    this.impact(
      energy,
      450,
      0.3,
      this.wheels.map((w) =>
        side
          ? (w.side === dir ? 2 : 0) + (w.front ? 1 : 0)
          : (w.front ? 1 : -1) === dir
            ? 2
            : 0,
      ),
    );
    // Karts exchange momentum in bump(). Only walls add scraping drag.
    if (axis === "wall")
      this.v *=
        1 -
        Math.min(0.8, energy / 23500) * (this.body > 0 ? 1 : wreckedWallDrag);
    if (this.cool <= 0 || severe) {
      this.collisions++;
      this.cool = 0.68;
      if (severe) this.roll = dir * 2 * Math.PI;
      this.event(
        severe ? "BARREL ROLL!" : axis === "wall" ? "CRASH!" : "BUMP!",
        severe ? 5 : 2,
      );
    }
  }
  // Follow the kart round the pipe. Returns true once it comes off the wall.
  private circle(dt: number, hold: number) {
    const closed = pipeAt(this.s) === 1,
      half = Math.PI * pipe.radius;
    if (this.grounded && pipeAt(this.s) > 0)
      this.turned += (this.vx * dt * pipeAt(this.s)) / pipe.radius;
    else if (!pipeAt(this.s)) this.turned = 0;
    if (Math.abs(this.turned) >= 2 * Math.PI) {
      this.turned -= Math.sign(this.turned) * 2 * Math.PI;
      this.loops++;
      const points = loopPoints[Math.min(this.loops, loopPoints.length) - 1];
      const label = this.loops > 1 ? "DOUBLE LOOP" : "PIPE LOOP";
      this.stuntPoints += points;
      this.cheer(label, points);
      this.event(label + "!", 0);
    }
    if (closed && Math.abs(this.x) > half)
      this.x -= Math.sign(this.x) * 2 * half;
    // The far end opens from the top, which drops a kart still up there. Lower
    // down, the shrinking wall guides it back to the road.
    const open = this.s > (pipe.start + pipe.end) / 2 && !closed;
    const rim = pipeHalf(this.s, this.tuning.edge) - 0.01;
    let over = false;
    if (open && Math.abs(this.x) > rim) {
      over = Math.abs(curl(this.s, this.x).angle) > Math.PI / 2;
      if (!over) {
        const side = Math.sign(this.x);
        this.x = side * rim;
        this.vx = side * Math.min(0, side * this.vx);
      }
    }
    if (hold > 0 && !over) return false;
    this.detach();
    return true;
  }
  private get widening() {
    return this.route ? 0 : extra(this.s);
  }
  get offRoad() {
    return Math.abs(this.x) > pipeHalf(this.s, 5.6) + this.widening;
  }
  // Switch between road and route coordinates without moving the kart.
  private follow() {
    const divided = this.s >= fork.split && this.s < fork.join;
    if (divided === (this.route !== 0)) return;
    const next: Route = divided ? (this.x < 0 ? -1 : 1) : 0;
    const shift = (s: number) => offset(s, next) - offset(s, this.route);
    this.x -= shift(this.s);
    this.vx -= rate(shift, this.s) * this.v;
    this.route = next;
  }
  step(dt: number, steer: number, braking: boolean) {
    if (this.gameOver || this.s >= length) return;
    // Without wheels there is nothing left to steer or brake with.
    const sliding = !this.wheelCount;
    if (sliding) {
      steer = 0;
      braking = false;
    }
    this.time += dt;
    this.cool -= dt;
    const rolling = this.roll !== 0;
    if (this.roof && this.grounded && !this.tumbling) this.slide -= dt;
    const onRoof = this.roof && this.slide > 0;
    this.roll =
      Math.sign(this.roll) *
      Math.max(onRoof ? Math.PI : 0, Math.abs(this.roll) - dt * 7);
    if (rolling && !this.roll && this.roof) this.roof = false;
    else if (rolling && !this.roll && this.s - this.lastRollS > 45) {
      this.rolls++;
      this.stuntPoints += 350;
      this.cheer("BARREL ROLL", 350);
      this.lastRollS = this.s;
    }
    // The tires do nothing until the kart is back on its wheels.
    const down = this.grounded && !this.roof;
    // Climbing into a bank costs speed, and leaving it gives the speed back.
    const slope = grade(this.s) - rate((s) => rise(s, this.x), this.s);
    // Keep a little assisted roll if the kart stalls on the uphill.
    const gravity = (21.64 * slope) / Math.hypot(1, slope);
    const drive = sliding
      ? gravity
      : Math.max(gravity, Math.min(2, (8 - this.v) * 0.75));
    const pushing =
      this.grounded && !this.roof && !this.roll && !this.falling && !braking;
    this.heaveAlong(dt, pushing ? drive - gravity : 0);

    const shoulder = this.offRoad;
    if (!(braking && down && this.brake > 0 && this.v === 0))
      this.v +=
        dt *
        ((this.roll && this.body > 0 ? 0 : drive) -
          this.tuning.drag * (1 - 0.15 * this.draft) * this.v ** 2 -
          (down && this.v > 0 ? this.tuning.rolling : 0) -
          (this.roof && this.grounded ? Math.min(7, this.v * 0.6) : 0) -
          (shoulder && down ? 0.32 * this.v : 0));
    if (sliding) {
      if (this.grounded)
        this.v -= (dt * 20 * frameFriction(this.v)) / Math.hypot(1, slope);
      this.v = Math.max(0, this.v);
      if (!this.v && this.grounded && !this.roll) {
        this.result = this.score();
        return;
      }
    }
    if (braking && down && this.brake > 0 && this.v > 0) {
      this.applyBrakes(dt);
      if (!this.brake) this.event("BRAKES GONE! Use the shoulder", 4);
    }
    const curve =
      heading(this.s + 0.5, this.route) - heading(this.s - 0.5, this.route);

    this.peak = Math.max(this.peak, this.v);
    this.steering += (steer - this.steering) * (1 - Math.exp(-14 * dt));
    this.load +=
      (Number(braking && down && this.brake > 0 && this.v > 0) - this.load) *
      (1 - Math.exp(-10 * dt));
    this.suspension(dt, down);
    this.spin +=
      (dt * this.v * Math.hypot(1, heading(this.s, this.route), slope)) /
      this.tuning.radius;
    // The road bends underneath the cart. Lateral tire force is finite even at full lock.
    // A bank leans the kart into the bend and carries part of that force.
    const tilted = crossSlope(this.s, this.x);
    const demand =
      curve * this.v ** 2 + (down ? (20 * tilted) / (1 + tilted ** 2) : 0);
    // Inside the pipe gravity pulls back towards the bottom, while going round
    // presses the kart against the wall.
    const piped = this.falling ? 0 : pipeAt(this.s);
    const around = (piped / pipe.radius) * this.x;
    const pull = 20 * Math.sin(around);
    const hold = Math.cos(around) + ((piped / pipe.radius) * this.vx ** 2) / 20;
    // Speed presses the kart into the bank, which adds grip on the high line.
    const pressed =
      1 +
      Math.max(0, (-tilted * curve * this.v ** 2) / Math.hypot(1, tilted)) / 20;
    const grip = down
      ? this.tuning.grip *
        this.tireGrip *
        (shoulder && !tilted ? 13 : 24) *
        pressed *
        Math.max(0, hold) *
        // Straight wheels grip better, so letting go after a loop is safe.
        (1 + piped * (Math.abs(this.steering) < 0.3 ? 2 : 0)) *
        (1 - 0.72 * this.recovery) *
        (sliding ? 0.2 : 1)
      : this.roof && this.grounded
        ? 5
        : 0;
    const fronts =
      Number(this.wheels[0].attached) + Number(this.wheels[1].attached);
    // Easier than a real wreck, so the last wheel can still avoid a ramp.
    const control = this.roof ? 0 : this.body ? 1 : 0.55 + 0.1 * fronts;
    const wobble =
      this.body || sliding
        ? 0
        : // Holding the wheel steadies a wreck. Letting go makes it wander.
          (1 - 0.7 * Math.abs(this.steering)) *
          Math.min(1, this.v / 14) *
          (this.pull * 6 +
            Math.sin(this.s * 0.22) * 13 +
            Math.sin(this.s * 0.54) * 6);
    // Without the assist, only the slope of a bank turns the kart by itself.
    const follow =
      0.65 * (this.assist ? 1 : Math.min(1, Math.abs(tilted) / 0.3));
    // Holding the turn, the kart settles on a spiral instead of going sideways.
    const outward = this.steering * Math.sign(this.vx) > 0.3;
    // Past the ceiling on the first lap, a kart that lets go still rolls down
    // the other side and only then settles at the bottom.
    const coasting = !this.loops && Math.abs(this.turned) > Math.PI;
    const steep = Math.min(
      1,
      Math.max(
        0,
        // Speed allows a tighter spiral.
        Math.abs(this.vx) / Math.max(1, this.v) - 0.45 * (this.v / 36) ** 0.7,
      ) / 0.35,
    );
    const response =
      wobble +
      follow * demand +
      control *
        this.steering *
        this.tuning.steer *
        Math.min(29, this.v * 2.8) *
        // Speed decides how hard a kart can climb the wall.
        (1 +
          piped *
            ((this.v / (climbSpeed * (this.loops ? secondLap.speed : 1))) ** 2 -
              1)) *
        (1 - piped * (outward ? steep : 0)) -
      this.vx *
        this.tireGrip *
        (this.body ? 3.7 : 1.95) *
        (2 - this.tuning.balance) *
        // Holding a turn in the pipe keeps the kart going round.
        (1 - piped * (outward ? 0.85 * (1 - steep) : coasting ? 0.85 : -1)) +
      this.skid * this.v * 2;
    // The tires push at right angles to the way the kart moves, so in the pipe
    // they trade forward speed for speed round it and never add energy.
    const pace = Math.hypot(this.v, this.vx) || 1;
    const lateralAcceleration =
      Math.max(-grip, Math.min(grip, response)) *
      (1 + piped * (this.v / pace - 1));
    this.leanIntoTurn(dt, lateralAcceleration);
    this.vx += dt * (lateralAcceleration - demand - pull);
    // Straightening up gives it back.
    if (piped) {
      const spent = (lateralAcceleration * this.vx) / Math.max(1, this.v);
      this.v = Math.max(
        0,
        this.v -
          dt *
            piped *
            spent *
            (spent > 0 ? climbCost * (this.loops ? secondLap.cost : 1) : 1),
      );
    }
    this.settle *= Math.exp(-6 * dt);
    if (!this.falling) this.x += this.vx * dt;
    const previousS = this.s;
    this.s += this.v * dt;
    this.follow();
    if (this.v < stallSpeed && climbAt(this.s)) this.stalledAt ??= this.s;
    if (this.s >= length) {
      this.time -= (this.s - length) / Math.max(0.001, this.v);
      this.s = length;
      if (this.falling) {
        this.x = this.falling.across;
        this.y = Math.max(0, this.falling.up);
        this.vy = this.falling.vy;
        this.falling = null;
      }
      this.result = this.score();
      return;
    }
    if (this.falling) this.drop(dt);
    else this.vertical(dt);
    this.crossWater(previousS, dt, lateralAcceleration);
    if (this.gameOver || this.falling) return;
    if (piped && this.circle(dt, hold)) return;
    const edge = pipeHalf(this.s, this.tuning.edge) + this.widening;
    if (Math.abs(this.x) > edge) {
      const dir = Math.sign(this.x);
      this.x = dir * (edge - 0.01);
      // The wall itself moves sideways where the road widens or narrows.
      const wall = this.route ? 0 : rate(extra, this.s) * this.v;

      // Project the velocity relative to the road onto the wall normal.
      const incoming = Math.max(0, dir * this.vx - wall);
      const normalSpeed = incoming / Math.hypot(1, heading(this.s, this.route));
      this.vx = dir * (wall - incoming * restitution);
      this.collide(
        0.5 * this.spec.mass * normalSpeed ** 2 * (1 - restitution ** 2),
        dir,
        "wall",
      );
      if (this.gameOver) return;
    }
    let bales = 0,
      push = 0;
    obstacles.forEach(([s, x, route, hay], i) => {
      if (
        route === this.route &&
        !this.hits.has(i) &&
        Math.abs(this.s - s) < this.spec.length / 2 + 0.65 &&
        Math.abs(this.x - x) <
          this.spec.width / 2 + (hay ? bale.width / 2 : 1) &&
        this.y < 1
      ) {
        this.hits.add(i);
        const offset = x - this.x;
        if (!this.hitBox(i, offset, this.v)) return;
        if (hay) {
          bales++;
          push += offset;
          return;
        }
        const wall = isWall(s);
        if (!this.smashed.has(s)) {
          this.smashed.add(s);
          const points = wall ? smashPoints.wall : smashPoints.box;
          this.smashPoints += points;
          this.cheer(wall ? "WALL SMASH" : "BOX BLAST", points);
        }
        this.v *= 1 - (wall ? 0.018 : 0.11) * Math.sqrt(this.tuning.massRatio);
        this.vx -= offset * (wall ? 0.24 : 1.35);
        this.yawRate -= offset * this.tuning.yaw * (wall ? 0.08 : 0.32);
        this.shock = -0.8;
        this.event(wall ? "WALL SMASH!" : "BOX BLAST!", 0);
      }
    });
    if (bales) this.hitHay(bales, push / bales);
  }
}

// Sample both karts before either moves. Measure separation along the surface.
export function updateDraft(a: Race, b: Race) {
  a.draft = b.draft = 0;
  const gap = Math.abs(a.s - b.s);
  if (gap < 3 || gap >= 18 || a.route !== b.route) return;
  for (const r of [a, b]) {
    if (
      r.result ||
      !r.grounded ||
      r.falling ||
      r.roof ||
      r.roll ||
      !r.wheelCount ||
      r.v < 60 / 3.6
    )
      return;
  }
  const dx = Math.abs(lateralGap(a, b));
  if (dx >= 1.5) return;
  const follower = a.s < b.s ? a : b;
  follower.draft = ease((18 - gap) / 10) * ease(1 - dx / 1.5);
}

// CPU uses the same inputs and fixed timestep as a human.
export const levels = {
  Easy: { limit: 23, lead: 16, gain: 0.42, look: 42, health: 80 },
  Normal: { limit: 25, lead: 12, gain: 0.5, look: 52, health: 52 },
  Hard: { limit: 31, lead: 6, gain: 0.55, look: 60, health: 46 },
};
export type Level = keyof typeof levels;
export function driveCPU(
  cpu: Race,
  player: Race,
  level: Level = "Normal",
  // A damaged kart avoids the jump.
  choice: Route = cpu.body > levels[level].health ? -1 : 1,
) {
  const skill = levels[level];
  if (cpu.gameOver || cpu.result) return;
  const s = cpu.s;
  // Choose once at entry. Releasing the wheel after the target loop lets
  // tire grip settle the kart without steering back across the ceiling.
  if (level !== "Easy" && s >= pipe.start + 4 && s < pipe.end) {
    if (!cpu.pipePlan && s < pipe.start + 5) {
      const chasing =
        !player.gameOver && cpu.crowd < (player.result?.crowd ?? player.crowd);
      const hard = level === "Hard";
      const speed = cpu.v * 3.6;
      // Scrap Hill's final straight often sees Hard arrive on just two wheels.
      const enoughGrip = cpu.body > 0 && cpu.wheelCount >= 3;
      const attempt =
        cpu.grounded &&
        !cpu.roll &&
        !cpu.roof &&
        (hard
          ? enoughGrip
            ? speed >= 140
            : cpu.wheelCount >= 2 && speed >= 158
          : enoughGrip && cpu.body >= 15 && speed >= (chasing ? 140 : 142));
      const twice = hard && cpu.body >= 55 && speed >= (chasing ? 158 : 162);
      cpu.pipePlan = {
        goal: attempt ? (twice ? 2 : 1) : 0,
        direction:
          Math.abs(player.s - s) < 10 && !player.result
            ? cpu.x >= player.x
              ? 1
              : -1
            : -Math.sign(cpu.x) || 1,
      };
    }
    const plan = cpu.pipePlan;
    if (plan?.goal) {
      if (
        cpu.falling ||
        cpu.roll ||
        cpu.loops >= plan.goal ||
        s >= pipe.end - 8
      )
        plan.direction = 0;
      cpu.step(1 / 120, plan.direction, false);
      return;
    }
  }
  const bend = nextBend(s) ?? Infinity;
  const ramp = rampsOn(cpu.route).find((t) => t > s - 10 && t < s + skill.look);
  const close =
    !player.result &&
    !player.gameOver &&
    player.route === cpu.route &&
    Math.abs(player.s - s) < 8;
  let target = 1.8 * Math.cos(s / 74);
  // Follow on clear straights, then move out early enough to pass.
  const gap = player.s - s;
  if (
    level === "Hard" &&
    !player.result &&
    player.route === cpu.route &&
    gap > 0 &&
    gap < 18 &&
    bend - s > 60 &&
    !pipeAt(s) &&
    !pipeAt(player.s) &&
    player.grounded &&
    player.v >= 60 / 3.6 &&
    cpu.v >= 60 / 3.6
  ) {
    target =
      gap > Math.max(8, 4 + (cpu.v - player.v) * 1.2)
        ? player.x
        : player.x + (cpu.x >= player.x ? 3.4 : -3.4);
  }
  if (close) target = player.x + (cpu.x >= player.x ? 3.4 : -3.4);
  if (level !== "Easy") {
    const pool = puddles.find((p) => s < p.end && p.start - s < skill.look);
    if (pool) target = -2.5 * pool.side;
  }
  if (ramp) {
    const jump =
      (ramp === lip
        ? level !== "Easy" &&
          cpu.v >= 20 &&
          cpu.body >= 35 &&
          cpu.wheelCount >= 3
        : cpu.brake > 0 && cpu.body > skill.health) &&
      (ramp === fork.ramp || course.cpuRamps.includes(ramps.indexOf(ramp)));
    target = (jump ? 1 : -1) * 3 * rampSide(ramp);
  }
  // Aim inside the bend early to leave room for drift at higher entry speeds.
  if (level === "Hard" && bend - s < 48) target = -4 * outside(bend);
  // Ride the outside of a bank, away from the crate on its inside.
  const banked = isBank(bend);
  if (banked && bend - s < 48 && !close) target = 2.5 * outside(bend);
  const row = hayRows.find(([t]) => t > s - 2.4 && t < s + skill.look);
  if (row) target = hayGap(row[1]);
  target = Math.max(-4, Math.min(4, target));
  // Look ahead along the opening road and settle on one side before it divides.
  if (!cpu.route && s > fork.start - 45 && s < fork.split)
    target = choice * Math.max(3, spread(s + cpu.v * 0.35));
  else if (!cpu.route && s >= fork.join && s < fork.end)
    target = Math.sign(cpu.x) * spread(s + cpu.v * 0.35);
  else if (cpu.route > 0) target = 0;
  const steer = Math.max(
    -1,
    Math.min(1, (target - cpu.x) * skill.gain - cpu.vx * 0.15),
  );
  const limit = skill.limit;
  // Chicanes need less braking than a tight bend.
  const slow = (at: number, speed: number, lead: number) =>
    cpu.v > speed &&
    at - s < Math.max(16, (cpu.v ** 2 - speed ** 2) / 26 + lead);
  const braking =
    (!banked && slow(bend, limit * pace(bend), skill.lead)) ||
    (!!row && slow(row[0], limit + 3, 0));
  cpu.step(1 / 120, steer, braking);
}

function lateralGap(a: Race, b: Race) {
  let dx = b.x + offset(b.s, b.route) - a.x - offset(a.s, a.route);
  const whole = 2 * Math.PI * pipe.radius;
  if (pipeAt(a.s) === 1 && pipeAt(b.s) === 1)
    dx -= whole * Math.round(dx / whole);
  return dx;
}

// Resolve the shallow axis of overlap in road coordinates.
export function bump(a: Race, b: Race) {
  if (
    a.gameOver ||
    b.gameOver ||
    a.result ||
    b.result ||
    Math.abs(a.y - b.y) > 1.45
  )
    return;
  if (a.falling || b.falling) return;
  // Compare positions on the main road in case only one kart has divided.
  const dx = lateralGap(a, b);
  const ds = b.s - a.s;
  const xOverlap = (a.spec.width + b.spec.width) / 2 - Math.abs(dx);
  const sOverlap = (a.spec.length + b.spec.length) / 2 - Math.abs(ds);
  if (xOverlap <= 0 || sOverlap <= 0) return;
  const side = xOverlap < sOverlap;
  const dir = Math.sign(side ? dx : ds) || 1;
  const share = b.spec.mass / (a.spec.mass + b.spec.mass);
  const depth = dir * (side ? xOverlap : sOverlap);
  const closing = dir * (side ? a.vx - b.vx : a.v - b.v);
  const impulse = dir * Math.max(0, closing) * (1 + restitution);
  if (side) {
    a.x -= depth * share;
    b.x += depth * (1 - share);
    a.vx -= impulse * share;
    b.vx += impulse * (1 - share);
  } else {
    a.s = Math.max(startLine, Math.min(length - 0.0001, a.s - depth * share));
    b.s = Math.max(
      startLine,
      Math.min(length - 0.0001, b.s + depth * (1 - share)),
    );
    a.v = Math.max(0, a.v - impulse * share);
    b.v = Math.max(0, b.v + impulse * (1 - share));
  }
  if (closing > 2) {
    a.yawRate -= impulse * share * 0.16;
    b.yawRate += impulse * (1 - share) * 0.16;
    // Lost relative kinetic energy, split by each kart's change of speed.
    const reducedMass = a.spec.mass * share;
    const lost = 0.5 * reducedMass * closing ** 2 * (1 - restitution ** 2);
    const axis = side ? "side" : "end";
    a.collide(lost * share, dir, axis);
    b.collide(lost * (1 - share), -dir, axis);
    if (lost * share <= 450) a.event("BUMP!", 1);
  }
}

// Keep the frozen solo score intact, even when both cross on the same tick.
export function standings(race: Race, opponent?: Race) {
  const score = race.result!;
  const other = opponent?.result;
  const placePoints =
    opponent && score.finished && (!other?.finished || score.time < other.time)
      ? 500
      : 0;
  return { ...score, placePoints, total: score.total + placePoints };
}

export function verdict(player: Race, cpu: Race) {
  if (!player.result || !cpu.result)
    throw new Error("Both races must be scored");
  const diff = standings(player, cpu).total - standings(cpu, player).total;
  return diff > 0 ? "YOU WIN" : diff < 0 ? "CPU WINS" : "DRAW";
}
