// TajweedFormer (Quran Lab) as a second tajweed checker.
// The SDK only gives the model's raw outputs; this file is the app's own judge, written from
// Quran Lab's feedback-engine description (sdk.quranlab.ai/docs/engine): align the ayah's units to
// the timing head, then check shadda (gem head), qalqalah (attr_qalqalah head) and madd length,
// with the thresholds from the model's signed calibration. Ghunna (attr_ghunna) has no validated threshold in
// SDK 4.1 ("treat them as raw signals"), so the app only gives a soft "maybe" when the model hears almost no
// ghunna where the reference expects a strong one (shadda on nun or mim, ikhfa, idgham with ghunna).
const LOADER = "https://web.quranlab.ai/4/loader.js";
const QALQALAH_IDS = new Set([3, 6, 9, 17, 22]);
const VOWELS = new Set([31, 32, 33, 34, 35, 36]);
const SHORT_VOWELS = new Set([31, 32, 33]);
// How sure the model must be that there was NO ghunna before the app says "maybe". The app's own choice:
// Quran Lab ships no ghunna threshold, and these haven't been measured on recordings.
export const GHUNNA_NONE = { normal: 0.85, strict: 0.75 };

let client = null, model = null;

function loadScript() {
  if (globalThis.QuranLab) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = LOADER; s.crossOrigin = "anonymous"; s.onload = () => res(); s.onerror = () => rej(new Error("loader"));
    document.head.append(s);
  });
}

// onStage("open" | "download"): whether the model is already saved on this phone.
// Returns { downloaded }: true when the model files had to be downloaded this time.
export async function startTf(key, onProgress, onStage) {
  if (model) return { downloaded: false };
  await loadScript();
  client = client || await globalThis.QuranLab.TajweedClient.create({ key, appVersion: "1.4.0" });
  let stored = false;
  try { stored = ((await client.storage()).models || []).length > 0; } catch { stored = false; }
  onStage?.(stored ? "open" : "download");
  if (!stored) {
    try { await client.prefetch({ onProgress: (p) => onProgress?.(p.bytesDone, p.bytesTotal) }); } catch (e) { if (e?.code !== "invalid_argument") throw e; }
  }
  model = await client.model();
  try { await model.reference?.fetch(); } catch (e) { console.warn("reference pack", e); }
  return { downloaded: !stored };
}
export const tfReady = () => !!model;
// Quran Lab's tajweed data for an ayah's words (the reference pack, from quran-tajweed-phonetics), when on this phone.
export async function refWords(surah, ayah) {
  try { if (!model?.reference?.isDownloaded) return null; return await model.reference.words(surah, ayah); } catch { return null; }
}

// ---- recording the learner's take (a second, plain capture of the microphone) ----
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  await ctx.resume().catch(() => {});
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const parts = []; let total = 0; const max = ctx.sampleRate * 90;
  proc.onaudioprocess = (e) => { if (total < max) { const d = new Float32Array(e.inputBuffer.getChannelData(0)); parts.push(d); total += d.length; } };
  src.connect(proc); proc.connect(ctx.destination);
  return {
    async stop() {
      try { proc.disconnect(); src.disconnect(); } catch {}
      stream.getTracks().forEach((tr) => tr.stop());
      const rate = ctx.sampleRate; await ctx.close().catch(() => {});
      const out = new Float32Array(total); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
      return { samples: out, rate };
    },
    cancel() { try { proc.disconnect(); src.disconnect(); } catch {} stream.getTracks().forEach((tr) => tr.stop()); ctx.close().catch(() => {}); },
  };
}

// ---- judging one take of one ayah ----
export async function judgeTake(surah, ayah, rec, strict) {
  if (!model || !rec || rec.samples.length < rec.rate * 0.5) return [];
  const names = (model.heads || []).map((x) => (typeof x === "string" ? x : x?.name));
  const DEFAULT = ["log_probs", "inter1_log_probs", "timing_log_probs", "gem", "attr_qalqalah", "conf"];
  const session = names.includes("attr_ghunna") ? model.session({ sampleRate: rec.rate, heads: [...DEFAULT.filter((n) => names.includes(n)), "attr_ghunna"] }) : model.session({ sampleRate: rec.rate });
  const step = 8192;
  for (let i = 0; i < rec.samples.length; i += step) session.push(rec.samples.subarray(i, i + step));
  const heads = await session.finish();
  const ref = await model.reference.units(surah, ayah);
  let words = null; try { words = await model.reference.words(surah, ayah); } catch { words = null; }
  return judge({ heads, ref, words, cal: model.calibration, context: model.defaultContext, tokens: model.tokens, strict });
}

// Pure function, testable without the SDK.
export function judge({ heads, ref, words, cal, context, tokens, strict }) {
  const preset = strict ? "sensitive" : "strict";
  const ctx = (cal && cal.context && cal.context(context)) || {};
  const root = (cal && cal.json) || {};
  const get = (path) => { for (const o of [ctx, root]) { let v = o; for (const k of path.split(".")) { if (v == null || typeof v !== "object") { v = undefined; break; } v = v[k]; } if (v !== undefined) return v; } return undefined; };
  const allowed = (path) => { const st = get(path); if (st === undefined || st === "validated") return { on: true, exp: false }; if (st === "experimental" || st === "unverified") return { on: !!strict, exp: true }; return { on: false }; };

  const timing = heads.get("timing_log_probs"); if (!timing) return [];
  const blank = tokens.blank, bar = tokens.wordBar;
  // States: blank, word 1's units, blank, word 2's units, ..., blank.
  const states = [{ id: blank, blank: true }];
  ref.units.forEach((u, i) => {
    if (u === bar) { if (!states[states.length - 1].blank) states.push({ id: blank, blank: true }); return; }
    states.push({ id: u, unit: i, word: ref.words[i] });
  });
  if (!states[states.length - 1].blank) states.push({ id: blank, blank: true });
  const spans = viterbi(timing, states); if (!spans) return [];
  const ms = timing.frameMs;
  const unitSpan = new Map(); // unit index -> {s,e} in ms
  states.forEach((st, k) => { if (!st.blank && spans[k]) unitSpan.set(st.unit, { s: spans[k][0] * ms, e: spans[k][1] * ms }); });

  const flags = new Map(), madds = [];
  if (words) for (const w of words) {
    w.flags?.forEach((f, j) => flags.set(w.offset + j, f));
    w.madd?.forEach((m) => madds.push({ ...m, at: w.offset + m.unit }));
  }
  const out = [];
  const meanOver = (head, f0, f1, pick) => { let s = 0, n = 0; for (let f = f0; f < Math.min(f1, head.frames); f++) { s += pick(head, f); n++; } return n ? s / n : null; };
  const prob = (head, f, c) => head.classes === 1 ? 1 / (1 + Math.exp(-head.values[f])) : head.values[f * head.classes + c];

  // Shadda
  const gem = heads.get("gem"), gOk = allowed("gemination.status");
  const gTau = get(`gemination.preset_tau.${preset}`) ?? get("gemination.tau");
  if (gem && gOk.on && typeof gTau === "number") for (const [i, sp] of unitSpan) {
    if (!flags.get(i)?.geminate) continue;
    const f0 = Math.floor(sp.s / gem.frameMs), f1 = Math.max(f0 + 1, Math.ceil(sp.e / gem.frameMs));
    const p = meanOver(gem, f0, f1, (h, f) => prob(h, f, 1));
    if (p != null && p < gTau) out.push({ word: ref.words[i] + 1, cls: "missing_shadda", exp: gOk.exp });
  }
  // Qalqalah
  const qh = heads.get("attr_qalqalah"), qOk = allowed("qalqalah.status");
  const qTau = get(`qalqalah.preset_tau.${preset}`) ?? get("qalqalah.tau");
  if (qh && qOk.on && typeof qTau === "number") for (const [i, sp] of unitSpan) {
    if (!QALQALAH_IDS.has(ref.units[i])) continue;
    const next = ref.units[i + 1];
    if (next !== undefined && VOWELS.has(next)) continue;
    const e = Math.ceil(sp.e / qh.frameMs) - 1, f0 = e + 2;
    if (f0 >= qh.frames) continue;
    const p = meanOver(qh, f0, f0 + 12, (h, f) => h.classes >= 3 ? h.values[f * h.classes + 1] + h.values[f * h.classes + 2] : prob(h, f, 1));
    if (p != null && p < qTau) out.push({ word: ref.words[i] + 1, cls: "qalqalah", exp: qOk.exp });
  }
  // Ghunna: not validated by Quran Lab yet, so never more than a "maybe".
  // Classes (attr_ghunna): 0 none, 1 plain, 2 mushaddadah, 3 ikhfa, 4 idgham with ghunna.
  const gh = heads.get("attr_ghunna");
  if (gh && gh.classes >= 2) {
    const noneMax = strict ? GHUNNA_NONE.strict : GHUNNA_NONE.normal;
    for (const [i, sp] of unitSpan) {
      if (!((flags.get(i)?.ghunna ?? 0) >= 2)) continue;
      const f0 = Math.floor(sp.s / gh.frameMs), f1 = Math.max(f0 + 2, Math.ceil(sp.e / gh.frameMs));
      const pNone = meanOver(gh, f0, f1, (h, f) => h.values[f * h.classes]);
      if (pNone != null && pNone > noneMax) out.push({ word: ref.words[i] + 1, cls: "ghunna", exp: true });
    }
  }
  // Madd length
  const mOk = allowed("madd.status");
  if (mOk.on && madds.length) {
    const shorts = [...unitSpan].filter(([i]) => SHORT_VOWELS.has(ref.units[i])).map(([, sp]) => sp.e - sp.s).sort((a, b) => a - b);
    const minShort = get("madd.min_short_vowels") ?? 3;
    if (shorts.length >= minShort && shorts.length) {
      const mid = shorts.length >> 1, med = shorts.length % 2 ? shorts[mid] : (shorts[mid - 1] + shorts[mid]) / 2;
      for (const m of madds) {
        if (m.maddClass === "consonant_length" || !m.maddLetter) continue;
        if (m.maddClass === "lazim" && !allowed("madd.cuts.lazim.status").on) continue;
        const sp = unitSpan.get(m.at); if (!sp || !med) continue;
        const cuts = get(`madd.preset_cuts.${preset}.${m.maddClass}`) ?? get(`madd.cuts.${m.maddClass}`) ?? get(`madd.preset_cuts.${preset}.free`) ?? get("madd.cuts.free");
        if (!cuts) continue;
        const c24 = cuts["2|4"]; let c46 = cuts["4|6"]; if (typeof c24 !== "number") continue; if (!(c46 > c24)) c46 = c24;
        const r = (sp.e - sp.s) / med, count = r < c24 ? 2 : r < c46 ? 4 : 6;
        const ok = (m.accepted?.length ? m.accepted : m.allowed) || [];
        if (ok.length && !ok.includes(count)) out.push({ word: ref.words[m.at] + 1, cls: "madd_count", held: count, expected: ok.join("/"), exp: mOk.exp });
      }
    }
  }
  return out;
}

// Viterbi over the states. Each frame the path stays, moves on one state, or jumps over a blank to the
// unit after it. Ties: stay, then move, then jump. Returns [firstFrame, frameAfterLast] per state.
export function viterbi(head, states) {
  const F = head.frames, C = head.classes, S = states.length, V = head.values;
  if (!F || !S) return null;
  const NEG = -Infinity;
  let prev = new Float64Array(S).fill(NEG);
  const back = new Uint8Array(F * S); // 0 stay, 1 move, 2 jump
  prev[0] = V[states[0].id]; if (S > 1) prev[1] = V[states[1].id];
  for (let f = 1; f < F; f++) {
    const cur = new Float64Array(S).fill(NEG);
    for (let s = 0; s < S; s++) {
      let best = prev[s], b = 0;
      if (s >= 1 && prev[s - 1] > best) { best = prev[s - 1]; b = 1; }
      if (s >= 2 && states[s - 1].blank && !states[s].blank && prev[s - 2] > best) { best = prev[s - 2]; b = 2; }
      if (best === NEG) continue;
      cur[s] = best + V[f * C + states[s].id];
      back[f * S + s] = b;
    }
    prev = cur;
  }
  let s = S - 1; if (S > 1 && prev[S - 2] > prev[S - 1]) s = S - 2;
  if (prev[s] === NEG) return null;
  const spans = new Array(S);
  for (let f = F - 1; f >= 0; f--) {
    if (!spans[s]) spans[s] = [f, f + 1]; else spans[s][0] = f;
    if (f > 0) { const b = back[f * S + s]; s -= b; }
  }
  return spans;
}
