// Tap a word: which tajweed rules it has.
// Two sources. Quran Lab's tajweed data (quran-tajweed-phonetics, through TajweedFormer's reference
// pack) when it's on the phone, and the app's own reading of the Uthmani text, for everyone.
// Rows assume stopping at the end of the ayah, as Quran Lab's data does.

const F = "\u064e", K = "\u0650", D = "\u064f", SK = "\u0652", SH = "\u0651", MADDA = "\u0653";
const TAN = "\u064b\u064c\u064d";
const HALQ = "ءأإؤئهعحغخ", IKH = "تثجدذزسشصضطظفقك", QALQ = "قطبجد", HEAVY = "خصضغطقظ";
const MARK = /[\u064b-\u0655\u0670\u06d6-\u06ed]/;
const firstLetter = (w) => [...w.replace(/^[ٱا]?/, (m) => (m === "ٱ" ? "" : m))].find((c) => !MARK.test(c)) || "";
// The last real letter of a word and the marks after it
function tail(w) {
  const cs = [...w]; let i = cs.length - 1; while (i >= 0 && MARK.test(cs[i])) i--;
  return { letter: cs[i] || "", marks: cs.slice(i + 1).join(""), before: cs.slice(0, i).join("") };
}
const endsNun = (w) => { const t = tail(w); return t.letter === "ن" && !/[\u064e\u064f\u0650\u0651]/.test(t.marks); };
const endsTanween = (w) => { const t = tail(w); return new RegExp(`[${TAN}]`).test(t.marks) || (/[اى]/.test(t.letter) && new RegExp(`[${TAN}]`).test([...w].slice(-3).join(""))); };
const endsMim = (w) => { const t = tail(w); return t.letter === "م" && !/[\u064e\u064f\u0650\u0651]/.test(t.marks); };
const nextStarts = (next, set) => !!next && set.includes(firstLetter(next));
const nextHasShadda = (next) => !!next && new RegExp(`^ٱ?.[${F}${K}${D}]?${SH}|^ٱ?.${SH}`).test(next);

// The app's own finder. ws: the ayah's words; k: 1-based word; prev: the word before (may be "").
// Returns [{ id, kind: "rule" | "haraka", note? }] in teaching order.
export function rulesInText(ws, k, prevWord = "") {
  const w = ws[k - 1] || "", next = ws[k] || "", last = k === ws.length;
  const out = []; const add = (id, kind = "rule", note) => { if (!out.some((x) => x.id === id && x.note === note)) out.push({ id, kind, note }); };
  const nunLike = endsNun(w) || endsTanween(w);
  // nun sakinah and tanween, inside the word and into the next word
  if (new RegExp(`ن${SK}[${HALQ}]`).test(w) || (nunLike && !last && nextStarts(next, HALQ))) add("izhar");
  if (/ن\u06e2/.test(w) || /[\u064b\u064c\u064d]\u06e2/.test(w)) add("iqlab");
  if (new RegExp(`ن[${IKH}]`).test(w) || (nunLike && !last && nextStarts(next, IKH))) add("ikhfa");
  if (nunLike && !last && nextStarts(next, "ينمو") && nextHasShadda(next)) add("idgham_g");
  if (nunLike && !last && nextStarts(next, "لر") && nextHasShadda(next)) add("idgham");
  // mim sakinah
  if (endsMim(w) && !last && nextStarts(next, "ب")) add("ikhfa_shafawi");
  if (endsMim(w) && !last && nextStarts(next, "م") && nextHasShadda(next)) add("idgham_shafawi");
  if (new RegExp(`م${SK}[^مب\\s]`).test(w) || (new RegExp(`م${SK}$`).test(w) && !last && !nextStarts(next, "مب"))) add("izhar_shafawi");
  // ghunnah and qalqalah
  if (new RegExp(`[نم]${SH}`).test(w)) add("ghunnah");
  if (new RegExp(`[${QALQ}]${SK}`).test(w)) add("qalqalah");
  if (last && QALQ.includes(tail(w).letter)) add("qalqalah_kubra");
  // madd
  const muttasil = new RegExp(`[اويى]${MADDA}[ءأإئؤ]`).test(w);
  const lazim = new RegExp(`${MADDA}[^\\s\u064e\u064f\u0650]${SH}|${MADDA}[^\\s]${SK}`).test(w) || /[\u0621-\u064a]\u064e?\u0627\u0653\u0644\u0651/.test(w);
  const munfasil = !last && new RegExp(`[اويى]${MADDA}$`).test(w.replace(/[\u06d6-\u06ed]+$/, "")) && nextStarts(next, "ءأإ");
  if (muttasil) add("madd_muttasil");
  if (munfasil) add("madd_munfasil");
  if (lazim) add("madd_lazim");
  const t = tail(w);
  if (last && /[اويى\u0670]/.test(t.before.slice(-2))) add("madd_arid");
  if (!muttasil && !lazim && !munfasil && !(last && out.some((x) => x.id === "madd_arid")) && (new RegExp(`${F}[اى]|${D}و(?![${F}${K}${D}${SK}${SH}])|${K}ي(?![${F}${K}${D}${SK}${SH}])|\u0670|\u06e5|\u06e6`).test(w))) add("madd_tabii");
  // heavy and light
  if ([...w].some((c) => HEAVY.includes(c))) add("tafkheem");
  const ra = w.match(new RegExp(`ر${SH}?([${F}${K}${D}])`));
  if (ra) add("ra", "rule", ra[1] === K ? "light" : "heavy");
  if (/لل\u0651?\u064e?\u0670?ه/.test(w)) {
    let note;
    if (/\u0650\u0671?لل/.test(w)) note = "light";                  // لِلَّهِ, بِٱللَّهِ
    else if (/^[وف]?\u064e?\u0671لل/.test(w)) note = /[\u0650\u064d]$/.test((prevWord || "").replace(/[\u06d6-\u06ed\u0652]+$/, "")) && w.startsWith("\u0671") ? "light" : "heavy";
    else note = "heavy";
    add("allah", "rule", note);
  }
  // shadda on other letters
  if (new RegExp(`[^نم\\s]${SH}`).test(w)) add("shadda", "haraka");
  return out;
}

// Quran Lab's data for one word (a TajweedReferenceWord). Returns the same shape, and madd counts.
export function rulesFromReference(rw, { last = false } = {}) {
  if (!rw) return [];
  const out = []; const add = (id, kind = "rule", note) => { if (!out.some((x) => x.id === id && x.note === note)) out.push({ id, kind, note }); };
  for (const f of rw.flags || []) {
    if (f.ghunna === 2) add("ghunnah"); else if (f.ghunna === 3) add("ikhfa"); else if (f.ghunna === 4) add("idgham_g");
    if (f.qalqalah === 1) add("qalqalah"); else if (f.qalqalah === 2) add("qalqalah_kubra");
    if (f.tafkheem === 1 || f.tafkheem === 2) add("tafkheem");
  }
  for (const m of rw.madd || []) {
    const counts = (m.allowed || []).join("/");
    if (m.maddClass === "fixed2") add("madd_tabii", "rule", counts || "2");
    else if (m.maddClass === "muttasil") add("madd_muttasil", "rule", counts);
    else if (m.maddClass === "lazim") add("madd_lazim", "rule", counts);
    else if (m.maddClass === "free") add(last ? "madd_arid" : "madd_munfasil", "rule", counts);
  }
  return out;
}

// Quran Lab's MFA rule index (madd and qalqalah per word), as packed by tools/build-ruleidx.py.
// codes: this ayah's string, like "2N 3N 4A". Returns the word's rules, or null when the ayah isn't there.
const IDX = { N: ["madd_tabii", "2"], A: ["madd_arid", "2/4/6"], F: ["madd_munfasil", "4/5"], T: ["madd_muttasil", "4/5"], P: ["madd_muttasil", "4/5/6"], L: ["madd_lazim", "6"], Y: ["madd_arid", "2/4/6"] };
export function rulesFromIndex(codes, k, ws) {
  if (codes == null) return null;
  const entry = codes.split(" ").find((x) => parseInt(x, 10) === k);
  const out = [];
  for (const c of entry ? entry.replace(/^\d+/, "") : "") {
    if (c === "Q") out.push({ id: k === ws.length && QALQ.includes(tail(ws[k - 1]).letter) ? "qalqalah_kubra" : "qalqalah", kind: "rule" });
    else if (IDX[c] && !out.some((x) => x.id === IDX[c][0])) out.push({ id: IDX[c][0], kind: "rule", note: IDX[c][1] });
  }
  return out;
}

// All together: Quran Lab's data first (it knows the madd counts), then what the text adds.
// When the MFA rule index has the ayah, its madd and qalqalah replace the app's own guesses.
export function rulesForWord(ws, k, prevWord, refWord, idxCodes) {
  const fromRef = rulesFromReference(refWord, { last: k === ws.length });
  const fromIdx = rulesFromIndex(idxCodes, k, ws);
  let fromText = rulesInText(ws, k, prevWord);
  if (fromIdx) fromText = fromText.filter((r) => !/^(madd_|qalqalah)/.test(r.id));
  const out = [...fromRef];
  for (const r of fromIdx || []) if (!out.some((x) => x.id === r.id)) out.push(r);
  for (const r of fromText) if (!out.some((x) => x.id === r.id)) out.push(r);
  const order = ["izhar", "idgham_g", "idgham", "iqlab", "ikhfa", "ikhfa_shafawi", "idgham_shafawi", "izhar_shafawi", "ghunnah", "qalqalah", "qalqalah_kubra", "madd_tabii", "madd_muttasil", "madd_munfasil", "madd_lazim", "madd_arid", "tafkheem", "ra", "allah", "shadda"];
  return out.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}
