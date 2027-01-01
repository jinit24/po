'use strict';
const el=id=>document.getElementById(id);
function make(tag,text,cls){
  const e=document.createElement(tag);
  if (text!==undefined) e.textContent=text;
  if (cls) e.className=cls;
  return e;
}
function action(label,fn,cls='link'){
  const btn=make('button',label,cls);
  btn.onclick=fn;
  return btn;
}
const modal=el('modal'), content=el('content');
let voice='priya';
let kind='jain',lang=2, edits={}, cfg={mode:'demo'}, pending=false, callId, timer, lastResult;
const topic=()=>presets[kind];
const questions=()=>edits[kind]??topic().questions[lang];
function draft(){
  return {kind,lang,business:el('business').value.trim(),phone:el('phoneInput').value.trim(),questions:questions().slice()};
}
function updateList(rows){ edits[kind]=rows; paint(); }
function fit(field){
  field.style.height='auto';
  field.style.height=field.scrollHeight+2+'px';
}
function preview(){
  el('langTag').textContent=languages[lang];
  el('introLine').textContent=greeting(kind,lang);
  el('first').textContent=questions().find(q=>q.trim())||'Add your first question to see it here.';
  el('introLine').lang=lang===2?'en-IN':'hi-IN';
  el('first').lang=el('introLine').lang;
  el('error').textContent='';
}
function paint(){
  [...el('presets').children].forEach(b=>b.setAttribute('aria-pressed',b.id==='use-'+kind));
  [...el('languages').children].forEach((b,i)=>b.setAttribute('aria-pressed',(2-i)===lang));
  el('questions').replaceChildren();
  el('business').placeholder=kind==='repair'?'e.g. Mobile Care':kind==='custom'?'Name of the business':'e.g. Lotus Kitchen';
  const list=questions();
  list.forEach((q,i)=>{
    const line=make('div',undefined,'q'), field=make('textarea');
    field.value=q;
    field.maxLength=300; field.rows=1;
    field.setAttribute('aria-label','Question '+(i+1));
    field.placeholder='Ask about availability, cost, timing…';
    field.oninput=()=>{
      const rows=questions().slice();
      rows[i]=field.value;
      edits[kind]=rows;
      fit(field); preview();
    };
    line.append(make('span',String(i+1)),field);
    if (list.length>1){
      const btn=action('',()=>updateList(questions().filter((_,n)=>n!==i)));
      btn.setAttribute('aria-label','Remove question '+(i+1));
      btn.innerHTML='<svg><use href="#x"/></svg>';
      line.append(btn);
    }
    el('questions').append(line); fit(field);
  });
  el('add').disabled=list.length>=8;
  preview();
}
for(const [id,preset] of Object.entries(presets)){
  const btn=action('',()=>{
    if (kind!==id) { kind=id; paint(); }
  },'');
  btn.id='use-'+id;
  btn.innerHTML='<svg><use href="#'+id+'"/></svg>';
  btn.append(preset.label); el('presets').append(btn);
}
[2,1,0].forEach(i=>el('languages').append(action(languages[i],()=>{lang=i;paint();},'')));
el('reset').onclick=()=>{delete edits[kind];paint();};
el('add').onclick=()=>{
  updateList([...questions(),'']);
  el('questions').lastChild.querySelector('textarea').focus();
};
window.addEventListener('resize',()=>document.querySelectorAll('.q textarea').forEach(fit));
document.fonts.ready.then(()=>document.querySelectorAll('.q textarea').forEach(fit));
function openBox(title){
  modal.dataset.view="other";
  el('heading').textContent=title;
  content.replaceChildren();
  if (!modal.open) modal.showModal();
  modal.scrollTop=0;
}
el('close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal && (e.clientX<modal.offsetLeft || e.clientX>modal.offsetLeft+modal.offsetWidth))modal.close();};
function explain(text){content.append(make('p',text));}
function section(text){content.append(make('strong',text));}
function chooseVoice(value){
  voice=value;
  for(const b of el('voiceOptions').children)b.setAttribute('aria-pressed',b.id===value);
  el('voiceInfo').textContent=value==='marin'?'OpenAI Realtime · Speech to speech':'Sarvam · Bulbul v3';
}
function configureVoices(){
  const options=cfg.voices ?? [];
  for(const value of options){
    const btn=action(liveVoices[value],()=>chooseVoice(value),'');
    btn.id=value;
    el('voiceOptions').append(btn);
  }
  if(options.length)chooseVoice(options[0]);
  el('voiceChoice').hidden=!options.length || cfg.mode==='demo';
}
function setup(){
  openBox('Call setup');
  if(cfg.session){
    section('Caller ID');
    const status=make('p');
    content.append(action('Check Vobiz number',async ()=>{
      status.textContent='Checking…';
      try {
        const result=await api('/health');
        status.textContent=!result.enabled?'Optional check is off. See README.md for the direct Vobiz account settings.':
          result.flagged?'Flagged by Vobiz. Pause calling and request a review.':
          !result.active?'Number inactive. Contact Vobiz.':'Active. Vobiz reports no spam flag. Other networks can differ.';
      }catch(e){status.textContent=e.message;}
    }),status);
  }
  section('Try it without code');
  explain('Choose a template, edit the questions, then open “View & copy script”. In Bolna, create a voice agent and paste the welcome message and system prompt into their own fields. Choose English to start, enable Hindi, select Vobiz for calling and use your own verified number for the first test.');
  const link=make('a','Open Bolna dashboard ↗');
  link.href='https://platform.bolna.ai/';link.target='_blank';link.rel='noopener noreferrer';content.append(link);
  section('Call from this app');
  explain('Use the full project and Node.js 22.13 or later. Copy .env.example to .env, set your private Bolna key and TEST_NUMBER, then run node setup.mjs once and node app.mjs. Open the local address printed there.');
  explain('To compare speech to speech, run node setup.mjs --realtime once, restart and select Marin. It uses OpenAI Realtime through Bolna. Verify pricing before dialing.');
  explain('Business calls require an approved Indian Vobiz line, the right permissions and a funded account. Set BOLNA_FROM and ALLOW_BUSINESS_CALLS=yes, then restart. See README.md for details.');
  explain('Your provider may retain audio, transcripts and call details. Check consent and automated calling rules before dialing. Calls can cost money.');
  explain('Edited questions stay as typed when switching languages. The voice agent is instructed to translate them. Reset template restores the translated examples.');
}
el('settings').onclick=setup;
function copyBlock(label,value,rows){
  section(label);
  const area=make('textarea');area.value=value;area.readOnly=true;area.rows=rows;
  area.setAttribute('aria-label',label);
  const btn=action('Copy '+label.toLowerCase(),async ()=>{
    area.focus();area.select();
    try {await navigator.clipboard.writeText(value);btn.textContent='Copied ✓';}
    catch {btn.textContent=document.execCommand('copy')?'Copied ✓':'Select and copy the text above';}
  });
  content.append(area,btn);
}
function checked(){
  try {const d=draft();validate(d);return d;}
  catch(e){el('error').textContent=e.message;el('error').scrollIntoView({block:'nearest'});}
}
function showScript(){
  const d=checked(); if(!d)return;
  openBox('Your call script');
  explain('Paste these into the matching fields in Bolna. Review the questions and test the agent on your own phone first.');
  copyBlock('Welcome message',greeting(d.kind,d.lang),3);
  copyBlock('System prompt',plainPrompt(d,voice==='marin'),10);
}
el('script').onclick=showScript;
function review(){
  if (callId || pending) {showStatus();return;}
  const d=checked(); if(!d)return;
  const to=indianNumber(d.phone);
  if ((!to && cfg.mode!=='demo') || (d.phone && !to)) {
    el('error').textContent='Enter 10 digits including the area code for a landline.';
    el('phoneInput').focus();return;
  }
  openBox(cfg.mode==='demo'?'Review your script':'Review one call');
  section((d.business||topic().label)+(to?' · '+to:''));
  explain(languages[lang]+' · '+greeting(kind,lang));
  const list=make('ol');
  d.questions.forEach(q=>list.append(make('li',q)));
  content.append(list);
  explain('The agent can ask follow-ups and will decline orders, bookings and payments.');
  if(to){
    const personal=make('a','Open phone dialer · I’ll speak','manual');
    personal.href='tel:'+to;
    content.append(personal);
    explain('For a personal call, you speak and the agent stays off the line. Your phone will ask you to confirm.');
  }
  if (cfg.mode==='demo'){
    explain('Automated calls are off in this preview.');
    content.append(action('View & copy script',showScript,'primary'),action('Set up live calls',setup,'primary'));
    return;
  }
  explain('Voice · '+liveVoices[voice]+(voice==='marin'?' (OpenAI Realtime)':' (Sarvam)'));
  const confirm=make('input');confirm.type='checkbox';
  const label=make('label');
  label.append(confirm,'I have permission to place this AI call and meet applicable calling and recording rules. I accept provider charges.');
  const send=action('Call '+to,async ()=>{
    if (!confirm.checked||pending||callId)return;
    pending=true;send.disabled=true;
    sync();showStatus();
    try {
      const result=await api('/dial',{draft:d,voice,ticket:cfg.ticket,confirm:to,consent:true});
      cfg.ticket=result.ticket;
      callId=result.id;
      lastResult={id:callId,status:'queued'};
      pending=false;
      sync();if(modal.open && modal.dataset.view==='status')showStatus();
      poll();
    } catch(e) {
      pending=false;sync();
      openBox('Call request issue');explain(e.message);explain('Check your dashboard before submitting another request.');
    }
  },'primary');
  confirm.onchange=()=>{send.disabled=!confirm.checked;};send.disabled=true;
  explain('One call, up to 150 seconds. No redial. Bolna and its providers may retain audio and transcripts.');
  content.append(label,send);
}
el('review').onclick=review;
async function api(path,data){
  const headers={'X-Poochho':'1','X-Session':cfg.session||''};
  if(data)headers['Content-Type']='application/json';
  const res=await fetch(path,{method:data?'POST':'GET',headers,body:data?JSON.stringify(data):undefined});
  const result=await res.json();
  if(!res.ok)throw Error(result.error||'Request failed.');
  return result;
}
function sync(){
  const mode=cfg.mode;
  el('mode').textContent=({demo:'Preview mode',test:'Test calls only',business:'Business calls on'})[mode];
  el('mode').classList.toggle('on',mode!=='demo');
  el('note').textContent=({demo:'Preview only. Automated calling is off.',test:'Live test · Only your configured number can be called.',business:'Live calling · You’ll confirm the number before dialing.'})[mode];
  el('review').innerHTML=(pending||callId?'View call status':'Review call')+' <svg><use href="#arrow"/></svg>';
  el('previous').hidden=!lastResult || !!callId || pending;
}
function showStatus(){
  openBox('Call status');
  modal.dataset.view='status';
  if (pending){explain('Submitting one call request…');return;}
  const r=lastResult;
  if (!r){explain('Checking your call…');return;}
  section(r.status==='completed'?'Call ended':r.status==='call-disconnected'?'Preparing results…':r.status);
  if (r.id)explain('Bolna execution ID · '+r.id);
  if (r.error){explain(r.error);content.append(action('Refresh status',poll));return;}
  if (!r.done){explain('You can close this panel. Closing the app will not end the phone call.');return;}
  if (r.status!=='completed'){explain('No answer confirmed. The agent will not retry.');return;}
  if (r.reason)explain('End reason · '+r.reason);
  section('AI summary');
  explain(r.summary||'No summary returned. Review the transcript or Bolna call log.');
  explain('Check the exact reply below. Unanswered questions are still open. Verify ingredients, quotes and terms directly before relying on them.');
  if (r.transcript)copyBlock('Transcript',r.transcript,9);
}
el('previous').onclick=showStatus;
async function poll(){
  clearTimeout(timer);
  try {
    lastResult=await api('/status');
    if (lastResult.done)callId=null;
    else timer=setTimeout(poll,4500);
  } catch(e){lastResult={id:callId,status:'Status unavailable',error:e.message};}
  sync();
  if(modal.open&&modal.dataset.view==='status')showStatus();
}
async function init(){
  if(document.documentElement.dataset.server==='yes'){
    try{
      cfg=await api('/config');
      callId=cfg.active || cfg.previous;
      if(callId)poll();
    }catch{cfg={mode:'demo'};}
  }
  configureVoices();
  sync();
}
const audio=el('audio'),play=el('play'),seek=el('seek');
play.onclick=async()=>{
  if (!audio.paused){audio.pause();return;}
  try {await audio.play();}catch{el('seconds').textContent='Audio unavailable';}
};
for(const event of ['play','pause','ended'])audio.addEventListener(event,()=>{
  play.classList.toggle('pause',!audio.paused);
  play.setAttribute('aria-label',audio.paused?'Play bilingual sample':'Pause bilingual sample');
});
function showTime(){
  if (Number.isFinite(audio.duration))seek.max=audio.duration;
  seek.value=audio.currentTime;
  const seconds=audio.currentTime>0?Math.floor(audio.currentTime):Math.round(Number(seek.max));
  el('seconds').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
audio.onloadedmetadata=showTime;
audio.ontimeupdate=showTime;
showTime();
seek.oninput=()=>{audio.currentTime=Number(seek.value);};
el('waves').setAttribute('d',Array.from({length:17},(_,i)=>{
  const h=[1,4,8,3,13,23,9,16,31,23,9,14,7,4,8,3,1][i];
  return [i*7+4,406-i*7].map(x=>'M'+x+' '+(68-h)+'v'+(h*2)).join(' ');
}).join(' '));
function clock(){
  el('localTime').textContent='India  ·  '+new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'}).format(new Date())+' IST';
}
clock();setInterval(clock,30000);
paint();init();
