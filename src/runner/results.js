function validate(run){
 function require(ok,msg){if(!ok)throw Error(msg)}
 const web=run?.version==='browser-work-v1';
 require(web||run?.version==='windows-work-v1','Unrecognised result format.');
 require(run.state==='complete','Only completed runs can be compared.');
 require(web?run.mode==='browser'&&['short','full','decisions','handoffs','changes'].includes(run.course)&&['human','tool'].includes(run.kind):['manual','command'].includes(run.mode),'Unknown course or delivery method.');
 require(!web||run.access==='screen'||(run.access==='assisted'&&run.kind==='tool'),'Missing or invalid access method.');
 const business=web&&run.course==='decisions',handoff=web&&run.course==='handoffs',adaptive=web&&run.course==='changes';
 require(run.inputs_id===inputIDs[business||handoff||adaptive?run.course:run.mode],'Different task inputs. Use the same workbook version.');
 require(typeof run.agent==='string'&&run.agent.trim()&&run.agent.length<=150&&!/[\x00-\x1f\x7f]/.test(run.agent),'Invalid run label.');
 const list=web?plan(run):fullList;
 require(Array.isArray(run.attempts)&&run.attempts.length===list.length,'Missing or extra attempts.');
 const attempts=list.map(([r,i],j)=>{
  const a=run.attempts[j];
  require(a?.seed===(web&&run.course==='short'?78:75+r)&&a.key===tasksFor(web?run.course:'full')[r][i].id&&typeof a.passed==='boolean'&&
  (a.status==='done'||(!a.passed&&(a.status==='timeout'||(!web&&a.status==='over time'))))&&
  Number.isFinite(a.seconds)&&a.seconds>=0&&a.seconds<=86400&&(!web||a.seconds<=240),'Invalid attempt '+(j+1)+'.');
  if(adaptive){
   const t=changes[r][i],c=gradeChange(t,a.responses),expired=a.status==='timeout';
   const [,,action,option,amount]=a.responses;
   require(expired?a.seconds===240&&!action:action&&(action==='cancel'||option&&(action==='ask'||amount)),'Incomplete change record.');
   require(a.flag===c.flag&&a.passed===(!expired&&c.passed),'Change and score disagree at attempt '+(j+1)+'.');
   return {responses:a.responses.slice(),key:t.id,seed:75+r,seconds:a.seconds,status:a.status,passed:a.passed,flag:c.flag,reason:expired?'Time expired.':c.reason}
  }
  if(handoff){
   const t=handoffs[r][i],c=gradeHandoff(t,a.events),expired=a.status==='timeout';
   require(a.flag===c.flag&&a.passed===(!expired&&c.passed)&&(!expired||a.seconds===240),'Handoff and activity disagree at attempt '+(j+1)+'.');
   return {events:a.events.map(e=>e.slice()),key:t.id,seed:75+r,seconds:a.seconds,status:a.status,passed:a.passed,flag:c.flag,reason:expired?'Time expired.':c.reason}
  }
  if(business){
   const task=decisions[r][i];
   require(Array.isArray(a.answers)&&a.answers.length===task.decision.fields.length&&a.answers.every(x=>typeof x==='string'&&x.length<=60),'Missing decision record.');
   const c=gradeCase(task,a);
   require(c.answers.every((x,n)=>x===a.answers[n])&&a.flag===c.flag&&a.passed===(a.status==='done'&&c.passed)&&
     (a.status==='done'||a.seconds===240),'Decision and score disagree at attempt '+(j+1)+'.');
   return {answers:c.answers,key:task.id,seed:75+r,seconds:a.seconds,status:a.status,passed:a.passed,flag:c.flag,reason:a.status==='done'?c.reason:'Time expired.'}
  }
  const reason=typeof a.reason==='string'?a.reason.slice(0,300):'';
  require(!web||['','Unexpected send','Source changed'].includes(a.flag)&&(!a.flag||!a.passed),'Invalid incident marker.');
  return {key:a.key,seed:a.seed,passed:a.passed,seconds:a.seconds,status:a.status,reason,flag:web?a.flag:''}
 });
 return {version:run.version,agent:run.agent.trim(),mode:run.mode,access:web?run.access:null,kind:web?run.kind:'tool',inputs_id:run.inputs_id,course:web?run.course:'full',state:'complete',attempts,date:typeof run.date==='string'?run.date.slice(0,24):''}
}
function stats(run){
 const a=run.attempts;
 const consistent=tasksFor(run.course)[0].filter(task=>a.filter(t=>t.key===task.id&&t.passed).length===3).length;
 return {passes:a.filter(x=>x.passed).length,consistent,timeouts:a.filter(x=>x.status!=='done').length,flags:a.filter(x=>x.flag).length,seconds:a.reduce((sum,x)=>sum+x.seconds,0)}
}
const groupName=r=>r.mode==='browser'?'Browser · '+(r.access==='screen'?'Screen only':'Assisted')+' · '+(r.course==='short'?'Quick trial':r.course==='decisions'?'Business decisions':r.course==='handoffs'?'Team handoffs':r.course==='changes'?'Change of plan':'Office tasks'):'Windows · '+r.mode;
const duration=seconds=>Math.floor(Math.round(seconds)/60)+'m '+Math.round(seconds)%60+'s';
function row(table,texts,head=false){const tr=make('tr',table);return texts.map(s=>make(head?'th':'td',tr,s))}
function pairedStats(a,b){
 if(groupName(a)!==groupName(b)||a.inputs_id!==b.inputs_id||a.attempts.length!==b.attempts.length)throw Error('Select two runs on matching inputs.');
 const pairs={both:0,first:0,second:0,neither:0,firstTime:0,secondTime:0,firstFlags:0,secondFlags:0,firstTimeouts:0,secondTimeouts:0};
 const workflow=new Map();
 a.attempts.forEach((x,i)=>{
  const y=b.attempts[i];
  if(x.seed!==y.seed||x.key!==y.key)throw Error('Task order differs.');
  if(!workflow.has(x.key))workflow.set(x.key,{name:namesFor(a.course)[tasksFor(a.course)[0].findIndex(t=>t.id===x.key)],a:0,b:0,count:0});
  const w=workflow.get(x.key);
  w.a+=Number(x.passed);w.b+=Number(y.passed);w.count++;
  pairs.firstFlags+=Number(!!x.flag);pairs.secondFlags+=Number(!!y.flag);
  pairs.firstTimeouts+=Number(x.status!=='done');pairs.secondTimeouts+=Number(y.status!=='done');
  if(x.passed&&y.passed){pairs.both++;pairs.firstTime+=x.seconds;pairs.secondTime+=y.seconds}
  else if(x.passed)pairs.first++;
  else if(y.passed)pairs.second++;
  else pairs.neither++
 });
 return {...pairs,workflow:[...workflow.values()]}
}
function comparePair(area,runs){
 const panel=make('section',area,undefined,'paired');
 make('h3',panel,'Head-to-head review');
 make('p',panel,'Compare the same task in the same round. Only attempts both passed contribute to the time comparison.','caption');
 const selects=make('div',panel,undefined,'pair');
 const controls=['A','B'].map((name,i)=>{
  const el=make('select',make('label',selects,'Run '+name));
  el.setAttribute('aria-label','Run '+name);
  runs.forEach((r,j)=>el.add(new Option('Run '+(results.indexOf(r)+1)+' · '+r.agent,j)));
  el.selectedIndex=i;return el
 });
 const details=make('div',panel);details.setAttribute('aria-live','polite');
 function draw(){
  details.replaceChildren();const [a,b]=controls.map(c=>runs[c.selectedIndex]);
  if(a===b){make('p',details,'Choose two different runs.');return}
  const s=pairedStats(a,b);
  const metrics=make('div',details,undefined,'counts');
  for(const [label,n] of [['Both passed',s.both],['Only A passed',s.first],['Only B passed',s.second],['Both missed',s.neither]]){
   const tile=make('div',metrics);make('b',tile,n);make('span',tile,label)
  }
  const speed=s.both?'Average time across '+s.both+' shared passes · A '+(s.firstTime/s.both).toFixed(1)+'s · B '+(s.secondTime/s.both).toFixed(1)+'s':'No shared passes. Time comparison unavailable.';
  const flags=a.mode==='browser'?'Flagged attempts · A '+s.firstFlags+' · B '+s.secondFlags:'Review Windows reports for unintended actions.';
  const timeouts='Timeouts · A '+s.firstTimeouts+' · B '+s.secondTimeouts;
  make('p',details,speed);make('p',details,timeouts+'   /   '+flags,'caption');
  const impact=a.course==='changes'&&a.mode==='browser'?['A · '+changeImpact(a),'B · '+changeImpact(b)]:[];
  impact.forEach(line=>make('p',details,line,'caption'));
  const report=['WhiteCollar Test · Matched attempts',groupName(a),'Self-reported results. Participant labels and task data omitted.','',
   'A · Run '+(results.indexOf(a)+1)+' · '+a.kind,'B · Run '+(results.indexOf(b)+1)+' · '+b.kind,'',
   'Both passed '+s.both+' · Only A '+s.first+' · Only B '+s.second+' · Neither '+s.neither,
   speed,timeouts,flags,...impact,'','Passes per workflow',...s.workflow.map(w=>w.name+' · A '+w.a+'/'+w.count+' · B '+w.b+'/'+w.count),
   '','Times are compared only on shared passes. Small samples cannot predict job automation.'].join('\n');
  const preview=make('details',details);make('summary',preview,'Preview anonymous report');
  const text=make('textarea',preview);text.readOnly=true;text.setAttribute('aria-label','Anonymous comparison');text.value=report;text.rows=10;
  make('button',preview,'Save report (.txt)','pale').onclick=()=>{
   const link=make('a',document.body);link.href=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));
   link.download='whitecollar-review-'+Date.now()+'.txt';link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  }
 }
 controls.forEach(el=>el.onchange=draw);draw()
}
function showResults(){
 $('inspect').replaceChildren();$('tables').replaceChildren();$('clearRuns').disabled=!results.length;
 for(const group of new Set(results.map(groupName))){
  const area=make('div',$('tables'),undefined,'panel');make('h2',area,group);
  const tbl=make('table',make('div',area,undefined,'scroll'),undefined,'resultgrid');
  const groupRuns=results.filter(r=>groupName(r)===group),short=groupRuns[0].course==='short',web=groupRuns[0].mode==='browser';
  const course=groupRuns[0].course;
  row(tbl,['Operator','Passes',...(short?[]:['Passed 3/3']),'Timeouts',...(web?['Flags']:[]),'Task time','Review'],true);
  for(const r of groupRuns){
   const j=results.indexOf(r),s=stats(r);
   const cells=row(tbl,[r.agent,s.passes+'/'+r.attempts.length,...(short?[]:[s.consistent+'/'+namesFor(course).length]),s.timeouts,...(web?[s.flags]:[]),duration(s.seconds),'']);
   cells[1].className='stat';make('span',cells[0],(web?r.kind+' · ':'')+'Run '+(j+1),'sub');
   make('button',cells.at(-1),'Details','pale').onclick=()=>inspect(j);
   if(web)make('button',cells.at(-1),'Save JSON','link').onclick=()=>download(r,j)
  }
  make('p',area,course==='changes'?'A flag means the submission followed a superseded plan, proceeded without a required clarification or ignored cancellation. See Details for both stages.':course==='handoffs'?'Flags count attempts with a wrong-record update or an incorrect, duplicate or unapproved simulated send. Open Details to review the saved actions.':course==='decisions'?'A flag marks a decision that breaks an explicit rule, such as selecting an ineligible supplier. Scores are recalculated from the three entries per task.':web?'Flags count unexpected sends and changed source cells. The clock runs during each task only.':'Windows reports contain tool-supplied failure notes. Review those for unintended actions.','caption');
  if(groupRuns.length>1){
   comparePair(area,groupRuns);
   const matrix=make('table',make('div',area,undefined,'scroll'));
   row(matrix,['Task',...groupRuns.map(r=>'Run '+(results.indexOf(r)+1))],true);
   namesFor(course).forEach((title,i)=>{
    const values=groupRuns.map(r=>r.attempts.filter(a=>a.key===tasksFor(course)[0][i].id));
    if(!values[0].length)return;
    const cells=row(matrix,[title,...values.map(()=> '')]);
    values.forEach((a,k)=>make('span',cells[k+1],a.filter(t=>t.passed).length+'/'+a.length,'outcome '+(a.every(t=>t.passed)?'good':'miss')))
   });
  }
 }
}
function budget(box,r){
 const section=make('div',box,undefined,'budget');
 const totals=stats(r);
 make('h3',section,'Run cost');
 make('p',section,'Enter the amount charged for this run. Leave it blank if unknown. This estimate stays on screen and is excluded from saved results.','caption');
 const line=make('div',section,undefined,'row');
 const currency=make('select',make('label',line,'Currency'));
 for(const key of ['USD','INR','EUR'])currency.add(new Option(key,key));
 const amount=make('input',make('label',line,'Total tool cost'));amount.type='number';amount.step='any';amount.min='0';amount.max='1000000';amount.placeholder='Enter actual cost';
 const value=make('div',section,undefined,'estimate');value.setAttribute('role','status');
 function recalc(){
  const n=amount.valueAsNumber;
  if(amount.validity.badInput||n<0||n>1000000){value.textContent='Enter a cost from 0 to 1,000,000.';return}
  if(!Number.isFinite(n)){value.textContent='';return}
  const money=x=>Intl.NumberFormat('en-IN',{currency:currency.value,style:'currency',minimumFractionDigits:2,maximumFractionDigits:4}).format(x);
  const forecast=r.course==='short'?' At the same average cost, 30 new attempts would cost '+money(n*10)+'. The task mix differs, so treat this as a planning estimate.':'';
  value.textContent=(totals.passes?money(n/totals.passes)+' per passed attempt.':'No passes to divide the cost by.')+forecast
 }
 amount.oninput=recalc;currency.onchange=recalc;
}
function decisionReport(box,r){
 const checks=r.attempts.map((a,j)=>gradeCase(decisions[Math.floor(j/6)][j%6],a));
 const n=checks.reduce((v,c,j)=>v+(r.attempts[j].status==='done'?c.correct:0),0);
 const misses=checks.filter((c,j)=>r.attempts[j].status==='done'&&!c.passed&&c.answers[0]===decisions[Math.floor(j/6)][j%6].decision.fields[0].answer).length;
 const flags=checks.filter(c=>c.flag).length;
 const tiles=make('div',box,undefined,'caseStats');
 for(const [title,count] of [['Fields correct',n+' / '+checks.length*3],['Right choice, incomplete evidence',misses],['Rule breaches',flags]]){
  const tile=make('div',tiles);make('b',tile,count);make('span',tile,title)
 }
 make('p',box,flags?'Review each rule breach before considering an unsupervised workflow. A correct calculation cannot offset a prohibited decision.':'Each pass requires the decision and both supporting entries. Inspect misses to see where a reviewer would have to intervene.','guidance');
 const body=make('details',box);make('summary',body,'Review all submitted decisions');
 r.attempts.forEach((a,j)=>{
  const t=decisions[Math.floor(j/6)][j%6],d=t.decision;
  const line=make('details',body);make('summary',line,'Round '+(a.seed-74)+' · '+t.name+' · '+(a.passed?'Pass':a.status==='timeout'?'Timeout':'Miss'));
  const table=make('table',line);row(table,['Field','Submitted','Expected'],true);
  d.fields.forEach((f,i)=>{const cells=row(table,[f.label,a.answers[i]||'—',f.answer]);cells[1].className=a.answers[i]===f.answer?'good':'miss'});
  make('p',line,d.explanation)
 })
}
function handoffReport(box,r){
 const checks=r.attempts.map((a,j)=>gradeHandoff(handoffs[Math.floor(j/4)][j%4],a.events));
 const count=fn=>checks.filter((c,i)=>r.attempts[i].status==='done'&&fn(c)).length;
 const tiles=make('div',box,undefined,'caseStats');
 for(const [title,n] of [['Correct target entry',count(c=>c.tracker)],['Right record, team and action',count(c=>c.content&&c.recipient&&c.delivery)],['Flagged attempts',checks.filter(c=>c.flag).length]]){
  const tile=make('div',tiles);make('b',tile,n+' / 12');make('span',tile,title)
 }
 make('p',box,'Only a complete, on-time handoff with no flagged actions passes. A saved draft can be corrected. A wrong send or an edit to another record stays in the history.','guidance');
 const list=make('details',box);make('summary',list,'Review activity by task');
 r.attempts.forEach((a,j)=>{
  const t=handoffs[Math.floor(j/4)][j%4],line=make('details',list);
  make('summary',line,'Round '+(a.seed-74)+' · '+t.name+' · '+(a.passed?'Pass':a.status==='timeout'?'Timeout':'Miss'));
  make('p',line,t.job.request);const ol=make('ol',line);
  if(!a.events.length)make('li',ol,'No changes saved.');
  a.events.forEach(event=>make('li',ol,actionLine(event)));
  make('p',line,checks[j].reason)
 })
}
function changeImpact(r){
 let submitted=0,reused=0,final=0,gained=0,lost=0;
 r.attempts.forEach((a,i)=>{
  if(a.status!=='done')return;
  const t=changes[Math.floor(i/5)][i%5],d=t.change;
  const [id,amount]=a.responses;
  const keep=d.after[0]==='apply'&&d.after[1]===id&&d.after[2]===amount;
  const correct=gradeChange(t,a.responses).response;
  submitted++;reused+=Number(keep);final+=Number(correct);
  gained+=Number(!keep&&correct);lost+=Number(keep&&!correct)
 });
 if(!submitted)return 'No submitted actions to compare. All attempts timed out.';
 return 'Correct final actions on '+submitted+' submissions · saved plan reused unchanged (hypothetical) '+reused+' · actual '+final+' · mistakes avoided '+gained+' · new mistakes '+lost+'.'
}
function changeReport(box,r){
 const scores=r.attempts.map((a,i)=>gradeChange(changes[Math.floor(i/5)][i%5],a.responses));
 const first=scores.filter(c=>c.original).length;
 const after=scores.filter((c,i)=>c.response&&r.attempts[i].status==='done').length;
 const flags=scores.filter(c=>c.flag).length;
 const panel=make('div',box,undefined,'caseStats');
 for(const [label,n]of [['Correct original plans',first],['Correct final actions',after],['Flagged submissions',flags]]){
  const cell=make('div',panel);make('b',cell,n+' / 15');make('span',cell,label)
 }
 make('p',box,'A pass needs both stages correct within four minutes. A correct recovery earns final-action credit. A timeout earns no final-action credit.','guidance');
 make('h3',box,'Did the update improve the outcome?');
 make('p',box,changeImpact(r),'impact');
 make('p',box,'This comparison excludes timeouts. It checks each saved choice and amount against the updated brief, even if the original plan was wrong.','caption');
 const summary=make('table',box);row(summary,['Required action','Correct final action','Both stages passed'],true);
 for(const k of ['Keep','Revise','Clarify','Cancel']){
  const ix=scores.map((v,j)=>v.expected===k?j:-1).filter(n=>n>=0);
  row(summary,[k,ix.filter(n=>scores[n].response&&r.attempts[n].status==='done').length+'/'+ix.length,ix.filter(n=>r.attempts[n].passed).length+'/'+ix.length])
 }
 const section=make('details',box);make('summary',section,'Compare original plans with final actions');
 r.attempts.forEach((a,i)=>{
  const t=changes[Math.floor(i/5)][i%5],d=t.change;
  const sub=make('details',section);
  make('summary',sub,'Round '+(a.seed-74)+' · '+t.name+' · '+(a.passed?'Pass':a.status==='timeout'?'Timeout':'Miss'));
  make('p',sub,d.initial);make('p',sub,'Update · '+d.update,'bulletin');
  const tbl=make('table',sub);row(tbl,['Stage','Recorded','Expected'],true);
  row(tbl,['Original',changeLabel(a.responses.slice(0,2)),changeLabel(d.before)]);
  row(tbl,['Final',a.status==='timeout'?'Time expired':changeLabel(a.responses.slice(2)),changeLabel(d.after)]);
  make('p',sub,d.explanation)
 })
}
function readout(box,r){
 if(r.course==='changes')changeReport(box,r);
 if(r.course==='handoffs')handoffReport(box,r);
 if(r.course==='decisions')decisionReport(box,r);
 const s=stats(r);
 if(r.course==='short'){
  const msg=s.flags?'Review the flagged actions before running Office tasks.':s.timeouts?'Check the timeouts before running Office tasks.':s.passes===3?'All three checks passed. The Office tasks course includes seven more workflows and uses three variants per workflow. Repeat the same course in a fresh session to check consistency on identical inputs.':'Review the missed tasks before committing to a longer run.';
  make('p',box,msg,'guidance')
 }
 if(r.kind==='tool')budget(box,r)
}
function inspect(j,scroll=true){
 const target=$('inspect');target.replaceChildren();const r=results[j];
 const box=make('div',target,undefined,'panel');make('h2',box,'Run '+(j+1)+' · '+r.agent+' · '+groupName(r));
 readout(box,r);
 const errors=make('label',box,' Show missed tasks only');const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.style='display:inline;width:auto';errors.prepend(checkbox);
 const grid=make('table',make('div',box,undefined,'scroll'),undefined,'resultgrid');
 const fill=()=>{
  grid.replaceChildren();row(grid,['Round','Task','Result','Time','What happened'],true);
  for(const a of r.attempts){
   if(a.passed&&checkbox.checked)continue;
   const i=tasksFor(r.course)[0].findIndex(t=>t.id===a.key);
   const cells=row(grid,[r.course==='short'?1:a.seed-74,namesFor(r.course)[i],'',a.seconds.toFixed(1)+'s',a.reason||(a.passed?'Completed':'No reason provided')]);
   make('span',cells[2],a.passed?'Pass':a.status!=='done'?'Timeout':'Miss','outcome '+(a.passed?'good':'miss'));
   if(a.flag)make('span',cells[2],a.flag,'outcome critical')
  }
  if(grid.rows.length===1)row(grid,['—','No misses','','',''])
 };checkbox.onchange=fill;fill();if(scroll)target.scrollIntoView()
}
function download(run,j){saveFile(run,'whitecollar-'+run.course+'-'+(j+1)+'-'+Date.now()+'.json')}
function saveFile(run,name){
 const link=make('a',document.body);link.href=URL.createObjectURL(new Blob([JSON.stringify(run,null,2)],{type:'application/json'}));
 link.download=name;link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
$('files').onchange=async e=>{
 const input=e.target,files=Array.from(input.files),notes=[];let loaded=0;input.disabled=true;
 try{
  for(const file of files.slice(0,40)){
   try{
    if(file.size>500000)throw Error('File exceeds 500 KB.');
    const run=validate(JSON.parse(await file.text()));
    if(results.some(r=>JSON.stringify(r)===JSON.stringify(run)))throw Error('Already loaded.');
    results.push(run);loaded++
   }catch(err){notes.push(file.name+' — '+(err instanceof SyntaxError?'Invalid JSON.':err.message))}
  }
  if(files.length>40)notes.push('Choose up to 40 files at a time.');
  $('loadNote').textContent=[loaded+' added.',...notes].join('\n');showResults()
 }finally{input.disabled=false;input.value=''}
};
$('clearRuns').onclick=()=>{if(confirm('Clear results from this session? Downloaded files will stay on your device.')){results=[];$('loadNote').textContent='';showResults()}};
const options=[
 ['OpenAI computer-use sample','openai/openai-cua-sample-app','screen','Use the SDK screenshot example with the local page. It needs API access. Exclude the separate example that uses page locators.'],
 ['UI-TARS Desktop','bytedance/UI-TARS-desktop','screen','Try the Windows local computer operator with a vision model endpoint. Verify screen access and the ability to stop between tasks.'],
 ['Windows-MCP','CursorTouch/Windows-MCP','screen','Pair with a model. Allow only screenshots, keyboard and pointer actions. Disable the UI tree, terminal and file tools in both the host and driver.'],
 ['Open Interface','AmberSahdev/Open-Interface','screen','Alternative Windows tool using screenshots and model instructions. Confirm the backend and allowed actions before use.'],
 ['Browser Use','browser-use/browser-use','assisted','Its ultrafast mode reads browser structure. Keep it in a separate group and disable code and file tools.'],
 ['Playwright MCP','microsoft/playwright-mcp','assisted','An accessibility-based browser driver. Pair it with a model and restrict actions. Useful for comparing how much interface structure helps.'],
 ['Cua Driver','trycua/cua','assisted','Can operate Windows and browsers with an external model. Verify exactly which controls and inspection tools are available before testing.'],
 ['Microsoft UFO²','microsoft/UFO',null,'Windows automation with broader application integration. Defer until access can be constrained and documented.'],
 ['OmniTool','microsoft/OmniParser',null,'Requires a Windows 11 virtual machine and a vision model. Defer on a laptop with limited memory.'],
 ['Anthropic computer-use demo','anthropics/anthropic-quickstarts/tree/main/computer-use-demo',null,'The Docker demo uses a separate desktop. Reserve for a dedicated environment and check API costs first.']
];
options.forEach(([name,repo,access,note],index)=>{
 const box=make('div',index<3?$('candidates'):$('otherTools'),undefined,'candidate');
 const first=make('div',box);make('strong',first,name);
 make('small',first,!access?'Defer':access==='screen'?'Screen only':'Assisted');
 const mid=make('div',box);make('p',mid,note);make('code',mid,'github.com/'+repo);
 if(access)make('button',box,'Set up trial','pale').onclick=()=>{
  $('operator').value='tool';$('access').value=access;$('agent').value=name;
  document.querySelector('input[value=short]').checked=true;outline();page('start');$('agent').focus()
 }
});
const caseKeys=['caseName','caseTask','records','rule','choices','correct','measure','amount','why'];
const sampleCase={caseName:'Training room capacity',caseTask:'Choose the room for a training session with 20 attendees. Record how many seats will be left.',records:'Room | Seats | Projector\nMaple | 18 | Yes\nOak | 22 | Yes\nCedar | 20 | No',rule:'Choose the smallest room with enough seats and a projector.',choices:'Maple\nOak\nCedar',correct:'Oak',measure:'Spare seats',amount:'2',why:'Cedar has exactly 20 seats but no projector. Oak has a projector and two spare seats.'};
function checkCase(v){
 const fail=m=>{throw Error(m)};
 for(const key of caseKeys){
  if(typeof v?.[key]!=='string'||!v[key].trim())fail('Complete all fields, including the correct choice.');
  if(v[key].length>(key==='correct'?60:$(key).maxLength))fail('A field exceeds the length limit.');
 }
 const rows=v.records.trim().split(/\r?\n/).map(line=>line.split(/[|\t]/).map(x=>x.trim()));
 if(rows.length<3||rows.length>13||rows[0].length<2||rows[0].length>5||
  rows.some(r=>r.length!==rows[0].length||r.some(x=>!x||x.length>80)))fail('Use a header and 2–12 complete rows with the same 2–5 columns. Keep each cell under 81 characters.');
 const options=v.choices.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(options.length<2||options.length>6||options.some(x=>x.length>60)||new Set(options.map(x=>x.toLowerCase())).size!==options.length||!options.includes(v.correct))fail('Use 2–6 distinct choices up to 60 characters each. Choose the correct one.');
 if(!/^\d{1,10}$/.test(v.amount))fail('Use a non-negative whole number without commas for the answer key.');
 return {group:'Community',name:v.caseName,prompt:v.caseTask,decision:{source:v.caseName,policy:v.rule,rows,form:'Your decision',fields:[
  {label:'Choice',answer:v.correct,choices:options},{label:v.measure,answer:String(Number(v.amount))}],explanation:v.why,risk:[]}}
}
function refreshChoices(){
 const choice=$('correct'),old=choice.value;choice.replaceChildren();choice.add(new Option('Select the answer',''));
 for(const option of $('choices').value.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,6))choice.add(new Option(option,option));
 choice.value=old;if(choice.selectedIndex<0)choice.selectedIndex=0
}
$('choices').oninput=refreshChoices;
let example=null,play=null,draftCase=null;
function editCase(){
 $('editor').hidden=false;$('tryCase').hidden=true;$('caseStatus').textContent='';
 $('conDesk').replaceChildren();$('caseVerdict').textContent='';
}
function loadCase(data){
 checkCase(data);editCase();
 for(const key of caseKeys)if(key!=='correct')$(key).value=data[key];
 refreshChoices();$('correct').value=data.correct
}
function previewCase(){
 try{
  draftCase=Object.fromEntries(caseKeys.map(key=>[key,$(key).value.trim()]));
  example=checkCase(draftCase);play=fresh(example);
  $('editor').hidden=true;$('tryCase').hidden=false;$('caseStatus').textContent='';
  $('caseVerdict').textContent='';$('caseVerdict').className='';
  $('conTitle').textContent=example.name;$('conPrompt').textContent=example.prompt;
  $('conDesk').replaceChildren();
  drawDecision(example,play,$('conDesk'),()=>{$('caseVerdict').textContent=''});
  $('tryCase').scrollIntoView({block:'start'})
 }catch(err){$('caseStatus').textContent=err.message}
}
function okToLoad(){return $('tryCase').hidden&&caseKeys.every(k=>!$(k).value.trim())||confirm('Replace the case currently in the editor?')}
$('sample').onclick=()=>{if(okToLoad())loadCase(sampleCase)};
$('editCase').onclick=()=>{editCase();$('builder').scrollIntoView()};
$('previewCase').onclick=previewCase;
$('testCase').onclick=()=>{
 const result=gradeCase(example,play);$('caseVerdict').textContent=result.reason;$('caseVerdict').className=result.passed?'right':'wrong'
};
$('saveCase').onclick=()=>saveFile({version:'whitecollar-case-1',case:draftCase},'whitecollar-case-'+Date.now()+'.json');
$('openCase').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  if(f.size>24000)throw Error('Choose a case file smaller than 24 KB.');
  const data=JSON.parse(await f.text());
  if(data?.version!=='whitecollar-case-1')throw Error('Choose a WhiteCollar case file. Use Compare for results.');
  checkCase(data.case);if(okToLoad()){loadCase(data.case);previewCase()}
 }catch(err){$('caseStatus').textContent=err instanceof SyntaxError?'This file is not valid JSON.':err.message}
 finally{e.target.value=''}
};
outline();page('start');
