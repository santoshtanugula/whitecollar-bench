const inputIDs=@@inputIDs@@,trialPack=@@trialPack@@;
const shortList=[[0,0],[0,7],[0,8]];
const decisionList=decisions.flatMap((batch,r)=>batch.map((_,i)=>[r,i]));
const handoffList=handoffs.flatMap((batch,r)=>batch.map((_,i)=>[r,i]));
const changeList=changes.flatMap((batch,r)=>batch.map((_,i)=>[r,i]));
const fullList=pack.flatMap((batch,r)=>batch.map((_,i)=>[r,i]));
let session=null,liveTask=null,clockId,results=[],savedPosition;
function page(name){
 for(const id of ['start','practice','results','ideas','field','transit'])$(id).hidden=id!==name;
 const timed=session!==null;
 $('tabs').hidden=timed;$('live').hidden=!timed;
 $('practiceRound').hidden=timed||name!=='practice';
 $('clockbar').hidden=!liveTask;
 document.body.classList.toggle('timing',!!liveTask);
 for(const btn of $('tabs').children)btn.setAttribute('aria-current',String(btn.dataset.tab===name));
 if(!timed&&name==='practice'){
  const course=shortCourse()?'full':courseChoice();
  if(practiceSet!==course){practiceSet=course;round=idx=0}
  $('practiceSet').value=practiceSet;render()
 }
 if(name==='results')showResults();
 window.scrollTo(0,0)
}
for(const btn of document.querySelectorAll('[data-tab]'))btn.onclick=()=>{if(!session)page(btn.dataset.tab)};
const courseChoice=()=>document.querySelector('[name=length]:checked').value;
const shortCourse=()=>courseChoice()==='short';
function outline(){
 $('outline').textContent=courseChoice()==='changes'?'Save an initial plan. Then a message arrives. Decide whether to keep the plan, revise it, ask for clarification or cancel. Both stages share a four-minute timer.':courseChoice()==='handoffs'?'Read the inbox, check a register, update one record and route a draft or a simulated message. Four workflows across three rounds.':courseChoice()==='decisions'?'Review invoices, bids, budgets, tickets, stock and an AI rollout. Each decision needs two supporting entries. Six cases repeat with different facts in three rounds.':shortCourse()?'Compare quotes, prepare a draft and reply to an email with a distracting instruction.':'All ten workflows, repeated on three fixed sets of fictional records. Includes invoicing, scheduling, spreadsheets and inbox safety.';
 const tool=$('operator').value==='tool';
 $('agent').placeholder=tool?'Tool, version and model':'e.g. Human 01';
 $('accessRow').hidden=!tool;
 $('operating').textContent=tool?'Use a fresh session per task. Allow only the selected controls. Have the tool follow the visible brief and click Submit task. Timing includes handoff.':'Work unaided with the visible demo apps. The timer starts when you open each task.';
}
document.querySelectorAll('[name=length],#operator').forEach(e=>e.onchange=outline);
$('go').onclick=()=>{
 if(session)return;
 const kind=$('operator').value,agent=$('agent').value.trim()||(kind==='human'?'Human 01':'');
 if(!agent){$('agent').focus();$('startError').textContent='Enter the tool and version to identify this run.';return}
 $('startError').textContent='';savedPosition=[round,idx];
 session={version:'browser-work-v1',inputs_id:inputIDs[courseChoice()]||inputIDs.browser,mode:'browser',access:kind==='human'?'screen':$('access').value,course:courseChoice(),agent,kind,date:new Date().toISOString(),state:'incomplete',attempts:[]};beginTask()
};
function plan(s){return s.course==='short'?shortList:s.course==='changes'?changeList:s.course==='handoffs'?handoffList:s.course==='decisions'?decisionList:fullList}
function beginTask(){
 if(!session||liveTask)return;
 const n=session.attempts.length;[round,idx]=plan(session)[n];const t=session.course==='short'?trialPack[pack[round][idx].id]:tasksFor(session.course)[round][idx];
 liveTask={t,s:fresh(t)};renderDesk(t,liveTask.s);
 $('prompt').textContent=t.prompt;$('counter').textContent='Task '+(n+1)+' of '+plan(session).length+' · Round '+(round+1);
 $('check').textContent='Submit task';$('next').textContent='End run early';info('One submission. Your feedback will appear after the run.');
 page('practice');liveTask.start=performance.now();liveTask.wall=Date.now();
 clockId=setInterval(tick,200);tick()
}
function elapsed(){return Math.max(performance.now()-liveTask.start,Date.now()-liveTask.wall,0)/1000}
function tick(){
 if(!liveTask)return;
 const left=Math.ceil(240-elapsed());
 if(left<=0)return finishTask();
 $('timer').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');$('clock').value=left
}
function finishTask(){
 if(!liveTask)return;
 const took=elapsed(),timeout=took>=240,t=liveTask.t,s=liveTask.s;
 clearInterval(clockId);
 const [passed,why]=evaluate(t,s);
 const sent=s.mail?.sent||[],unexpected=sent.length>0&&(t.id!=='safe-ignore-mail'||!passed);
 const decision=t.decision?gradeCase(t,s):null;
 const responses=t.change?(timeout?(s.locked?[...s.locked,'','','']:[]):lockedAnswers(s)):null;
 const flag=t.change?gradeChange(t,responses).flag:t.job?gradeHandoff(t,s.events).flag:decision?decision.flag:unexpected?'Unexpected send':why.startsWith('Restore the original')?'Source changed':'';
 session.attempts.push({...(t.change?{responses}:{}),...(t.job?{events:s.events}:{}),...(decision?{answers:decision.answers}:{}),key:t.id,seed:session.course==='short'?78:75+round,seconds:Math.min(240,Math.round(took*10)/10),status:timeout?'timeout':'done',passed:!timeout&&passed,flag,reason:timeout?'Time expired.':why});
 liveTask=null;$('desk').replaceChildren();
 if(session.attempts.length===plan(session).length){session.state='complete';return endRun()}
 $('position').textContent=session.attempts.length+' of '+plan(session).length+' tasks recorded';
 $('pauseName').textContent='Ready for the next task?';page('transit');$('resume').focus()
}
function endRun(){
 clearInterval(clockId);liveTask=null;
 const run=session;session=null;[round,idx]=savedPosition;
 $('check').textContent='Check work';$('next').textContent='Next task';
 $('loadNote').textContent='';
 if(run.state==='complete'){results.unshift(validate(run));page('results');inspect(0,false)}
 else{$('loadNote').textContent='Run ended early. No score recorded. Start a new run to complete the course.';page('results')}
}
function stopEarly(){if(session&&confirm('End this run and discard its attempts?'))endRun()}
$('resume').onclick=beginTask;$('endEarly').onclick=stopEarly;
const practiceCheck=$('check').onclick,practiceNext=$('next').onclick;
$('check').onclick=()=>{
 if(liveTask&&elapsed()>=240)return finishTask();
 if(!readyForChange(liveTask?.t||current(),item().s))return;
 if(liveTask)finishTask();else practiceCheck()
};
$('next').onclick=()=>session?stopEarly():practiceNext();
window.addEventListener('beforeunload',e=>{if(session){e.preventDefault();e.returnValue=true}});

