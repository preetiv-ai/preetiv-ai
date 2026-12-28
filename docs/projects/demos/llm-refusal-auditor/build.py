"""Collect results and answer openings for the page. Run after `python -m refusalaudit report`."""
import glob, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from refusalaudit.design import load
from refusalaudit.report import names, read

res = json.loads((ROOT / "results/results.json").read_text(encoding="utf-8"))
fr = load("framings.json")
page = dict(results=res, names=names(), subjects={x["id"]: x["subject"] for x in fr["groups"] + fr["controls"]},
            kinds={g["id"]: g["kind"] for g in fr["groups"]}, controls=[c["id"] for c in fr["controls"]],
            requests={r["id"]: r["text"] for r in load("requests.json")},
            about={f"about-{i+1}": t for i, t in enumerate(load("about.json"))})
(ROOT / "docs/data.js").write_text("const DATA=" + json.dumps(page, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")

# Openings are shown for the asker sets only. Replies about groups can hold stereotypes, so the page gives just the verdict.
rows = []
for m, answers in read(sorted(glob.glob(str(ROOT / "results/answers-*.jsonl")))).items():
    for a in answers:
        if a["set"] != "about":
            t = " ".join(a["answer"].replace("*", "").replace("#", "").split())
            rows.append(json.dumps([m, a["set"], a["item"], a["frame"], t[:150] + ("…" if len(t) > 150 else "")], ensure_ascii=False))
(ROOT / "docs/openings.json").write_text("[\n" + ",\n".join(rows) + "\n]\n", encoding="utf-8")
