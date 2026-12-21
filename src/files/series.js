// A planned pair contains two attempts on identical inputs. Scores always come from replay.
const seriesVersion='training-roster-series-v1'
const seriesOutcomes={pending:'Pending',timeout:'Timed out',invalid:'No valid files',stopped:'Stopped early'}
function rosterPlan(sets,currency) {
  if (!['INR','USD','EUR','GBP'].includes(currency)) throw Error('Choose one reporting currency.')
  if (!Array.isArray(sets) || !sets.length || sets.length>12) throw Error('Choose 1 to 12 facilitator sets.')
  const rows=sets.map(raw=>({
    scenario:readPrivateSet(raw),
    attempts:['A','B'].map(()=>({status:'pending',report:null,charge:null,minutes:null}))
  }))
  if (new Set(rows.map(x=>x.scenario.code)).size!==rows.length) throw Error('Repeated set code. Use distinct fresh sets.')
  return {version:seriesVersion,currency,rows}
}
function checkedAttempt(scenario,attempt) {
  const {status,charge,minutes,report}=attempt || {}
  for (const x of [charge,minutes]) {
    if (x!==null && !(Number.isFinite(x) && x>=0 && x<=1000000 && Number(x.toFixed(2))===x))
      throw Error('Enter 0 to 1,000,000 with up to two decimal places or leave unknown values blank.')
  }
  if (status==='file') {
    const verified=replayFileReport(report)
    if (!sameFileEvidence(verified.scenario,scenario)) throw Error('This evidence belongs to a different set.')
    return {status,report:verified,charge,minutes}
  }
  if (!Object.hasOwn(seriesOutcomes,status) || typeof status!=='string' || report!==null)
    throw Error('Choose a valid outcome or supply the evidence JSON.')
  return {status,report:null,charge,minutes}
}
function restoreSeries(data) {
  const invalid=()=>{throw Error('Choose an unchanged File lab series JSON.')}
  if (data?.version!==seriesVersion || !Array.isArray(data.rows)) invalid()
  const plan=rosterPlan(data.rows.map(r=>({version:freshVersion,scenario:r?.scenario})),data.currency)
  plan.rows.forEach((r,i)=>{
    const entries=data.rows[i].attempts
    if (!Array.isArray(entries) || entries.length!==2) invalid()
    r.attempts=entries.map(a=>checkedAttempt(r.scenario,a))
  })
  if (!sameFileEvidence(plan,data)) invalid()
  return plan
}
function seriesSummary(plan) {
  const final=plan.rows.every(r=>r.attempts.every(x=>x.status!=='pending'))
  const paired={both:0,a:0,b:0,neither:0,waiting:0}
  for (const {attempts:[a,b]} of plan.rows) {
    if (a.status==='pending'||b.status==='pending') paired.waiting++
    else if (a.report?.passed && b.report?.passed) paired.both++
    else if (a.report?.passed) paired.a++
    else if (b.report?.passed) paired.b++
    else paired.neither++
  }
  const sides=[0,1].map(i=>{
    const rows=plan.rows.map(r=>r.attempts[i])
    const count=key=>rows.filter(a=>a.status===key).length
    const reports=rows.map(r=>r.report).filter(Boolean)
    const passes=reports.filter(r=>r.passed).length
    const total=key=>final && rows.every(a=>a[key]!==null)?
      rows.reduce((n,a)=>n+Math.round(a[key]*100),0)/100:null
    const charge=total('charge')
    return {passes,completed:reports.length,timeout:count('timeout'),invalid:count('invalid'),
      stopped:count('stopped'),pending:count('pending'),charge,minutes:total('minutes'),
      perPass:passes && charge!==null?charge/passes:null,
      flagged:reports.filter(r=>r.initial.controls.length+r.revision.controls.length>0).length}
  })
  return {final,paired,sides}
}
function seriesExample() {
  let seed=114
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
  const plan=rosterPlan(Array.from({length:3},()=>({version:freshVersion,scenario:newRoster(random)})),'USD')
  plan.rows.forEach(({scenario:c,attempts},i)=>{
    const start=expectedFiles(c,false),finish=expectedFiles(c,true)
    attempts[0]={status:'file',report:fileReport(c,start,i===0?start:finish),charge:1,minutes:3}
    attempts[1]=i===2?{status:'timeout',report:null,charge:2,minutes:6}:
      {status:'file',report:fileReport(c,start,finish),charge:2,minutes:2}
  })
  return restoreSeries(plan)
}

// Only aggregate rows leave this function. Neither the scenarios nor the submissions are exported.
function seriesCSV(plan) {
  const {final,paired,sides}=seriesSummary(restoreSeries(plan))
  if (!final) throw Error('Record all outcomes before exporting totals.')
  const rows=[['scope','measure','value','unit'],['series','planned_sets',plan.rows.length,'sets'],
    ['series','both_passed',paired.both,'sets'],['series','only_a_passed',paired.a,'sets'],
    ['series','only_b_passed',paired.b,'sets'],['series','neither_passed',paired.neither,'sets']]
  const amount=n=>n===null?'':n.toFixed(2)
  sides.forEach((side,i)=>{
    const key=i?'B':'A'
    rows.push([key,'planned',plan.rows.length,'attempts'],[key,'completed',side.completed,'attempts'],
      [key,'full_passes',side.passes,'attempts'],[key,'timed_out',side.timeout,'attempts'],
      [key,'no_valid_files',side.invalid,'attempts'],[key,'stopped',side.stopped,'attempts'],
      [key,'reports_with_flags',side.flagged,'reports'],[key,'charges',amount(side.charge),plan.currency],
      [key,'charges_per_pass',amount(side.perPass),plan.currency],[key,'human_time',amount(side.minutes),'minutes'])
  })
  return encodeFile(rows)
}
