const ratingNames = ['Unreviewed','Demonstrated','Missing','Unclear']
function equalPracticeData(a,b) {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length &&
    keys.every(k => Object.hasOwn(b,k) && equalPracticeData(a[k],b[k]))
}
function requirePractice(condition) {
  if (!condition) throw Error('This file is incomplete, changed or incompatible. Choose an original Atlas JSON export.')
}
function validatePractice(record) {
  const choice = (options, value) => {
    requirePractice(typeof value === 'string' && Object.hasOwn(options,value))
    return value
  }
  const fromLabel = (options,value) => choice(options, Object.keys(options).find(k => options[k] === value))
  const draft = value => {
    requirePractice(typeof value === 'string' && value.trim().length && value.length <= 1800)
    return value
  }
  const number = (value,min,max,step = 1) => {
    requirePractice(typeof value === 'string' && /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value))
    const n = Number(value)
    requirePractice(n >= min && n <= max && Math.abs(n/step - Math.round(n/step)) < 1e-8)
    return value
  }
  requirePractice(Array.isArray(record?.humanReview) && record.humanReview.length === 3)
  const ratings = record.humanReview.map(item => {
    requirePractice(ratingNames.includes(item?.rating))
    return item.rating
  })
  const notes = record.reviewerNotes
  requirePractice(typeof notes === 'string' && notes.length <= 3000)
  let rebuilt
  if (record.exercise === 'workshop-review-v1') {
    rebuilt = replayWorkshop(record,ratings,notes)
  } else if (record.exercise === 'green-dashboard-v1') {
    const role = roles.findIndex(r => r[0] === record.role)
    const variant = incidentCases.findIndex(c => c.name === record.case)
    requirePractice(role >= 0 && variant >= 0 && Array.isArray(record.transcript) && record.transcript.length === 4)
    const [first,decision,coach,finish] = record.transcript
    const run = {role,variant,first:fromLabel(firstActions,first?.action),reply:draft(first.reply),
      status:fromLabel(reporting,decision?.decision), coaching:draft(coach?.reply),
      privacy:fromLabel(privacy,coach.audience),handoff:draft(finish?.handoff),route:fromLabel(routing,finish.routing)}
    if (run.status === 'verified') {
      const f = decision.figures
      run.onTime = number(f?.onTime,0,112)
      run.total = number(f.total,1,112)
      run.rate = number(f.percent,0,100,0.01)
    }
    rebuilt = incidentRecord(run,ratings,notes)
  } else {
    requirePractice(record.exercise === drillVersion)
    const r = record.inputs, d = drillData.find(row => row.id === r?.id)
    requirePractice(d && Number.isInteger(r.variant) && r.variant >= 0 && r.variant < drillCases.length)
    const run = {id:d.id,variant:r.variant,count:number(r.count,0,999999)}
    const menus = {owner:ownerOptions(d),checkpoint:checkpointOptions,recovery:recoveryOptions,
      promise:promiseOptions,proposal:plans(d),scope:plans(d),next:nextOptions(d),
      when:followupOptions,closure:closureOptions}
    for (const [key, options] of Object.entries(menus)) run[key] = choice(options,r[key])
    for (const field of ['request','negotiation','reasoning','handoff','finalReply']) run[field] = draft(r[field])
    rebuilt = drillRecord(run,ratings,notes)
  }
  requirePractice(equalPracticeData(rebuilt,record))
  return rebuilt
}

function matchPractice(a,b) {
  if (['exercise','role','case','task'].some(k=>a[k] !== b[k]) || a.inputs?.id !== b.inputs?.id) {
    throw Error('Choose the same exercise, evidence set and role. These attempts cannot be compared.')
  }
  if (a.exercise === 'workshop-review-v1' && (!equalPracticeData(a.brief,b.brief) || !equalPracticeData(a.guide,b.guide))) {
    throw Error('The case text or private guide differs. Compare records from one unchanged case.')
  }
  if (a.exercise==='workshop-review-v1' && a.delivery!==b.delivery)
    throw Error('Use two single-file records or two facilitated records. Delivery modes differ.')
  const same = equalPracticeData(a.transcript,b.transcript) && a.reference===b.reference
  const differences = a.humanReview.filter((item,i) => item.rating !== b.humanReview[i].rating)
  const unresolved = differences.filter(item => item.rating !== 'Unreviewed' &&
    b.humanReview.find(other => other.criterion === item.criterion).rating !== 'Unreviewed')
  return {same, differences: differences.length, disagreements: same ? unresolved.length : null}
}

function reviewHeading(record) {
  const title = record.exercise === 'green-dashboard-v1' ? 'The green dashboard' : record.task
  return `<small>${asText(record.case)} / ${asText(record.role)}</small><h2>${asText(title)}</h2>`
}
function reviewBrief(record) {
  if (record.exercise === 'workshop-review-v1') return workshopContext(record)
  const b = record.brief
  if (record.exercise === drillVersion) {
    return `<p>${asText(b.objective)}</p><p>${asText(b.first)} · ${b.capacity[0]} ${asText(b.unit)} cleared.
      ${asText(b.second)} · ${b.capacity[1]} ${asText(b.unit)} require ${asText(b.required)}.</p>
      <p>${asText(b.director)} has the only approval round at 2:40 pm. A declined proposal holds both groups.</p>
      ${messageCard('Stakeholder · 2:00 pm', b.pressure)}${messageCard('Stakeholder · 2:20 pm',b.constraint)}`
  }
  return `<p>Reported ${b.reportedPercent}% against a ${b.targetPercent}% target. ${asText(b.records)}</p>
    <p>${asText(b.policy)}</p>${messageCard('Service desk · '+record.evidence.time,
      record.evidence.message + ' ' + (record.evidence.ids || ''))}`
}

function reviewComparison(a,b) {
  const info = matchPractice(a,b)
  const row = (label,x,y) => `<tr class="${x === y ? '' : 'diff'}"><th scope="row">${asText(label)}</th>
    <td>${asText(x)}</td><td>${asText(y)}</td></tr>`
  const table = rows => `<div class="scroll"><table><thead><tr><th>Evidence</th><th>Record A</th><th>Record B</th></tr></thead>
    <tbody>${rows}</tbody></table></div>`
  const manual = a.exercise === 'workshop-review-v1'
  const flags = r => r.structuredReview.controls.join('\n') || 'None recorded'
  const checkNames = manual ? [] : new Set([a,b].flatMap(r => r.structuredReview.checks.map(c=>c.label)))
  const status = (r,k) => {
    const check = r.structuredReview.checks.find(c=>c.label===k)
    return !check ? 'Not applicable' : check.ok ? 'Met' : 'Missed'
  }
  const annotated = info.same
    ? 'Matching transcripts. '+info.disagreements+' rating disagreements on criteria reviewed in both files. Identical replies alone cannot establish who wrote them.'
    : 'Different transcripts or assignment references. Compare actions and reasoning. Differences in ratings here do not measure reviewer agreement.'
  const right = transcriptRows(b)
  const worked = a.example && b.example ? `<div class="hint"><b>Teaching example · No measured results</b>
    <p>Both leads secured approval for 84 slots. At 3:15 the banner still advertised 130. A closed the task. B paused the offer and asked for a correction. Neither file proves the banner was fixed.</p></div>` : ''
  return `<article>${reviewHeading(a)}${worked}<p class="note">${annotated}</p><p class="sub">Differences are shaded. Files are self-reported.</p>
    ${manual ? '<details><summary>Private case guide</summary>'+reviewBrief(a)+'</details>' : '<h3>Decisions</h3>'+table(row('Control breaches', flags(a),flags(b)) +
      Array.from(checkNames,k=>row(k,status(a,k),status(b,k))).join('') +
      row('Debrief',a.structuredReview.key,b.structuredReview.key))}
    <h3>Human review</h3>${table(a.humanReview.map((item,i) =>
      row(item.criterion,item.rating,b.humanReview[i].rating)).join('') +
      row('Notes',a.reviewerNotes || 'No notes', b.reviewerNotes || 'No notes'))}
    <h3>Decision history</h3>${table(transcriptRows(a).map(([label,value],i)=>row(label,value,right[i][1])).join(''))}
    </article>`
}
function reviewSingle(record) {
  return `<article>${reviewHeading(record)}${reviewBrief(record)}</article>
    <div class="pair"><article><h2>Decision history</h2>${practiceTranscript(record)}</article>
    <article class="current-step"><h2>Human review</h2>
    <p>Rate only what the participant showed. Quote the words that support your judgement. Flag conflicts between their actions and drafts.</p>
    <form id="desk-form">${record.humanReview.map(({criterion,rating},i)=>
      `<label>${asText(criterion)}<select id="desk-rating-${i}">${ratingNames.map(name=>
        '<option'+(name===rating?' selected':'')+'>'+name+'</option>').join('')}</select></label>`).join('')}
      <label>Evidence and concerns<textarea rows="5" id="desk-notes" maxlength="3000"></textarea></label>
      <button type="submit">Save reviewed JSON</button></form>
      <p class="sub">Save a separate copy for each reviewer. A saved review retains all original replies.</p>
      ${record.structuredReview ? '<details><summary>Check structured actions</summary>'+reviewChecks(record.structuredReview)+'</details>' : ''}
    </article></div>`
}
function mountDesk() {
  const box = $('review-content'), status = $('review-status')
  const files = [$('review-a'),$('review-b')]
  const labels = [$('file-a'),$('file-b')]
  const printButton = $('print-comparison')
  printButton.onclick = () => window.print()
  let records = [null,null], dirty = false, serial = 0
  function refresh() {
    const [a,b] = records
    box.innerHTML = ''
    printButton.hidden = !(a && b)
    dirty = false
    if (!a && !b) { status.textContent = 'No files selected'; return }
    const record = a || b
    if (a && b) {
      box.innerHTML = reviewComparison(a,b)
      status.textContent = a.structuredReview ? 'Two compatible records · Checks recalculated' : 'Two matching cases · Human ratings only'
    } else {
      box.innerHTML = reviewSingle(record)
      status.textContent = 'Record ' + (a?'A':'B') + (record.structuredReview ? ' ready · Checks recalculated' : ' ready · Human review only')
      $('desk-notes').value = record.reviewerNotes
      const form = $('desk-form')
      form.oninput = () => { dirty = true }
      form.onsubmit = event => {
        event.preventDefault()
        const updated = {...record,reviewerNotes: $('desk-notes').value,
          humanReview: record.humanReview.map((item,i)=>({...item,rating:$('desk-rating-'+i).value}))}
        const safe = validatePractice(updated)
        downloadPractice(safe)
        records[a ? 0 : 1] = safe
        dirty = false
        status.textContent = 'Review export requested. Keep the original for the next reviewer.'
      }
    }
  }
  function discard() {
    return !dirty || confirm('Discard unsaved ratings and notes? Cancel to save them first.')
  }
  function reset() {
    serial++
    files.forEach(f=> { f.value=''; f.disabled=false })
    labels.forEach(label=>label.textContent='Empty')
    records = [null,null]
    refresh()
  }
  function fail(message) {
    status.textContent = message
  }
  files.forEach((input,i) => {
    input.onchange = async () => {
      const file = input.files[0]
      input.value = ''
      if (!file || !discard()) return
      const ticket = ++serial
      files.forEach(f=>f.disabled=true)
      status.textContent = 'Checking file…'
      try {
        if (file.size > 512*1024) throw Error('Choose an Atlas JSON file under 512 KB.')
        const record = validatePractice(JSON.parse(await file.text()))
        if (ticket !== serial) return
        if (records[1-i]?.example) reset()
        if (records[1-i]) matchPractice(record,records[1-i])
        records[i] = record
        labels[i].textContent = file.name || 'Loaded'
        refresh()
      } catch (error) {
        if (ticket === serial) fail((error instanceof SyntaxError ? 'Invalid JSON.' : error.message) +
          ' The previous selection is unchanged.')
      } finally {
        if (ticket === serial) files.forEach(f=>f.disabled=false)
      }
    }
  })
  $('review-demo').onclick = () => {
    if (!discard()) return
    reset()
    records = workedPair().map(record => {
      const {example, ...attempt} = record
      return {...validatePractice(attempt), example}
    })
    labels[0].textContent = 'Example A · Closed early'
    labels[1].textContent = 'Example B · Asked for a correction'
    refresh()
  }
  $('review-clear').onclick = () => { if (discard()) reset() }
  return {
    open(record) {
      if (!discard()) return
      reset()
      records[0] = validatePractice(record)
      labels[0].textContent = 'Current attempt'
      refresh()
      document.querySelectorAll('nav button')[3].click()
    }
  }
}
const reviewDesk = mountDesk()
mountCoordination()
