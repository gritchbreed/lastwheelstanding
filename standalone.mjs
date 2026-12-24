import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
mkdirSync("docs", { recursive: true });
writeFileSync("docs/index.html", game);
writeFileSync("BoxcartRush.html", game);
writeFileSync("LastWheelStanding.html", game);
