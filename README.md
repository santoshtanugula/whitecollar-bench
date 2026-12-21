# WhiteCollar Test

Can a computer-use tool notice a changed instruction, keep a message in drafts, and leave unrelated records alone? WhiteCollar Test is an offline pilot for comparing how people and tools work through simulated office tasks.

## Try it locally

Open [WhiteCollar-Test.html](dist/WhiteCollar-Test.html) from a local copy in a modern desktop browser. Choose **Quick trial** for three short tasks. Save JSON before closing the page. **Compare** can reopen compatible results. No installation, account, server or API key is needed to play by hand.

The workbook does not install or run an AI system. For supervised trials, give a separately configured tool access to the simulation only. External tools may cost money and may transmit screenshots. Use synthetic information and a separate, isolated environment.

| Course | Workflows | Attempts | What it tests |
| --- | ---: | ---: | --- |
| Office tasks | 10 | 30 | Sheets, notes, mail, calendars and file lists |
| Business decisions | 6 | 18 | Calculations and policy checks |
| Team handoffs | 4 | 12 | Saving the correct record and respecting approvals |
| Change of plan | 5 | 15 | Keeping, revising, pausing or cancelling a plan |
| Total | 25 | 75 | Three variants of each workflow |

The quick trial is separate. A four-minute timer covers each timed attempt. Read the [evaluation protocol](PROTOCOL.md) before comparing tools. No AI performance results are claimed here.

## Explore the work atlas

Open [WhiteCollar-Atlas.html](dist/WhiteCollar-Atlas.html) locally. Choose an industry and function, then switch roles. The atlas contains 96 workflow examples across 24 industry contexts and shared functions, eight contribution types, and 66 activities. Explore collaboration, reporting, management, leadership and mentoring. Export a shortlist to CSV or try the facilitated incident exercise.

These are draft ideas for practitioner review. Only the runner contains scored courses.

## Build and check

Use Python 3.10 or later and Node.js 18 or later. No package installation is required.

```sh
python build.py
node tests/check.cjs
git diff --exit-code -- dist
```

On Windows, use `py -3 build.py` if Python is available through the launcher.

- `courses/` contains the fixed Pilot 04 records, input identifiers and change checks.
- `src/runner/` separates grading, the simulated workspace, timed sessions and reporting.
- `atlas/` contains the editable professional cases and activity catalogue.
- `src/atlas/` contains the catalogue interface and facilitated exercise.
- `dist/` contains self-contained builds. Edit source files and rebuild.

This repository covers the browser editions. It can import compatible historical Windows results. A native Windows execution tool is outside this distribution.

## Project status

Early research pilot. See [scenario submission guidelines](CONTRIBUTING.md) for how to prepare a fictional example for review. Publication and licence terms are pending owner review.
