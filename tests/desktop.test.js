import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
const read = (file) => readFileSync("dist/" + file, "utf8");
function load(t, path = "", blocked = false) {
  const { window: w } = new JSDOM(
    read(path === "404" ? "404.html" : "index.html"),
    { url: "https://example.org/" + path, runScripts: "dangerously" },
  );
  t.after(() => w.close());
  const d = w.document;
  w.matchMedia = (q) => ({
    matches: q.includes("reduced-motion") || path === "#folder",
  });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new w.Event("close"));
  };
  if (blocked)
    Object.defineProperty(w, "localStorage", {
      get() {
        throw Error("blocked");
      },
    });
  const s = d.createElement("script");
  s.textContent = read("app.js");
  d.body.append(s);
  const el = (sel) => d.querySelector(sel);
  return {
    w,
    el,
    click: (sel) => el(sel).click(),
    key: (key) => d.dispatchEvent(new w.KeyboardEvent("keydown", { key })),
  };
}
test("More Info, basket, bin and Start preserve context", (t) => {
  const { w, el, click, key } = load(t, "#folder");
  click(".file");
  click(".front .actions > button:last-child");
  assert.equal(el("#product").textContent, "Arc Pocket");
  click(".buy");
  key("n");
  assert.equal(el("#count").textContent, "0");
  click(".buy");
  key("Y");
  assert.equal(el("#count").textContent, "1");
  click("#added .open-cart");
  click("#quickCart .qty button:last-child");
  assert.equal(el("#count").textContent, "2");
  click("#quickCart .row > button");
  key("y");
  assert.equal(el(".bin-alert").dataset.binCount, "2");
  click("#quickCart .title button");
  assert.ok(el("#cmd").open);
  click(".start");
  key("Escape");
  assert.ok(el(".apps").hidden);
  click(".start");
  click('.apps [onclick*="bin"]');
  click(".front .row > button");
  key("Y");
  assert.equal(el(".bin-alert").hidden, true);
  click(".front .row > button");
  key("Y");
  click(".bin-alert");
  click(".front .actions button");
  key("n");
  assert.equal(el(".bin-alert").dataset.binCount, "2");
  click(".front .actions button");
  key("Y");
  assert.equal(el(".bin-alert").hidden, true);
  assert.equal(
    w.localStorage.getItem("tenko.collection001.v1"),
    "[[0,0,0],[0,0,0]]",
  );
});
test("a missing path or unknown hash uses the More Info console", (t) => {
  for (const path of ["404", "#unknown", "#__proto__"]) {
    const { el } = load(t, path);
    assert.equal(el("#cmd").open, true);
    assert.equal(el("#exe").textContent, "404.exe");
    const art = el("#portrait").textContent;
    assert.match(art, /^[ -~\n]+$/);
    const rows = art.split("\n");
    assert.ok(rows.length >= 10);
    assert.ok(rows.every(row => row.length <= 46));
    assert.match(art, /[+][#]/);
    assert.equal(el("#portrait").getAttribute("aria-label"), "404");
    assert.equal(el("#cmd .buy").textContent, "[ COLLECTION ]");
    assert.equal(el(".spec pre").hidden, true);
  }
});
test("storage failures still allow browsing and warn on save", (t) => {
  const { el, click, key } = load(t, "#p2", true);
  click(".primary");
  key("y");
  assert.match(el("#contents").textContent, /unavailable/);
  assert.equal(el("#count").textContent, "1");
});
test("updates in another tab cancel stale removals and enforce limits", (t) => {
  const { el, click, key, w } = load(t, "#p1");
  click(".primary");
  key("y");
  click(".front .row > button");
  const id = "tenko.collection001.v1";
  w.localStorage.setItem(id, "[[0,99,0],[0,1,0]]");
  w.dispatchEvent(new w.StorageEvent("storage", { key: id }));
  assert.equal(el("#confirmBox").open, false);
  assert.equal(el("#count").textContent, "99");
  assert.equal(el(".front .qty button:last-child").disabled, true);
  click(".bin-alert");
  click(".front .row > button");
  assert.match(el("#contents").textContent, /Reduce/);
  click("#notice .title button");
  click(".tabs button:first-child");
  click(".front .primary");
  assert.match(el("#contents").textContent, /99/);
});
