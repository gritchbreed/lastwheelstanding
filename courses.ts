// Layouts of the courses. race.ts builds the physics and scene.ts the scenery
// from the one which is selected when the page loads. Distances are in metres.
//
// The distance s runs along one world axis and a bend only changes how far the
// road drifts sideways. Hairpins and crossings are therefore not possible.
// Keep the sum of lead and all bends so far between about -0.7 and 0.7.
export type Bend = {
  at: number;
  // Change of heading, positive to the right.
  bend: number;
  // Half the length of the bend.
  half: number;
  // The outside rises like a bowl. Keep other bends and items 44 m away.
  bank?: boolean;
  // Long enough to take without brakes.
  gentle?: boolean;
  // Share of the usual corner speed, below 1 for a tighter bend and above 1
  // for a fast one.
  pace?: number;
};
export type Course = {
  id: string;
  name: string;
  theme: "hills" | "neon" | "canyon";
  // May ask for more than the standard kart gives. All others must not.
  expert?: boolean;
  // Where the karts wait, before the 0 m mark which all other positions use.
  start: number;
  // Extra width on each side at the start. It ends gradually after hold.
  apron: { width: number; hold: number; end: number };
  length: number;
  // Heading of the road once it has left the start.
  lead: number;
  // Distance and downhill grade (positive downhill).
  profile: number[][];
  bends: Bend[];
  // Ends of the ramps with their side of the road, -1 for left.
  ramps: [s: number, side: number][];
  pit: { ramp: number; length: number };
  puddles: [start: number, side: number][];
  // Ramps which the CPU likes to jump, counted from 0.
  cpuRamps: number[];
  // The fork needs 240 m and the same grade on both routes.
  fork: number;
  // The pipe needs a straight road and a constant grade.
  pipe: { start: number; end: number };
  // Uneven boards. The length must be a multiple of 8.
  bumps: { start: number; end: number };
  // Boxes across the whole road.
  walls: number[];
  // Rows from one side almost to the middle, -1 blocks the left.
  hayRows: number[][];
  // Loose boxes with their distance from the centre line.
  singles: number[][];
  // What the hay rows are called on screen.
  hay: string;
};

// The fork adds 280 m in the middle of the course. Positions after it are
// written as on the original 2020 m course and moved by later(). The pipe adds
// another 200 m after the last steep slope.
const later = (s: number) => s + (s > 1975 ? 480 : s > 1010 ? 280 : 0);
const hills: Course = {
  id: "hills",
  name: "SCRAP HILL",
  theme: "hills",
  start: -70,
  apron: { width: 3, hold: -22, end: 40 },
  length: later(2020),
  lead: -0.52,
  profile: [
    // The start hill: a flat top, a steep drop and a dip to level out in.
    [-76, 0],
    [-73, 0.9],
    [-48, 0.9],
    [-22, 0.02],
    [0, 0.22],
    [42, 0.22],
    [89, 0.52],
    [126, 0.14],
    [150, 0.22],
    [206, 0.22],
    [240, -0.1],
    [276, 0.16],
    [316, 0.7],
    [346, 0.7],
    [389, 0.1],
    [430, 0.22],
    [510, 0.22],
    [550, 0.05],
    [593, 0.42],
    [640, 0.07],
    [694, 0.14],
    [735, 0.55],
    [763, 0.22],
    [812, 0.22],
    [852, 0.14],
    [903, 0.36],
    [950, 0.22],
    [1010, 0.22],
    // Both routes of the fork share one gentle grade, so neither gains speed.
    [1060, 0.12],
    [1240, 0.12],
    [1290, 0.22],
    ...[
      [1050, 0.1],
      [1102, 0.82],
      [1140, 0.82],
      [1190, -0.14],
      [1215, -0.14],
      [1260, 0.22],
      [1325, 0.22],
      [1375, 0.48],
      [1420, 0.05],
      [1460, 0.74],
      [1500, 0.74],
      [1550, 0.22],
      [1610, 0.22],
      [1650, -0.12],
      [1700, 0.25],
      [1750, 0.62],
      [1800, 0.22],
      [1850, 0.22],
      [1900, 0.04],
      [1950, 0.78],
      [1975, 0.78],
    ].map(([s, g]) => [later(s), g]),
    // The pipe keeps one grade, so speed alone decides who gets round.
    [2280, 0.22],
    [2464, 0.22],
    [later(2020), 0.18],
  ],
  // Tight bends in turn to the right and to the left. The last bank is the
  // fastest and a little wider.
  bends: [125, 274, 412, 551, 690, 889, 1040, 1200, 1370, 1532, 1690, 1875].map(
    (s, i) => ({
      at: later(s),
      bend: i % 2 ? -1.04 : 1.04,
      half: i === 9 ? 17 : 14,
      bank: [2, 5, 9].includes(i),
    }),
  ),
  ramps: [
    [170, -1],
    [465, 1],
    [779, -1],
    [965, 1],
    [later(1280), -1],
    // The fast exit of the last bank runs wide to the right.
    [later(1595), -1],
    [later(1810), -1],
  ],
  cpuRamps: [0, 3, 5],
  pit: { ramp: 170, length: 18 },
  puddles: [
    [225, -1],
    [510, -1],
  ],
  fork: 1020,
  pipe: { start: 2282, end: 2462 },
  bumps: { start: 570, end: 610 },
  walls: [365, 840, 1150, 1480, 1940].map(later),
  hayRows: [
    [615, -1],
    [644, 1],
    [1710, -1],
    [1738, 1],
    [2004, -1],
    [2034, 1],
  ],
  singles: [
    [115, -3],
    [253, 2],
    [329, -2],
    [430, 4],
    [556, -3],
    [717, 3],
    [891, -4],
    [940, 3],
    [1055, -3],
    [1093, 2],
    [1175, -3],
    [1232, 3],
    [1340, -3],
    [1390, 3],
    [1515, -4],
    [1640, 3],
    [1710, -3],
    [1770, 3],
    [1860, -3],
    [1990, 3],
  ].map(([s, x]) => [later(s), x]),
  hay: "HAY",
};

// A night run in three parts: a fast raised highway into the pipe, narrow
// alleys with quick changes of direction, then stairs down to the harbour,
// where the fast run ends in three very tight corners.
const neon: Course = {
  id: "neon",
  name: "NEON DROP",
  theme: "neon",
  start: -70,
  apron: { width: 3, hold: -22, end: 40 },
  length: 2360,
  lead: 0.4,
  profile: [
    // The start hill: a flat top, a steep drop and a dip to level out in.
    [-76, 0],
    [-73, 0.9],
    [-48, 0.9],
    [-22, 0.02],
    [0, 0.28],
    [40, 0.28],
    [90, 0.4],
    [150, 0.3],
    [240, 0.3],
    [300, 0.36],
    [370, 0.22],
    [606, 0.22],
    [650, -0.1],
    [690, 0.1],
    [740, 0.2],
    [1160, 0.22],
    [1200, 0.12],
    [1380, 0.12],
    [1430, 0.22],
    // Stairs: the ramps end where a drop is already at its steepest. A lip above
    // a flat landing would throw karts too far.
    [1482, 0.14],
    [1503, 0.4],
    [1555, 0.4],
    [1580, 0.06],
    [1603, 0.38],
    [1655, 0.38],
    [1681, -0.02],
    [1704, 0.36],
    [1765, 0.36],
    [1790, 0.2],
    [1975, 0.2],
    [2010, 0.1],
    [2180, 0.1],
    [2230, 0.24],
    [2310, 0.22],
    [2360, 0.18],
  ],
  bends: [
    { at: 150, bend: -0.8, half: 70, gentle: true },
    { at: 315, bend: 0.8, half: 75, gentle: true },
    { at: 690, bend: -0.9, half: 14 },
    { at: 760, bend: 1, half: 14 },
    { at: 830, bend: -1, half: 14 },
    { at: 1010, bend: 1, half: 14 },
    { at: 1075, bend: -0.9, half: 14 },
    { at: 1455, bend: 0.8, half: 14 },
    { at: 1865, bend: -0.9, half: 17, bank: true },
    { at: 2035, bend: 1.15, half: 12, pace: 0.8 },
    { at: 2100, bend: -1.25, half: 12, pace: 0.8 },
    { at: 2165, bend: 1.2, half: 12, pace: 0.8 },
    { at: 2265, bend: -0.6, half: 45, gentle: true },
  ],
  ramps: [
    [1510, 1],
    [1610, -1],
    [1710, 1],
  ],
  cpuRamps: [0, 2],
  pit: { ramp: 1510, length: 20 },
  puddles: [
    [653, -1],
    [2000, 1],
  ],
  fork: 1160,
  pipe: { start: 410, end: 590 },
  bumps: { start: 1104, end: 1136 },
  walls: [960, 1790],
  hayRows: [
    [890, 1],
    [920, -1],
    [1930, -1],
    [1960, 1],
  ],
  singles: [
    [130, -3],
    [235, 3],
    [350, -3],
    [640, 3],
    [725, -3],
    [795, 3],
    [860, -3],
    [985, 3],
    [1045, -3],
    [1415, -3],
    [1545, -3],
    [1645, 3],
    [1745, -3],
    [1990, -3],
    [2068, 3],
    [2132, -3],
    [2315, 3],
  ],
  hay: "FOAM",
};

// A runaway mine line through red rock. Three climbs follow deep valleys, and a
// fast bend on each valley floor tempts karts to brake away the speed they need
// to get up the other side.
const gulch: Course = {
  id: "gulch",
  name: "RUNAWAY GULCH",
  theme: "canyon",
  expert: true,
  start: -70,
  apron: { width: 3, hold: -22, end: 40 },
  length: 3530,
  lead: 0.4,
  profile: [
    // The start hill: a flat top, a steep drop and a dip to level out in.
    [-76, 0],
    [-73, 0.9],
    [-48, 0.9],
    [-22, 0.02],
    [0, 0.25],
    [40, 0.25],
    [85, 0.6],
    [130, 0.6],
    [165, 0.22],
    [310, 0.22],
    // First valley and climb.
    [355, 0.7],
    [410, 0.7],
    [455, -0.27],
    [505, -0.27],
    [550, 0.1],
    // Trestles: short drops and rises in quick succession.
    [600, 0.2],
    [640, 0.52],
    [665, 0.52],
    [705, -0.12],
    [725, -0.12],
    [765, 0.5],
    [790, 0.5],
    [830, -0.12],
    [850, -0.12],
    [890, 0.3],
    [930, 0.15],
    [1050, 0.18],
    // Down the shaft into the pipe, which keeps one grade.
    [1095, 0.75],
    [1140, 0.75],
    [1185, 0.22],
    [1410, 0.22],
    [1460, 0.12],
    [1640, 0.12],
    [1690, 0.2],
    [1765, 0.2],
    // Second valley and climb.
    [1815, 0.8],
    [1865, 0.8],
    [1915, -0.3],
    [1970, -0.3],
    [2015, 0.1],
    [2060, 0.22],
    [2250, 0.18],
    // The deepest valley and the longest climb.
    [2305, 0.85],
    [2395, 0.85],
    [2450, -0.32],
    [2535, -0.32],
    [2585, 0.05],
    [2630, 0.2],
    [2680, 0.6],
    [2740, 0.6],
    [2785, 0.2],
    [3150, 0.22],
    [3195, 0.7],
    [3245, 0.7],
    [3295, 0.12],
    [3420, 0.2],
    [3530, 0.18],
  ],
  bends: [
    { at: 120, bend: -0.7, half: 65, gentle: true },
    { at: 305, bend: 1, half: 14 },
    { at: 440, bend: -0.85, half: 45, pace: 2.6 },
    { at: 590, bend: 0.8, half: 14 },
    { at: 910, bend: -0.9, half: 14 },
    { at: 975, bend: 0.9, half: 14 },
    { at: 1035, bend: -0.9, half: 14 },
    { at: 1735, bend: 0.95, half: 14 },
    { at: 1895, bend: -0.85, half: 60, pace: 3.1 },
    { at: 2045, bend: 0.85, half: 14 },
    { at: 2225, bend: -1, half: 14 },
    { at: 2430, bend: 0.85, half: 48, pace: 2.9 },
    { at: 2610, bend: -0.9, half: 14 },
    { at: 2840, bend: 1, half: 12, pace: 0.8 },
    { at: 2905, bend: -1.15, half: 12, pace: 0.8 },
    { at: 3040, bend: 1, half: 17, bank: true },
    { at: 3320, bend: -0.95, half: 14 },
  ],
  ramps: [
    [195, -1],
    [2130, 1],
    [2965, -1],
  ],
  cpuRamps: [0, 1],
  pit: { ramp: 195, length: 18 },
  puddles: [
    [945, 1],
    [3100, -1],
  ],
  fork: 1420,
  pipe: { start: 1200, end: 1380 },
  bumps: { start: 2075, end: 2107 },
  walls: [1000, 2175, 3130, 3380],
  hayRows: [
    [3425, -1],
    [3455, 1],
  ],
  singles: [
    [60, 3],
    [160, 3],
    [335, -3],
    [560, 3],
    [745, -3],
    [870, 3],
    [1060, -3],
    [1700, 3],
    [1780, -3],
    [2020, 3],
    [2070, -3],
    [2255, 3],
    [2640, -3],
    [2800, 3],
    [2872, -3],
    [2940, 3],
    [3180, -3],
    [3345, 3],
    [3500, -3],
  ],
  hay: "HAY",
};

export const courses = [hills, neon, gulch];
const storageKey = "boxcart.course.v1";
// The address wins over the saved choice. Scripts in Node use COURSE=neon.
function chosen() {
  if (typeof document === "undefined")
    return (
      globalThis as { process?: { env: Record<string, string | undefined> } }
    ).process?.env.COURSE;
  const asked = new URLSearchParams(location.search).get("course");
  if (asked) return asked;
  try {
    return localStorage.getItem(storageKey);
  } catch {}
}
const id = chosen();
export const course = courses.find((c) => c.id === id) ?? hills;
// The road and scenery are built only once, so a new course loads the page.
export function openCourse(next: Course) {
  try {
    localStorage.setItem(storageKey, next.id);
  } catch {}
  const url = new URL(location.href);
  url.searchParams.set("course", next.id);
  location.replace(url);
}
