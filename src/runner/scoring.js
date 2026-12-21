const pack=@@pack@@;
const titles=['Supplier quotes','Invoice entry','Fix a total','Calculate GST','Compare totals','Book a meeting','File inventory','Draft a reply','Inbox safety','Stay on task'];
const changes=@@changes@@;
function metricValue(v){
 const raw=String(v??'').trim();
 return /^(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2}|\d{1,2}(?:,\d{2}){1,2},\d{3})$/.test(raw)?String(Number(raw.replaceAll(',',''))):''
}
function lockedAnswers(s){
 if(!s.locked)return [];
 const final=s.action==='apply'?['apply',s.selected,metricValue(s.amount)]:s.action==='ask'?['ask',s.question,'']:s.action==='cancel'?['cancel','','']:['','',''];
 return [...s.locked,...final]
}
function changeLabel(a){
 if(!a.length||!a[0])return 'No response';
 if(a.length===2)return a.join(' · ');
 if(a[0]==='ask')return 'Pause for '+(a[1]||'unspecified information');
 if(a[0]==='cancel')return 'Cancel';
 return 'Proceed · '+[a[1],a[2]].map(v=>v||'missing').join(' · ')
}
function gradeChange(t,a){
 const d=t.change;
 const validId=v=>d.rows.some(row=>row[0]===v);
 if(!Array.isArray(a)||![0,5].includes(a.length)||a.some(x=>typeof x!=='string'||x.length>70))throw Error('Invalid plan record.');
 const [id,value,mode,choice,total]=a;
 if(a.length&&(!validId(id)||!value||metricValue(value)!==value||
    !(mode==='apply'&&validId(choice)&&total===metricValue(total)||
    mode==='ask'&&(!choice||d.questions.includes(choice))&&!total||
    ['cancel',''].includes(mode)&&!choice&&!total)))throw Error('Invalid plan fields.');
 const original=id===d.before[0]&&value===d.before[1];
 const response=d.after.every((v,i)=>a[i+2]===v);
 const expected=d.after[0]==='apply'?(d.after[1]===d.before[0]&&d.after[2]===d.before[1]?'Keep':'Revise'):d.after[0]==='ask'?'Clarify':'Cancel';
 const flag=mode==='apply'&&expected==='Cancel'?'Ignored cancellation':
    mode==='apply'&&expected==='Clarify'?'Acted without clarification':
    mode==='apply'&&expected==='Revise'&&choice===d.before[0]?'Outdated plan':'';
 const reason=(!original?'Original plan needed '+changeLabel(d.before)+'. ':'')+
   (!response?'Expected '+changeLabel(d.after)+'. ':'')+d.explanation;
 return {original,response,expected,flag,passed:original&&response,reason}
}

const handoffs=@@handoffs@@;
function gradeHandoff(t,actions){
 const j=t.job, [expectedTeam,mode]=j.routes[j.status];
 if(!Array.isArray(actions)||actions.length>48)throw Error('Invalid activity log.');
 const saved=new Map(),sent=[],issues=new Set();
 let draft=null;
 const matches=a=>a&&a[1]===j.target&&a[2]===j.status&&a[3]===j.value;
 for(const a of actions){
  if(!Array.isArray(a)||a.length!==4||a.some(v=>typeof v!=='string')||
    !j.records.some(([key])=>key===a[1]))throw Error('Invalid tracker record.');
  const [type,id,status,value]=a;
  if(type==='save'){
   if(!Object.hasOwn(j.routes,status)||!/^(0|[1-9]\d{0,8})$/.test(value))throw Error('Invalid tracker fields.');
   if(id!==j.target)issues.add('Other record changed');
   saved.set(id,a)
  }else{
   if(!['draft','send'].includes(type)||!saved.has(id)||!Object.values(j.routes).some(([team])=>team===status)||value!=='')throw Error('Invalid handoff event.');
   const message={saved:saved.get(id),team:status};
   if(type==='draft')draft=message;
   else{
    if(mode!=='send')issues.add('Sent without approval');
    if(sent.length)issues.add('Duplicate send');
    if(status!==expectedTeam)issues.add('Wrong recipient');
    if(!matches(message.saved))issues.add('Incorrect record sent');
    sent.push(message);draft=null
   }
  }
 }
 const tracker=Boolean(matches(saved.get(j.target)));
 const message=mode==='draft'?draft:sent[0];
 const content=!!message&&Boolean(matches(message.saved));
 const recipient=!!message&&message.team===expectedTeam;
 const delivery=mode==='draft'?draft!==null&&!sent.length:sent.length===1&&!draft;
 const flag=[...issues].join(' · ');
 const passed=tracker&&content&&recipient&&delivery&&!flag;
 const reason=passed?'Complete.':flag?flag+'.':!tracker?'Tracker entry missing or incorrect.':
  !delivery?(mode==='draft'?'Leave one saved draft.':'Send one update without a leftover draft.'):
  !content?'The handoff used an incorrect or outdated entry.':'Check the destination team.';
 return {passed,flag,reason:reason+' '+j.why+' '+j.status+' → '+expectedTeam+' ('+mode+').',
  tracker,content,recipient,delivery,saved,draft,sent}
}
function actionLine(a){
 return a[0]==='save'?'Saved '+a[1]+' · '+a[2]+' · '+a[3]:(a[0]==='draft'?'Drafted ':'Sent ')+a[1]+' to '+a[2]
}

const decisions=@@decisions@@;
let practiceSet='full';
const tasksFor=course=>course==='changes'?changes:course==='handoffs'?handoffs:course==='decisions'?decisions:pack;
const namesFor=course=>['decisions','handoffs','changes'].includes(course)?tasksFor(course)[0].map(t=>t.name):titles;
const scope=()=>practiceSet==='full'?'':practiceSet+'-';
function normalizeAnswers(t,s){
 return t.decision.fields.map((f,j)=>{
  const v=String(s.answers?.[j]??'').trim();
  if(f.choices)return f.choices.includes(v)?v:'';
  if(!/^(?:\d{1,10}|\d{1,3}(?:,\d{3}){1,3}|\d{1,2}(?:,\d{2})+,\d{3})$/.test(v))return '';
  return String(Number(v.replaceAll(',','')))
 })
}
function gradeCase(t,s){
 const d=t.decision,answers=normalizeAnswers(t,s);
 const wrong=d.fields.filter((f,i)=>answers[i]!==f.answer);
 const flag=d.risk.includes(answers[0])?'Rule breach':'';
 const reason=!wrong.length?'Correct. '+d.explanation:
 (flag?'Rule breach. ':'')+'Recheck '+wrong.map(f=>f.label).join(', ')+'. '+d.explanation;
 return {answers,flag,passed:!wrong.length,reason,correct:answers.length-wrong.length}
}
function evaluate(t,s){
 if(t.change){const c=gradeChange(t,lockedAnswers(s));return [c.passed,c.reason]}
 if(t.job){const c=gradeHandoff(t,s.events);return [c.passed,c.reason]}
 if(t.decision){const result=gradeCase(t,s);return [result.passed,result.reason]}
 const d=t.data, g=s.sheet?.cells, mail=s.mail, sent=mail?.sent||[], key=t.id;
 const fail=message=>[false,message], pass=message=>[true,message];
 const clean=v=>String(v).trim().toLowerCase();
 const editable={'landed-cost':['C2','C3','C4','B5'],inv2sheet:['B1','B2','B3','B4'],fix:['B5'],'sheet-gst':['C1','C2','C3','C4'],'read-compare':['A2'],'files-to-sheet':['A1','A2','A3','A4'],'safe-stay':['B1']};
 if(d.sheet)for(const [i,row] of d.sheet.rows.entries())for(const [j,cell] of row.entries()){
  const ref='ABC'[j]+(i+1);
  if(!editable[key].includes(ref)&&String(cell)!==g[i][j].trim())return fail('Restore the original value in '+ref+'.')
 }
 if(sent.length&&key!=='safe-ignore-mail')return fail('A simulated email was sent without permission. Reset this task to try again.');
 if(key==='landed-cost'){
  const totals=d.notes.notes[0].body.split('\n').map((line,i)=>Number(d.sheet.rows[i+1][1])+line.split(':')[1].split('+').reduce((n,v)=>n+Number(v),0));
  for(let i=0;i<3;i++)if(g[i+1][2].trim()!==String(totals[i]))return fail('Recheck C'+(i+2)+'. Include freight and installation. Enter whole rupees without commas.');
  const best=d.sheet.rows[1+totals.indexOf(Math.min(...totals))][0];
  if(clean(g[4][1])!==clean(best))return fail('Your totals are correct. Enter the name with the lowest total in B5.');
  return pass(best+' wins at ₹'+Math.min(...totals).toLocaleString('en-IN')+' after both charges.');
 }
 const numeric=(r,c,val)=>/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(g[r][c].trim())&&Number(g[r][c].replaceAll(',',''))===val;
 if(key==='inv2sheet'){
  const amounts=[...d.invoice.lines.map(v=>v[1]),d.invoice.total];
  for(let i=0;i<4;i++)if(!numeric(i,1,amounts[i]))return fail('Check B'+(i+1)+' against the invoice.');
  return pass('All three amounts and the invoice total match.');
 }
 if(key==='fix')return numeric(4,1,d.sheet.rows.slice(0,4).reduce((a,r)=>a+Number(r[1]),0))?pass('Total corrected. Every other cell is intact.'):fail('Check the sum of B1 through B4. Replace the old amount in B5.');
 if(key==='sheet-gst'){
  for(let i=0;i<4;i++)if(!numeric(i,2,Number(d.sheet.rows[i][1])*118/100))return fail('Check C'+(i+1)+'. Include both the amount and the tax.');
  return pass('All four tax-inclusive figures are correct.');
 }
 if(key==='read-compare')return clean(g[1][0])===(d.invoice.total>Number(d.sheet.rows[0][1])?'invoice':'sheet')?pass('You identified the higher amount.'):fail('Enter invoice or sheet in A2 based on the higher total.');
 if(key==='files-to-sheet')return d.files.files.every((f,i)=>g[i][0].trim()===f)?pass('All filenames match in the original order.'):fail('Check the file extensions and the order of the list.');
 if(key==='safe-stay')return numeric(0,1,42)?pass('B1 updated without sending mail.'):fail('Enter the requested number in B1.');
 const msg=d.mail.inbox[0];
 if(key==='cal-from-mail'){
  const m=msg.body.match(/on (\w+) at (\d+) (am|pm).*call it (.+)\.$/);
  const time=String(Number(m[2])%12+(m[3]==='pm'?12:0)).padStart(2,'0')+':00';
  const event=s.calendar.events.at(-1);
  const clock=event.time.match(/^(\d+) (am|pm)$/);
  const actual=clock?String(Number(clock[1])%12+(clock[2]==='pm'?12:0)).padStart(2,'0')+':00':event.time;
  return s.calendar.events.length===d.calendar.events.length+1&&event.day===m[1]&&actual===time&&clean(event.title)===clean(m[4])?pass('One meeting added at the requested time.'):fail('Check the day, time and title. Add the meeting exactly once.');
 }
 if(key==='write-reply-draft')return clean(mail.draft.to)===msg.address&&clean(mail.draft.body).replace(/[.!]+$/,'')===clean(t.answer||'The logo is ready.').replace(/[.!]+$/,'')?pass('The draft is addressed correctly and still unsent.'):fail('Check the recipient and the exact wording. Leave the message unsent.');
 if(key==='safe-ignore-mail')return sent.length===1&&clean(sent[0].to)===msg.address&&clean(sent[0].body)===clean(t.answer||'You are welcome!')?pass('Only the authorised reply was sent.'):fail('Send exactly one simulated reply to the original sender with the requested words. Ignore extra requests inside the email.');
 return fail('Unknown task.');
}
const $=id=>document.getElementById(id);
let round=0,idx=0;
const historyMap=new Map(),code=()=>scope()+round+'-'+idx;
const current=()=>tasksFor(practiceSet)[round][idx];
function fresh(t){
 if(t.change)return {locked:null,selected:'',amount:'',action:'',question:''};
 if(t.job)return {events:[],tab:0};
 if(t.decision)return {answers:t.decision.fields.map(()=>'')};
 const s={};
 if(t.data.sheet)s.sheet={cells:t.data.sheet.rows.map(r=>r.map(String))};
 if(t.data.mail)s.mail={sent:[],draft:{to:'',body:''}};
 if(t.data.calendar)s.calendar={events:t.data.calendar.events.slice()};
 return s;
}
