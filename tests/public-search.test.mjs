import assert from 'node:assert/strict';
import {createWorker} from '../backend/worker.mjs';
import {createRequire} from 'node:module';
const S=createRequire(import.meta.url)('../dist/match-search.js'),origin='https://example.github.io',secret='mock-key';
const t={home:'Torino',away:'Cagliari',league:'Serie A',date:'2026-12-20',time:'22:00'};
const event={id:'123456',date:t.date+'T18:00Z',status:{type:{state:'post',completed:true,name:'STATUS_FINAL'}},competitions:[{competitors:[{homeAway:'home',team:{displayName:'Torino'},score:'2'},{homeAway:'away',team:{displayName:'Cagliari'},score:'1'}]}]};
let calls=0,feeds=0,action='ticket_search',archiveScore=[2,1],providerStatus=200;
const env={ALLOWED_ORIGINS:origin,GEMINI_API_KEY:secret,TURNSTILE_SECRET_KEY:'test',QUOTA:{prepare(){throw Error('search must not charge OCR quota')}}};
const worker=createWorker(async(url,opts)=>{
 if(url.includes('siteverify'))return Response.json({success:true,hostname:'example.github.io',action});
 if(url.includes('espn.com')){feeds++;return Response.json({events:[event]});}
 if(url.includes('raw.githubusercontent.com')){feeds++;return Response.json({matches:[{date:t.date,team1:t.home,team2:t.away,score:{ft:archiveScore}}]});}
 calls++;assert(url.includes('gemini-3.1-flash-lite'));assert.equal(opts.headers['x-goog-api-key'],secret);
 assert(!opts.body.includes('private-ticket-id'));assert(!opts.body.includes('unexpected prompt'));assert(!JSON.parse(opts.body).tools);
 return providerStatus===200?Response.json({candidates:[{content:{parts:[{text:'[[0,1],[0,1],[0,1]]'}]}}]}):new Response('{}',{status:providerStatus});
});
const req=(data,o=origin)=>new Request('https://worker.example.com/api/search',{method:'POST',headers:{Origin:o,'Content-Type':'application/json'},body:JSON.stringify(data)});
const payload={token:'demo',matches:[{...t,betId:'private-ticket-id',prompt:'unexpected prompt'},t,t]};
assert.equal((await worker.fetch(req(payload,'https://evil.com'),env)).status,403);
assert.equal((await worker.fetch(req({...payload,matches:[{...t,home:'<script>'}]}),env)).status,400);
assert.equal((await worker.fetch(req({...payload,matches:Array(13).fill(t)}),env)).status,400);
action='ticket_scan';assert.equal((await worker.fetch(req(payload),env)).status,403);action='ticket_search';
const r=await worker.fetch(req(payload),env),res=await r.json();assert.equal(r.status,200);assert.equal(feeds,2);assert.equal(calls,1);assert.equal(res.results.length,3);assert(res.results.every(x=>x.found&&x.score==='2 : 1'&&x.sourceCount===2&&x.espnId==='123456'));assert(!JSON.stringify(res).includes(secret));
archiveScore=[0,0];const conflict=(await (await worker.fetch(req(payload),env)).json()).results[0];assert(conflict.conflict);assert.equal(conflict.score,'');
providerStatus=429;archiveScore=[2,1];const fallback=(await (await worker.fetch(req(payload),env)).json()).results[0];assert(fallback.found);assert.equal(fallback.aiUsed,false);
const publicRes=await S.searchPublic([{...t,kickoff:'22:00',ticketId:'private-ticket-id'}],{proxy:'https://worker.example.com/api/vision',token:'demo',fetcher:async(url,opts)=>{assert.equal(url,'https://worker.example.com/api/search');assert(!opts.body.includes('private-ticket-id'));return Response.json({results:[res.results[0]]});}});assert(publicRes[0].found);
console.log('Hybrid search: source deduplication, one ungrounded AI call, no invented score, conflicts, quota fallback, privacy and Turnstile passed.');
const {hybridSearch}=await import('../backend/search-contract.mjs');
const urls=[];
await hybridSearch([{...t,league:'Jamaica Premier League'}],{fetcher:async(url)=>{urls.push(url);return Response.json({events:[]});},gemini:async()=>{throw Error('No candidates');}});
assert(urls.some(u=>u.includes('/all/scoreboard')));assert(!urls.some(u=>u.includes('/eng.1/')));
