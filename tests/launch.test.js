import test from "node:test";
import assert from "node:assert/strict";
import { countdown, asciiTime } from "../site/launch.js";

test("countdown rounds up, rolls over and stops at launch", () => {
  for (const [ms, expected] of [
    [-1, "00:00:00:00"],
    [0, "00:00:00:00"],
    [1, "00:00:00:01"],
    [999, "00:00:00:01"],
    [1000, "00:00:00:01"],
    [1001, "00:00:00:02"],
    [59000, "00:00:00:59"],
    [60000, "00:00:01:00"],
    [3599000, "00:00:59:59"],
    [3600000, "00:01:00:00"],
    [86399000, "00:23:59:59"],
    [86400000, "01:00:00:00"],
    [8643723000, "100:01:02:03"],
  ])
    assert.equal(countdown(ms), expected);
});

test("every ASCII digit and colon keeps its five rows", () => {
  const art = asciiTime("0123456789:").split("\n");
  assert.deepEqual(art, [
    "###  #  ### ### # # ### ### ### ### ###  ",
    "# # ##    #   # # # #   #     # # # # # #",
    "# #  #  ### ### ### ### ###  #  ### ###  ",
    "# #  #  #     #   #   # # #  #  # #   # #",
    "### ### ### ###   # ### ###  #  ### ###  ",
  ]);
});
