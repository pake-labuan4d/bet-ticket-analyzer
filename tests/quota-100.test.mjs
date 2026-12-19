import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorker} from '../backend/worker.mjs';
const origin='https://example.github.io';
const cfg=readFileSync(new URL('../backend/wrangler.toml',import.meta.url),'utf8');
assert.match(cfg,/DAILY_LIMIT\s*=\s*"100"/);
const fields={home:'Team A',away:'Team B',league:'Demo League',date:'2026-12-20',time:'22:00'};
const result={found:true,home:'Team A',away:'Team B',date:fields.date,league:fields.league,status:'scheduled',score:'',espnId:''};
let n=0,calls=0;
const env={ALLOWED_ORIGINS:origin,GEMINI_API_KEY:'mock-secret',TURNSTILE_SECRET_KEY:'mock-turnstile',QUOTA:{prepare(sql){assert(sql.includes('ON CONFLICT'));return{bind(day,cap){assert.equal(cap,100);return{first:async()=>n<cap?{n:++n}:null}}}}}};
const worker=createWorker(async(url,opts)=>{
 if(url.includes('siteverify'))return Response.json({success:true,hostname:'example.github.io',action:JSON.parse(opts.body).response});
 calls++;
 if(url.includes('gemini-2.5-flash-lite'))return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(result)}]},groundingMetadata:{groundingChunks:[{web:{uri:'https://example.com/result',title:'Example'}}],groundingSupports:[{groundingChunkIndices:[0]}]}}]});
 return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'{}'}]}}]});
});
const req=(path,data)=>new Request('https://worker.example.com/api/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
const scan=()=>worker.fetch(req('vision',{model:'gemini-3.1-flash-lite',image:{mime:'image/png',data:'AAAA'},token:'ticket_scan'}),env);
const search=(count)=>worker.fetch(req('search',{matches:Array(count).fill(fields),token:'ticket_search'}),env);
for(let i=0;i<100;i++)assert.equal((await scan()).status,200);
for(let i=0;i<8;i++){const r=await search(12);assert.equal(r.status,200);assert.equal((await r.json()).results.filter(x=>x.found).length,12);}
assert.equal(n,100);assert.equal(calls,196);
assert.equal((await scan()).status,429);
const over=await search(1);assert.equal(over.status,200);assert.equal((await over.json()).results[0].found,true);
assert.equal(calls,197);
console.log('V19 quota: default 100 daily Vision calls; search follows provider quota independently.');
