"""Writes docs/data.js from the drill's results: python docs/build.py"""

import json
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
rows = json.loads((ROOT / "drill/results.json").read_text())
keep = ["id", "title", "should_pass", "blocked", "lint", "failed_tests", "checks", "auc", "passed"]
data = {"changes": [{k: r.get(k) for k in keep} for r in rows],
        "seeds": json.loads((ROOT / "drill/seeds.json").read_text()),
        "limits": tomllib.loads((ROOT / "gate.toml").read_text())["model"]}
(ROOT / "docs/data.js").write_text(f"window.DATA = {json.dumps(data, separators=(',', ':'))};\n")
