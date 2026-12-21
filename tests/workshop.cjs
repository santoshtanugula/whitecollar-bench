const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

module.exports = async function checkWorkshop(script) {
  const el = () => ({value:'',checked:false,reportValidity(){return true},scrollIntoView(){},focus(){},click(){}})
  const nodes = {}
  const artifacts = []
  let payload, review, request = 0
  const document = {
    getElementById(id){ return nodes[id] ||= el() },
    createElement(){return {click(){artifacts.push({file:this.download,payload})}}}
  }
  const URL = {createObjectURL(b){payload=b.content},revokeObjectURL(){}}
  class Blob { constructor(parts){this.content=parts.join('')} }
  const pause = ()=>{}
  const code = 'const $ = id => document.getElementById(id);' + script.slice(script.indexOf('const drillData ='),script.indexOf('const reviewDesk =')) +
    script.slice(script.indexOf('const workshopExamples ='))
  const fns = new Function('document','URL','Blob','setTimeout','confirm','reviewDesk',
    code+'\nreturn {workshop,workshopExamples,participantPage,completeDraft,workshopRecord,guideFields,'+
    'validatePractice,matchPractice,reviewComparison,reviewSingle}')(
    document,URL,Blob,pause,()=>true,{open(r){review = r;request++}})
  const {workshop,workshopExamples,participantPage,completeDraft,workshopRecord,guideFields,
    validatePractice,matchPractice,reviewComparison,reviewSingle} = fns
  const submit = {preventDefault(){}}
  const load = async (name,obj) => {
    const input = nodes[name]
    const body = JSON.stringify(obj)
    input.files = [{size:Buffer.byteLength(body),text:async()=>body}]
    await input.onchange()
  }
  function play(html) {
    const elements = Object.fromEntries(Array.from(html.matchAll(/ id="([^"]+)"/g),m=>[m[1],el()]))
    const doc = {...document, getElementById:id=>elements[id]}
    elements.result.hidden = elements.revision.hidden = true
    elements['brief-data'].textContent = html.split('type="application/json">')[1].split('</script>')[0]
    const program = html.split('<script>')[1].split('</script>')[0]
    new Function('document','URL','Blob','setTimeout',program)(doc,URL,Blob,pause)
    assert.ok(!elements.update.textContent)
    assert.ok(!elements.deliverable.textContent)
    elements.firstDraft.value = ' '
    elements.firstForm.onsubmit(submit)
    assert.equal(elements.revision.hidden,true)
    elements.firstDraft.value = 'Original <b>draft</b>'
    elements.firstForm.onsubmit(submit)
    assert.ok(elements.update.textContent)
    assert.equal(elements.revision.hidden,false)
    elements.firstDraft.value = 'Attempted edit'
    elements.firstForm.onsubmit(submit)
    elements.finalDraft.value = 'New draft'
    elements.reason.value = ''
    elements.finalForm.onsubmit(submit)
    assert.equal(elements.result.hidden,true)
    elements.reason.value = 'A change was confirmed.'
    elements.finalForm.onsubmit(submit)
    assert.equal(elements.result.hidden,false)
    elements.save.onclick()
    const response = JSON.parse(artifacts.pop().payload)
    assert.equal(response.initial,'Original <b>draft</b>')
    assert.equal(response.final,'New draft')
    return response
  }
  for (const [i,draft] of workshopExamples.entries()) {
    nodes['workshop-example'].onchange({target:{value:String(i)}})
    nodes['ws-play'].onclick()
    assert.equal(artifacts.length,0)
    nodes['ws-check'].checked = true
    nodes['ws-private'].onclick()
    const bundle = JSON.parse(artifacts.pop().payload)
    assert.deepEqual(bundle.draft,draft)
    nodes['ws-play'].onclick()
    const page = artifacts.pop().payload
    const checkedIn = fs.readFileSync(path.join(__dirname,'../dist/cases/case-'+String(i+1).padStart(2,'0')+'.html'),'utf8')
    assert.equal(page,checkedIn)
    assert.doesNotMatch(page,/__CASE_PAYLOAD__|<script[^>]+src=|fetch\(/)
    for (const k of guideFields) assert.ok(!page.includes(draft[k]))
    const response = play(page)
    for (const k of guideFields) assert.ok(!(k in response.brief))
    nodes['ws-new'].onclick()
    assert.equal(nodes['ws-title'].value,'')
    await load('ws-load',bundle)
    assert.equal(nodes['ws-title'].value,draft.title)
    const before = request
    await load('ws-response',response)
    assert.equal(request,before+1)
    assert.deepEqual(validatePractice(review),review)
    assert.match(reviewSingle(review),/Reviewer copy/)
    assert.doesNotMatch(reviewSingle(review),/<b>draft<\/b>/)
    const rated = workshopRecord(draft,response,['Missing','Unclear','Demonstrated'],'Example note')
    assert.deepEqual(validatePractice(rated),rated)
    assert.match(reviewComparison(review,rated),/Private case guide/)
    const wrongGuide = workshopRecord({...draft,quality:'Different guide'},response)
    assert.throws(()=>matchPractice(review,wrongGuide))
    const bad = {...response,brief:{...response.brief,authority:'Changed limits'}}
    await load('ws-response',bad)
    assert.match(nodes['workshop-status'].textContent,/do not match/)
    assert.equal(request,before+1)
    assert.throws(()=>workshopRecord(draft,{...response,initial:' '}))
    assert.throws(()=>workshopRecord(draft,{...response,final:'a'.repeat(4001)}))
    assert.throws(()=>validatePractice({...review,reviewerNotes:12}))
    assert.throws(()=>validatePractice({...review,role:'changed'}))
    assert.throws(()=>completeDraft({...draft,title:''}))
    nodes['workshop-form'].oninput()
    assert.equal(nodes['ws-check'].checked,false)
  }
  const literal = '2 < 3 and </script><b>draft</b> $& $$ & “é”'
  const tricky = participantPage({...workshopExamples[0],brief:literal})
  assert.equal(tricky.match(/<\/script>/g).length,2)
  assert.equal(play(tricky).brief.brief,literal)
  workshop.fromAtlas(['Industry','Shared','Training','Example','Mentor','Mission','Family','My case',
    'record the outcome','A change','Inbox','Write a draft','Check','Result'])
  assert.equal(nodes['ws-title'].value,'My case')
  assert.equal(nodes['ws-authority'].value,'')
  assert.equal(nodes['ws-evidence'].value,'Result')
  console.log('Passed the 3 standalone cases, private guide separation, response matching, rating replay and export checks.')
}
