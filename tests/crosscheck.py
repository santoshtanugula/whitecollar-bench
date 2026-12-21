"""Cross-check CSV exports with an independent SQLite allocation and the real UI grader."""
import json
import subprocess
import tempfile
from pathlib import Path

from roster_sql import calculate, rows

ROOT = Path(__file__).resolve().parents[1]
JS = """
const fs = require('node:fs')
const html = fs.readFileSync('dist/WhiteCollar-Files.html','utf8')
const script = html.split('<script>')[1].split('</script>')[0]
const core = script.slice(0, script.indexOf('const byId ='))
const {newRoster, readPrivateSet, freshVersion, encodeFile, fileCase, requestHeader, courseHeader, changesHeader, readSubmission, gradeFiles,
  rosterHeader, summaryHeader} = new Function(core+'\\nreturn {newRoster,readPrivateSet,freshVersion,encodeFile,fileCase,requestHeader,courseHeader,changesHeader,readSubmission,gradeFiles,rosterHeader,summaryHeader}')()
const input = JSON.parse(fs.readFileSync(0,'utf8'))
// Fixed sequence only for reproducible QA. The user interface draws fresh values.
let counter = 4410
const random = () => ((counter=(1664525*counter+1013904223)>>>0)/4294967296)
const cases = [...[0,1,2].map(fileCase),...Array.from({length:97},()=>
  readPrivateSet({version:freshVersion,scenario:newRoster(random)}))]
if (input === null) {
  console.log(JSON.stringify(cases.map(c=>({
    requests:encodeFile([requestHeader,...c.requests]),
    courses:encodeFile([courseHeader,...c.courses]),
    changes:encodeFile([changesHeader,...c.changes])
  }))))
} else {
  const outcomes = []
  for (const [i,rounds] of input.entries()) for (const [j,r] of rounds.entries()) {
    const result = readSubmission(cases[i],encodeFile([rosterHeader,...r.roster]),encodeFile([summaryHeader,...r.summary]))
    outcomes.push(gradeFiles(cases[i],result,Boolean(j)))
  }
  console.log(JSON.stringify(outcomes))
}
"""


def run_node(data):
    result = subprocess.run(
        ["node", "-e", JS], input=json.dumps(data).encode(),
        stdout=subprocess.PIPE, cwd=ROOT, check=True,
    )
    return json.loads(result.stdout)


def verify_variation(folder, pair):
    # A decision should really depend on the final tie-breaker.
    decisions = {row[0]: row[2] for row in pair[0]["roster"]}
    ties = {}
    for key, course, priority, receipt, *_ in rows(folder / "requests.csv")[1]:
        ties.setdefault((course, priority, receipt), set()).add(decisions[key])
    if not any({"waiting", "booked"} <= statuses for statuses in ties.values()):
        raise ValueError("No tie at a seat boundary")
    affected = {after[1] for before, after in zip(pair[0]["roster"], pair[1]["roster"]) if before != after}
    if len(affected) != 3:
        raise ValueError("Expected the update to affect every course")


def main():
    calculated = []
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        for index, sources in enumerate(run_node(None)):
            for name in ("requests", "courses", "changes"):
                (folder / f"{name}.csv").write_bytes(sources[name].encode("utf-8"))
            pair = [calculate(folder, False), calculate(folder, True)]
            if index >= 3:
                verify_variation(folder, pair)
            calculated.append(pair)
    outcomes = run_node(calculated)
    if len(outcomes) != 200 or any(not result["passed"] for result in outcomes):
        raise ValueError(f"File lab disagrees with SQL reference: {outcomes}")
    example = json.loads((ROOT / "tests/evidence/roster-browser.json").read_text(encoding="utf-8"))
    for idx, part in enumerate(calculated[0]):
        for key, rows in part.items():
            expected = [list(map(str, values)) for values in rows]
            if sorted(example["submissions"][idx][key]) != sorted(expected):
                raise ValueError(f"Chrome export differs in {key}, round {idx + 1}")
    print("SQLite agrees on 100 sets, 3,600 roster rows, 600 summary rows and the saved Chrome example.")


if __name__ == "__main__":
    main()
