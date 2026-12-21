"""Build the offline runner and the public work atlas with Python 3.10+."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def inline(obj):
    # No user-supplied markup may terminate the HTML script tag.
    return json.dumps(obj).replace("<", r"\u003c")


def runner():
    scripts = ("scoring", "workspace", "session", "results")
    js = "".join(read(f"src/runner/{name}.js") for name in scripts)
    expected = json.loads(read("courses/manifest.json"))
    for key, digest in expected.items():
        obj = json.loads(read(f"courses/{key}.json"))
        if hashlib.sha256(json.dumps(obj).encode()).hexdigest() != digest:
            raise ValueError(f"Pilot 04 inputs changed in {key}. Version the course before comparing scores.")
        js = js.replace(f"@@{key}@@", inline(obj))
    return js


def atlas():
    data = {key: json.loads(read(f"atlas/{key}.json")) for key in ("cases", "actions")}
    for key, rows in data.items():
        if any(len(row) != 6 or not all(isinstance(x, str) and x.strip() for x in row) for row in rows):
            raise ValueError(f"Invalid row in {key}")
        if len({row[1] for row in rows}) != len(rows):
            raise ValueError(f"Duplicate label in {key}")
    catalog = read("src/atlas/catalog.js").replace("@@ATLAS@@", inline(data))
    return catalog + "\n" + read("src/atlas/incident.js")


def build():
    out = ROOT / "dist"
    out.mkdir(exist_ok=True)
    for app, file, js in [("runner", "WhiteCollar-Test", runner()), ("atlas", "WhiteCollar-Atlas", atlas())]:
        page = read(f"src/{app}/page.html").replace("@@CSS@@", read(f"src/{app}/screen.css"))
        result = page.replace("@@JS@@", js)
        target = out / f"{file}.html"
        target.write_bytes(result.encode("utf-8"))
        print(target.name, target.stat().st_size, "bytes")


if __name__ == "__main__":
    build()
