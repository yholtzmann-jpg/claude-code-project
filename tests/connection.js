const {chromium}=require('playwright');const f=process.argv[2];
// fake runtime: mode decides behaviour, matching the documented contract
const mock=mode=>{window.__calls=[];let live=0;
 const sample=(input,o={})=>new Promise((res,rej)=>{const c={input,aborted:false,cache:o.cache};window.__calls.push(c);
  const bad=!Array.isArray(input)||input[0].role!=='user'||input.at(-1).role!=='user'||input.some(m=>!m.content);
  if(bad)return rej({code:'invalid_request',message:'bad'});
  if(live>=1&&mode==='slow')return rej({code:'rate_limited',message:'another call is running'});
  live++;const done=(fn,v)=>{live--;fn(v)};
  o.signal&&o.signal.addEventListener('abort',()=>{c.aborted=true;done(rej,{code:'cancelled',message:'c'})});
  if(mode.startsWith('err:'))return done(rej,{code:mode.slice(4),message:mode==='err:session_expired'?'usage session':'x'});
  const text='שלום! מה דעתך?\n[HL]הֱוֵי[/HL]\n[STAGE:2]';
  const ms=mode==='slow'?100000:mode==='hang'?1e9:300;
  setTimeout(()=>{o.onText&&o.onText({text:'שלום! [HL]הֱו',delta:'x'})},ms*.5);
  setTimeout(()=>{if(!c.aborted)done(res,{text,truncated:false})},ms)});
 window.claude={use:async()=>mode==='null'?null:sample}};
(async()=>{const b=await chromium.launch();
for(const mode of ['ok','null','slow','hang','err:not_granted','err:session_expired','err:sampling_disabled','err:rate_limited','err:upstream_error']){
 const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.route(/googleapis|gstatic/,r=>r.abort());
 await p.clock.install();await p.addInitScript(mock,mode);await p.goto('file://'+f);
 await p.clock.runFor(500);const conn=(await p.textContent('#connStatus')).slice(0,90);
 await p.click('#goNew');await p.fill('#nameInput','דנה');await p.click('#nameNext');await p.click('.cat-card');await p.click('.m-item');
 await p.clock.runFor(mode==='slow'?95000:mode==='hang'?20000:1000);
 const mid=(await p.innerText('#chat'));let extra='';
 if(mode==='slow'){const r=p.locator('#chat .err button');if(await r.count()){await r.first().click();await p.clock.runFor(1000);extra='AFTER RETRY: '+await p.innerText('#chat')}else{await p.clock.runFor(10000);extra='LATER: '+await p.innerText('#chat')}}
 if(mode==='hang'){const s=p.locator('.stop');if(await s.count()){await s.click();await p.clock.runFor(100);extra='STOPPED: '+await p.innerText('#chat')+' disabled='+await p.isDisabled('#send')}else extra='no stop button'}
 if(mode==='ok'){await p.fill('#input','תשובה');await p.click('#send');await p.clock.runFor(1000);extra=JSON.stringify(await p.evaluate(()=>__calls.map(c=>c.input.map(m=>m.role+':'+m.content.length))))+await p.innerText('#chat')}
 console.log('\n##',mode,'| conn:',conn,'\n',mid.replace(/\n+/g,' / '),'\n',extra.replace(/\n+/g,' / '),'\n calls',await p.evaluate(()=>__calls.length),'errs',errs);
 await p.close()}
await b.close()})();
