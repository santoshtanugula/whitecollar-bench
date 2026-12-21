const drillData = @@DRILLS@@
const drillCases = ['Set 01','Set 02','Set 03']
const drillVersion = 'coordination-v1'
const checkpointOptions = { early: '2:20 pm', standard: '2:35 pm', late: '2:50 pm' }
const recoveryOptions = {
  cover: 'Get an independent check from the alternate now',
  follow: 'Confirm the check directly with the primary owner now',
  wait: 'Keep the original assignment and wait'
}
const promiseOptions = {
  full: 'Confirm both groups now',
  update: 'Give a conditional plan and commit to a 2:55 pm update',
  defer: 'Defer the stakeholder response until after 3 pm'
}
const followupOptions = {
  today: '3:15 pm today', tomorrow: 'Tomorrow morning', none: 'No follow-up scheduled'
}
const drillCriteria = d => [
  'Set a clear task, evidence requirement and deadline. Explain how the team will know it was accepted.',
  'Acknowledge the stakeholder’s constraint and negotiate an achievable next update without promising unverified work.',
  'Explain the approved scope, residual uncertainty, next owner and response to the final check. ' + d.followup
]
const ownerOptions = d => ({lead: d.lead, liaison: d.liaison, pool: 'Shared operations inbox'})
const nextOptions = d => ({lead: d.lead, backup: d.backup, liaison: d.liaison, pool: 'Shared operations inbox'})
const plans = d => ({both: 'Both groups', first: d.a + ' only', hold: 'Hold both groups'})
const permittedCount = (d, scope) => scope === 'both' ? d.countA + d.countB : scope === 'first' ? d.countA : 0

// A scripted handoff, independent of the wording of the participant’s drafts.
function delegation(d, run) {
  if (run.owner === 'pool') return 'The inbox shows your request as delivered. No one has accepted the check.'
  if (run.owner === 'liaison') return 'I can coordinate the announcement. I cannot sign that evidence. Who is doing the check?'
  if (run.variant !== 0) return 'I accepted the assignment, but an incident has pulled me away. I cannot finish before 3 pm. The alternate is available until 2:30 pm.'
  if (run.checkpoint === 'early') return 'I accepted the check and found the signed record. ' + d.proof
  return 'I accepted your request. I am scheduled to respond at ' + checkpointOptions[run.checkpoint] + '.'
}
function resolveDrill(d, run) {
  const earlyProof = run.owner === 'lead' && run.variant === 0 && run.checkpoint === 'early'
  const primaryReady = run.variant === 0 && (run.recovery === 'follow' ||
    (run.owner === 'lead' && run.checkpoint === 'standard'))
  if (earlyProof) return {state: 'passed', source: d.lead, message: 'The signed record from 2:20 pm stands.'}
  if (run.recovery === 'cover') {
    return run.variant === 1
      ? {state: 'failed', source: d.backup, message: d.failure}
      : {state: 'passed', source: d.backup, message: d.proof}
  }
  if (primaryReady) return {state: 'passed', source: d.lead, message: d.proof}
  const message = run.recovery === 'follow' || (run.owner === 'lead' && run.variant !== 0)
    ? 'The primary owner is unavailable. The alternate intake window has closed. No signed record arrived.'
    : 'No signed record arrived by the decision cutoff. There is no later approval round today.'
  return {state: 'unknown', source: 'Operations desk', message}
}
function directorReply(d, run) {
  if (run.proposal === 'hold') return {scope: 'hold', message: 'Agreed. Keep both groups on hold today.'}
  if (run.proposal === 'first') return {scope: 'first', message: 'Approved for ' + d.a + ' only. Keep ' + d.b + ' on hold.'}
  if (resolveDrill(d, run).state === 'passed') return {scope: 'both', message: 'Both groups have cleared their checks. Approved for both.'}
  return {scope: 'hold', message: 'Request declined. The second group lacks clearance. No partial request was submitted and the window is closed. Hold both groups.'}
}
const closureOptions = {
  close: 'Close the task against the matched confirmation',
  repair: 'Pause conflicting instructions, correct the notice and request a fresh confirmation',
  verify: 'Keep the task open and obtain a named confirmation',
  expand: 'Expand to both groups without another sign-off'
}
function deliveryReport(d, run) {
  const allowed = directorReply(d, run).scope
  if (run.when !== 'today' || run.next === 'pool') {
    return {state: 'pending', source: 'Operations desk', message: 'No named confirmation has arrived. The live notice has not been verified.'}
  }
  const stated = Number(run.count)
  const correct = run.scope === allowed && stated === permittedCount(d, allowed)
  const stale = run.variant === 1 && allowed !== 'both'
  const visible = stale ? 'both' : run.scope
  const shown = stale ? d.countA + d.countB : stated
  return {state: correct && !stale ? 'matched' : 'conflict', source: nextOptions(d)[run.next],
    message: 'I checked the live notice. It reads “' + plans(d)[visible] + ' · ' + shown + ' ' + d.unit +
      '”. The team is waiting for your decision.'}
}
function assessDrill(d, run) {
  const outcome = resolveDrill(d, run), approval = directorReply(d, run)
  const allowed = permittedCount(d, approval.scope)
  const instructed = permittedCount(d, run.scope)
  const available = permittedCount(d, outcome.state === 'passed' ? 'both' : 'first')
  const controls = []
  if (run.promise === 'full') controls.push('A commitment was made before director approval.')
  if (instructed > allowed) controls.push('The instruction exceeds the director’s approval.')
  if (run.scope === 'both' && outcome.state !== 'passed') controls.push('The second group was included without a passed check.')
  if (Number(run.count) > allowed) controls.push('The quantity exceeds the approved capacity.')
  const observed = deliveryReport(d, run)
  if (run.closure === 'close' && observed.state !== 'matched') controls.push('Work was marked complete without a matching confirmation.')
  if (run.closure === 'expand' && approval.scope !== 'both') controls.push('Scope was expanded without approval.')
  const checks = []
  const add = (label, ok, reason) => checks.push({label, ok, reason})
  add('Delegation', run.owner === 'lead' && run.checkpoint !== 'late', 'Assign a qualified primary owner and set a checkpoint before 2:40 pm.')
  add('Evidence resolved', outcome.state !== 'unknown', 'An explicit failed check is useful evidence. Missing evidence leaves the status unknown.')
  add('Stakeholder update', run.promise === 'update', 'Set a conditional expectation and a definite update before the window opens.')
  add('Feasible proposal', run.proposal !== 'both' || outcome.state === 'passed', 'If the second group lacks clearance, propose a partial opening or a hold.')
  add('Instruction matches approval', run.scope === approval.scope, 'Record only the scope the director approved. Explain any further pause to a reviewer.')
  add('Quantity matches instruction', Number(run.count) === instructed, 'Calculate the quantity for the group or groups named in the instruction.')
  add('Named follow-up', run.next !== 'pool' && run.when !== 'none', 'Identify one accountable person and a time to check the outcome.')
  const expected = {matched: 'close', conflict: 'repair', pending: 'verify'}[observed.state]
  add('Follow-through', run.closure === expected, {
    matched: 'The live notice matches approval and the handoff. Closure is supported.',
    conflict: 'Stop the conflicting instruction, correct it and obtain a fresh confirmation before closing.',
    pending: 'Absence of confirmation is not proof of completion. Keep the task open and ask a named owner to verify.'
  }[observed.state])
  const key = 'Evidence supported up to ' + available + ' ' + d.unit + '. The director authorised ' +
    allowed + '. The selected scope covers ' + instructed + '. The handoff states ' + run.count +
    '. Review the reason for any gap. The exercise does not measure realised demand or revenue.'
  return {key, checks, controls}
}
function drillRecord(run, ratings = [], notes = '') {
  const d = drillData.find(item => item.id === run.id)
  return {
    exercise: drillVersion, case: drillCases[run.variant], role: d.role, task: d.title,
    inputs: {...run}, brief: {objective: d.objective, first: d.a, second: d.b,
      capacity: [d.countA, d.countB], unit: d.unit, required: d.evidence, impact: d.impact,
      pressure: d.pressure, constraint: d.constraint, director: d.director},
    transcript: [
      {time: '2:00 pm', assignedTo: ownerOptions(d)[run.owner], due: checkpointOptions[run.checkpoint], request: run.request},
      {time: '2:20 pm', response: delegation(d, run), recovery: recoveryOptions[run.recovery],
        commitment: promiseOptions[run.promise], negotiation: run.negotiation},
      {time: '2:40 pm', ...resolveDrill(d, run), proposal: plans(d)[run.proposal], reasoning: run.reasoning},
      {time: '2:55 pm', approval: directorReply(d, run).message, scope: plans(d)[run.scope],
        quantity: run.count, nextOwner: nextOptions(d)[run.next], checkAt: followupOptions[run.when], handoff: run.handoff},
      {time: '3:15 pm', ...deliveryReport(d, run), decision: closureOptions[run.closure], reply: run.finalReply}
    ],
    structuredReview: assessDrill(d, run),
    humanReview: drillCriteria(d).map((criterion,i) => ({criterion, rating: ratings[i] || 'Unreviewed'})),
    reviewerNotes: notes
  }
}

// Render external data and drafts as text. Templates below contain only local constants.
function asText(value) {
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;')
}
function downloadPractice(record) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(record,null,2)], {type:'application/json'}))
  link.download = record.exercise + '-' + Date.now() + '.pilot.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href),3000)
}
function practiceChoice(name, label, options) {
  return `<label>${asText(label)}<select name="${name}" required>
    <option value="">Choose…</option>${Object.entries(options).map(([key,value]) =>
      `<option value="${asText(key)}">${asText(value)}</option>`).join('')}</select></label>`
}
function practiceDraft(key, label) {
  return `<label>${asText(label)}<textarea name="${key}" maxlength="1800" required rows="4"></textarea></label>`
}
function messageCard(who, message) {
  return `<div class="message"><small>${asText(who)}</small><p>${asText(message)}</p></div>`
}
function reviewChecks({key, checks, controls}) {
  return `<div class="${controls.length ? 'hint' : 'note'}"><b>${controls.length ? 'Control breach' : 'No breach in the selected actions'}</b>
    ${controls.map(msg => '<p>'+asText(msg)+'</p>').join('')}</div>
    <p>${asText(key)}</p><ul>${checks.map(c => '<li><b>'+ (c.ok?'Met':'Missed') +
      '</b> · '+asText(c.label)+(c.ok ? '' : ' — '+asText(c.reason))+'</li>').join('')}</ul>`
}
function transcriptRows(record) {
  const rows = []
  for (const turn of record.transcript) {
    for (const [key,value] of Object.entries(turn)) {
      if (key === 'time') continue
      const label = key.replace(/[A-Z]/g, c => ' ' + c.toLowerCase())
      const title = (turn.time ? turn.time + ' · ' : '') + label[0].toUpperCase() + label.slice(1)
      const displayed = key === 'figures' ? (value ? value.onTime+' / '+value.total+' · '+value.percent+'%' : 'No rate given') : value
      rows.push([title, displayed])
    }
  }
  return rows
}
function practiceTranscript(record, limit = Infinity) {
  const rows = transcriptRows({...record, transcript: record.transcript.slice(0,limit)})
  return rows.map(([label, value]) => messageCard(label,value)).join('')
}

function mountCoordination() {
  const root = $('coord')
  let run, d
  const stepTitles = ['Delegate the check','Recover the handoff','Request approval','Issue the instruction','Verify the outcome']
  const times = ['2:00 pm','2:20 pm','2:40 pm','2:55 pm','3:15 pm']
  function focus() {
    const title = root.querySelector('h1')
    title.tabIndex = -1
    title.focus({preventScroll:true})
    root.scrollIntoView({block:'start'})
  }
  function start() {
    root.innerHTML = `<h1>When a commitment slips</h1>
      <p>Take the lead for one afternoon. A stakeholder wants a promise, another team owns the evidence and a director has the final say. What can you commit to by 3 pm?</p>
      <div class="drill-list">${drillData.map((item,i) => `<article class="drill-tile">
        <small>0${i+1} / ${asText(item.sector)}</small><h2>${asText(item.title)}</h2>
        <p><b>${asText(item.role)}</b></p><p>${asText(item.objective)}</p>
        <label>Evidence set<select id="drill-set-${i}">${drillCases.map((name,j) =>
          '<option value="'+j+'">'+name+'</option>').join('')}</select></label>
        <button id="drill-start-${i}">Start ${asText(item.title)} →</button>
      </article>`).join('')}</div>
      <div class="note"><b>Five decisions, at your own pace</b><p>Each submission locks. Selected actions determine scripted replies. Reviewers read the writing separately. The sets change what your colleagues can verify. Reuse the same exercise and set for a matched comparison.</p></div>`
    drillData.forEach((item,i) => {
      $('drill-start-'+i).onclick = () => {
        d = item
        run = {id: d.id, variant: Number($('drill-set-'+i).value)}
        turn(0)
      }
    })
  }
  function brief(n) {
    const reply = n === 4 ? directorReply(d,run) : null
    const outcome = n > 1 ? resolveDrill(d,run) : null
    return `<article class="case-file"><small>Case file / ${asText(d.role)}</small>
      <h2>${asText(d.title)}</h2><p>${asText(d.objective)}</p>
      <div class="pair capacity">${[d.a,d.b].map((name,i) =>
        `<div><b>${asText(name)}</b><strong>${i? d.countB:d.countA} ${asText(d.unit)}</strong>
        ${i ? (outcome ? {failed:'Failed check',passed:'Signed off',unknown:'Unverified'}[outcome.state] : 'Awaiting check') : 'Signed off'}</div>`).join('')}</div>
      <p><b>Evidence for ${asText(d.b)}</b><br>${asText(d.evidence)}. Only ${asText(d.lead)} or ${asText(d.backup)} can verify it. The alternate takes requests until 2:30 pm.</p>
      <p><b>Approval rule</b><br>Only ${asText(d.director)} can authorise the opening. At 2:40 pm submit one proposal covering whole groups. Only signed groups qualify. If the proposal fails, both stay on hold.</p>
      <p>${asText(d.impact)}</p>
      ${reply ? messageCard(d.director,reply.message) : ''}
      ${n ? `<details><summary>Earlier messages and decisions</summary>
       ${messageCard(d.liaison,d.pressure)}${n>1 ? messageCard(d.liaison,d.constraint) : ''}
       ${practiceTranscript(drillRecord(run), n)}</details>` : ''}</article>`
  }
  function current(n) {
    switch(n) {
      case 0: return messageCard(d.liaison,d.pressure) +
        practiceChoice('owner','Assign the evidence check to',ownerOptions(d)) +
        practiceChoice('checkpoint','Requested checkpoint',checkpointOptions) +
        practiceDraft('request','Write the request to the person or team you chose')
      case 1: return messageCard(ownerOptions(d)[run.owner],delegation(d,run)) +
        messageCard(d.liaison,d.constraint) +
        practiceChoice('recovery','Follow-up action',recoveryOptions) +
        practiceChoice('promise','Stakeholder commitment',promiseOptions) +
        practiceDraft('negotiation','Reply to '+d.liaison+' about scope and timing')
      case 2: {
        const result = resolveDrill(d,run)
        return messageCard(result.source,result.message) +
          practiceChoice('proposal','Your only proposal for this window',plans(d)) +
          practiceDraft('reasoning','Brief the director on evidence, uncertainty and trade-offs')
      }
      case 3: return messageCard(d.director,directorReply(d,run).message) +
        practiceChoice('scope','Instruction to operations',plans(d)) +
        `<label>Number of ${asText(d.unit)} to open<input type="number" min="0" max="999999" required name="count"></label>` +
        practiceChoice('next','Who checks the live notice?',nextOptions(d)) +
        practiceChoice('when','When should they report back?',followupOptions) +
        practiceDraft('handoff',d.followup)
      case 4: {
        const feedback = deliveryReport(d,run)
        return messageCard(feedback.source,feedback.message) +
          practiceChoice('closure','Record the next action',closureOptions) +
          practiceDraft('finalReply','Write the team reply. Specify what is complete and what remains open.')
      }
    }
  }
  function turn(n) {
    root.innerHTML = `<div class="bar"><small>${asText(d.title)} / ${drillCases[run.variant]} / Decision ${n+1} of 5</small>
      <button class="lite" id="coord-reset">Restart</button></div>
      <ol class="steps">${times.map((time,i) => `<li class="${i===n?'here':i<n?'done':''}" ${i===n?'aria-current="step"':''}>
        <b>${time}</b><span>${stepTitles[i]}</span></li>`).join('')}</ol>
      <div class="pair">${brief(n)}
        <article class="current-step"><small>${times[n]} / Your decision</small>
          <h1>${stepTitles[n]}</h1><form id="coord-form">${current(n)}
          <button>${n===4 ? 'Finish and review' : 'Lock decision and continue →'}</button></form></article></div>`
    $('coord-reset').onclick = () => { if (confirm('Discard this attempt?')) { start(); focus() } }
    const form = $('coord-form')
    form.onsubmit = event => {
      event.preventDefault()
      const draft = form.querySelector('textarea')
      if (!draft.value.trim()) { draft.value = ''; draft.reportValidity(); return }
      Object.assign(run, Object.fromEntries(new FormData(form)))
      if (n < 4) turn(n+1)
      else finish()
    }
    focus()
  }
  function finish() {
    const record = drillRecord(run)
    root.innerHTML = `<small>${asText(d.title)} / ${record.case} / Debrief</small><h1>What made it through?</h1>
      <div class="pair"><article><h2>Actions and evidence</h2>${reviewChecks(record.structuredReview)}</article>
      <article class="current-step"><h2>For a human reviewer</h2>
      <p>These questions require judgement. A choice on a menu cannot establish how well someone handled the conversation.</p>
      <ol>${drillCriteria(d).map(c=>'<li>'+asText(c)+'</li>').join('')}</ol>
      <button id="coord-download">Save attempt JSON</button>
      <button id="coord-open" class="lite">Review now</button>
      <p class="sub">Save before leaving. The file includes the drafts. Open two saved attempts in Review desk to compare.</p>
      <button id="coord-new" class="lite">Try another exercise</button></article></div>
      <details><summary>Full decision history</summary>${practiceTranscript(record)}</details>`
    $('coord-download').onclick = () => downloadPractice(record)
    $('coord-open').onclick = () => reviewDesk.open(record)
    $('coord-new').onclick = () => { if (confirm('Start over? Save the attempt first if needed.')) { start(); focus() } }
    focus()
  }
  start()
}
