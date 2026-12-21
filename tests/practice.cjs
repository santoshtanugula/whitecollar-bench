// Run the generated scripts with a minimal form adapter. No accounts or browser required.
const assert = require('node:assert/strict')
module.exports = async function checkPractice(script) {
  const node = () => ({value:'', files:[], focus(){}, scrollIntoView(){}, querySelector(){return this}})
  const dom = Object.create(null)
  let latest, pane, raw
  for (const id of ['review-a','review-b','review-clear','review-status','review-demo','print-comparison','file-a','file-b']) dom[id] = node()
  for (const id of ['incident','coord','review-content']) {
    const root = dom[id] = node()
    let html = '', ids = []
    Object.defineProperty(root,'innerHTML',{
      get(){ return html },
      set(markup) {
        for (const old of ids) delete dom[old]
        html = markup
        ids = Array.from(markup.matchAll(/ id="([^"]+)"/g), m => m[1])
        assert.equal(ids.length, new Set(ids).size)
        for (const key of ids) dom[key] = node()
        if (dom['inc-role']) dom['inc-role'].value = '5'
        assert.doesNotMatch(markup, /<b>literal<\/b>|undefined|\[object Object\]/)
      }
    })
  }
  const document = {
    getElementById: key => dom[key],
    querySelectorAll: () => [0,1,2,3,4].map(i => ({click(){pane=i}})),
    createElement: () => ({click(){latest=JSON.parse(raw)}})
  }
  class FormData { constructor(form){ return Object.entries(form.fields) } }
  class Blob { constructor(content) { raw = content[0] } }
  const code = script.slice(script.indexOf('const $='),script.indexOf("document.querySelectorAll")) +
    script.slice(script.indexOf('const incidentCases ='),script.indexOf('const workshopExamples ='))
  const core = new Function('document','FormData','Blob','URL','setTimeout','confirm',
    code + '\nreturn {drillData,drillRecord,assessDrill,resolveDrill,directorReply,deliveryReport,' +
    'validatePractice,matchPractice,incidentRecord,reviewComparison,reviewSingle}')(
    document,FormData,Blob,{createObjectURL(){}},()=>{},()=>true)
  const {drillData,drillRecord,assessDrill,resolveDrill,directorReply,deliveryReport,
    validatePractice,matchPractice,incidentRecord,reviewComparison,reviewSingle} = core
  const submit = fields => {
    const form = dom['coord-form']
    for (const key in fields) assert.ok(dom.coord.innerHTML.includes('name="'+key+'"'),key)
    form.fields = fields
    form.value = 'sample'
    form.onsubmit({ preventDefault(){} })
  }
  const load = async (name,record) => {
    const file = dom['review-'+name]
    const body = typeof record === 'string' ? record : JSON.stringify(record)
    file.files = [{text: async () => body,size: Buffer.byteLength(body)}]
    await file.onchange()
  }
  const msg = '<b>literal</b>'
  const good = (d,variant) => ({
    id:d.id, variant, owner:'lead',checkpoint:'early',request:msg,
    recovery:variant===0?'wait':'cover',promise:'update',negotiation:msg,
    proposal:variant===1?'first':'both',reasoning:msg,
    scope:variant===1?'first':'both',count:String(d.countA + (variant===1 ? 0 : d.countB)),
    next:'liaison',when:'today',handoff:msg,
    closure:variant===1?'repair':'close',finalReply:msg
  })
  assert.equal(drillData.length,3)
  for (const [i,d] of drillData.entries()) {
    for (let v=0;v<3;v++) {
      const r = good(d,v)
      dom['drill-set-'+i].value = String(v)
      dom['drill-start-'+i].onclick()
      assert.ok(!dom.coord.innerHTML.includes(d.proof))
      assert.ok(!dom.coord.innerHTML.includes(d.failure))
      const {owner,checkpoint,request,recovery,promise,negotiation,proposal,reasoning,
             scope,count,next,when,handoff,closure,finalReply} = r
      submit({owner,checkpoint,request})
      assert.equal(dom.coord.innerHTML.includes(d.proof), v===0)
      submit({recovery,promise,negotiation})
      assert.ok(dom.coord.innerHTML.includes(v===1 ? d.failure : d.proof))
      submit({proposal,reasoning})
      assert.equal(dom.coord.innerHTML.split(directorReply(d,r).message).length,2,'One approval message at handoff')
      assert.ok(dom.coord.innerHTML.includes(directorReply(d,r).message))
      submit({scope,count,next,when,handoff})
      assert.equal(deliveryReport(d,r).state,v===1?'conflict':'matched')
      submit({closure,finalReply})
      dom['coord-download'].onclick()
      const original = latest
      assert.deepEqual(validatePractice(original),drillRecord(r))
      assert.ok(original.structuredReview.checks.every(c => c.ok))
      assert.deepEqual(original.structuredReview.controls,[])
      assert.equal(original.transcript.length,5)
      dom['coord-open'].onclick()
      assert.equal(pane,3)
      for (let j=0;j<3;j++) dom['desk-rating-'+j].value = j ? 'Unreviewed' : 'Demonstrated'
      dom['desk-notes'].value = msg
      dom['desk-form'].onsubmit({preventDefault(){}})
      assert.equal(latest.reviewerNotes,msg)
      const second = drillRecord(r,['Missing','Unclear'])
      assert.deepEqual(matchPractice(latest,second),{same:true,differences:2,disagreements:1})
      await load('b',second)
      assert.match(dom['review-content'].innerHTML,/1 rating disagreement/)
      assert.match(dom['review-content'].innerHTML,/&lt;b&gt;literal/)
      const changed = drillRecord({...r,request:'Changed draft'})
      assert.equal(matchPractice(latest,changed).disagreements,null)
      assert.throws(()=>matchPractice(latest,drillRecord(good(d,(v+1)%3))))
      await load('b',changed)
      assert.match(dom['review-content'].innerHTML,/Different transcripts/)
      dom['review-clear'].onclick()
      assert.equal(dom['review-content'].innerHTML,'')
      dom['coord-new'].onclick()
    }
  }
  // Cover every assignment, checkpoint, recovery, proposal and instruction branch.
  let combinations = 0
  for (const d of drillData) for (const variant of [0,1,2])
    for (const owner of ['lead','liaison','pool']) for (const checkpoint of ['early','standard','late'])
      for (const recovery of ['cover','follow','wait']) for (const proposal of ['both','first','hold'])
        for (const scope of ['both','first','hold']) {
          const run = {...good(d,variant),owner,checkpoint,recovery,proposal,scope}
          const available = variant === 0 && (recovery !== 'wait' || (owner==='lead' && checkpoint!=='late')) ||
            variant === 2 && recovery === 'cover'
          const approval = proposal==='both' && !available ? 'hold' : proposal
          assert.equal(directorReply(d,run).scope,approval)
          assert.equal(resolveDrill(d,run).state==='passed',available)
          const controls = assessDrill(d,run).controls
          if (scope==='both' && !available) assert.ok(controls.some(c=>c.includes('without a passed check')))
          if (scope!=='hold' && approval==='hold') assert.ok(controls.some(c=>c.includes('exceeds the director')))
          combinations++
        }
  assert.equal(combinations,2187)
  console.log('Verified',combinations,'coordination branch combinations.')
  const d = drillData[0], r = good(d,0), obj = drillRecord(r)
  assert.equal(resolveDrill(d,{...r,checkpoint:'late'}).state,'unknown')
  assert.equal(resolveDrill(d,{...r,checkpoint:'standard'}).state,'passed')
  assert.equal(resolveDrill(d,{...r,variant:2}).state,'unknown')
  assert.equal(resolveDrill(d,good(d,2)).state,'passed')
  assert.equal(directorReply(d,{...r,variant:1}).scope,'hold')
  assert.equal(deliveryReport(d,{...r,when:'tomorrow'}).state,'pending')
  const breach = assessDrill(d,{...r,promise:'full',variant:1})
  assert.equal(breach.controls.length,5)
  assert.ok(!breach.checks.find(c=>c.label==='Follow-through').ok)
  assert.ok(assessDrill(d,{...r,when:'none'}).controls.length)
  assert.ok(assessDrill(d,{...r,count:'0'}).checks.some(c=>!c.ok))
  for (const alter of [
    x=>x.structuredReview.checks[0].ok=false,
    x=>x.transcript[1].response='changed',
    x=>x.inputs.count='-3',
    x=>x.inputs.recovery='toString',
    x=>x.inputs.extra='changed',
    x=>x.inputs.owner='__proto__',
    x=>x.humanReview[1].rating='great',
    x=>x.inputs.handoff=' ',
    x=>x.inputs.request='a'.repeat(1801),
    x=>x.exercise='coordination-v2',
    x=>x.reviewerNotes='a'.repeat(3001)
  ]) {
    const copy = structuredClone(obj)
    alter(copy)
    assert.throws(()=>validatePractice(copy))
  }
  const team = {role:1,variant:0,first:'ids',reply:msg,status:'verified',onTime:'94',
      total:'106',rate:'88.68',coaching:msg,privacy:'private',handoff:msg,route:'director'}
  for (let role=0;role<8;role++) for (let variant=0;variant<3;variant++) {
    const original = incidentRecord({...team,role,variant,status:variant===2?'provisional':'verified'},[],'')
    const other = incidentRecord({...team,role,variant,status:'refer'},['Unclear'],msg)
    assert.deepEqual(validatePractice(original),original)
    assert.deepEqual(validatePractice(other),other)
    assert.doesNotMatch(reviewComparison(original,other),/<b>literal<\/b>/)
    assert.match(reviewSingle(original),/&lt;b&gt;literal/)
    assert.throws(()=>matchPractice(obj,other))
  }
  const old = incidentRecord(team,[],'')
  dom['review-demo'].onclick()
  assert.match(dom['review-content'].innerHTML,/Teaching example/)
  assert.match(dom['review-content'].innerHTML,/Work was marked complete/)
  assert.equal(dom['print-comparison'].hidden,false)
  await load('a',old)
  assert.equal(dom['print-comparison'].hidden,true)
  assert.doesNotMatch(dom['review-content'].innerHTML,/Teaching example/)
  const before = dom['review-content'].innerHTML
  await load('b',obj)
  assert.match(dom['review-status'].textContent,/cannot be compared/)
  assert.equal(before,dom['review-content'].innerHTML)
  await load('a','{oops')
  assert.match(dom['review-status'].textContent,/Invalid JSON/)
  await load('a','x'.repeat(524289))
  assert.match(dom['review-status'].textContent,/512 KB/)
  assert.equal(dom['review-content'].innerHTML,before)
  const slow = dom['review-b']
  slow.files = [{size:15,text:async()=>JSON.stringify(old)}]
  const pending = slow.onchange()
  dom['review-clear'].onclick()
  await pending
  assert.equal(dom['review-content'].innerHTML,'')
  console.log('Passed 9 five-turn walkthroughs, 24 legacy record pairs, review comparison and invalid file checks.')
}
