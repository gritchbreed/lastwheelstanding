import { standard, dynamics, type Spec } from "./race";
import { controls, conflict } from "./controls";

const storageKey = "boxcart.spec.v1";
const dialog = document.querySelector<HTMLDialogElement>("#setup")!;
const form = dialog.querySelector("form")!;
const grid = dialog.querySelector<HTMLElement>(".controls")!;
const message = dialog.querySelector<HTMLElement>("#feedback")!;
const apply = dialog.querySelector<HTMLButtonElement>("#apply")!;
export function loadSpec(): Spec {
  try {
    const p = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (p) {
      // Karts saved before these values existed. Width used to set the drag.
      p.drag ??= Math.round((100 * p.width) / standard.width);
      for (const key of ["durability", "brakeLife", "rolling"] as const)
        p[key] ??= standard[key];
      // Grip used to be a separate value. Find the width which gives the same.
      if (p.grip !== undefined) {
        const grip =
          (p.grip / 100) * Math.pow(p.tireWidth / standard.tireWidth, 0.27);
        const width = standard.tireWidth * Math.pow(grip, 1 / 0.9);
        const room = Math.min(0.32, p.width - p.track);
        p.tireWidth =
          Math.round(100 * Math.max(0.15, Math.min(room, width))) / 100;
        delete p.grip;
      }
    }
    if (
      p &&
      controls.every(
        ([k, , , min, max]) =>
          Number.isFinite(p[k]) && p[k] >= min && p[k] <= max,
      ) &&
      !conflict(p)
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
    const issue = conflict(draft),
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
    if (conflict(draft)) return;
    saved = { ...draft };
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {}
    commit(saved);
    dialog.close();
  };
  return dialog;
}
