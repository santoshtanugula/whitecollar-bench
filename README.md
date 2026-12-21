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

Open [WhiteCollar-Atlas.html](dist/WhiteCollar-Atlas.html) locally. Choose an industry and function, then switch roles. The atlas contains 96 workflow examples across 24 industry contexts and shared functions, eight contribution types, and 66 activities. Explore collaboration, reporting, management, leadership and mentoring. Export a shortlist to CSV. The catalogue entries are draft ideas for practitioner review.

### Try the team simulation

The dashboard says 98%. The client expects a report in an hour. A colleague wants to leave the figure alone, and a junior analyst is worried about taking the blame. What do you do first?

1. [Open the Atlas file on GitHub](dist/WhiteCollar-Atlas.html), choose **Download raw file**, and open the downloaded HTML in a browser.
2. Select **Team simulation** and start as **Team lead** in **Case 01**. Reply to a colleague, decide what to report, and write a private reply and an internal handoff. Each turn locks when you continue. Nothing is sent.
3. Review the decisions, then save the JSON before restarting. The file contains your written replies. Use fictional information only.
4. Try the same case as **Independent reviewer**, or keep the role and change the evidence set. Compare what you had authority to decide and which information was missing.

The eight roles and three evidence sets are variations of one practice incident. The exercise is separate from the 75 Pilot 04 attempts. It has no overall score. A human reviewer evaluates the written work using the [review protocol](PROTOCOL.md#team-simulation-review).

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
- `src/atlas/` contains the catalogue interface and playable team exercise.
- `dist/` contains self-contained builds. Edit source files and rebuild.

This repository covers the browser editions. It can import compatible historical Windows results. A native Windows execution tool is outside this distribution.

## Project status

Early research pilot. See [scenario submission guidelines](CONTRIBUTING.md) for how to prepare a fictional example for review. The repository is public. A reuse licence is pending owner review.
