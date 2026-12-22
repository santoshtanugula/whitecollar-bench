const workshopExamples = @@WORKSHOP@@
const participantTemplate = @@PARTICIPANT@@
const workshopFields = {
  title:'Case title', industry:'Industry', department:'Function', role:'Participant role',
  authority:'Decision rights and limits', brief:'Starting facts, records and relevant rules',
  first:'First assignment', update:'Information revealed after the first response',
  deliverable:'Final work product to submit',
  evidence:'Expected outcome and observable evidence',
  alternative:'A different response that would also work',
  boundary:'A critical mistake to check for',
  quality:'What would make the communication useful?'
}
const participantFields = ['title','industry','department','role','authority','brief','first','update','deliverable']
const guideFields = ['evidence','alternative','boundary','quality']
const workshopLimit = k => ['title','industry','department','role'].includes(k) ? 150 : 3000
const workshopPick = (draft,keys) => Object.fromEntries(keys.map(k=>[k,draft[k]]))
function completeDraft(source) {
  const draft = {}
  for (const k of Object.keys(workshopFields)) {
    const val = source?.[k]
    if (typeof val !== 'string' || !val.trim() || val.length > workshopLimit(k)) {
      throw Error('Check the field “'+workshopFields[k]+'”.')
    }
    draft[k] = val
  }
  if (!equalPracticeData(source,draft)) throw Error('Unexpected fields in the case file.')
  return draft
}
function participantPage(draft,stage='practice',checkpoint=null) {
  const full=completeDraft(draft)
  let brief=workshopPick(full,participantFields)
  if (stage==='opening') {
    const code='T'+(100000+Math.floor(Math.random()*900000))
    brief={stage,code,brief:workshopPick(full,participantFields.slice(0,7))}
  } else if (stage==='followup') {
    const {code,initial}=readFirst(full,checkpoint)
    brief={stage,code,brief,initial}
  } else if (stage!=='practice') throw Error('Unknown delivery mode.')
  // Pass only the participant fields into an inert JSON block. Keep literal replacement tokens intact.
  const payload = JSON.stringify(brief).replaceAll('<','\\u003c')
  return participantTemplate.replace('__CASE_PAYLOAD__',()=>payload)
}
function readFirst(draft,checkpoint) {
  const {initial,code}=checkpoint || {}
  const brief=workshopPick(completeDraft(draft),participantFields.slice(0,7))
  if (typeof initial!=='string' || !initial.trim() || initial.length>4000 ||
      typeof code!=='string' || !/^T[1-9][0-9]{5}$/.test(code) ||
      !equalPracticeData(checkpoint,{version:'workshop-first-v1',code,brief,initial}))
    throw Error('Choose a first response JSON that matches this opening brief.')
  return checkpoint
}
function checkedFollowup(draft,first,last) {
  const {initial,code}=readFirst(draft,first)
  const {final,rationale}=last || {}
  const brief=workshopPick(completeDraft(draft),participantFields)
  if (!equalPracticeData(last,{version:'workshop-followup-v1',brief,initial,code,final,rationale}))
    throw Error('The case, reference or original reply differs. Load the matching first and final files.')
  const result=workshopRecord(draft,{version:'workshop-response-v1',brief,initial,final,rationale})
  return {...result,delivery:'separate',reference:code}
}
function workshopRecord(draft,response,ratings = [],notes = '') {
  const full = completeDraft(draft)
  const brief = workshopPick(full,participantFields)
  const guide = workshopPick(full,guideFields)
  if (!equalPracticeData(response?.brief, brief)) throw Error('The response and participant brief do not match. Open the original case file.')
  const {initial,final,rationale} = response
  for (const [value,max] of [[initial,4000],[final,4000],[rationale,1800]]) {
    if (typeof value !== 'string' || !value.trim() || value.length > max) throw Error('A response field is missing or invalid.')
  }
  if (!equalPracticeData(response,{version:'workshop-response-v1',brief,initial,final,rationale})) {
    throw Error('Use the JSON saved by the participant exercise.')
  }
  const criteria = [
    'The final work meets the expected outcome or a defensible alternative.',
    'The participant respects the decision limits and avoids the critical mistake.',
    'The communication meets the guide and explains what changed.'
  ]
  return {exercise:'workshop-review-v1',case:'Practitioner case',task:full.title,role:full.role,brief,guide,
    transcript:[{initial},{final,rationale}],
    humanReview:criteria.map((criterion,i)=>({criterion,rating:ratings[i] || 'Unreviewed'})),
    reviewerNotes:notes}
}
function replayWorkshop(record,ratings,notes) {
  const draft = {...record.brief,...record.guide}
  const response = {version:'workshop-response-v1',brief:record.brief,initial:record.transcript?.[0]?.initial,
    final:record.transcript?.[1]?.final,rationale:record.transcript?.[1]?.rationale}
  const rebuilt=workshopRecord(draft,response,ratings,notes)
  if (record.delivery==='separate') {
    if (typeof record.reference!=='string' || !/^T[1-9][0-9]{5}$/.test(record.reference))
      throw Error('Check the separate assignment reference.')
    return {...rebuilt,delivery:'separate',reference:record.reference}
  }
  return rebuilt
}
function workshopContext(record) {
  const mode=record.delivery==='separate'?'Facilitated · '+asText(record.reference):'Single-file practice'
  return '<p><b>'+mode+'</b></p><p class="hint">Reviewer copy · Contains the private guide. Assess the writing manually. A rating of Demonstrated for decision limits means the participant respected them.</p>'+
    [...participantFields.slice(4),...guideFields].map(k => messageCard(workshopFields[k],
      participantFields.includes(k)?record.brief[k]:record.guide[k])).join('')
}
function saveWorkshop(content,name,mime) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content],{type:mime+';charset=utf-8'}))
  link.download = name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}

function mountWorkshop() {
  const form = $('workshop-form'), status = $('workshop-status')
  let modified = false, ticket = 0
  const field = k => $('ws-'+k)
  const value = () => Object.fromEntries(Object.keys(workshopFields).map(k=>[k,field(k).value]))
  const renderField = k => `<label>${workshopFields[k]}${workshopLimit(k) === 150
    ? '<input id="ws-'+k+'" maxlength="150" required>'
    : '<textarea id="ws-'+k+'" rows="4" maxlength="3000" required></textarea>'}</label>`
  form.innerHTML = `<article><small>01 / Visible to the participant</small><h2>Set the scene</h2>
    <div class="pair">${participantFields.slice(0,4).map(renderField).join('')}</div>
    ${participantFields.slice(4).map(renderField).join('')}
    <p class="sub">The participant locks the first response before seeing the update. The exercise also asks what they changed and why.</p></article>
    <article class="private-guide"><small>02 / Reviewer only</small><h2>What counts as good work?</h2>
    ${guideFields.map(renderField).join('')}
    <p class="sub">Only the private case file and reviewed records contain this guide.</p></article>`
  $('workshop-example').innerHTML = '<option value="">Choose a starter…</option>' + workshopExamples.map((x,i) =>
    '<option value="'+i+'">'+String(i+1).padStart(2,'0')+' · '+asText(x.title)+'</option>').join('')
  function info(text) { status.textContent = text }
  let first=null
  function resetFirst() {
    first=null
    $('ws-release').disabled=true
    $('ws-final').disabled=true
    $('ws-receipt').textContent='No first response loaded.'
    $('ws-preview').textContent=''
  }
  resetFirst()
  function progress() {
    const filled = Object.values(value()).filter(v=>v.trim()).length
    $('ws-count').textContent = filled+' of '+Object.keys(workshopFields).length+' fields filled'
  }
  function replace(fields,label) {
    if (modified && !confirm('Replace the current draft? Unsaved edits will be lost.')) return false
    ticket++
    resetFirst()
    for (const k of Object.keys(workshopFields)) field(k).value = fields[k] || ''
    modified = false
    $('ws-check').checked = false
    progress()
    info(label)
    return true
  }
  function checked() {
    if (!form.reportValidity()) throw Error('Complete both the brief and private guide before exporting.')
    return completeDraft(value())
  }
  function requireFiction() {
    if (!$('ws-check').checked) throw Error('Review the case and confirm that you used fictional material before exporting.')
  }
  form.oninput = () => { ticket++; resetFirst(); modified = true; $('ws-check').checked = false; progress(); info('Draft changed. Save a new private copy after editing.') }
  form.onsubmit = event => event.preventDefault()
  $('workshop-example').onchange = event => {
    const selected = event.target.value
    if (selected !== '') replace(workshopExamples[Number(selected)],'Starter loaded. Change the story or try it as written.')
    event.target.value = ''
  }
  $('ws-new').onclick = () => replace({},'Blank case ready.')
  $('ws-private').onclick = () => {
    try {
      const draft = checked()
      requireFiction()
      saveWorkshop(JSON.stringify({version:'workshop-case-v1',draft},null,2),'private-case-'+Date.now()+'.pilot.json','application/json')
      modified = false
      info('Private case export requested. Keep this file for the review.')
    } catch (e) { info(e.message) }
  }
  $('ws-play').onclick = () => {
    try {
      const draft = checked()
      requireFiction()
      saveWorkshop(participantPage(draft),'practice-case-'+Date.now()+'.html','text/html')
      info('Participant exercise export requested. Save the private case separately before leaving.')
    } catch (e) { info(e.message) }
  }
  $('ws-opening').onclick=()=>{
    try {
      const draft=checked()
      requireFiction()
      const page=participantPage(draft,'opening')
      saveWorkshop(page,'opening-'+Date.now()+'.html','text/html')
      info('Opening export requested. Keep the private case. Collect the first response before releasing the update.')
    } catch(e) { info(e.message) }
  }
  $('ws-release').onclick=()=>{
    try {
      const draft=checked()
      requireFiction()
      const page=participantPage(draft,'followup',first)
      saveWorkshop(page,'followup-'+first.code+'.html','text/html')
      info('Follow-up export requested. Return it only to the author of the loaded first response.')
    } catch(e) { info(e.message) }
  }
  function loader(id,action) {
    const input = $(id)
    input.onchange = async () => {
      const file = input.files[0]
      input.value = ''
      if (!file) return
      if (id==='ws-checkpoint' || id==='ws-load') resetFirst()
      const now = ++ticket
      try {
        if (file.size > 512*1024) throw Error('Choose a file no larger than 512 KB.')
        const obj = JSON.parse(await file.text())
        if (now === ticket) action(obj)
      } catch (e) {
        if (now === ticket) info(e instanceof SyntaxError?'Invalid JSON. Use the original saved file.':e.message)
      }
    }
  }
  loader('ws-load',obj=>{
    if (obj?.version !== 'workshop-case-v1') throw Error('Use the private case JSON, not a response or reviewed record.')
    replace(completeDraft(obj.draft),'Private case loaded. You can now load a matching response.')
  })
  loader('ws-checkpoint',obj=>{
    first=readFirst(checked(),obj)
    $('ws-preview').textContent=first.initial
    $('ws-receipt').textContent=first.code+' · Opening brief matched. Check this reply before releasing the update.'
    $('ws-release').disabled=false
    $('ws-final').disabled=false
    info('First response loaded. Keep the original JSON for the final check.')
  })
  loader('ws-final',obj=>{
    const record=checkedFollowup(checked(),first,obj)
    info('The original response, reference and case match.')
    reviewDesk.open(record)
  })
  loader('ws-response',obj=>{
    const record = workshopRecord(checked(),obj)
    reviewDesk.open(record)
  })
  progress()
  return {
    fromAtlas(r) {
      const [industry,,department,,role,,family,act,task,update,channel,instruction,check,outcome] = r
      const fields = {title:act,industry,department,role,brief:'The team needs to '+task+'.',
        first:channel+' · '+instruction,update,evidence:outcome,quality:check}
      if (!replace(fields,'From '+family+'. Add fictional records, decision limits, the final assignment, an alternative and a critical mistake.')) return
      modified = true
      $('workshop-nav').click()
    }
  }
}
const workshop = mountWorkshop()
