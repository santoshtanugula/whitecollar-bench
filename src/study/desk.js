const get = id => document.getElementById(id)
const escapeStudy = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;')
const elapsedText = sec => Math.floor(Math.round(sec)/60)+'m '+Math.round(sec)%60+'s'
const tableHTML = (headers,lines) => '<div class="scroll"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+
  '</tr></thead><tbody>'+lines.join('')+'</tbody></table></div>'
const namedCourse = course => course==='pilot'?'Combined Pilot 04':studyCourses[course]
const priced = (v,currency) => v===null?'Unknown':v.toLocaleString('en-IN',{style:'currency',currency,maximumFractionDigits:4})
function repeatStrip(series) {
  const m = series.metrics
  if (!m.repeated) return ''
  const parts = [
    ['consistent','Always passed',m.stablePass],
    ['variable','Sometimes passed',m.variable],
    ['missed','Always missed',m.repeated-m.stablePass-m.variable]
  ]
  const bars = parts.map(([cls,,n])=>'<span class="'+cls+'" style="width:'+(100*n/m.repeated)+'%"></span>').join('')
  const key = parts.map(([cls,label,n])=>'<span><i class="'+cls+'"></i>'+label+' <b>'+n+'</b></span>').join('')
  return `<div class="repeat"><b>${namedCourse(series.course)}</b> · ${m.repeated} inputs tried ${series.runs} times each
    <div class="strip" aria-hidden="true">${bars}</div><div class="legend">${key}</div></div>`
}
function studyTables(rows,currency) {
  const groups = studyGroups(rows)
  return groups.map(group=>{
    const lines = group.series.map(({course,runs,metrics:m})=>{
      const count = m.passes+' / '+m.attempts
      return `<tr><td>${namedCourse(course)}</td><td>${runs}</td>
      <td><strong>${count}</strong><br>${(100*m.passes/m.attempts).toFixed(1)}%</td>
      <td class="${m.flags?'warn':''}">${m.flags}</td><td>${m.timeouts}</td>
      <td>${m.repeated?m.stablePass+' / '+m.repeated:'—'}</td>
      <td>${m.repeated?m.variable+' / '+m.repeated:'—'}</td>
      <td>${elapsedText(m.seconds)}</td><td>${m.minutes===null?'Unknown':m.minutes.toFixed(1)}</td>
      <td>${priced(m.total,currency)}</td><td>${m.passes?priced(m.perPass,currency):'No passes'}</td></tr>`
    })
    const progress = group.balanced
      ? 'Complete. The combined row excludes Quick trials. Do not add it to the individual course rows.'
      : group.counts.some(Boolean)
        ? 'Runs per scored course · '+pilotCourses.map((k,i)=>studyCourses[k]+' '+group.counts[i]).join(' · ')+
          '. A combined result needs equal, nonzero counts.'
        : 'Quick trials only. This operator has no scored course runs.'
    const strips = group.series.filter(s=>!group.balanced || s.course==='pilot' || s.course==='short')
      .map(repeatStrip).join('')
    const headers = ['Course','Repeats','Passed','Flags','Timeouts','Always passed','Variable','Task time','Person min','Total','Per pass']
    return `<article class="group"><small>${group.kind} / ${group.access==='screen'?'Screen only':'Assisted'}</small>
      <h2>${escapeStudy(group.agent)}</h2><p class="sub">${progress}</p>${strips}${tableHTML(headers,lines)}</article>`
  }).join('')+'<p class="sub">Always passed and Variable count distinct repeated inputs. A dash means there is no repeat. Flags are flagged attempts, including any that timed out.</p>'
}
function expenseTable(rows) {
  const labels = {charge:'Direct charge',minutes:'Person minutes',rate:'Cost per hour'}
  const lines = rows.map(({run,...cost},i)=>{
    const fields = moneyKeys.map(k => `<td><input id="cost-${i}-${k}" aria-label="Run ${i+1} ${labels[k]}" type="number"
      min="0" max="${amountLimit}" step="any" placeholder="Unknown" value="${cost[k]??''}"></td>`).join('')
    return `<tr><td>Run ${i+1} · ${escapeStudy(run.agent)}<br><span class="sub">${studyCourses[run.course]} · ${run.kind} · ${run.access}</span></td>
      <td>${run.date.slice(0,19).replace('T',' ')} UTC</td>${fields}
      <td><button class="lite" id="remove-${i}">Remove</button></td></tr>`
  })
  return tableHTML(['Operator','Started',...Object.values(labels),''],lines)
}
function detailedStudy(rows) {
  const entries = studyGroups(rows).flatMap(g=>g.series.filter(s=>s.course!=='pilot').map(s=>({g,s})))
  const lines = []
  for (const {g,s} of entries) for (const cell of s.metrics.inputs) {
    if (cell.n===cell.passed && !cell.flags) continue
    const status = cell.n===1 ? 'Missed once' : cell.passed ? 'Variable' : 'Always missed'
    const name = namesFor(cell.course)[tasksFor(cell.course)[0].findIndex(t=>t.id===cell.key)]
    lines.push(`<tr class="${cell.flags?'issue':''}"><td>${escapeStudy(g.agent)} · ${g.kind} · ${g.access}</td>
      <td>${studyCourses[cell.course]}</td><td>${escapeStudy(name)}</td><td>${cell.seed}</td><td>${cell.passed}/${cell.n}</td>
      <td>${status}</td><td>${cell.flags}</td><td>${cell.timeouts}</td></tr>`)
  }
  const flags = rows.flatMap(({run},i)=>run.attempts.filter(a=>a.flag).map(a =>
    `<li>Run ${i+1} · ${escapeStudy(run.agent)} · ${escapeStudy(a.key)} · seed ${a.seed} · <b>${escapeStudy(a.flag)}</b></li>`))
  return `<article><small>02 / Review queue</small><h2>Where did the result change?</h2>
    <p>Check flags first. Review each missed input in the original workbook. A single miss gives no evidence about repeatability.</p>
    ${flags.length?'<div class="hint"><b>Flagged actions</b><ul>'+flags.join('')+'</ul></div>':''}
    ${lines.length?tableHTML(['Operator','Course','Workflow','Seed','Passes','Result','Flags','Timeouts'],lines):'<p>No missed or flagged attempts in the loaded files.</p>'}</article>`
}

function mountStudy() {
  let rows = [], demo = false, currency = 'USD', dirty = false, busy = false
  const note = text => { get('notice').textContent = text }
  const confirmClear = () => !dirty || confirm('Discard this unsaved study? Cancel to save a copy first.')
  function allowExport() {
    const problems = get('expenses').querySelectorAll('input:invalid').length
    for (const id of ['archive','summary','print']) get(id).disabled=busy || problems>0 || (demo && id!=='print')
    if (problems) note('Fix the highlighted entries before saving. Enter values from 0 to 10 million, or leave blank for unknown.')
    return !problems
  }
  function render() {
    get('ledger').hidden = !rows.length
    get('fiction').hidden = !demo
    get('currency').value = currency
    get('currency-lock').textContent = rows.length ? 'Locked for this study' : 'Choose before importing'
    get('currency').disabled = !!rows.length || busy
    get('study-files').disabled = demo || busy
    get('clear').disabled = get('example').disabled = busy
    get('analysis').innerHTML = studyTables(rows,currency)
    get('detail').innerHTML = detailedStudy(rows)
    get('expenses').innerHTML = expenseTable(rows)
    rows.forEach((row,i)=>{
      for (const key of moneyKeys) {
        const field = get('cost-'+i+'-'+key)
        field.oninput = () => {
          dirty = !demo
          row[key] = field.validity.valid && field.value!=='' ? checkMoney(field.valueAsNumber) : null
          get('analysis').innerHTML = studyTables(rows,currency)
          if (allowExport()) note(demo?'Fictional example. Exports disabled.':'Costs updated. Save the study to keep these changes.')
        }
      }
      get('remove-'+i).onclick = () => {
        if (busy || !allowExport() || !confirm('Remove this run from the study?')) return
        rows.splice(i,1)
        if (!rows.length) demo=false
        dirty = !!rows.length && !demo
        render()
        note('Run removed. Original files are unchanged.')
      }
    })
    allowExport()
  }
  get('currency').onchange = event => { if (!rows.length) currency = event.target.value }
  get('clear').onclick = () => {
    if (!confirmClear()) return
    rows=[]
    dirty=demo=false
    render()
    note('Study cleared. Original files are unchanged.')
  }
  get('example').onclick = () => {
    if (!confirmClear()) return
    rows=studyDemo()
    currency='USD'
    demo=true
    dirty=false
    render()
    note('Fictional example. Try changing the labour cost. Data exports are disabled.')
  }
  get('study-files').onchange = async event => {
    const input = event.target
    const files = Array.from(input.files)
    input.value=''
    if (!files.length || busy || demo || !allowExport()) return
    if (files.length>120) { note('Choose at most 120 files at a time.'); return }
    busy=true
    input.disabled=get('currency').disabled=get('clear').disabled=get('example').disabled=true
    get('expenses').inert=true
    note('Checking run records…')
    allowExport()
    const warnings=[]
    let loaded=0
    try {
      for (const file of files) {
        try {
          if (file.size>12000000) throw Error('File exceeds 12 MB.')
          const data = JSON.parse(await file.text())
          if (data?.version==='work-study-v1') {
            if (files.length!==1 || rows.length) throw Error('Clear the current study and open the saved study by itself.')
            const saved = readArchive(data)
            rows=saved.rows
            currency=saved.currency
            loaded=rows.length
            dirty=false
          } else {
            if (file.size>500000) throw Error('Run exceeds 500 KB.')
            appendStudy(rows,readStudyRun(data))
            dirty=true
            loaded++
          }
        } catch (e) {
          warnings.push(file.name+' — '+(e instanceof SyntaxError?'Invalid JSON.':e.message))
        }
      }
    } finally {
      busy=false
      get('expenses').inert=false
      render()
      note([loaded+(loaded===1?' run':' runs')+' loaded. '+rows.length+' in study.',...warnings].join('\n'))
    }
  }
  function save(name,body,type) {
    if (demo || busy || !allowExport()) return
    const link=document.createElement('a')
    link.download=name
    link.href=URL.createObjectURL(new Blob([body],{type}))
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),3000)
  }
  get('archive').onclick = () => {
    if (demo || busy || !allowExport()) return
    const body=JSON.stringify({version:'work-study-v1',currency,rows})
    if (new Blob([body]).size>12000000) { note('Study exceeds 12 MB. Save smaller groups separately.'); return }
    save('study-'+Date.now()+'.pilot.json',body,'application/json')
    dirty=false
    note('Study download requested. Verify your copy before clearing the study.')
  }
  get('summary').onclick = () => save('study-summary-'+Date.now()+'.csv',studyCSV(rows,currency),'text/csv;charset=utf-8')
  get('print').onclick = () => window.print()
  render()
}
mountStudy()
