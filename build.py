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
    drills = json.loads(read("atlas/drills.json"))
    if not drills or len({item["id"] for item in drills}) != len(drills):
        raise ValueError("Each coordination exercise needs a distinct ID")
    required = ("title sector role objective unit a b evidence proof failure lead backup "
                "liaison director pressure constraint impact followup").split()
    for item in drills:
        if any(not isinstance(item.get(k), str) or not item[k].strip() for k in required):
            raise ValueError(f"Missing brief in {item['id']}")
        if any(type(item.get(k)) is not int or item[k] <= 0 for k in ("countA", "countB")):
            raise ValueError(f"Invalid capacity in {item['id']}")
    logic = read("src/atlas/coordination.js").replace("@@DRILLS@@", inline(drills))
    workshop = read("src/atlas/workshop.js")
    workshop = workshop.replace("@@WORKSHOP@@", inline(json.loads(read("atlas/workshop.json"))))
    workshop = workshop.replace("@@PARTICIPANT@@", inline(read("src/atlas/participant.html")))
    return "\n".join((catalog, read("src/atlas/incident.js"), logic, read("src/atlas/example.js"),
                      read("src/atlas/review.js"), workshop))


def study():
    # Reuse the frozen runner's pure grading and validation code without its browser UI.
    source = runner()

    def segment(start, end):
        first = source.index(start)
        return source[first:source.index(end, first)]

    core = (segment("const pack=", "function evaluate("),
            segment("const inputIDs=", "let session="),
            segment("function plan(", "function beginTask("),
            segment("function validate(", "function stats("))
    return "\n".join((*core, read("src/study/metrics.js"), read("src/study/desk.js")))


def file_lab():
    fresh = read("src/files/fresh.js").replace("@@ROSTER_TEMPLATE@@", inline(read("src/files/packet.html")))
    return "\n".join((read("src/files/grader.js"), fresh, read("src/files/series.js"),
                     read("src/files/series-desk.js"), read("src/files/allocation.js"),
                     read("src/files/desk.js")))


def starter_cases(out):
    # Keep the public example downloads identical to browser-generated participant files.
    visible = ("title industry department role authority brief first update deliverable").split()
    template = read("src/atlas/participant.html")
    target = out / "cases"
    target.mkdir(exist_ok=True)
    for i, example in enumerate(json.loads(read("atlas/workshop.json")), 1):
        brief = {key: example[key] for key in visible}
        payload = json.dumps(brief, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
        page = template.replace("__CASE_PAYLOAD__", payload)
        (target / f"case-{i:02}.html").write_bytes(page.encode("utf-8"))


def build():
    out = ROOT / "dist"
    out.mkdir(exist_ok=True)
    starter_cases(out)
    for app, file, js in [("runner", "WhiteCollar-Test", runner()), ("atlas", "WhiteCollar-Atlas", atlas()),
                          ("study", "WhiteCollar-Study", study()),
                          ("files", "WhiteCollar-Files", file_lab())]:
        css = read(f"src/{app}/screen.css")
        if app in ("study", "files"):
            css = read("src/atlas/screen.css").split("/* Team simulation */")[0] + css
        page = read(f"src/{app}/page.html").replace("@@CSS@@", css)
        result = page.replace("@@JS@@", js)
        target = out / f"{file}.html"
        target.write_bytes(result.encode("utf-8"))
        print(target.name, target.stat().st_size, "bytes")


if __name__ == "__main__":
    build()
