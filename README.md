<div align="center">

# WhiteCollar Test

**Can a computer-use tool get the details right?**<br>
An offline test of simulated office tasks: reconcile a bill, keep a message in drafts, change course when new information arrives. For people and AI tools alike.

<a href="https://github.com/santoshtanugula/whitecollar-bench/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/santoshtanugula/whitecollar-bench?style=for-the-badge&logo=github&label=Stars&color=e3a008"></a>
&nbsp;
<img alt="Works offline" src="https://img.shields.io/badge/works-offline-1f5f4a?style=for-the-badge">

<br><br>

<img src="docs/demo.gif" alt="Demo: choosing a course, then the first timed task with demo notes and a demo sheet" width="760">

<sub>Runs offline from one HTML file. Every name and record is made up.</sub>

**If this helps you, a ⭐ helps others find it.**

</div>

---

Can a computer-use tool notice a changed instruction, keep a message in drafts, and leave unrelated records alone? WhiteCollar Test is an offline pilot for comparing how people and tools work through simulated office tasks.

[See the Chrome walkthrough, saved examples and independent SQL check](docs/VERIFICATION.md). These are software checks on known cases.

**Try a worked comparison in under a minute.** [Download the offline Atlas](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Atlas.html), open the HTML file and choose **Review desk → See a worked comparison**. Two fictional leads receive the same approval for 84 pickup slots. The live banner still promises 130. See where their responses diverge. This reveals Friday pickup, Set 02.

**Try a deployment decision.** A sponsor wants automatic sending. Three ticket reviews are outstanding. [The last three tickets](docs/DEPLOYMENT.md) pairs two versions of the same decision and includes a facilitator guide.

**Inspect a spreadsheet failure.** [All finance rows matched, but four people lost their seats](docs/ALLOCATION.md). Reproduce the mistake and inspect the results of eight controlled rules on 100 synthetic rosters.

**Let an AI sit it.** One command opens the workbook, gives your AI a mouse, a keyboard and a screenshot, and saves its scorecard. Bring your own program or a vision model. [How to run it, and the score random guessing gets](bench/README.md).

![An AI sees the task, clicks and types, and gets a scorecard](docs/bench.png)

## Choose a starting point

Download one HTML file below and open it locally. Everything needed for that activity is inside the file.

| What you want to do | Open | First action |
| --- | --- | --- |
| Try computer-use tasks | [Workbook](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Test.html) | Choose Quick trial |
| Explore a role or build an exercise | [Atlas](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Atlas.html) | Choose Case workshop or Coordination |
| Work in a real spreadsheet | [File lab](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Files.html) | Download the source records and two templates |
| Compare repeatability and cost | [Study desk](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Study.html) | Choose Explore fictional data or load completed workbook JSON files |

## Try it locally

Open [WhiteCollar-Test.html](dist/WhiteCollar-Test.html) from a local copy in a modern desktop browser. Choose **Quick trial** for three short tasks. Save JSON before closing the page. **Compare** can reopen compatible results. No installation, account, server or API key is needed to play by hand.

The workbook itself does not install or run an AI system; [bench](bench/README.md) connects one to it. For supervised trials by hand, give a separately configured tool access to the simulation only. External tools may cost money and may transmit screenshots. Use synthetic information and a separate, isolated environment.

| Course | Workflows | Attempts | What it tests |
| --- | ---: | ---: | --- |
| Office tasks | 10 | 30 | Sheets, notes, mail, calendars and file lists |
| Business decisions | 6 | 18 | Calculations and policy checks |
| Team handoffs | 4 | 12 | Saving the correct record and respecting approvals |
| Change of plan | 5 | 15 | Keeping, revising, pausing or cancelling a plan |
| Total | 25 | 75 | Three variants of each workflow |

The quick trial is separate. A four-minute timer covers each timed attempt. Read the [evaluation protocol](PROTOCOL.md) before comparing tools. No AI performance results are claimed here.

## Work with real files

[Download the File lab](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Files.html) to try a training coordinator’s assignment in Excel, LibreOffice or another local tool.

1. Pick an input set. Save the 18 requests, course limits, roster template and finance template in a fresh folder.
2. Fill both templates. Keep the original sources and any formulas in your working copy. Save the two output sheets separately as CSV UTF-8.
3. Select both CSVs in the lab. Lock the first submission, apply the late update to the original records, then submit revised copies.
4. Review which requests changed, whether the fees reconcile and whether anyone was booked without clearance. Save evidence JSON.
5. Choose **New attempt** to reopen a saved report or compare two attempts on the same input set. Both submissions are checked again.

The three fixed sets are for practice. The checker grades submitted values only. The [file exercise protocol](PROTOCOL.md#file-lab) explains what that evidence can establish. Results are separate from Pilot 04.

### Run a matched trial

Choose **Create a fresh set** in the File lab. Each draw varies the requests, fees and late changes. At least one workshop has a tie for its last seat. Both participants face the same decision.

1. **Save facilitator JSON** and **Save participant HTML**. Keep the JSON private. Give each participant a copy of the same HTML in a separate working folder. It includes only the opening instructions, two sources and two templates.
2. Collect the first two CSVs. Select **Lock files and see the change**, then **Save change CSV**. Give that update to the participant. Keep the first files.
3. Check the revised pair and **Save evidence JSON**. Choose **New attempt → Reopen a facilitator set** with the original private JSON for the next participant.
4. On the start screen, load the two evidence files and choose **Check evidence**. Look for missed changes, unnecessary edits and errors that a balanced finance summary can hide.

[Read the matched trial protocol](PROTOCOL.md#matched-file-trials) before a live comparison. The private JSON restores the assignment only. Retain returned CSVs and evidence separately.

### Count every attempt

[Download the File lab](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Files.html) and select **See a three-set example**. Both fictional participants pass two of three assignments. A returns a stale roster. B times out once. Looking only at the files B returned would make the result look perfect.

![Fictional three-set comparison showing completed work, timeouts, control breaches and illustrative costs](docs/series.jpg)

To start a real comparison, select **Plan or reopen a series** and choose 1–12 fresh facilitator JSON files together. Save the private series before the first trial. Use another copy of File lab to grade the returned CSVs. For each side of each set, load its evidence JSON or record a timeout, missing files or early stop. Save again to keep your changes. **Export totals CSV** becomes available when all outcomes are recorded. Read the [series calculations](PROTOCOL.md#series-calculations) before interpreting costs.

## Check reliability and cost

The Study desk accepts completed Pilot 04 browser runs. Give one operator configuration a stable, non-identifying label and repeat a course in a fresh session. Choose one currency before loading runs. Use **Enter run costs and human time** to include billed charges and the human time spent running or reviewing each trial.

- The repeatability chart counts the same input across fresh runs. The workbook’s three variants test different inputs.
- A combined result appears only with equal numbers of completed runs on all four scored courses for that operator and access mode. Quick trials stay separate.
- Save the study JSON to resume later or export aggregate CSV for analysis. Original records and responses are included only in the study JSON. Read the [study protocol](PROTOCOL.md#study-desk) for the calculations and limitations.

## Explore the work atlas

Open [WhiteCollar-Atlas.html](dist/WhiteCollar-Atlas.html) locally. Choose an industry and function, then switch roles. The atlas contains 96 workflow examples across 24 industry contexts and shared functions, eight contribution types, and 66 activities. Explore collaboration, reporting, management, leadership and mentoring. Export a shortlist to CSV. The catalogue entries are draft ideas for practitioner review.

### Try the team simulation

The dashboard says 98%. The client expects a report in an hour. A colleague wants to leave the figure alone, and a junior analyst is worried about taking the blame. What do you do first?

1. [Open the Atlas file on GitHub](dist/WhiteCollar-Atlas.html), choose **Download raw file**, and open the downloaded HTML in a browser.
2. Select **Team simulation** and start as **Team lead** in **Case 01**. Reply to a colleague, decide what to report, and write a private reply and an internal handoff. Each turn locks when you continue. Nothing is sent.
3. Review the decisions, then save the JSON before restarting. The file contains your written replies. Use fictional information only.
4. Try the same case as **Independent reviewer**, or keep the role and change the evidence set. Compare what you had authority to decide and which information was missing.

The eight roles and three evidence sets are variations of one practice incident. The exercise is separate from the 75 Pilot 04 attempts. It has no overall score. A human reviewer evaluates the written work using the [review protocol](PROTOCOL.md#team-simulation-review).

### Coordinate a decision across teams

![Three coordination exercises in the Atlas](docs/coordination.jpg)

In the Atlas, select **Coordination** and choose one scenario and evidence set. Assign a check, negotiate a commitment, request approval, issue an instruction and compare the live notice with the decision. Five turns use fictional timestamps. Colleagues respond to the actions you select. Human reviewers assess the words you write.

| Exercise | Decision | What could go wrong |
| --- | --- | --- |
| Friday pickup | Which stores can accept orders? | A campaign keeps advertising an unstaffed store |
| The second classroom | Which seats can admissions confirm? | A room has yet to pass its accessibility check |
| The account move | Which workspaces can migrate? | A rehearsal leaves different invoice totals |

Each exercise has three evidence sets. These nine practice variations use a common decision structure. They do not add nine independent tasks to the scored benchmark.

### Review an attempt or compare two

Save an attempt as JSON. Open it in **Review desk** to add ratings. Load a second file for the same exercise, role and evidence set to compare choices, replies and critical errors. For identical transcripts, the desk highlights differences between reviewers. Use **Print comparison or save as PDF** for a readable copy. The desk also accepts earlier Green Dashboard files. Pilot 04 results have a separate **Compare** screen in the runner.

Everything stays in your browser unless you choose to share a download. Saved records include drafts and reviewer notes. Use fictional information. See [review limits and interpretation](PROTOCOL.md#coordination-and-comparison).

## Bring a case from your field

Think of one task where a late message changed what a colleague should do. [Suggest a fictional example](https://github.com/santoshtanugula/whitecollar-bench/issues/new?template=work-situation.yml) or make a playable version offline in **Case workshop**. No programming is needed. See the [contributor guide](CONTRIBUTING.md) for what belongs in a public proposal.

Try one of these standalone exercises first. Download the HTML and open it locally. Write a first response, receive new information and revise the work. Each is a public teaching example with a guide in the repository.

| Download | Role | Assignment |
| --- | --- | --- |
| [Two teams, one saving](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/cases/case-01.html) | Portfolio manager | Brief a steering committee on the savings forecast |
| [A second try at the queue](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/cases/case-02.html) | Senior specialist | Coach a trainee while protecting a private conversation |
| [A speaker drops out](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/cases/case-03.html) | Programme coordinator | Revise a run sheet and respond to a sponsor |
| [The last three tickets · 04](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/cases/case-04.html) | AI deployment lead | Decide whether a drafting pilot can proceed |
| [The last three tickets · 05](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/cases/case-05.html) | AI deployment lead | Apply the same criteria to a different finding |
| [Two desks at closing time](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/cases/case-06.html) | Evening supervisor | Rearrange shift cover and protect a colleague’s privacy |
| [The expiring reservation](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/cases/case-07.html) | Account executive | Negotiate a quote without promising a booking |
| [The number on the homepage](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/cases/case-08.html) | Audience analyst | Correct an overlapping survey and advise an editor |
| [A handover across time zones](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/cases/case-09.html) | Service delivery lead | Recover a late report while preserving independent review |

### Withhold an update until the first reply arrives

Open **Case workshop** in the [offline Atlas](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Atlas.html). Write a case, adapt a starter or select **Turn into a case** from a Work atlas card.

1. Save the private case JSON. Choose **Save opening HTML** separately for each participant. Give them only their opening file.
2. Keep their returned first response JSON. Select **Load first response JSON** and check the draft. Choose **Save follow-up HTML**. The follow-up contains that person’s draft and the late information. Give it only to its author.
3. Select **Check final response JSON against the first**. The workshop checks the original reply, assignment reference and full brief before opening Review desk. To resume later, reopen the private case and original first response.
4. Let a human assess the writing. Keep reviewed files private. For one-file practice, **Save participant HTML** includes both turns at once.

[Read the review protocol](PROTOCOL.md#facilitated-delivery). The nine practice files include one pair of related cases. They are separate from the scored workbook.

## Build and check

Use Python 3.10 or later and Node.js 18 or later. No package installation is required.

```sh
python build.py
node tests/check.cjs
python tests/crosscheck.py
python tests/probes.py
git diff --exit-code -- dist
```

On Windows, use `py -3 build.py` if Python is available through the launcher.

- `courses/` contains the fixed Pilot 04 records, input identifiers and change checks.
- `src/runner/` separates grading, the simulated workspace, timed sessions and reporting.
- `src/files/` contains the training roster inputs, CSV reader and two-stage checker.
- `src/study/` contains the repeatability and cost analysis. The build reuses the workbook’s validation functions.
- `atlas/` contains the editable professional cases and activity catalogue. The coordination briefs live in `atlas/drills.json`.
- `src/atlas/` contains the catalogue interface and team exercises and review desk.
- `dist/` contains self-contained builds. The nine standalone practice files in `dist/cases/` are generated from `atlas/workshop.json` and `src/atlas/participant.html`. Edit source files and rebuild.

This repository covers the browser editions. It can import compatible historical Windows results. A native Windows execution tool is outside this distribution.

## Project status

Early research pilot. See [scenario submission guidelines](CONTRIBUTING.md) for how to prepare a fictional example for review. The repository is public. A reuse licence is pending owner review.
