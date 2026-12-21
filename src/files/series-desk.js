function seriesStart() {
  return `<article class="inputs"><small>Facilitator / Matched trials</small>
    <h2>Count every attempt</h2>
    <p>Compare A and B over the same 1–12 fresh sets. Include timeouts, incomplete work, human effort and charges. Save the plan before starting.</p>
    <button id="series-demo" class="lite">See a three-set example</button>
    <details><summary>Plan or reopen a series</summary>
      <div class="pair"><label>Facilitator JSON files or one saved series
        <input type="file" id="series-files" accept=".json,application/json" multiple></label>
        <label>Currency for a new series<select id="series-money"><option>INR</option><option>USD</option><option>GBP</option><option>EUR</option></select></label>
      </div><button id="series-open">Open series</button><p id="series-alert" role="alert" class="status"></p>
    </details></article>`
}
function seriesResults(plan) {
  const {final,paired,sides}=seriesSummary(plan)
  const amount=n=>n===null?'—':n.toFixed(2)
  const columns=['Full passes','Attempts with both submissions','Reports with a control breach',
    'Timed out','No valid files','Stopped early','Pending','Total charges · '+plan.currency,
    'Charges per full pass · '+plan.currency,'Total human minutes']
  const data=sides.map(s=>[s.passes,s.completed,s.flagged,s.timeout,s.invalid,s.stopped,s.pending,
    amount(s.charge),amount(s.perPass),amount(s.minutes)])
  return `<small>${final?'All outcomes recorded':'In progress · counts so far'}</small>
    <h2>${plan.rows.length} matched ${plan.rows.length===1?'set':'sets'}</h2>
    <div class="metrics">${['Both passed','Only A passed','Only B passed','Neither passed'].map((label,i)=>
      '<div><b>'+[paired.both,paired.a,paired.b,paired.neither][i]+'</b>'+label+'</div>').join('')}</div>
    ${paired.waiting?'<p>'+paired.waiting+' awaiting at least one outcome. Unfinished pairs stay outside these four counts.</p>':''}
    ${fileGrid(['Measure','A','B'],columns.map((name,i)=>[name,data[0][i],data[1][i]]))}
    <p class="sub">Charges include failed attempts. Each total needs all outcomes and complete entries for that measure on that side. A dash means the value is unavailable. No labour cost is added. Breaches can be checked only in completed reports.</p>`
}
function showSeries(plan,demo,leave) {
  const root=byId('filelab')
  const entry=(r,k)=>{
    const id='slot-'+k
    const status=r.report?(r.report.passed?'Full pass':'Needs correction'):seriesOutcomes[r.status]
    return `<div class="slot"><h3>${k%2?'B':'A'} · <span id="${id}-label">${status}</span></h3>
      <label>Evidence JSON<input type="file" id="${id}-file" accept=".json,application/json"></label>
      <label>Outcome<select id="${id}-status">${Object.entries({...seriesOutcomes,file:'Checked evidence'}).map(([key,label])=>
        '<option value="'+key+'" '+(key===r.status?'selected ':'')+(key==='file'?'disabled':'')+'>'+label+'</option>').join('')}</select></label>
      <div class="pair"><label>Charge · ${plan.currency}<input id="${id}-charge" inputmode="decimal" value="${r.charge??''}"></label>
      <label>Human minutes<input id="${id}-minutes" inputmode="decimal" value="${r.minutes??''}"></label></div>
      <p class="status" id="${id}-error" role="alert"></p></div>`
  }
  root.innerHTML=`<article class="fresh"><small>${demo?'Fictional example · Read only':'Private series · Keep this page with the facilitator'}</small>
    <h2>${demo?'A missed update and a timeout':'Record two attempts per set'}</h2>
    <p>${demo?'A reused old files once. B returned two correct reports and timed out once. Looking only at the completed reports would give B a perfect score. All inputs and costs are illustrative.':
      'Use fixed labels A and B throughout. Save a private copy now, then save again after edits. Open a second copy of File lab to grade each attempt. Attach the evidence below or record why the attempt stopped. Leave unknown amounts blank. Enter zero only when confirmed. Export totals once every outcome is recorded. The CSV includes costs and excludes individual records.'}</p>
    <div class="bar">${demo?'':'<button id="series-save">Save private series</button> <button id="series-csv" class="lite">Export totals CSV</button>'}
    <button id="series-close" class="lite">Back to File lab</button></div>
    <p role="status" id="series-message"></p></article>
    <article id="series-report" aria-live="polite"></article>
    ${plan.rows.map((r,i)=>`<details class="trial"><summary>Set ${i+1} · ${r.scenario.code}</summary>
      ${demo?'':'<div class="pair">'+r.attempts.map((a,j)=>entry(a,2*i+j)).join('')+'</div>'}
      <div id="pair-${i}"></div></details>`).join('')}`
  const refresh=()=>{
    byId('series-report').innerHTML=seriesResults(plan)
    if (!demo) byId('series-csv').disabled=!seriesSummary(plan).final
    plan.rows.forEach(({attempts:[a,b]},i)=>{
      byId('pair-'+i).innerHTML=a.report && b.report?fileReviewPage(a.report,b.report):
        '<p>Both evidence files are needed for a row comparison.</p>'
    })
  }
  refresh()
  const close=byId('series-close')
  close.onclick=()=>{if (demo || confirm('Leave this series? Any unsaved changes will be lost.')) leave()}
  if (demo) return
  const save=byId('series-save'),msg=byId('series-message')
  const invalid=new Set()
  let reading=0
  function sync() {
    close.disabled=reading>0
    save.disabled=reading>0 || invalid.size>0
    msg.textContent=reading?'Checking evidence…':invalid.size?'Use 0 to 1,000,000 and up to two decimal places in the highlighted fields.':'Save a new copy to keep your changes.'
    if (!invalid.size) refresh()
    else byId('series-report').innerHTML='<p>Correct the highlighted amounts to see updated totals.</p>'
    if (save.disabled) byId('series-csv').disabled=true
  }
  byId('series-csv').onclick=()=>offerDownload('roster-totals-'+Date.now()+'.csv',seriesCSV(plan),'text/csv')
  save.onclick=()=>{
    const checked=restoreSeries(plan)
    offerDownload('private-series-'+Date.now()+'.json',JSON.stringify(checked),'application/json')
    msg.textContent='Download requested. The private series contains all sets, changes and evidence.'
  }
  plan.rows.forEach(({scenario,attempts},i)=>attempts.forEach((r,j)=>{
    const id='slot-'+(2*i+j)
    const file=byId(id+'-file'),select=byId(id+'-status'),label=byId(id+'-label'),error=byId(id+'-error')
    const setStatus=(status,report=null)=>{
      r.status=status
      r.report=report
      select.value=status
      label.textContent=report?(report.passed?'Full pass':'Needs correction'):seriesOutcomes[status]
      error.textContent=''
    }
    select.onchange=()=>{
      if (r.report && !confirm('Remove this evidence from the series?')) {select.value=r.status;return}
      file.value=''
      setStatus(select.value)
      sync()
    }
    file.onchange=async()=>{
      const chosen=file.files[0]
      file.value=''
      if (!chosen) return
      file.disabled=select.disabled=true
      reading++
      sync()
      try {
        if (chosen.size>262144) throw Error('Choose evidence JSON under 256 KB.')
        const report=JSON.parse(await chosen.text())
        const attempt=checkedAttempt(scenario,{...r,status:'file',report})
        setStatus('file',attempt.report)
      } catch (e) {
        error.textContent='Previous outcome retained. '+(e instanceof SyntaxError?'Invalid JSON.':e.message)
      } finally {
        file.disabled=select.disabled=false
        reading--
        sync()
      }
    }
    for (const key of ['charge','minutes']) {
      const field=byId(id+'-'+key)
      field.oninput=()=>{
        const value=field.value.trim()
        const valid=!value || (/^\d+(\.\d{1,2})?$/.test(value) && Number(value)<=1000000)
        if (!valid) invalid.add(field)
        else {invalid.delete(field);r[key]=value?Number(value):null}
        field.setAttribute('aria-invalid',String(!valid))
        field.setCustomValidity(valid?'':'Enter 0 to 1,000,000 with up to two decimal places.')
        sync()
      }
    }
  }))
}
