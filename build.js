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
