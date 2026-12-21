"""Cross-check CSV exports with an independent SQLite allocation and the real UI grader."""
import json
import subprocess
import tempfile
from pathlib import Path

from roster_sql import calculate

ROOT = Path(__file__).resolve().parents[1]
JS = """
const fs = require('node:fs')
const html = fs.readFileSync('dist/WhiteCollar-Files.html','utf8')
const script = html.split('<script>')[1].split('</script>')[0]
const core = script.slice(0, script.indexOf('const byId ='))
const {encodeFile, fileCase, requestHeader, courseHeader, changesHeader, readSubmission, gradeFiles,
  rosterHeader, summaryHeader} = new Function(core+'\\nreturn {encodeFile,fileCase,requestHeader,courseHeader,changesHeader,readSubmission,gradeFiles,rosterHeader,summaryHeader}')()
const input = JSON.parse(fs.readFileSync(0,'utf8'))
const cases = [0,1,2].map(fileCase)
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


def main():
    calculated = []
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        for sources in run_node(None):
            for name in ("requests", "courses", "changes"):
                (folder / f"{name}.csv").write_bytes(sources[name].encode("utf-8"))
            calculated.append([calculate(folder, False), calculate(folder, True)])
    outcomes = run_node(calculated)
    if len(outcomes) != 6 or any(not result["passed"] for result in outcomes):
        raise ValueError(f"File lab disagrees with SQL reference: {outcomes}")
    example = json.loads((ROOT / "tests/evidence/roster-browser.json").read_text(encoding="utf-8"))
    for idx, part in enumerate(calculated[0]):
        for key, rows in part.items():
            expected = [list(map(str, values)) for values in rows]
            if sorted(example["submissions"][idx][key]) != sorted(expected):
                raise ValueError(f"Chrome export differs in {key}, round {idx + 1}")
    print("SQLite agrees on 108 roster rows, 18 summary rows and the saved Chrome example.")


if __name__ == "__main__":
    main()
