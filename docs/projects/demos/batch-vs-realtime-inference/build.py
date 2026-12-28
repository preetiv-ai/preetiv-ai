"""Writes docs/data.js from the measurements: python docs/build.py"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
data = {name: json.loads((ROOT / f"results/{name}.json").read_text()) for name in ("offline", "live")}
(ROOT / "docs/data.js").write_text(f"const RESULTS = {json.dumps(data, separators=(',', ':'))};\n")
