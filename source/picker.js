// A nicer way to choose a surah, a juz or the whole Quran: a card that opens a sheet with a search box
// and rich rows (number in a star, both names, Makkah or Madinah, ayah count). The real <select> stays,
// hidden, so the rest of the app keeps reading its value and its change event.
import JUZ from "./juz.json";

const norm = (s) => s.replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, "").replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase();
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function initPicker({ $, t, getSurahs, getQuran, getLang }) {
  const attached = [];
  const surahEn = (s) => getSurahs()[s - 1].en;
  const surahAr = (s) => getSurahs()[s - 1].n;
  const juzWords = (j) => { const [s, a] = JUZ[j - 1]; const q = getQuran(); return q ? q[s - 1][a - 1].split(" ").slice(0, 3).join(" ") : ""; };

  const badge = (n, cls = "") => { const b = el("span", "pkBadge " + cls); b.append(el("span", "", String(n))); return b; };
  function place(s) {
    const m = getSurahs()[s - 1].m;
    const p = el("span", "pkPlace " + (m ? "mk" : "md"), t(m ? "makki" : "madani"));
    return p;
  }
  function surahFace(s, withMeta = true) {
    const f = el("span", "pkFace");
    const names = el("span", "pkNames");
    const ar = el("span", "pkAr", surahAr(s)); ar.lang = "ar"; ar.dir = "rtl";
    names.append(ar, el("span", "pkEn", getLang() === "ar" ? "" : surahEn(s)));
    f.append(badge(s), names);
    if (withMeta) { const meta = el("span", "pkMeta"); meta.append(place(s), el("span", "pkCount", t("ayahsN", getSurahs()[s - 1].c))); f.append(meta); }
    return f;
  }
  function juzFace(j) {
    const f = el("span", "pkFace");
    const names = el("span", "pkNames");
    const ar = el("span", "pkAr", juzWords(j)); ar.lang = "ar"; ar.dir = "rtl";
    const [s, a] = JUZ[j - 1];
    names.append(el("span", "pkTitle", t("simJuz", j)), ar);
    const meta = el("span", "pkMeta"); meta.append(el("span", "pkCount", `${getLang() === "ar" ? surahAr(s) : surahEn(s)} ${a}`));
    f.append(badge(j, "juz"), names, meta);
    return f;
  }
  function allFace() {
    const f = el("span", "pkFace");
    const b = el("span", "pkBadge all"); b.append(el("span", "pkBook"));
    const names = el("span", "pkNames"); names.append(el("span", "pkTitle", t("simAll")), el("span", "pkEn", t("allQuranSub")));
    f.append(b, names); return f;
  }
  const faceFor = (v) => (v === "all" ? allFace() : v[0] === "j" ? juzFace(+v.slice(1)) : surahFace(+(v[0] === "s" ? v.slice(1) : v)));

  // ---- the sheet ----
  const sheet = el("div", "pkSheet hidden"); sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
  const back = el("div", "pkBackdrop"); const panel = el("div", "pkPanel");
  const head = el("div", "pkHead"); const title = el("h2", "pkTitleH"); const close = el("button", "pkClose", "✕"); close.setAttribute("aria-label", "Close");
  head.append(title, close);
  const search = el("input", "pkSearch"); search.type = "search";
  const tabs = el("div", "pkTabs"); const body = el("div", "pkBody");
  panel.append(head, search, tabs, body); sheet.append(back, panel); document.body.append(sheet);
  let cur = null, mode = "surahs";
  const shut = () => { sheet.classList.add("hidden"); document.body.classList.remove("pkOpen"); cur = null; };
  back.addEventListener("click", shut); close.addEventListener("click", shut);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && cur) shut(); });

  function choose(v) {
    const s = cur.select; shut();
    if (s.value !== v) { s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); }
    refresh();
  }
  function row(v, face, on) {
    const b = el("button", "pkRow" + (on ? " on" : "")); b.append(face); b.addEventListener("click", () => choose(v)); return b;
  }
  function renderBody() {
    const q = norm(search.value.trim()), out = [], v = cur.select.value;
    const surahMatch = (s) => !q || String(s) === q || norm(surahEn(s)).includes(q) || norm(surahAr(s)).includes(q);
    if (cur.kind === "scope" && mode === "juz") {
      const grid = el("div", "pkGrid");
      for (let j = 1; j <= 30; j++) if (!q || String(j) === q || norm(juzWords(j)).includes(q)) grid.append(row("j" + j, juzFace(j), v === "j" + j));
      out.push(grid);
    } else {
      if (cur.kind === "scope" && !q) out.push(row("all", allFace(), v === "all"));
      for (let s = 1; s <= 114; s++) if (surahMatch(s)) out.push(row(cur.kind === "scope" ? "s" + s : String(s), surahFace(s), v === (cur.kind === "scope" ? "s" + s : String(s))));
    }
    if (!out.length) out.push(el("p", "azEmpty", t("azNoMatch")));
    body.replaceChildren(...out);
  }
  function renderTabs() {
    tabs.replaceChildren();
    tabs.classList.toggle("hidden", cur.kind !== "scope");
    if (cur.kind !== "scope") return;
    for (const [m, label] of [["surahs", t("simSurahs")], ["juz", t("simJuzs")]]) {
      const b = el("button", m === mode ? "on" : "", label); b.addEventListener("click", () => { mode = m; renderTabs(); renderBody(); }); tabs.append(b);
    }
  }
  function open(a) {
    cur = a; search.value = ""; search.placeholder = t(a.kind === "scope" ? "pickSearchJuz" : "pickSearch");
    mode = a.kind === "scope" && a.select.value[0] === "j" ? "juz" : "surahs";
    title.textContent = t(a.kind === "scope" ? "simScope" : "pickSurah2");
    renderTabs(); renderBody();
    sheet.classList.remove("hidden"); document.body.classList.add("pkOpen");
    body.querySelector(".pkRow.on")?.scrollIntoView?.({ block: "center" });
  }
  search.addEventListener("input", renderBody);

  function attach(select, kind) {
    const btn = el("button", "pkBtn"); btn.type = "button";
    select.classList.add("pkHidden"); select.tabIndex = -1; select.setAttribute("aria-hidden", "true");
    select.after(btn);
    const a = { select, kind, btn };
    btn.addEventListener("click", () => open(a));
    select.addEventListener("change", () => refresh());
    attached.push(a); refresh();
    return a;
  }
  function refresh() {
    if (!getSurahs()) return;
    for (const a of attached) {
      const v = a.select.value; if (!v) continue;
      const chev = el("span", "pkChev");
      a.btn.replaceChildren(faceFor(v), chev);
    }
  }
  return { attach, refresh, isOpen: () => !!cur };
}
