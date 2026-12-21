const assert = require('node:assert/strict')

module.exports = async function testStudy(study) {
  const core = study.slice(0,study.indexOf('function mountStudy('))
  const {readStudyRun,studyGroups,studyCSV,studyDemo,readArchive,expense,appendStudy,detailedStudy,studyTables,
    pack,changes,handoffs,decisions,inputIDs,plan} = new Function(core+
    '\nreturn {readStudyRun,studyGroups,studyCSV,studyDemo,readArchive,expense,appendStudy,detailedStudy,studyTables,'+
    'pack,changes,handoffs,decisions,inputIDs,plan}')()
  function make(course,i=0) {
    const r = {version:'browser-work-v1',course,agent:'Fixture',kind:'tool',access:'screen',mode:'browser',
      state:'complete',inputs_id:inputIDs[course]||inputIDs.browser,date:new Date(Date.UTC(2026,1,1,i)).toISOString()}
    r.attempts = plan(r).map(([round,index])=>{
      const t=({full:pack,short:pack,changes,handoffs,decisions})[course][round][index]
      const a = {key:t.id,seed:course==='short'?78:75+round,status:'done',passed:true,seconds:10,flag:''}
      if (course==='changes') a.responses = [...t.change.before,...t.change.after]
      if (course==='decisions') a.answers = t.decision.fields.map(f=>f.answer)
      if (course==='handoffs') {
        const j=t.job,[team,action]=j.routes[j.status]
        a.events=[['save',j.target,j.status,j.value],[action,j.target,team,'']]
      }
      return a
    })
    return r
  }
  const runs = ['full','decisions','handoffs','changes','short'].map(c=>make(c))
  const items = runs.map(readStudyRun)
  const g = studyGroups(items)
  assert.equal(g[0].balanced,true)
  assert.equal(g[0].series.at(-1).metrics.passes,75)
  assert.equal(g[0].series.at(-1).metrics.repeated,0)
  assert.equal(g[0].series.at(-1).metrics.total,null)
  assert.equal(g[0].series.at(-1).metrics.seconds,750)
  assert.equal(studyGroups(items.slice(0,3))[0].balanced,false)
  const extra = readStudyRun(make('full',1))
  const partial = [...items,extra]
  assert.equal(studyGroups(partial)[0].balanced,false)
  const other = readStudyRun({...make('full',2),access:'assisted'})
  assert.equal(studyGroups([...items,other]).length,2)
  const person = readStudyRun({...make('full',3),kind:'human'})
  assert.equal(studyGroups([...items,other,person]).length,3)
  const archiveFixture = {version:'work-study-v1',currency:'INR',rows:items}
  assert.deepEqual(readArchive(JSON.parse(JSON.stringify(archiveFixture))).rows,items)
  assert.throws(()=>readArchive({...archiveFixture,currency:'XYZ'}))
  assert.throws(()=>appendStudy([...items],items[2]))
  assert.throws(()=>readArchive({...archiveFixture,rows:[...items,items[1]]}))
  assert.throws(()=>readArchive({...archiveFixture,rows:[{...items[0],rate:-2}]}))
  assert.throws(()=>readStudyRun({...runs[0],date:'bad'}))
  assert.throws(()=>readStudyRun({...runs[0],state:'incomplete'}))
  const forged = make('changes')
  forged.attempts[0].passed=false
  assert.throws(()=>readStudyRun(forged))
  const bad = make('full')
  Object.assign(bad.attempts[0],{status:'timeout',passed:false,seconds:4})
  assert.throws(()=>readStudyRun(bad))
  assert.equal(expense({charge:1,minutes:0,rate:null}),1)
  assert.equal(expense({charge:null,minutes:0,rate:0}),null)
  assert.equal(expense({charge:2,minutes:10,rate:60}),12)
  assert.equal(expense({charge:0,minutes:10,rate:null}),null)
  const twice = [...items,...runs.map(r=>readStudyRun(make(r.course,4)))]
  for (const row of twice) Object.assign(row,{charge:1,minutes:10,rate:30})
  twice[0].run.attempts[0].passed=false
  const all = studyGroups(twice)[0].series.at(-1).metrics
  assert.equal(all.passes,149)
  assert.equal(all.attempts,150)
  assert.equal(all.repeated,75)
  assert.equal(all.variable,1)
  assert.equal(all.stablePass,74)
  assert.equal(all.minutes,80)
  assert.equal(all.total,48)
  assert.equal(all.perPass,48/149)
  const failed = make('full')
  failed.attempts.forEach(a=>a.passed=false)
  const noPass = [{...readStudyRun(failed),charge:2,minutes:0}]
  assert.equal(studyGroups(noPass)[0].series[0].metrics.perPass,null)
  assert.match(studyTables(noPass,'USD'),/No passes/)
  const demo = studyDemo()
  assert.equal(demo.length,4)
  assert.equal(studyGroups(demo).length,2)
  assert.match(detailedStudy(demo),/Unexpected send/)
  demo[0].run.agent = '=1+2 <b>sample</b>'
  assert.match(studyCSV(demo,'INR'),/"'=1\+2/)
  assert.doesNotMatch(studyTables(demo,'USD'),/<b>sample/)
  assert.doesNotMatch(detailedStudy(demo),/<b>sample/)
  const dom={}
  let output
  const document={
    getElementById:id=>dom[id] ||= {querySelectorAll:()=>[],validity:{valid:true}},
    createElement:()=>({click(){}})
  }
  const URL = {createObjectURL(blob){output=blob;return 'sample'},revokeObjectURL(){}}
  new Function('document','URL','confirm','setTimeout',study)(document,URL,()=>true,()=>{})
  dom.example.onclick()
  assert.equal(dom.archive.disabled,true)
  assert.equal(dom.fiction.hidden,false)
  dom.clear.onclick()
  const input=dom['study-files']
  const load = async objects => {
    input.files = objects.map(o=>({size:2000,name:'run.json',text:async()=>JSON.stringify(o)}))
    await input.onchange({target:input})
  }
  await load(runs)
  assert.match(dom.analysis.innerHTML,/Combined Pilot 04/)
  assert.equal(dom.archive.disabled,false)
  dom['cost-0-charge'].value='10'
  dom['cost-0-charge'].valueAsNumber=10
  dom['cost-0-charge'].oninput()
  dom.archive.onclick()
  const stored = JSON.parse(await output.text())
  assert.equal(stored.rows[0].charge,10)
  assert.equal(stored.rows[0].minutes,null)
  dom.clear.onclick()
  await load([stored])
  assert.match(dom.expenses.innerHTML,/value="10"/)
  await load([runs[0]])
  assert.match(dom.notice.textContent,/Duplicate/)
  dom.summary.onclick()
  assert.match(await output.text(),/Combined Pilot 04/)
  console.log('Passed study import, replay, balanced coverage, repeatability, cost, archive and CSV checks.')
}
