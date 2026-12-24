import * as T from "three";
type Brush = CanvasRenderingContext2D;
let seed = 876;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function print(w: number, h: number, paint: (c: Brush) => void) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d")!;
  paint(c);
  const map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function wear(c: Brush, w: number, h: number, amount: number) {
  for (let i = 0; i < amount; i++) {
    c.fillStyle = i % 2 ? "#35170732" : "#fff2ce45";
    c.fillRect(random() * w, random() * h, random() * 4, random() * 2);
  }
}
export const timber = print(1024, 256, (c) => {
  c.fillStyle = "#ca864b";
  c.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 490; i++) {
    const y = random() * 256,
      start = random() * 1200 - 350;
    c.strokeStyle = i % 3 ? "#62300e42" : "#ffdc9299";
    c.lineWidth = 0.5 + random() * 2;
    c.beginPath();
    for (let x = start; x < start + 460; x += 4)
      c.lineTo(
        x,
        y + Math.sin(x / 58 + y * 0.11) * 3 + Math.cos(0.03 * x + y * 0.07) * 3,
      );
    c.stroke();
  }
  for (const [x, y] of [
    [147, 60],
    [765, 129],
    [361, 187],
  ]) {
    for (let i = 1; i < 9; i++) {
      c.strokeStyle = "#56270890";
      c.beginPath();
      c.ellipse(x, y, 6 * i, 1.7 * i, 0.07, 0, 7);
      c.stroke();
    }
  }
  wear(c, 1024, 256, 5500);
});
export const straw = print(512, 256, (c) => {
  c.fillStyle = "#d9a83f";
  c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2600; i++) {
    const x = random() * 512,
      y = random() * 256;
    c.strokeStyle = ["#f6d775b0", "#a8742499", "#ffe9a0a0"][i % 3];
    c.lineWidth = 0.7 + random() * 1.6;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 14 + random() * 34, y + random() * 12 - 6);
    c.stroke();
  }
  // Baling twine
  c.fillStyle = "#8a3b22";
  for (const x of [130, 376]) c.fillRect(x, 0, 7, 256);
});
export const tape = print(128, 256, (c) => {
  c.fillStyle = "#a7aaa1";
  c.fillRect(0, 0, 128, 256);
  for (let x = 0; x < 128; x += 3) {
    c.fillStyle = "#584e4a55";
    c.fillRect(x, 0, 1, 256);
  }
  for (let y = 0; y < 256; y += 4) {
    c.fillStyle = "#fcf6e459";
    c.fillRect(0, y, 128, 1);
  }
  wear(c, 128, 256, 1000);
});
export const cardboard = print(512, 256, (c) => {
  c.fillStyle = "#cc9052";
  c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 512; i += 7) {
    c.fillStyle = "#66381824";
    c.fillRect(i, 0, 2, 256);
  }
  c.strokeStyle = "#653a2190";
  c.lineWidth = 4;
  c.strokeRect(3, 3, 506, 250);
  wear(c, 512, 256, 5600);
});
export const enamel = print(512, 256, (c) => {
  c.fillStyle = "#148786";
  c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 1800; i++) {
    const x = random() * 512,
      y =
        i % 4
          ? (i % 2 ? 1 : 255) + (i % 2 ? 1 : -1) * random() ** 3 * 26
          : random() * 256;
    c.fillStyle = i % 3 ? "#803e20" : "#e2b87b";
    c.fillRect(x, y, random() * 10, random() * 6);
  }
  wear(c, 512, 256, 4800);
});
export const warning = print(512, 80, (c) => {
  c.fillStyle = "#ffb81c";
  c.fillRect(0, 0, 512, 80);
  c.save();
  c.transform(1, 0, -0.6, 1, 0, 0);
  c.fillStyle = "#211d27";
  for (let x = 0; x < 600; x += 85) c.fillRect(x, 0, 40, 80);
  c.restore();
  wear(c, 512, 80, 1700);
});
const makePlate = (id: string) =>
  print(384, 256, (c) => {
    c.fillStyle = "#fff1c3";
    c.fillRect(0, 0, 384, 256);
    c.strokeStyle = "#241c22";
    c.lineWidth = 10;
    c.strokeRect(7, 7, 370, 242);
    c.font = "italic 1000 225px Arial";
    c.fillStyle = "#211c25";
    c.textAlign = "center";
    c.fillText(id, 180, 211);
    c.fillStyle = "#d34321";
    c.fillRect(26, 218, 325, 9);
    wear(c, 384, 256, 2100);
  });
export const freight = print(384, 216, (c) => {
  c.fillStyle = "#ffefc7";
  c.fillRect(0, 0, 384, 216);
  c.fillStyle = "#231f20";
  for (let i = 16; i < 221; i += 4) c.fillRect(i, 23, random() * 5, 73);
  c.font = "bold 22px monospace";
  c.fillText("LWS • 07-042", 16, 124);
  c.font = "bold 78px Arial";
  c.fillText("↑↑", 254, 88);
  c.fillStyle = "#c33827";
  c.fillRect(12, 140, 360, 64);
  c.font = "bold 47px Arial";
  c.fillStyle = "#fff8d4";
  c.fillText("F R A G I L E", 41, 190);
  wear(c, 384, 216, 2400);
});
export const wing = print(768, 128, (c) => {
  c.fillStyle = "#135652";
  c.fillRect(0, 0, 768, 128);
  c.fillStyle = "#ffcc36";
  for (let x = 0; x < 750; x += 53)
    if (x < 162 || x > 565) {
      c.beginPath();
      c.moveTo(x + 45, 5);
      c.lineTo(x + 10, 123);
      c.lineTo(x + 42, 123);
      c.lineTo(x + 77, 5);
      c.fill();
    }
  c.fillStyle = "#fff7d3";
  c.font = "italic 1000 94px Arial";
  c.textAlign = "center";
  c.fillText("NO FEAR", 384, 99, 350);
  wear(c, 768, 128, 2200);
});
export const paint = (mesh: T.Mesh, map: T.Texture) => {
  const mat = mesh.material as T.MeshStandardMaterial;
  mat.color.set(0xffffff);
  mat.map = map;
  return mesh;
};
export function inkEdge(mesh: T.Mesh) {
  const edges = new T.LineSegments(
    new T.EdgesGeometry(mesh.geometry, 36),
    new T.LineBasicMaterial({ color: 0x2c1917 }),
  );
  mesh.add(edges);
}
export function decal(
  parent: T.Object3D,
  map: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rot = 0,
) {
  const plane = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  );
  plane.position.set(x, y, z);
  plane.rotation.z = rot;
  parent.add(plane);
  return plane;
}
export const banner = (text: string) =>
  print(1024, 256, (c) => {
    c.fillStyle = "#153d3f";
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = "#fff8d8";
    c.font = "italic 1000 200px Arial";
    c.textAlign = "center";
    c.fillText(text, 501, 202, 930);
    wear(c, 1024, 256, 4200);
  });

export const plate = makePlate("07"),
  cpuPlate = makePlate("02");
