import { chromium } from "playwright";
// Draw the app icons. Run again only when the design changes.
// Keep the wheel inside the central 80% so Android can crop the corners.
const spokes = Array.from(
  { length: 8 },
  (_, i) =>
    `<path d="M256 256V122" transform="rotate(${i * 45} 256 256)" stroke="#b9c4c9" stroke-width="9"/>`,
).join("");
const rays = Array.from(
  { length: 12 },
  (_, i) =>
    `<path d="M256 256L206-160H306Z" transform="rotate(${i * 30} 256 256)" fill="#1a5a58"/>`,
).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#114544"/>${rays}
<circle cx="264" cy="268" r="178" fill="#201c21"/>
<circle cx="256" cy="256" r="152" fill="#1a5a58" stroke="#201c21" stroke-width="48"/>
<circle cx="256" cy="256" r="126" fill="none" stroke="#b9c4c9" stroke-width="12"/>${spokes}
<circle cx="256" cy="256" r="50" fill="#df3a22" stroke="#201c21" stroke-width="8"/>
<circle cx="256" cy="256" r="17" fill="#ffbd19"/>
<g transform="rotate(-9 256 384)"><rect x="126" y="346" width="260" height="66" fill="#ffbd19" stroke="#201c21" stroke-width="8"/>
<path d="M150 350h34l-28 58h-26v-10zM222 350h36l-28 58h-36zM296 350h36l-28 58h-36zM368 350h14v30l-14 28h-26z" fill="#201c21"/></g></svg>`;
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const size of [180, 192, 512]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
    });
    await page.setContent(
      `<style>body{margin:0}svg{display:block;width:${size}px}</style>` + svg,
    );
    await page.screenshot({ path: `public/icon-${size}.png` });
    await page.close();
  }
} finally {
  await browser.close();
}
