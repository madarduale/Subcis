// Fake Tilawa: simulates a reciter reading all words, with one tajweed note on word 2 and a missed word 4 if ayah has >=4 words.
export function prepareMicrophone() { return { release() {} }; }
export async function createTilawa(o) {
  if (globalThis.__failTilawa > 0) { globalThis.__failTilawa--; const c = new Error("404 fetching https://tilawa.dev/v6/models/x/model.onnx"); const e = new Error("Could not load the model: " + c.message, { cause: c }); e.name = "TilawaLoadError"; throw e; }
  o.onProgress?.({ stage: "model", loaded: 5e6, total: 25e6, fraction: 0.2, fromCache: false });
  return {
    startMemorization(p, policy) {
      const subs = []; const evs = [];
      const s = { subscribe: (f) => subs.push(f), mistakes: () => evs.filter((e) => e.state === "confirmed"), _emit: (e) => { if (e.type === "checker") evs.push(e); subs.forEach((f) => f(e)); }, p, policy };
      globalThis.__lastSession = s; return s;
    },
    async listen(session) {
      const n = globalThis.__words(session.p.surah, session.p.fromAyah);
      const reachTo = globalThis.__stopEarly ? Math.max(1, n - 2) : n;
      let k = 0;
      const tick = () => {
        k++;
        if (k > reachTo) return;
        session._emit({ type: "position", state: "locked", expected: { surah: session.p.surah, ayah: session.p.fromAyah, word: k }, observed: [] });
        if (k === 2 && session.policy.pronunciation && !globalThis.__noShadda) session._emit({ type: "checker", id: "a", state: "confirmed", errorClass: "missing_shadda", location: { surah: session.p.surah, ayah: session.p.fromAyah, word: 2 } });
        if (k === 1 && session.policy.minConfidence) { session._emit({ type: "checker", id: "u", state: "suspected", errorClass: "qalqalah", location: { surah: session.p.surah, ayah: session.p.fromAyah, word: 1 } }); session._emit({ type: "checker", id: "u", state: "uncertain", errorClass: "qalqalah", location: { surah: session.p.surah, ayah: session.p.fromAyah, word: 1 } }); }
        if (globalThis.__wrongWord && k === globalThis.__wrongWord) session._emit({ type: "checker", id: "w" + k, state: "confirmed", errorClass: "wrong_word", location: { surah: session.p.surah, ayah: session.p.fromAyah, word: k } });
        if (k === 3 && globalThis.__mistake) session._emit({ type: "checker", id: "b", state: "confirmed", errorClass: "wrong_word", location: { surah: session.p.surah, ayah: session.p.fromAyah, word: 3 } });
        setTimeout(tick, 5);
      };
      setTimeout(tick, 5);
      return { stop: async () => [] };
    },
  };
}
