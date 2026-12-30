// app.js: what the page DOES. It loads routes.json, draws the three tabs, and reacts to taps.

// HOW THIS FILE IS ORGANIZED
// 1. Fixed information: hold colors, line positions and notes
// 2. Small helper functions used all over the file
// 3. State: what the person is looking at right now
// 4. The log: loading, saving and changing results and skips
// 5. Drawing: draw() rebuilds whichever tab is showing
// 6. Moving around: tabs, picking a line, opening a route on the map
// 7. start() connects the buttons and menus to those functions
// 8. The last lines load routes.json, then call start()

// The main idea: a tap never edits the page directly. It changes the state or the log,
// then calls draw(), which rebuilds the page to match.

// A route in routes.json is a list of three things: [line, grade, color code].
// So wherever you see a route called t: t[0] is the line, t[1] the grade, t[2] the color.

// ---------- 1. Fixed information ----------

// Hold colors: name, color, and the text color that is readable on top of it.
// The short codes on the left are the ones the gym's sheet uses.
const COLORS = {
  R: ["Red", "#ff2a1f", "#111"],
  O: ["Orange", "#ff9100", "#111"],
  Y: ["Yellow", "#ffe600", "#111"],
  G: ["Green", "#3f9a35", "#111"],
  BLU: ["Blue", "#2473ff", "#111"],
  P: ["Purple", "#8460cf", "#fff"],
  FP: ["Pink", "#ff4bd6", "#111"],
  W: ["White", "#fff", "#111"],
  BL: ["Black", "#111", "#fff"],
  GR: ["Gray", "#999", "#111"],
};
// Where each line sits on the map.
// line: tag x, tag y, wall x, wall y, in the floor plan's 1500 x 1125 pixels
const PINS = {
  R1: [1310, 1092, 1370, 1092],
  R2: [1310, 1025, 1370, 1025],
  R3: [1290, 955, 1350, 955],
  R4: [1290, 886, 1349, 886],
  R5: [1290, 821, 1350, 824],
  R6: [1380, 755, 1430, 792],
  R7: [1378, 685, 1437, 685],
  R8: [1370, 612, 1426, 612],
  R9: [1335, 500, 1397, 500],
  R10: [1330, 437, 1397, 431],
  A12: [1338, 374, 1410, 365],
  R11: [1355, 311, 1424, 300],
  A13: [1362, 248, 1424, 232],
  A15: [1425, 160, 1470, 160],
  R16: [1345, 88, 1322, 35],
  R17: [1250, 185, 1262, 64],
  R18: [1175, 115, 1175, 67],
  R19: [1100, 211, 1062, 121],
  R20: [1025, 148, 985, 121],
  R21: [902, 185, 922, 92],
  A22: [845, 108, 845, 70],
  A23: [770, 204, 785, 72],
  A24: [680, 140, 685, 98],
  R25: [590, 205, 585, 107],
  R26: [500, 142, 505, 102],
  R27: [305, 465, 221, 445],
  A29: [185, 532, 150, 470],
  A30: [62, 540, 62, 482],
  R31: [505, 985, 510, 1031],
  R32: [625, 985, 625, 1028],
  R33: [743, 985, 725, 1043],
  R34: [825, 922, 825, 976],
  R35: [945, 922, 925, 977],
  R36: [1065, 930, 1003, 979],
  R37: [1145, 1000, 1095, 1015],
  A38: [622, 800, 558, 800],
  A39: [518, 692, 518, 728],
  A40: [383, 692, 383, 728],
  A41: [268, 800, 331, 800],
  A42: [378, 904, 378, 869],
  A43: [518, 904, 518, 869],
  A44: [1204, 378, 1139, 378],
  A45: [1097, 274, 1097, 307],
  A46: [960, 274, 960, 307],
  A47: [848, 378, 912, 378],
  A48: [960, 482, 960, 449],
  A49: [1097, 482, 1097, 449],
};

// Extra notes shown with a line's routes.
const NOTE = {
  R5: "The floor plan leaves out R5. It is drawn between R4 and R6 as a guess.",
  A12: "The floor plan calls this one R12. The route sheet lists it as A12.",
};

// The names the filters and the log are saved under in the browser.
const FILTER_KEY = "rockville-filters",
  LOG_KEY = "rockville-log",
  TABS = ["map", "list", "log"];

// ---------- 2. Helpers ----------
//
// $(id) finds one element on the page by its id.
// esc(text) makes text safe to put in HTML, so a stray < in the sheet can't break the page.
// all(selector, fn) runs fn on every element that matches a CSS selector.
const $ = (i) => document.getElementById(i),
  esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt() + ";"),
  all = (q, f) => document.querySelectorAll(q).forEach(f);

// colorName("BLU") gives "Blue". A code we don't know is shown as it is.
// hex(code) gives the color to paint with, and gray for a code we don't know.
// kind("A12") gives "Auto belay", because the line's first letter is A.
// pl(3) gives "3 routes", and pl(1) gives "1 route".
// keyOf(t) turns a route into one piece of text, so the log can look it up.
// say(t) is the route in words: "R5 5.8 Red".
//
// ?. means "stop here if there is nothing", and || means "otherwise use this".
const colorName = (c) => COLORS[c]?.[0] || c,
  hex = (c) => COLORS[c]?.[1] || "#ccc",
  kind = (r) => (r[0] === "A" ? "Auto belay" : "Rope"),
  shape = (r) => (r[0] === "A" ? "A" : "R"),
  pl = (n) => n + (n === 1 ? " route" : " routes"),
  keyOf = (t) => t.slice(0, 3).join("|"),
  say = (t) => `${t[0]} ${t[1]} ${colorName(t[2])}`,
  opt = (v) => `<option value="${esc(v)}">${esc(v)}</option>`;

// ---------- 3. State ----------
//
// D is the data from routes.json. It is empty until the file has loaded.
// S is what the person chose, and it is remembered for next time:
//   type (belay: "" = all, "A" = auto, "R" = rope), hide (is "Hide sent" on),
//   by (list order: "rope" or "grade") and sel (the selected line, "" = none).
let D,
  S = { type: "", hide: true, by: "rope", sel: "" };

// These are not remembered.
let view = "map", // which tab is showing
  pinned = "", // the key of a route opened from List or Log, shown first under the map
  showOutside = false, // is "Show N outside the range" open
  armed = false, // has Clear log had its first tap
  scrolls = {}; // how far down each tab was scrolled

// ---------- 4. The log ----------
//
// Both are Maps: a list of pairs where you look something up by its key.
//   results: key -> [line, grade, color, "sent" or "fell", time]
//   skips:   key -> [line, grade, color, time]
// Using the route's key means a new result replaces the old one.
let results = new Map(),
  skips = new Map(),
  storageWorks = true;

const resultOf = (t) => results.get(keyOf(t))?.[3],
  isSkipped = (t) => skips.has(keyOf(t));

// Reads the log from the browser. Anything that isn't a proper entry is left out, so
// damaged data can't break the page.
function loadLog() {
  if (!storageWorks) return;
  try {
    const saved = JSON.parse(localStorage.getItem(LOG_KEY)) || {},
      text = (e, n) => Array.isArray(e) && e.slice(0, n).every((x) => x && typeof x === "string"),
      time = (n) => typeof n === "number" && !isNaN(new Date(n)),
      list = (x) => (Array.isArray(x) ? x : []);
    results = new Map(
      list(saved.results)
        .filter((e) => text(e, 4) && ["sent", "fell"].includes(e[3]) && time(e[4]))
        .map((e) => [keyOf(e), e]),
    );
    skips = new Map(
      list(saved.skips)
        .filter((e) => text(e, 3) && time(e[3]))
        .map((e) => [keyOf(e), e]),
    );
  } catch (e) {
    // SyntaxError means the saved text is damaged, so start again with an empty log.
    // Anything else means the browser won't let us use storage.
    if (e instanceof SyntaxError) {
      results = new Map();
      skips = new Map();
    } else storageWorks = false;
  }
}

// Every change to the log goes through here. It reads the log again first, in case the
// site is open in a second window, then makes the change, saves it and redraws.
function changeLog(change) {
  loadLog();
  change();
  try {
    localStorage.setItem(
      LOG_KEY,
      JSON.stringify({ results: [...results.values()], skips: [...skips.values()] }),
    );
  } catch {
    // Storage is blocked or full. The log still works until the page is closed.
    storageWorks = false;
  }
  draw();
}

// Puts one route's entry back the way it was. "was" is undefined if there wasn't one.
const putBack = (map, k, was) => (was ? map.set(k, was) : map.delete(k));

// Runs when Skip, Unskip, Fell, Sent or Remove is tapped. t is the route.
function act(name, t) {
  const k = keyOf(t),
    route = t.slice(0, 3),
    wasPinned = pinned;
  closeToast(k);
  let undo, message;
  changeLog(() => {
    const oldResult = results.get(k),
      oldSkip = skips.get(k);
    if (name === "skip") {
      skips.set(k, [...route, Date.now()]);
      if (pinned === k) pinned = "";
      message = `Skipped ${say(t)}.`;
      undo = () => putBack(skips, k, oldSkip);
    } else if (name === "unskip") {
      skips.delete(k);
    } else if (name === "remove" || oldResult?.[3] === name) {
      // Remove, or a tap on the result that is already active.
      results.delete(k);
      if (name === "remove") {
        message = `Removed ${say(t)}.`;
        undo = () => putBack(results, k, oldResult);
      }
    } else {
      results.set(k, [...route, name, Date.now()]);
      if (name === "sent" && S.hide) {
        if (pinned === k) pinned = "";
        message = `Sent ${say(t)}. Now hidden.`;
        undo = () => putBack(results, k, oldResult);
      }
    }
  });
  if (undo)
    toast(message, k, () => {
      if (wasPinned === k) pinned = k;
      changeLog(undo);
    });
}

// Empties the log. Undo puts back everything that hasn't been replaced since.
function clearLog() {
  let oldResults, oldSkips;
  closeToast();
  changeLog(() => {
    oldResults = results;
    oldSkips = skips;
    results = new Map();
    skips = new Map();
  });
  toast("Log cleared.", "", () =>
    changeLog(() => {
      results = new Map([...oldResults, ...results]);
      skips = new Map([...oldSkips, ...skips]);
    }),
  );
}

// The message at the bottom of the page. It closes itself after five seconds.
// key says which route it is about, and undo is what the Undo button runs.
let toastTimer, toastKey, toastUndo;
function toast(message, key = "", undo = null) {
  clearTimeout(toastTimer);
  toastKey = key;
  toastUndo = undo;
  $("said").textContent = message;
  $("undo").hidden = !undo;
  $("toast").classList.add("on");
  toastTimer = setTimeout(closeToast, 5000);
}
// closeToast(k) closes it only if it is about route k. closeToast() always closes it.
function closeToast(k) {
  if (k && k !== toastKey && toastKey) return;
  clearTimeout(toastTimer);
  toastUndo = null;
  // Don't leave a keyboard user on a button that is about to disappear.
  if (document.activeElement === $("undo")) focusView();
  $("undo").hidden = true;
  $("said").textContent = "";
  $("toast").classList.remove("on");
}

// The log as plain text, for Copy log.
function logText() {
  const lines = ["Rockville Routes Explorer log"];
  if (skips.size) lines.push("", "Skipped", ...[...skips.values()].map(say));
  for (const [day, list] of byDay())
    lines.push(
      "",
      day,
      ...list.map((e) => `${clock(e[4])}  ${say(e)}  ${e[3] === "sent" ? "Sent" : "Fell"}`),
    );
  return lines.join("\n");
}

const clock = (n) => new Date(n).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

// Groups the results by day, newest first: a Map of "Wednesday, December 30, 2026" -> entries.
function byDay() {
  const days = new Map();
  for (const e of [...results.values()].sort((p, q) => q[4] - p[4])) {
    const day = new Date(e[4]).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(e);
  }
  return days;
}

// ---------- 5. Drawing ----------

// The questions the drawing code asks about a route.
// inRange(t): does it pass Easiest, Hardest and Belay?
// hidden(t): is it hidden because it is skipped, or sent while "Hide sent" is on?
function inRange(t) {
  // D.grades is in order from easiest to hardest, so a grade's position in that list
  // tells us how hard it is. fixRange() keeps Easiest from being above Hardest.
  const G = D.grades,
    g = G.indexOf(t[1]),
    a = G.indexOf($("lo").value),
    b = G.indexOf($("hi").value);
  return g >= a && g <= b && t[0].startsWith(S.type);
}
const hidden = (t) => isSkipped(t) || (S.hide && resultOf(t) === "sent"),
  // For sort(): puts routes in order from easiest to hardest.
  byGrade = (p, q) => D.grades.indexOf(p[1]) - D.grades.indexOf(q[1]),
  // One line's routes, easiest first.
  routesOn = (r) => D.routes.filter((t) => t[0] === r).sort(byGrade);

// The Skip, Fell and Sent buttons for a route. data-k says which route they are for.
function buttons(t) {
  const now = resultOf(t),
    k = esc(keyOf(t)),
    btn = (name, text, on) =>
      `<button data-act="${name}" data-k="${k}" aria-label="${text}, ${esc(say(t))}"${on === undefined ? "" : ` aria-pressed="${on}"`}>${text}</button>`;
  return `<div class="acts">${
    isSkipped(t) ? btn("unskip", "Unskip") : btn("skip", "Skip")
  }${btn("fell", "Fell", now === "fell")}${btn("sent", "Sent", now === "sent")}</div>`;
}

// Draws the floor, the walls and one tag per line. Runs once.
function drawFloor() {
  // Skip any line we have no position for. It still appears in the list.
  const known = D.ropes.filter((r) => PINS[r]);
  // Each <path> and <rect> is a wall, each <line> joins a tag to its wall, and each
  // <button> is a tag. Dividing by 15 and 11.25 turns floor plan pixels (1500 x 1125)
  // into percentages, so the map can stretch to fit any screen.
  $("floor").innerHTML =
    `<div id="plan"><svg viewBox="0 0 1500 1125" preserveAspectRatio="none" aria-hidden="true">
<path d="M0 0H1344L1302 63 1150 66 1072 119 967 121 886 68 762 72 649 110 482 100 364 66 283 69 173 131 149 271 221 351V460L0 489Z"/>
<path d="M1500 124L1425 221 1423 335 1396 401 1397 524 1437 647V790L1350 815 1348 951 1371 1004 1370 1125H1500Z"/>
<path d="M412 1125L492 1031 628 1028 794 1054V1041L777 1039 772 975 1003 978 1138 1032 1156 1125Z"/>
<rect x="912" y="307" width="227" height="142"/><rect x="331" y="727" width="227" height="142"/>
${known
  .map((r) => {
    const p = PINS[r];
    return `<line x1="${p[0]}" y1="${p[1]}" x2="${p[2]}" y2="${p[3]}"/>`;
  })
  .join("")}</svg><span class="place" style="left:18%;top:17%">Lead<br>cave</span>
${known.map((r) => `<button class="pin ${shape(r)}" data-r="${esc(r)}" style="--x:${PINS[r][0] / 15}%;--y:${PINS[r][1] / 11.25}%"><b>${esc(r)}</b></button>`).join("")}</div>`;
}

// Stripes for a tag: a gradient that jumps from one color to the next.
function stripes(routes) {
  const colors = [...new Set(routes.map((t) => hex(t[2])))],
    step = 100 / colors.length;
  return `linear-gradient(90deg,${colors.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(",")})`;
}

// Updates every tag on the map.
function drawPins() {
  all(".pin", (e) => {
    const r = e.dataset.r,
      range = routesOn(r).filter((t) => inRange(t) && !isSkipped(t)),
      left = range.filter((t) => resultOf(t) !== "sent"),
      done = !left.length && range.length > 0;
    // A line with routes left is a striped tag, a finished one is a faded tag, and
    // the rest are dots.
    e.classList.toggle("done", done);
    e.classList.toggle("dot", !range.length);
    e.style.setProperty("--stripes", range.length ? stripes(done ? range : left) : "none");
    e.setAttribute("aria-pressed", r === S.sel);
    e.setAttribute(
      "aria-label",
      `${r}, ${kind(r)}, ${done ? "all sent" : left.length ? pl(left.length) + " left" : "nothing in range"}`,
    );
  });
}

// One route as a full-width band in its hold color, for under the map.
const band = (t) =>
  `<li class="band${keyOf(t) === pinned ? " pinned" : ""}" style="background:${hex(t[2])};color:${COLORS[t[2]]?.[2] || "#111"}"><div><b>${esc(t[1])}</b> ${esc(colorName(t[2]))}</div>${buttons(t)}</li>`;

// The routes of the selected line, under the map or beside it on a wide screen.
function drawPanel() {
  if (!S.sel) {
    $("panel").innerHTML = `<p class="note">Tap a line on the map to see its routes.</p>`;
    return;
  }
  const r = S.sel,
    routes = routesOn(r),
    first = routes.filter((t) => keyOf(t) === pinned),
    // The opened route is already at the top, so leave it out of everything below.
    others = routes.filter((t) => keyOf(t) !== pinned),
    shown = others.filter((t) => !hidden(t)),
    inside = shown.filter(inRange),
    outside = shown.filter((t) => !inRange(t)),
    skipped = others.filter(isSkipped).length,
    sent = others.filter(hidden).length - skipped,
    // What the person can't see here, and why.
    gone = [sent && `${sent} sent`, skipped && `${skipped} skipped`].filter(Boolean).join(", "),
    notes = [
      !first.length && !inside.length && "Nothing to show in the range you picked.",
      gone && `Hidden: ${gone}. See the Log tab.`,
      NOTE[r],
      !PINS[r] && "This line is not on the floor plan.",
    ].filter(Boolean);
  $("panel").innerHTML =
    `<div class="nav"><div><h2 tabindex="-1">${esc(r)}</h2><span class="kind">${kind(r)}</span></div><button data-go="-1" aria-label="Previous line">‹</button><button data-go="1" aria-label="Next line">›</button></div>
<ul>${[...first, ...inside].map(band).join("")}</ul>${notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}${
      outside.length
        ? `<button id="more" aria-expanded="${showOutside}">${showOutside ? "Hide" : "Show"} ${outside.length} outside the range</button>${showOutside ? `<ul>${outside.map(band).join("")}</ul>` : ""}`
        : ""
    }`;
}

// The List tab: one group per line, or one group per grade.
function drawList(hit) {
  const byRope = S.by === "rope",
    groups = byRope ? D.ropes : D.grades;
  $("rows").innerHTML = groups
    .map((g) => {
      const list = byRope
        ? hit.filter((t) => t[0] === g).sort(byGrade)
        : hit
            .filter((t) => t[1] === g)
            .sort((p, q) => D.ropes.indexOf(p[0]) - D.ropes.indexOf(q[0]));
      if (!list.length) return "";
      const head = byRope
        ? `<span class="tag ${shape(g)}">${esc(g)}</span> <small>${kind(g)}</small>`
        : `${esc(g)} <small>${pl(list.length)}</small>`;
      return `<h2>${head}</h2><ul class="routes">${list
        .map(
          (t) =>
            `<li>${nameButton(t, byRope ? `<b>${esc(t[1])}</b> ${esc(colorName(t[2]))}` : `<b>${esc(t[0])}</b> ${esc(colorName(t[2]))}`)}${buttons(t)}</li>`,
        )
        .join("")}</ul>`;
    })
    .join("");
}

// The part of a row that opens the route on the map. inner is HTML that is already escaped.
const swatch = (t) => `<i style="background:${hex(t[2])}"></i>`,
  nameButton = (t, inner) =>
    `<button class="name" data-open="${esc(keyOf(t))}" aria-label="${esc(say(t))}, show on the map">${swatch(t)}<span>${inner}</span></button>`;

// The Log tab.
function drawLog() {
  const posted = new Set(D.routes.map(keyOf)),
    empty = !results.size && !skips.size,
    row = (t, extra, button, text) => {
      const words = `<b>${esc(t[0])}</b> ${esc(t[1])} ${esc(colorName(t[2]))}`,
        // A route that is no longer posted can be read but not opened.
        name = posted.has(keyOf(t))
          ? nameButton(t, `${words}<small>${extra}</small>`)
          : `<div class="name">${swatch(t)}<span>${words}<small>${extra ? extra + " · " : ""}No longer posted</small></span></div>`;
      return `<li>${name}<div class="acts"><button data-act="${button}" data-k="${esc(keyOf(t))}" aria-label="${text}, ${esc(say(t))}">${text}</button></div></li>`;
    };
  $("copy").disabled = $("clear").disabled = empty;
  $("clear").textContent = armed ? "Tap again to clear everything" : "Clear log";
  $("clear").classList.toggle("armed", armed);
  $("entries").innerHTML =
    (storageWorks
      ? ""
      : `<p class="note">This browser is blocking storage, so the log will be lost when you close this page.</p>`) +
    (empty
      ? `<p class="note">Nothing logged yet. Tap Fell, Sent or Skip on a route in Map or List.</p>`
      : "") +
    (skips.size
      ? `<h2>Skipped</h2><ul class="routes">${[...skips.values()].map((e) => row(e, "", "unskip", "Unskip")).join("")}</ul>`
      : "") +
    [...byDay()]
      .map(
        ([day, list]) =>
          `<h2>${esc(day)}</h2><ul class="routes">${list
            .map((e) =>
              row(e, `${e[3] === "sent" ? "Sent" : "Fell"} at ${esc(clock(e[4]))}`, "remove", "Remove"),
            )
            .join("")}</ul>`,
      )
      .join("");
}

// Redraws the tab that is showing. Runs after every tap that changes something.
function draw() {
  // Drawing replaces the buttons, so note which one has the keyboard's focus and give
  // it back to the new copy afterwards.
  const had = document.activeElement,
    d = had?.dataset || {},
    find = d.act
      ? (e) => e.dataset.act === d.act && e.dataset.k === d.k
      : d.go
        ? (e) => e.dataset.go === d.go
        : had?.id === "more" && ((e) => e.id === "more");

  for (const v of TABS) $(v + "view").hidden = v !== view;
  all("#tabs a", (e) =>
    e.hash === "#" + view ? e.setAttribute("aria-current", "page") : e.removeAttribute("aria-current"),
  );
  $("filters").hidden = $("status").hidden = view === "log";
  for (const k of ["type", "by"])
    all(`#${k} button`, (e) => e.setAttribute("aria-pressed", e.dataset.v === S[k]));

  if (view === "log") drawLog();
  else {
    // hit is every route the filters leave on show.
    const range = D.routes.filter(inRange),
      hit = range.filter((t) => !hidden(t)),
      lines = new Set(hit.map((t) => t[0])).size;
    $("count").textContent = hit.length
      ? `${pl(hit.length)} on ${lines} ${lines === 1 ? "line" : "lines"}`
      : range.length
        ? "Every route in this range is sent or skipped"
        : "No routes match these filters";
    $("reset").hidden = range.length === D.routes.length;
    if (view === "map") {
      drawPins();
      drawPanel();
    } else drawList(hit);
  }

  if (find && !had.isConnected) {
    // The button is gone if its route is now hidden. The click code in start() then
    // moves the focus to Undo.
    const again = [...document.querySelectorAll("main button")].find(find);
    if (again) again.focus({ preventScroll: true });
    else lostFocus = true;
  }

  // Remember the choices for next time. An end of the range that shows everything is
  // saved as "", so a harder grade added later isn't filtered out.
  try {
    const lo = $("lo").value,
      hi = $("hi").value;
    localStorage.setItem(
      FILTER_KEY,
      JSON.stringify({
        ...S,
        lo: lo === D.grades[0] ? "" : lo,
        hi: hi === D.grades.at(-1) ? "" : hi,
      }),
    );
  } catch {}
}
// True when the button that had focus was removed by the last draw().
let lostFocus = false;

// ---------- 6. Moving around ----------

// Shows the tab named in the web address. No name, or one we don't know, means the map.
// Runs when the page opens and whenever the address changes, including with Back.
function show() {
  const v = location.hash.slice(1);
  view = TABS.includes(v) ? v : "map";
  armed = false;
  $("byhand").hidden = true;
  draw();
  if (arriving) {
    // We came here to look at one route, so bring the map and that route into view.
    arriving = false;
    if (PINS[S.sel]) $("floor").scrollIntoView();
    else scrollTo(0, 0);
    reveal();
    showPin();
    focusView();
  } else scrollTo(0, scrolls[view] || 0);
}
let arriving = false;

// Puts the keyboard's focus at the start of the tab's own content.
function focusView() {
  const e =
    view === "map" ? $("panel").querySelector("h2") : document.querySelector("#tabs [aria-current]");
  e?.focus({ preventScroll: true });
}

// Selects a line on the map. pick("") selects nothing.
function pick(r) {
  S.sel = r;
  pinned = "";
  showOutside = false;
  draw();
  showPin();
  reveal();
}

// Opens one route on the map from the List or Log tab. k is the route's key.
function openRoute(k) {
  const t = D.routes.find((t) => keyOf(t) === k);
  if (!t) return;
  S.sel = t[0];
  pinned = k;
  showOutside = false;
  arriving = true;
  location.hash = "map"; // this makes the browser run show()
}

// Scrolls down just enough to see the first route, if it is below the screen.
function reveal() {
  const e = $("panel").querySelector(".band") || $("panel").querySelector("h2");
  if (!e) return; // no line is selected
  const below = e.getBoundingClientRect().bottom + 12 - innerHeight;
  if (below > 0) scrollBy(0, below);
}

// Zooming the map. The plan gets bigger inside #floor, and #floor scrolls, so the browser
// does the moving around. zoom is 1 when the whole map fits, and 4 at most.
let zoom = 1;

// Which spot of the plan is at this point of the screen, as fractions of its size.
function spotAt(x, y) {
  const q = $("plan").getBoundingClientRect();
  return [(x - q.x) / q.width, (y - q.y) / q.height];
}

// Zooms to z, keeping one spot of the plan at the point x, y of the screen.
function zoomTo(z, x, y, spot = spotAt(x, y)) {
  const floor = $("floor"),
    plan = $("plan"),
    f = floor.getBoundingClientRect();
  zoom = Math.min(4, Math.max(1, z));
  plan.style.setProperty("--zoom", zoom);
  floor.scrollLeft = spot[0] * plan.offsetWidth - (x - f.x);
  floor.scrollTop = spot[1] * plan.offsetHeight - (y - f.y);
  $("fit").hidden = zoom === 1;
}

// If the map is zoomed and the selected tag is out of sight, moves the map to show it.
function showPin() {
  const pin = document.querySelector('.pin[aria-pressed="true"]');
  if (zoom === 1 || !pin) return;
  const floor = $("floor"),
    f = floor.getBoundingClientRect(),
    p = pin.getBoundingClientRect();
  if (p.left < f.left || p.right > f.right)
    floor.scrollLeft += p.x + p.width / 2 - (f.x + f.width / 2);
  if (p.top < f.top || p.bottom > f.bottom)
    floor.scrollTop += p.y + p.height / 2 - (f.y + f.height / 2);
}

// Listens for pinches. Runs once. preventDefault() stops the browser from zooming the
// whole page, and it only works with passive: false.
function startZoom() {
  const floor = $("floor"),
    on = (name, fn) => floor.addEventListener(name, fn, { passive: false }),
    // Two fingers: how far apart they are, and the point halfway between them.
    fingers = ([a, b]) => ({
      apart: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
    });
  let pinch = null; // how things were when the pinch began

  // Touch screens.
  on("touchstart", (e) => {
    if (e.touches.length !== 2) return;
    e.preventDefault();
    const now = fingers(e.touches);
    pinch = { zoom, apart: now.apart, spot: spotAt(now.x, now.y) };
  });
  on("touchmove", (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const now = fingers(e.touches);
    zoomTo((pinch.zoom * now.apart) / pinch.apart, now.x, now.y, pinch.spot);
  });
  for (const name of ["touchend", "touchcancel"])
    on(name, (e) => {
      if (e.touches.length < 2) pinch = null;
    });

  // Trackpads. Most browsers report a pinch as a wheel turned with Ctrl held down.
  on("wheel", (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const turn = Math.max(-25, Math.min(25, e.deltaY));
    zoomTo(zoom * Math.exp(-turn / 100), e.clientX, e.clientY);
  });
  // Safari on a Mac has its own events for it. On an iPhone they come on top of the
  // touch events, so leave them alone while pinch is set.
  let before = 1;
  on("gesturestart", (e) => {
    e.preventDefault();
    before = zoom;
  });
  on("gesturechange", (e) => {
    e.preventDefault();
    if (!pinch) zoomTo(before * e.scale, e.clientX, e.clientY);
  });

  $("fit").addEventListener("click", () => zoomTo(1, 0, 0));
}

// ---------- 7. Starting up ----------

// Keeps Hardest at or above Easiest. changed is the menu that was just used, "lo" or "hi".
// If the two have crossed, the other menu moves to match it.
function fixRange(changed) {
  if ($("lo").selectedIndex > $("hi").selectedIndex)
    $(changed === "lo" ? "hi" : "lo").value = $(changed).value;
}

// Sets every filter back to "show everything". It doesn't redraw; the caller does that.
function resetFilters() {
  $("lo").value = D.grades[0];
  $("hi").value = D.grades.at(-1);
  S.type = "";
}

// Runs once, when the route data has arrived.
function start(d) {
  D = d;
  $("lo").innerHTML = $("hi").innerHTML = D.grades.map(opt).join("");
  // The dates in the footer. Adding noon avoids time zones showing the day before.
  // D.changes lists the differences found in the gym's sheet, newest first.
  const date = (s) =>
      new Date(s + "T12:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    last = D.changes?.[0];
  $("when").textContent =
    (last
      ? `Last route change detected ${date(last.date)}.`
      : `No route changes detected since tracking began on ${date(D.since || D.checked)}.`) +
    ` Gym's sheet last checked ${date(D.checked)}.`;
  resetFilters();
  // Bring back the choices saved last time, checking each one, because a saved grade
  // or line may no longer exist.
  try {
    const s = JSON.parse(localStorage.getItem(FILTER_KEY));
    if (s) {
      for (const i of ["lo", "hi"]) if (D.grades.includes(s[i])) $(i).value = s[i];
      // Choices saved by an older version may be the wrong way round, so swap them.
      if ($("lo").selectedIndex > $("hi").selectedIndex)
        [$("lo").value, $("hi").value] = [$("hi").value, $("lo").value];
      if (["", "A", "R"].includes(s.type)) S.type = s.type;
      if (s.by === "grade") S.by = "grade";
      if (s.hide === false) S.hide = false;
      if (s.sel === "" || D.ropes.includes(s.sel)) S.sel = s.sel;
    }
  } catch {}
  $("hide").checked = S.hide;
  loadLog();
  drawFloor();
  startZoom();

  // We put the scroll position back ourselves, one for each tab.
  history.scrollRestoration = "manual";
  addEventListener("scroll", () => (scrolls[view] = scrollY), { passive: true });
  show();

  // From here on, we tell the browser what to run when something happens.
  // "hashchange" is the end of the address changing: a tab, a link or the Back button.
  addEventListener("hashchange", show);
  // "storage" means the site is open in a second window and the log changed there.
  addEventListener("storage", (e) => {
    if (e.key === LOG_KEY || e.key === null) {
      loadLog();
      draw();
    }
  });

  for (const i of ["lo", "hi"])
    $(i).addEventListener("change", () => {
      fixRange(i);
      draw();
    });
  $("hide").addEventListener("change", () => {
    S.hide = $("hide").checked;
    draw();
  });
  $("reset").addEventListener("click", () => {
    resetFilters();
    draw();
    $("lo").focus({ preventScroll: true });
  });
  // One listener on the whole group handles every button inside it.
  // closest("button") finds which button was tapped.
  for (const k of ["type", "by"])
    $(k).addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) {
        S[k] = b.dataset.v;
        draw();
      }
    });

  // The map listens for clicks and nothing else, so a swipe that starts on it scrolls
  // the page as usual. A click on a tag selects its line, and a click anywhere else
  // selects nothing.
  $("floor").addEventListener("click", (e) => {
    let pin = e.target.closest(".pin");
    if (!pin) {
      // The dots are too small for a finger, so a click up to 10 pixels away still counts.
      let best = 10;
      all('.pin.dot[aria-pressed="false"]', (p) => {
        const q = p.getBoundingClientRect(),
          far = Math.hypot(q.x + q.width / 2 - e.clientX, q.y + q.height / 2 - e.clientY) - q.width / 2;
        if (far <= best) {
          best = far;
          pin = p;
        }
      });
    }
    pick(pin ? pin.dataset.r : "");
  });

  $("panel").addEventListener("click", (e) => {
    if (e.target.closest("#more")) {
      showOutside = !showOutside;
      draw();
    }
    // The < and > buttons beside the line's name. data-go is -1 or 1.
    const go = e.target.closest("[data-go]");
    if (!go) return;
    // Step to the next line with something to show, going round at the ends.
    const step = +go.dataset.go,
      L = D.ropes,
      ok = (r) => D.routes.some((t) => t[0] === r && inRange(t) && !hidden(t));
    let i = L.indexOf(S.sel);
    for (let n = 0; n < L.length; n++) {
      i = (i + step + L.length) % L.length;
      if (ok(L[i])) return pick(L[i]);
    }
  });

  // Skip, Fell, Sent, Unskip, Remove and the name areas, wherever they are.
  document.querySelector("main").addEventListener("click", (e) => {
    const open = e.target.closest("[data-open]"),
      b = e.target.closest("[data-act]");
    if (open) openRoute(open.dataset.open);
    if (!b) return;
    const k = b.dataset.k,
      // A route that is no longer posted is only in the log, so look there too.
      t = D.routes.find((t) => keyOf(t) === k) || results.get(k) || skips.get(k);
    if (!t) return;
    lostFocus = false;
    act(b.dataset.act, t);
    // A keyboard user whose button has gone lands on Undo, or at the top of the tab.
    if (lostFocus && e.detail === 0) $("undo").hidden ? focusView() : $("undo").focus();
  });
  $("undo").addEventListener("click", (e) => {
    const undo = toastUndo,
      k = toastKey;
    closeToast();
    undo?.();
    // For a keyboard user, go to the route that has just come back.
    if (e.detail === 0) {
      const back = [...document.querySelectorAll(`#${view}view [data-act]`)];
      (back.find((b) => b.dataset.k === k) || { focus: focusView }).focus();
    }
  });

  $("copy").addEventListener("click", async () => {
    const text = logText();
    try {
      await navigator.clipboard.writeText(text);
      $("byhand").hidden = true;
      toast("Log copied.");
    } catch {
      // The browser said no, so show the text, already selected, to copy by hand.
      $("byhand").hidden = false;
      $("logtext").value = text;
      $("logtext").focus();
      $("logtext").select();
    }
  });
  // The first tap arms the button and the second one clears. It disarms after five seconds.
  let armedTimer;
  $("clear").addEventListener("click", () => {
    clearTimeout(armedTimer);
    armed = !armed;
    if (armed) {
      armedTimer = setTimeout(() => {
        armed = false;
        if (view === "log") draw();
      }, 5000);
      draw();
    } else {
      $("byhand").hidden = true;
      clearLog();
    }
  });
}

// The theme button. With no saved choice, the page follows the device's setting.
const root = document.documentElement,
  deviceDark = matchMedia("(prefers-color-scheme: dark)"),
  isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : deviceDark.matches),
  labelTheme = () => ($("theme").textContent = isDark() ? "Light mode" : "Dark mode");

$("theme").addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  labelTheme();
  try {
    localStorage.setItem("rockville-theme", root.dataset.theme);
  } catch {}
});
deviceDark.addEventListener("change", labelTheme);
labelTheme();

// ---------- 8. Load the data ----------
//
// fetch() asks for the file and the page carries on while it waits. Each .then() runs
// when the step before it has finished, and .catch() runs if any step fails.
// d[0] is there because routes.json holds a list with one item in it.
fetch("routes.json")
  .then((r) => {
    if (!r.ok) throw 0;
    return r.json();
  })
  .then((d) => start(d[0]))
  .catch((e) => {
    console.error(e);
    $("count").textContent = "The route list did not load. Reload the page to try again.";
  });
