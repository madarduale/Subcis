// Hifz: five tools for memorizing the Quran.
// 1. A daily plan: new portion (sabaq), recent review (sabqi) and older review (manzil).
// 2. A repeat loop: the reciter repeats each ayah, then joins them.
// 3. Word hints: the ayah fades step by step until it can be recited from memory.
// 4. A mistake notebook: every word missed in practice, kept to review.
// 5. A progress map: every surah, coloured by how much is memorized and how fresh it is.
import { celebrate, pop } from "./ui.js";
import { follow } from "./follow.js";
let stopFollow = () => {};

const AUDIO_BASE = "https://everyayah.com/data/";
const pad = (n) => String(n).padStart(3, "0");
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysSince = (k) => (k ? Math.round((new Date(dayKey() + "T12:00") - new Date(k + "T12:00")) / 864e5) : Infinity);

// h("div", { class: "x", onclick }, child, "text", ...)
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "text") e.textContent = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
}
const ar = (text, cls = "") => h("span", { class: cls, lang: "ar", dir: "rtl", text });

export function initHifz({ $, t, store, show, getQuran, getSurahs, surahName, practice, refreshPicker = () => {} }) {
  const S = () => getSurahs();
  const Q = () => getQuran();
  const count = (s) => S()[s - 1].c;
  const words = (s, a) => Q()[s - 1][a - 1].split(" ");
  const reciter = () => store.get("settings", {}).reciter || "Alafasy_128kbps";
  const url = (s, a) => `${AUDIO_BASE}${reciter()}/${pad(s)}${pad(a)}.mp3`;
  const refName = (s, a1, a2) => (a2 && a2 !== a1 ? t("hzRange", surahName(s), a1, a2) : t("hzOne", surahName(s), a1));

  // ---------- memorized ayahs, reviews and mistakes (all kept on this phone) ----------
  const memAll = () => store.get("hifzMem", {});
  const memStr = (s) => { const m = memAll()[s] || ""; return m.length === count(s) ? m : m.padEnd(count(s), "0").slice(0, count(s)); };
  const isMem = (s, a) => memStr(s)[a - 1] === "1";
  const memCount = (s) => { let n = 0; for (const ch of memStr(s)) if (ch === "1") n++; return n; };
  function setMem(s, a1, a2, on = true) {
    const all = memAll(), arr = memStr(s).split("");
    for (let a = a1; a <= a2; a++) arr[a - 1] = on ? "1" : "0";
    all[s] = arr.join(""); if (!all[s].includes("1")) delete all[s]; store.set("hifzMem", all);
  }
  const totalMem = () => { let n = 0; for (let s = 1; s <= 114; s++) n += memCount(s); return n; };
  const seenAll = () => store.get("hifzSeen", {});
  function touch(s) { const all = seenAll(); const x = all[s] || { n: 0 }; x.last = dayKey(); x.n++; all[s] = x; store.set("hifzSeen", all); }
  const notesAll = () => store.get("hifzNotes", {});
  const openNotes = (s) => Object.values(notesAll()).filter((x) => x.open > 0 && (!s || x.s === s)).length;

  // From the Quran practice: a word was missed, or said right.
  function noteAyah(s, a, missed, ws) {
    const all = notesAll(), now = dayKey(); let changed = false;
    for (const [k, label] of missed) {
      const key = `${s}:${a}:${k}`, x = all[key] || { s, a, w: k, word: ws[k - 1], n: 0, open: 0 };
      x.n++; x.open = Math.min(x.open + 1, 5); x.last = now; x.label = label; all[key] = x; changed = true;
    }
    for (let k = 1; k <= ws.length; k++) {
      const key = `${s}:${a}:${k}`;
      if (all[key] && !missed.has(k) && all[key].open > 0) { all[key].open--; all[key].fixed = now; changed = true; }
    }
    if (changed) store.set("hifzNotes", all);
  }

  // ---------- the daily plan ----------
  const plan = () => store.get("hifzPlan", null);
  const logAll = () => store.get("hifzLog", {});
  function saveLog(all) {
    const keys = Object.keys(all).sort(); while (keys.length > 90) delete all[keys.shift()];
    store.set("hifzLog", all);
  }
  function nextPos(p, s, a2) {
    if (a2 < count(s)) return { s, a: a2 + 1 };
    return p.dir === "back" ? { s: s - 1, a: 1 } : { s: s + 1, a: 1 };
  }
  // Ayahs to review in mushaf order, starting from a pointer, skipping what is already today's work.
  function takeManzil(from, n, skip) {
    const out = []; let s = from.s || 1, a = from.a || 1, taken = 0, looked = 0;
    const total = totalMem(); if (!total) return { ranges: [], next: from };
    while (taken < Math.min(n, total) && looked < 6236 + 2) {
      if (s > 114) { s = 1; a = 1; }
      if (a > count(s)) { s++; a = 1; continue; }
      looked++;
      if (isMem(s, a) && !skip.has(`${s}:${a}`)) {
        const last = out[out.length - 1];
        if (last && last[0] === s && last[2] === a - 1) last[2] = a; else out.push([s, a, a]);
        taken++;
      }
      a++;
    }
    return { ranges: out, next: { s, a } };
  }
  function today() {
    const p = plan(); if (!p) return null;
    const all = logAll(), k = dayKey();
    if (all[k]) return all[k];
    // sabaq: the next new portion, within one surah
    let sabaq = null;
    const { s, a } = p.pos;
    if (s >= 1 && s <= 114 && a <= count(s)) sabaq = [s, a, Math.min(count(s), a + p.daily - 1)];
    // sabqi: what was memorized in the last 7 days
    const sabqi = [];
    for (const [d, x] of Object.entries(all)) if (d !== k && daysSince(d) <= 7 && x.sabaq && x.done?.["sabaq:0"]) sabqi.push(x.sabaq);
    sabqi.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    // manzil: older memorized ayahs, a little each day, going round
    const skip = new Set();
    for (const [rs, r1, r2] of [...sabqi, ...(sabaq ? [sabaq] : [])]) for (let i = r1; i <= r2; i++) skip.add(`${rs}:${i}`);
    const m = takeManzil(p.mpos || { s: 1, a: 1 }, p.manzil, skip);
    all[k] = { sabaq, sabqi, manzil: m.ranges, mnext: m.next, done: {} };
    saveLog(all);
    return all[k];
  }
  const parts = (d) => [["sabaq", d.sabaq ? [d.sabaq] : []], ["sabqi", d.sabqi], ["manzil", d.manzil]];
  const partDone = (d, part) => { const list = part === "sabaq" ? (d.sabaq ? [d.sabaq] : []) : d[part]; return list.length > 0 && list.every((_, i) => d.done?.[`${part}:${i}`]); };
  function markDone(part, i, on = true) {
    const p = plan(), all = logAll(), k = dayKey(), d = all[k]; if (!p || !d) return;
    const id = `${part}:${i}`; if (!!d.done[id] === on) return;
    d.done[id] = on;
    const r = part === "sabaq" ? d.sabaq : d[part][i];
    if (on) touch(r[0]);
    if (part === "sabaq" && on) { setMem(r[0], r[1], r[2]); p.pos = nextPos(p, r[0], r[2]); }
    if (part === "manzil" && partDone(d, "manzil")) p.mpos = d.mnext;
    all[k] = d; saveLog(all); store.set("hifzPlan", p);
    if (["sabaq", "sabqi", "manzil"].every((x) => { const L = x === "sabaq" ? (d.sabaq ? [d.sabaq] : []) : d[x]; return !L.length || partDone(d, x); })) { celebrate(); }
  }
  function planStreak() {
    const all = logAll(); let n = 0;
    for (let i = 0; i < 400; i++) {
      const d = new Date(); d.setDate(d.getDate() - i); const x = all[dayKey(d)];
      const full = x && ["sabaq", "sabqi", "manzil"].every((p) => { const L = p === "sabaq" ? (x.sabaq ? [x.sabaq] : []) : x[p]; return !L.length || partDone(x, p); }) && (x.sabaq || x.sabqi.length || x.manzil.length);
      if (full) n++; else if (i > 0) break;
    }
    return n;
  }
  // When a Quran practice ends without stopping early, it ticks off the plan's parts it covered.
  function onSession(set) {
    const d = plan() && logAll()[dayKey()]; if (!d || !set) return;
    touch(set.surah);
    for (const [part, list] of parts(d)) list.forEach((r, i) => { if (r[0] === set.surah && set.from <= r[1] && set.to >= r[2]) markDone(part, i); });
  }

  // ---------- views ----------
  const views = ["hzHome", "hzPlanView", "hzLoopView", "hzHintsView", "hzNotesView", "hzMapView"];
  function view(id) { stopLoop(); if (mapSel) closeSheet(); for (const v of views) $(v).classList.toggle("hidden", v !== id); show("hifz"); window.scrollTo?.(0, 0); }

  // Home: memorized so far, today's plan and the five tools.
  function renderHome() {
    view("hzHome");
    const n = totalMem(), pct = (n / 6236) * 100;
    $("hzRingVal").style.strokeDashoffset = String(251.3 * (1 - pct / 100));
    $("hzRingPct").textContent = pct < 10 && pct > 0 ? pct.toFixed(1) + "%" : Math.round(pct) + "%";
    const juz = (n / 6236) * 30;
    $("hzSummary").textContent = !n ? t("hzMemNone") : juz < 0.1 ? t("hzMemSum0", n) : t("hzMemSum", n, juz.toFixed(1));
    const st = planStreak(); $("hzStreak").textContent = st > 1 ? t("hzStreak", st) : "";
    renderToday($("hzToday"));
    const no = openNotes();
    $("hzNotesBadge").textContent = no ? String(no) : ""; $("hzNotesBadge").classList.toggle("hidden", !no);
  }
  function renderToday(box) {
    const p = plan(); box.replaceChildren();
    if (!p) {
      box.append(h("h3", { text: t("hzTodayTitle") }), h("p", { class: "hint", text: t("hzNoPlan") }),
        h("button", { class: "big primary ic ic-calendar", text: t("hzMakePlan"), onclick: openPlanSetup }));
      return;
    }
    const d = today();
    box.append(h("div", { class: "hzTodayHead" }, h("h3", { text: t("hzTodayTitle") }), h("button", { class: "link ic ic-edit", text: t("hzEditPlan"), onclick: openPlanSetup })));
    if (!d.sabaq && !d.sabqi.length && !d.manzil.length) box.append(h("p", { class: "hint", text: t("hzPlanFinished") }));
    for (const [part, list] of parts(d)) {
      if (!list.length) { if (part === "sabaq") box.append(h("div", { class: "hzPart sabaq" }, h("div", { class: "hzPartHead" }, h("span", { class: "hzDot" }), h("b", { text: t("hzSabaq") })), h("p", { class: "hint small", text: t("hzSabaqDone") }))); continue; }
      const done = partDone(d, part);
      const card = h("div", { class: `hzPart ${part}${done ? " done" : ""}` },
        h("div", { class: "hzPartHead" }, h("span", { class: "hzDot" }), h("b", { text: t("hz_" + part) }), h("span", { class: "hzPartSub", text: t("hz_" + part + "Sub") })));
      list.forEach((r, i) => {
        const ok = !!d.done?.[`${part}:${i}`];
        card.append(h("div", { class: "hzRange" + (ok ? " ok" : "") },
          h("button", { class: "hzCheck", "aria-label": t("hzMarkDone"), onclick: () => { markDone(part, i, !ok); renderHome(); } }, ok ? "✓" : ""),
          h("span", { class: "hzRangeTxt", text: refName(...r) }),
          h("span", { class: "hzRangeBtns" },
            h("button", { class: "ic ic-mic", title: t("hzPractise"), onclick: () => practice(r[0], r[1], r[2]) }, t("hzPractise")),
            part === "sabaq" ? h("button", { class: "ic ic-auto", onclick: () => openLoop(r) }, t("hzLoopShort")) : null)));
      });
      box.append(card);
    }
  }

  // Plan setup
  function openPlanSetup() {
    view("hzPlanView");
    const p = plan() || { pos: { s: 78, a: 1 }, dir: "fwd", daily: 5, manzil: 20 };
    fillSurahSelect($("hzPlanSurah"), p.pos.s >= 1 && p.pos.s <= 114 ? p.pos.s : 1);
    $("hzPlanAyah").value = p.pos.a; $("hzPlanAyah").max = count(+$("hzPlanSurah").value);
    $(p.dir === "back" ? "hzDirBack" : "hzDirFwd").checked = true;
    $("hzPlanDaily").value = p.daily; $("hzPlanManzil").value = p.manzil;
  }
  function savePlan() {
    const s = +$("hzPlanSurah").value, a = Math.min(count(s), Math.max(1, +$("hzPlanAyah").value || 1));
    const old = plan();
    const p = { pos: { s, a }, dir: $("hzDirBack").checked ? "back" : "fwd", daily: Math.min(100, Math.max(1, +$("hzPlanDaily").value || 5)), manzil: Math.min(600, Math.max(0, +$("hzPlanManzil").value || 0)), mpos: old?.mpos || { s: 1, a: 1 } };
    store.set("hifzPlan", p);
    const all = logAll(); const k = dayKey(); if (all[k] && !Object.values(all[k].done || {}).some(Boolean)) { delete all[k]; saveLog(all); }
    renderHome();
  }

  // ---------- repeat loop ----------
  const audio = typeof Audio !== "undefined" ? new Audio() : null;
  let loop = null, wake = null;
  function fillSurahSelect(sel, v) {
    sel.replaceChildren(...S().map((x, i) => h("option", { value: i + 1, text: `${i + 1}. ${surahName(i + 1)}` })));
    sel.value = v; refreshPicker();
  }
  function syncRange(sel, from, to, a1 = 1, a2) {
    const c = count(+sel.value); for (const x of [from, to]) x.max = c;
    from.value = Math.min(c, Math.max(1, a1)); to.value = Math.min(c, Math.max(+from.value, a2 ?? c));
  }
  function openLoop(r) {
    view("hzLoopView");
    const last = r || store.get("hzLoopLast", null) || [1, 1, 7];
    fillSurahSelect($("hzLoopSurah"), last[0]); syncRange($("hzLoopSurah"), $("hzLoopFrom"), $("hzLoopTo"), last[1], last[2]);
    renderLoopIdle();
  }
  function renderLoopIdle() {
    const s = +$("hzLoopSurah").value, a = +$("hzLoopFrom").value;
    $("hzLoopRef").textContent = refName(s, a, +$("hzLoopTo").value);
    $("hzLoopText").textContent = words(s, a).join(" ");
    $("hzLoopStep").textContent = ""; $("hzLoopBar").style.width = "0%";
    loopButtons();
  }
  function buildQueue(s, from, to, n, join, j) {
    const q = [];
    for (let a = from; a <= to; a++) {
      for (let r = 1; r <= n; r++) q.push({ a, label: t("hzRep", a, r, n) });
      if (join && a > from) for (let r = 1; r <= j; r++) for (let b = from; b <= a; b++) q.push({ a: b, label: t("hzJoin", from, a, r, j), join: true });
    }
    return q;
  }
  function keepAwake(on) {
    if (on && !wake && navigator.wakeLock?.request) navigator.wakeLock.request("screen").then((w) => { wake = w; if (!loop) { w.release?.(); wake = null; } }).catch(() => {});
    if (!on && wake) { try { wake.release?.(); } catch {} wake = null; }
  }
  function startLoop() {
    const s = +$("hzLoopSurah").value, from = +$("hzLoopFrom").value, to = Math.max(from, +$("hzLoopTo").value);
    const n = Math.min(20, Math.max(1, +$("hzLoopN").value || 5)), j = Math.min(10, Math.max(1, +$("hzLoopJ").value || 2));
    store.set("hzLoopLast", [s, from, to]); store.set("hzLoopOpts", { n, j, join: $("hzLoopJoin").checked, rate: $("hzLoopRate").value });
    loop = { s, q: buildQueue(s, from, to, n, $("hzLoopJoin").checked, j), i: 0, paused: false };
    loopButtons(); keepAwake(true); playStep();
  }
  function playStep() {
    if (!loop) return;
    if (loop.i >= loop.q.length) { const s = loop.s; stopLoop(); touch(s); $("hzLoopStep").textContent = t("hzLoopDone"); celebrate(14); return; }
    const st = loop.q[loop.i];
    $("hzLoopRef").textContent = refName(loop.s, st.a);
    stopFollow();
    $("hzLoopText").replaceChildren(...words(loop.s, st.a).flatMap((w, k) => [k ? " " : null, h("span", { class: "w", text: w })]).filter(Boolean));
    $("hzLoopStep").textContent = st.label; $("hzLoopStep").classList.toggle("join", !!st.join);
    $("hzLoopBar").style.width = ((loop.i + 1) / loop.q.length) * 100 + "%";
    pop($("hzLoopCard"), "glow2");
    if (!audio) return;
    audio.src = url(loop.s, st.a); audio.playbackRate = +$("hzLoopRate").value || 1;
    stopFollow = follow(audio, reciter(), loop.s, st.a, () => [...$("hzLoopText").querySelectorAll(".w")]);
    audio.play?.().catch(() => { if (!loop) return; loop.paused = true; keepAwake(false); loopButtons(); $("hzLoopStep").textContent = t("hzAudioFail"); });
  }
  audio?.addEventListener?.("ended", () => { stopFollow(); if (!loop) return; loop.i++; if (!loop.paused) setTimeout(() => { if (loop && !loop.paused) playStep(); }, 350); });
  // start, pause, resume, restart and finish
  function loopButtons() {
    const run = !!loop;
    $("hzLoopGo").classList.toggle("hidden", run); $("hzLoopRun").classList.toggle("hidden", !run);
    $("hzLoopCard").classList.toggle("paused", !!loop?.paused);
    if (run) { const b = $("hzLoopPause"); b.textContent = t(loop.paused ? "hzResume" : "hzPause"); b.classList.toggle("ic-pause", !loop.paused); b.classList.toggle("ic-play", loop.paused); }
    for (const id of ["hzLoopSurah", "hzLoopFrom", "hzLoopTo", "hzLoopN", "hzLoopJ", "hzLoopJoin"]) $(id).disabled = run;
  }
  function pauseLoop() {
    if (!loop) return;
    if (!loop.paused) { loop.paused = true; try { audio?.pause(); } catch {} keepAwake(false); $("hzLoopStep").textContent = t("hzPaused", loop.q[loop.i]?.label || ""); }
    else {
      loop.paused = false; keepAwake(true);
      const st = loop.q[loop.i];
      if (audio && st && audio.src && audio.src.endsWith(`${pad(loop.s)}${pad(st.a)}.mp3`) && !audio.ended && audio.currentTime > 0) {
        $("hzLoopStep").textContent = st.label; audio.playbackRate = +$("hzLoopRate").value || 1;
        audio.play?.().catch(() => { $("hzLoopStep").textContent = t("hzAudioFail"); pauseLoop(); });
      } else playStep();
    }
    loopButtons();
  }
  function restartLoop() { if (!loop) return; try { audio?.pause(); } catch {} loop.i = 0; loop.paused = false; keepAwake(true); loopButtons(); playStep(); }
  audio?.addEventListener?.("error", () => { if (loop && !loop.paused) { loop.paused = true; keepAwake(false); loopButtons(); $("hzLoopStep").textContent = t("hzAudioFail"); } });
  function stopLoop(reset = true) {
    if (!loop) return; loop = null; stopFollow(); try { audio?.pause(); } catch {} keepAwake(false);
    loopButtons();
    if (!reset) return;
  }

  // ---------- word hints ----------
  let hint = null; // { s, a, from, to, lvl }
  const firstLetter = (w) => { const m = w.match(/^[\u0621-\u064A\u0671-\u06D3][\u064B-\u065F\u0670\u06D6-\u06ED]*/); return (m ? m[0] : w.slice(0, 1)) + "…"; };
  function openHints(r) {
    view("hzHintsView");
    const last = r || store.get("hzHintLast", null) || [1, 1, 7];
    fillSurahSelect($("hzHintSurah"), last[0]); syncRange($("hzHintSurah"), $("hzHintFrom"), $("hzHintTo"), last[1], last[2]);
    hint = { s: last[0], from: +$("hzHintFrom").value, to: +$("hzHintTo").value, a: +$("hzHintFrom").value, lvl: store.get("hzHintLvl", 1) };
    renderHint();
  }
  function hintRange() {
    hint.s = +$("hzHintSurah").value; hint.from = +$("hzHintFrom").value; hint.to = Math.max(hint.from, +$("hzHintTo").value); hint.a = hint.from;
    store.set("hzHintLast", [hint.s, hint.from, hint.to]); renderHint();
  }
  function renderHint() {
    const { s, a, lvl } = hint, ws = words(s, a);
    $("hzHintRef").textContent = refName(s, a) + " · " + t("hzOf", a - hint.from + 1, hint.to - hint.from + 1);
    const box = $("hzHintText"); box.replaceChildren();
    ws.forEach((w, k) => {
      const hide = lvl === 4 || (lvl === 1 && k % 3 === 2) || (lvl === 2 && k % 2 === 1);
      const sp = h("span", { class: "hw" + (hide ? " hid" : lvl === 3 ? " fl" : "") }, hide ? "‏" + "ـ".repeat(Math.min(6, Math.max(2, w.length - 2))) : lvl === 3 ? firstLetter(w) : w);
      if (hide || lvl === 3) sp.addEventListener("click", () => { sp.textContent = w; sp.classList.add("shown"); setTimeout(() => { if (sp.isConnected) { sp.textContent = hide ? "‏" + "ـ".repeat(Math.min(6, Math.max(2, w.length - 2))) : firstLetter(w); sp.classList.remove("shown"); } }, 2200); });
      box.append(sp, " ");
    });
    for (let L = 0; L <= 4; L++) $("hzLvl" + L).classList.toggle("on", L === lvl);
    $("hzHintPrev").disabled = a <= hint.from; $("hzHintNext").disabled = a >= hint.to;
    $("hzHintLvlName").textContent = t("hzLvl" + lvl);
  }

  // ---------- mistake notebook ----------
  let noteFilter = "open";
  function openNotesView() { view("hzNotesView"); renderNotes(); }
  function renderNotes() {
    const all = Object.entries(notesAll()).map(([k, x]) => ({ k, ...x }));
    const list = all.filter((x) => (noteFilter === "open" ? x.open > 0 : noteFilter === "fixed" ? x.open === 0 : true))
      .sort((x, y) => x.s - y.s || x.a - y.a || x.w - y.w);
    for (const f of ["open", "fixed", "all"]) $("hzNf_" + f).classList.toggle("on", f === noteFilter);
    $("hzNf_open").textContent = t("hzNfOpen", all.filter((x) => x.open > 0).length);
    $("hzNf_fixed").textContent = t("hzNfFixed", all.filter((x) => x.open === 0).length);
    const box = $("hzNotesList"); box.replaceChildren();
    if (!list.length) { box.append(h("p", { class: "azEmpty", text: t(all.length ? "hzNotesNoneHere" : "hzNotesNone") })); return; }
    // one card per ayah, with all its missed words marked
    const byAyah = new Map();
    for (const x of list) { const k = `${x.s}:${x.a}`; if (!byAyah.has(k)) byAyah.set(k, []); byAyah.get(k).push(x); }
    let lastS = 0;
    for (const [, xs] of byAyah) {
      const { s, a } = xs[0];
      if (s !== lastS) { box.append(h("div", { class: "azSec", text: `${s}. ${surahName(s)}` })); lastS = s; }
      const ws = words(s, a), marks = new Map(xs.map((x) => [x.w, x]));
      const text = h("p", { class: "hzNoteAyah", lang: "ar", dir: "rtl" });
      ws.forEach((w, k) => { const m = marks.get(k + 1); text.append(h("span", { class: m ? (m.open > 0 ? "miss" : "fixedw") : "" }, w), " "); });
      const tags = h("div", { class: "hzNoteTags" }, xs.map((x) => h("span", { class: "hzTag" + (x.open > 0 ? "" : " ok") }, ar(x.word, "w"), ` ${x.label || ""} · ${t("hzMissedN", x.n)}${x.open === 0 ? " · " + t("hzFixed") : ""}`)));
      box.append(h("article", { class: "hzNote" },
        h("div", { class: "hzNoteHead" }, h("b", { text: t("hzAyahN", a) }), h("span", { class: "hint small", text: t("hzLast", xs.reduce((m, x) => (x.last > m ? x.last : m), "")) })),
        text, tags,
        h("div", { class: "hzNoteBtns" },
          h("button", { class: "primary ic ic-mic", onclick: () => practice(s, a, a) }, t("hzPractise")),
          h("button", { class: "ic ic-headphones", onclick: () => { if (audio) { stopLoop(); audio.src = url(s, a); audio.playbackRate = 1; audio.play?.().catch(() => {}); } } }, t("simListen")),
          h("button", { class: "ic ic-eye", onclick: () => openHints([s, a, a]) }, t("hzHintsShort")),
          h("button", { class: "ic ic-trash dangerLink", onclick: () => { const all2 = notesAll(); for (const x of xs) delete all2[x.k]; store.set("hifzNotes", all2); renderNotes(); } }, t("hzRemove")))));
    }
  }

  // ---------- progress map ----------
  let mapSel = null;
  function status(s) {
    const m = memCount(s), c = count(s), last = seenAll()[s]?.last, ds = daysSince(last);
    if (!m) return "none";
    if (m < c) return "part";
    return ds <= 7 ? "fresh" : ds <= 30 ? "due" : "old";
  }
  function openMap() { view("hzMapView"); renderMap(); }
  function renderMap() {
    const n = totalMem();
    $("hzMapSum").textContent = t("hzMapSum", n, ((n / 6236) * 100).toFixed(1), [...Array(114).keys()].filter((i) => memCount(i + 1) === count(i + 1)).length);
    const grid = $("hzMapGrid"); grid.replaceChildren();
    for (let s = 1; s <= 114; s++) {
      const m = memCount(s), c = count(s), st = status(s), no = openNotes(s);
      const tile = h("button", { class: `hzTile ${st}${mapSel === s ? " sel" : ""}`, title: surahName(s), onclick: () => { mapSel = mapSel === s ? null : s; renderMap(); } },
        h("span", { class: "hzTileN", text: String(s) }), ar(S()[s - 1].n, "hzTileAr"),
        h("span", { class: "hzTileBar" }, h("span", { style: `width:${(m / c) * 100}%` })),
        no ? h("span", { class: "hzTileDot", title: t("hzNfOpen", no) }) : null);
      grid.append(tile);
    }
    renderSheet();
  }
  function closeSheet() { mapSel = null; $("hzSheet").classList.add("hidden"); document.body.classList.remove("pkOpen"); for (const x of $("hzMapGrid").querySelectorAll(".sel")) x.classList.remove("sel"); }
  function renderSheet() {
    const det = $("hzMapDetail"); det.replaceChildren();
    if (!mapSel) { $("hzSheet").classList.add("hidden"); document.body.classList.remove("pkOpen"); return; }
    $("hzSheet").classList.remove("hidden"); document.body.classList.add("pkOpen");
    const s = mapSel, m = memCount(s), c = count(s), last = seenAll()[s]?.last;
    det.append(
      h("div", { class: "hzDetHead" }, ar(S()[s - 1].n, "pkAr"), h("b", { text: `${s}. ${surahName(s)}` })),
      h("p", { class: "hint", text: t("hzDet", m, c, last ? t("hzDaysAgo", daysSince(last)) : t("hzNever"), openNotes(s)) }),
      h("div", { class: "hzNoteBtns" },
        h("button", { class: "primary ic ic-mic", onclick: () => { closeSheet(); practice(s, 1, c); } }, t("hzPractise")),
        h("button", { class: "ic ic-auto", onclick: () => { closeSheet(); openLoop([s, 1, Math.min(c, 7)]); } }, t("hzLoopShort")),
        h("button", { class: "ic ic-eye", onclick: () => { closeSheet(); openHints([s, 1, c]); } }, t("hzHintsShort")),
        m < c ? h("button", { class: "ic ic-check", onclick: () => { setMem(s, 1, c, true); if (!seenAll()[s]) touch(s); renderMap(); } }, t("hzMarkMem")) : null,
        m ? h("button", { class: "ic ic-check", onclick: () => { touch(s); renderMap(); } }, t("hzMarkReviewed")) : null,
        m ? h("button", { class: "ic ic-trash dangerLink", onclick: () => { if (window.confirm(t("hzClearQ", surahName(s)))) { setMem(s, 1, c, false); renderMap(); } } }, t("hzClear")) : null));
  }

  // ---------- wiring ----------
  $("hzOpenPlan").addEventListener("click", openPlanSetup);
  $("hzOpenLoop").addEventListener("click", () => { const d = plan() && today(); openLoop(d?.sabaq || null); });
  $("hzOpenHints").addEventListener("click", () => { const d = plan() && today(); openHints(d?.sabaq || null); });
  $("hzOpenNotes").addEventListener("click", openNotesView);
  $("hzOpenMap").addEventListener("click", openMap);
  $("hzSheetBg").addEventListener("click", closeSheet); $("hzSheetClose").addEventListener("click", closeSheet);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("hzSheet").classList.contains("hidden")) closeSheet(); });
  for (const id of ["hzBack1", "hzBack2", "hzBack3", "hzBack4", "hzBack5"]) $(id).addEventListener("click", renderHome);
  $("hzPlanSave").addEventListener("click", savePlan);
  $("hzPlanSurah").addEventListener("change", () => { $("hzPlanAyah").max = count(+$("hzPlanSurah").value); $("hzPlanAyah").value = 1; });
  $("hzLoopSurah").addEventListener("change", () => { stopLoop(); syncRange($("hzLoopSurah"), $("hzLoopFrom"), $("hzLoopTo")); renderLoopIdle(); });
  for (const id of ["hzLoopFrom", "hzLoopTo"]) $(id).addEventListener("change", () => { stopLoop(); const c = count(+$("hzLoopSurah").value); $("hzLoopFrom").value = Math.min(c, Math.max(1, +$("hzLoopFrom").value || 1)); $("hzLoopTo").value = Math.min(c, Math.max(+$("hzLoopFrom").value, +$("hzLoopTo").value || 1)); renderLoopIdle(); });
  $("hzLoopGo").addEventListener("click", () => { if (!loop) startLoop(); });
  $("hzLoopPause").addEventListener("click", pauseLoop);
  $("hzLoopRestart").addEventListener("click", restartLoop);
  $("hzLoopFinish").addEventListener("click", () => { stopLoop(); renderLoopIdle(); });
  const lo = store.get("hzLoopOpts", null);
  if (lo) { $("hzLoopN").value = lo.n; $("hzLoopJ").value = lo.j; $("hzLoopJoin").checked = lo.join; $("hzLoopRate").value = lo.rate; }
  $("hzHintSurah").addEventListener("change", () => { syncRange($("hzHintSurah"), $("hzHintFrom"), $("hzHintTo")); hintRange(); });
  for (const id of ["hzHintFrom", "hzHintTo"]) $(id).addEventListener("change", () => { const c = count(+$("hzHintSurah").value); $("hzHintFrom").value = Math.min(c, Math.max(1, +$("hzHintFrom").value || 1)); $("hzHintTo").value = Math.min(c, Math.max(+$("hzHintFrom").value, +$("hzHintTo").value || 1)); hintRange(); });
  for (let L = 0; L <= 4; L++) $("hzLvl" + L).addEventListener("click", () => { hint.lvl = L; store.set("hzHintLvl", L); renderHint(); });
  $("hzHintPrev").addEventListener("click", () => { if (hint.a > hint.from) { hint.a--; renderHint(); } });
  $("hzHintNext").addEventListener("click", () => { if (hint.a < hint.to) { hint.a++; renderHint(); } });
  $("hzHintEasier").addEventListener("click", () => { hint.lvl = Math.max(0, hint.lvl - 1); store.set("hzHintLvl", hint.lvl); renderHint(); });
  $("hzHintHarder").addEventListener("click", () => { hint.lvl = Math.min(4, hint.lvl + 1); store.set("hzHintLvl", hint.lvl); renderHint(); });
  $("hzHintRecite").addEventListener("click", () => practice(hint.s, hint.a, hint.a));
  for (const f of ["open", "fixed", "all"]) $("hzNf_" + f).addEventListener("click", () => { noteFilter = f; renderNotes(); });

  return {
    open() { renderHome(); },
    close() { stopLoop(); if (mapSel) closeSheet(); },
    stats() { return { mem: totalMem(), open: openNotes() }; },
    info() {
      const p = plan(); if (!p) return null;
      const d = today(); const all = parts(d).every(([part, list]) => !list.length || partDone(d, part));
      return { sabaq: d.sabaq ? refName(...d.sabaq) : null, doneDate: all ? dayKey() : null };
    },
    refresh() {
      if ($("hifz").classList.contains("hidden")) return;
      if (!$("hzHome").classList.contains("hidden")) renderHome();
      else if (!$("hzNotesView").classList.contains("hidden")) renderNotes();
      else if (!$("hzMapView").classList.contains("hidden")) renderMap();
      else if (!$("hzHintsView").classList.contains("hidden")) renderHint();
      else if (!$("hzLoopView").classList.contains("hidden") && !loop) renderLoopIdle();
    },
    noteAyah, onSession,
    _test: { today, markDone, plan, memCount, totalMem, buildQueue, notesAll },
  };
}
