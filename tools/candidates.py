"""Elige las palabras que faltan hasta 1000 y les asigna nivel por frecuencia.

Uso: python tools/candidates.py <Lexique383.zip>   (datos CC BY-SA 4.0, ver docs/)
"""
import collections, csv, io, json, re, subprocess, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PER_LEVEL = [167, 167, 167, 167, 166, 166]

cards = json.loads(subprocess.check_output(["node", "-e",
    "const vm=require('vm');process.stdout.write(JSON.stringify(vm.runInNewContext("
    "require('fs').readFileSync('cards.js','utf8')+';BASE')))"], cwd=ROOT).decode("utf-8"))
words = [c for c in cards if c["cat"] != "phrase"]
done = {c["inf"] if c["cat"] == "verb" else re.sub(r"^(le |la |les |l'|un |une )", "", c["fr"]) for c in words}

z = zipfile.ZipFile(sys.argv[1])
name = next(n for n in z.namelist() if n.endswith("Lexique383.tsv") and "MACOSX" not in n)
freq, genre = collections.defaultdict(dict), {}
for r in csv.DictReader(io.TextIOWrapper(z.open(name), "utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE):
    lemma, cat = r["lemme"], r["cgram"]
    if not lemma or not cat:
        continue
    f = (float(r["freqlemfilms2"]) + float(r["freqlemlivres"])) / 2
    freq[lemma][cat] = max(f, freq[lemma].get(cat, 0))
    if r["ortho"] == lemma and r["genre"]:
        genre[lemma, cat] = r["genre"]

room = [n - sum(c["lvl"] == i for c in words) for i, n in enumerate(PER_LEVEL)]
rows, level = [], 0
ranked = sorted(freq, key=lambda l: -sum(freq[l].values()))
for rank, lemma in enumerate(ranked, 1):
    cat = max(freq[lemma], key=freq[lemma].get)
    if cat.split(":")[0] in ("ART", "ONO") or lemma.endswith("'") or lemma in done:
        continue
    while level < 6 and not room[level]:
        level += 1
    if level == 6:
        break
    rows.append((rank, lemma, cat, genre.get((lemma, cat), ""), level))
    room[level] -= 1

assert len(rows) + len(words) == sum(PER_LEVEL)
with open(ROOT / "docs" / "frances-candidatas.csv", "w", encoding="utf-8", newline="") as out:
    w = csv.writer(out, lineterminator="\n")
    w.writerow(["rango", "lema", "categoria", "genero", "nivel"])
    w.writerows(rows)
print(len(rows), "candidatas;", collections.Counter(r[4] for r in rows))
