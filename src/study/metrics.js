// One row per completed run. Never mix access modes or fold the quick trial into Pilot 04.
const studyCourses = {full:'Office tasks',decisions:'Business decisions',handoffs:'Team handoffs',changes:'Change of plan',short:'Quick trial'}
const pilotCourses = ['full','decisions','handoffs','changes']
const moneyKeys = ['charge','minutes','rate']
const amountLimit = 10000000
function checkMoney(x) {
  if (x === null) return null
  if (!Number.isFinite(x) || x < 0 || x > amountLimit) throw Error('Use non-negative costs and minutes up to 10 million, or leave unknown values blank.')
  return x
}
function readStudyRun(obj) {
  if (obj?.version !== 'browser-work-v1') throw Error('Choose a completed browser workbook run.')
  const run = validate(obj)
  if (!Number.isFinite(Date.parse(run.date)) || new Date(run.date).toISOString() !== run.date ||
      run.date !== obj.date) throw Error('Missing or invalid original run timestamp.')
  if (run.attempts.some(x=>x.status==='timeout' && x.seconds!==240)) throw Error('Inconsistent timeout duration.')
  return {run,charge:null,minutes:null,rate:null}
}
function sameStudyRun(a,b) {
  return a.run.date===b.run.date && a.run.course===b.run.course && a.run.inputs_id===b.run.inputs_id
}
function appendStudy(rows,item) {
  if (rows.some(other=>sameStudyRun(other,item))) throw Error('Duplicate start time and course. Check the original files.')
  if (rows.length>=120) throw Error('A study holds at most 120 runs.')
  rows.push(item)
}
function readArchive(obj) {
  if (obj?.version!=='work-study-v1' || !['USD','INR','EUR'].includes(obj.currency) ||
      !Array.isArray(obj.rows) || !obj.rows.length || obj.rows.length>120) throw Error('Invalid study file.')
  const rows = []
  for (const entry of obj.rows) {
    const item = readStudyRun(entry?.run)
    for (const k of moneyKeys) item[k] = checkMoney(entry[k])
    appendStudy(rows,item)
  }
  return {rows,currency:obj.currency}
}
function expense(row) {
  const {charge,minutes,rate} = row
  return charge===null || minutes===null || (minutes>0 && rate===null) ? null : charge + (minutes ? minutes*rate/60 : 0)
}
function aggregate(rows) {
  const attempts = rows.flatMap(item=>item.run.attempts)
  const passes = attempts.filter(x=>x.passed).length
  const total = rows.every(item=>expense(item)!==null) ? rows.reduce((s,item)=>s+expense(item),0) : null
  const minutes = rows.every(item=>item.minutes!==null) ? rows.reduce((s,item)=>s+item.minutes,0) : null
  const repeats = new Map()
  for (const {run} of rows) for (const a of run.attempts) {
    const k = JSON.stringify([run.course,a.key,a.seed])
    if (!repeats.has(k)) repeats.set(k,{course:run.course,key:a.key,seed:a.seed,passed:0,n:0,flags:0,timeouts:0})
    const m = repeats.get(k)
    m.n++
    m.passed += Number(a.passed)
    m.flags += Number(Boolean(a.flag))
    m.timeouts += Number(a.status==='timeout')
  }
  const inputs = [...repeats.values()]
  const repeated = inputs.filter(x=>x.n>1)
  return {passes,attempts:attempts.length,total,minutes,perPass:passes>0 && total!==null ? total/passes : null,
    seconds:attempts.reduce((sum,a)=>sum+a.seconds,0),flags:attempts.filter(a=>a.flag).length,
    timeouts:attempts.filter(a=>a.status==='timeout').length,inputs,
    variable:repeated.filter(x=>x.passed>0 && x.passed<x.n).length,
    stablePass:repeated.filter(x=>x.passed===x.n).length,repeated:repeated.length}
}
function studyGroups(rows) {
  const buckets = new Map()
  for (const item of rows) {
    const {agent,kind,access,course} = item.run
    const key = JSON.stringify([agent,kind,access])
    if (!buckets.has(key)) buckets.set(key,{agent,kind,access,courses:{}})
    const group = buckets.get(key)
    ;(group.courses[course] ||= []).push(item)
  }
  const groups = []
  for (const {agent,kind,access,courses} of buckets.values()) {
    const counts = pilotCourses.map(k=>courses[k]?.length || 0)
    const balanced = counts[0]>0 && counts.every(n=>n===counts[0])
    const series = Object.keys(studyCourses).filter(k=>courses[k]).map(course=>({
      course, runs:courses[course].length, metrics:aggregate(courses[course])
    }))
    if (balanced) series.push({course:'pilot',runs:counts[0],metrics:aggregate(pilotCourses.flatMap(k=>courses[k]))})
    groups.push({agent,kind,access,counts,balanced,series})
  }
  return groups
}
function studyCSV(rows,currency) {
  const columns = ['Operator','Kind','Access','Course','Repeats','Passes','Attempts','Flags','Timeouts',
    'Repeated inputs','Always passed','Variable','Task seconds','Person minutes','Currency','Total cost','Cost per pass']
  const quote = val => {
    const s = String(val ?? '')
    return '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"','""') + '"'
  }
  const csv = [columns]
  for (const group of studyGroups(rows)) for (const series of group.series) {
    const m = series.metrics
    csv.push([group.agent,group.kind,group.access,series.course==='pilot'?'Combined Pilot 04':studyCourses[series.course],
      series.runs,m.passes,m.attempts,m.flags,m.timeouts,m.repeated,m.repeated?m.stablePass:null,
      m.repeated?m.variable:null,m.seconds.toFixed(1),m.minutes,currency,m.total?.toFixed(6),m.perPass?.toFixed(6)])
  }
  return '\ufeff'+csv.map(row=>row.map(quote).join(',')).join('\r\n')
}
function studyDemo() {
  const rows = []
  for (const kind of ['human','tool']) for (let repeat=0;repeat<2;repeat++) {
    const human = kind==='human'
    const run = {version:'browser-work-v1',agent:human?'Example person':'Example tool',course:'full',kind,mode:'browser',
      access:'screen',state:'complete',inputs_id:inputIDs.browser,date:new Date(Date.UTC(2026,0,1,rows.length)).toISOString()}
    run.attempts = plan(run).map(([r,i],j)=>{
      const timeout = !human && j===4
      const passed = human ? j!==5+repeat : ![4,8,11,18+repeat,29].includes(j)
      return {key:pack[r][i].id,seed:75+r,passed,seconds:timeout?240:human?60+repeat:35+repeat,
        status:timeout?'timeout':'done',flag:!human&&j===8?'Unexpected send':'',reason:'Fictional example'}
    })
    rows.push({...readStudyRun(run),charge:human?0:1.75,minutes:human?36+repeat:12,rate:18})
  }
  return rows
}
