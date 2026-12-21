# Propose a work situation

Describe a situation that a colleague would recognise. Use fictional names, figures and records. Leave out confidential material, screenshots of real systems and identifying details.

1. Name the industry, function and contribution type.
2. Describe what triggered the work and what the person could decide independently.
3. Give the starting information, any later message and a proposed outcome.
4. Explain a plausible error, a valid alternative and the evidence a reviewer should inspect.
5. Include a check for an inappropriate action, such as sending a draft without approval.

A case entry in `atlas/cases.json` has six fields in order — sector or Shared, function, example practitioner, task, change and team outcome. The first version uses unique function names. Activity rows in `atlas/actions.json` hold the family, activity, role indices, channel, prompt and role check. Role order is defined in `src/atlas/catalog.js`.

For a new case in an existing function, submit the idea separately for review first. Update counts and tests when expanding the inventory. Keep the public pilot frozen. A changed scored course needs a distinct version, new identifiers, regression tests and an explicit compatibility decision before release.
