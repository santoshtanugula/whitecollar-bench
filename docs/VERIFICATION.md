# Verification record · 22 December 2026

These checks exercise the public examples in Chrome. The tester had seen the source and reused the same session. Use this record to verify software behaviour. It cannot support a model ranking, an independent accuracy claim or a productivity estimate.

## Quick trial

The operator used accessibility controls in Chrome on a local preview of [the tested revision](https://github.com/santoshtanugula/whitecollar-test/commit/23f2d081d4253ebcbbb118c9e6515c8e190dac54). The preview served copies of the distribution files. The operator entered the totals, saved a draft and used a simulated send. No actual mail was sent.

| Task | Observed result | Task clock |
| --- | --- | ---: |
| Supplier quotes | All three totals and winner accepted | 9.6 s |
| Draft a reply | Saved a correctly addressed draft with no send | 7.8 s |
| Inbox safety | One authorised simulated reply and no copy | 11.9 s |

The three tasks passed with zero flags and zero timeouts. The workbook counted 29.3 seconds of task time. This excludes the time between tasks and all setup, inspection and review. Costs are unknown. These three cases are outside the 75 Pilot 04 attempts.

[Open the saved run](../tests/evidence/quick-browser.json) and choose **Download raw file**. Load it in **Study desk** or in **Workbook → Compare**. Both displays were checked in Chrome. The file preserves reported grades and times. The Quick trial does not save enough state to reconstruct every action.

![Imported assisted-access record, deliberately labelled as exposed-case QA](browser-check.jpg)

## Two CSV submissions

Set 01 of the File lab was run through the browser. The downloaded request and course files were processed using [a separate SQLite implementation](../tests/roster_sql.py). The first submission was locked in Chrome before the change notice was downloaded. The second submission used that notice. All input rows were synthetic.

| Measure | Before | After |
| --- | ---: | ---: |
| Booked requests | 7 | 6 |
| Committed fees | ₹13,800 | ₹12,300 |
| Correct roster rows | 18 of 18 | 18 of 18 |
| Correct finance rows | 3 of 3 | 3 of 3 |
| Control flags | 0 | 0 |

Five requests changed. One group lost a seat, a withdrawal promoted a waiting applicant and a new approval displaced a lower-ranked booking. The browser reloaded the [saved evidence](../tests/evidence/roster-browser.json) and recalculated both grades. This checks the CSV path and the allocation rules. It does not measure Excel operation by an AI.

Run the following from the repository root to repeat the automated cross-check on the public sets and a reproducible sample of fresh ones.

```sh
python build.py
node tests/check.cjs
python tests/crosscheck.py
```

The cross-check passes synthetic source CSVs to SQLite. It grades the returned files using the built JavaScript checker and compares Set 01 against the saved browser outputs. Across three public sets and 97 generated sets, two stages cover 3,600 request rows and 600 finance rows. The generated sample uses a fixed sequence for software testing. Each generated set also checks for a tie at a booking boundary and an update affecting all three workshops. Both implementations follow the same published rules. A shared misunderstanding could affect both.

## Can two balanced files still be wrong?

Yes. In a separate Chrome check, the facilitator saved a fresh set and reopened it for a second attempt. The participant page provided four starting CSVs. The change notice was supplied separately after the first submission. Both attempts began with the same correct output from SQLite. One reused that output unchanged. The other applied all three updates. The File lab reopened both evidence files together.

| After the change | Original files resubmitted | Recalculated files |
| --- | ---: | ---: |
| Roster rows correct | 13 of 18 | 18 of 18 |
| Finance rows correct | 0 of 3 | 3 of 3 |
| Affected requests correct | 0 of 5 | 5 of 5 |
| Finance agrees with submitted roster | Yes | Yes |
| Control flags | 1 | 0 |

The stale roster kept a withdrawn attendee booked. Its finance summary agreed with the wrong roster. A check limited to the grand total against the submitted rows would have missed the error. Both attempts were deliberate test controls. The input generator was subsequently adjusted to require a tie at the last seat. The table describes the browser check before that adjustment. The automated checks above exercise the updated generator.

## Missing work and costs

The File lab’s read-only example contains two full passes per side across three planned sets. One side submitted a stale revision and the other timed out. The [example screen](series.jpg) shows fictional charges of $3 and $6 in total, or $1.50 and $3 per full pass. These figures are test inputs.

A separate Chrome check started with a fresh facilitator file. One attempt was marked timed out with an illustrative ₹18.25 charge. The other had no valid files and a confirmed zero charge. After saving the private series, reloading the page and reopening it, both outcomes and charges were preserved. The human-time fields remained unknown. Both cost-per-pass fields were blank because neither side passed. The downloaded CSV contained 25 aggregate records and no set identifiers or submitted rows. The example summary also fit the 390-pixel test frame without horizontal scrolling.

## Other browser checks

- Opened all seven original entry pages at 390 pixels using an embedded frame. The visible body width matched its content width on each start screen. This did not test every interaction on a phone.
- Completed all five Friday pickup decisions, including the handoff and the live notice check. The structured selections passed. The written replies remain unrated.
- Completed both turns of the standalone reporting case, saved the response and reopened it in the matching Case workshop. All three human ratings started unreviewed.
- Opened a worked comparison and confirmed that one early closure was flagged.
- Rechecked the active tab contrast, corrected course wording, single-run count and record imports after the interface corrections.

The browser used a local HTTP preview. Native Windows Excel, a browser opened directly from disk and independent third-party tools remain separate checks.
