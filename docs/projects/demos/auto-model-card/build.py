"""Writes docs/data.js from the three example cards and the trial results: python docs/build.py"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from modelcard.card import NAMES, markdown, show  # noqa: E402
from modelcard.notes import lookup  # noqa: E402

MODELS = {"credit": "Credit risk", "plants": "Native plants", "flights": "Flight delay"}


def tidy(value):
    return round(value, 4) if isinstance(value, float) else value


def one(folder, label):
    path = ROOT / "examples" / folder
    card = json.loads((path / "card.json").read_text())
    facts = card["facts"]
    groups = [{"title": card["titles"][key], "values": [
        {"name": name, "rows": row["rows"], "scores": {
            m: {k: tidy(s[k]) for k in ("value", "others", "gap", "low", "high", "matters_from", "verdict")}
            for m, s in row["scores"].items()}} for name, row in group["values"].items()]}
        for key, group in facts["groups"].items()]
    if "kinds" in facts:
        kinds = sorted(facts["kinds"].items(), key=lambda kv: kv[1]["scores"]["accuracy"]["value"])
        groups.insert(0, {"title": "Species", "values": [{"name": k, "rows": v["rows"], "scores": {"accuracy": {
            x: tidy(v["scores"]["accuracy"][x]) for x in ("value", "others", "gap", "low", "high", "matters_from", "verdict")}}}
            for k, v in kinds]})
    return {"label": label, "name": card["name"], "told": card["told"], "missing": card["missing"], "unit": card["words"].get("unit"),
            "rows": card["words"].get("rows", "rows"), "sizes": [facts["data"].get("train_rows"), facts["data"]["test_rows"]],
            "scores": [[NAMES[k], show(k, v["value"]), show(k, v["low"]), show(k, v["high"])]
                       for k, v in facts["scores"].items() if k in NAMES],
            "notes": [{"section": n["section"], "level": n["level"], "text": n["text"],
                       "from": [[p, tidy(lookup(facts, p))] for p in n["from"]]} for n in card["notes"]],
            "groups": groups, "markdown": markdown(card)}


faults = json.loads((ROOT / "drill/faults.json").read_text())
data = {"models": [one(*m) for m in MODELS.items()], "splits": faults["splits"], "faults": faults["faults"],
        "luck": json.loads((ROOT / "drill/luck.json").read_text())}
(ROOT / "docs/data.js").write_text(f"window.DATA = {json.dumps(data, separators=(',', ':'), ensure_ascii=False)};\n")
