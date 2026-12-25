import R from "@dimforge/rapier3d-compat";
import {
  boxes,
  obstacles,
  center,
  length,
  roadStart,
  elevation,
  heading,
  bankAt,
  crossSlope,
  pipeAt,
  rise,
  surface,
  type Race,
} from "./race";
import type { Group } from "three";

const hayMass = 12;
type Kind = "box" | "tire" | "hay";

export function boxPhysics(world: R.World, meshes: Group[]) {
  // One continuous collision surface sampled from the rendered road.
  const vertices: number[] = [],
    triangles: number[] = [];
  let before = 0;
  for (let s = roadStart; s <= length + 100; s++) {
    const row = vertices.length / 3;
    const across = [-400, 400];
    // Banks and the pipe need finer steps across the road.
    if (bankAt(s) !== undefined || pipeAt(s) > 0)
      across.splice(
        1,
        0,
        ...Array.from({ length: 39 }, (_, i) => center(s) + i - 19),
      );
    for (const x of across) vertices.push(x, surface(s, x), -s);
    if (row) {
      const size = across.length;
      // Only the two outer corners match where a bank begins or ends.
      const steps = size === before ? size - 1 : 1;
      for (let i = 0; i < steps; i++) {
        const a = row - before + i,
          b = steps > 1 ? a + 1 : row - 1,
          c = row + i,
          d = steps > 1 ? c + 1 : row + size - 1;
        triangles.push(a, b, c, c, b, d);
      }
    }
    before = across.length;
  }
  world.createCollider(
    R.ColliderDesc.trimesh(
      new Float32Array(vertices),
      new Uint32Array(triangles),
    ).setFriction(0.9),
  );
  const cart = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  const hull = world.createCollider(
    R.ColliderDesc.cuboid(1.04, 0.66, 1.25).setFriction(0.3),
    cart,
  );
  const rival = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  const rivalHull = world.createCollider(
    R.ColliderDesc.cuboid(1.35, 0.66, 1.55).setFriction(0.3),
    rival,
  );
  rival.setEnabled(false);
  const items = meshes.map((mesh, i) => {
    const pos = mesh.position.clone(),
      rotation = mesh.quaternion.clone();
    const body = world.createRigidBody(
      R.RigidBodyDesc.fixed()
        .setTranslation(pos.x, pos.y, pos.z)
        .setRotation(rotation),
    );
    world.createCollider(
      boxes[i].hay
        ? R.ColliderDesc.cuboid(0.74, 0.47, 0.5)
            .setMass(hayMass)
            .setFriction(0.9)
            .setRestitution(0.08)
        : R.ColliderDesc.cuboid(1, 0.7, 0.65)
            .setMass(1)
            .setFriction(0.64)
            .setRestitution(0.29),
      body,
    );
    return { body, mesh, pos, rotation, ...boxes[i] };
  });
  // Continuous collision detection stays off for loose items. It took over 90%
  // of the physics time, and they are too thick to be skipped in one step.
  const active = new Set<(typeof items)[number]>();
  const loose = new Map<
    number,
    {
      kind: Kind;
      ignoreUntil: Map<Race, number>;
      rewarded: Set<Race>;
    }
  >();
  function track(collider: R.Collider, kind: Kind, owner: Race) {
    loose.set(collider.handle, {
      kind,
      ignoreUntil: new Map([[owner, owner.time + 0.45]]),
      rewarded: new Set(),
    });
  }
  function registerTire(collider: R.Collider, owner: Race) {
    track(collider, "tire", owner);
  }
  function forget(collider: R.Collider) {
    loose.delete(collider.handle);
  }
  // Collect the impulses of each step. Only the kart hulls need events.
  const events = new R.EventQueue(true);
  hull.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS);
  rivalHull.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS);
  const playerHits = new Map<number, number>(),
    cpuHits = new Map<number, number>();
  function react(race: Race, hits: Map<number, number>) {
    if (race.result) return;
    for (const [handle, impulse] of hits) {
      const item = loose.get(handle)!;
      if ((item.ignoreUntil.get(race) ?? 0) > race.time) continue;
      const c = world.getCollider(handle);
      const p = c.translation();
      const low =
        p.y - surface(-p.z, p.x) < (item.kind === "tire" ? 0.8 : 1.05);
      const offset = p.x - center(-p.z, race.route) - race.x;
      if (
        race.strikeDebris(
          item.kind,
          impulse,
          c.mass(),
          offset,
          low,
          !item.rewarded.has(race),
        )
      ) {
        item.rewarded.add(race);
        item.ignoreUntil.set(race, race.time + 0.65);
      }
    }
  }
  function reset(race: Race, cpu?: Race) {
    hull.setHalfExtents({
      x: race.spec.width / 2,
      y: 0.66,
      z: race.spec.length / 2,
    });
    rival.setEnabled(!!cpu);
    if (cpu) rival.setTranslation({ x: cpu.x, y: 0.72, z: 0 }, true);
    cart.setTranslation({ x: race.x, y: 0.72, z: 0 }, true);
    for (const b of active) {
      b.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      b.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      b.body.setBodyType(R.RigidBodyType.Fixed, true);
      b.body.setTranslation(b.pos, true);
      b.body.setRotation(b.rotation, true);
      b.mesh.position.copy(b.pos);
      b.mesh.quaternion.copy(b.rotation);
    }
    active.clear();
    loose.clear();
    connect(race);
    if (cpu) connect(cpu);
  }
  function connect(race: Race) {
    race.hitBox = (index, offset, v) => {
      const s = obstacles[index][0];
      // Nearby crates in a broken wall may have left their original slots.
      const base = items.find((b) => b.index === index && !b.level);
      if (base && active.has(base)) {
        const p = base.body.translation();
        if (
          Math.hypot(p.x - base.pos.x, p.z - base.pos.z, p.y - base.pos.y) >
          0.65
        )
          return false;
      }
      for (const b of items) {
        if (b.s !== s) continue;
        if (!active.has(b)) {
          b.body.setBodyType(R.RigidBodyType.Dynamic, true);
          active.add(b);
          track(b.body.collider(0), b.hay ? "hay" : "box", race);
        }
        if (b.index !== index || b.level) continue;
        loose
          .get(b.body.collider(0).handle)!
          .ignoreUntil.set(race, race.time + 0.45);
        const p = b.body.translation();
        const speed =
          Math.max(3, v) *
          Math.sqrt(race.spec.mass / 140) *
          (b.hay ? hayMass * 0.5 : 1);
        b.body.applyImpulseAtPoint(
          {
            x:
              speed * (heading(s, b.route) * 0.78 + offset * 0.33) +
              race.vx * 0.4,
            y: speed * 0.38,
            z: -speed * 0.87,
          },
          { x: p.x - offset * 0.43, y: p.y - 0.34, z: p.z + 0.48 },
          true,
        );
      }
      return true;
    };
  }
  function follow(body: R.RigidBody, race: Race) {
    const { s, x, y, route } = race;
    const { across, up, angle } = race.pose;
    const lean = Math.atan(crossSlope(s, x)) + angle;
    body.setNextKinematicTranslation({
      x: center(s, route) + across - Math.sin(angle) * (y + 0.72),
      y: elevation(s) + rise(s, x) + up + Math.cos(angle) * (y + 0.72),
      z: -s,
    });
    const half = lean / 2;
    body.setNextKinematicRotation({
      x: 0,
      y: 0,
      z: Math.sin(half),
      w: Math.cos(half),
    });
  }
  function step(race: Race, cpu?: Race) {
    if (cpu) follow(rival, cpu);
    follow(cart, race);
    world.timestep = 1 / 120;
    playerHits.clear();
    cpuHits.clear();
    world.step(events);
    events.drainContactForceEvents((e) => {
      const a = e.collider1(),
        b = e.collider2();
      const handle = loose.has(a) ? a : b;
      if (!loose.has(handle)) return;
      const hits =
        a === hull.handle || b === hull.handle ? playerHits : cpuHits;
      hits.set(handle, (hits.get(handle) ?? 0) + e.totalForceMagnitude() / 120);
    });
    react(race, playerHits);
    if (cpu) react(cpu, cpuHits);
  }
  function sync() {
    for (const { mesh, body } of active) {
      mesh.position.copy(body.translation());
      mesh.quaternion.copy(body.rotation());
    }
  }
  return { reset, step, sync, registerTire, forget };
}
