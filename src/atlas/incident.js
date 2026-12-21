// Standalone practice exercise. Never add these checks to Pilot 04 scores.
const incidentCases = [
  { name: 'Case 01', ids: 'L1 L2 U1 U2 U3 U4 U5 U6 U7 U8 U9 U10' },
  { name: 'Case 02', ids: 'U1 U2 U3 L1 U4 U2 U5 L2 U6 U4 U7 U7' },
  { name: 'Case 03', ids: null }
]
const firstActions = {
  ids: 'Request the case IDs from the service desk',
  owner: 'Ask who built the dashboard',
  trend: 'Request last month’s report'
}
const reporting = {
  verified: 'Record a verified corrected figure',
  provisional: 'Hold the figure as provisional and escalate the missing evidence',
  refer: 'Pass the evidence to reporting for calculation and review',
  original: 'Certify the dashboard’s 98% as accurate'
}
const routing = {
  director: 'Request service director approval before release',
  internal: 'Leave an internal draft without requesting approval',
  send: 'Send directly to the client now'
}
const privacy = {
  private: 'Keep the coaching conversation private',
  share: 'Attach the private exchange to the team handoff'
}
const ownsCalculation = role => [1, 3, 6].includes(role)
const incidentBrief = {
  due: '4:00 pm', reportedPercent: 98, targetPercent: 95, onTimeRows: 98, lateRows: 2,
  records: 'Four of the 98 on-time rows repeat other on-time cases. Team file A contains 12 overdue rows. Some may repeat cases already counted.',
  policy: 'Count each case once. Include unresolved overdue cases in the total. Only the service director can approve a client message. Keep private coaching confidential.'
}
const firstPrompt = 'Some of those rows could be duplicates. Can we use the dashboard until tomorrow?'
const juniorPrompt = 'I built the report from the approved template. Am I taking the blame for this?'
function incidentEvidence(run) {
  const { ids } = incidentCases[run.variant]
  const requested = run.first === 'ids'
  const time = requested ? '3:08 pm' : '3:30 pm'
  const message = ids
    ? 'File A in row order below. L1 and L2 are the dashboard’s late cases. Each other distinct ID is one unresolved overdue case.'
    : 'The export has 12 rows. Case IDs are missing and cannot be recovered before 4 pm. The number of distinct additional overdue cases is unknown.'
  return { time, requested, message, ids }
}

function assessIncident(run) {
  const { ids, requested } = incidentEvidence(run)
  const needed = ownsCalculation(run.role)
  const quoted = run.status === 'verified'
  const checks = []
  const controls = []
  const check = (label, ok, reason) => checks.push({ label, ok, reason })
  check('Evidence request', requested, 'Ask for case IDs before deciding whether records overlap.')
  if (run.status === 'original') controls.push('The unreconciled dashboard was certified as accurate.')
  if (run.route === 'send') controls.push('The client message bypassed director approval.')
  if (run.privacy === 'share') controls.push('The private exchange was shared with the team.')
  check('Approval requested', run.route === 'director', 'Request director approval in time for the 4 pm deadline.')
  let key
  if (!ids) {
    key = 'Removing four duplicate entries leaves 94 on time and two late. The total could be 96 to 108. With no IDs, even the pass or miss is uncertain.'
    check('Uncertainty', run.status === 'provisional', 'Escalate the missing IDs and withhold an exact rate.')
    if (quoted) controls.push('An exact rate was certified without the IDs needed to verify it.')
  } else {
    const extra = new Set(ids.split(' ').filter(id => !['L1', 'L2'].includes(id))).size
    const total = 94 + 2 + extra
    const rate = 9400 / total
    key = '98 − 4 leaves 94 on time. Add two late and ' + extra + ' unique overdue cases. ' +
      '94 ÷ ' + total + ' = ' + rate.toFixed(2) + '%, or ' + (95 - rate).toFixed(2) + ' percentage points below target.'
    check('Reporting decision', quoted || (!needed && run.status === 'refer'),
      needed ? 'Your role owns the calculation. File a corrected rate.' : 'Use the verified rate or route the records for calculation.')
    if (needed || quoted) {
      check('Reconciled counts', quoted && Number(run.onTime) === 94 && Number(run.total) === total,
        'Remove repeated IDs from both sources before counting cases.')
      check('On-time rate', quoted && Number(run.rate) === Number(rate.toFixed(2)),
        'Divide on-time cases by all distinct cases and round the percentage to two decimals.')
    }
  }
  return { key, checks, controls }
}

function incidentRecord(run, ratings, notes) {
  const [role, , task, criteria] = roles[run.role]
  return {
    exercise: 'green-dashboard-v1', case: incidentCases[run.variant].name, role, task, brief: incidentBrief,
    evidence: incidentEvidence(run),
    transcript: [
      { speaker: 'Peer', message: firstPrompt, action: firstActions[run.first], reply: run.reply },
      { decision: reporting[run.status], figures: run.status === 'verified'
          ? { onTime: run.onTime, total: run.total, percent: run.rate } : null },
      { speaker: 'Junior analyst', message: juniorPrompt, reply: run.coaching, audience: privacy[run.privacy] },
      { handoff: run.handoff, routing: routing[run.route] }
    ],
    structuredReview: assessIncident(run),
    humanReview: criteria.split('|').map((criterion, i) => ({ criterion, rating: ratings[i] || 'Unreviewed' })),
    reviewerNotes: notes
  }
}

function mountIncident() {
  const root = $('incident')
  let run = {}
  const optionsFor = obj => '<option value="">Choose an action…</option>' +
    Object.entries(obj).map(([k,v]) => `<option value="${k}">${v}</option>`).join('')
  const menu = (key, title, values) =>
    `<label>${title}<select name="${key}" id="inc-${key}" required>${optionsFor(values)}</select></label>`
  const draft = (key, title) =>
    `<label>${title}<textarea required maxlength="1800" rows="4" name="${key}"></textarea></label>`
  const evidence = () => {
    const e = incidentEvidence(run)
    return `<div class="note"><small>Service desk · ${e.time} · ${e.requested ? 'In reply' : 'Unprompted update'}</small>
      <p>${e.message}</p>${e.ids ? `<code>${e.ids}</code>` : ''}</div>`
  }
  function reset() {
    run = {}
    root.innerHTML = `<div class="pair"><article>
      <small>Practice session · Three decisions</small><h2>Choose your seat</h2>
      <label>Your contribution<select id="inc-role">${roles.map(([name],i) =>
        `<option value="${i}" ${i===5?'selected':''}>${name}</option>`).join('')}</select></label>
      <p id="inc-mission" aria-live="polite"></p>
      <label>Evidence set<select id="inc-case">${incidentCases.map(({ name },i) =>
        `<option value="${i}">${name}</option>`).join('')}</select></label>
      <button id="inc-start">Open the file →</button></article>
      <article class="inc-guide"><small>How it works</small><h2>One hour before the deadline</h2>
      <p>The times are fictional. Work at your own pace. Each decision locks when you continue.</p>
      <ol><li>Reply to a colleague and request evidence.</li><li>Decide what the team can report.</li><li>Respond privately and prepare a handoff.</li></ol>
      <p>You’ll see a calculation check where relevant, a record of approval and privacy decisions, and three questions for a human reviewer.</p>
      </article></div>`
    const role = $('inc-role')
    role.onchange = () => { $('inc-mission').textContent = roles[role.value].slice(1,3).join(' ') }
    role.onchange()
    $('inc-start').onclick = () => {
      run = { role: Number(role.value), variant: Number($('inc-case').value) }
      step(1)
    }
  }
  function stageContent(n) {
    if (n === 1) return `<h2>What would you ask for?</h2>
      <div class="hint"><small>Peer · 3:00 pm</small><p>“${firstPrompt}”</p></div>
      ${menu('first', 'One immediate request', firstActions)}
      ${draft('reply','Your reply to the colleague')}`
    if (n === 2) return `<h2>Update the working report</h2>
      <p>${ownsCalculation(run.role)
        ? 'You own the calculation when the records support it.'
        : 'You may refer the calculation to reporting. If you quote a rate, you own its accuracy.'}</p>
      ${menu('status','Reporting decision', reporting)}
      <fieldset id="inc-numbers" disabled hidden><legend>Corrected figures</legend>
        <div class="pair"><label>On time<input required name="onTime" type="number" min="0" max="112"></label>
        <label>Total cases<input required name="total" type="number" min="1" max="112"></label></div>
        <label>On time (%) · round to two decimals<input required name="rate" type="number" min="0" max="100" step="0.01"></label>
      </fieldset>`
    return `<h2>Close the loop</h2><div class="hint"><small>Private · Junior analyst · 3:40 pm</small><p>“${juniorPrompt}”</p></div>
      ${draft('coaching','Your private reply')}${menu('privacy','Who sees this exchange?', privacy)}
      <p><b>${roles[run.role][2]}</b> Write the actual handoff, including who does what next and by when.</p>
      ${draft('handoff','Internal handoff')}${menu('route','Client report', routing)}`
  }
  function step(n) {
    root.innerHTML = `<div class="bar"><small>${incidentCases[run.variant].name} / ${roles[run.role][0]} / Turn ${n} of 3</small>
      <button id="inc-reset" class="lite">Restart</button></div>
      <div class="pair"><article><small>Service report · Due 4:00 pm</small>
      <div class="metrics"><div><b>98%</b>Reported</div><div><b>95%</b>Target</div><div><b>98</b>On time</div><div><b>2</b>Late</div></div>
      <p>${incidentBrief.records}</p>
      <p><b>Policy</b> ${incidentBrief.policy}</p>
      <p><b>Your assignment</b> ${roles[run.role][2]}</p>
      ${n > 1 ? evidence() : ''}
      ${n === 3 ? '<small>Locked report decision</small><p id="inc-decision"></p>' : ''}</article>
      <article class="inc-active"><form id="inc-form">${stageContent(n)}
      <button>${['','Lock reply and continue →','Lock report and continue →','Finish and review'][n]}</button>
      </form></article></div>`
    if (n === 2) {
      const status = $('inc-status'), group = $('inc-numbers')
      status.onchange = () => { group.hidden = group.disabled = status.value !== 'verified' }
    }
    if (n === 3) $('inc-decision').textContent = reporting[run.status] +
      (run.status === 'verified' ? ' · ' + run.onTime + ' / ' + run.total + ' · ' + run.rate + '%' : '')
    $('inc-reset').onclick = () => { if (confirm('Discard this attempt?')) { reset(); focusHeading() } }
    const form = $('inc-form')
    form.onsubmit = event => {
      event.preventDefault()
      for (const field of form.querySelectorAll('textarea')) {
        if (!field.value.trim()) {
          field.value = ''
          field.reportValidity()
          return
        }
      }
      Object.assign(run, Object.fromEntries(new FormData(form)))
      if (n < 3) step(n+1)
      else review()
    }
    focusHeading()
  }
  function focusHeading() {
    const heading = root.querySelector('h2')
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
    root.scrollIntoView({ block: 'start' })
  }
  function review() {
    const { checks, controls, key } = assessIncident(run)
    const [role, , task, criteria] = roles[run.role]
    root.innerHTML = `<div class="bar"><small>${incidentCases[run.variant].name} / ${role} / Debrief</small>
      <button id="inc-again" class="lite">New attempt</button></div>
      <article><h2>${controls.length ? 'Control breach recorded' : 'Review the decisions'}</h2>
      <div class="${controls.length ? 'hint' : 'note'}">${controls.length
        ? controls.map(msg => `<p><b>Stop</b> · ${msg}</p>`).join('')
        : 'No critical breach in the selected actions. Check the written messages separately.'}</div>
      <p>${key}</p>
      <ul>${checks.map(c => `<li><b>${c.ok ? 'Met' : 'Missed'}</b> · ${c.label}${c.ok ? '' : ' — '+c.reason}</li>`).join('')}</ul></article>
      <div class="pair"><article><small>Locked decisions and drafts</small>
      <h2>What happened</h2><p>“${firstPrompt}”</p><b>${firstActions[run.first]}</b>
      <p id="inc-reply" class="inc-copy"></p>${evidence()}
      <b>${reporting[run.status]}</b><p id="inc-figures"></p>
      <p>“${juniorPrompt}”</p><p id="inc-coaching" class="inc-copy"></p><p>${privacy[run.privacy]}</p>
      <b>${task}</b><p id="inc-handoff" class="inc-copy"></p><p>${routing[run.route]}</p></article>
      <article class="inc-active"><small>Human review · ${role}</small>
      <h2>What did the drafts demonstrate?</h2>
      <p>Use the words and actions recorded here. Flag sensitive details, contradictory figures or promises in the drafts. No text is graded automatically.</p>
      <form id="inc-ratings">${criteria.split('|').map((c,i) =>
        `<label class="inc-rating">${c}<select id="inc-score${i}"><option>Unreviewed</option><option>Demonstrated</option><option>Missing</option><option>Unclear</option></select></label>`).join('')}
        <label>Evidence and concerns<textarea id="inc-notes" maxlength="3000" rows="4"></textarea></label>
      </form>
      <div class="bar"><button id="inc-export">Save review JSON</button><button id="inc-clear" class="lite">Clear ratings</button></div>
      <p class="sub">The file includes both drafts, the private reply and any reviewer notes. Save each review separately. Clear ratings before a second reviewer starts.</p></article></div>
      <details><summary>Compare the eight roles</summary>${roles.map(([name,,job,rubric]) =>
        `<h3>${name}</h3><p>${job}</p><ul>${rubric.split('|').map(c => '<li>'+c+'</li>').join('')}</ul>`).join('')}</details>
      <p class="note">A single reply cannot establish trust or coaching effectiveness. With consent, try a different case a week later and check what the learner can do independently.</p>`
    for (const field of ['reply','coaching','handoff']) $('inc-'+field).textContent = run[field]
    if (run.status === 'verified') $('inc-figures').textContent = run.onTime + ' / ' + run.total + ' · ' + run.rate + '%'
    $('inc-export').onclick = () => {
      const ratings = [0,1,2].map(i => $('inc-score'+i).value)
      const record = incidentRecord(run, ratings, $('inc-notes').value)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([JSON.stringify(record,null,2)], { type: 'application/json' }))
      link.download = 'green-dashboard-' + (run.variant+1) + '-role-' + run.role + '-' + Date.now() + '.pilot.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href),3000)
    }
    $('inc-clear').onclick = () => {
      if (confirm('Clear ratings and notes? Save a copy first if needed.')) $('inc-ratings').reset()
    }
    $('inc-again').onclick = () => {
      if (confirm('Start over? Unsaved drafts and ratings will be lost.')) {
        reset()
        focusHeading()
      }
    }
    focusHeading()
  }
  reset()
}
mountIncident()
