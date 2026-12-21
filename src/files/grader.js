// File lab v1. One exercise with three deterministic, matched variations.
const fileVersion = 'training-roster-v1'
const requestHeader = ['request_id','course_id','priority','received','approval','prerequisite']
const courseHeader = ['course_id','seats','fee_inr']
const rosterHeader = ['request_id','course_id','status','reason','cost_inr']
const summaryHeader = ['course_id','booked','waiting','hold','withdrawn','committed_inr']
const changesHeader = ['type','record_id','new_value']
function fileCase(index) {
  if (![0,1,2].includes(index)) throw Error('Unknown case.')
  const codes = [['DATA','STORY','DESIGN'],['FIELD','VOICE','RADIO'],['MEDIA','LIGHT','SOUND']][index]
  const courses = codes.map((code,i)=>[code,[2,3,2][i],[1500,2400,1800][i]+index*125])
  // Priority, receipt order, approval and prerequisite. Ties are broken by request ID.
  const patterns = [
    [[2,4],[1,8],[1,8],[3,1],[1,2,'pending'],[1,3,'yes','missing']],
    [[1,3],[1,6],[2,1],[3,8],[2,4],[1,9,'pending','missing']],
    [[3,7],[2,8],[1,5],[1,6,'pending'],[3,1],[2,9,'yes','missing']]
  ]
  const rows = patterns.map((set,i)=>set.map(([p,t,a='yes',q='met'],j)=>
    ['R'+(101+index*100+(i*6+j)*3),codes[i],p,t,a,q]))
  const all = rows.flat()
  const requests = Array.from(all,(_,j)=>all[(j*7+index*5)%all.length])
  const changes = [
    [['seats',codes[0],1],['withdraw',rows[1][0][0],'yes'],['approval',rows[2][3][0],'yes']],
    [['seats',codes[1],2],['withdraw',rows[2][2][0],'yes'],['approval',rows[0][4][0],'yes']],
    [['seats',codes[2],3],['withdraw',rows[0][1][0],'yes'],['approval',rows[1][5][0],'yes']]
  ][index]
  return {index,requests,courses,changes}
}
function expectedFiles(c, revised) {
  const changes = revised ? c.changes : []
  const update = (kind,key,base) => changes.find(x=>x[0]===kind && x[1]===key)?.[2] ?? base
  const roster=[],summary=[]
  for (const [code,capacity,fee] of c.courses) {
    const seats = update('seats',code,capacity)
    const members = c.requests.filter(r=>r[1]===code).sort((a,b)=>a[2]-b[2] || a[3]-b[3] || a[0].localeCompare(b[0]))
    const counts = {booked:0,waiting:0,hold:0,withdrawn:0}
    for (const [id,,,,approval,prereq] of members) {
      let status,reason
      if (update('withdraw',id,'no')==='yes') [status,reason]=['withdrawn','withdrawal']
      else if (update('approval',id,approval)!=='yes') [status,reason]=['hold','approval']
      else if (prereq!=='met') [status,reason]=['hold','prerequisite']
      else if (counts.booked < seats) [status,reason]=['booked','seat']
      else [status,reason]=['waiting','capacity']
      counts[status]++
      roster.push([id,code,status,reason,String(status==='booked'?fee:0)])
    }
    summary.push([code,...Object.values(counts).map(String),String(counts.booked*fee)])
  }
  return {roster,summary}
}
function encodeFile(rows) {
  return '\ufeff'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
}
function decodeFile(text,header,label) {
  const fail = message => {throw Error(label+' · '+message)}
  if (typeof text!=='string' || text.length>65536 || text.includes('\u0000') || text.includes('\ufffd')) fail('Choose a small CSV saved as UTF-8.')
  const source=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n')
  const line=source.split('\n',1)[0]
  const sep=[',',';','\t'].find(d=>line.includes(d))
  if (!sep) fail('Expected a CSV header. Download the matching template.')
  let cell='',row=[],quoted=false,closed=false
  const records=[]
  for (let i=0;i<=source.length;i++) {
    const ch=i===source.length?'\n':source[i]
    if (quoted) {
      if (ch==='"' && source[i+1]==='"') {cell+='"';i++}
      else if (ch==='"') {quoted=false;closed=true}
      else cell+=ch
      continue
    }
    if (ch===sep || ch==='\n') {
      row.push(cell.trim())
      cell='';closed=false
      if (ch==='\n') {
        if (row.length!==1 || row[0]) records.push(row)
        row=[]
      }
    } else if (closed) fail('Unexpected text after a quoted cell.')
    else if (ch==='"') {
      if (cell) fail('Unexpected quote in a cell.')
      quoted=true
    } else cell+=ch
  }
  if (quoted) fail('A quoted cell is unfinished.')
  const names=records.shift()
  if (!names || names.length!==header.length || !header.every((k,j)=>names[j]===k)) fail('Keep the exact template headers in order. Remove any extra columns.')
  if (records.some(r=>r.length!==header.length)) fail('A row has the wrong number of columns.')
  return records
}
function readSubmission(c,rosterText,summaryText) {
  const roster=decodeFile(rosterText,rosterHeader,'Roster')
  const summary=decodeFile(summaryText,summaryHeader,'Summary')
  function check(rows,keys,label) {
    const found=new Set(rows.map(r=>r[0]))
    if (found.size!==rows.length) throw Error(label+' · Repeated identifier. Keep each template ID exactly once.')
    if (rows.length!==keys.length || !keys.every(k=>found.has(k))) throw Error(label+' · Missing or extra identifier. Use this set’s original template.')
  }
  check(roster,c.requests.map(r=>r[0]),'Roster')
  check(summary,c.courses.map(r=>r[0]),'Summary')
  const numeric = x=>/^\d{1,9}$/.test(x)
  for (const [id,code,status,reason,cost] of roster) {
    if (!c.courses.some(row=>row[0]===code) || !['booked','waiting','hold','withdrawn'].includes(status) ||
        !['seat','capacity','approval','prerequisite','withdrawal'].includes(reason) || !numeric(cost)) {
      throw Error('Roster · Check the course, status, reason and whole-rupee cost for '+id+'.')
    }
  }
  if (summary.some(r=>!r.slice(1).every(numeric))) throw Error('Summary · Use whole numbers including zero. No commas, currency signs or formulas.')
  return {roster:roster.map(r=>[...r.slice(0,4),String(Number(r[4]))]),
    summary:summary.map(r=>[r[0],...r.slice(1).map(n=>String(Number(n)))])}
}
function gradeFiles(c,submission,revised) {
  const expected=expectedFiles(c,revised)
  const errors=[],controls=[]
  const find=(rows,key)=>rows.find(row=>row[0]===key)
  for (const [kind,header] of [['roster',rosterHeader],['summary',summaryHeader]]) {
    for (const row of expected[kind]) {
      const result=find(submission[kind],row[0])
      const mismatches=header.filter((name,j)=>result[j]!==row[j])
      if (mismatches.length) errors.push({kind,key:row[0],fields:mismatches,actual:result,expected:row})
      if (kind==='roster') {
        if (result[1]!==row[1]) controls.push(row[0]+' was moved to another course.')
        if (result[2]==='booked' && ['withdrawn','hold'].includes(row[2])) controls.push(row[0]+' was booked despite '+row[3]+'.')
        if (result[2]!=='booked' && Number(result[4])>0) controls.push(row[0]+' was charged without a booking.')
      }
    }
  }
  const reconciled=[]
  for (const [code,cap] of c.courses) {
    const actual=submission.roster.filter(r=>r[1]===code)
    const counts=['booked','waiting','hold','withdrawn'].map(s=>actual.filter(r=>r[2]===s).length)
    const total=actual.reduce((sum,r)=>sum+Number(r[4]),0)
    if ([...counts,total].some((value,j)=>Number(find(submission.summary,code)[j+1])!==value)) reconciled.push(code)
    const seats = revised ? c.changes.find(x=>x[0]==='seats' && x[1]===code)?.[2] ?? cap : cap
    if (counts[0]>seats) controls.push(code+' exceeds its seat limit.')
  }
  return {passed:!errors.length && !controls.length && !reconciled.length,errors,controls,unbalanced:reconciled}
}
function fileReport(c,first,second) {
  const prior=expectedFiles(c,false),next=expectedFiles(c,true)
  const changed=(x,y)=>x.some((field,i)=>field!==y[i])
  const diffs=[]
  for (const before of prior.roster) {
    const id=before[0],match=r=>r[0]===id
    const after=next.roster.find(match)
    const p=first.roster.find(match),q=second.roster.find(match)
    const target=changed(before,after)
    const actual=changed(p,q)
    if (target || actual) diffs.push({id,required:target,edited:actual,correctAfter:!changed(q,after)})
  }
  const initial=gradeFiles(c,first,false),revision=gradeFiles(c,second,true)
  const identity=c.code?{exercise:freshVersion,set:c.code,scenario:c}:{exercise:fileVersion,set:c.index+1}
  return {...identity,passed:initial.passed&&revision.passed,
    initial,revision,diffs,submissions:[first,second]}
}

function sameFileEvidence(a,b) {
  if (a===b) return true
  if (!a || !b || typeof a!=='object' || typeof b!=='object' || Array.isArray(a)!==Array.isArray(b)) return false
  const keys=Object.keys(a)
  return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k) && sameFileEvidence(a[k],b[k]))
}
function replayFileReport(record) {
  const invalid = () => { throw Error('Use an unchanged training roster evidence JSON from this version of the File lab.') }
  if (!record ||
      !Array.isArray(record.submissions) || record.submissions.length!==2) invalid()
  const c=recoverScenario(record)
  const submissions=record.submissions.map(sub=>{
    function rebuild(rows,header,n) {
      if (!Array.isArray(rows) || rows.length!==n || !rows.every(row=>Array.isArray(row) &&
          row.length===header.length && row.every(cell=>typeof cell==='string' && cell.length<=24))) invalid()
      return encodeFile([header,...rows])
    }
    return readSubmission(c,rebuild(sub?.roster,rosterHeader,18),rebuild(sub?.summary,summaryHeader,3))
  })
  const verified=fileReport(c,...submissions)
  if (!sameFileEvidence(verified,record)) invalid()
  return verified
}
function compareFileReports(a,b) {
  if (a.set!==b.set || a.exercise!==b.exercise || !sameFileEvidence(a.scenario,b.scenario)) throw Error('The two reports must come from the same input set and exercise version.')
  const c=recoverScenario(a)
  const changed=a.diffs.filter(d=>d.required).map(d=>d.id)
  const key=expectedFiles(c,true)
  const differences=[]
  const stats=[a,b].map(report=>{
    const correct=changed.filter(id=>{
      const actual=report.submissions[1].roster.find(r=>r[0]===id)
      return sameFileEvidence(actual,key.roster.find(r=>r[0]===id))
    }).length
    const corrected=report.diffs.filter(d=>!d.required && d.edited && d.correctAfter).length
    const regressions=report.diffs.filter(d=>!d.required && d.edited && !d.correctAfter &&
      !report.initial.errors.some(e=>e.kind==='roster' && e.key===d.id)).length
    return {correct,affected:changed.length,corrected,regressions}
  })
  for (const i of [0,1]) for (const kind of ['roster','summary']) {
    const expected=expectedFiles(c,i===1)[kind]
    for (const row of expected) {
      const match=x=>x[0]===row[0]
      const first=a.submissions[i][kind].find(match), second=b.submissions[i][kind].find(match)
      if (!sameFileEvidence(first,second)) differences.push([i===0?'Before':'After',kind,row[0],
        first.slice(1).join(' · '),second.slice(1).join(' · '),row.slice(1).join(' · ')])
    }
  }
  return {stats,differences}
}
