import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { indianNumber, presets, fields, callBody, agentConfig, plainPrompt } from './agent.mjs';
import { server, mode, report, render } from './app.mjs';
import { health } from './health.mjs';
import { bolna } from './bolna.mjs';

const id='123e4567-e89b-12d3-a456-426655440000', alt=id.replace('123','456');
const settings={id,alt,key:'dummy-private-key',from:'+918000000001',test:'+919000000001'};
const draft={business:'Test',phone:settings.test,lang:2,kind:'jain',questions:presets.jain.questions[2]};
test('normalize Indian mobile and fixed-line numbers, reject other countries',()=>{
  for(const v of ['080 0000 0001','+91 80 0000 0001','8000000001','918000000001'])
    assert.equal(indianNumber(v),settings.from);
  for(const v of ['+1 6505550000','+447700900001','0000000000','999','1234567890#',null])assert.equal(indianNumber(v),'');
});
test('templates, code switching and custom data',()=>{
  for(const kind of Object.keys(presets)) for(const lang of [0,1,2]){
    const d={...draft,kind,lang,questions:kind==='custom'?['Open today?']:presets[kind].questions[lang]};
    const b=callBody(d,id,settings.from);
    assert.equal(b.agent_data.language,lang===2?'en':'hi');
    assert.equal(b.retry_config.enabled,false);
    assert.doesNotMatch(b.user_data.opening_line,/AI assistant|एआई/);
    assert.ok(plainPrompt(d).includes(d.questions.at(-1)));
    assert.ok(plainPrompt(d).includes('switch_language'));
    if(kind!=='jain')assert.doesNotMatch(plainPrompt(d),/Jain/i);
  }
  assert.match(fields(draft).inquiry_questions,/fresh ginger/);
  assert.throws(()=>fields({...draft,questions:['{{untrusted}}']}));
  assert.throws(()=>fields({...draft,questions:['']}));
});
test('both voices have matching language keys and Vobiz calls',()=>{
  for(const who of ['Priya','Kavya']){
    const a=agentConfig('vobiz',who),t=a.agent_config.tasks[0],tools=t.tools_config;
    assert.equal(tools.input.provider,'vobiz');
    assert.equal(tools.output.provider,'vobiz');
    assert.equal(tools.multilingual_config.active_language,'en');
    for (const l of ['hi','en']){
      assert.equal(tools.multilingual_config.languages[l].synthesizer.provider_config.voice_id,who.toLowerCase());
      for(const b of a.composition_by_language[l].filter(x=>x.type==='variable'))assert.ok(fields(draft)[b.name]);
    }
    assert.equal(t.task_config.call_terminate,150);
  }
});
test('no secrets or live mode in downloadable preview',()=>{
  assert.doesNotMatch(render(),/data-server="yes"|dummy-private-key|BOLNA_API_KEY=|VOBIZ_AUTH_TOKEN/);
  assert.equal(mode({}),'demo');
  assert.equal(mode({...settings,test:''}),'demo');
  assert.equal(mode({...settings,business:true,from:'',test:''}),'demo');
  assert.equal(mode(settings),'test');
});
test('provider states, missing answers and sensitive links',()=>{
  assert.equal(report({status:'call-disconnected'}).done,false);
  for(const status of ['busy','no-answer','failed','error','balance-low','stopped','canceled']){
    const outcome=report({status,summary:'a wrong answer'});
    assert.equal(outcome.done,true);assert.equal(outcome.summary,undefined);
  }
  for(const transcript of ['user: Please stop.','user: Unsure about the stock.']){
    const response=report({status:'completed',transcript,recording_url:'private'});
    assert.equal(response.summary,'');assert.equal(response.transcript,transcript);
    assert.ok(!('recording_url' in response));
  }
});
test('health returns a narrow result. Partial settings fail closed',async()=>{
  assert.deepEqual(await health(settings),{enabled:false});
  await assert.rejects(health({...settings,vobizId:'test'}));
  const r=await health({...settings,vobizId:'test',vobizToken:'secret'},async(url,options)=>{
    assert.ok(url.includes('%2B918000000001/health'));assert.equal(options.headers['X-Auth-Token'],'secret');
    return Response.json({e164:settings.from,is_spam:true,status:'active'});
  });
  assert.deepEqual(r,{enabled:true,active:true,flagged:true});
});
test('Bolna client uses the documented route, redacts errors and never retries',async()=>{
  let n=0;
  await assert.rejects(bolna('test','/call',{},async(url,opts)=>{
    n++;assert.equal(url,'https://api.bolna.ai/call');assert.equal(opts.headers.Authorization,'Bearer test');
    return new Response('sensitive',{status:401});
  }),e=>e.message.includes('401')&&!e.message.includes('sensitive'));
  assert.equal(n,1);
});

async function harness(t,opts=settings,check=health,time='2026-04-10T07:00:00Z'){
  const requests=[];
  const mock=async(key,url,b)=>{
    requests.push({url,b});return url==='/call'?{execution_id:id}:{status:'completed',summary:'Check with kitchen'};
  };
  const s=server(opts,mock,check,()=>Date.parse(time));
  s.listen(0,'127.0.0.1');await once(s,'listening');
  t.after(()=>s.close());
  const address='http://127.0.0.1:'+s.address().port;
  const headers={'X-Poochho':'1',Origin:address,'Content-Type':'application/json'};
  const get=(path,more={})=>fetch(address+path,{headers:{...headers,...more}});
  const cfg=await (await get('/config')).json();headers['X-Session']=cfg.session;
  const post=(obj={},more={})=>fetch(address+'/dial',{method:'POST',headers:{...headers,...more},
    body:JSON.stringify({draft,ticket:cfg.ticket,consent:true,confirm:draft.phone,...obj})});
  return {get,post,requests};
}
test('test-only calls, exact approval, no duplicates, summary',async t=>{
  const {get,post,requests}=await harness(t);
  assert.equal((await post({},{Origin:'https://elsewhere.example'})).status,403);
  assert.equal((await post({consent:false})).status,400);
  assert.equal((await post({confirm:settings.from})).status,400);
  assert.equal((await post({draft:{...draft,phone:'+917000000000'}})).status,403);
  assert.equal(requests.length,0);
  const r=await Promise.all([post({alternate:true}),post({alternate:true})]);
  assert.deepEqual(r.map(x=>x.status).sort(),[202,409]);
  assert.equal(requests.length,1);assert.equal(requests[0].b.agent_id,alt);
  assert.equal((await (await get('/status')).json()).summary,'Check with kitchen');
  assert.equal((await post()).status,409);
  assert.equal(requests.length,2);
});
test('business controls stop flagged IDs, off-hours calls and repeated destinations',async t=>{
  const business={...settings,test:'',business:true};
  const denied=await harness(t,business,async()=>({enabled:true,active:true,flagged:true}));
  assert.equal((await denied.post()).status,403);assert.equal(denied.requests.length,0);
  const night=await harness(t,business,health,'2026-04-10T19:00:00Z');
  assert.equal((await night.post()).status,403);assert.equal(night.requests.length,0);
  const live=await harness(t,business);
  const first=await live.post();
  assert.equal(first.status,202);await live.get('/status');
  assert.equal((await live.post({ticket:(await first.json()).ticket})).status,409);
});
test('only configured Tailscale login and origin may use the mobile proxy',async t=>{
  const remote='https://mydevice.example.ts.net';
  const {get}=await harness(t,{...settings,mobileOrigin:remote,mobileUser:'owner'});
  const base={Origin:remote,'X-Forwarded-For':'100.0.0.1'};
  assert.equal((await get('/config',base)).status,403);
  assert.equal((await get('/config',{...base,'Tailscale-User-Login':'other'})).status,403);
  assert.equal((await get('/config',{...base,'Tailscale-User-Login':'owner'})).status,200);
});

test('short, responsive prompts for each type of conversation',()=>{
  for(const kind of ['jain','vegan','repair']){
    const q=presets[kind].questions[2];
    assert.ok(q.every(s=>s.split(' ').length<=12));
    const d={...draft,kind,questions:q};
    assert.ok(fields(d).opening_line.includes('recorded?'));
    assert.doesNotMatch(fields(d).inquiry_questions,/1\. /);
    assert.match(plainPrompt(d),/skip those questions/);
    assert.match(plainPrompt(d),/one short question/);
  }
  assert.match(plainPrompt(draft),/बिना अदरक/);
  assert.ok(fields({...draft,questions:[...draft.questions,'Can I order at lunch?']}));
});
test('speech-to-speech keeps Vobiz, natural turn detection and a single language-aware prompt',()=>{
  const a=agentConfig('vobiz','Marin'),task=a.agent_config.tasks[0];
  assert.deepEqual(task.toolchain,{execution:'parallel',pipelines:[['s2s']]});
  const t=task.tools_config;
  assert.equal(t.input.provider,'vobiz');assert.equal(t.output.provider,'vobiz');
  assert.deepEqual(Object.keys(t).sort(),['input','output','s2s']);
  assert.equal(t.s2s.provider,'openai_realtime');
  assert.equal(t.s2s.provider_config.turn_detection_type,'semantic_vad');
  assert.equal(t.s2s.provider_config.voice,'marin');
  assert.equal(t.s2s.provider_config.language,undefined);
  assert.deepEqual(Object.keys(a.composition_by_language),['en']);
  assert.equal(task.task_config.call_terminate,150);
  for(const lang of [0,1,2]){
    const d={...draft,lang};
    const b=callBody(d,id,settings.from,'Marin');
    assert.equal(b.agent_data,undefined);
    assert.equal(b.user_data.opening_line,fields(d).opening_line);
    assert.match(plainPrompt(d,true),/Switch languages directly/);
    assert.doesNotMatch(plainPrompt(d,true),/switch_language/);
    for(const node of a.composition_by_language.en){
      if(node.type==='variable') assert.ok(b.user_data[node.name]);
    }
  }
});
test('a standalone realtime agent uses only its configured server-side ID',async t=>{
  const only={...settings,realtime:alt,id:'',alt:''};
  const {get,post,requests}=await harness(t,only);
  const cfg=await (await get('/config')).json();
  assert.equal(cfg.mode,'test');
  assert.deepEqual(cfg.voices,['marin']);
  assert.ok(!JSON.stringify(cfg).includes(alt));
  assert.equal((await post({voice:'priya'})).status,400);
  assert.equal((await post({voice:'toString'})).status,400);
  assert.equal((await post({voice:'marin',draft:{...draft,phone:'+917000000000'}})).status,403);
  assert.equal(requests.length,0);
  assert.equal((await post({voice:'marin'})).status,202);
  assert.equal(requests[0].b.agent_id,alt);
  assert.equal(requests[0].b.agent_data,undefined);
  assert.equal(requests[0].b.retry_config.enabled,false);
});
