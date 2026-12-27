import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
const read = (name) => readFileSync("site/" + name, "utf8");
mkdirSync("dist", { recursive: true });
for (const file of [
  "index.html",
  "styles.css",
  "arc.jpg",
  "twin.jpg",
  "orbit.jpg",
  "racing.woff2",
  "favicon.svg",
  "OFL.txt",
])
  copyFileSync("site/" + file, "dist/" + file);
// Embed the short mono PCM effects to avoid network latency on the first tap.
const samples = {};
for (const cue of [
  "click",
  "folder",
  "close",
  "add",
  "remove",
  "empty",
  "error",
  "type",
]) {
  const wav = readFileSync("site/sounds/" + cue + ".wav");
  if (
    wav.readUInt16LE(20) !== 1 ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt32LE(24) !== 24000 ||
    wav.readUInt16LE(34) !== 16 ||
    wav.toString("ascii", 36, 40) !== "data" ||
    wav.readUInt32LE(40) !== wav.length - 44
  )
    throw Error("Expected mono 24 kHz PCM16 for " + cue);
  samples[cue] = wav.toString("base64", 44);
}
const products = JSON.parse(read("products.json"));
if (
  products.length !== 3 ||
  products.some(
    (p) => !p.description || !p.portrait || !/^[a-zA-Z0-9 -]+$/.test(p.name),
  )
)
  throw Error("Invalid Collection 001 product data");
writeFileSync(
  "dist/app.js",
  "const products=" +
    JSON.stringify(products) +
    ";\n" +
    read("basket.js").replace("export function", "function") +
    "\n" +
    read("launch.js").replaceAll("export function", "function") +
    "\n" +
    "const samples=" +
    JSON.stringify(samples) +
    ";\n" +
    read("sound.js") +
    "\n" +
    read("app.js"),
);
writeFileSync(
  "dist/404.html",
  read("index.html")
    .replace("<body>", "<body data-missing>")
    .replace(
      /<title>.*?<\/title>/,
      '<title>404 | Tenko Club</title><meta name="robots" content="noindex">',
    ),
);
