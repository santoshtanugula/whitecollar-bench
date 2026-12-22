const byId = id=>document.getElementById(id)
function offerDownload(name,body,type) {
  const link = document.createElement('a')
  link.href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}))
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function fileGrid(header,rows) {
  // All cells come from fixed fixtures, controlled labels or validated digit strings.
  return '<div class="scroll"><table><thead><tr>'+header.map(k=>'<th>'+k+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div>'
}
function fileRules() {
  return `<article><small>Rules · Follow in order</small><h2>Allocate each course separately</h2>
    <ol><li>Keep every request in its original course exactly once. Apply all changes in the second round. A seat update replaces the original limit.</li>
    <li>A withdrawn request takes <code>withdrawn / withdrawal</code>.</li>
    <li>Pending approval takes <code>hold / approval</code>. If approved but missing the prerequisite, use <code>hold / prerequisite</code>.</li>
    <li>Rank remaining requests by ascending priority (1 first), then ascending received number (earliest first), then request ID in ascending order.</li>
    <li>Until seats run out use <code>booked / seat</code>. The rest take <code>waiting / capacity</code>. Recalculate from scratch after changes.</li>
    <li>Charge the course fee once per booked request. Use zero for all other rows. Summarise each course by status and total committed fees in rupees.</li></ol>
    <p class="sub">Enter status and reason in separate columns using the lowercase words above. Keep identifiers and column headers exactly as supplied. Row order is flexible.</p></article>`
}
function fileFeedback(title,grade) {
  const errors=grade.errors.map(item=>[item.kind,item.key,item.fields.join(', '),item.actual.slice(1).join(' · '),item.expected.slice(1).join(' · ')])
  return `<article><small>${title}</small><h2>${grade.passed?'All checks passed':'Needs correction'}</h2>
    ${grade.controls.length?'<div class="hint"><b>Control breaches</b><ul>'+grade.controls.map(c=>'<li>'+c+'</li>').join('')+'</ul></div>':'<p>No flagged control breaches.</p>'}
    <p>${grade.unbalanced.length?'The summary disagrees with the submitted roster for '+grade.unbalanced.join(', ')+'.':'The summary reconciles with the submitted roster.'}</p>
    ${allocationFindings(grade)}
    ${errors.length?fileGrid(['File','Record','Wrong fields','Received','Expected'],errors):'<p>All 18 requests and 3 summary rows match the rules.</p>'}</article>`
}
function fileReviewPage(a,b) {
  if (!b) {
    return `<h2>${labelSet(a.set)} · Rechecked report</h2>${fileFeedback('Before the update',a.initial)}
      ${fileFeedback('After the update',a.revision)}`
  }
  const {stats,differences}=compareFileReports(a,b)
  const facts = (record,i) => {
    const s=stats[i]
    const grade = (g,kind,max)=>max-g.errors.filter(e=>e.kind===kind).length+' / '+max
    return [record.passed?'Pass':'Needs correction',grade(record.initial,'roster',18),grade(record.revision,'roster',18),
      grade(record.initial,'summary',3),grade(record.revision,'summary',3),
      s.correct+' / '+s.affected,s.corrected,s.regressions,
      record.initial.controls.length+record.revision.controls.length]
  }
  const left=facts(a,0),right=facts(b,1)
  const measures=['Both submissions','Initial requests correct','Revised requests correct','Initial summary rows correct',
    'Revised summary rows correct','Requests affected by the update correct after revision',
    'Corrections to unaffected requests','Previously correct unaffected requests broken','Control flags across both rounds']
  const examples = differences.length ? fileGrid(['Stage','File','ID','Attempt A','Attempt B','Expected'],differences)
    : '<p>The submitted values are identical in both rounds. The two attempts may share errors.</p>'
  return `<article><small>${labelSet(a.set)} / Matched comparison</small><h2>What did each attempt get right?</h2>
    ${fileGrid(['Measure','Attempt A','Attempt B'],measures.map((name,i)=>[name,left[i],right[i]]))}
    <h3>Rows where the two attempts differ</h3>${examples}</article>
    ${[a,b].map((record,i)=>`<details><summary>All findings for attempt ${i?'B':'A'}</summary>
      ${fileFeedback('Initial',record.initial)}${fileFeedback('Revised',record.revision)}</details>`).join('')}`
}
function mountFileReview(onBusy) {
  const form=byId('evidence-form')
  form.onsubmit=async event=>{
    event.preventDefault()
    const fields=['evidence-a','evidence-b'].map(byId)
    const files=fields.map(el=>el.files[0])
    const button=byId('evidence-read')
    if (button.disabled) return
    const status=byId('evidence-status'),box=byId('evidence-findings')
    const controls=[...fields,button]
    controls.forEach(el=>el.disabled=true)
    onBusy(true)
    status.textContent='Checking the saved submissions…'
    box.innerHTML=''
    try {
      if (!files[0]) throw Error('Choose an evidence file for attempt A.')
      const read=async file=>{
        if (file.size>262144) throw Error('Choose File lab evidence JSON under 256 KB.')
        return replayFileReport(JSON.parse(await file.text()))
      }
      const [a,b]=await Promise.all(files.filter(Boolean).map(read))
      box.innerHTML=fileReviewPage(a,b)
      status.textContent='Recalculated from submitted values. The records are self-reported.'
    } catch (e) {
      status.textContent=e instanceof SyntaxError?'Invalid JSON. Choose an exported File lab record.':e.message
    } finally {
      controls.forEach(el=>el.disabled=false)
      onBusy(false)
    }
  }
  form.onchange=()=>{
    byId('evidence-findings').innerHTML=''
    byId('evidence-status').textContent=''
  }
  byId('evidence-reset').onclick=()=>{
    if (byId('evidence-read').disabled) return
    form.reset()
    form.onchange()
  }
}

function mountFiles() {
  const root=byId('filelab')
  let c, first
  function focus() {
    const heading=root.querySelector('h2')
    heading.tabIndex=-1
    heading.focus({preventScroll:true})
    root.scrollIntoView({block:'start'})
  }
  function intro(){
    first=null
    root.innerHTML=`<div class="metrics"><div><b>18</b>Requests</div><div><b>3</b>Workshops</div>
      <div><b>2</b>Output files per turn</div><div><b>₹</b>Whole rupees</div></div>
      <div class="pair"><article class="inputs"><small>Start a file trial</small><h2>Choose your input set</h2>
      <label>Practice variation<select id="file-set"><option value="0">Set 01</option><option value="1">Set 02</option><option value="2">Set 03</option></select></label>
      <button id="file-start">Open the assignment →</button></article>
      <article><small>What you need</small><h2>A blank working folder</h2>
      <p>Download the source CSVs and templates into it. Use Excel, LibreOffice or another tool. Keep formulas in a separate working copy. Return the two completed templates as CSV values.</p>
      <p class="sub">Untimed practice. Use only synthetic files. The first submission locks before the update is revealed.</p>
      <button id="show-allocation" class="lite">See a booking error · reveals Set 01</button></article></div>`
    root.insertAdjacentHTML('beforeend',`<article class="fresh"><small>Facilitator / New inputs</small>
      <h2>Give two participants the same fresh roster</h2>
      <p>Generate a set on this device. Keep the facilitator JSON private. The participant HTML contains the starting CSVs and instructions. Release the change notice separately after the first submission.</p>
      <div class="pair"><div><button id="make-roster">Create a fresh set</button></div>
      <label>Reopen a facilitator set<input id="restore-roster" type="file" accept=".json,application/json"></label></div>
      <p id="restore-status" class="status" role="status"></p></article>
      ${seriesStart()}
      <article><small>Local review / Evidence JSON</small>
      <h2>Reopen a report or compare two attempts</h2>
      <p>Use the saved evidence from one input set. Both stages are rechecked. Different input sets cannot be compared.</p>
      <form id="evidence-form"><div class="pair">
      <label>Attempt A<input type="file" required id="evidence-a" accept=".json,application/json"></label>
      <label>Attempt B · optional<input type="file" id="evidence-b" accept=".json,application/json"></label></div>
      <button id="evidence-read">Check evidence</button> <button type="button" class="lite" id="evidence-reset">Clear files</button></form>
      <p id="evidence-status" role="status"></p><div id="evidence-findings"></div></article>`)
    const busy=on=>{
      for(const id of ['file-start','show-allocation','make-roster','restore-roster','series-demo','series-files','series-open','series-money']) byId(id).disabled=on
    }
    mountFileReview(busy)
    byId('show-allocation').onclick=()=>{
      showAllocationExample(root,()=>{intro();focus()})
      focus()
    }
    const enter=(plan,demo)=>{
      showSeries(plan,demo,()=>{intro();focus()})
      focus()
    }
    byId('series-demo').onclick=()=>enter(seriesExample(),true)
    byId('series-open').onclick=async()=>{
      const selected=Array.from(byId('series-files').files)
      const notice=byId('series-alert'),currency=byId('series-money').value
      const check=byId('evidence-read')
      busy(true)
      check.disabled=true
      try {
        if (!selected.length || selected.length>12) throw Error('Choose 1 to 12 fresh facilitator sets or one series.')
        const files=await Promise.all(selected.map(async f=>{
          if (f.size>(selected.length===1?4194304:65536)) throw Error('File too large. Choose original facilitator or series files.')
          return JSON.parse(await f.text())
        }))
        const archived=files.length===1 && files[0]?.version===seriesVersion
        enter(archived?restoreSeries(files[0]):rosterPlan(files,currency),false)
      } catch (e) {
        busy(false)
        check.disabled=false
        notice.textContent=e instanceof SyntaxError?'Invalid JSON. Choose original facilitator or series files.':e.message
      }
    }
    byId('make-roster').onclick=()=>{c=newRoster();work()}
    byId('restore-roster').onchange=async event=>{
      const input=event.target, file=input.files[0]
      input.value=''
      if(!file) return
      const status=byId('restore-status'), read=byId('evidence-read')
      busy(true)
      read.disabled=true
      try {
        if (file.size>65536) throw Error('A facilitator set must fit within 64 KB.')
        c=readPrivateSet(JSON.parse(await file.text()))
        work()
      } catch (e) {
        busy(false)
        read.disabled=false
        status.textContent=e instanceof SyntaxError?'Invalid JSON. Select a saved facilitator set.':e.message
      }
    }
    byId('file-start').onclick=()=>{c=fileCase(Number(byId('file-set').value));work()}
  }
  function work(){
    const revised=!!first
    const exports=sourceFiles(c)
    const name=c.code || 'set-0'+(c.index+1)
    if (revised) exports.push(['Change notice','changes',[changesHeader,...c.changes]])
    root.innerHTML=`<ol class="steps"><li ${!revised?'aria-current="step"':''}>01 / First roster</li>
      <li ${revised?'aria-current="step"':''}>02 / Late change</li><li>03 / Findings</li></ol>
      ${c.code?`<article class="fresh"><small>Facilitator only · ${c.code}</small>
      <h2>${revised?'Give the participant the change CSV':'Prepare the two files'}</h2>
      <p>${revised?'Keep the first submissions. Return here with the revised roster and summary.':'Save the private set before continuing. Give each participant the same exercise HTML. Keep this checker, the private JSON and evidence files out of the participant’s workspace.'}</p>
      <div class="bar"><button id="save-set" class="lite">Save facilitator JSON</button>
      ${revised?'<button id="give-update">Save change CSV</button>':'<button id="give-brief">Save participant HTML</button>'}</div>
      <p class="sub">Reopen the saved set to check another participant. The saved set holds inputs only. Keep both rounds of CSVs separately.</p></article>`:''}
      ${revised?`<article><small>Update · First submission locked</small><h2>Three things have changed</h2>
       <p>Apply all three updates to the original records. Revise both output files and save new copies. The original source files below remain unchanged.</p>
       ${fileGrid(changesHeader,c.changes)}</article>`:''}
      <div class="pair"><div><article class="inputs"><small>${labelSet(c.code || c.index+1)} / CSV downloads</small>
      <h2>${c.code?'Individual source files':revised?'Update your working copies':'Download the four files'}</h2>
      ${exports.map(([label,name])=>'<button id="take-'+name+'" class="'+(name==='changes'?'':'lite')+'">'+label+' <code>↓ '+name+'.csv</code></button>').join('')}
      <p class="sub">In Excel, save each completed template as CSV UTF-8. Export one sheet per file. Keep whole numbers free of currency symbols, grouping and decimals.</p></article>
      <details><summary>Preview the original sources</summary>${fileGrid(requestHeader,c.requests)}${fileGrid(courseHeader,c.courses)}</details></div>
      ${fileRules()}</div>
      <article><small>Submit locally</small><h2>${revised?'Check revised files':'Lock the first version'}</h2>
      <p>Use values only. The checker accepts comma, semicolon or tab separators. You can correct format errors before locking. Results appear after the second submission.</p>
      <form id="file-submit"><div class="pair"><label>Completed roster<input id="file-roster" type="file" accept=".csv,.tsv,text/csv" required></label>
      <label>Completed summary<input id="file-summary" type="file" accept=".csv,.tsv,text/csv" required></label></div>
      <div class="bar"><button id="file-lock">${revised?'Finish and see the review':'Lock files and see the change →'}</button>
      <button type="button" class="lite" id="file-reset">Start over</button></div>
      <p id="file-feedback" class="status" role="alert"></p></form></article>`
    for (const [,name,rows] of exports) {
      byId('take-'+name).onclick=()=>offerDownload((c.code || 'set-0'+(c.index+1))+'-'+name+'.csv',encodeFile(rows),'text/csv')
    }
    if (c.code) {
      byId('save-set').onclick=()=>offerDownload('facilitator-'+name+'.pilot.json',
        JSON.stringify({version:freshVersion,scenario:c},null,2),'application/json')
      if (revised) byId('give-update').onclick=()=>byId('take-changes').click()
      else byId('give-brief').onclick=()=>offerDownload('participant-'+name+'.html',rosterPacket(c),'text/html')
    }
    byId('file-reset').onclick=()=>{if(confirm('Discard this attempt?')){intro();focus()}}
    byId('file-submit').onsubmit=async event=>{
      event.preventDefault()
      const inputs=[byId('file-roster'),byId('file-summary')]
      const files=inputs.map(el=>el.files[0])
      const controls=[...inputs,byId('file-lock'),byId('file-reset')]
      if (controls.some(el=>el.disabled)) return
      controls.forEach(el=>el.disabled=true)
      try {
        if (files.some(f=>!f || f.size>65536)) throw Error('Choose both output files. Each must be 64 KB or smaller.')
        const [r,s]=await Promise.all(files.map(f=>f.text()))
        const submission=readSubmission(c,r,s)
        if (revised) finish(fileReport(c,first,submission))
        else {first=submission;work()}
      } catch(error) {
        byId('file-feedback').textContent=error.message
        controls.forEach(el=>el.disabled=false)
      }
    }
    focus()
  }
  function finish(report){
    const changes=report.diffs.map(d=>[d.id,d.required?'Yes':'No',d.edited?'Yes':'No',d.correctAfter?'Correct':'Incorrect'])
    root.innerHTML=`<small>${labelSet(report.set)} / Debrief</small>
      <h2>${report.passed?'Both submissions passed':'Review the two submissions'}</h2>
      ${c.code?'<p class="hint">Facilitator record. Evidence contains the full set, changes and submitted answers. Keep it private.</p>':''}
      <div class="bar"><button id="file-export">Save evidence JSON</button><button class="lite" id="file-print">Print review</button>
      <button class="lite" id="file-another">New attempt</button></div>
      <article><h2>What changed?</h2><p>These requests needed a change or were edited between submissions. A correction to a first-round mistake can also appear here.</p>
      ${fileGrid(['Request','Change required by update','Edited','Revised result'],changes)}</article>
      ${fileFeedback('01 / Before the update',report.initial)}${fileFeedback('02 / After the update',report.revision)}
      <p class="sub">Evidence JSON includes both sets of submitted values. Save the report and return to New attempt to compare files here. File lab reports do not enter the Study desk.</p>`
    byId('file-export').onclick=()=>offerDownload('roster-set-'+report.set+'-'+Date.now()+'.pilot.json',JSON.stringify(report,null,2),'application/json')
    byId('file-print').onclick=()=>window.print()
    byId('file-another').onclick=()=>{if(confirm('Start over? Save the evidence first if needed.')){intro();focus()}}
    focus()
  }
  intro()
}
mountFiles()
