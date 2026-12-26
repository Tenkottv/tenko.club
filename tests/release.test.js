import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

test("Pages publishes the tested catalogue only from main", () => {
  const workflow = readFileSync(".github/workflows/pages.yml", "utf8");
  assert.match(workflow, /github.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /github.event_name != 'pull_request'/);
  assert.match(workflow, /npm run check[\s\S]+upload-pages-artifact@v\d+\s+with:\s+path: dist/);
  assert.match(workflow, /needs: check[\s\S]+actions\/deploy-pages@/);
  assert.deepEqual(readdirSync("dist").sort(), [
    "404.html", "OFL.txt", "app.js", "arc.jpg", "favicon.svg", "index.html",
    "orbit.jpg", "racing.woff2", "styles.css", "twin.jpg",
  ]);
});
