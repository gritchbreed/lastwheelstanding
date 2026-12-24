import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const read = (path) => readFileSync("dist/" + path, "utf8");
const html = read("index.html")
  .replace(
    /<link rel="stylesheet"[^>]*href="\/(.*?)"[^>]*>/,
    (_, path) => "<style>" + read(path) + "</style>",
  )
  .replace(
    /<script type="module"[^>]*src="\/(.*?)"><\/script>/,
    (_, path) =>
      '<script type="module">' +
      read(path).replaceAll("</script", "<\\/script") +
      "</script>",
  );
const licenses = ["LICENSE", "THIRD_PARTY_NOTICES.txt"]
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
const game = html + "\n<!--\n" + licenses + "\n-->\n";
// Installed app files sit beside index.html, so use relative addresses.
const appLink = /<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>/g;
const hosted = game.replace(appLink, (link) =>
  link.replace('href="/', 'href="'),
);
// Downloaded copies are single files and cannot use the app files.
const single = game.replace(appLink, "");
const appFiles = [
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
];
mkdirSync("docs", { recursive: true });
for (const file of appFiles) copyFileSync("dist/" + file, "docs/" + file);
const hash = createHash("sha256").update(hosted).update(read("sw.js"));
for (const file of appFiles) hash.update(readFileSync("dist/" + file));
const version = hash.digest("hex").slice(0, 12);
const stamp = (text) => text.replace('"__VERSION__"', '"' + version + '"');
// The page and the worker carry the same version so that they can be compared.
writeFileSync("docs/index.html", stamp(hosted));
writeFileSync("docs/sw.js", stamp(read("sw.js")));
writeFileSync("BoxcartRush.html", stamp(single));
writeFileSync("LastWheelStanding.html", stamp(single));
