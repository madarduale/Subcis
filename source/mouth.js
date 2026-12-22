// An animated drawing of the mouth, made for this app (no outside pictures).
// Side view: where each letter comes from (throat, tongue, lips, nose), with the tongue,
// lips and jaw moving to that place. Front view: the lips' shape for fatha, kasra and damma.
const NS = "http://www.w3.org/2000/svg";
const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
let uid = 0;
const rAF = (f) => (globalThis.requestAnimationFrame ? globalThis.requestAnimationFrame(f) : setTimeout(() => f(now()), 16));
const cAF = (id) => (globalThis.cancelAnimationFrame ? globalThis.cancelAnimationFrame(id) : clearTimeout(id));
const now = () => (globalThis.performance?.now ? performance.now() : Date.now());

// ---------- side view ----------
// Tongue: top line from the tip (0) to the root (6). Lips: front x and edge y. Jaw: how far it drops.
const REST = { t: [[57, 128], [67, 123], [83, 118], [104, 114], [127, 114], [147, 123], [153, 150]], jaw: 0, ufx: 34, uy: 119, lfx: 35, ly: 122 };
const P = (o) => ({ ...REST, ...o, t: REST.t.map((p, i) => (o.t && o.t[i] ? o.t[i] : p)) });
export const POSES = {
  rest: P({}),
  jawf: P({ jaw: 6, t: { 3: [104, 118], 4: [127, 118] } }),
  halq_deep: P({ jaw: 4, t: { 5: [150, 126] } }),
  halq_mid: P({ jaw: 4, t: { 5: [152, 124], 6: [157, 150] } }),
  halq_top: P({ jaw: 3, t: { 4: [130, 108], 5: [152, 118] } }),
  qaf: P({ t: { 3: [114, 108], 4: [138, 99], 5: [154, 110] } }),
  kaf: P({ t: { 2: [86, 112], 3: [110, 101], 4: [132, 96], 5: [150, 116] } }),
  mid: P({ t: { 1: [70, 116], 2: [85, 104], 3: [106, 94], 4: [127, 104] } }),
  dad: P({ t: { 1: [69, 113], 2: [84, 104], 3: [105, 100], 4: [127, 106] } }),
  lam: P({ t: { 0: [60, 105], 1: [68, 101], 2: [82, 110], 3: [104, 118], 4: [127, 117] } }),
  nun: P({ t: { 0: [60, 106], 1: [69, 102], 2: [83, 111], 3: [104, 118], 4: [127, 117] } }),
  ra: P({ t: { 0: [65, 102], 1: [72, 106], 2: [86, 114], 3: [104, 118], 4: [127, 117] } }),
  tdt: P({ t: { 0: [56, 107], 1: [63, 104], 2: [79, 112], 3: [104, 118], 4: [127, 117] } }),
  ssz: P({ jaw: 1, t: { 0: [54, 122], 1: [61, 112], 2: [78, 110], 3: [103, 116] } }),
  thz: P({ jaw: 3, t: { 0: [45, 119], 1: [56, 114], 2: [75, 116], 3: [103, 119] } }),
  fa: P({ lfx: 44, ly: 117 }),
  lips: P({ uy: 121, ly: 121, ufx: 33, lfx: 34 }),
  waw: P({ ufx: 27, lfx: 28, uy: 118, ly: 124, t: { 4: [130, 106], 5: [150, 118] } }),
  nose: P({ uy: 121, ly: 121 }),
};
// Where the glow goes for each place.
const SPOT = {
  jawf: [108, 110, 26], halq_deep: [171, 196, 9], halq_mid: [174, 168, 9], halq_top: [168, 136, 9], qaf: [148, 99, 8], kaf: [133, 94, 8],
  mid: [106, 92, 9], dad: [92, 109, 8], lam: [62, 104, 7], nun: [61, 106, 7], ra: [66, 102, 7], tdt: [56, 106, 6], ssz: [52, 121, 6],
  thz: [47, 117, 6], fa: [48, 118, 6], lips: [36, 121, 7], waw: [30, 121, 7], nose: [100, 80, 16],
};
const NASAL = new Set(["nose", "nun"]);
const heavyPose = (p) => ({ ...p, t: p.t.map(([x, y], i) => (i === 4 ? [x, y - 9] : i === 3 ? [x, y - 4] : i === 5 ? [x, y - 5] : [x, y])) });

// Smooth line through points (Catmull-Rom to Bezier).
function smooth(pts) {
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
function shapes(p) {
  const j = p.jaw;
  // the jaw moves the front of the tongue most and its root least
  const tw = [1, 1, 0.9, 0.7, 0.45, 0.25, 0.1];
  const t = p.t.map(([x, y], i) => [x, y + j * tw[i]]);
  const bottom = [[156, 178], [112, 168 + j * 0.6], [76, 154 + j], [64, 141 + j]];
  const tongue = smooth(t) + ` C158,160 160,172 ${bottom[0]}` + ` C140,176 126,${170 + j * 0.6} ${bottom[1]}` + ` C96,${166 + j} 84,${160 + j} ${bottom[2]}` + ` C70,${150 + j} 66,${146 + j} ${bottom[3]}` + ` C60,${136 + j} ${(t[0][0] - 1).toFixed(1)},${(t[0][1] + 8).toFixed(1)} ${t[0][0].toFixed(1)},${t[0][1].toFixed(1)}Z`;
  const head = `M240,0 L118,0 C92,2 74,14 70,32 C68,44 64,52 58,60 L33,81 C29,85 33,89 40,89 L50,91 C50,94 50,96 52,98 L56,${120 + j} C52,${136 + j} 44,${148 + j} 48,${162 + j} C52,${174 + j} 70,${180 + j} 92,${184 + j / 2} C104,186 114,190 118,196 L122,220 L240,220Z`;
  const tissue = `M60,96 C84,86 138,80 186,86 L196,220 L128,220 C124,204 110,${192 + j / 2} 88,${180 + j} C66,${172 + j} 60,${150 + j} 58,${126 + j}Z`;
  const airway = `M44,${(p.uy + p.ly + j) / 2 - 1} L52,117 L57,106 C70,98 92,92 112,91 C124,90 134,90 140,91 C148,93 154,97 158,103 L166,99 C172,96 178,95 184,97 L190,220 L158,220 C160,200 162,186 160,176 L150,174 L64,${150 + j} C58,${140 + j} 52,${130 + j} 46,${124 + j}Z`;
  const nasal = "M46,88 C60,78 96,70 132,70 C156,70 176,76 186,90 L184,96 C172,92 164,92 158,95 C146,88 120,86 96,88 C78,89 64,93 54,94Z";
  const velum = "M136,89 C146,91 154,95 159,102 C162,107 163,112 161,116 C158,117 156,115 154,110 C150,103 144,98 137,96Z";
  const ut = "M47,103 L55,103 L56,117 C54,119 50,119 48,118Z";
  const lt = `M49,${124 + j} L55,${124 + j} L56,${139 + j} L50,${139 + j}Z`;
  const ul = `M48,97 C41,97 ${p.ufx},103 ${p.ufx},${p.uy - 5} C${p.ufx},${p.uy} ${p.ufx + 6},${p.uy} 48,${p.uy - 1}Z`;
  const ly = p.ly + j;
  const ll = `M49,${ly + 1} C${p.lfx + 6},${ly} ${p.lfx},${ly} ${p.lfx},${ly + 5} C${p.lfx},${ly + 13} ${p.lfx + 7},${ly + 18} 49,${ly + 18}Z`;
  const epi = "M160,176 C166,170 170,166 168,160 C166,166 162,170 156,174Z";
  return { tongue, head, tissue, airway, nasal, velum, ut, lt, ul, ll, epi };
}
const mix = (a, b, k) => {
  const o = { t: a.t.map((p, i) => [p[0] + (b.t[i][0] - p[0]) * k, p[1] + (b.t[i][1] - p[1]) * k]) };
  for (const key of ["jaw", "ufx", "uy", "lfx", "ly"]) o[key] = a[key] + (b[key] - a[key]) * k;
  return o;
};
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

// Build one side-view drawing. Returns { el, show(place, {heavy}), say(place, ms), stop() }.
export function sideMouth({ label = "", small = false } = {}) {
  const id = "m" + ++uid;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "20 0 200 220"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label);
  svg.classList.add("mouth", "side"); if (small) svg.classList.add("small");
  svg.innerHTML = `<defs>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6d2b4"/><stop offset="1" stop-color="#d9a37f"/></linearGradient>
    <radialGradient id="${id}t" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#f0a0a4"/><stop offset=".55" stop-color="#d4606a"/><stop offset="1" stop-color="#9c3442"/></radialGradient>
    <linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a2433"/><stop offset="1" stop-color="#2c0f18"/></linearGradient>
    <linearGradient id="${id}l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c95c6a"/><stop offset="1" stop-color="#a34352"/></linearGradient>
    <radialGradient id="${id}g"><stop offset="0" stop-color="#ffe08a" stop-opacity=".95"/><stop offset=".6" stop-color="#f2b544" stop-opacity=".55"/><stop offset="1" stop-color="#f2b544" stop-opacity="0"/></radialGradient>
    <filter id="${id}f" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".25"/></filter>
  </defs>
  <path class="m-head" fill="url(#${id}s)"/>
  <path class="m-tissue" fill="#e8a39b"/>
  <path class="m-nasal" fill="#7a3a4a"/>
  <path class="m-air" fill="url(#${id}a)"/>
  <path class="m-velum" fill="#d97f86"/>
  <path class="m-epi" fill="#d97f86"/>
  <path class="m-tongue" fill="url(#${id}t)" stroke="#8e2f3d" stroke-width=".8" filter="url(#${id}f)"/>
  <path class="m-ut" fill="#fbfaf4" stroke="#d8d2c2" stroke-width=".6"/>
  <path class="m-lt" fill="#fbfaf4" stroke="#d8d2c2" stroke-width=".6"/>
  <path class="m-ul" fill="url(#${id}l)"/>
  <path class="m-ll" fill="url(#${id}l)"/>
  <ellipse class="m-noseglow" cx="112" cy="81" rx="60" ry="11" fill="url(#${id}g)" opacity="0"/>
  <circle class="m-spot" r="0" fill="url(#${id}g)"/>
  <circle class="m-dot" r="0" fill="#fff4c9" stroke="#c8963a" stroke-width="1.2"/>`;
  const q = (c) => svg.querySelector(c);
  const parts = { head: q(".m-head"), tissue: q(".m-tissue"), nasal: q(".m-nasal"), airway: q(".m-air"), velum: q(".m-velum"), epi: q(".m-epi"), tongue: q(".m-tongue"), ut: q(".m-ut"), lt: q(".m-lt"), ul: q(".m-ul"), ll: q(".m-ll") };
  let cur = POSES.rest, raf = 0, timers = [];
  const draw = (p) => { const s = shapes(p); for (const [k, el] of Object.entries(parts)) el.setAttribute("d", s[k]); };
  draw(cur);
  const setSpot = (place) => {
    const sp = SPOT[place]; const spot = q(".m-spot"), dot = q(".m-dot");
    if (!sp) { spot.setAttribute("r", 0); dot.setAttribute("r", 0); } else {
      spot.setAttribute("cx", sp[0]); spot.setAttribute("cy", sp[1]); spot.setAttribute("r", sp[2] * 2.2);
      dot.setAttribute("cx", sp[0]); dot.setAttribute("cy", sp[1]); dot.setAttribute("r", place === "jawf" || place === "nose" ? 0 : Math.max(2.5, sp[2] / 2.6));
    }
    q(".m-noseglow").setAttribute("opacity", NASAL.has(place) ? 1 : 0);
    svg.classList.toggle("glow", !!sp);
  };
  function moveTo(target, ms = 420) {
    cAF(raf);
    if (calm() || ms <= 0) { cur = target; draw(cur); return Promise.resolve(); }
    const from = cur, t0 = now();
    return new Promise((res) => {
      const step = (tt) => {
        const k = Math.min(1, (tt - t0) / ms); cur = mix(from, target, ease(k)); draw(cur);
        if (k < 1) raf = rAF(step); else res();
      };
      raf = rAF(step);
    });
  }
  const poseFor = (place, heavy) => { const p = POSES[place] || POSES.rest; return heavy ? heavyPose(p) : p; };
  function clear() { for (const x of timers) clearTimeout(x); timers = []; }
  return {
    el: svg,
    // Hold the mouth at a place (glow shows it)
    show(place, { heavy = false } = {}) { clear(); setSpot(place); return moveTo(poseFor(place, heavy)); },
    // Say it: move there, hold, and come back. Repeats `times`.
    say(place, { heavy = false, hold = 700, times = 2 } = {}) {
      clear(); setSpot(place);
      let n = 0;
      const once = async () => {
        await moveTo(poseFor(place, heavy), 380);
        timers.push(setTimeout(async () => { await moveTo(POSES.rest, 380); if (++n < times) timers.push(setTimeout(once, 280)); }, hold));
      };
      once();
    },
    stop() { clear(); cAF(raf); moveTo(POSES.rest, 300); },
  };
}

// ---------- front view: the lips ----------
const LIPS = {
  rest: { w: 58, h: 3, r: 0 },
  fatha: { w: 56, h: 24, r: 0 },
  kasra: { w: 70, h: 10, r: 0 },
  damma: { w: 30, h: 16, r: 1 },
  sukun: { w: 58, h: 6, r: 0 },
  closed: { w: 60, h: 0, r: 0 },
  long_a: { w: 58, h: 30, r: 0 },
  long_i: { w: 76, h: 9, r: 0 },
  long_u: { w: 26, h: 14, r: 1 },
};
function lipPaths({ w, h, r }) {
  const cx = 70, cy = 50, hw = w / 2, hh = h / 2;
  const lip = 7 + r * 3;  // thicker, pushed-out lips when rounded
  const ow = hw + 9 - r * 2, oh = hh + lip;
  // opening: a lens shape (pointed corners when spread, round when rounded)
  const k = 0.55 + r * 0.35;
  const open = `M${cx - hw},${cy} C${cx - hw * k},${cy - hh * 1.35} ${cx + hw * k},${cy - hh * 1.35} ${cx + hw},${cy} C${cx + hw * k},${cy + hh * 1.35} ${cx - hw * k},${cy + hh * 1.35} ${cx - hw},${cy}Z`;
  const upper = `M${cx - ow},${cy} C${cx - ow * 0.7},${cy - oh - 2} ${cx - 8},${cy - oh - 3} ${cx},${cy - oh + 1} C${cx + 8},${cy - oh - 3} ${cx + ow * 0.7},${cy - oh - 2} ${cx + ow},${cy} L${cx + hw},${cy} C${cx + hw * k},${cy - hh * 1.35} ${cx - hw * k},${cy - hh * 1.35} ${cx - hw},${cy}Z`;
  const lower = `M${cx - ow},${cy} C${cx - ow * 0.6},${cy + oh + 6} ${cx + ow * 0.6},${cy + oh + 6} ${cx + ow},${cy} L${cx + hw},${cy} C${cx + hw * k},${cy + hh * 1.35} ${cx - hw * k},${cy + hh * 1.35} ${cx - hw},${cy}Z`;
  return { open, upper, lower, teethY: cy - hh * 1.05 };
}
export function frontLips({ label = "", small = false } = {}) {
  const id = "f" + ++uid;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 140 100"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label);
  svg.classList.add("mouth", "front"); if (small) svg.classList.add("small");
  svg.innerHTML = `<defs>
    <radialGradient id="${id}k" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#f7d6b8"/><stop offset="1" stop-color="#d8a07c"/></radialGradient>
    <linearGradient id="${id}u" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b84a5a"/><stop offset="1" stop-color="#d9707e"/></linearGradient>
    <linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e07f8c"/><stop offset="1" stop-color="#a93e4f"/></linearGradient>
    <clipPath id="${id}c"><path class="f-clip"/></clipPath>
  </defs>
  <ellipse cx="70" cy="52" rx="66" ry="46" fill="url(#${id}k)"/>
  <path class="f-open" fill="#3b1220"/>
  <g clip-path="url(#${id}c)"><rect class="f-teeth" x="40" width="60" height="7" rx="2" fill="#fbfaf4"/><ellipse class="f-tng" cx="70" rx="22" ry="8" fill="#c9545f"/></g>
  <path class="f-up" fill="url(#${id}u)"/>
  <path class="f-low" fill="url(#${id}d)"/>
  <ellipse cx="62" cy="62" rx="9" ry="2.2" fill="#fff" opacity=".22" class="f-shine"/>`;
  const q = (c) => svg.querySelector(c);
  let cur = LIPS.rest, raf = 0, timers = [];
  const draw = (p) => {
    const s = lipPaths(p);
    q(".f-open").setAttribute("d", s.open); q(".f-clip").setAttribute("d", s.open);
    q(".f-up").setAttribute("d", s.upper); q(".f-low").setAttribute("d", s.lower);
    q(".f-teeth").setAttribute("y", s.teethY); q(".f-tng").setAttribute("cy", 50 + p.h / 2 + 3);
    q(".f-shine").setAttribute("cy", 50 + p.h / 2 + 10 + p.r * 3);
  };
  draw(cur);
  const mixL = (a, b, k) => ({ w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k, r: a.r + (b.r - a.r) * k });
  function moveTo(target, ms = 360) {
    cAF(raf);
    if (calm() || ms <= 0) { cur = target; draw(cur); return Promise.resolve(); }
    const from = cur, t0 = now();
    return new Promise((res) => { const step = (tt) => { const k = Math.min(1, (tt - t0) / ms); cur = mixL(from, target, ease(k)); draw(cur); if (k < 1) raf = rAF(step); else res(); }; raf = rAF(step); });
  }
  const clear = () => { for (const x of timers) clearTimeout(x); timers = []; };
  return {
    el: svg,
    show(shape) { clear(); return moveTo(LIPS[shape] || LIPS.rest); },
    say(shape, { hold = 650, times = 2 } = {}) {
      clear(); let n = 0;
      const once = async () => { await moveTo(LIPS[shape] || LIPS.rest); timers.push(setTimeout(async () => { await moveTo(LIPS.rest); if (++n < times) timers.push(setTimeout(once, 260)); }, hold)); };
      once();
    },
    stop() { clear(); cAF(raf); moveTo(LIPS.rest, 250); },
  };
}
// For tests: the shapes a pose draws
export const _shapes = shapes;
export const _lipPaths = lipPaths;
