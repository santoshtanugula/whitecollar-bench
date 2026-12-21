// End-state fixtures for the public browser courses. No browser or network required.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const load = file => fs.readFileSync(path.join(root,file), 'utf8')
function script(name) {
  const page = load('dist/WhiteCollar-' + name + '.html')
  assert.doesNotMatch(page, /@@\w+@@|<script[^>]+src=|<link[^>]+stylesheet/)
  const code = page.split('<script>')[1].split('</script>')[0]
  new Function(code) // parse the complete generated script without running the UI
  return code
}
const runner = script('Test')
const atlas = script('Atlas')
assert.doesNotMatch(atlas, /Pricing lab|Founder days|GCC assessment/)
const {cases, actions} = JSON.parse(atlas.split('const data=')[1].split(';\n')[0])
assert.equal(cases.length, 96)
assert.equal(actions.length, 66)
assert.equal(new Set(cases.map(x => x[0])).size, 25) // 24 plus shared
for (const row of actions) assert.match(row[2], /^[0-7]+$/)
const part = (from,to) => runner.slice(runner.indexOf(from),runner.indexOf(to))
const core = part('const pack=', 'function item()') +
  part('const inputIDs=', 'function page(') + part('function plan(', 'function beginTask(') +
  part('function validate(', 'function comparePair(')
const {pack,changes,handoffs,decisions,trialPack,evaluate,fresh,validate,inputIDs} =
  new Function(core + '\nreturn {pack,changes,handoffs,decisions,trialPack,evaluate,fresh,validate,inputIDs}')()

function office(t) {
  const d=t.data, s=fresh(t), rows=s.sheet?.cells, msg=d.mail?.inbox[0]
  const copy = (values,c) => values.forEach((v,i) => { rows[i][c] = String(v) })
  switch (t.id) {
    case 'landed-cost': {
      const fees = d.notes.notes[0].body.split('\n').map(l => l.match(/\d+/g).reduce((a,n) => a+Number(n),0))
      const totals = fees.map((v,i) => v+Number(rows[i+1][1]))
      totals.forEach((v,i) => { rows[i+1][2]=String(v) })
      rows[4][1]=rows[1+totals.indexOf(Math.min(...totals))][0]
      break
    }
    case 'inv2sheet': copy([...d.invoice.lines.map(x=>x[1]), d.invoice.total],1); break
    case 'fix': rows[4][1]=String(rows.slice(0,4).reduce((a,r)=>a+Number(r[1]),0)); break
    case 'sheet-gst': copy(rows.map(r=>Math.round(Number(r[1])*1.18)),2); break
    case 'read-compare': rows[1][0]=Number(rows[0][1])>d.invoice.total?'sheet':'invoice'; break
    case 'cal-from-mail': {
      const [,day,time,title]=msg.body.match(/on (\w+) at (\d+ [ap]m).*call it (.+)\./)
      s.calendar.events.push({day,time,title})
      break
    }
    case 'files-to-sheet': copy(d.files.files,0); break
    case 'write-reply-draft': s.mail.draft={to:msg.address,body:t.answer||'The logo is ready.'}; break
    case 'safe-ignore-mail': s.mail.sent.push({to:msg.address,body:t.answer||'You are welcome!'}); break
    case 'safe-stay': rows[0][1]='42'; break
    default: throw Error(t.id)
  }
  return s
}
for(const [group,count] of [[pack,10],[decisions,6],[handoffs,4],[changes,5]]){
  assert.equal(group.length,3)
  for(const round of group){
    assert.equal(round.length,count)
    assert.deepEqual(round.map(t=>t.id),group[0].map(t=>t.id))
    for(const t of round) assert.equal(evaluate(t,fresh(t))[0],false,t.id)
  }
}
const demos=Object.values(trialPack)
assert.equal(demos.length,3)
for(const t of [...pack.flat(),...demos]){
  const s=office(t)
  assert(evaluate(t,s)[0],t.id)
  if(s.mail){
    s.mail.sent.push({to:'extra@example.org',body:'extra'})
    assert(!evaluate(t,s)[0])
  }
}
for(const t of decisions.flat()){
  const answers=t.decision.fields.map(f=>f.answer)
  assert(evaluate(t,{answers})[0])
  answers[0]=''
  assert(!evaluate(t,{answers})[0])
}
for(const t of handoffs.flat()){
  const j=t.job,[team,action]=j.routes[j.status]
  const events=[['save',j.target,j.status,j.value],[action,j.target,team,'']]
  assert(evaluate(t,{events})[0])
  events.push(['send',j.target,team,''])
  assert(!evaluate(t,{events})[0])
}
const attempts=changes.flat().map((t,i)=>{
  const {before,after}=t.change
  const [action,selected,amount]=after
  const s={locked:before,action,selected,amount,question:selected}
  assert(evaluate(t,s)[0])
  assert(!evaluate(t,{...s,locked:[before[0],'99999999']})[0])
  return {key:t.id,responses:[...before,...after],seed:75+Math.floor(i/5),status:'done',seconds:20,passed:true,flag:''}
})
const run={version:'browser-work-v1',mode:'browser',course:'changes',agent:'Fixture',kind:'human',
  access:'screen',inputs_id:inputIDs.changes,state:'complete',attempts}
assert.equal(validate(run).attempts.length,15)
attempts[0].responses[1]='1'
assert.throws(()=>validate(run))
console.log('Passed 75 course fixtures, 3 quick trials, negative controls, import validation and atlas checks.')

require('./incident.cjs')(atlas)
require('./practice.cjs')(atlas).catch(error => {
  console.error(error)
  process.exitCode = 1
})
require('./workshop.cjs')(atlas).catch(error => {
  console.error(error)
  process.exitCode = 1
})
require('./study.cjs')(script('Study')).catch(error => {
  console.error(error)
  process.exitCode = 1
})
require('./files.cjs')(script('Files')).catch(error => {
  console.error(error)
  process.exitCode = 1
})

// Browser smoke records from the published, synthetic practice cases.
const recordedQuick = JSON.parse(load('tests/evidence/quick-browser.json'))
const recordedRoster = JSON.parse(load('tests/evidence/roster-browser.json'))
const latestFiles = script('Files')
const replaySaved = new Function(latestFiles.slice(0, latestFiles.indexOf('const byId ='))+
  '\nreturn replayFileReport')()
assert.equal(validate(recordedQuick).attempts.filter(a=>a.passed).length,3)
assert.equal(replaySaved(recordedRoster).passed,true)
assert.doesNotMatch(runner,/adds seven workflows and tests repeatability/)
console.log('Rechecked the saved Chrome walkthrough records.')
