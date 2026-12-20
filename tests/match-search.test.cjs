const assert=require('node:assert/strict'),S=require('../dist/match-search.js'),M=require('../dist/ticket-model.js');
const t={home:'Torino',away:'Cagliari',league:'Serie A',date:'2026-12-20',kickoff:'22:00',odds:2.03,stake:211,ticketId:'secret'};
(async()=>{
 let sent;const result=await S.searchPublic([t],{proxy:'https://w.example.com/api/vision',token:'test',fetcher:async(url,req)=>{sent=req;return Response.json({results:[{found:true,score:'1 : 0',sources:[]}]});}});
 assert.equal(result[0].score,'1 : 0');assert(!sent.body.includes('secret'));assert(!sent.body.includes('211'));assert(!sent.body.includes('2.03'));
 await assert.rejects(S.searchPublic([t],{proxy:'https://w.example.com/api/vision',token:'test',fetcher:async()=>({ok:false,status:429})}),/Batas/);
 const leg={ticket:{...t,market:'1x2',selection:'home',period:'FT',format:'decimal'},aiSearch:result[0],rule:'period'};
 assert.equal(M.evaluateLeg(leg).state,'pending');assert.equal(leg.result,null);
 console.log('Hybrid client: privacy and no settlement from AI passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
