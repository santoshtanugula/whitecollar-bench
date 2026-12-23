# Propose a work situation

Anyone familiar with a line of work can contribute. [Open the case idea form](https://github.com/santoshtanugula/whitecollar-bench/issues/new?template=work-situation.yml) to suggest a public outline. No code is required. Check existing issues first.

## What to include

Describe a situation that a colleague would recognise. Use fictional names, figures and records. Leave out confidential material, screenshots of real systems and identifying details.

1. Name the industry, function and contribution type.
2. Describe what triggered the work and what the person could decide independently.
3. Give the starting information, any later message and a proposed outcome.
4. Explain a plausible error, a valid alternative and the evidence a reviewer should inspect.
5. Include a check for an inappropriate action, such as sending a draft without approval.

## Try the idea privately

Use **Case workshop** in the [offline Atlas](https://github.com/santoshtanugula/whitecollar-bench/raw/refs/heads/main/dist/WhiteCollar-Atlas.html). Start from a blank form or choose **Turn into a case** on any Work atlas card. The card is a prompt. Add realistic invented records, limits on authority and an observable final deliverable.

1. Ask another practitioner to check whether there is enough information to act, whether more than one answer is defensible and whether the late update matters.
2. Save the private case JSON. Give a fresh opening HTML to each person who agrees to try the case. Keep the private guide separate.
3. Collect the first response JSON privately. Check the reply, then export a follow-up HTML only for that participant. Their original reply is in the file. Retain both returned JSON files. The exercise sends nothing automatically.
4. Reopen the private case in **Case workshop**, load the first and final responses in order and rate the writing in **Review desk**. Have another reviewer start with the same original files. Save both reviews separately. Compare the reviewed JSON files in Review desk.
5. Keep personal feedback, raw transcripts, reviewed records and private guides out of GitHub issues. For a public contribution, describe the decision and the kind of evidence that would help a reviewer.

## Editing the catalogue

A case entry in `atlas/cases.json` has six fields in order — sector or Shared, function, example practitioner, task, change and team outcome. The first version uses unique function names. Activity rows in `atlas/actions.json` hold the family, activity, role indices, channel, prompt and role check. Role order is defined in `src/atlas/catalog.js`.

For a new case in an existing function, submit the idea separately for review first. Update counts and tests when expanding the inventory. Keep the public pilot frozen. A changed scored course needs a distinct version, new identifiers, regression tests and an explicit compatibility decision before release.

## Controlled booking errors

[The allocation experiment](ALLOCATION.md) compares eight deterministic policies on 100 synthetic sets. The automated check replays 1,600 stages. Chrome displayed four missing seats at ₹13,800 initially and two at ₹12,300 after the update. The original and revised headings were checked and the missing-seat table fit a 390-pixel frame. These numbers describe the worked example and the test policies.
