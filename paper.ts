import * as T from "three";
import { print } from "./materials";

type Ink = CanvasRenderingContext2D;
function shape(c: Ink, points: number[], fill: string, stroke = "", width = 2) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}
function circle(c: Ink, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
const cream = "#ffedc1",
  ink = "#242a31";
function fibers(c: Ink, count: number) {
  let seed = 121;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.save();
  c.globalCompositeOperation = "source-atop";
  for (let i = 0; i < count; i++) {
    c.fillStyle = i % 2 ? "#fff3d832" : "#50220920";
    c.fillRect(
      rand() * c.canvas.width,
      rand() * c.canvas.height,
      1 + rand() * 6,
      1 + rand() * 1.6,
    );
  }
  c.restore();
}

// Cut-and-fold scenery, drawn once. The same textures are instanced along the route.
export function makePaperProps() {
  const spruce = print(256, 384, (c) => {
    c.lineJoin = "round";
    const path = [
      127, 9, 203, 135, 173, 130, 233, 233, 203, 226, 249, 338, 142, 323, 141,
      380, 113, 381, 114, 324, 8, 348, 53, 232, 24, 243, 83, 134, 51, 144,
    ];
    shape(c, path, "#6b3d25", "#49271a", 10);
    c.save();
    c.translate(-1, -6);
    shape(c, path, "#167267", cream, 6);
    shape(
      c,
      [127, 15, 199, 132, 170, 127, 229, 230, 199, 224, 244, 335, 127, 320],
      "#104d4c",
    );
    shape(c, [127, 20, 118, 326, 130, 320], "#ffe3a570");
    shape(c, [32, 238, 128, 194, 224, 227, 126, 208], "#09392e80");
    shape(c, [57, 138, 128, 102, 196, 132, 125, 113], "#09392e80");
    for (let y = 108; y < 320; y += 12) {
      c.fillStyle = "#ffdf8540";
      c.fillRect(112 - y * 0.15, y, 9, 3);
    }
    c.restore();
    fibers(c, 4800);
  });
  const spectators = ["#ed4928", "#fab927", "#1c98a1"].map((color, k) =>
    print(192, 256, (c) => {
      c.lineJoin = "round";
      const path = [
        46, 251, 57, 146, 7, 83, 27, 63, 66, 103, 54, 56, 72, 19, 126, 16, 143,
        55, 128, 103, 170, 46, 186, 64, 139, 144, 149, 251,
      ];
      shape(c, path, ink, cream, 12);
      shape(
        c,
        [
          60, 202, 66, 144, 9, 83, 26, 68, 77, 115, 123, 111, 169, 52, 183, 66,
          130, 143, 140, 198,
        ],
        color,
      );
      circle(c, 97, 73, 41, ["#e99257", "#a85c45", "#ffd492"][k]);
      circle(c, 85, 68, 5, ink);
      circle(c, 112, 68, 5, ink);
      circle(c, 99, 88, 11, ink);
      circle(c, 98, 92, 5, "#fd5942");
      shape(
        c,
        [49, 58, 73, 18, 122, 19, 139, 42, 162, 49, 161, 57],
        color,
        ink,
        5,
      );
      c.font = "italic 1000 45px Arial";
      c.fillStyle = cream;
      c.fillText(["!", "★", "!"][k], 80, 171);
      fibers(c, 1800);
    }),
  );
  return [spruce, ...spectators].map(
    (map) =>
      new T.MeshBasicMaterial({ map, alphaTest: 0.45, side: T.DoubleSide }),
  );
}

export function paperRoad() {
  const paper = print(512, 512, (c) => {
    c.fillStyle = "#ece3cb";
    c.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 8) {
      c.fillStyle = "#5c411517";
      c.fillRect(x, 0, 2, 512);
      c.fillStyle = "#fffcdb3c";
      c.fillRect(x + 3, 0, 2, 512);
    }
    fibers(c, 12000);
    c.fillStyle = "#45221152";
    c.fillRect(0, 0, 512, 3);
    c.fillStyle = "#fffcdc";
    c.fillRect(0, 3, 512, 2);
    for (let i = 0; i < 512; i += 16) {
      c.fillStyle = "#6340105c";
      c.fillRect(i, 9, 9, 2);
    }
    for (const x of [60, 432]) {
      c.fillStyle = "#ffefbe80";
      c.fillRect(x, 0, 44, 24);
      c.fillRect(x, 487, 44, 25);
    }
  });
  paper.wrapS = paper.wrapT = T.RepeatWrapping;
  return paper;
}

export function backdrop(aspect: number, sketch: boolean) {
  const w = 1536,
    h = Math.round(w / Math.max(0.8, Math.min(3, aspect)));
  return print(w, h, (c) => {
    c.fillStyle = sketch ? "#f7ecd5" : "#68bdba";
    c.fillRect(0, 0, w, h);
    const x = w * 0.64,
      y = h * 0.194,
      r = Math.min(98, h * 0.115);
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18;
      shape(
        c,
        [
          x,
          y,
          x + 2300 * Math.cos(a),
          y + 2300 * Math.sin(a),
          x + 2300 * Math.cos(a + 0.074),
          y + 2300 * Math.sin(a + 0.074),
        ],
        "#fff4bc22",
      );
    }
    circle(c, x + 5, y + 9, r, "#233b3944");
    circle(c, x, y, r, cream);
    circle(c, x, y, r - 5, "#ffb01f");
    shape(
      c,
      [x, y - r + 5, x + r * 0.66, y + r * 0.62, x, y + r - 5],
      "#f47d29",
    );
    c.lineJoin = "round";
    for (let layer = 0; layer < 2; layer++) {
      for (let i = -1; i < 11; i++) {
        const mid = i * 177 + layer * 100,
          peak =
            h *
            (0.12 + layer * 0.115 + 0.1 * (1 + Math.sin(i * 8 + layer * 7)));
        const base = peak + h * 0.36;
        const path = [
          mid - 278,
          base,
          mid - 54,
          peak + 46,
          mid,
          peak,
          mid + 61,
          peak + 53,
          mid + 265,
          base,
          mid + 265,
          h,
          mid - 278,
          h,
        ];
        shape(c, path, layer ? "#216568" : "#438e8c", cream, 5);
        shape(
          c,
          [mid, peak, mid + 61, peak + 53, mid + 265, base, mid - 42, base],
          "#14363957",
        );
        shape(
          c,
          [
            mid - 54,
            peak + 46,
            mid,
            peak,
            mid + 61,
            peak + 53,
            mid + 8,
            peak + 32,
            mid - 12,
            peak + 49,
            mid - 27,
            peak + 33,
          ],
          cream,
        );
      }
    }
    for (const [xx, yy, size] of [
      [0.12, 0.19, 1],
      [0.34, 0.124, 0.69],
      [0.84, 0.17, 0.86],
      [0.945, 0.09, 0.42],
    ]) {
      c.save();
      c.translate(xx * w, yy * h);
      c.scale(size, size);
      for (const dx of [-56, 46]) {
        c.fillStyle = "#503923";
        c.fillRect(dx, -h * 2, 2, h * 2);
      }
      const cloud = new Path2D(
        "M-94 22 Q-133 -19 -71 -26 Q-55 -66 -21 -43 Q12 -106 54 -34 Q99 -38 100 -5 Q137 10 110 26 Z",
      );
      c.fillStyle = "#664123";
      c.translate(4, 7);
      c.fill(cloud);
      c.translate(-4, -7);
      c.strokeStyle = "#cd9255";
      c.lineWidth = 6;
      c.stroke(cloud);
      c.fillStyle = cream;
      c.fill(cloud);
      for (const dx of [-56, 46]) circle(c, dx, -12, 4, ink);
      c.restore();
    }
    fibers(c, 52000);
  });
}
