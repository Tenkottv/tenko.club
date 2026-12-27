const names = products.map((product) => product.name);
const box = document.querySelector("dialog"),
  contents = document.querySelector("#contents");
let active = 0;

const errorIcon =
  '<circle cx="16" cy="16" r="15" fill="#df0000" stroke="black"/><path d="M9 9L23 23M23 9L9 23" stroke="white" stroke-width="5"/>';
function problem(body) {
  const actions = '<button class="out" onclick="box.close()">OK</button>';
  box.querySelector("h2").textContent = "Tenko Club — Error";
  contents.innerHTML =
    '<div class="message"><svg aria-hidden="true" viewBox="0 0 32 32" shape-rendering="crispEdges">' +
    errorIcon +
    "</svg><div>" +
    body +
    '</div></div><div class="choices">' +
    actions +
    "</div>";
  if (!box.open) box.showModal();
  contents.querySelector("input,button")?.focus();
}
box.addEventListener("close", () => {
  if (!box.open) contents.replaceChildren();
});
function tick() {
  document.querySelector(".time").textContent = new Date().toLocaleTimeString(
    "en-GB",
    { hour: "2-digit", minute: "2-digit" },
  );
}
tick();
setInterval(tick, 30000);

const terminal = document.querySelector("#cmd"),
  pic = document.querySelector("#portrait"),
  desc = document.querySelector("#description");
let timer;
function fit() {
  pic.style.transform =
    "scale(" +
    Math.min(
      1,
      pic.parentElement.clientWidth / 520,
      pic.parentElement.clientHeight / 432,
    ) +
    ")";
}
function moreInfo(i) {
  active = i;
  clearInterval(timer);
  const missing = i === -1;
  if (missing) playCue("error");
  terminal.classList.toggle("error", missing);
  const name = missing ? "Page not found" : names[i];
  const text = missing
    ? "This link may be out of date or the page may have moved."
    : products[i].description;
  $("#product").textContent = name;
  $("#exe").textContent = missing
    ? "404.exe"
    : name.toLowerCase().replace(" ", "_") + ".exe";
  pic.textContent = missing
    ? `       .:==:       .-====-.           .:==:
      :+###+     .+########+.        :+###+
     :+####+    :###+-..-+###:      :+####+
    :+#++##+    +##+      +##+     :+#++##+
   :+#+ +##+    ###:      :###    :+#+ +##+
  :+#+  +##+    ###:      :###   :+#+  +##+
 :+#+   +##+    ###:      :###  :+#+   +##+
.+###+++#####+  ###:      :### .+###+++#####+
+############+  +##+      +##+ +############+
 :::::::+##+::  :###+-..-+###:  :::::::+##+::
        +##+     .+########+.          +##+
        :==:       '-====-'            :==:`
    : products[i].portrait;
  pic.setAttribute("aria-label", missing ? "404" : name + " in ASCII");
  $(".spec pre").hidden = missing;
  $(".materials").hidden = missing;
  $(".spec .buttons").innerHTML = missing
    ? `<button class="buy" onclick="location.assign('/#folder')">[ COLLECTION ]</button><button onclick="location.assign('/')">[ DESKTOP ]</button>`
    : `<button class="buy" onclick="add(active,qty[active])">[ ADD TO CART ]</button><button onclick="leaveInfo()">[ BACK ]</button>`;
  desc.setAttribute("aria-label", text);
  desc.textContent = text;
  terminal.append(menu, task);
  terminal.showModal();
  fit();
  terminal.querySelector(".console").scrollTop = 0;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let count = 0;
    desc.textContent = "";
    timer = setInterval(() => {
      count += 4;
      if (
        !missing &&
        count % 16 === 0 &&
        !askBox.open &&
        !quick.open &&
        menu.hidden
      )
        playCue("type");
      desc.textContent = text.slice(0, count);
      if (count >= text.length) clearInterval(timer);
    }, 22);
  }
}
terminal.addEventListener("close", () => {
  if (!terminal.open) clearInterval(timer);
});
window.addEventListener("resize", fit);

const $ = (s) => document.querySelector(s),
  desktop = $("#windows"),
  menu = $(".apps"),
  tabs = $(".tabs"),
  small = matchMedia("(max-width:700px)"),
  photos = [...document.querySelectorAll("div[hidden] img")].map(
    (im) => im.src,
  );
const titles = {
  ...{
    folder: "My Collection",
    new: "New Releases",
    about: "About Tenko",
    inbox: "Inbox",
    help: "Help Centre",
    contact: "Storage",
    cart: "Shopping Cart",
    bin: "Recycle Bin",
  },
  policies: "Policy Centre",
  shipping: "Delivery",
  returns: "Returns & refunds",
  care: "Materials & care",
  complaints: "Contact & complaints",
  privacy: "Privacy",
  terms: "Terms of service",
  p0: names[0],
  p1: names[1],
  p2: names[2],
};
const opened = new Map();
let topId = null;
const task = $(".task"),
  quick = $("#quickCart");
function toggleMenu() {
  dismissAdded();
  menu.hidden = !menu.hidden;
}
function leaveInfo() {
  playCue("close");
  if (terminal.classList.contains("error") && location.pathname !== "/") {
    history.replaceState(null, "", "/");
    document.body.removeAttribute("data-missing");
    document.title = "Tenko Club | Collection 001";
  }
  quick.close();
  terminal.close();
  menu.hidden = true;
  document.body.append(menu, task);
}
terminal.addEventListener("cancel", (e) => {
  e.preventDefault();
  leaveInfo();
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".start")) menu.hidden = true;
});
function home() {
  if (terminal.open) leaveInfo();
  opened.forEach((w) => (w.hidden = true));
  sync();
}
function sync() {
  const visible = [...opened].filter(([, w]) => !w.hidden);
  topId = visible.at(-1)?.[0] || null;
  tabs.replaceChildren();
  for (const [id, w] of opened) {
    w.classList.toggle("front", id === topId);
    w.inert = small.matches && id !== topId;
    const t = document.createElement("button");
    t.className = id === topId ? "in" : "out";
    t.textContent = titles[id];
    t.title = titles[id];
    t.onclick = () => (id === topId ? minimise(id) : go(id));
    tabs.append(t);
  }
  tabs.scrollLeft = tabs.scrollWidth;
}
function minimise(id) {
  if (terminal.open) leaveInfo();
  opened.get(id).hidden = true;
  sync();
}
function shut(id) {
  playCue("close");
  opened.get(id)?.remove();
  opened.delete(id);
  sync();
}
function focusWin(id) {
  const w = opened.get(id);
  opened.delete(id);
  opened.set(id, w);
  w.hidden = false;
  let z = 1;
  opened.forEach((x) => (x.style.zIndex = z++));
  sync();
}
function place(w, x, y) {
  w.style.left = Math.max(0, Math.min(x, innerWidth - w.offsetWidth)) + "px";
  w.style.top =
    Math.max(0, Math.min(y, innerHeight - 53 - w.offsetHeight)) + "px";
}
function go(id) {
  if (id === "cart") dismissAdded();
  if (terminal.open) {
    if (id === "cart") {
      quick.querySelector(".pane").innerHTML = cartPage(false);
      quick.showModal();
      return;
    }
    leaveInfo();
  }
  if (!Object.hasOwn(titles, id)) return moreInfo(-1);
  if (id === "folder" || id === "new") playCue("folder");
  if (opened.has(id)) {
    focusWin(id);
    const current = opened.get(id);
    if (!small.matches) place(current, current.offsetLeft, current.offsetTop);
    return;
  }
  const w = document.createElement("article");
  w.className = "win" + (["folder", "new"].includes(id) ? " big" : "");
  w.dataset.app = id;
  w.setAttribute("aria-label", titles[id]);
  w.innerHTML =
    '<div class="line title"><span>' +
    titles[id] +
    '</span><div><button class="out" aria-label="Minimise">_</button><button class="out" aria-label="Close">×</button></div></div><div class="pane"></div>';
  const bar = w.firstElementChild;
  bar.querySelector("button").onclick = () => minimise(id);
  bar.querySelector("button:last-child").onclick = () => shut(id);
  w.onpointerdown = () => {
    if (topId !== id) focusWin(id);
  };
  bar.onpointerdown = (e) => {
    if (small.matches || e.target.closest("button") || e.button !== 0) return;
    const dx = e.clientX - w.offsetLeft,
      dy = e.clientY - w.offsetTop;
    bar.setPointerCapture(e.pointerId);
    bar.onpointermove = (m) => place(w, m.clientX - dx, m.clientY - dy);
    bar.onlostpointercapture = () => (bar.onpointermove = null);
  };
  opened.set(id, w);
  desktop.append(w);
  render(id);
  focusWin(id);
  const shift = ((opened.size - 1) % 4) * 18;
  place(
    w,
    (innerWidth - w.offsetWidth) / 2 + shift,
    (innerHeight - 50 - w.offsetHeight) / 2 + shift,
  );
}
window.addEventListener("resize", () => {
  sync();
  for (const w of opened.values())
    if (!w.hidden) place(w, w.offsetLeft, w.offsetTop);
});
const askBox = $("#confirmBox");
let pending = null;
function ask(op, msg, fn) {
  if (askBox.open) return;
  pending = fn;
  $("#operation").textContent = "C:\\TENKO> " + op;
  $("#question").textContent = msg;
  askBox.showModal();
  askBox.querySelector(".buttons button:last-child").focus();
}
function answer(yes) {
  if (!askBox.open) return;
  const fn = pending;
  pending = null;
  askBox.close();
  if (yes) fn();
  else playCue("close");
}
askBox.oncancel = (e) => {
  e.preventDefault();
  answer(false);
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !menu.hidden) {
    e.preventDefault();
    menu.hidden = true;
    return;
  }
  if (
    !askBox.open ||
    e.repeat ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.isComposing ||
    !/^[yn]$/i.test(e.key)
  )
    return;
  e.preventDefault();
  unlock();
  answer(e.key.toLowerCase() === "y");
});
function btn(text, action, cls = "out") {
  return (
    '<button class="' + cls + '" onclick="' + action + '">' + text + "</button>"
  );
}
function link(id, text = titles[id]) {
  return btn(text, "go('" + id + "')", "link");
}
function note(text) {
  return '<p class="note">' + text + "</p>";
}
function paper(html) {
  return '<div class="paper in">' + html + "</div>";
}
function render(id) {
  const w = opened.get(id);
  if (!w) return;
  w.lastElementChild.innerHTML = page(id);
  if (id === "contact") storageChoices(w);
  if (!w.hidden && !small.matches) place(w, w.offsetLeft, w.offsetTop);
}
const key = "tenko.collection001.v1";
function storageChoices(panel) {
  const status = panel.querySelector(".storage-status");
  for (const input of panel.querySelectorAll("[data-remember]")) {
    const name = input.dataset.remember === "basket" ? key : soundKey;
    try {
      input.checked = remembers(name);
    } catch {
      input.disabled = true;
      status.textContent = "Storage is unavailable. Changes last until reload.";
    }
    input.onchange = () => {
      try {
        if (input.checked) {
          const value =
            name === key
              ? JSON.stringify([basket, removed])
              : speaker.getAttribute("aria-pressed") === "true"
                ? "on"
                : "off";
          localStorage.setItem(name, value);
          localStorage.setItem(name + ".remember", "yes");
          status.textContent = "Saved on this device.";
        } else {
          localStorage.removeItem(name + ".remember");
          localStorage.removeItem(name);
          status.textContent = "Saved copy removed.";
        }
      } catch {
        input.checked = !input.checked;
        status.textContent =
          "Could not update storage. Check your browser settings.";
        console.warn("storage_choice_unavailable");
      }
    };
  }
}
function readBasket() {
  try {
    return decodeBasket(remembers(key) ? localStorage.getItem(key) : null);
  } catch {
    return decodeBasket(null);
  }
}
const [basket, removed] = readBasket(),
  qty = [1, 1, 1];
const sum = (a) => a.reduce((x, y) => x + y, 0);
window.addEventListener("storage", (event) => {
  if (event.key === null || event.key.endsWith(".remember")) render("contact");
  if (event.key !== key && event.key !== null) return;
  if (event.key === key && !remembers(key)) return;
  const [next, bin] = readBasket();
  basket.splice(0, 3, ...next);
  removed.splice(0, 3, ...bin);
  if (askBox.open) answer(false);
  update(false);
});

function notifyBin() {
  const n = sum(removed),
    alert = $(".bin-alert");
  alert.hidden = !n;
  for (const icon of document.querySelectorAll('use[href="#bin"]')) {
    const button = icon.closest("button");
    if (n) button.dataset.binCount = String(n);
    else delete button.dataset.binCount;
    button.setAttribute(
      "aria-label",
      n ? "Recycle Bin, " + n + (n === 1 ? " item" : " items") : "Recycle Bin",
    );
  }
}
function emptyBin() {
  const n = sum(removed);
  if (!n) return;
  ask(
    "EMPTY BIN",
    "Permanently remove " +
      n +
      (n === 1 ? " item" : " items") +
      " from the Recycle Bin? This cannot be undone.",
    () => {
      playCue("empty");
      removed.fill(0);
      update();
    },
  );
}
function update(save = true) {
  if (save)
    try {
      if (remembers(key))
        localStorage.setItem(key, JSON.stringify([basket, removed]));
    } catch {
      console.warn("basket_storage_unavailable");
      problem(
        "Storage is unavailable. Your basket will only last until you reload.",
      );
    }

  notifyBin();
  $("#count").textContent = sum(basket);
  if (quick.open) quick.querySelector(".pane").innerHTML = cartPage(false);
  for (const id of ["cart", "bin"]) render(id);
}
const added = $("#added");
let addedTimer;
terminal.addEventListener("close", () => {
  if (terminal.contains(added)) dismissAdded();
});
function dismissAdded() {
  clearTimeout(addedTimer);
  added.hidden = true;
}
function notifyAdded(i, n) {
  dismissAdded();
  (terminal.open ? terminal : document.body).append(added);
  added.hidden = false;
  added.querySelector(".item").textContent = n + " × " + names[i];
  addedTimer = setTimeout(dismissAdded, 4000);
}
function add(i, n) {
  if (basket[i] + n > 99)
    return problem("You can have up to 99 of each product in the cart.");
  ask("CART /ADD", "Add " + n + " × " + names[i] + " to your cart?", () => {
    playCue("add");
    basket[i] += n;
    update();
    if (!terminal.open) go("cart");
    notifyAdded(i, n);
  });
}
function adjust(i, d, isCart) {
  const a = isCart ? basket : qty;
  a[i] = Math.max(1, Math.min(99, a[i] + d));
  if (isCart) update();
  else render("p" + i);
}
function stepper(i, isCart) {
  const n = (isCart ? basket : qty)[i];
  return (
    '<div class="qty"><button aria-label="Decrease ' +
    names[i] +
    '" class="out" ' +
    (n === 1 ? "disabled" : "") +
    ' onclick="adjust(' +
    i +
    ",-1," +
    isCart +
    ')">−</button><b>' +
    n +
    '</b><button aria-label="Increase ' +
    names[i] +
    '" class="out" ' +
    (n === 99 ? "disabled" : "") +
    ' onclick="adjust(' +
    i +
    ",1," +
    isCart +
    ')">+</button></div>'
  );
}
function moveItem(i, restore) {
  const from = restore ? removed : basket,
    to = restore ? basket : removed;
  if (!from[i]) return;
  if (restore && to[i] === 99)
    return problem("Reduce the quantity in your cart first.");
  const n = restore ? Math.min(99 - to[i], from[i]) : from[i];
  ask(
    restore ? "RESTORE" : "REMOVE",
    (restore ? "Restore " : "Move ") +
      n +
      " × " +
      names[i] +
      (restore ? " to cart?" : " to Recycle Bin?"),
    () => {
      playCue(restore ? "add" : "remove");
      from[i] -= n;
      to[i] += n;
      update();
      if (restore) go("cart");
    },
  );
}
function cartPage(bin) {
  const list = bin ? removed : basket;
  if (!sum(list))
    return paper(
      "<h2>" +
        (bin ? "Recycle Bin" : "Shopping Cart") +
        " is empty</h2>" +
        link("folder", "Browse collection"),
    );
  return paper(
    list
      .map((n, i) =>
        n
          ? '<div class="row"><img src="' +
            photos[i] +
            '" alt=""><strong>' +
            link("p" + i) +
            "</strong>" +
            (bin ? "× " + n : stepper(i, true)) +
            btn(
              bin ? "Restore" : "Remove",
              "moveItem(" + i + "," + bin + ")",
              "link",
            ) +
            "</div>"
          : "",
      )
      .join("") +
      (bin
        ? '<div class="actions">' +
          btn("Empty Recycle Bin", "emptyBin()") +
          "</div>" +
          note(
            "Restore items to your cart or empty the bin to clear the badge. ",
          )
        : note("Coming soon. Checkout is closed and items are not reserved.") +
          '<div class="actions">' +
          link("folder", "Continue shopping") +
          link("bin", "Recycle Bin") +
          "</div>"),
  );
}
function catalogue(fresh) {
  return (
    "<nav>" +
    link("folder") +
    link("cart") +
    link("help") +
    btn(
      "List / icons",
      "this.closest(\'.pane\').querySelector(\'.catalog\').classList.toggle(\'list\')",
      "link",
    ) +
    '</nav><div class="path">Address <span class="in">C:\\Tenko Club\\' +
    (fresh ? "New Releases" : "Collection 001") +
    "</span></div>" +
    (fresh ? '<p class="path">Our debut collection · Black + Chrome</p>' : "") +
    '<div class="catalog in">' +
    names
      .map(
        (n, i) =>
          '<button class="file" onclick="go(\'p' +
          i +
          '\')"><img src="' +
          photos[i] +
          '" alt=""><div><span>' +
          n +
          "</span><small>Coming soon</small></div></button>",
      )
      .join("") +
    '</div><div class="status line in"><span>3 products</span><span>Collection 001</span></div>'
  );
}
function productPage(i) {
  return (
    "<nav>" +
    link("folder") +
    link("cart") +
    link("shipping") +
    "</nav>" +
    paper(
      '<img class="shot" src="' +
        photos[i] +
        '" alt="' +
        names[i] +
        '"><div class="line"><h2>' +
        names[i] +
        "</h2><b>Coming soon</b></div><p>Matte Black / Chrome effect</p>" +
        link("care", "Materials & care") +
        '<div class="actions">' +
        stepper(i, false) +
        btn("Add to cart", "add(" + i + ",qty[" + i + "])", "out primary") +
        btn("More info", "moreInfo(" + i + ")") +
        "</div>" +
        note("Collection 001 · Orders are not open yet."),
    )
  );
}
function page(id) {
  if (id === "folder" || id === "new") return catalogue(id === "new");
  if (/^p[012]$/.test(id)) return productPage(Number(id[1]));
  if (id === "cart" || id === "bin") return cartPage(id === "bin");
  const documentPage = document.getElementById("policy-" + id);
  if (documentPage)
    return (
      (id === "policies"
        ? ""
        : btn("← Policy Centre", "go('policies')", "policy-back")) +
      paper("<h2>" + titles[id] + "</h2>" + documentPage.innerHTML)
    );
  let body = "";
  switch (id) {
    case "about":
      body =
        "<p>Tenko Club is a collection of accessories for your desk, shelf and bedside. Our first release pairs matte black with chrome vinyl trim.</p>" +
        link("folder", "Explore Collection 001") +
        " · " +
        link("complaints");
      break;
    case "inbox":
      body =
        "<h3>Collection 001 is coming soon</h3><p>Meet Arc Pocket, Twin Dock and Orbit Tray. You can save items in your basket before orders open.</p>" +
        link("new", "View collection");
      break;
    case "help":
      body =
        "<details open><summary>How do I browse?</summary>Open My Collection and choose a product. More Info opens its terminal.</details><details><summary>Can I order?</summary>Orders are closed. Saving products does not reserve stock.</details><details><summary>How do I restore an item?</summary>Open the Recycle Bin, select Restore and confirm with Y.</details>" +
        link("policies");
      break;
  }
  return paper("<h2>" + titles[id] + "</h2>" + body);
}
const launchPanel = $("#launchTimer");
let launchTick;
function openLaunch() {
  clearTimeout(launchTick);
  launchPanel.showModal();
  const target = Date.parse(launchPanel.dataset.launch);
  if (!Number.isFinite(target)) return;
  const art = launchPanel.querySelector("pre");
  launchPanel.querySelector("small").textContent = "DAYS : HOURS : MINS : SECS";
  function render() {
    const remaining = target - Date.now();
    const value = countdown(remaining);
    const units = ["days", "hours", "minutes", "seconds"];
    art.textContent = asciiTime(value);
    art.style.setProperty("--columns", art.textContent.indexOf("\n"));
    art.setAttribute(
      "aria-label",
      value
        .split(":")
        .map((n, i) => n + " " + units[i])
        .join(" "),
    );
    launchPanel.querySelector("strong").textContent =
      remaining > 0 ? "TIME TO LAUNCH" : "LAUNCH TIME REACHED";
    if (remaining > 0)
      launchTick = setTimeout(render, ((remaining - 1) % 1000) + 1);
  }
  render();
}
launchPanel.onclose = () => {
  if (!launchPanel.open) clearTimeout(launchTick);
};

function route() {
  launchPanel.close();
  if (document.body.hasAttribute("data-missing")) moreInfo(-1);
  else if (location.hash) go(location.hash.slice(1));
  else home();
}
window.addEventListener("hashchange", route);
update(false);
route();
if (!location.hash && !document.body.hasAttribute("data-missing")) openLaunch();
