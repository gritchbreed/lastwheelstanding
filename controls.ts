import type { Spec } from "./race";

// Adjustable range of every kart value, shared by the setup screen and
// spec-sweep.mjs: key, name, unit, minimum, maximum, step and hint.
export const controls: [
  keyof Spec,
  string,
  string,
  number,
  number,
  number,
  string,
][] = [
  ["wheelbase", "Wheelbase", "m", 1.6, 2.65, 0.01, "Shorter for quicker turns"],
  ["track", "Track width", "m", 2, 2.9, 0.01, "Wider for better stability"],
  [
    "durability",
    "Frame strength",
    "",
    50,
    200,
    5,
    "Higher values reduce impact damage",
  ],
  [
    "mass",
    "Total mass",
    "kg",
    90,
    200,
    5,
    "Includes driver. Heavier is faster but harder to stop",
  ],
  [
    "length",
    "Overall length",
    "m",
    2.6,
    3.8,
    0.01,
    "Longer karts resist spinning on impact",
  ],
  [
    "width",
    "Overall width",
    "m",
    2.25,
    3.3,
    0.01,
    "Affects collisions and room beside walls",
  ],
  ["drag", "Air drag", "%", 50, 150, 1, "Lower values raise the top speed"],
  [
    "front",
    "Front axle load",
    "%",
    35,
    65,
    1,
    "More weight up front sharpens steering",
  ],
  [
    "height",
    "Center of gravity height",
    "m",
    0.42,
    1.12,
    0.01,
    "Higher karts lean more in turns",
  ],
  [
    "diameter",
    "Tire diameter",
    "m",
    0.7,
    1.05,
    0.01,
    "Larger wheels require more brake torque",
  ],
  [
    "tireWidth",
    "Tire width",
    "m",
    0.14,
    0.34,
    0.01,
    "Wider tires increase grip",
  ],
  ["grip", "Tire grip", "%", 70, 135, 5, "Limits cornering and braking"],
  [
    "rolling",
    "Rolling resistance",
    "%",
    0,
    200,
    5,
    "Lower values keep more speed on gentle slopes",
  ],
  ["lock", "Steering lock", "°", 18, 38, 1, "More lock for tighter turns"],
  ["braking", "Brake power", "%", 80, 140, 5, "More power for shorter stops"],
  [
    "brakeLife",
    "Brake durability",
    "%",
    50,
    200,
    5,
    "Higher values wear out later",
  ],
  [
    "spring",
    "Spring stiffness",
    "%",
    65,
    145,
    5,
    "Stiffer springs compress less on landing",
  ],
  ["damping", "Damping", "%", 60, 150, 5, "Higher damping reduces bounce"],
];
// Parts which cannot fit together, or an empty string.
export const conflict = (p: Spec) => {
  if (p.length + 0.00001 < p.wheelbase + p.diameter)
    return (
      "Increase length to at least " +
      (p.wheelbase + p.diameter).toFixed(2) +
      " m or reduce wheelbase or tire diameter."
    );
  if (p.width + 0.00001 < p.track + p.tireWidth)
    return (
      "Increase width to at least " +
      (p.track + p.tireWidth).toFixed(2) +
      " m or reduce track or tire width."
    );
  return "";
};
