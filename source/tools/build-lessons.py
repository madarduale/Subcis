# Finds Quran examples for the Learn lessons in the app's own Quran text (site/quran.json).
# Word audio (Quran.com word by word) is used only for the FIRST word of an ayah, whose file number is
# always 001; other examples play the whole ayah (al-Husary, teaching) with the words marked.
import json, re, sys
Q = json.load(open(sys.argv[1]))
F, K, D, SK, SH = "\u064e", "\u0650", "\u064f", "\u0652", "\u0651"
TAN = "\u064b\u064c\u064d"
MARKS = "\u064b-\u0655\u0670\u06d6-\u06ed\u0640"
LET = re.compile(r"[\u0621-\u064a\u0671]")
def letters(w): return len(LET.findall(w))
# The 28 letters (hamza for alif; the alif of madd is in the madd lessons)
L28 = ["ء","ب","ت","ث","ج","ح","خ","د","ذ","ر","ز","س","ش","ص","ض","ط","ظ","ع","غ","ف","ق","ك","ل","م","ن","ه","و","ي"]
def starts(w, l, hv):
    if l == "ء": heads = {"\u064e": "أ", "\u064f": "أ", "\u0650": "إ"}; return w.startswith(heads[hv] + hv)
    return w.startswith(l + hv)
def prio(s, a, w):  # short surahs first (familiar), then short words
    return (0 if s >= 78 else 1 if s >= 50 else 2, abs(letters(w) - 4), s, a)
def firsts():
    for s, sur in enumerate(Q, 1):
        for a, ay in enumerate(sur, 1):
            yield s, a, ay.split(" ")
out = {"letters": {}, "rules": {}}
def find_letter(l, hv):
    lk = "[أإؤئء]" if l == "ء" else re.escape(l)
    pat = re.compile(lk + hv) if hv != SK else re.compile("(?<=\\S)" + lk + SK)
    for tier in (0, 1):
        c = []
        for s, a, ws in firsts():
            w = ws[0]
            if not (2 <= letters(w) <= 7): continue
            m = pat.search(w)
            if not m: continue
            if tier == 0 and hv != SK and m.start() != 0: continue
            c.append((prio(s, a, w), s, a, w, m.start()))
        if c:
            c.sort(); return [{"s": s, "a": a, "w": w, "i": i} for _, s, a, w, i in c[:2]]
    # any word: the whole ayah plays, with the word marked
    c = []
    for s, sur in enumerate(Q, 1):
        for a, ay in enumerate(sur, 1):
            ws = ay.split(" ")
            if len(ws) > 8: continue
            for k, w in enumerate(ws, 1):
                m = pat.search(w)
                if m and letters(w) <= 7: c.append(((0 if s >= 78 else 1, len(ws), s, a), s, a, k, w, m.start())); break
    c.sort(); return [{"s": s, "a": a, "w": w, "i": i, "k": k} for _, s, a, k, w, i in c[:2]]
for l in L28:
    out["letters"][l] = {name: find_letter(l, hv) for name, hv in (("fatha", F), ("kasra", K), ("damma", D), ("sukun", SK))}
def word_rule(key, pat, n=3, maxl=8):
    c = [(prio(s, a, ws[0]), s, a, ws[0]) for s, a, ws in firsts() if re.search(pat, ws[0]) and 2 <= letters(ws[0]) <= maxl]
    c.sort(); out["rules"][key] = [{"s": s, "a": a, "w": w, "k": 1, "n": 1, "word": True} for _, s, a, w in c[:n]]
def ayah_rule(key, pat, n=3, maxw=6):
    # pattern on "word word" pairs; short ayahs so the whole ayah is quick to hear
    c = []
    for s, a, ws in firsts():
        if len(ws) > maxw: continue
        for k in range(len(ws) - 1):
            if re.search(pat, ws[k] + " " + ws[k + 1]): c.append(((0 if s >= 78 else 1, len(ws), s, a), s, a, k + 1, ws[k] + " " + ws[k + 1])); break
    c.sort(); out["rules"][key] = [{"s": s, "a": a, "w": w, "k": k, "n": 2} for _, s, a, k, w in c[:n]]
def last_rule(key, pat, n=3, maxw=5):
    c = [((0 if s >= 78 else 1, len(ws), s, a), s, a, len(ws), ws[-1]) for s, a, ws in firsts() if len(ws) <= maxw and re.search(pat, ws[-1])]
    c.sort(); out["rules"][key] = [{"s": s, "a": a, "w": w, "k": k, "n": 1} for _, s, a, k, w in c[:n]]
HALQ = "[ءأإؤئهعحغخ]"; IKH = "[تثجدذزسشصضطظفقك]"
word_rule("fatha", "^[^\u0671]" + F + "[^" + MARKS + "]" + F)
word_rule("kasra", "^[^\u0671]" + K)
word_rule("damma", "^[^\u0671]" + D)
word_rule("sukun", "^[^\u0671]" + "[" + F + K + D + "]" + "[^\u0627\u0648\u064a\u0649]" + SK, maxl=4)
word_rule("shadda", "^[^\u0671][" + F + K + D + "]?[^\\s]" + SH, maxl=4)
word_rule("tanween", "[" + TAN + "][\u0627\u0649]?[\u06e2\u06ed]?$", maxl=5)
word_rule("madd", "^[^\u0671]" + F + "\u0627[^\u0653]", maxl=4)
word_rule("izhar", "\u0646" + SK + HALQ)
word_rule("ikhfa", "\u0646" + IKH)
word_rule("iqlab", "\u0646\u06e2\u0628")
ayah_rule("idgham_g", "(\u0646|[" + TAN + "][\u0627\u0649]?[\u06e2\u06ed]?) [يمنو][" + F + K + D + "]?" + SH + "|(\u0646|[" + TAN + "]\u0627?) [يمنو]" + SH)
ayah_rule("idgham", "(\u0646|[" + TAN + "][\u0627\u0649]?[\u06e2\u06ed]?) [لر]" + SH)
ayah_rule("ikhfa_shafawi", "\u0645 \u0628")
ayah_rule("idgham_shafawi", "\u0645 \u0645" + SH)
word_rule("izhar_shafawi", "\u0645" + SK + "[^\u0645\u0628]")
word_rule("ghunnah", "[\u0646\u0645]" + SH)
word_rule("qalqalah", "[\u0642\u0637\u0628\u062c\u062f]" + SK)
last_rule("qalqalah_kubra", "[\u0642\u0637\u0628\u062c\u062f][" + F + K + D + "]$")
word_rule("madd_muttasil", "[\u0627\u0648\u064a]\u0653[\u0621\u0623\u0626\u0624]")
ayah_rule("madd_munfasil", "\u0653 [\u0623\u0625]")
word_rule("madd_lazim", "\u0653.[" + SH + "]|\u0653.." + SH)
last_rule("madd_arid", "[\u064a\u0648\u0627\u0670][^\\s]?[\u0646\u0645\u0644\u0631\u0628\u062f][" + F + K + D + "]$")
word_rule("tafkheem", "^[\u0635\u0636\u0637\u0638\u0642\u063a\u062e][" + F + D + "]", maxl=5)
word_rule("ra_heavy", "^\u0631[" + F + D + "]", maxl=5)
word_rule("ra_light", "^\u0631" + K, maxl=5)
word_rule("allah_heavy", "^\u0671\u0644\u0644\u0651?\u064e?\u0647", maxl=5)
ayah_rule("allah_light", "[" + K + "] \u0671\u0644\u0644" + SH + "[" + F + K + D + "]?\u0647")
json.dump(out, open(sys.argv[2], "w"), ensure_ascii=False, separators=(",", ":"))
for k, v in out["rules"].items(): print(k, [(e["s"], e["a"], e["w"]) for e in v])
print("letters missing:", [(l, h) for l, ex in out["letters"].items() for h, e in ex.items() if not e])
