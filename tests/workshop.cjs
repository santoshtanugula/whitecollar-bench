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
  // Static and dynamically created fields must not collide (e.g. first assignment and first response).
  const staticPage=fs.readFileSync(path.join(__dirname,'../src/atlas/page.html'),'utf8')
  const ids=Array.from((staticPage+nodes['workshop-form'].innerHTML).matchAll(/ id="([^"]+)"/g),m=>m[1])
  assert.equal(new Set(ids).size,ids.length)
  const pair=workshopExamples.slice(3,5)
  const openingBrief=d=>JSON.parse(participantPage(d,'opening').split('type="application/json">')[1].split('</script>')[0]).brief
  assert.deepEqual(openingBrief(pair[0]),openingBrief(pair[1]))
  assert.equal(pair[0].deliverable,pair[1].deliverable)
  assert.notEqual(pair[0].update,pair[1].update)
  const submit = {preventDefault(){}}
  const load = async (name,obj) => {
    const input = nodes[name]
    const body = JSON.stringify(obj)
    input.files = [{size:Buffer.byteLength(body),text:async()=>body}]
    await input.onchange()
  }
  function startPage(html) {
    const elements = Object.fromEntries(Array.from(html.matchAll(/ id="([^"]+)"/g),m=>[m[1],el()]))
    const doc = {...document, getElementById:id=>elements[id]}
    elements.result.hidden = elements.revision.hidden = true
    elements['brief-data'].textContent = html.split('type="application/json">')[1].split('</script>')[0]
    const program = html.split('<script>')[1].split('</script>')[0]
    new Function('document','URL','Blob','setTimeout',program)(doc,URL,Blob,pause)
    return elements
  }
  function play(html) {
    const elements=startPage(html)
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
    // Separate delivery must withhold the second prompt, even in source.
    nodes['ws-opening'].onclick()
    assert.equal(artifacts.length,0)
    nodes['ws-check'].checked=true
    nodes['ws-opening'].onclick()
    const opening=artifacts.pop().payload
    const start=startPage(opening)
    const raw=JSON.parse(start['brief-data'].textContent)
    assert.equal(raw.stage,'opening')
    assert.deepEqual(Object.keys(raw).sort(),['brief','code','stage'])
    assert.deepEqual(Object.keys(raw.brief),['title','industry','department','role','authority','brief','first'])
    for(const k of ['update','deliverable',...guideFields]) assert.ok(!opening.includes(draft[k]))
    const firstText='Keep the first reply. </script> $& $$ <b>Not markup</b> 𐀀'
    start.firstDraft.value=firstText
    start.firstForm.onsubmit(submit)
    assert.equal(start.receipt.textContent,firstText)
    assert.equal(start.revision.hidden,true)
    start.finalDraft.value='Too soon'
    start.reason.value='Too soon'
    start.finalForm.onsubmit(submit)
    assert.equal(start.result.hidden,true)
    start['return-first'].onclick()
    const one=JSON.parse(artifacts.pop().payload)
    assert.equal(one.initial,firstText)
    assert.deepEqual(one.brief,raw.brief)
    assert.equal(nodes['ws-release'].disabled,true)
    await load('ws-checkpoint',{...one,brief:{...one.brief,first:'Changed'}})
    assert.equal(nodes['ws-release'].disabled,true)
    await load('ws-checkpoint',one)
    assert.equal(nodes['ws-release'].disabled,false)
    assert.equal(nodes['ws-preview'].textContent,firstText)
    nodes['ws-release'].onclick()
    const followup=artifacts.pop().payload
    assert.equal(followup.match(/<\/script>/g).length,2)
    for (const k of guideFields) assert.ok(!followup.includes(draft[k]))
    const finish=startPage(followup)
    assert.equal(finish.locked.textContent,firstText)
    assert.equal(finish.update.textContent,draft.update)
    assert.equal(finish.deliverable.textContent,draft.deliverable)
    finish.firstDraft.value='Changed first answer'
    finish.firstForm.onsubmit(submit)
    finish.finalDraft.value='Final response'
    finish.reason.value='Reason for the change'
    finish.finalForm.onsubmit(submit)
    finish.save.onclick()
    const two=JSON.parse(artifacts.pop().payload)
    assert.equal(two.initial,firstText)
    assert.equal(two.code,one.code)
    // Restart from original files. A final response cannot bypass the first-file check.
    nodes['ws-new'].onclick()
    await load('ws-load',bundle)
    assert.equal(nodes['ws-final'].disabled,true)
    await load('ws-checkpoint',one)
    const count=request
    for (const mismatch of [
      {...two,initial:'Changed draft'}, {...two,code:two.code==='T123456'?'T999999':'T123456'},
      {...two,brief:{...two.brief,update:'Changed facts'}}, {...two,extra:true}, {...two,final:''}
    ]) await load('ws-final',mismatch)
    await load('ws-response',two)
    assert.equal(request,count)
    await load('ws-final',two)
    assert.equal(request,count+1)
    assert.equal(review.delivery,'separate')
    assert.deepEqual(validatePractice(review),review)
    assert.equal(matchPractice(review,review).same,true)
    assert.throws(()=>matchPractice(review,rated),/Delivery modes/)
    assert.throws(()=>validatePractice({...review,reference:'<b>unsafe</b>'}))
    assert.equal(matchPractice(review,{...review,reference:'other'}).disagreements,null)
    assert.doesNotMatch(reviewSingle(review),/<b>Not markup/)
    await load('ws-checkpoint',{...one,initial:'  '})
    assert.ok(nodes['ws-release'].disabled && nodes['ws-final'].disabled)
    await load('ws-checkpoint',one)
    nodes['workshop-form'].oninput()
    assert.ok(nodes['ws-release'].disabled && nodes['ws-final'].disabled)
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
  console.log('Passed '+workshopExamples.length+' single-file and facilitated cases, withheld updates, first-draft checks, rating replay and exports.')
}
