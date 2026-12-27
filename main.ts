import { workshop } from "./workshop";
import {
  burst,
  resetFx,
  rush,
  severity,
  updateFx,
  labour,
  spray,
  wetTrail,
} from "./effects";
import { installWater } from "./water";
import {
  beepSound,
  boxSound,
  crashSound,
  gateSound,
  isMuted,
  pauseSound,
  resumeSound,
  setMuted,
  startSound,
  splashSound,
  updateSound,
  wheelSound,
} from "./audio";
import { course, courses, openCourse } from "./courses";
import { setupSteering } from "./steering";
import { crowdColors } from "./crowd";
import { timber } from "./materials";
import "./pwa";
import { loadSpec, setup } from "./garage";
import { boxPhysics } from "./boxes";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import {
  Race,
  pit,
  puddles,
  climbs,
  strain,
  stallSpeed,
  facts,
  driveCPU,
  levels,
  type Level,
  bump,
  updateDraft,
  standings,
  verdict,
  standard,
  cushionAt,
  nextBend,
  pace,
  center,
  heading,
  length,
  startLine,
  fullLength,
  lanes,
  grade,
  elevation,
  banks,
  isBank,
  outside,
  rise,
  crossSlope,
  pipe,
  pipeAt,
  ground,
  bumps,
  ramps,
  rampSide,
  rampsOn,
  fork,
  offset,
  type Route,
  isWall,
  obstacles,
  hayRows,
} from "./race";
import {
  scene,
  playerView,
  makeRival,
  camera,
  overhead,
  signal,
  dropGate,
  lean,
  cushion,
  cart,
  fitCart,
  flutter,
  poseDriver,
  wheels,
  sun,
  crates,
  fans,
  sky,
  part,
} from "./scene";
const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const touchDevice = matchMedia("(pointer: coarse)");
// Phones play in landscape only. The page shows a prompt while upright.
const upright = matchMedia("(pointer: coarse) and (orientation: portrait)");
const renderer = new T.WebGLRenderer({ antialias: !touchDevice.matches });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
document.body.append(renderer.domElement);
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = Math.max(57, Math.min(95, 67 / camera.aspect));
  camera.updateProjectionMatrix();
  const cap = touchDevice.matches
    ? Math.min(1.5, Math.sqrt(820000 / (innerWidth * innerHeight)))
    : Math.min(1.5, Math.sqrt(2000000 / (innerWidth * innerHeight)));
  renderer.setPixelRatio(Math.min(devicePixelRatio, cap));
  renderer.setSize(innerWidth, innerHeight);
}
resize();
window.onresize = () => {
  resize();
  if (paused.open) draw(0);
};
fitCart(standard);
const rival = makeRival();
let cpu: Race | undefined;
const mode = $("#mode");
// Fans of the player wear yellow and fans of the CPU wear blue.
const crowd = crowdColors(fans, [0xffb800, 0x0878ff]);
let duel = true;
let difficulty: Level = "Normal";
const choices = $("#difficulty");
for (const level of Object.keys(levels) as Level[]) {
  const button = document.createElement("button");
  button.textContent = level;
  button.setAttribute("aria-pressed", String(level === difficulty));
  button.onclick = () => {
    difficulty = level;
    for (const option of Array.from(choices.children))
      option.setAttribute("aria-pressed", String(option === button));
    button.blur();
  };
  choices.append(button);
}
mode.onclick = () => {
  duel = !duel;
  choices.hidden = !duel;
  mode.textContent = duel ? "VS CPU" : "SOLO";
  mode.setAttribute("aria-pressed", String(duel));
  if (!playing && !race.time) grid();
  mode.blur();
};
const courseButton = $("#course");
courseButton.textContent = course.name;
courseButton.onclick = () => {
  if (playing) return;
  openCourse(courses[(courses.indexOf(course) + 1) % courses.length]);
};
const count = (n: number, one: string) => n + " " + one + (n === 1 ? "" : "s");
$("#facts").innerHTML =
  (course.expert ? "<b>EXPERT · Kart setup recommended</b>" : "") +
  [
    fullLength.toLocaleString("en-US") + " m",
    "drop " + Math.round(facts.drop) + " m",
    count(facts.tight, "tight bend"),
    ...(facts.climbs ? [count(facts.climbs, "steep climb")] : []),
    count(facts.jumps, "jump"),
  ]
    .map((text) => "<span>" + text + "</span>")
    .join(" · ");
// Hay rows look different on each course.
const say = (text: string) => text.replace("HAY", course.hay);
const assistKey = "boxcart.assist.v1";
const assistButton = $("#assist");
let assist = true;
try {
  assist = localStorage.getItem(assistKey) !== "off";
} catch {}
function paintAssist() {
  assistButton.textContent = assist ? "ASSIST ON" : "ASSIST OFF";
  assistButton.setAttribute("aria-pressed", String(assist));
}
// Takes effect at the next start. The CPU always keeps its assist.
assistButton.onclick = () => {
  assist = !assist;
  try {
    localStorage.setItem(assistKey, assist ? "on" : "off");
  } catch {}
  paintAssist();
  assistButton.blur();
};
paintAssist();
// Points appear in the middle of the screen, or only at the right when off.
const pointsKey = "boxcart.points.v1";
const pointsButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("button.points"),
);
const gains = $("#gains");
let showPoints = true;
try {
  showPoints = localStorage.getItem(pointsKey) !== "off";
} catch {}
function paintPoints() {
  for (const button of pointsButtons) {
    button.textContent = showPoints ? "POINTS ON" : "POINTS OFF";
    button.setAttribute("aria-pressed", String(showPoints));
  }
}
function togglePoints() {
  showPoints = !showPoints;
  gains.replaceChildren();
  try {
    localStorage.setItem(pointsKey, showPoints ? "on" : "off");
  } catch {}
  paintPoints();
}
for (const button of pointsButtons)
  button.onclick = () => {
    togglePoints();
    button.blur();
  };
paintPoints();
function showGain(label: string, points: number) {
  if (!showPoints) return;
  const name = say(label);
  // Repeated hits add up in one line instead of filling the screen.
  const same = Array.from(gains.children).find(
    (line) => line.lastElementChild!.textContent === name,
  ) as HTMLElement | undefined;
  const sum = points + Number(same?.dataset.points ?? 0);
  same?.remove();
  const line = document.createElement("div"),
    amount = document.createElement("b"),
    text = document.createElement("span");
  line.dataset.points = String(sum);
  line.classList.toggle("loss", sum < 0);
  amount.textContent = (sum < 0 ? "−" : "+") + Math.abs(sum);
  text.textContent = name;
  line.append(amount, text);
  line.onanimationend = () => line.remove();
  gains.append(line);
  while (gains.children.length > 3) gains.firstElementChild!.remove();
}
let spec = loadSpec();
fitCart(spec);
let race = new Race(spec),
  playing = false,
  msg = "",
  until = 0;
const keys = new Set<string>();
const format = (t: number) =>
  [Math.floor(t / 60), Math.floor(t % 60), Math.floor(t * 100) % 100]
    .map((n) => String(n).padStart(2, "0"))
    .join(":")
    .replace(/:(\d\d)$/, ".$1");
const worldReady = R.init().then(() => new R.World({ x: 0, y: -13, z: 0 }));
let world: R.World;
let cardboard: ReturnType<typeof boxPhysics>;
// Wheels which have come off. They still score and cause damage.
const bits: { mesh: T.Group; body: R.RigidBody; life: number }[] = [];
function clean(dt: number) {
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.life -= dt;
    if (b.life <= 0) {
      cardboard.forget(b.body.collider(0));
      world.removeRigidBody(b.body);
      scene.remove(b.mesh);
      bits.splice(i, 1);
    } else {
      b.mesh.position.copy(b.body.translation());
      b.mesh.quaternion.copy(b.body.rotation());
    }
  }
}
function shedWheel(index: number, race: Race, view: typeof playerView) {
  // The CPU may be outside the camera's draw distance.
  place(race, view);
  const parts = view.wheels;
  const { rotor, pivot, side } = parts[index];
  const mesh = rotor.clone();
  scene.add(mesh);
  const p = pivot.getWorldPosition(new T.Vector3());
  const q = pivot.getWorldQuaternion(new T.Quaternion());
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(p.x, p.y, p.z)
      .setRotation(q)
      .setLinvel(
        heading(race.s, race.route) * race.v * 0.72 + side * 2.8,
        4.2 - grade(race.s) * race.v * 0.72,
        -race.v * 0.72,
      )
      .setAngvel({ x: -18, y: 3, z: side * 5 }),
  );
  const a = Math.SQRT1_2;
  const tire = world.createCollider(
    R.ColliderDesc.cylinder(race.spec.tireWidth / 2, race.tuning.radius)
      .setRotation({ x: 0, y: 0, z: a, w: a })
      .setMass(7)
      .setRestitution(0.62),
    body,
  );
  cardboard.registerTire(tire, race);
  bits.push({ mesh, body, life: 12 });
  if (race === cpu) {
    if (view.cart.visible)
      burst(race, false, "", 0.6, false, view.cart.position);
    return;
  }
  // The cushion takes them all at once, with one effect for the whole kart.
  if (race.result) return;
  wheelSound();
  burst(
    race,
    false,
    race.wheelCount === 0
      ? "LAST WHEEL!"
      : race.wheelCount === 3
        ? "FRAME BREAK!"
        : "WHEEL LOST!",
    1,
    true,
  );
}
function grid() {
  race.x = lanes[1];
  cpu = duel ? new Race() : undefined;
  if (cpu) {
    cpu.x = lanes[2];
    cpu.hits = race.hits;
    const opponent = cpu;
    cpu.wheelLost = (i) => {
      shedWheel(i, opponent, rival);
    };
  }
}
grid();
// Seconds until the gate drops. Nothing moves and no time counts before that.
let hold = 0;
// The lights show red for the first half and yellow for the second.
const wait = { first: 2, again: 1 };
let half = 1,
  lamp = 0;
function light(next: number) {
  lamp = next;
  signal(next);
  if (next) beepSound();
  else gateSound();
}
function start() {
  // Rotating back to landscape shows the menu again.
  if (!world || upright.matches) return;
  startSound();
  // Trying again must stay quick.
  hold = playing || race.time ? wait.again : wait.first;
  half = hold / 2;
  light(2);
  steering.begin();
  viewAim = viewTrail = viewRoute = 0;
  clean(Infinity);
  resetFx();
  crowd.reset();
  acc = 0;
  clearInputs();
  race = new Race(spec);
  race.assist = assist;
  grid();
  for (const r of [race, cpu]) {
    if (!r) continue;
    r.splash = (deep) => {
      const distance = Math.abs(r.s - race.s);
      if (distance > 75 || race.over) return;
      const power = Math.min(1, r.v / 35) * (deep ? 1 : 0.55);
      spray(r, Math.round(power * 145), power);
      splashSound(power * (r === race ? 1 : 0.55 * (1 - distance / 75)));
    };
  }
  cardboard.reset(race, cpu);
  race.wheelLost = (i) => shedWheel(i, race, playerView);
  gains.replaceChildren();
  race.scored = showGain;
  playing = true;
  until = 0;
  race.event = (text, count) => {
    msg = say(text);
    until = race.time + 1.35;
    if (text === "POOF!") {
      burst(race, true, "POOF!", 0.7);
      boxSound(0.7);
      return;
    }
    if (text === "TOTAL WRECK!") {
      burst(race, false, text, 1, true);
      wheelSound();
      crashSound(1);
      return;
    }
    const power = severity(race);
    if (
      text === "BOX BLAST!" ||
      text === "WALL SMASH!" ||
      text === "BOX RETURN!" ||
      text.startsWith("HAY")
    ) {
      const force =
        (text === "WALL SMASH!" || text === "HAY CRASH!" ? 1 : 0.6) *
        Math.min(1, race.v / 30);
      burst(race, true, text, force);
      boxSound(force);
      return;
    }
    // Losing a wheel in the same impact already has its own effect.
    if (race.time - race.lastWheelAt <= 0.45) return;
    const jump = text.startsWith("JUMP");
    if (count >= 2 || power > 0) {
      const flip = /ROLL|FLIP/.test(text);
      const force = Math.max(
        power,
        flip ? 0.75 : text.startsWith("BRAKES") ? 0.4 : 0.1,
      );
      burst(
        race,
        false,
        text.startsWith("BRAKES")
          ? "SNAP!"
          : jump
            ? count
              ? "HARD LANDING!"
              : ""
            : text,
        force,
        flip,
      );
      crashSound(force);
    } else if (jump) crashSound(0);
  };
  $("#menu").hidden = true;
  document.body.className = "play";
}
function finish() {
  playing = false;
  clearInputs();
  document.body.className = "end";
  $("#menu").hidden = false;
  $("#result").hidden = false;
  const title = cpu
    ? verdict(race, cpu) + " · " + difficulty.toUpperCase()
    : race.gameOver
      ? "GAME OVER"
      : "FINISH";
  const scores = [standings(race, cpu)];
  if (cpu) scores.push(standings(cpu, race));
  type Score = (typeof scores)[number];
  const row = (name: string, value: (r: Score) => number | string, kind = "") =>
    '<div class="tally ' +
    kind +
    '"><span>' +
    name +
    "</span>" +
    scores
      .map((r) => "<b>" + value(r).toLocaleString("en-US") + "</b>")
      .join("") +
    "</div>";
  const bonus = (
    label: string,
    key: "lastWheelPoints" | "slidePoints" | "finishPoints" | "placePoints",
  ) =>
    scores.some((r) => r[key]) ? row(label, (r) => r[key], "detail bonus") : "";
  const troubles = (
    [
      ["Brakes gone at", race.brakesGoneAt],
      ["Stalled uphill at", race.stalledAt],
      ["First wheel lost at", race.wheelLostAt],
    ] as [string, number | null][]
  )
    .filter((entry): entry is [string, number] => entry[1] !== null)
    .sort((a, b) => a[1] - b[1])
    .map(
      ([text, at]) =>
        "<span>" +
        text +
        " " +
        Math.floor(at - startLine).toLocaleString("en-US") +
        " m</span>",
    );
  $("#result").innerHTML = [
    '<div class="finishTitle">' + title + "</div>",
    cpu
      ? '<div class="tally names"><span></span><b>YOU</b><b>CPU</b></div>'
      : "",
    row("Course", (r) =>
      r.finished ? "FINISH" : "DNF " + Math.floor(r.progress * 100) + "%",
    ),
    row("Run time", (r) => format(r.time)),
    row("Time pts", (r) => r.timePoints, "subtotal"),
    row("Crowd", (r) => r.crowd, "subtotal"),
    row("Air", (r) => r.distancePoints, "detail"),
    row("Rolls", (r) => r.stuntPoints, "detail"),
    scores.some((r) => r.waterPoints)
      ? row("Water pit", (r) => r.waterPoints, "detail")
      : "",
    scores.some((r) => r.debrisPoints)
      ? row("Debris hits", (r) => r.debrisPoints, "detail")
      : "",
    scores.some((r) => r.smashPoints)
      ? row("Smashes", (r) => r.smashPoints, "detail")
      : "",
    row("Damage", (r) => r.damagePoints, "detail"),
    row("Wheels lost", (r) => r.wheelPoints, "detail"),
    bonus("Last wheel standing", "lastWheelPoints"),
    bonus("No-wheel finish", "slidePoints"),
    bonus("Finish bonus", "finishPoints"),
    bonus("1st Place Bonus", "placePoints"),
    row("TOTAL", (r) => r.total, "grand"),
    '<div class="breakdown">Best jump ' +
      race.bestJump.toFixed(1) +
      " m · Body " +
      Math.ceil(race.result!.body) +
      "% · " +
      Math.floor(Math.min(length, race.s) - startLine) +
      " m</div>",
    cpu
      ? ""
      : '<div class="breakdown">Top speed ' +
        Math.round(race.peak * 3.6) +
        " km/h · Hits " +
        race.collisions +
        " · Rolls " +
        race.rolls +
        "</div>",
    // Where the player's run went wrong. It names no cure on purpose.
    troubles.length
      ? '<div class="breakdown trouble">' + troubles.join(" · ") + "</div>"
      : "",
  ].join("");
  $("#start").textContent = "RETRY  ▶";
}
$("#start").onclick = start;
$("#reset").onclick = start;
const bench = workshop();
const garage = setup(spec, bench.configure, (p) => {
  spec = p;
  fitCart(p);
  if (!race.time) {
    race = new Race(p);
    grid();
  }
});
garage.addEventListener("close", () => {
  fitCart(spec);
  // Closing returns focus here. Release it so Enter starts the race.
  $("#garage").blur();
});
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const views = ["chase", "high", "driver"] as const;
let viewIndex = 0;
function switchCamera() {
  if (!playing || paused.open || race.over) return;
  viewIndex = (viewIndex + 1) % views.length;
  viewTrail = 0;
}
$("#camera").onclick = switchCamera;
window.onkeydown = (e) => {
  if (paused.open) return;
  // A focused menu button handles its own Enter and Space.
  if (
    garage.open ||
    (!playing &&
      e.target instanceof HTMLButtonElement &&
      e.target.id !== "start" &&
      ["Enter", "Space"].includes(e.code))
  )
    return;
  if (e.code === "KeyC" && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (!e.repeat) switchCamera();
    return;
  }
  if (e.code === "KeyM" && !e.repeat) {
    toggleSound();
    return;
  }
  if (e.code === "KeyP" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
    togglePoints();
    return;
  }
  if (
    [
      "ArrowLeft",
      "ArrowRight",
      "Space",
      "Enter",
      "KeyR",
      "KeyA",
      "KeyD",
    ].includes(e.code)
  )
    e.preventDefault();
  if (
    !e.repeat &&
    (e.code === "KeyR" || (!playing && ["Enter", "Space"].includes(e.code)))
  ) {
    start();
    return;
  }
  keys.add(e.code);
};
window.onkeyup = (e) => {
  keys.delete(e.code);
};
const paused = document.querySelector<HTMLDialogElement>("#paused")!;
const steering = setupSteering(() => playing && !paused.open && !race.over);
const soundButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("button.sound"),
);
function paintSound() {
  for (const button of soundButtons) {
    button.textContent = isMuted() ? "♪ OFF" : "♪ ON";
    button.setAttribute("aria-label", "Sound");
    button.setAttribute("aria-pressed", String(!isMuted()));
  }
}
function toggleSound() {
  setMuted(!isMuted());
  paintSound();
}
for (const button of soundButtons)
  button.onclick = () => {
    toggleSound();
    button.blur();
  };
paintSound();
const controls = Array.from(
  document.querySelectorAll<HTMLButtonElement>("#touch button"),
);
const touchKeys = ["ArrowLeft", "ArrowRight", "Space"];
const pointers = new Map<number, number>();
function held(key: string) {
  return (
    keys.has(key) ||
    Array.from(pointers.values()).some((index) => touchKeys[index] === key)
  );
}
function paintInputs() {
  controls.forEach((btn, i) =>
    btn.classList.toggle("pressed", held(touchKeys[i])),
  );
}
function clearInputs() {
  keys.clear();
  pointers.clear();
  steering.reset();
  paintInputs();
}
function pauseRace() {
  clearInputs();
  if (!playing || race.over || paused.open) return;
  paused.showModal();
  pauseSound();
}
function resume() {
  clearInputs();
  paused.close();
  resumeSound();
  last = performance.now();
}
$("#pause").onclick = pauseRace;
$("#resume").onclick = resume;
$("#restart").onclick = () => {
  resume();
  start();
};
paused.oncancel = (e) => {
  e.preventDefault();
  resume();
};
window.onblur = clearInputs;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearInputs();
    pauseSound();
    if (touchDevice.matches) pauseRace();
  } else if (!paused.open) resumeSound();
});
matchMedia("(orientation: landscape)").addEventListener("change", () => {
  clearInputs();
  if (touchDevice.matches) pauseRace();
});
controls.forEach((btn, index) => {
  btn.oncontextmenu = (e) => e.preventDefault();
  btn.onpointerdown = (e) => {
    if (!playing || paused.open || race.over) return;
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, index);
    paintInputs();
  };
  btn.onpointermove = (e) => {
    if (index === 2 || !pointers.has(e.pointerId)) return;
    const left = controls[0].getBoundingClientRect(),
      right = controls[1].getBoundingClientRect();
    const next = e.clientX < left.right ? 0 : e.clientX > right.left ? 1 : -1;
    if (next !== pointers.get(e.pointerId)) {
      pointers.set(e.pointerId, next);
      paintInputs();
    }
  };
  btn.onpointerup =
    btn.onpointercancel =
    btn.onlostpointercapture =
      (e) => {
        pointers.delete(e.pointerId);
        paintInputs();
      };
});
// Side of the camera after the finish. Choose it once, because the heading of a
// straight run-out is only rounding noise and would change sides every frame.
const finishSide = heading(length) > 0.01 ? 1 : -1;
let viewRoute: Route = 0,
  viewAim = 0,
  viewTrail = 0;
const sparks = Array.from({ length: 22 }, () =>
  part(scene, 0xffb600, 0, 0, 0, 0.05, 0.05, 0.21),
);
let ripple: ((time: number) => void) | undefined;
function draw(dt: number) {
  if (garage.open) {
    bench.draw();
    return;
  }
  flutter(race.time || performance.now() * 0.00025, race.v);
  const { s, x, y, v, vx, roll, time, body, brake } = race;
  const { px, py, dir, slope } = place(race, playerView);
  const show =
    !!cpu &&
    !cpu.gameOver &&
    (cpu.s - s > -1.5 ||
      (Math.abs(cpu.x + offset(cpu.s, cpu.route) - x - offset(s, race.route)) >
        2.1 &&
        cpu.s - s > -3.8)) &&
    cpu.s - s < 180;
  rival.cart.visible = rival.shadow.visible = show;
  if (cpu && show) place(cpu, rival);
  const gapLabel = $("#duel");
  gapLabel.hidden = !cpu || !playing;
  if (cpu) {
    const d = Math.round(cpu.s - s);
    gapLabel.textContent = cpu.gameOver
      ? "CPU DNF · " + cpu.result!.total.toLocaleString("en-US") + " pts"
      : cpu.result
        ? "CPU · " + standings(cpu, race).total.toLocaleString("en-US") + " pts"
        : Math.abs(d) < 2
          ? "SIDE BY SIDE"
          : (d > 0 ? "CPU LEADS " : "YOU LEAD ") + Math.abs(d) + " m";
    const drafting = !race.result && !cpu.result && race.draft > 0.01;
    gapLabel.classList.toggle("drafting", drafting);
    if (drafting) gapLabel.textContent = "SLIPSTREAM · " + d + " m";
  }
  sun.position.set(px + 16, py + 29, 14 - s);
  sun.target.position.set(px, py, -s);
  cardboard?.sync();
  sparks.forEach((p, i) => {
    p.visible =
      playing &&
      ((held("Space") && brake > 0 && brake < 40 && v > 1) ||
        race.cool > 0.38 ||
        (!body && v > 2 && race.grounded));
    const t = (time * 3 + i * 0.19) % 1;
    p.position.set(
      px + (i % 2 ? 1 : -1) * (0.8 + t * 0.75),
      py + y + 0.5 + t * 2 * Math.sin(i) ** 2,
      -s + 1 + t * 4,
    );
  });
  // The driver keeps the view after the line until the kart comes to rest.
  const resting = !!race.result?.finished && race.restAt >= 0;
  const view = playing && !resting ? views[viewIndex] : "chase";
  ripple?.(time);
  const wet = playing && !race.result && race.wet > 0;
  $("#wet").hidden = !wet;
  $("#drops").style.opacity =
    wet && view === "driver" ? String(Math.min(1, race.wet * 0.6)) : "0";
  const high = view === "high";
  const intro = high ? 0 : Math.max(0, 1 - time / 2);
  const speed = Math.min(1, v / 35);
  camera.fov = Math.max(
    view === "driver" ? 74 : 57 + speed ** 2 * 14,
    Math.min(95, 67 / camera.aspect),
  );
  camera.updateProjectionMatrix();
  const preview = !!cpu && !playing && !time;
  // Past the end of the pipe a falling kart can still be high above the road.
  const height = y + race.pose.up * (1 - pipeAt(s)) * 1.7;
  const back =
    (camera.aspect < 0.8 ? 8 : 6.45) +
    (high ? 2.6 : 0) -
    0.73 * intro +
    (preview ? (camera.aspect < 0.8 ? 3.3 : 1.9) : 0);
  // The road centre and direction jump when the kart enters or leaves a
  // route. Carry the difference over and let it fade to keep the view smooth.
  const aim = (route: Route) =>
    center(s + 8, route) +
    (preview
      ? 0
      : (race.pose.across + offset(s, race.route) - offset(s, route)) * 0.66);
  const trail = (route: Route) => -heading(s, route) * back * 0.78;
  if (race.route !== viewRoute) {
    if (playing && time) {
      viewAim += aim(viewRoute) - aim(race.route);
      viewTrail += trail(viewRoute) - trail(race.route);
    }
    viewRoute = race.route;
  }
  viewAim *= Math.exp(-3.5 * dt);
  viewTrail *= Math.exp(-3.5 * dt);
  // Stay the same distance above a banked road.
  const lifted = (at: number, worldX: number) =>
    rise(at, worldX - center(at, race.route));
  camera.position.set(
    px + trail(race.route) + viewTrail - 1.1 * intro + (preview ? lanes[2] : 0),
    py +
      (high ? 6.6 : 3.85) +
      elevation(s - back) -
      py -
      0.22 * back -
      speed * 0.36 +
      -0.41 * intro +
      race.compression * 0.66 +
      height * 0.52,
    -s + back,
  );
  camera.position.y += lifted(s - back, camera.position.x);
  // The level top behind the gate would hide the karts from a camera far back.
  if (s < startLine + 20)
    camera.position.y += Math.max(
      0,
      slope * back - (elevation(s - back) - elevation(s)) - 1.75,
    );
  camera.lookAt(
    aim(race.route) + viewAim + 1.6 * intro,
    elevation(s + 8) +
      8 * 0.22 +
      0.24 -
      (high ? 1.35 : 2.43 * intro) -
      speed * 0.15 +
      height * 0.32 +
      lifted(s + 8, aim(race.route)),
    -s - 8,
  );
  // In the pipe the camera stays near the middle and upright, so the kart is
  // seen going round. Turning the view with it would make players sick.
  const inside = pipeAt(s);
  if (inside) {
    const { across, up } = race.pose;
    // Far enough back to see the kart on the floor and on the ceiling.
    const far = back + 4;
    viewPipe
      .set(
        center(s - far) + across * 0.3,
        elevation(s - far) + 4 + up * 0.27,
        -s + far,
      )
      .sub(camera.position);
    camera.position.addScaledVector(viewPipe, inside);
    viewPipe.set(
      center(s + 8) + across * 0.55,
      elevation(s + 8) + 2 + up * 0.5,
      -s - 8,
    );
    const facing = camera.quaternion.clone();
    camera.lookAt(viewPipe);
    camera.quaternion.slerpQuaternions(facing, camera.quaternion, inside);
  }
  // A slight roll shows the bank without turning the horizon too far.
  if (!calm.matches)
    camera.rotateZ(Math.atan(crossSlope(s, race.route ? 0 : x)) * 0.35);
  for (const span of overhead)
    span.group.visible = !high || span.s > s || span.s < s - back - 1;
  if (view === "driver") {
    // Follow the kart's heading and slope without inheriting suspension shake.
    const sway = calm.matches ? 0 : 0.35 * race.rocking;
    playerView.chassis.localToWorld(
      camera.position.set(0, 1.94 - 0.3 * Math.abs(sway), 0.08 - sway),
    );
    camera.rotation.copy(cart.rotation);
    camera.rotateX(-0.17);
  }
  cushion.scale.z = 1;
  if (resting) {
    // Start at an open front quarter, then swing alongside the kart.
    const t = race.coastTime - race.restAt + 0.7;
    const hit = race.impactTime >= 0 ? race.coastTime - race.impactTime : -1;
    const angle = Math.min(1.93, 0.68 + t * 0.69);
    const rad = camera.aspect < 0.85 ? 7 : 6.25;
    const lateral = Math.sin(angle) * rad * finishSide;
    const forward = Math.cos(angle) * rad;
    const norm = Math.hypot(1, dir);
    const ds = (forward - lateral * dir) / norm;
    camera.position.set(
      px + (forward * dir + lateral) / norm,
      py + 2.25 - slope * ds + Math.min(1.6, t * 0.65),
      -s - ds,
    );
    camera.lookAt(px, py + 1, -s);
    camera.fov = Math.max(52, Math.min(94, 54 / camera.aspect));
    camera.updateProjectionMatrix();
    if (hit >= 0) {
      const crush =
        Math.min(0.72, race.impactSpeed * 0.02) *
        Math.sin(hit * 13) *
        Math.exp(-hit * 4);
      cushion.scale.z = 1 - crush;
      cushion.position.z = -cushionAt - crush * 1.55;
    }
  } else cushion.position.z = -cushionAt;
  dropGate(time);
  sky.position.set(px, py, -s);
  const percent = Math.round(slope * 100);
  $("#grade").textContent =
    (percent < 0 ? "▲ UP " : "▼ DOWN ") + Math.abs(percent) + "%";
  $("#grade").classList.toggle("steep", percent >= 50);
  $("#clock").textContent = format(time);
  $("strong").textContent = String(Math.round(v * 3.6));
  $("#remaining").textContent = Math.max(0, Math.ceil(length - s)) + " m left";
  $("#progress").style.width =
    Math.min(100, (100 * (s - startLine)) / fullLength) + "%";
  for (const [id, value] of [
    ["brake", brake],
    ["body", body],
  ] as const) {
    $("#" + id).textContent = value
      ? Math.ceil(value) + "%"
      : id === "brake"
        ? "BROKEN"
        : "0%";
    const bar = $("label:has(#" + id + ") + div > div");
    bar.style.width = value + "%";
    bar.style.backgroundColor = value < 25 ? "#ff4734" : "";
  }
  controls[2].classList.toggle("broken", brake <= 0);
  const brakeLabel = brake > 0 ? "BRAKE" : "BROKEN";
  if (controls[2].textContent !== brakeLabel)
    controls[2].textContent = brakeLabel;
  $("#wheels").textContent = race.wheelCount + " / 4";
  $("#wheels").classList.toggle("critical", race.wheelCount < 3);
  const damage = $("#damage");
  damage.hidden =
    !playing || time - race.damageAt > 1.65 || race.lastDamage < 0.01;
  damage.textContent =
    body <= 0
      ? "STEERING UNSTABLE"
      : "BODY −" +
        (Math.ceil(race.body + race.lastDamage) - Math.ceil(race.body)) +
        "%";
  $("#body").classList.toggle("critical", body < 35);
  if (!body) $("#body").textContent = "WRECKED";
  const ramp = rampsOn(race.route).find((r) => r > s + 9 && r < s + 65);
  const row = race.route
    ? undefined
    : hayRows.find(([t]) => t > s && t < s + 55);
  const choosing = !race.route && s > fork.start - 90 && s < fork.split;
  const next = nextBend(s, () => 7) ?? Infinity;
  const distance = next - s;
  const limit = Math.round(race.tuning.target * pace(next));
  const bank = banks.find((t) => t - s < 65 && s < t - 10);
  // The raised side of a bank needs no brakes.
  const warning =
    !isBank(next) &&
    distance <
      Math.max(
        47,
        v * 1.1 +
          (v * v - (limit / 3.6) ** 2) /
            Math.max(3, 38 * race.tuning.brake - 12),
      );
  const urgent = warning && v * 3.6 > limit + 2;
  $("#notice").classList.toggle("urgent", playing && urgent);
  $("#notice").textContent = !playing
    ? ""
    : hold > 0
      ? lamp > 1
        ? "READY"
        : "SET"
      : warning && !roll && brake > 0
        ? (outside(next) > 0 ? "◀ LEFT" : "RIGHT ▶") +
          "　" +
          (urgent ? "BRAKE! " : "") +
          limit +
          " km/h　" +
          Math.max(0, Math.ceil(distance)) +
          " m"
        : time < until &&
            !(time < until - 0.62 && $("#impact").textContent === msg)
          ? msg
          : time < 1
            ? "GO!"
            : row
              ? row[1] < 0
                ? say("HAY! KEEP RIGHT ▶")
                : say("HAY! ◀ KEEP LEFT")
              : choosing
                ? "◀ JUMP   /   SLALOM ▶"
                : playing && !race.loops && Math.abs(race.turned) > 4
                  ? "LET GO, OR HOLD FOR A RISKY 2ND LOOP!"
                  : playing &&
                      s > pipe.start - 70 &&
                      s < pipe.end - 105 &&
                      !race.loops &&
                      Math.abs(race.pose.angle) < 0.7
                    ? v * 3.6 > 155
                      ? "◀ TURN IN AT THE ENTRANCE FOR 2 LOOPS ▶"
                      : v * 3.6 > 140
                        ? "◀ HOLD A TURN TO LOOP ▶"
                        : "TOO SLOW TO LOOP! STAY LOW"
                    : bank
                      ? (outside(bank) < 0 ? "RIGHT ▶" : "◀ LEFT") +
                        "　BANK! RIDE HIGH"
                      : ramp
                        ? rampSide(ramp) < 0
                          ? "◀ JUMP   /   BYPASS ▶"
                          : "◀ BYPASS   /   JUMP ▶"
                        : obstacles.some(
                              ([t, , route]) =>
                                isWall(t) &&
                                route === race.route &&
                                t > s &&
                                t < s + 48,
                            )
                          ? "SMASH THROUGH!"
                          : brake === 0
                            ? "BRAKES GONE"
                            : brake < 20
                              ? "LOW BRAKES"
                              : "";
  if (playing && choosing && body < 40)
    $("#notice").textContent = "LOW BODY! TAKE SLALOM ▶";
  if (playing && ramp && body < 40 && !warning && time >= until)
    $("#notice").textContent =
      rampSide(ramp) < 0 ? "LOW BODY! KEEP RIGHT ▶" : "◀ KEEP LEFT! LOW BODY";
  if (playing && !warning && time >= until && !race.result && !row) {
    const pool = puddles.find((p) => p.start > s && p.start - s < 43);
    if (ramp === course.pit.ramp && s < pit.start)
      $("#notice").textContent =
        rampSide(ramp) < 0
          ? "◀ JUMP LEFT OVER WATER"
          : "JUMP RIGHT OVER WATER ▶";
    else if (pool)
      $("#notice").textContent =
        pool.side < 0 ? "PUDDLE! KEEP RIGHT ▶" : "◀ PUDDLE! KEEP LEFT";
  }
  const effort = playing ? strain(race) : 0;
  $("#notice").classList.toggle("strain", effort > 0);
  if (playing && !warning && !row && !race.result) {
    if (effort)
      $("#notice").textContent = v < stallSpeed ? "CRAWLING…" : "LOSING SPEED!";
    else if (
      time >= until &&
      !ramp &&
      climbs.some((c) => c.start > s && c.start - s < 130)
    )
      $("#notice").textContent = "▲ CLIMB AHEAD! KEEP YOUR SPEED";
  }
  const cheering = playing && !race.result && time - race.cheerAt < 1.75;
  $("#crowd").textContent =
    "CROWD  " + (race.result?.crowd ?? race.crowd).toLocaleString("en-US");
  $("#cheer").textContent = cheering && !showPoints ? say(race.cheerText) : "";
  $("#crowd").classList.toggle("hot", cheering);
  if (playing && !race.result && !race.wheelCount) {
    $("#notice").textContent =
      "SLIDING!　" + Math.ceil(length - s) + " m TO GO";
    $("#notice").classList.remove("urgent");
  }
  if (playing && race.result?.finished) {
    const stoppable = !resting && race.wheelCount > 0 && brake > 0;
    $("#notice").textContent =
      "FINISH   " + format(time) + (stoppable ? "　BRAKE!" : "");
    $("#notice").classList.toggle("urgent", stoppable);
    damage.hidden = true;
  }
  if (playing && race.over && cpu && !cpu.result) {
    $("#notice").textContent =
      "CPU RUN  ▶▶  " +
      Math.floor(((cpu.s - startLine) / fullLength) * 100) +
      "%";
    $("#notice").classList.remove("urgent");
  }
  document.body.classList.toggle("coasting", playing && race.over);
  if (playing && dt && !race.over) rush(race, dt);
  if (playing && !race.over) {
    wetTrail(race, dt);
    if (effort) labour(race, effort, dt);
    if (cpu && show) wetTrail(cpu, dt);
  }
  updateSound(race, playing, held("Space"));
  updateFx(dt);
  if (playing) crowd.update(dt, [race, cpu ?? null]);
  playerView.driver.visible = view !== "driver";
  // After the camera is placed, so that only the kart shakes.
  if (effort && !calm.matches) {
    playerView.chassis.position.y += 0.025 * effort * Math.sin(time * 58);
    playerView.chassis.rotation.z += 0.014 * effort * Math.sin(time * 41);
  }
  renderer.render(scene, camera);
  playerView.driver.visible = true;
}
let last = performance.now(),
  acc = 0;
function loop(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (paused.open) {
    requestAnimationFrame(loop);
    return;
  }
  if (playing && hold > 0) {
    hold -= dt;
    const next = Math.max(0, Math.ceil(hold / half));
    if (next !== lamp) light(next);
    if (hold <= 0) acc = -hold;
  } else if (playing) {
    acc += dt;
    const digital =
      Number(held("ArrowRight") || keys.has("KeyD")) -
      Number(held("ArrowLeft") || keys.has("KeyA"));
    const steer = digital || steering.value();
    const braking = held("Space");
    while (acc >= 1 / 120) {
      if (cpu) updateDraft(race, cpu);
      if (race.result) race.coast(1 / 120, steer, braking);
      else race.step(1 / 120, steer, braking);
      if (cpu) {
        // It pulls over to its own side and stops, if it still can.
        if (cpu.result)
          cpu.coast(
            1 / 120,
            Math.max(-1, Math.min(1, ((cpu.x < 0 ? -3.5 : 3.5) - cpu.x) * 0.5)),
            true,
          );
        else driveCPU(cpu, race, difficulty);
        bump(race, cpu);
      }
      cardboard.step(race, cpu);
      if (bits.length) {
        clean(1 / 120);
      }
      acc -= 1 / 120;
    }
    if (race.over) {
      // Fast-forward in short batches so debris still affects the opponent
      // without blocking input or rendering after an early retirement.
      const deadline = performance.now() + 14;
      while (cpu && !cpu.result && performance.now() < deadline) {
        updateDraft(race, cpu);
        driveCPU(cpu, race, difficulty);
        cardboard.step(race, cpu);
        if (bits.length) clean(1 / 120);
      }
      if (!cpu || cpu.result) finish();
    }
  }
  if (!playing && bits.length) {
    world.timestep = Math.min(dt, 1 / 30);
    world.step();
    clean(dt);
  }
  draw(dt);
  requestAnimationFrame(loop);
}
// Build shaders and load textures before the start to avoid pauses in the race.
function prepare() {
  renderer.compile(scene, camera);
  scene.traverse((o) => {
    const map = o instanceof T.Mesh && o.material.map;
    if (map) renderer.initTexture(map);
  });
  // Shadows choose their shader again after each instanced mesh. Draw plain and
  // textured casters once in that order, because compile() skips shadows.
  const casters = new T.Group();
  const shape = new T.BoxGeometry(0.01, 0.01, 0.01);
  const plain = new T.MeshStandardMaterial(),
    textured = new T.MeshStandardMaterial({ map: timber });
  for (const material of [plain, textured])
    casters.add(
      new T.InstancedMesh(shape, plain, 1),
      new T.Mesh(shape, material),
    );
  for (const o of casters.children) {
    o.castShadow = true;
    o.frustumCulled = false;
  }
  scene.add(casters);
  renderer.render(scene, camera);
  scene.remove(casters);
  ripple = installWater(renderer, scene);
  renderer.compile(scene, camera);
  shape.dispose();
  plain.dispose();
  textured.dispose();
}
worldReady.then((w) => {
  world = w;
  cardboard = boxPhysics(world, crates);
  prepare();
  ($("#start") as HTMLButtonElement).disabled = false;
  $("#start").textContent = "START  ▶";
});
requestAnimationFrame(loop);

const alongRoad = new T.Vector3(),
  viewPipe = new T.Vector3(),
  curled = new T.Quaternion();
function place(race: Race, view: typeof playerView) {
  const { cart, chassis, wheels, shadow, panels, casing, scratches } = view;
  const { s, x, y, v, vx, roll, time, body, brake } = race;

  const { across, up, angle } = race.pose;
  const px = center(s, race.route) + across,
    // Rest both sides on a bank, which curves slightly under the kart.
    half = race.spec.track / 2,
    py = elevation(s) + (rise(s, x - half) + rise(s, x + half)) / 2 + up,
    slope = grade(s),
    dir = heading(s, race.route);

  const gap = Math.max(0, Math.min(...race.wheels.map((w) => w.gap)));
  const onRamp = race.wheels.some((w) => w.ramp);
  const tilt = -Math.atan(slope);
  // Rotate in the road plane first so steering never lifts a wheel.
  const yaw =
    -race.skid - Math.atan2(dir + vx / Math.max(10, v), Math.hypot(1, slope));
  const inFlight = gap > 0.015;

  const lift =
    y +
    (onRamp ? 0.04 : 0) +
    // Sliding on the roof, the driver's helmet stays above the road.
    Math.abs(Math.sin(roll / 2)) * (race.roof ? 2.2 : 1.42);
  // Up means away from the wall inside the pipe.
  cart.position.set(
    px - Math.sin(angle) * lift,
    py + Math.cos(angle) * lift,
    -s,
  );
  cart.rotation.set(
    tilt + Math.atan(race.incline),
    yaw,
    roll + Math.atan(race.tilt),
    "XYZ",
  );
  lean(cart, s, x);
  // Turn round the road's own direction, before the kart's heading.
  curled.setFromAxisAngle(alongRoad.set(-dir, slope, 1).normalize(), angle);
  cart.quaternion.premultiply(curled);
  const { rocking } = race;
  poseDriver(race.driverLean, race.steering, view, rocking);
  chassis.rotation.z =
    race.bank + race.steering * Math.min(1, v / 14) * 0.095 * race.tuning.roll;
  chassis.rotation.x =
    race.pitch -
    (race.load * 0.09 * race.tuning.brake * race.spec.height) / 0.72 -
    // The body dips and rises with the driver's weight.
    (calm.matches ? 0 : rocking * 0.09);
  chassis.position.y =
    race.tuning.radius -
    0.45 +
    race.compression +
    (inFlight ? 0 : 0.012 * Math.min(1, v / 18) * Math.sin(s * 2.2));
  for (const { pivot, rotor, front, side } of wheels) {
    const contact = race.wheels[(front ? 0 : 2) + (side > 0 ? 1 : 0)];
    pivot.visible = contact.attached;
    shadow.children[(front ? 1 : 3) + (side > 0 ? 1 : 0)].visible =
      contact.attached;
    pivot.position.y =
      race.tuning.radius +
      Math.min(0.16, Math.max(-0.09, -contact.gap)) +
      (s > bumps.start && s < bumps.end ? 0.04 : 0);
    pivot.rotation.y = front
      ? -race.steering *
        ((race.spec.lock * Math.PI) / 180) *
        (1 - 0.1 * (Math.abs(race.steering) - side * race.steering))
      : 0;
    rotor.rotation.x = -race.spin;
  }
  const above =
    ground(s, onRamp ? Math.sign(x) : 0, race.route) +
    (onRamp || (s >= bumps.start && s <= bumps.end) ? 0.077 : 0.058);
  shadow.visible = !race.falling;
  shadow.position.set(
    px - Math.sin(angle) * above,
    py + Math.cos(angle) * above,
    -s,
  );
  shadow.rotation.set(tilt, yaw, 0, "XYZ");
  lean(shadow, s, x);
  shadow.quaternion.premultiply(curled);
  shadow.children.forEach(
    (m) =>
      ((m as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>).material.opacity =
        0.86 / (1 + gap * 2 + Math.abs(roll))),
  );
  panels.forEach((p, i) => (p.visible = body > i * 20));
  casing.forEach((m, i) => (m.visible = body > [0, 36, 58, 19][i]));
  scratches.visible = body > 0 && body < 95;
  scratches.material.opacity = 1 - body / 100;
  return { px, py, dir, slope };
}
