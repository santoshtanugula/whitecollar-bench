const assert = require('node:assert/strict')

module.exports = async function testFiles(script) {
  const elements = {}
  const el = () => ({files:[],value:'',disabled:false,setAttribute(){},setCustomValidity(){},focus(){},scrollIntoView(){},querySelector(){return this}})
  const root = elements.filelab=el()
  let html,ids=[],download
  Object.defineProperty(root,'innerHTML',{
    get(){return html},
    set(value){
      for(const id of ids) delete elements[id]
      html=value
      ids=Array.from(value.matchAll(/ id="([^"]+)"/g),m=>m[1])
      assert.equal(new Set(ids).size,ids.length)
      ids.forEach(id=>elements[id]=el())
    }
  })
  root.insertAdjacentHTML=(position,value)=>{root.innerHTML=html+value}
  const document={getElementById:id=>elements[id],createElement:()=>({click(){}})}
  const URL={createObjectURL(blob){download=blob;return 'example'},revokeObjectURL(){}}
  const {seatDifferences,allocationExample,seriesCSV,rosterPlan,restoreSeries,seriesSummary,seriesExample,readPrivateSet,requestHeader,courseHeader,changesHeader,fileCase,expectedFiles,encodeFile,decodeFile,readSubmission,gradeFiles,fileReport,rosterHeader,summaryHeader,compareFileReports,replayFileReport} =
    new Function('document','URL','confirm','setTimeout',script+
      '\nreturn {seatDifferences,allocationExample,seriesCSV,rosterPlan,restoreSeries,seriesSummary,seriesExample,readPrivateSet,requestHeader,courseHeader,changesHeader,fileCase,expectedFiles,encodeFile,decodeFile,readSubmission,gradeFiles,fileReport,rosterHeader,summaryHeader,compareFileReports,replayFileReport}')(
      document,URL,()=>true,()=>{})
  elements['show-allocation'].onclick()
  assert.match(elements['allocation-results'].innerHTML,/₹13,800/)
  assert.match(elements['allocation-results'].innerHTML,/R104, R107/)
  assert.match(elements['allocation-results'].innerHTML,/R101, R110/)
  for(const revised of [false,true]) {
    const {reference,candidate,grade}=allocationExample(revised)
    assert.deepEqual(reference.summary,candidate.summary)
    assert.equal(grade.passed,false)
    const affected=seatDifferences(grade)
    assert.deepEqual(affected,revised?
      [['DATA','R104','R110'],['DESIGN','R146','R149']]:
      [['DATA','R104, R107','R101, R110'],['STORY','R122','R131'],['DESIGN','R140','R149']])
    assert.equal(grade.controls.length,0)
    assert.equal(grade.unbalanced.length,0)
    assert.equal(seatDifferences(gradeFiles(fileCase(0),reference,revised)).length,0)
  }
  elements['example-after'].onclick()
  assert.match(elements['allocation-results'].innerHTML,/₹12,300/)
  elements['example-before'].onclick()
  elements['example-exit'].onclick()
  const quote = [['id','label'],['1','rush, "first"'],['2','one\ntwo']]
  assert.deepEqual(decodeFile(encodeFile(quote),quote[0],'test'),quote.slice(1))
  assert.throws(()=>decodeFile('id,label\n"bad',quote[0],'test'))
  assert.throws(()=>decodeFile('id,label\n1,"bad"junk',quote[0],'test'))
  const csv = sub=>[encodeFile([rosterHeader,...sub.roster]),encodeFile([summaryHeader,...sub.summary])]
  const submit = async texts=>{
    for(const [i,id] of ['file-roster','file-summary'].entries()) {
      elements[id].files=[{size:texts[i].length,text:async()=>texts[i]}]
    }
    await elements['file-submit'].onsubmit({preventDefault(){}})
  }
  for (let i=0;i<3;i++) {
    const c=fileCase(i)
    const a=expectedFiles(c,false), b=expectedFiles(c,true)
    assert.equal(new Set(c.requests.map(r=>r[0])).size,18)
    assert.equal(a.summary.reduce((n,r)=>n+Number(r[5]),0),[13800,14675,15550][i])
    assert.equal(b.summary.reduce((n,r)=>n+Number(r[5]),0),[12300,12150,17600][i])
    const ids = list=>list.roster.filter(r=>r[2]==='booked').map(r=>Number(r[0].slice(1))-100*i).sort((a,b)=>a-b)
    assert.deepEqual(ids(a),[104,107,119,122,125,140,143])
    assert.deepEqual(ids(b),[
      [104,122,125,131,143,146],
      [104,113,119,122,140,149],
      [101,107,119,122,125,140,143,149]
    ][i])
    if(i===2) assert.deepEqual(b.roster.find(r=>r[0]==='R334').slice(2),['hold','prerequisite','0'])
    const report=fileReport(c,a,b)
    assert.equal(report.passed,true)
    assert.deepEqual(replayFileReport(report),report)
    const fake=structuredClone(report)
    fake.passed=false
    assert.throws(()=>replayFileReport(fake))
    const changed=structuredClone(report)
    changed.submissions[1].roster[0][2]='<b>wrong</b>'
    assert.throws(()=>replayFileReport(changed))
    const stale=fileReport(c,a,a)
    const compared=compareFileReports(report,stale)
    assert.equal(compared.stats[1].correct,0)
    assert.equal(compared.stats[0].correct,report.diffs.length)
    assert.ok(compared.differences.length>report.diffs.length)
    const matching=compareFileReports(report,report)
    assert.equal(matching.differences.length,0)
    assert.throws(()=>compareFileReports(report,{...report,set:0}))
    const expose = r=>({size:1234,text:async()=>JSON.stringify(r)})
    elements['evidence-a'].files=[expose(report)]
    elements['evidence-b'].files=[]
    await elements['evidence-form'].onsubmit({preventDefault(){}})
    assert.match(elements['evidence-findings'].innerHTML,/Rechecked report/)
    elements['evidence-b'].files=[expose(stale)]
    await elements['evidence-form'].onsubmit({preventDefault(){}})
    assert.match(elements['evidence-findings'].innerHTML,/Matched comparison/)
    elements['evidence-b'].files=[expose(fake)]
    await elements['evidence-form'].onsubmit({preventDefault(){}})
    assert.equal(elements['evidence-findings'].innerHTML,'')
    assert.match(elements['evidence-status'].textContent,/unchanged/)
    assert.equal(elements['file-start'].disabled,false)
    assert.equal(report.diffs.length,[5,5,4][i])
    assert.ok(report.diffs.every(d=>d.required&&d.edited&&d.correctAfter))
    assert.equal(fileReport(c,a,a).passed,false)
    assert.equal(fileReport(c,b,b).passed,false)
    for(const sep of [',',';','\t']){
      const imported=readSubmission(c,...csv(a).map(text=>text.replaceAll(',',sep)))
      assert.deepEqual(imported,a)
    }
    const reordered={roster:[...a.roster].reverse(),summary:[...a.summary].reverse()}
    assert.equal(gradeFiles(c,readSubmission(c,...csv(reordered)),false).passed,true)
    const duplicate=structuredClone(a)
    duplicate.roster[1]=duplicate.roster[0]
    assert.throws(()=>readSubmission(c,...csv(duplicate)),/Repeated/)
    assert.throws(()=>readSubmission(c,...csv({roster:a.roster.slice(1),summary:a.summary})),/Missing/)
    assert.throws(()=>readSubmission(c,...csv(a).reverse()),/headers/)
    assert.throws(()=>readSubmission(c,...csv(a).map(s=>s.replace('booked','=1+2'))))
    assert.throws(()=>readSubmission(c,...csv(a).map(s=>s.replace('cost_inr','cost_inr,private'))))
    const unsafe=structuredClone(a)
    const booked=unsafe.roster.find(r=>r[2]==='booked')
    const held=unsafe.roster.find(r=>r[1]===booked[1]&&r[2]==='hold')
    const tmp=booked[0];booked[0]=held[0];held[0]=tmp
    const review=gradeFiles(c,readSubmission(c,...csv(unsafe)),false)
    assert.equal(review.unbalanced.length,0)
    assert.ok(review.controls.some(x=>x.includes('booked despite')))
    assert.equal(review.passed,false)
    const moved=structuredClone(a)
    const bookedRow=moved.roster.find(row=>row[2]==='booked')
    const previous=bookedRow[1]
    bookedRow[1]=c.courses.find(row=>row[0]!==previous)[0]
    const losses=seatDifferences(gradeFiles(c,moved,false))
    assert.deepEqual(losses,[[previous,bookedRow[0],'—'],[bookedRow[1],'—',bookedRow[0]]])
    const wrongSummary=structuredClone(b)
    wrongSummary.summary[1][5]='0'
    assert.deepEqual(gradeFiles(c,wrongSummary,true).unbalanced,[c.courses[1][0]])
    elements['file-set'].value=String(i)
    elements['file-start'].onclick()
    assert.ok(!elements['take-changes'])
    elements['take-requests'].onclick()
    assert.match(await download.text(),/request_id/)
    await submit(csv(duplicate))
    assert.match(elements['file-feedback'].textContent,/Repeated/)
    assert.equal(elements['file-lock'].disabled,false)
    await submit(csv(a))
    assert.ok(elements['take-changes'])
    assert.doesNotMatch(html,/Needs correction|checks passed/)
    await submit(csv(b))
    assert.match(html,/Both submissions passed/)
    elements['file-export'].onclick()
    assert.deepEqual(JSON.parse(await download.text()),report)
    elements['file-another'].onclick()
    assert.ok(!elements['file-export'])
  }
  elements['make-roster'].onclick()
  assert.ok(elements['give-brief'] && !elements['give-update'] && !elements['take-changes'])
  elements['save-set'].onclick()
  const data=JSON.parse(await download.text())
  const fresh=readPrivateSet(data)
  elements['give-brief'].onclick()
  const participant=await download.text()
  assert.doesNotMatch(participant,/expectedFiles|gradeFiles|change_log|__RULES__|__INITIAL_INPUTS__|new_value|changes\.csv/)
  const material=JSON.parse(participant.split('id="inputs">')[1].split('</script>')[0])
  assert.deepEqual(Object.keys(material),['code','files'])
  assert.equal(material.code,fresh.code)
  assert.deepEqual(material.files.map(row=>row[1]),['requests','courses','roster','summary'])
  assert.equal(material.files[0][2],encodeFile([requestHeader,...fresh.requests]))
  assert.equal(material.files[1][2],encodeFile([courseHeader,...fresh.courses]))
  const inputs={inputs:{textContent:JSON.stringify(material)},code:{},downloads:{append(b){buttons.push(b)}}}
  const buttons=[]
  new Function('document','URL','setTimeout',participant.split('<script>')[1].split('</script>')[0])(
    {getElementById:key=>inputs[key],createElement:document.createElement},URL,()=>{})
  assert.equal(buttons.length,4)
  buttons[2].onclick()
  assert.match(await download.text(),/cost_inr/)
  const before=expectedFiles(fresh,false),after=expectedFiles(fresh,true)
  await submit(csv(before))
  assert.ok(elements['give-update'] && !elements['give-brief'])
  elements['take-changes'].onclick()
  assert.equal(await download.text(),encodeFile([changesHeader,...fresh.changes]).slice(1))
  await submit(csv(after))
  elements['file-export'].onclick()
  const report=replayFileReport(JSON.parse(await download.text()))
  assert.equal(report.passed,true)
  assert.equal(compareFileReports(report,report).differences.length,0)
  const other=structuredClone(fresh)
  other.courses[0][2]=other.courses[0][2]===1000?1100:1000
  const otherReport=fileReport(other,expectedFiles(other,false),expectedFiles(other,true))
  assert.throws(()=>compareFileReports(report,otherReport),/same input/)
  assert.throws(()=>readSubmission(fresh,...csv(expectedFiles(fileCase(0),false))))
  for(const mutate of [
    c=>c.code='unexpected',c=>c.requests.push(c.requests[0]),c=>c.courses[2][0]='=2+3',
    c=>c.changes[1]=c.changes[0],c=>c.requests[1][0]='<b>Oops</b>',c=>c.answer='extra'
  ]) {
    const invalid=structuredClone(data)
    mutate(invalid.scenario)
    assert.throws(()=>readPrivateSet(invalid))
  }
  elements['file-another'].onclick()
  const setField=elements['restore-roster']
  setField.files=[{size:1000,text:async()=>JSON.stringify(data)}]
  await setField.onchange({target:setField})
  elements['give-brief'].onclick()
  assert.equal(await download.text(),participant)
  elements['file-reset'].onclick()
  const sample=seriesExample()
  const totals=seriesSummary(sample)
  const csvRows=decodeFile(seriesCSV(sample),['scope','measure','value','unit'],'totals')
  assert.equal(csvRows.length,25)
  assert.deepEqual(csvRows.find(row=>row[0]==='B' && row[1]==='charges_per_pass'),['B','charges_per_pass','3.00','USD'])
  assert.doesNotMatch(seriesCSV(sample),/F[0-9]{6}|scenario|booked|request_id|withdraw|report":/)
  assert.throws(()=>seriesCSV(rosterPlan([data],'USD')),/outcomes/)

  assert.deepEqual(totals.paired,{both:1,a:1,b:1,neither:0,waiting:0})
  assert.equal(totals.final,true)
  assert.deepEqual(totals.sides.map(r=>[r.passes,r.completed,r.timeout,r.flagged,r.charge,r.minutes,r.perPass]),
    [[2,3,0,1,3,9,1.5],[2,2,1,0,6,10,3]])
  elements['series-demo'].onclick()
  assert.match(html,/Fictional example/)
  assert.match(elements['series-report'].innerHTML,/Charges per full pass/)
  assert.ok(!elements['series-save'] && !elements['series-csv'])
  elements['series-close'].onclick()
  const forged=structuredClone(sample)
  forged.rows[0].attempts[0].report.passed=true
  assert.throws(()=>restoreSeries(forged))
  const swapped=structuredClone(sample)
  swapped.rows[0].attempts[0]=sample.rows[1].attempts[0]
  assert.throws(()=>restoreSeries(swapped),/different set/)
  assert.throws(()=>rosterPlan([data,data],'USD'),/Repeated/)
  assert.throws(()=>rosterPlan([data],'other'))
  for (const bad of [true,'',-1,0.001,Infinity,1000001]) {
    const invalid=structuredClone(sample)
    invalid.rows[2].attempts[1].charge=bad
    assert.throws(()=>restoreSeries(invalid))
  }
  const file=obj=>({size:1000,text:async()=>JSON.stringify(obj)})
  const openPlan=async obj=>{
    elements['series-files'].files=[file(obj)]
    elements['series-money'].value='INR'
    await elements['series-open'].onclick()
  }
  await openPlan(data)
  assert.ok(elements['series-csv'].disabled)
  const attach=async (j,report)=>{
    const input=elements['slot-'+j+'-file']
    input.files=[file(report)]
    await input.onchange()
  }
  const amount=(field,value)=>{
    const input=elements['slot-'+field]
    input.value=value
    input.oninput()
  }
  const outcome=(j,value)=>{
    const input=elements['slot-'+j+'-status']
    input.value=value
    input.onchange()
  }
  const archive=async()=>{
    elements['series-save'].onclick()
    return restoreSeries(JSON.parse(await download.text()))
  }
  assert.equal(seriesSummary(await archive()).paired.waiting,1)
  await attach(0,report)
  await attach(0,otherReport)
  assert.match(elements['slot-0-error'].textContent,/retained/)
  assert.equal(elements['slot-0-label'].textContent,'Full pass')
  amount('0-charge','0')
  assert.equal(seriesSummary(await archive()).sides[0].charge,null)
  amount('1-charge','-1')
  assert.ok(elements['series-save'].disabled)
  amount('1-charge','1.23')
  assert.equal(elements['series-save'].disabled,false)
  outcome(1,'invalid')
  const logged=await archive()
  assert.ok(!elements['series-csv'].disabled)
  elements['series-csv'].onclick()
  assert.match(await download.text(),/"A","charges","0.00","INR"/)
  assert.match(await download.text(),/"B","charges_per_pass","","INR"/)
  amount('0-minutes','-3')
  assert.ok(elements['series-csv'].disabled)
  amount('0-minutes','')
  const summary=seriesSummary(logged)
  assert.equal(summary.sides[1].invalid,1)
  assert.equal(summary.sides[1].charge,1.23)
  assert.equal(summary.sides[1].minutes,null)
  assert.equal(summary.sides[1].perPass,null)
  assert.equal(summary.sides[0].perPass,0)
  assert.equal(summary.paired.a,1)
  elements['series-close'].onclick()
  await openPlan(logged)
  assert.deepEqual(await archive(),logged)
  await attach(1,report)
  assert.match(elements['pair-0'].innerHTML,/Matched comparison/)
  outcome(0,'stopped')
  assert.equal(seriesSummary(await archive()).sides[0].stopped,1)
  elements['series-close'].onclick()
  console.log('Verified series planning, missed outcomes, paired counts, incomplete costs, evidence matching and restoration.')
  console.log('Verified separate facilitator and participant files, withheld update, restoration and matched comparisons.')
  console.log('Passed 3 two-stage file exercises, independent allocation fixtures, mismatched bookings and CSV validation.')
}
