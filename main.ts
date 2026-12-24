import { artDirection } from "./art";
import { workshop } from "./workshop";
import { burst, resetFx, updateFx } from "./effects";
import { loadSpec, setup } from "./garage";
import { boxPhysics } from "./boxes";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import {
  Race,
  driveCPU,
  levels,
  type Level,
  bump,
  verdict,
  standard,
  cushionAt,
  turns,
  center,
  heading,
  length,
  grade,
  elevation,
  ground,
  ramps,
  rampSide,
  walls,
} from "./race";
import {
  scene,
  playerView,
  makeRival,
  camera,
  cushion,
  cart,
  fitCart,
  flutter,
  poseDriver,
  wheels,
  sun,
  crates,
  sky,
  part,
} from "./scene";
const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const touchDevice = matchMedia("(pointer: coarse)");
const renderer = new T.WebGLRenderer({ antialias: !touchDevice.matches });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
document.body.append(renderer.domElement);
const renderGame = artDirection(renderer);
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = Math.max(57, Math.min(95, 67 / camera.aspect));
  camera.updateProjectionMatrix();
  const cap = touchDevice.matches
    ? Math.min(1.5, Math.sqrt(820000 / (innerWidth * innerHeight)))
    : 1.5;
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
const bits: { mesh: T.Mesh | T.Group; body: R.RigidBody; life: number }[] = [];
function debris(count: number) {
  for (let i = 0; i < count; i++) {
    const p = cart.position;
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y + 0.4, p.z)
        .setLinvel(
          Math.random() * 12 - 6,
          3 + Math.random() * 6,
          -race.v * 0.65,
        )
        .setAngvel({ x: 5, y: 3, z: 7 }),
    );
    world.createCollider(R.ColliderDesc.cuboid(0.2, 0.08, 0.15), body);
    const mesh = part(
      scene,
      [0xe72e24, 0x212333, 0xffba12][i % 3],
      0,
      0,
      0,
      0.42,
      0.16,
      0.31,
    );
    bits.push({ mesh, body, life: 1.5 });
  }
}
function clean(dt: number) {
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.life -= dt;
    if (b.life <= 0) {
      cardboard.forget(b.body.collider(0));
      world.removeRigidBody(b.body);
      scene.remove(b.mesh);
      if (b.mesh instanceof T.Mesh) (b.mesh.material as T.Material).dispose();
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
        heading(race.s) * race.v * 0.72 + side * 2.8,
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
  body.enableCcd(true);
  cardboard.registerTire(tire, race);
  bits.push({ mesh, body, life: 12 });
  if (race === cpu) return;
  burst(
    race,
    false,
    race.gameOver
      ? "LAST WHEEL!"
      : race.wheelCount === 3
        ? "FRAME BREAK!"
        : "WHEEL LOST!",
  );
}
function grid() {
  race.x = duel ? -2.15 : 0;
  cpu = duel ? new Race() : undefined;
  if (cpu) {
    cpu.x = 2.15;
    cpu.hits = race.hits;
    const opponent = cpu;
    cpu.wheelLost = (i) => {
      shedWheel(i, opponent, rival);
    };
  }
}
grid();
function start() {
  if (!world) return;
  clean(Infinity);
  resetFx();
  acc = 0;
  clearInputs();
  race = new Race(spec);
  grid();
  cardboard.reset(race, cpu);
  race.wheelLost = (i) => shedWheel(i, race, playerView);
  playing = true;
  until = 0;
  race.event = (text, count) => {
    msg = text;
    until = race.time + 1.35;
    if (text === "POOF!") {
      burst(race, true, "POOF!");
      return;
    }
    debris(count * 2);
    if (
      text === "BOX BLAST!" ||
      text === "WALL SMASH!" ||
      text === "BOX RETURN!"
    )
      burst(race, true, text);
    else if (count >= 2 && race.time - race.lastWheelAt > 0.45)
      burst(
        race,
        false,
        text.startsWith("BRAKES")
          ? "SNAP!"
          : text.startsWith("JUMP")
            ? "HARD LANDING!"
            : text,
      );
  };
  $("#menu").hidden = true;
  document.body.className = "play";
}
function finish() {
  playing = false;
  clearInputs();
  document.body.className = "end";
  $("#menu").append($("#art"));
  $("#menu").hidden = false;
  $("#result").hidden = false;
  const title = cpu
    ? verdict(race, cpu) + " · " + difficulty.toUpperCase()
    : race.gameOver
      ? "GAME OVER"
      : "FINISH";
  const scores = cpu ? [race.result!, cpu.result!] : [race.result!];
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
    key: "destructionPoints" | "lastWheelPoints" | "finishPoints",
  ) =>
    scores.some((r) => r[key]) ? row(label, (r) => r[key], "detail bonus") : "";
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
    scores.some((r) => r.debrisPoints)
      ? row("Debris hits", (r) => r.debrisPoints, "detail")
      : "",
    row("Damage", (r) => r.damagePoints, "detail"),
    row("Wheels lost", (r) => r.wheelPoints, "detail"),
    bonus("Total destruction", "destructionPoints"),
    bonus("Last wheel standing", "lastWheelPoints"),
    bonus("Finish bonus", "finishPoints"),
    row("TOTAL", (r) => r.total, "grand"),
    '<div class="breakdown">Best jump ' +
      race.bestJump.toFixed(1) +
      " m · Body " +
      Math.ceil(race.body) +
      "% · " +
      Math.floor(Math.min(length, race.s)) +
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
garage.addEventListener("close", () => fitCart(spec));
window.onkeydown = (e) => {
  if (paused.open) return;
  if (
    garage.open ||
    ((e.target === mode ||
      (e.target instanceof Node && $("#art").contains(e.target)) ||
      (e.target instanceof Node && choices.contains(e.target))) &&
      ["Enter", "Space"].includes(e.code))
  )
    return;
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
  paintInputs();
}
function pauseRace() {
  clearInputs();
  if (!playing || race.result || paused.open) return;
  paused.showModal();
}
function resume() {
  clearInputs();
  paused.close();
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
    if (touchDevice.matches) pauseRace();
  }
});
matchMedia("(orientation: landscape)").addEventListener("change", () => {
  clearInputs();
  if (touchDevice.matches) pauseRace();
});
controls.forEach((btn, index) => {
  btn.oncontextmenu = (e) => e.preventDefault();
  btn.onpointerdown = (e) => {
    if (!playing || paused.open || race.result) return;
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
const sparks = Array.from({ length: 22 }, () =>
  part(scene, 0xffb600, 0, 0, 0, 0.05, 0.05, 0.21),
);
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
    !cpu.stopped &&
    (cpu.s - s > -1.5 || (Math.abs(cpu.x - x) > 2.1 && cpu.s - s > -3.8)) &&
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
        ? "CPU · " + cpu.result.total.toLocaleString("en-US") + " pts"
        : Math.abs(d) < 2
          ? "SIDE BY SIDE"
          : (d > 0 ? "CPU LEADS " : "YOU LEAD ") + Math.abs(d) + " m";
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
  const intro = playing ? Math.max(0, 1 - time / 2) : time === 0 ? 1 : 0;
  const speed = Math.min(1, v / 35);
  camera.fov = Math.max(57 + speed ** 2 * 14, Math.min(95, 67 / camera.aspect));
  camera.updateProjectionMatrix();
  const preview = !!cpu && !playing && !time;
  const back =
    (camera.aspect < 0.8 ? 8 : 6.45) -
    0.73 * intro +
    (preview ? (camera.aspect < 0.8 ? 3.3 : 1.9) : 0);
  camera.position.set(
    px - dir * back * 0.78 - 2.35 * intro + (preview ? 2.15 : 0),
    py +
      3.85 +
      elevation(s - back) -
      py -
      0.22 * back -
      speed * 0.36 +
      -0.41 * intro +
      race.compression * 0.66 +
      y * 0.52,
    -s + back,
  );
  camera.lookAt(
    center(s + 8) + (preview ? 0 : x * 0.66) + 3.55 * intro,
    elevation(s + 8) + 8 * 0.22 + 0.24 - 2.43 * intro - speed * 0.15 + y * 0.32,
    -s - 8,
  );
  cushion.scale.z = 1;
  if (race.result?.finished) {
    // Track from an open front quarter, then swing alongside the impact.
    const t = race.coastTime;
    const hit = race.impactTime >= 0 ? t - race.impactTime : -1;
    const angle = Math.min(1.93, 0.68 + t * 0.69);
    const rad = camera.aspect < 0.85 ? 7 : 6.25;
    const lateral = Math.sin(angle) * rad * (dir > 0 ? 1 : -1);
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
  sky.position.set(px, py, -s);
  const percent = Math.round(slope * 100);
  $("#grade").textContent =
    (percent < 0 ? "▲ UP " : "▼ DOWN ") + Math.abs(percent) + "%";
  $("#grade").classList.toggle("steep", percent >= 50);
  $("#clock").textContent = format(time);
  $("strong").textContent = String(Math.round(v * 3.6));
  $("#remaining").textContent = Math.max(0, Math.ceil(length - s)) + " m left";
  $("#progress").style.width = Math.min(100, (100 * s) / length) + "%";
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
  const fork = ramps.find((r) => r > s + 9 && r < s + 65);
  const next = turns.findIndex((t) => t > s - 7);
  const distance = turns[next] - s;
  const limit = race.tuning.target;
  const warning =
    distance <
    Math.max(
      47,
      v * 1.1 +
        (v * v - (limit / 3.6) ** 2) / Math.max(3, 38 * race.tuning.brake - 12),
    );
  const urgent = warning && v * 3.6 > limit + 2;
  $("#notice").classList.toggle("urgent", playing && urgent);
  $("#notice").textContent = !playing
    ? ""
    : warning && !roll && brake > 0
      ? (next % 2 ? "◀ LEFT" : "RIGHT ▶") +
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
          : fork
            ? rampSide(fork) < 0
              ? "◀ JUMP   /   BYPASS ▶"
              : "◀ BYPASS   /   JUMP ▶"
            : walls.some((t) => t > s && t < s + 48)
              ? "SMASH THROUGH!"
              : brake === 0
                ? "BRAKES GONE"
                : brake < 20
                  ? "LOW BRAKES"
                  : "";
  if (playing && fork && body < 40 && !warning && time >= until)
    $("#notice").textContent =
      rampSide(fork) < 0 ? "LOW BODY! KEEP RIGHT ▶" : "◀ KEEP LEFT! LOW BODY";
  const cheering = playing && !race.result && time - race.cheerAt < 1.75;
  $("#crowd").textContent =
    "CROWD  " + (race.result?.crowd ?? race.crowd).toLocaleString("en-US");
  $("#cheer").textContent = cheering ? race.cheerText : "";
  $("#crowd").classList.toggle("hot", cheering);
  if (playing && race.result?.finished) {
    $("#notice").textContent = "FINISH   " + format(time);
    $("#notice").classList.remove("urgent");
    damage.hidden = true;
  }
  if (playing && (race.stopped || race.gameOver) && cpu && !cpu.result) {
    $("#notice").textContent =
      "CPU RUN  ▶▶  " + Math.floor((cpu.s / length) * 100) + "%";
    $("#notice").classList.remove("urgent");
  }
  document.body.classList.toggle("coasting", playing && !!race.result);
  updateFx(dt);
  renderGame(race);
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
  if (playing) {
    acc += dt;
    const steer =
      Number(held("ArrowRight") || keys.has("KeyD")) -
      Number(held("ArrowLeft") || keys.has("KeyA"));
    const braking = held("Space");
    while (acc >= 1 / 120) {
      if (race.result) race.coast(1 / 120);
      else race.step(1 / 120, steer, braking);
      if (cpu) {
        if (cpu.result) cpu.coast(1 / 120);
        else driveCPU(cpu, race, difficulty);
        bump(race, cpu);
      }
      cardboard.step(race, cpu);
      if (bits.length) {
        clean(1 / 120);
      }
      acc -= 1 / 120;
    }
    if (race.stopped || race.gameOver) {
      // Fast-forward in short batches so debris still affects the opponent
      // without blocking input or rendering after an early retirement.
      const deadline = performance.now() + 14;
      while (cpu && !cpu.result && performance.now() < deadline) {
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
worldReady.then((w) => {
  world = w;
  cardboard = boxPhysics(world, crates);
  ($("#start") as HTMLButtonElement).disabled = false;
  $("#start").textContent = "START  ▶";
});
requestAnimationFrame(loop);

function place(race: Race, view: typeof playerView) {
  const { cart, chassis, wheels, shadow, panels, casing, scratches } = view;
  const { s, x, y, v, vx, roll, time, body, brake } = race;

  const px = center(s) + x,
    py = elevation(s),
    slope = grade(s),
    dir = heading(s);

  const gap = Math.max(0, Math.min(...race.wheels.map((w) => w.gap)));
  const onRamp = race.wheels.some((w) => w.ramp);
  const tilt = -Math.atan(slope);
  // Rotate in the road plane first so steering never lifts a wheel.
  const yaw =
    -race.skid - Math.atan2(dir + vx / Math.max(10, v), Math.hypot(1, slope));
  const inFlight = gap > 0.015;

  cart.position.set(
    px,
    py + y + (onRamp ? 0.04 : 0) + Math.abs(Math.sin(roll / 2)) * 1.42,
    -s,
  );
  cart.rotation.set(
    tilt + Math.atan(race.incline),
    yaw,
    roll + Math.atan(race.tilt),
    "XYZ",
  );
  poseDriver(race.driverLean, view.driver, view.sleeves);
  chassis.rotation.z =
    race.bank + race.steering * Math.min(1, v / 14) * 0.095 * race.tuning.roll;
  chassis.rotation.x =
    race.pitch -
    (race.load * 0.09 * race.tuning.brake * race.spec.height) / 0.72;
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
      (s > 570 && s < 610 ? 0.04 : 0);
    pivot.rotation.y = front
      ? -race.steering *
        ((race.spec.lock * Math.PI) / 180) *
        (1 - 0.1 * (Math.abs(race.steering) - side * race.steering))
      : 0;
    rotor.rotation.x = -race.spin;
  }
  shadow.position.set(
    px,
    py +
      ground(s, onRamp ? Math.sign(x) : 0) +
      (onRamp || (s >= 570 && s <= 610) ? 0.077 : 0.058),
    -s,
  );
  shadow.rotation.set(tilt, yaw, 0, "XYZ");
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
