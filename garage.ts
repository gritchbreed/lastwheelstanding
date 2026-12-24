import { standard, dynamics, type Spec } from "./race";

const controls: [keyof Spec, string, string, number, number, number, string][] =
  [
    [
      "wheelbase",
      "Wheelbase",
      "m",
      1.6,
      2.65,
      0.01,
      "Shorter for quicker turns",
    ],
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
      "Includes driver. More mass means longer stops",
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
      "Affects drag and collision width",
    ],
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
    ["lock", "Steering lock", "°", 18, 38, 1, "More lock for tighter turns"],
    ["braking", "Brake power", "%", 80, 140, 5, "More power for shorter stops"],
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
const storageKey = "boxcart.spec.v1";
const dialog = document.querySelector<HTMLDialogElement>("#setup")!;
const form = dialog.querySelector("form")!;
const grid = dialog.querySelector<HTMLElement>(".controls")!;
const message = dialog.querySelector<HTMLElement>("#feedback")!;
const apply = dialog.querySelector<HTMLButtonElement>("#apply")!;
const error = (p: Spec) => {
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
export function loadSpec(): Spec {
  try {
    const p = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (p && p.durability === undefined) p.durability = standard.durability;
    if (
      p &&
      controls.every(
        ([k, , , min, max]) =>
          Number.isFinite(p[k]) && p[k] >= min && p[k] <= max,
      ) &&
      !error(p)
    )
      return p;
  } catch {}
  return { ...standard };
}
export function setup(
  initial: Spec,
  preview: (p: Spec) => void,
  commit: (spec: Spec) => void,
) {
  let saved = initial;
  let draft = { ...saved };
  const sliders = controls.map(([key, name, unit, min, max, step, hint]) => {
    const label = document.createElement("label");
    label.innerHTML =
      "<span>" +
      name +
      '</span><output></output><input aria-label="' +
      name +
      '" type="range" id="spec-' +
      key +
      '" min="' +
      min +
      '" max="' +
      max +
      '" step="' +
      step +
      '"><small>' +
      hint +
      "</small>";
    grid.append(label);
    const range = label.querySelector("input")!;
    range.oninput = () => {
      draft[key] = range.valueAsNumber;
      render();
    };
    return () => {
      range.value = String(draft[key]);
      label.querySelector("output")!.textContent =
        draft[key].toFixed(step < 1 ? 2 : 0) + " " + unit;
    };
  });
  function render() {
    sliders.forEach((update) => update());
    preview(draft);
    const issue = error(draft),
      t = dynamics(draft);
    apply.disabled = !!issue;
    message.classList.toggle("problem", !!issue);
    message.textContent =
      issue ||
      "Corner target " +
        t.target +
        " km/h  ·  Fresh brake force " +
        Math.round(t.brake * 100) +
        "%";
  }
  document.querySelector<HTMLButtonElement>("#garage")!.onclick = () => {
    draft = { ...saved };
    render();
    dialog.showModal();
    grid.scrollTop = 0;
  };
  dialog.querySelector<HTMLButtonElement>("#defaults")!.onclick = () => {
    draft = { ...standard };
    render();
  };
  dialog.querySelector<HTMLButtonElement>("#cancel")!.onclick = () =>
    dialog.close();
  form.onsubmit = (e) => {
    e.preventDefault();
    if (error(draft)) return;
    saved = { ...draft };
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {}
    commit(saved);
    dialog.close();
  };
  return dialog;
}
