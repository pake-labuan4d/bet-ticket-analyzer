const assert=require('node:assert/strict'),S=require('../dist/match-search.js'),M=require('../dist/ticket-model.js');
const t={home:'Torino',away:'Cagliari',league:'Serie A',date:'2026-12-20',kickoff:'22:00',odds:2.03,stake:211,ticketId:'secret'};
const response=(data,meta=true)=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(data)}]},...(meta?{groundingMetadata:{groundingChunks:[{web:{uri:'https://example.com/match',title:'Match source'}}],groundingSupports:[{groundingChunkIndices:[0]}]}}:{})}]});
const answer={found:true,home:'Torino',away:'Cagliari',league:'Serie A',date:'2026-12-20',score:'1-0',status:'final',espnId:'123456'};
(async()=>{
 assert.equal(S.decode(response(answer)).score,'1-0');
 assert.throws(()=>S.decode(response(answer,false)),/rujukan web/);
 assert.equal(S.decode(response({...answer,date:'2026-02-31'})).found,false);
 assert.equal(S.decode(response({...answer,score:'No data'})).score,'');
 let sent;
 let result=await S.search(t,{key:'mock',fetcher:async(url,req)=>{sent={url,req};return {ok:true,json:async()=>response(answer)}}});
 assert.equal(result.espnId,'123456');assert(sent.url.includes('gemini-2.5-flash-lite'));assert(JSON.parse(sent.req.body).tools[0].google_search);
 assert(!sent.req.body.includes('secret'));assert(!sent.req.body.includes('211'));assert(!sent.req.body.includes('2.03'));
 await assert.rejects(S.search(t,{key:'mock',fetcher:async()=>({ok:false,status:429})}),/Kuota/);
 const leg={ticket:{...t,market:'1x2',selection:'home',period:'FT',format:'decimal'},aiSearch:result,rule:'period'};
 assert.equal(M.evaluateLeg(leg).state,'pending');assert.equal(leg.result,null);
 console.log('V17: grounded search mock, metadata rejection, privacy, quota fallback, no settlement from AI passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
