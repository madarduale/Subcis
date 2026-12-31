# Packs Quran Lab's MFA rule index (rule_index.jsonl, Apache-2.0) into site/ruleidx.json:
# for each ayah "s:a", one entry per word that has a madd or qalqalah: "<word><codes>", word from 1.
# Codes: N natural madd, A madd at the stop ('aarid), F separated (munfasil), T joined (muttasil),
# P joined at a stop, L necessary (lazim), Y leen, Q qalqalah.
import json, sys
CODE = {"NormalMaddRule": "N", "AaredMaddRule": "A", "MonfaselMaddRule": "F", "MottaselMaddRule": "T", "MottaselMaddPauseRule": "P", "LazemMaddRule": "L", "LeenMaddRule": "Y", "Qalqalah": "Q"}
out = {}
for line in open(sys.argv[1], encoding="utf-8"):
    line = line.strip()
    if not line: continue
    d = json.loads(line); per = {}
    for p in d["phones"]:
        c = CODE.get(p.get("rule"))
        if not c: continue
        w = p["word"] + 1
        if c not in per.setdefault(w, ""): per[w] += c
    out[f'{d["surah"]}:{d["ayah"]}'] = " ".join(f"{w}{c}" for w, c in sorted(per.items()))
json.dump({"source": "Quran-Lab/mfa-quran-hafs rule_index.jsonl (Apache-2.0)", "ayahs": out}, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "ayahs")
