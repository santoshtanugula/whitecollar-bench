// Fresh practice sets. The facilitator keeps a complete copy, including the update.
// The participant page contains only the initial sources and blank CSV templates.
const freshVersion = 'training-roster-fresh-v1'
function newRoster(random=Math.random) {
  const pick = n=>Math.floor(random()*n)
  const mix = items=>{
    const result=items.slice()
    for (let i=result.length-1;i>0;i--) {
      const j=pick(i+1)
      ;[result[i],result[j]]=[result[j],result[i]]
    }
    return result
  }
  const code='F'+(100000+pick(900000))
  const capacities=mix([2,2,3])
  const courses=mix(['DATA','DESIGN','STORY','RADIO','SOUND','FIELD']).slice(0,3)
    .map((name,i)=>[name+'-'+code,capacities[i],(10+pick(31))*100])
  const ids=mix(Array.from({length:18},(_,i)=>code+'R'+(11+i)))
  const requests=[]
  // Make the last seat depend on an ID tie-break in at least one course.
  const tieCourse=courses[pick(courses.length)][0]
  for (const [name,limit] of courses) {
    const eligible=Array.from({length:4},()=>[1+pick(3),1+pick(8),'yes','met'])
    if (name===tieCourse) {
      const time=1+pick(8)
      for (let i=0;i<eligible.length;i++) {
        if (i===limit-1 || i===limit) eligible[i]=[2,time,'yes','met']
        else eligible[i][0]=i<limit-1?1:3
      }
    }
    const people=[
      ...eligible,[1+pick(3),1+pick(8),'pending','met'],
      [1+pick(3),1+pick(8),pick(2)?'yes':'pending','missing']
    ]
    for (const fields of people) requests.push([ids.pop(),name,...fields])
  }
  const result={code,requests:mix(requests),courses,changes:[]}
  const [seats,withdraw,approve]=mix(courses)
  const booked=expectedFiles(result,false).roster.filter(r=>r[1]===withdraw[0]&&r[2]==='booked')
  const pending=requests.filter(r=>r[1]===approve[0]&&r[4]==='pending')
  result.changes=mix([
    ['seats',seats[0],seats[1]+(pick(2)?1:-1)],
    ['withdraw',booked[pick(booked.length)][0],'yes'],
    ['approval',pending[pick(pending.length)][0],'yes']
  ])
  return result
}
function readPrivateSet(obj) {
  const check=ok=>{if(!ok) throw Error('Choose an original facilitator set JSON. Check the file and version.')}
  check(obj?.version===freshVersion)
  const c=obj.scenario
  check(c && typeof c.code==='string' && /^F[1-9][0-9]{5}$/.test(c.code))
  const {code,courses,requests,changes}=c
  check(sameFileEvidence(obj,{version:freshVersion,scenario:{code,courses,requests,changes}}))
  const validRows=(values,n,k)=>Array.isArray(values)&&values.length===n&&values.every(r=>Array.isArray(r)&&r.length===k)
  check(validRows(courses,3,3)&&validRows(requests,18,6)&&validRows(changes,3,3))
  const column=rows=>new Set(rows.map(row=>row[0]))
  const names=column(courses)
  check(names.size===3 && column(requests).size===18 && column(changes).size===3)
  const allowed=['DATA','DESIGN','STORY','RADIO','SOUND','FIELD'].map(name=>name+'-'+code)
  for(const [key,n,fee] of courses) {
    check(allowed.includes(key) && [2,3].includes(n) && Number.isInteger(fee) && fee>=1000 && fee<=4000 && fee%100===0)
    check(requests.filter(row=>row[1]===key).length===6)
  }
  const ids=Array.from({length:18},(_,i)=>code+'R'+(11+i))
  for(const [id,key,priority,time,a,q] of requests) {
    check(ids.includes(id)&&names.has(key)&&[1,2,3].includes(priority)&&Number.isInteger(time)&&time>=1&&time<=8)
    check(['yes','pending'].includes(a)&&['met','missing'].includes(q))
  }
  const affected=new Set()
  for(const [kind,id,val] of changes) {
    if(kind==='seats') {
      check(names.has(id)&&Number.isInteger(val)&&Math.abs(val-courses.find(row=>row[0]===id)[1])===1)
      affected.add(id)
    } else {
      check(['withdraw','approval'].includes(kind)&&ids.includes(id)&&val==='yes')
      const r=requests.find(row=>row[0]===id)
      if(kind==='approval') check(r[4]==='pending')
      else check(expectedFiles(c,false).roster.some(row=>row[0]===id&&row[2]==='booked'))
      affected.add(r[1])
    }
  }
  check(affected.size===3)
  return c
}
const labelSet = set => typeof set==='number'?'Set 0'+set:'Fresh set '+set
function recoverScenario(report) {
  if (report.exercise===fileVersion && [1,2,3].includes(report.set)) return fileCase(report.set-1)
  if (report.exercise===freshVersion && report.set===report.scenario?.code) {
    return readPrivateSet({version:freshVersion,scenario:report.scenario})
  }
  throw Error('This File lab version or set is not recognised.')
}
function sourceFiles(c) {
  return [
    ['Requests','requests',[requestHeader,...c.requests]],
    ['Course limits and fees','courses',[courseHeader,...c.courses]],
    ['Roster template','roster',[rosterHeader,...c.requests.map(r=>[r[0],r[1],'','',''])]],
    ['Summary template','summary',[summaryHeader,...c.courses.map(r=>[r[0],'','','','',''])]]
  ]
}
const rosterTemplate = @@ROSTER_TEMPLATE@@
function rosterPacket(c) {
  const data={code:c.code,files:sourceFiles(c).map(([label,name,rows])=>[label,name,encodeFile(rows)])}
  return rosterTemplate.replace('__RULES__',()=>fileRules())
    .replace('__INITIAL_INPUTS__',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
}
