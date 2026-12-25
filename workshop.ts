import * as T from "three";
import {
  cart,
  scene,
  fitCart,
  poseDriver,
  part,
  wheels,
  chassis,
  panels,
  flutter,
  casing,
  scratches,
} from "./scene";
import { paint, timber, enamel, tape, print } from "./materials";
import type { Spec } from "./race";

export function workshop() {
  const host = document.getElementById("bench")!;
  const room = new T.Scene(),
    cam = new T.PerspectiveCamera(35, 1, 0.03, 48);
  room.background = new T.Color(0x254647);
  room.add(new T.HemisphereLight(0xffefd4, 0xc1a6ac, 2));
  const key = new T.DirectionalLight(0xffdfa3, 2.5);
  key.position.set(3, 7, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.012;
  room.add(key);
  const fill = new T.DirectionalLight(0x8acfff, 1.5);
  fill.position.set(-4, 3, -6);
  room.add(fill);
  const board = print(1024, 512, (c) => {
    c.fillStyle = "#30504a";
    c.fillRect(0, 0, 1024, 512);
    for (let x = 12; x < 1024; x += 21)
      for (let y = 0; y < 512; y += 21) {
        c.fillStyle = "#1b312f";
        c.beginPath();
        c.arc(x, y, 3, 0, 7);
        c.fill();
      }
    c.filter = "blur(3px)";
    for (let i = 0; i < 7; i++) {
      c.fillStyle = "#b4b5a4";
      c.fillRect(291 + i * 29, 230, 9, 150 - i * 10);
      c.strokeStyle = "#b4b5a4";
      c.lineWidth = 9;
      c.beginPath();
      c.arc(295 + i * 29, 215, 11, -0.6, 3.74);
      c.stroke();
    }
    c.save();
    c.translate(570, 217);
    c.rotate(-0.11);
    c.fillStyle = "#326782";
    c.fillRect(0, 0, 179, 123);
    c.strokeStyle = "#b3dbd8";
    c.lineWidth = 2;
    c.strokeRect(6, 6, 167, 111);
    c.strokeRect(28, 38, 117, 45);
    for (const x of [47, 126]) {
      c.beginPath();
      c.arc(x, 82, 19, 0, 7);
      c.stroke();
    }
    c.restore();
    c.fillStyle = "#c09955";
    c.fillRect(745, 204, 38, 172);
    c.fillStyle = "#44423a";
    c.fillRect(710, 186, 107, 46);
  });
  paint(part(room, 0xffffff, 0, 2.8, -5.43, 13, 6.7, 0.12), board);
  paint(part(room, 0xffffff, 0, 0.12, -5.16, 12, 0.32, 0.36), timber);
  const group = new T.Group();
  room.add(group);
  for (let i = -7; i <= 7; i++) {
    const plank = paint(
      part(room, 0xffffff, 0, -0.09, i * 0.82, 17, 0.16, 0.81),
      timber,
    );
    plank.receiveShadow = true;
  }
  const mat = print(768, 640, (c) => {
    c.fillStyle = "#235c57";
    c.fillRect(0, 0, 768, 640);
    for (let i = 0; i < 768; i += 16) {
      c.fillStyle = i % 80 ? "#ffffff35" : "#ffe5a980";
      c.fillRect(i, 0, 1, 640);
      c.fillRect(0, i, 768, 1);
    }
    c.strokeStyle = "#efe3a3";
    c.lineWidth = 2;
    c.strokeRect(8, 8, 752, 624);
    for (let i = 0; i < 760; i += 4) c.fillRect(i, 8, 1, i % 20 ? 6 : 12);
    c.font = "bold 15px monospace";
    c.fillStyle = "#f2d798";
    c.fillText("LWS WORKS    /    CUTTING MAT    •    07", 24, 613);
  });
  const base = paint(part(room, 0xffffff, 0, 0.002, 0, 4.88, 0.02, 4.1), mat);
  base.receiveShadow = true;
  const metal = 0xa5b0ad;
  const tube = new T.CylinderGeometry(1, 1, 1, 24);
  for (let i = 0; i < 7; i++) {
    const x = 2.78 + Math.sin(i * 47) * 0.24,
      z = i * 0.34 - 1.03;
    part(
      room,
      metal,
      x,
      0.06,
      z,
      0.089,
      0.083,
      0.089,
      new T.CylinderGeometry(1, 1, 1, 6),
    );
    part(room, 0x272425, x, 0.07, z, 0.047, 0.082, 0.047, tube);
  }
  for (const [x, z, rot] of [
    [-1.22, 2.48, -0.24],
    [0.53, -2.54, 0.27],
  ]) {
    const tool = new T.Group();
    room.add(tool);
    tool.rotation.y = rot;
    tool.position.set(x, 0.06, z);
    part(tool, metal, 0, 0, 0, 1.04, 0.062, 0.14);
    part(tool, 0x546465, 0, 0.033, 0, 0.77, 0.014, 0.058);
    for (const d of [-1, 1])
      part(
        tool,
        metal,
        d * 0.62,
        0,
        0,
        1,
        1,
        1,
        new T.TorusGeometry(0.156, 0.056, 6, 16, 4.75),
      ).rotation.set(Math.PI / 2, 0, d > 0 ? 0.76 : 3.88);
  }
  for (const [x, z] of [
    [2.6, 1.92],
    [-2.67, -1.36],
  ]) {
    const can = paint(
      part(room, metal, x, 0.42, z, 0.27, 0.84, 0.27, tube),
      enamel,
    );
    can.castShadow = true;
    part(room, 0xffae19, x, 0.91, z, 0.27, 0.22, 0.27, tube);
    part(room, metal, x, 0.057, z, 0.28, 0.055, 0.28, tube);
  }
  const roll = paint(
    part(
      room,
      metal,
      -2.8,
      0.163,
      0.84,
      1,
      1,
      1,
      new T.TorusGeometry(0.329, 0.144, 8, 28),
    ),
    tape,
  );
  roll.rotation.x = Math.PI / 2;
  for (const d of [-1, 1]) {
    part(
      room,
      0xeec348,
      d * 0.95,
      0.03,
      d * 2.33,
      1.08,
      0.046,
      0.062,
    ).rotation.y = -0.25;
  }
  let renderer: T.WebGLRenderer | undefined;
  let spin = 0.86,
    pitch = 0.44,
    drag = false,
    px = 0,
    py = 0,
    dirty = true;
  let draft: Spec | undefined;
  host.onpointerdown = (e) => {
    host.setPointerCapture(e.pointerId);
    px = e.clientX;
    py = e.clientY;
    drag = true;
  };
  host.onpointermove = (e) => {
    if (!drag) return;
    spin += (e.clientX - px) * 0.014;
    pitch = T.MathUtils.clamp(pitch + (e.clientY - py) * 0.007, 0.17, 1.12);
    px = e.clientX;
    py = e.clientY;
    dirty = true;
  };
  host.onlostpointercapture = () => {
    drag = false;
  };
  new ResizeObserver(() => (dirty = true)).observe(host);
  return {
    configure(p: Spec) {
      draft = p;
      dirty = true;
    },
    draw() {
      if (!dirty || !draft || !host.clientWidth) return;
      if (!renderer) {
        renderer = new T.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(1.75, devicePixelRatio));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFSoftShadowMap;
        host.prepend(renderer.domElement);
      }
      dirty = false;
      renderer.setSize(host.clientWidth, host.clientHeight);
      cam.aspect = host.clientWidth / host.clientHeight;
      cam.updateProjectionMatrix();
      const distance =
        Math.max(7.35, 7.4 / cam.aspect) *
        Math.max(1, draft.length / 3.5, draft.width / 3);
      cam.position.set(
        0,
        1 + Math.sin(pitch) * distance,
        Math.cos(pitch) * distance,
      );
      cam.lookAt(0, 1, 0);
      group.rotation.y = spin;
      group.add(cart);
      cart.position.set(0, 0.016, 0);
      cart.rotation.set(0, 0, 0);
      fitCart(draft);
      poseDriver(0, 0);
      chassis.rotation.set(0, 0, 0);
      chassis.position.y = draft.diameter / 2 - 0.45;
      wheels.forEach((w) => {
        w.pivot.visible = true;
        w.pivot.rotation.y = 0;
      });
      panels.forEach((m) => (m.visible = true));
      casing.forEach((m) => (m.visible = true));
      scratches.visible = false;
      flutter(0, 0);
      renderer.render(room, cam);
      scene.add(cart);
    },
  };
}
