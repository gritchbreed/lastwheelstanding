import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";

const host = process.argv[2];
if (
  !host ||
  !Object.values(networkInterfaces())
    .flat()
    .some((ip) => ip?.address === host && ip.family === "IPv4" && !ip.internal)
) {
  console.error("Usage: node phone.mjs <local IPv4 address>");
  process.exit(1);
}
// Only serve the single-file game, never the project directory.
const game = readFileSync(new URL("./LastWheelStanding.html", import.meta.url));
createServer((req, res) => {
  if (req.url !== "/" || !["GET", "HEAD"].includes(req.method)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": game.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(game);
}).listen(4173, host, () => console.log("http://" + host + ":4173/"));
