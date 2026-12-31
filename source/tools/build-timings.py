# Word timings for the app's reciters, from quran-align (Collin Fair, CC BY 4.0,
# https://github.com/cpfair/quran-align, release of 24 November 2016).
# Writes site/timings/<reciter>/<surah>.json: { "<ayah>": [[firstWord, wordAfterLast, startMs, endMs], ...] }.
# Words are the Tanzil Uthmani text split by spaces, from 0, as in the app. Ayahs whose word count
# doesn't match the app's text (some muqatta'at openings) are left out, so they just don't light up.
import json, os, sys
UP = sys.argv[1]; Q = json.load(open(sys.argv[2])); OUT = sys.argv[3]
FILES = {  # app reciter -> (folder, quran-align file)
  "Alafasy_128kbps": ("alafasy", "Alafasy_128kbps.json"),
  "Husary_128kbps": ("husary", "Husary_64kbps.json"),            # same recording, lower bitrate
  "Husary_Muallim_128kbps": ("husary-muallim", "Husary_Muallim_128kbps.json"),
  "Minshawy_Murattal_128kbps": ("minshawy", "Minshawy_Murattal_128kbps.json"),
  "Abdul_Basit_Murattal_192kbps": ("abdulbasit", "Abdul_Basit_Murattal_64kbps.json"),  # same recording, lower bitrate
  "Abdurrahmaan_As-Sudais_192kbps": ("sudais", "Abdurrahmaan_As-Sudais_192kbps.json"),
}
def load(path):
    txt = open(path, encoding="utf-8").read()
    # One file starts with the aligner's own crash log; the data is the line that is a JSON list.
    for line in [txt] + txt.split("\n"):
        line = line.strip()
        if line.startswith("["):
            try: return json.loads(line)
            except ValueError: pass
    raise SystemExit("no data in " + path)
names = {f.split("-", 1)[1] if "-" in f[:9] else f: f for f in os.listdir(UP)}
for rec, (folder, fname) in FILES.items():
    src = next(os.path.join(UP, f) for f in os.listdir(UP) if f.endswith(fname))
    data = load(src); per = {}; kept = skipped = 0
    for e in data:
        s, a, segs = e["surah"], e["ayah"], e.get("segments") or []
        n = len(Q[s - 1][a - 1].split(" "))
        segs = sorted((x for x in segs if 0 <= x[0] < x[1] <= n and x[3] > x[2]), key=lambda x: x[2])
        if not segs or max(x[1] for x in e.get("segments") or [[0, 0]]) > n: skipped += 1; continue
        per.setdefault(s, {})[str(a)] = [[x[0], x[1], x[2], x[3]] for x in segs]; kept += 1
    os.makedirs(os.path.join(OUT, folder), exist_ok=True)
    for s, d in per.items(): json.dump(d, open(os.path.join(OUT, folder, f"{s}.json"), "w"), separators=(",", ":"))
    print(rec, "kept", kept, "skipped", skipped)
