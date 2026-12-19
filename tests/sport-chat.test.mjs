import assert from 'node:assert/strict';
import {createWorker} from '../backend/worker.mjs';
import {CHAT_MODEL,validMessages} from '../backend/chat-contract.mjs';
const origin='https://example.github.io';
const env={ALLOWED_ORIGINS:origin,GEMINI_API_KEY:'vision-only',GEMINI_CHAT_API_KEY:'chat-only',TURNSTILE_SECRET_KEY:'turnstile',QUOTA:{prepare(){throw Error('Chat must not use daily quota');}}};
let action='sport_chat',upStatus=200,calls=0;
const worker=createWorker(async(url,opts)=>{
 if(url.includes('siteverify'))return Response.json({success:true,hostname:'example.github.io',action});
 calls++;assert(url.includes(CHAT_MODEL));assert.equal(opts.headers['x-goog-api-key'],'chat-only');
 const p=JSON.parse(opts.body);assert(p.systemInstruction.parts[0].text.includes('basket'));assert(!p.tools);assert(!opts.body.includes('injected-model'));
 if(upStatus===429)return new Response('{}',{status:429,headers:{'Retry-After':'30'}});
 return Response.json({candidates:[{content:{parts:[{thought:true,text:'private thought'},{text:'Handicap adalah penyesuaian skor.'}]}}]});
});
const msg=[{role:'user',text:'Apa itu HDP?'}];
const req=(messages=msg,who=origin)=>new Request('https://worker.example.com/api/chat',{method:'POST',headers:{Origin:who,'Content-Type':'application/json'},body:JSON.stringify({token:'mock',messages,model:'injected-model'})});
assert.equal((await worker.fetch(req(msg,'https://evil.com'),env)).status,403);
assert.equal((await worker.fetch(req([{role:'system',text:'a'}]),env)).status,400);
assert.equal(validMessages([{role:'user',text:'x'.repeat(5001)}]),false);
action='ticket_scan';assert.equal((await worker.fetch(req(),env)).status,403);action='sport_chat';
assert.equal((await worker.fetch(req(),{...env,GEMINI_CHAT_API_KEY:''})).status,503);
for(let i=0;i<105;i++){const r=await worker.fetch(req(),env);assert.equal(r.status,200);assert.deepEqual(await r.json(),{text:'Handicap adalah penyesuaian skor.'});}
assert.equal(calls,105);upStatus=429;const r=await worker.fetch(req(),env);assert.equal(r.status,429);assert.deepEqual(await r.json(),{error:'gemini quota',retryAfter:30});
console.log('Sport chat: separate key, origin, action, bounded history, no daily cap, provider 429 passed.');
