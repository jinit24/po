import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { health } from './health.mjs';
import { config, isId, bolna } from './bolna.mjs';
import { callBody, indianNumber, liveVoices } from './agent.mjs';

export function render() {
  const read = (name,encoding='utf8')=>readFileSync(new URL(name,import.meta.url),encoding);
  return read('index.html').replace('/* styles */',()=>read('style.css'))
    .replace('/* script */',()=>read('agent.mjs').replace(/^export /gm,'')+'\n'+read('ui.js'))
    .replace('AUDIO_DATA',()=>read('sample-call.mp3','base64'));
}
function voiceIds(settings) {
  return {priya:settings.id,kavya:settings.alt,marin:settings.realtime};
}
export function mode(settings) {
  if (!settings.key || !Object.values(voiceIds(settings)).some(isId)) return 'demo';
  if (settings.from && indianNumber(settings.from)!==settings.from) return 'demo';
  if (settings.business && settings.from) return 'business';
  if (settings.test && indianNumber(settings.test)===settings.test) return 'test';
  return 'demo';
}
const terminal=new Set(['completed','no-answer','busy','failed','canceled','cancelled','stopped','error','balance-low']);
export function report(data) {
  const status=String(data.status??'unknown');
  const out={status,done:terminal.has(status)};
  if (status==='completed') {
    out.summary=String(data.summary || data.extracted_data?.General?.['Call Summary']?.subjective || '').slice(0,4000);
    out.transcript=String(data.transcript??'').slice(0,20000);
    out.reason=String(data.termination_reason??'').slice(0,100);
  }
  return out;
}
export function server(settings,api=bolna,check=health,now=Date.now) {
  const html=render().replace('<html lang="en">','<html lang="en" data-server="yes">'), session=randomUUID(), currentMode=mode(settings);
  const ids=voiceIds(settings);
  const voices=Object.keys(ids).filter(name=>isId(ids[name]));
  const attempts=new Map();
  let active=null, last=null, locked=false, ticket=randomUUID();
  return createServer(async (req,res)=>{
    const host='127.0.0.1:'+req.socket.localPort;
    const send=(code,data)=>{
      res.writeHead(code,{
        'Content-Type':typeof data==='string'?'text/html; charset=utf-8':'application/json; charset=utf-8',
        'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; media-src data:; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        'Referrer-Policy':'no-referrer'
      });
      res.end(typeof data==='string'?data:JSON.stringify(data));
    };
    const fail=(code,error)=>send(code,{error});
    const local='http://'+host;
    const remote=settings.mobileOrigin;
    const proxied=!!(remote && /^https:\/\/[a-z0-9.-]+\.ts\.net$/.test(remote)
      && settings.mobileUser && req.headers['tailscale-user-login']===settings.mobileUser
      && (req.headers.host===remote.slice(8) || req.headers.host===host));
    const direct=req.headers.host===host && !('tailscale-user-login' in req.headers)
      && !('x-forwarded-for' in req.headers) && !('x-forwarded-host' in req.headers)
      && !('x-forwarded-proto' in req.headers);
    const allowed=proxied?remote:direct?local:null;
    if (!allowed || (req.headers.origin && req.headers.origin!==allowed))
      return fail(403,'Open the local app or sign in to your configured private network.');
    if (req.method==='GET' && req.url==='/') return send(200,html);
    if (req.headers['x-poochho']!=='1') return fail(403,'Open the local app.');
    if (req.method==='GET' && req.url==='/config')
      return send(200,{mode:currentMode,voices,session,ticket,active:active?.id,previous:last?.id});
    if (req.headers['x-session']!==session) return fail(403,'Reload this page.');
    if (req.method==='GET' && req.url==='/health') {
      try {return send(200,await check(settings));}
      catch(e) {return fail(502,e.message);}
    }
    if (req.method==='GET' && req.url==='/status') {
      const record=active??last;
      if (!record) return fail(404,'No call in this session.');
      if (record.result) return send(200,record.result);
      try {
        const result={...report(await api(settings.key,'/executions/'+record.id)),id:record.id};
        if (result.done && active===record) { record.result=result; last=record; active=null; }
        return send(200,result);
      } catch(e) {return fail(502,e.message);}
    }
    if (req.method!=='POST' || req.url!=='/dial') return fail(404,'Not found.');
    if (req.headers.origin!==allowed || req.headers['content-type']!=='application/json')
      return fail(403,'Use the review screen.');
    if (currentMode==='demo') return fail(403,'Live calling is disabled.');
    let input,body;
    try {
      let raw='';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw+=chunk;
        if (raw.length>5000) return fail(413,'Request too large.');
      }
      input=JSON.parse(raw);
      const voice=input.voice ?? (input.alternate===true ? 'kavya' : 'priya');
      if (!voices.includes(voice)) return fail(400,'Selected voice is not configured.');
      body=callBody(input.draft,ids[voice],settings.from,liveVoices[voice]);
    } catch(e) { return fail(400,e instanceof SyntaxError?'Invalid JSON.':e.message); }
    const to=body.recipient_phone_number;
    if (currentMode==='test' && to!==settings.test) return fail(403,'Test mode only allows your verified TEST_NUMBER.');
    if (to===settings.from) return fail(400,'Caller ID and recipient must be different.');
    if (input.confirm!==to || input.consent!==true) return fail(400,'Review the exact destination first.');
    if (locked || active || input.ticket!==ticket) return fail(409,'Check the current call and reload before trying again.');
    const businessCall=currentMode==='business' && to!==settings.test;
    const at=now();
    if (businessCall) {
      const hour=new Date(at+19800000).getUTCHours();
      if (hour<9 || hour>=21) return fail(403,'Business calling hours are 9 am to 9 pm IST.');
      for(const [key,time] of attempts) if(at-time>=86400000)attempts.delete(key);
      if (attempts.has(to)) return fail(409,'Already attempted this business in the past 24 hours.');
    }
    locked=true;
    ticket=randomUUID();
    try {
      if (businessCall) {
        const report=await check(settings);
        if (report.enabled && (report.flagged || !report.active))
          return fail(403,'Vobiz reports a flagged or inactive caller ID. Pause and contact support.');
        attempts.set(to,at);
      }
      const data=await api(settings.key,'/call',body);
      if (!isId(data.execution_id)) throw Error('Missing call ID. Check your Bolna dashboard.');
      active={id:data.execution_id};
      return send(202,{id:active.id,ticket});
    } catch(e) {
      return fail(502,e.message+' No automatic retry. Check Bolna, then reload.');
    } finally {locked=false;}
  });
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const settings=config();
  const port=Number(process.env.PORT||3456);
  server(settings).listen(port,'127.0.0.1',()=>console.log('Poochho ('+mode(settings)+') at http://127.0.0.1:'+port));
}
