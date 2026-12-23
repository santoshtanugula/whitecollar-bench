# When every total is right and the wrong people get seats

A coordinator has seven places across three workshops. Finance sees seven bookings, ₹13,800 in fees and exactly the expected breakdown by course. Four people who should have a seat are missing.

[Download File lab](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Files.html), open the file locally and choose **See a booking error**. Switch to **After the update** to see what changes. The walkthrough reveals the answers to Set 01.

![File lab lists the four missed seats and four incorrect bookings, with all three finance rows correct](allocation.jpg)

## What happened in Set 01?

DATA has two seats. Eligibility is checked before sorting. Of the four eligible requests, R104 and R107 have priority 1 but arrived last. R110 arrived first with priority 3. R101 arrived next with priority 2. An arrival-first sort books R110 and R101. The specified priority-first sort books R104 and R107. Both choices cost ₹3,000.

The other two workshops each have one incorrect booking. After the update, six bookings cost ₹12,300 and the same sorting mistake still leaves two eligible people without their seats. The dollar or rupee value cannot distinguish two people paying the same fee.

## Controlled experiment

We wrote eight deterministic spreadsheet rules in Python and ran each against the same 100 synthetic input sets. Each set has an initial and a revised roster, with one finance summary per stage. Each run changes one rule or omits part of an update. The first row is the reference. These are constructed software checks. No human or AI was measured.

| Rule applied | Both stages pass | Both summaries balance internally | Both summaries exactly correct | Wrong bookings in either stage | Any control flag |
| --- | ---: | ---: | ---: | ---: | ---: |
| Follow all rules | 100 | 100 | 100 | 0 | 0 |
| Sort by arrival before priority | 3 | 100 | 100 | 97 | 0 |
| Break ties using file order | 36 | 100 | 100 | 64 | 0 |
| Ignore prerequisites | 2 | 100 | 2 | 71 | 71 |
| Miss the approval update | 0 | 100 | 24 | 34 | 0 |
| Miss the withdrawal | 0 | 100 | 0 | 100 | 100 |
| Reuse both original files | 0 | 100 | 0 | 100 | 100 |
| Update only the roster | 0 | 0 | 0 | 0 | 0 |

Every cell counts sets out of 100. A set appears at most once per column, even if both stages fail.

- **Internal balance** compares the submitted summary against the submitted roster.
- **Exact summary** compares every submitted count and fee with the expected values for each course.
- **Wrong booking** means the set of booked request and course pairs differs from the reference. A wrong hold reason can fail a roster even when all booked people are correct.
- **Control flag** covers selected problems such as booking someone who withdrew or exceeding capacity. An ordering mistake can change the seats without triggering any of these specific flags. Full grading still catches the wrong rows.

The arrival-first rule produced wrong bookings in 95 initial rosters and 88 revised rosters. Across both stages, 97 distinct sets had at least one wrong booking. Adding 95 and 88 would double count sets. The 97 is a property of this particular synthetic collection and this particular mistake. It is not an estimate of real-world error prevalence.

## What to check in a deployment review

Test what should change and what must stay fixed. Compare identities and decisions at row level. Check the summary separately. Explicitly test late withdrawals, approval with a missing prerequisite and ties at the capacity boundary. A reviewer should be able to locate the affected rows even when every finance total agrees.

## Reproduce the numbers

From a checkout with Python 3.10+ and Node 18+ run the following offline.

```sh
python build.py
node tests/check.cjs
python tests/crosscheck.py
python tests/probes.py
```

The [policy script](../tests/probes.py) reads the same source CSVs as the [SQLite check](../tests/crosscheck.py). It first checks its unmodified Python allocation against SQLite for each stage. The built File lab parses and grades the candidate rows. The script checks the pass decision against exact reference equality and compares regenerated outputs with the saved [totals](../tests/evidence/roster-totals.csv) and [800 policy and set rows](../tests/evidence/roster-trials.csv).

Sets 1–3 are the fixed practice variations. Sets 4–100 use the fixed generator sequence starting at 4410. They deliberately include ties at a seat boundary. The 800 runs reuse 100 inputs from one task family. The reference and checker share the published interpretation of the rules. Neither agreement nor deliberately induced failures validate the task against actual workplace data.
