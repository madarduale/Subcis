import { judge, viterbi } from "../src/tf.js";
// units: w0 = [5, 31, 3]  (3 = qalqalah letter at word end), bar, w1 = [7(geminate), 34(long), 8, 32]
const units = [5, 31, 3, 1, 7, 34, 8, 32], wordsOf = [0, 0, 0, 0, 1, 1, 1, 1];
const C = 40, BL = 0;
// frame plan (20 ms frames): which token is "heard" each frame
const plan = [BL,BL, 5,5, 31,31, 3,3, BL,BL,BL, 7,7,7, 34,34,34,34,34,34,34,34, 8,8, 32,32, BL,BL,BL,BL,BL,BL,BL,BL,BL,BL,BL,BL];
const F = plan.length, vals = new Float32Array(F * C).fill(-10);
plan.forEach((id, f) => { vals[f * C + id] = -0.05; });
const timing = { name: "timing_log_probs", kind: "ctc", frameMs: 20, frames: F, classes: C, values: vals };
// gem head at 20 ms, 2 classes: low "held" probability everywhere -> shadda missing on unit 7
const gem = { frameMs: 20, frames: F, classes: 2, values: new Float32Array(F * 2).map((_, i) => (i % 2 ? 0.1 : 0.9)) };
// qalqalah head, 3 classes, all "none" -> qalqalah missing after unit 3
const qq = { frameMs: 20, frames: F, classes: 3, values: new Float32Array(F * 3).map((_, i) => (i % 3 === 0 ? 0.95 : 0.025)) };
const heads = { get: (n) => ({ timing_log_probs: timing, gem, attr_qalqalah: qq })[n] || null };
const words = [
  { index: 0, offset: 0, units: [5, 31, 3], flags: [{}, {}, { qalqalahSite: true }], madd: [] },
  { index: 1, offset: 4, units: [7, 34, 8, 32], flags: [{ geminate: true }, {}, {}, {}], madd: [{ unit: 1, maddClass: "fixed2", kind: "fixed", allowed: [2], accepted: [2], canonical: 2, maddLetter: true }] },
];
const ctxObj = { gemination: { tau: 0.5, status: "validated" }, qalqalah: { tau: 0.5, status: "validated" }, madd: { status: "validated", min_short_vowels: 1, cuts: { free: { "2|4": 3, "4|6": 5 } } } };
const cal = { context: () => ctxObj, json: {} };
const tokens = { blank: BL, wordBar: 1 };
const states = [{ id: 0, blank: true }, ...[5,31,3].map((u,i)=>({id:u,unit:i})), { id: 0, blank: true }, ...[7,34,8,32].map((u,i)=>({id:u,unit:i+4})), { id: 0, blank: true }];
console.log("spans:", JSON.stringify(viterbi(timing, states)));
const out = judge({ heads, ref: { units, words: wordsOf, wordCount: 2 }, words, cal, context: "default", tokens, strict: false });
console.log("findings:", JSON.stringify(out));
// with good audio: high gem and qalqalah -> only madd remains
gem.values = gem.values.map((_, i) => (i % 2 ? 0.9 : 0.1)); qq.values = qq.values.map((_, i) => (i % 3 === 0 ? 0.1 : 0.45));
console.log("good gem/qalqalah:", JSON.stringify(judge({ heads, ref: { units, words: wordsOf }, words, cal, context: "d", tokens })));
ctxObj.gemination.status = "experimental";
console.log("experimental gem, normal mode:", JSON.stringify(judge({ heads, ref: { units, words: wordsOf }, words, cal, context: "d", tokens })));
