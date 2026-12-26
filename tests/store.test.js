import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeBasket } from "../site/basket.js";
test("basket accepts only a complete pair of valid product lists", () => {
  const empty = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (const value of [
    null,
    "",
    "[",
    "{}",
    "null",
    "[]",
    "[[],[]]",
    "[0,0]",
    "[[1,2,3],[1,2,3],[]]",
  ])
    assert.deepEqual(decodeBasket(value), empty);
  for (const list of [
    [0, 1],
    [1, 2, 3, 4],
    [1, 2, 100],
    [-1, 1, 1],
    [1.5, 2, 3],
    [null, 0, 1],
    ["2", 1, 2],
  ]) {
    assert.deepEqual(decodeBasket(JSON.stringify([list, empty[1]])), empty);
  }
  const valid = [
    [0, 1, 99],
    [100, 999, 2],
  ];
  assert.deepEqual(decodeBasket(JSON.stringify(valid)), valid);
  assert.deepEqual(decodeBasket("[[0,0,0],[1,-1,2]]"), empty);
});
test("both entry points share the terminal and production assets", () => {
  const home = readFileSync("dist/index.html", "utf8");
  const error = readFileSync("dist/404.html", "utf8");
  assert.match(error, /data-missing/);
  assert.match(home, /id="cmd"/);
  assert.doesNotMatch(home, /data-missing/);
  for (const name of ["index.html", "404.html", "app.js"]) {
    const src = readFileSync("dist/" + name, "utf8");
    assert.doesNotMatch(
      src,
      /demo order|sample price|test card|preview only|KIT_FORM_ID|Buy on Etsy|£/i,
    );
  }
});
test("invalid quantities in either list never become item counts", () => {
  for (const bad of [
    "[[0,0,0],[0,1,2.1]]",
    "[[1,2,3],[1,1,9007199254740992]]",
    "[[1,2,3],false]",
    "[[0,0,0],[0,0,0,0]]",
    "[[1,1,1],[]]",
    "[[-1,2,3],[1,2,3]]",
  ])
    assert.deepEqual(decodeBasket(bad), [
      [0, 0, 0],
      [0, 0, 0],
    ]);
});
