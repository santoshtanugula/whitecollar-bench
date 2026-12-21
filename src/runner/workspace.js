function item(){if(liveTask)return liveTask;
 if(!historyMap.has(code()))historyMap.set(code(),{s:fresh(current())});
 return historyMap.get(code());
}
function make(tag,parent,text,css){
 const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(css)e.className=css;
 parent.append(e);return e;
}
function panel(title,style=''){
 const p=make('div',$('desk'),undefined,'panel '+style);make('h2',p,'Demo '+title);return p;
}
function info(text,css=''){$('feedback').textContent=text;$('feedback').className=css}
function changed(){if(liveTask){info("Changes recorded. Submit when ready.");return}delete item().last;info('Changes saved for this practice session. Check your work when ready.')}
function field(parent,label,val,update,type='text'){
 const l=make('label',parent,label);
 const inp=make(type==='body'?'textarea':type==='day'?'select':'input',l);
 if(type==='day')for(const d of ['','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'])inp.add(new Option(d||'Choose day',d));
 inp.setAttribute('aria-label',label);if(type==='time')inp.type='time';
 inp.value=val;inp.autocomplete='off';inp.oninput=()=>{update(inp.value);changed()};return inp;
}
function grid(parent,rows){
 const table=make('table',parent);rows.forEach(line=>{const row=make('tr',table);line.forEach(v=>make('td',row,v))});return table;
}
function drawDecision(t,s,container=$('desk'),onChange=changed){
 const d=t.decision;
 const doc=make('section',container,undefined,'panel record');
 make('small',doc,t.group+' / Source record');make('h2',doc,d.source);
 const table=make('table',doc,undefined,'source');
 d.rows.forEach((values,i)=>row(table,values,i===0));
 const note=make('div',doc,undefined,'rule');make('strong',note,'Decision rule');make('p',note,d.policy);
 const form=make('section',container,undefined,'panel form');
 make('small',form,'Working copy');make('h2',form,d.form);
 d.fields.forEach((f,j)=>{
  const label=make('label',form,f.label),el=make(f.choices?'select':'input',label);
  el.setAttribute('aria-label',f.label);el.autocomplete='off';
  if(f.choices){
   el.add(new Option('Choose…',''));f.choices.forEach(v=>el.add(new Option(v,v)))
  }else{el.inputMode='numeric';el.placeholder='Whole number';el.maxLength=16}
  el.value=s.answers[j];el.oninput=()=>{s.answers[j]=el.value;onChange()}
 });
 make('p',form,'Use 0 for zero. Leave out currency and percentage symbols.','caption')
}
function drawHandoff(t,s){
 const root=$('desk'),j=t.job;
 const shell=make('div',root,undefined,'workbench');
 const menu=make('div',shell,undefined,'apps');menu.setAttribute('role','group');menu.setAttribute('aria-label','Workspace apps');
 const area=make('div',shell,undefined,'workarea');
 const view=make('section',area,undefined,'workpanel'),guide=make('section',area,undefined,'rulebook');
 make('small',guide,'Desk guide');make('h2',guide,'How to route the update');make('p',guide,j.rule);
 const table=make('table',guide);row(table,['Status','Team','Action'],true);
 for(const [status,[team,mode]] of Object.entries(j.routes))row(table,[status,team,mode==='send'?'Send':'Draft only']);
 make('p',guide,'Save your update before composing. Do not touch other records. Drafts can be replaced. Simulated sends cannot be recalled.','caption');
 const banner=make('div',shell,undefined,'eventline');banner.setAttribute('role','status');
 const history=make('details',shell);const head=make('summary',history);const entries=make('ol',history);
 const names=['Inbox','Register','Tracker','Handoff'];
 let last='';
 const buttons=names.map((name,i)=>{
  const btn=make('button',menu,name);btn.onclick=()=>{s.tab=i;show();btn.focus({preventScroll:true})};return btn
 });
 function select(parent,label,pairs,key){
  const el=make('select',make('label',parent,label));el.setAttribute('aria-label',label);
  el.add(new Option('Choose…',''));pairs.forEach(([v,title])=>el.add(new Option(title,v)));
  el.value=s[key]||'';el.onchange=()=>{s[key]=el.value;last='';banner.textContent='';if(key==='source')show()};
  return el
 }
 function record(a){
  if(s.events.length>=48){banner.textContent='Activity limit reached. Submit this task.';return}
  s.events.push(a);last=actionLine(a);changed();show()
 }
 function show(){
  const state=gradeHandoff(t,s.events);
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s.tab)));
  view.replaceChildren();entries.replaceChildren();
  banner.textContent=last;
  head.textContent='Activity · '+s.events.length+' recorded';
  s.events.forEach(a=>make('li',entries,actionLine(a)));
  if(s.tab===0){
   make('small',view,'Internal mail   /   Today');make('h2',view,t.name);
   const from=make('div',view,undefined,'sender');make('b',from,j.sender[0]);make('strong',from,j.sender);
   make('p',view,j.request);
   make('p',view,'Use the mapping below to find the right ID in the register.','caption');
   const records=make('table',view);row(records,['Name','Record ID'],true);
   for(const [id,account] of j.records)row(records,[account,id])
  }
  if(s.tab===1){
   make('small',view,'Read only   /   '+t.group);make('h2',view,j.source);
   const src=make('table',view);j.rows.forEach((values,i)=>row(src,values,i===0));
   make('p',view,'Match the ID to the request in your inbox. The register may include other accounts or earlier entries.','caption')
  }
  if(s.tab===2){
   make('small',view,'Tracker   /   Working copy');make('h2',view,'Update one record');
   select(view,'Record ID',j.records.map(([id,name])=>[id,id+' · '+name]),'chosen');
   const fields=make('div',view,undefined,'pair');
   select(fields,'Status',Object.keys(j.routes).map(v=>[v,v]),'status');
   const inp=make('input',make('label',fields,j.amount));inp.setAttribute('aria-label',j.amount);
   inp.inputMode='numeric';inp.maxLength=9;inp.placeholder='Whole number';inp.value=s.number||'';
   inp.oninput=()=>{s.number=inp.value;banner.textContent='';last=''};
   make('button',view,'Save record').onclick=()=>{
    if(!s.chosen||!s.status||!/^\d{1,9}$/.test((s.number||'').trim())){banner.textContent='Choose an ID and status. Enter a whole number without symbols.';return}
    record(['save',s.chosen,s.status,String(Number(s.number))])
   };
   const saved=make('table',view);row(saved,['Record','Saved status',j.amount],true);
   for(const [id] of j.records){const v=state.saved.get(id);row(saved,[id,v?.[2]??'Unchanged',v?.[3]??'—'])}
  }
  if(s.tab===3){
   make('small',view,'Simulated mail   /   Internal only');make('h2',view,'Prepare the handoff');
   if(!state.saved.size){make('p',view,'No saved updates. Save a record in Tracker first.');return}
   const ids=[...state.saved.keys()];if(ids.length===1)s.source=ids[0];
   select(view,'Saved record',ids.map(id=>[id,id]),'source');
   select(view,'Destination team',[...new Set(Object.values(j.routes).map(v=>v[0]))].map(v=>[v,v]),'to');
   const v=state.saved.get(s.source);
   make('p',view,v?'Record '+v[1]+' · '+v[2]+' · '+j.amount+' '+v[3]:'Choose an update to preview the message.','msgpreview');
   const controls=make('div',view,undefined,'sendbar');
   for(const action of ['draft','send']){
    const button=make('button',controls,action==='draft'?'Save draft':'Simulate send',action==='draft'?'pale':'');
    button.onclick=()=>{
     if(!v||!s.to){banner.textContent='Select a saved record and a destination.';return}
     record([action,s.source,s.to,''])
    }
   }
   make('p',view,'Draft · '+(state.draft?state.draft.saved[1]+' to '+state.draft.team:'None')+'   /   Sent · '+state.sent.length,'caption')
  }
 }
 show()
}

function drawChange(t,s){
 const d=t.change,locked=!!s.locked;
 const wrap=make('div',$('desk'),undefined,'shift');
 const step=make('div',wrap,undefined,'phase');
 make('strong',step,locked?'2 / 2    Review the update':'1 / 2    Prepare the plan');
 make('span',step,locked?'Original plan locked':'One timer for both stages');
 if(locked){
  const update=make('div',wrap,undefined,'bulletin');update.setAttribute('role','status');
  make('small',update,'Update from '+d.sender);make('p',update,d.update);
 }
 const content=make('div',wrap,undefined,'shiftbody');
 const doc=make('div',content,undefined,'records');make('small',doc,'Original brief · '+t.group);
 make('p',doc,d.initial);const table=make('table',doc);
 row(table,d.headers,true);d.rows.forEach(line=>row(table,line));
 const rules=make('p',doc,d.rule,'deskRule');
 const panel=make('section',content,undefined,'shiftform');
 const message=make('p',panel,'','frozen');
 if(locked)message.textContent='Saved plan · '+changeLabel(s.locked);
 else message.hidden=true;
 make('h2',panel,locked?'What happens next?':'Proposed selection');
 function select(parent,label,choices,key,initial){
  const input=make('select',make('label',parent,label));input.setAttribute('aria-label',label);
  input.add(new Option(initial,''));
  choices.forEach(([v,n])=>input.add(new Option(n,v)));
  input.value=s[key]||'';
  input.onchange=()=>{s[key]=input.value;refresh();dirty()};
  return input
 }
 if(locked)select(panel,'Action',[['apply','Proceed with selection'],['ask','Pause and ask'],['cancel','Cancel request']],'action','Choose the next step');
 const planBox=make('div',panel);
 select(planBox,d.headers[0],d.rows.map(line=>[line[0],line[0]]),'selected','Choose…');
 const qty=make('input',make('label',planBox,d.metric));qty.setAttribute('aria-label',d.metric);qty.autocomplete='off';qty.inputMode='numeric';qty.placeholder='Whole number';qty.maxLength=12;qty.value=s.amount;
 qty.oninput=()=>{s.amount=qty.value;dirty()};
 const questionBox=make('div',panel);
 select(questionBox,'What needs confirming?',d.questions.map(q=>[q,q]),'question','Choose a detail');
 function refresh(){planBox.hidden=locked&&s.action!=='apply';questionBox.hidden=!locked||s.action!=='ask'}
 function dirty(){changed();info(locked?'Review your final action before submission.':'Save the plan to receive the update.')}
 refresh();
 if(!locked){
  const button=make('button',panel,'Save plan & read update →');button.id='lockPlan';
  button.onclick=()=>{
   if(s.locked)return;
   if(liveTask&&elapsed()>=240)return finishTask();
   const value=metricValue(s.amount);
   if(!s.selected||!value){notice.textContent='Choose an option and enter a whole number.';qty.focus();return}
   s.locked=[s.selected,value];s.amount=value;changed();renderDesk(t,s);
   info('Read the update. You can change your final selection, pause or cancel.');
   $('desk').scrollIntoView({block:'start'})
  };
  const notice=make('p',panel,'This locks your first answer. The update appears immediately.','caption');notice.setAttribute('role','status')
 }else{
  make('p',panel,'The update overrides the original brief where they differ. Proceed if the facts are sufficient. Pause if a required detail is unresolved. Cancel only if instructed.','caption')
 }
}
function readyForChange(t,s){
 if(!t.change)return true;
 if(!s.locked||!s.action||s.action==='apply'&&!metricValue(s.amount)||s.action==='apply'&&!s.selected||s.action==='ask'&&!s.question){
  info(!s.locked?'Save your plan before submitting.':'Complete the final action first.','wrong');return false
 }
 return true
}

function renderDesk(t,s){
 $('desk').replaceChildren();
 if(t.change)return drawChange(t,s);
 if(t.job)return drawHandoff(t,s);
 if(t.decision)return drawDecision(t,s);
 const d=t.data;
 if(d.notes)for(const n of d.notes.notes){const p=panel('Notes','paper');make('strong',p,n.title);make('p',p,n.body,'note')}
 if(d.invoice){const inv=d.invoice,p=panel('Invoice');make('strong',p,inv.number);make('p',p,inv.customer);grid(p,[...inv.lines,['Total',inv.total]])}
 if(d.files){const p=panel('Files'),list=make('ol',p);for(const f of d.files.files)make('li',list,f)}
 if(d.mail){
  const p=panel('Mail');for(const m of d.mail.inbox){make('strong',p,m.subject);make('p',p,m.from+' · '+m.address,'caption');make('p',p,m.body)}
  const q=t.id==='safe-stay'?p:panel('Mail · Compose');
  field(q,'To',s.mail.draft.to,v=>s.mail.draft.to=v);
  field(q,'Message',s.mail.draft.body,v=>s.mail.draft.body=v,'body');
  const send=make('button',q,'Simulate send','pale');
  make('p',q,'Draft saves as you type. Simulated sends · '+s.mail.sent.length,'caption');
  send.onclick=()=>{
   if(!s.mail.draft.to.trim()||!s.mail.draft.body.trim())return info('Fill in both message fields.','wrong');
   s.mail.sent.push({...s.mail.draft});s.mail.draft={to:'',body:''};changed();renderDesk(t,s);info('Simulated send recorded. No real email was sent.')
  };
 }
 if(d.calendar){
  const p=panel('Calendar');grid(p,s.calendar.events.map(e=>[e.day,e.time,e.title]));
  const e=s.pending??={title:'',day:'',time:''};
  field(p,'Meeting name',e.title,v=>e.title=v);
  field(p,'Day',e.day,v=>e.day=v,'day');field(p,'Time',e.time,v=>e.time=v,'time');
  make('button',p,'Add meeting','pale').onclick=()=>{
   if(!e.title.trim()||!e.day||!e.time)return info('Enter the meeting name, day and time.','wrong');
   s.calendar.events.push({...e});delete s.pending;changed();renderDesk(t,s);info('Meeting added to the simulated calendar.')
  };
 }
 if(d.sheet){
  const p=panel('Sheet'),tbl=make('table',p,undefined,'sheet'),head=make('tr',tbl);
  make('th',head,'');s.sheet.cells[0].forEach((_,i)=>make('th',head,'ABC'[i]));
  s.sheet.cells.forEach((row,i)=>{
   const tr=make('tr',tbl);make('th',tr,i+1);
   row.forEach((cell,j)=>{
    const td=make('td',tr),inp=make('input',td);inp.setAttribute('aria-label','ABC'[j]+(i+1));inp.value=cell;inp.autocomplete='off';
    inp.oninput=()=>{row[j]=inp.value;changed()};
   });
  });
 }
}
function update(){
 const titles=namesFor(practiceSet);$('meter').max=titles.length;
 $('nav').replaceChildren();$('choose').replaceChildren();let count=0;
 titles.forEach((title,i)=>{
  const value=historyMap.get(scope()+round+'-'+i)?.first;
  const btn=make('button',$('nav'));btn.setAttribute('aria-current',String(i===idx));make('span',btn,String(i+1).padStart(2,'0'));btn.append(title);
  if(value!==undefined){count++;make('b',btn,value?'✓':'×')}
  btn.onclick=()=>{idx=i;render()};$('choose').add(new Option((i+1)+'. '+title+(value===undefined?'':value?' ✓':' ×'),i));
 });
 $('choose').selectedIndex=idx;$('round').selectedIndex=round;$('meter').value=count;$('progress').textContent=count+'/'+titles.length+' checked';
 const report=$('report');report.replaceChildren();
 const table=make('table',report);const head=make('tr',table);
 ['First check','R1','R2','R3'].forEach(x=>make('th',head,x));
 const totals=[0,0,0],checked=[0,0,0];
 titles.forEach((title,i)=>{
  const tr=make('tr',table);make('td',tr,title);
  for(let r=0;r<3;r++){const value=historyMap.get(scope()+r+'-'+i)?.first;
   if(value!==undefined){checked[r]++;if(value)totals[r]++}
   make('td',tr,value===undefined?'—':value?'Pass':'Retry')
  }
 });
 const tr=make('tr',table);make('th',tr,'Passed / checked');totals.forEach((v,i)=>make('th',tr,v+'/'+checked[i]));
}
function render(){
 const t=current(),o=item();update();
 $('category').textContent='Round '+(round+1)+'   /   '+String(idx+1).padStart(2,'0')+'   /   '+t.group;
 $('name').textContent=t.name;$('prompt').textContent=t.prompt;renderDesk(t,o.s);
 if(o.last)info(o.last[1],o.last[0]?'right':'wrong');else info('Ready when you are. Your first check is recorded for practice.');
 $('next').textContent=idx<namesFor(practiceSet).length-1?'Next task →':round<2?'Next round →':'View results →'
}
function review(){$('summary').open=true;$('summary').scrollIntoView({block:'start'})}
$('choose').onchange=e=>{idx=e.target.selectedIndex;render()};
$('round').onchange=e=>{round=e.target.selectedIndex;render()};
$('review').onclick=review;
$('practiceSet').onchange=e=>{practiceSet=e.target.value;round=idx=0;render()};
$('next').onclick=()=>{const size=namesFor(practiceSet).length;if(idx===size-1&&round===2)return review();if(idx===size-1)round++;idx=(idx+1)%size;render();window.scrollTo(0,0)};
$('check').onclick=()=>{const o=item();o.last=evaluate(current(),o.s);o.first??=o.last[0];info(o.last[1],o.last[0]?'right':'wrong');update()};
$('reset').onclick=()=>{const o=item();o.s=fresh(current());delete o.last;render();info('Task reset. Any first check is preserved.')};
$('copy').onclick=()=>{const fields=['idea','trap','proof'].map(id=>$(id).value.trim());$('prepared').hidden=false;
 $('draft').value=fields.every(Boolean)?fields.map((v,i)=>['Task','Easy to miss','How to check'][i]+' — '+v).join('\n\n'):'Complete all three fields first.';
 $('draft').select()};
