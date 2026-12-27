import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import { JSDOM } from "jsdom";
const read = (file) => readFileSync("dist/" + file, "utf8");
function load(t, path = "", blocked = false, prepare = () => {}) {
  const dom = new JSDOM(read(path === "404" ? "404.html" : "index.html"), {
    url: "https://example.org/" + path,
    runScripts: "dangerously",
  });
  const w = dom.window;
  // Pass just the mutation selector into the isolated browser realm.
  w.__stryker__ = { activeMutant: process.env.__STRYKER_ACTIVE_MUTANT__ };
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
  prepare(w);
  const context = dom.getInternalVMContext();
  const bundle = read("app.js");
  const sound = readFileSync("site/sound.js", "utf8");
  const app = readFileSync("site/app.js", "utf8");
  assert.ok(bundle.endsWith(sound + "\n" + app));
  new Script(bundle.slice(0, -(sound.length + 1 + app.length))).runInContext(
    context,
  );
  new Script(sound, {
    filename: process.cwd() + "/site/sound.js",
  }).runInContext(context);
  new Script(app, { filename: process.cwd() + "/site/app.js" }).runInContext(
    context,
  );
  const el = (sel) => d.querySelector(sel);
  return {
    w,
    el,
    click: (sel) => el(sel).click(),
    key: (key) => d.dispatchEvent(new w.KeyboardEvent("keydown", { key })),
  };
}
test("launch opens only on the desktop and can be reopened on phones", (t) => {
  for (const path of ["", "#folder", "404", "#unknown"]) {
    const { el, click, w } = load(t, path);
    const panel = el("#launchTimer");
    assert.equal(panel.open, !path);
    if (path) continue;
    assert.equal(el("#launchTimer pre").getAttribute("aria-label"), "TBC");
    assert.match(panel.textContent, /Awaiting confirmation/);
    for (const control of [".time", ".apps .timer-link"]) {
      panel.close();
      click(control);
      assert.ok(panel.open);
    }
    w.location.hash = "folder";
    w.dispatchEvent(new w.HashChangeEvent("hashchange"));
    assert.ok(!panel.open);
  }
});

test("launch handles invalid dates and updates from the wall clock", (t) => {
  let now = 0;
  let tick;
  const cancelled = [];
  const { el, click } = load(t, "", false, (w) => {
    w.document.querySelector("#launchTimer").dataset.launch = "invalid";
    w.Date.now = () => now;
    w.clearTimeout = (id) => cancelled.push(id);
    w.setTimeout = (fn, delay) => {
      assert.equal(delay, 1000);
      tick = fn;
      return 42;
    };
  });
  const panel = el("#launchTimer");
  assert.match(panel.textContent, /Awaiting confirmation/);
  panel.close();
  panel.dataset.launch = "1970-01-02T01:02:03Z";
  click(".time");
  const art = el("#launchTimer pre");
  assert.equal(el("#launchTimer small").textContent, "DAYS : HOURS : MINS : SECS");
  assert.equal(el("#launchTimer strong").textContent, "TIME TO LAUNCH");
  assert.equal(art.style.getPropertyValue("--columns"), "37");
  cancelled.length = 0;
  panel.close();
  assert.deepEqual(cancelled, [42]);
  click(".time");
  assert.deepEqual(cancelled, [42, 42]);
  cancelled.length = 0;
  panel.dispatchEvent(new panel.ownerDocument.defaultView.Event("close"));
  assert.deepEqual(cancelled, []);
  assert.equal(
    art.getAttribute("aria-label"),
    "01 days 01 hours 02 minutes 03 seconds",
  );
  assert.match(art.textContent, /###/);
  now = 90123000;
  const next = tick;
  tick = null;
  next();
  assert.equal(tick, null);
  assert.equal(
    art.getAttribute("aria-label"),
    "00 days 00 hours 00 minutes 00 seconds",
  );
  assert.match(panel.textContent, /LAUNCH TIME REACHED/);
});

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
    assert.ok(rows.every((row) => row.length <= 46));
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

function recordSound(w) {
  w.played = [];
  w.starts = 0;
  w.buffers = 0;
  w.stops = 0;
  w.AudioContext = class {
    constructor() {
      w.starts++;
    }
    state = "running";
    destination = {};
    createBuffer(channels, length, rate) {
      assert.equal(channels, 1);
      assert.equal(rate, 24000);
      w.buffers++;
      const data = new Float32Array(length);
      return { length, getChannelData: () => data };
    }
    createBufferSource() {
      return {
        connect(out) {
          this.out = out;
        },
        start() {
          assert.ok(this.out);
          const peak = Math.max(...this.buffer.getChannelData().map(Math.abs));
          assert.ok(peak > 0.03 && peak < 0.21);
          w.lastSamples = this.buffer.getChannelData(0);
          w.played.push(this.buffer.length / 24);
        },
        stop() {
          w.stops++;
        },
      };
    }
  };
}
test("sound follows completed actions and respects mute", (t) => {
  const { w, el, click, key } = load(t, "", false, recordSound);
  assert.deepEqual(w.played, []);
  click(".launch");
  assert.deepEqual(w.played, [125]);
  click(".file");
  click(".primary");
  key("n");
  assert.ok(!w.played.includes(260));
  click(".primary");
  key("y");
  assert.equal(w.played.at(-1), 260);
  click(".front .row > button");
  key("y");
  assert.equal(w.played.at(-1), 115);
  click(".bin-alert");
  click(".front .actions button");
  click("#confirmBox .buttons button:first-child");
  assert.equal(w.played.at(-1), 185);
  click(".front .title button:last-child");
  assert.equal(w.played.at(-1), 120);
  const beforeMute = w.stops;
  click("#sound");
  assert.equal(el("#sound").getAttribute("aria-pressed"), "false");
  assert.equal(w.localStorage.getItem("tenko.sound"), "off");
  assert.equal(w.stops, beforeMute + 1);
  const count = w.played.length;
  click(".start");
  assert.equal(w.played.length, count);
  click("#sound");
  assert.equal(w.played.at(-1), 45);
  assert.equal(w.localStorage.getItem("tenko.sound"), "on");
});
test("saved mute is read before a 404 and storage failures are nonfatal", (t) => {
  const { w, el, click } = load(t, "404", false, (w) => {
    recordSound(w);
    w.localStorage.setItem("tenko.sound", "off");
  });
  assert.equal(el("#sound").getAttribute("aria-pressed"), "false");
  click(".start");
  assert.deepEqual(w.played, []);
  assert.equal(w.starts, 0);
  click("#sound");
  assert.equal(w.starts, 1);
  assert.deepEqual(w.played, [45]);
  const blocked = load(t, "", true, recordSound);
  assert.equal(blocked.el("#sound").title, "Mute sounds");
  blocked.click("#sound");
  blocked.click(".launch");
  assert.ok(blocked.el(".catalog"));
  assert.deepEqual(blocked.w.played, []);
  assert.equal(blocked.w.starts, 0);
});
test("audio failure cannot interrupt an add", (t) => {
  const { click, key, el } = load(t, "#p0", false, (w) => {
    recordSound(w);
    w.AudioContext.prototype.createBufferSource = () => {
      throw Error("device lost");
    };
  });
  click(".primary");
  key("y");
  assert.equal(el("#count").textContent, "1");
  assert.equal(el("#sound").disabled, true);
});
test("404 waits for first interaction, and mute sync is silent", (t) => {
  const { click, el, w } = load(t, "404", false, recordSound);
  assert.deepEqual(w.played, []);
  click("#portrait");
  assert.deepEqual(w.played, [290]);
  click("#portrait");
  assert.deepEqual(w.played, [290]);
  w.dispatchEvent(
    new w.StorageEvent("storage", { key: "tenko.sound", newValue: "off" }),
  );
  assert.equal(el("#sound").title, "Enable sounds");
  click(".start");
  assert.deepEqual(w.played, [290]);
  w.dispatchEvent(new w.StorageEvent("storage", { key: null }));
  assert.equal(el("#sound").title, "Mute sounds");
  click(".start");
  assert.deepEqual(w.played, [290, 45]);
});
test("terminal audio is spaced and only runs during animated product text", (t) => {
  let type;
  const { w, click } = load(t, "#p1", false, (w) => {
    recordSound(w);
    w.matchMedia = () => ({ matches: false });
    w.setInterval = (fn, delay) => {
      if (delay === 22) type = fn;
      return 1;
    };
  });
  click(".front .actions > button:last-child");
  for (let i = 0; i < 8; i++) type();
  assert.deepEqual(w.played, [45, 38, 38]);
  click(".buy");
  for (let i = 0; i < 4; i++) type();
  assert.deepEqual(w.played, [45, 38, 38, 45]);
  for (let i = 0; i < 10; i++) type();
  assert.equal(
    w.document.querySelector("#description").textContent,
    w.document.querySelector("#description").getAttribute("aria-label"),
  );
});
test("mobile audio resumes after a gesture and gracefully handles refusal", async (t) => {
  const { w, click, el } = load(t, "", false, (w) => {
    recordSound(w);
    const WebAudio = w.AudioContext;
    w.AudioContext = class extends WebAudio {
      state = "suspended";
      resume() {
        return Promise.reject(Error("denied"));
      }
    };
  });
  click(".launch");
  await Promise.resolve();
  assert.equal(el("#sound").title, "Sounds unavailable");
  assert.ok(el(".catalog"));
});
test("repeated activations reuse the context and decoded samples", (t) => {
  const { w, click, el } = load(t, "", false, recordSound);
  assert.equal(w.starts, 0);
  assert.equal(el("#sound").title, "Mute sounds");
  click(".start");
  click(".start");
  assert.equal(w.starts, 1);
  assert.equal(w.buffers, 1);
  w.dispatchEvent(
    new w.StorageEvent("storage", { key: "tenko.sound", newValue: "on" }),
  );
  assert.equal(w.stops, 1);
  assert.deepEqual(w.played, [45, 45]);
  w.dispatchEvent(
    new w.StorageEvent("storage", { key: "different", newValue: "off" }),
  );
  assert.equal(el("#sound").getAttribute("aria-pressed"), "true");
  click("#sound");
  click(".start");
  assert.equal(w.played.length, 2);
  click("#sound");
  assert.equal(w.played.length, 3);
});
test("missing audio support leaves the site usable", (t) => {
  const { el, click } = load(t);
  click(".launch");
  assert.equal(el("#sound").disabled, true);
  assert.equal(el("#sound").getAttribute("aria-pressed"), "false");
  click(".file");
  assert.ok(el(".shot"));
});
test("help and privacy windows document preferences without autoplay", (t) => {
  for (const id of [
    "help",
    "about",
    "inbox",
    "privacy",
    "terms",
    "shipping",
    "returns",
    "policies",
    "contact",
    "new",
  ]) {
    const { el, w } = load(t, "#" + id, false, recordSound);
    assert.ok(el(".front").textContent.trim().length);
    assert.equal(w.starts, 0);
    if (id === "privacy")
      assert.match(el(".front").textContent, /sound preference/);
  }
});
test("first press on mute remains silent and avoids creating an audio device", (t) => {
  const { click, w, el } = load(t, "", false, recordSound);
  click("#sound");
  assert.equal(w.starts, 0);
  assert.equal(el("#sound").title, "Enable sounds");
  click(".start");
  assert.equal(w.starts, 0);
  assert.deepEqual(w.played, []);
});
test("a failed device is reported once and is not retried", (t) => {
  const warnings = [];
  const { click, el } = load(t, "", false, (w) => {
    w.console.warn = (msg) => warnings.push(msg);
  });
  click(".launch");
  click(".file");
  assert.deepEqual(warnings, ["sound_unavailable"]);
  assert.ok(el(".shot"));
});
test("dismissal and stale buttons cannot duplicate cart actions", (t) => {
  const { el, w, click, key } = load(t, "#p0", false, recordSound);
  click(".qty button:last-child");
  click(".primary");
  click(".primary");
  key("x");
  assert.ok(el("#confirmBox").open);
  el("#confirmBox").dispatchEvent(new w.Event("cancel", { cancelable: true }));
  assert.equal(w.played.at(-1), 120);
  click("#confirmBox .buttons button:first-child");
  assert.equal(el("#count").textContent, "0");
  click(".primary");
  key("Y");
  const remove = el(".front .row > button");
  remove.click();
  key("Y");
  remove.click();
  assert.equal(el("#confirmBox").open, false);
  click(".bin-alert");
  const empty = el(".front .actions button");
  empty.click();
  key("Y");
  empty.click();
  assert.equal(el("#confirmBox").open, false);
});
test("closing the missing page and minimising windows preserve navigation", (t) => {
  const { el, w, click } = load(t, "404", false, recordSound);
  click("#portrait");
  el("#cmd").dispatchEvent(new w.Event("cancel"));
  assert.equal(w.location.pathname, "/");
  assert.equal(w.played.at(-1), 120);
  click(".launch");
  click(".tabs button");
  assert.equal(el(".win").hidden, true);
  click(".tabs button");
  click(".file");
  click(".front .actions > button:last-child");
  click(".start");
  click('.apps [onclick="home()"]');
  assert.equal(el("#cmd").open, false);
  w.dispatchEvent(new w.Event("resize"));
  assert.equal(el(".front"), null);
  const locked = load(t, "#contact", true, recordSound);
  assert.match(locked.el(".front").textContent, /unavailable/);
});
test("moving a desktop window is silent and keeps the speaker available", (t) => {
  const { w, el, click } = load(t, "", false, recordSound);
  click(".launch");
  click(".file");
  const bar = el('[data-app="folder"] .title');
  bar.setPointerCapture = (id) => assert.equal(id, 5);
  const prior = w.played.length;
  bar.onpointerdown({ target: bar.querySelector("button"), button: 0 });
  assert.equal(bar.onpointermove, null);
  bar.onpointerdown({
    target: bar,
    button: 0,
    pointerId: 5,
    clientX: 0,
    clientY: 0,
  });
  bar.parentElement.onpointerdown();
  bar.onpointermove({ clientX: 50, clientY: 75 });
  assert.equal(el(".front").style.left, "50px");
  assert.equal(el(".front").style.top, "75px");
  bar.onlostpointercapture();
  assert.equal(bar.onpointermove, null);
  bar.parentElement.onpointerdown();
  w.dispatchEvent(new w.Event("resize"));
  assert.equal(w.played.length, prior);
  click(".file");
  click(".front .actions > button:last-child");
  click(".tabs button.in");
  assert.equal(el("#cmd").open, false);
  assert.ok(el("#sound"));
  click(".front .title button:first-child");
  assert.equal(el(".front"), null);
});

test("every effect plays at 80% of its original amplitude", (t) => {
  const { w, click } = load(t, "", false, recordSound);
  click(".start");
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
    w.playCue(cue);
    const source = readFileSync("site/sounds/" + cue + ".wav").subarray(44);
    assert.equal(w.lastSamples.length, source.length / 2);
    assert.ok(
      w.lastSamples.every(
        (sample, i) =>
          sample === Math.fround((source.readInt16LE(i * 2) / 32768) * 0.8),
      ),
      cue + " has incorrect gain",
    );
  }
});
