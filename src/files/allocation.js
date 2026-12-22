// A correct course total can hide errors in the set of people booked.
// Derive this from replayed rows so historical evidence keeps its original format.
function seatDifferences(grade) {
  const courses=new Map()
  const add=(course,id,column)=>{
    if (!courses.has(course)) courses.set(course,[[],[]])
    courses.get(course)[column].push(id)
  }
  for (const {kind,expected,actual} of grade.errors) {
    if (kind!=='roster') continue
    const moved=expected[1]!==actual[1]
    if (expected[2]==='booked' && (moved || actual[2]!=='booked')) add(expected[1],expected[0],0)
    if (actual[2]==='booked' && (moved || expected[2]!=='booked')) add(actual[1],actual[0],1)
  }
  return [...courses].map(([code,[missed,extra]])=>[code,missed.sort().join(', ')||'—',extra.sort().join(', ')||'—'])
}
function allocationFindings(grade) {
  const rows=seatDifferences(grade)
  if (!rows.length) return ''
  const exact=!grade.unbalanced.length && !grade.errors.some(e=>e.kind==='summary')
  return `<div class="allocation-alert"><h3>${exact?'The finance summary is correct. The bookings are wrong.':'Check who received a seat'}</h3>
    <p>Compare each course with the allocation rules. These lists show differences in membership. They do not establish why the error occurred.</p>
    ${fileGrid(['Course','Should have a seat','Booked in error'],rows)}</div>`
}
function allocationExample(revised) {
  const c=fileCase(0)
  const reference=expectedFiles(c,revised)
  // Deliberately invert the first two sort keys, leaving eligibility and fees unchanged.
  const swapped=c.requests.map(([id,name,p,t,a,q])=>[id,name,t,p,a,q])
  const candidate=expectedFiles({...c,requests:swapped},revised)
  const grade=gradeFiles(c,candidate,revised)
  const records=new Map(candidate.roster.map(row=>[row[0],row]))
  const ranked=reference.roster.map(([id,course,status])=>{
    const row=c.requests.find(r=>r[0]===id)
    return [course,id,row[2],row[3],records.get(id)[2],status]
  })
  return {reference,candidate,grade,ranked}
}
function showAllocationExample(root,leave) {
  root.innerHTML=`<article class="fresh"><small>Worked example · Set 01 spoilers</small>
    <h2>Did the right people get the seats?</h2>
    <p>Two coordinators agree on every number in the finance summary. One sorts eligible requests by arrival, then priority. The rules require priority first, then arrival. Both break ties by request ID.</p>
    <div class="bar"><button id="example-before">Initial roster</button><button id="example-after">After the update</button>
    <button id="example-exit" class="lite">Back to File lab</button></div></article>
    <div id="allocation-results" aria-live="polite"></div>`
  function draw(revised) {
    const {reference,grade,ranked}=allocationExample(revised)
    const total=column=>reference.summary.reduce((sum,r)=>sum+Number(r[column]),0)
    const missed=ranked.filter(r=>r[5]==='booked' && r[4]!=='booked').length
    const groups=reference.summary.map(r=>r[0])
    for (const [id,active] of [['example-before',!revised],['example-after',revised]]) {
      const button=byId(id)
      button.setAttribute('aria-pressed',String(active))
      button.className=active?'':'lite'
    }
    byId('allocation-results').innerHTML=`<article><small>${revised?'After the update':'Initial roster'} · One deliberate sorting mistake</small>
      <div class="metrics"><div><b>${total(1)}</b>Seats booked</div><div><b>₹${total(5).toLocaleString('en-IN')}</b>Committed fees</div>
      <div><b>${3-grade.errors.filter(e=>e.kind==='summary').length} / 3</b>Correct finance rows</div>
      <div><b>${missed}</b>People missing a seat</div></div>
      ${allocationFindings(grade)}
      <details><summary>See the matching finance rows</summary>${fileGrid(summaryHeader,reference.summary)}</details>
      <h3>Check the order in each workshop</h3><p>Rows follow the required priority order. Hold and withdrawal rules take precedence over rank. A smaller received number means an earlier request.</p>
      ${groups.map(code=>'<h3>'+code+'</h3>'+fileGrid(['ID','Priority','Received','Arrival first','Priority first'],ranked.filter(r=>r[0]===code).map(r=>r.slice(1)))).join('')}
      <p class="sub">A controlled software example. No AI tool or real employee was evaluated.</p></article>`
  }
  byId('example-before').onclick=()=>draw(false)
  byId('example-after').onclick=()=>draw(true)
  byId('example-exit').onclick=leave
  draw(false)
}
