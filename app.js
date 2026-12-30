// app.js: what the page DOES. It loads routes.json, draws the map and list, and reacts to taps.

// HOW THIS FILE IS ORGANIZED
// 1. Fixed information: hold colors, pin positions and notes
// 2. Small helper functions used all over the file
// 3. State: what the person is looking at right now
// 4. drawMap() draws the floor once; draw() redraws the rest after each tap
// 5. start() connects the buttons and menus to those functions
// 6. The last lines load routes.json, then call start()

// The main idea: a tap never edits the page directly. It changes the state, then
// calls draw(), which rebuilds the page to match.

// A route in routes.json is a list of three things: [rope, grade, color code].
// So wherever you see a route called t: t[0] is the rope, t[1] the grade, t[2] the color.

// ---------- 1. Fixed information ----------

// Hold colors. The short codes on the left are the ones the gym's sheet uses.
const COLORS = {
  R: ["Red", "#ff2a1f"],
  O: ["Orange", "#ff9100"],
  Y: ["Yellow", "#ffe600"],
  G: ["Green", "#3f9a35"],
  BLU: ["Blue", "#2473ff"],
  P: ["Purple", "#8460cf"],
  FP: ["Pink", "#ff4bd6"],
  W: ["White", "#fff"],
  BL: ["Black", "#111"],
  GR: ["Gray", "#999"],
};
// Where each pin sits on the map.
// rope: pin x, pin y, wall x, wall y, in the floor plan's 1500 x 1125 pixels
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

// Extra notes shown under a rope's routes.
const NOTE = {
  R5: "The floor plan leaves out R5. It is drawn between R4 and R6 as a guess.",
  A12: "The floor plan calls this one R12. The route sheet lists it as A12.",
};

// ---------- 2. Helpers ----------
//
// $(id) finds one element on the page by its id.
// esc(text) makes text safe to put in HTML, so a stray < in the sheet can't break the page.
// all(selector, fn) runs fn on every element that matches a CSS selector.
const $ = (i) => document.getElementById(i),
  esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt() + ";"),
  all = (q, f) => document.querySelectorAll(q).forEach(f);

// colorName("BLU") gives "Blue". A code we don't know is shown as it is.
// dot(code) makes the HTML for a colored circle.
// kind("A12") gives "Auto belay", because the rope's first letter is A.
// pl(3) gives "3 routes", and pl(1) gives "1 route".
// KEY is the name the saved filters are stored under in the browser.
//
// ?. means "stop here if there is nothing", and || means "otherwise use this".
const colorName = (c) => COLORS[c]?.[0] || c,
  dot = (c) => `<i style="background:${COLORS[c]?.[1] || "#ccc"}"></i>`,
  kind = (r) => (r[0] === "A" ? "Auto belay" : "Rope"),
  pl = (n) => n + (n === 1 ? " route" : " routes"),
  KEY = "rockville-filters";

// ---------- 3. State ----------
//
// D is the data from routes.json. It is empty until the file has loaded.
// S is what the person chose: type ("" = all, "A" = auto belay, "R" = rope),
//   by (list order: "rope" or "grade") and sel (the rope that is selected).
// view is which view is showing: "map" or "list".
let D,
  S = { type: "", by: "rope", sel: "" },
  view = "map";

// Makes one choice for a dropdown menu.
const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;

// ---------- 4. Drawing ----------

// Draws the floor, the walls and one pin per rope. Runs once.
function drawMap() {
  // Skip any rope we have no position for. It still appears in the list.
  const known = D.ropes.filter((r) => PINS[r]);
  // Build the HTML as one long string and put it on the page.
  // Each <path> and <rect> is a wall, each <line> joins a pin to its wall, and each
  // <button> is a pin. Dividing by 15 and 11.25 turns floor plan pixels (1500 x 1125)
  // into percentages, so the map can stretch to fit any screen.
  $("floor").innerHTML =
    `<svg viewBox="0 0 1500 1125" preserveAspectRatio="none" aria-hidden="true">
<path d="M0 0H1344L1302 63 1150 66 1072 119 967 121 886 68 762 72 649 110 482 100 364 66 283 69 173 131 149 271 221 351V460L0 489Z"/>
<path d="M1500 124L1425 221 1423 335 1396 401 1397 524 1437 647V790L1350 815 1348 951 1371 1004 1370 1125H1500Z"/>
<path d="M412 1125L492 1031 628 1028 794 1054V1041L777 1039 772 975 1003 978 1138 1032 1156 1125Z"/>
<rect x="912" y="307" width="227" height="142"/><rect x="331" y="727" width="227" height="142"/>
${known
  .map((r) => {
    const p = PINS[r];
    return `<line x1="${p[0]}" y1="${p[1]}" x2="${p[2]}" y2="${p[3]}"/>`;
  })
  .join("")}</svg><span style="left:18%;top:17%">Lead<br>cave</span>
${known.map((r) => `<button class="pin ${r[0] === "A" ? "A" : "R"}" data-r="${esc(r)}" aria-label="${esc(r)}, ${kind(r)}" style="left:${PINS[r][0] / 15}%;top:${PINS[r][1] / 11.25}%">${esc(r)}</button>`).join("")}`;
}
// Redraws everything that depends on the filters. Runs after every tap.
function draw() {
  // D.grades is in order from easiest to hardest, so a grade's position in that list
  // tells us how hard it is. a and b are the positions of the two chosen grades.
  const G = D.grades;
  let a = G.indexOf($("lo").value),
    b = G.indexOf($("hi").value);
  // If the person picked them the wrong way round, swap them.
  if (a > b) [a, b] = [b, a];
  // ok(t) answers one question: does route t pass every filter?
  const col = $("col").value,
    ok = (t) => {
      const g = G.indexOf(t[1]);
      return g >= a && g <= b && t[0].startsWith(S.type) && (!col || t[2] === col);
    };
  // hit is every route that passes. ropes is every rope with at least one of them.
  const hit = D.routes.filter(ok),
    ropes = D.ropes.filter((r) => hit.some((t) => t[0] === r));
  // If the selected rope has been filtered out, select the first one that is left.
  if (ropes.length && !ropes.includes(S.sel)) S.sel = ropes[0];
  $("count").textContent = hit.length
    ? `${pl(hit.length)} on ${ropes.length} ${ropes.length === 1 ? "line" : "lines"}`
    : "No routes match these filters";
  // Mark which buttons are pressed. The CSS uses aria-pressed to color them, and
  // screen readers announce it.
  for (const k of ["type", "by"])
    all(`#${k} button`, (e) => e.setAttribute("aria-pressed", e.dataset.v === S[k]));
  all("#views button", (e) => e.setAttribute("aria-pressed", e.dataset.v === view));
  // Show one view and hide the other.
  $("mapv").hidden = view !== "map";
  $("listv").hidden = view !== "list";
  // Fade the pins with no matching routes and highlight the selected one.
  all(".pin", (e) => {
    e.classList.toggle("off", !ropes.includes(e.dataset.r));
    e.setAttribute("aria-pressed", e.dataset.r === S.sel);
  });
  // byG tells sort() how to put routes in order from easiest to hardest.
  const byG = (p, q) => G.indexOf(p[1]) - G.indexOf(q[1]),
    r = S.sel;
  // The panel beside the map: the selected rope, with all of its routes. Routes that
  // don't pass the filters are faded, not removed.
  $("panel").innerHTML =
    `<div class="nav"><div><h2>${esc(r)}</h2><span class="kind">${kind(r)}</span></div><button data-go="-1" aria-label="Previous line">‹</button><button data-go="1" aria-label="Next line">›</button></div>
<ul>${D.routes
      .filter((t) => t[0] === r)
      .sort(byG)
      .map(
        (t) =>
          `<li class="${ok(t) ? "" : "off"}">${dot(t[2])}${esc(colorName(t[2]))}<b>${esc(t[1])}</b></li>`,
      )
      .join(
        "",
      )}</ul>${NOTE[r] || !PINS[r] ? `<p class="note">${NOTE[r] || "This line is not on the floor plan."}</p>` : ""}`;
  // The List view. The ? and : choose between two layouts: one row per rope, or one
  // row per grade.
  $("rows").innerHTML =
    S.by === "rope"
      ? ropes
          .map(
            (r) =>
              `<div class="row ${r[0] === "A" ? "A" : "R"}"><div><button class="tag" data-r="${esc(r)}" aria-label="Show ${esc(r)} on the map">${esc(r)}</button><small>${kind(r)}</small></div><ul>${hit
                .filter((t) => t[0] === r)
                .sort(byG)
                .map((t) => `<li>${dot(t[2])}${esc(colorName(t[2]))} <b>${esc(t[1])}</b></li>`)
                .join("")}</ul></div>`,
          )
          .join("")
      : G.map((g) => {
          const h = hit
            .filter((t) => t[1] === g)
            .sort((p, q) => D.ropes.indexOf(p[0]) - D.ropes.indexOf(q[0]));
          return h.length
            ? `<div class="row"><div class="g">${esc(g)}<small>${pl(h.length)}</small></div><ul>${h.map((t) => `<li>${dot(t[2])}<b>${esc(t[0])}</b> ${esc(colorName(t[2]))}</li>`).join("")}</ul></div>`
            : "";
        }).join("");
  // Remember the filters for next time. Some browsers block storage, so try/catch
  // lets the page carry on without it.
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...S, lo: $("lo").value, hi: $("hi").value, cols: col ? [col] : [] }),
    );
  } catch {}
}

// Sets every filter back to "show everything". It doesn't redraw; the caller does that.
function clear() {
  $("lo").value = D.grades[0];
  $("hi").value = D.grades.at(-1);
  $("col").value = "";
  S.type = "";
}

// Picks the view from the web address: one ending in #list opens the list.
function route() {
  view = location.hash === "#list" ? "list" : "map";
  draw();
}

// ---------- 5. Starting up ----------

// Runs once, when the route data has arrived.
function start(d) {
  D = d;
  S.sel = D.ropes[0];
  // Fill the Easiest and Hardest menus with every grade.
  $("lo").innerHTML = $("hi").innerHTML = D.grades.map((g) => opt(g, g)).join("");
  // Fill the color menu with only the colors in use. A Set drops duplicates.
  // Colors we know come first, then any new code the gym has started using.
  const used = [...new Set(D.routes.map((t) => t[2]))],
    order = Object.keys(COLORS);
  $("col").innerHTML =
    opt("", "Any") +
    [...order.filter((c) => used.includes(c)), ...used.filter((c) => !COLORS[c])]
      .map((c) => opt(c, colorName(c)))
      .join("");
  // The date in the footer. Adding noon avoids time zones showing the day before.
  $("when").textContent =
    `Routes as posted on ${new Date(D.checked + "T12:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.`;
  clear();
  // Bring back the filters saved last time, checking each one, because a saved grade
  // or rope may no longer exist.
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) {
      for (const i of ["lo", "hi"]) if (D.grades.includes(s[i])) $(i).value = s[i];
      if (s.cols?.length === 1 && used.includes(s.cols[0])) $("col").value = s.cols[0];
      if (["", "A", "R"].includes(s.type)) S.type = s.type;
      if (s.by === "grade") S.by = "grade";
      if (D.ropes.includes(s.sel)) S.sel = s.sel;
    }
  } catch {}
  drawMap();
  route();
  // From here on, we tell the browser what to run when something happens.
  // "hashchange" is the end of the address changing, such as with the Back button.
  addEventListener("hashchange", route);
  $("f").addEventListener("change", draw);
  $("reset").addEventListener("click", () => {
    clear();
    draw();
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
  // Switches view, and updates the address so Back works and links can be shared.
  const go = (v) => {
    view = v;
    draw();
    if (location.hash !== "#" + v) location.hash = v;
  };
  $("views").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) go(b.dataset.v);
  });
  // Pins are small on a phone, so a tap anywhere on the floor picks the nearest one.
  $("floor").addEventListener("click", (e) => {
    // e.detail is 0 when the "click" came from the keyboard. Then we know the exact pin.
    let r = e.detail === 0 && e.target.dataset.r;
    if (!r) {
      // Otherwise measure from the tap to the center of each pin and keep the closest,
      // as long as it is within 60 pixels.
      let best = 1e9;
      all(".pin", (p) => {
        const q = p.getBoundingClientRect(),
          d = Math.hypot(q.x + q.width / 2 - e.clientX, q.y + q.height / 2 - e.clientY);
        if (d < best && d < 60) {
          best = d;
          r = p.dataset.r;
        }
      });
    }
    if (r) pick(r);
  });
  // Selects a rope. If the filters would hide it, clear them so it can be seen.
  function pick(r) {
    if (!r.startsWith(S.type)) S.type = "";
    S.sel = r;
    if (!D.routes.some((t) => t[0] === r && t[0].startsWith(S.type) && inRange(t))) clear();
    draw();
  }
  // Does this route pass the grade and color filters? This repeats part of ok() above.
  function inRange(t) {
    const G = D.grades,
      g = G.indexOf(t[1]),
      a = G.indexOf($("lo").value),
      b = G.indexOf($("hi").value),
      c = $("col").value;
    return g >= Math.min(a, b) && g <= Math.max(a, b) && (!c || c === t[2]);
  }
  // The < and > buttons beside the rope's name. data-go is -1 or 1.
  $("panel").addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (!b) return;
    const n = b.dataset.go,
      L = D.ropes.filter(
        (r) => r.startsWith(S.type) && D.routes.some((t) => t[0] === r && inRange(t)),
      );
    if (!L.length) return;
    // Move one step along. The % wraps around, so going past the last rope returns to
    // the first. The + in +n turns the text "1" into the number 1.
    S.sel = L[(L.indexOf(S.sel) + +n + L.length) % L.length];
    draw();
    document.querySelector(`[data-go="${n}"]`).focus();
  });
  // Tapping a rope's tag in the list opens that rope on the map.
  $("rows").addEventListener("click", (e) => {
    const b = e.target.closest(".tag");
    if (b) {
      S.sel = b.dataset.r;
      go("map");
      scrollTo(0, 0);
    }
  });
}

// ---------- 6. Load the data ----------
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
