import { createServer } from "vite";
import * as T from "three";
import assert from "node:assert/strict";
const server = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});
const { crowdColors, clothes } = await server.ssrLoadModule("/crowd.ts");
await server.close();

const total = 2300;
const mesh = new T.InstancedMesh(
  new T.BoxGeometry(),
  new T.MeshBasicMaterial(),
  total * clothes,
);
const plain = new T.Color(0x256157);
for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, plain);
const fans = Array.from({ length: total }, (_, s) => ({
  s,
  mesh,
  index: s * clothes,
}));
const crowd = crowdColors(fans, [0xffb800, 0x0878ff, 0xff2255]);
const before = mesh.instanceColor.array.slice();
const run = (seconds, racers) => {
  for (let i = 0; i < seconds * 60; i++) crowd.update(1 / 60, racers);
};
const a = { s: 500, crowd: 0 },
  b = { s: 500, crowd: 0 };
run(1, [a, b, null]);
assert.deepEqual(crowd.count(), [0, 0, 0]);

// The colour starts at the kart and runs ahead, never back.
a.crowd = 400;
run(0.5, [a, b, null]);
assert.ok(crowd.count(500, 540)[0] > 30);
assert.equal(crowd.count(600)[0], 0);
run(4, [a, b, null]);
assert.ok(crowd.count(600, 700)[0] > 0);
assert.equal(crowd.count(0, 500)[0], 0);
assert.equal(crowd.count(870)[0], 0);

// A rival with the same points takes about half of them back.
const mine = crowd.count(500, 600)[0];
b.crowd = 400;
run(4, [a, b, null]);
const [left, right] = crowd.count(500, 600);
assert.ok(left < mine * 0.75 && Math.abs(left - right) < 20);
// Seats repeat in small groups, so colours must not follow their order.
for (const step of [2, 3, 4]) {
  const group = Array.from({ length: step }, (_, k) =>
    Array.from({ length: Math.floor(100 / step) }, (_, i) => {
      const s = 500 + i * step + k;
      return crowd.count(s, s + 1)[0];
    }).reduce((x, y) => x + y, 0),
  );
  assert.ok(Math.min(...group) > Math.max(...group) * 0.3, String(group));
}
b.crowd = 2000;
run(4, [a, b, null]);
assert.ok(crowd.count(500, 600)[1] > crowd.count(500, 600)[0] * 2);

// A new race restores every original colour.
crowd.reset();
assert.deepEqual(crowd.count(), [0, 0, 0]);
assert.deepEqual(mesh.instanceColor.array, before);
console.log("Crowd colours passed");
