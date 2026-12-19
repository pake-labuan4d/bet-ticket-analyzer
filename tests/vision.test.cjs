const assert=require('node:assert/strict'), V=require('../dist/vision'), M=require('../dist/ticket-model'), E=require('../dist/engine');
const base={home:'Alpha Town',away:'Beta Town',league:'Demo League',dateText:'17/12/2026 20:00',market:'ah',selection:'home',line:'+2.75',period:'FT',odds:'-1.040',format:'indo',live:false,baseline:'',rule:'period',printedScore:'1:3'};
const document={type:'single',ticketId:'TEST12345',stake:'1000',totalOdds:'',maxPayout:'',printedReturn:'',ticketStatus:'',legCount:1,legs:[base]};
const good=V.decode(document);
assert.equal(good.legs[0].ticket.odds,'-1.040');
assert.equal(good.legs[0].ticket.date,'2026-12-17');
assert.equal(good.legs[0].ticket.selection,'home');
assert.equal(good.legs[0].api,null);
assert.equal(M.summarize(good).payout,null);
assert.equal(V.dateFields('20/12 22:00').date,'');
assert.equal(V.dateFields('20/12 22:00').datePart,'12-20');
assert.equal(V.dateFields('31/02/2026').date,'');
assert.equal(V.decode({...document,legs:[{...base,odds:'unknown',format:'decimal'}]}).legs[0].ticket.odds,'');
assert.equal(V.decode({...document,legs:[{...base,period:''}]}).legs[0].ticket.period,'');
// Synthetic AI result cannot be treated as API score or actual payout.
let only=V.merge(null,good);
assert(only.visionConflicts.length>0);
assert.equal(M.summarize(only).state,'review');
const local=M.parseTicket('Ticket No: TEST12345\nStake: 1000\nMatch: Alpha Town vs Beta Town\nLeague: Demo League\nMatch Date: 17/12/2026 20:00\nMarket: Asian Handicap\nSelection: Alpha Town +2.75\nOdds: -1.040 (ID)\nPeriod: Full time');
let merged=V.merge(local,good);assert.equal(merged.visionConflicts.length,0);assert.equal(M.original(merged.legs[0].ticket),'-1.040');
// Conflicting AI price never overrides OCR or allows settlement.
let conflicting=V.merge(local,V.decode({...document,legs:[{...base,odds:'-1.400'}]}));
assert(conflicting.visionConflicts.some(x=>x.includes('odds asli')));assert.equal(M.original(conflicting.legs[0].ticket),'-1.040');assert.equal(M.summarize(conflicting).state,'review');
// Simulate a final ESPN score using synthetic fixture; actual score is not model output.
merged.legs[0].api={fixture:{status:{short:'FT'}},score:{fulltime:{home:1,away:3}}};Object.assign(merged.legs[0],M.evaluateLeg(merged.legs[0]));
assert.equal(M.summarize(merged).label,'FULL WIN');assert.ok(Math.abs(M.summarize(merged).payout-1961.5384615)<.001);
// Regression from six-leg receipt with unreadable Torino selection, all odds read from text.
const teams=['Torino|Cagliari|home|2.03|20/12 22:00|ITALY SERIE A','AC Milan|Como|home|2.45|20/12 01:00|ITALY SERIE A','AS Roma|Juventus|away|3.56|20/12 03:45|ITALY SERIE A','Bristol City|Cardiff City|home|2.54|19/12 20:30|ENGLISH CHAMPIONSHIP','Frosinone|Lazio|away|2.24|19/12 01:30|ITALY SERIE A','West Bromwich Albion|Sheffield United|away|3.61|19/12 04:00|ENGLISH CHAMPIONSHIP'].map(s=>s.split('|'));
const raw='Ref No: PAR10000000001\nGame Type: Parlay\n'+teams.map(([h,a,sel,o,dt,league],i)=>league+'\n'+h+' vs '+a+'\n'+dt+'\nType: '+(i===0?'D2':'1X2')+' Odds: '+o+'\nBet '+(i===0?'[unreadable]':(sel==='home'?h:a)+' Win')+'\n@ '+o).join('\n')+'\nBet Amount: 211\nOdds: 363.665\nEst. /Payout: 76,733.32';
const par=M.parseTicket(raw);assert.equal(par.legs.length,6);assert.equal(par.legs[0].ticket.market,'');
const vision=V.decode({type:'parlay',ticketId:'PAR10000000001',stake:'211',totalOdds:'363.665',maxPayout:'76733.32',printedReturn:'',ticketStatus:'',legCount:6,legs:teams.map(([home,away,selection,odds,dateText,league])=>({home,away,selection,odds,dateText,league,market:'1x2',line:'',period:'FT',format:'decimal',live:false,baseline:'',rule:'period',printedScore:''}))});
const p=V.merge(par,vision);assert.equal(p.visionConflicts.length,0);assert.equal(p.legs[0].ticket.market,'1x2');assert.equal(p.legs[0].ticket.selection,'home');assert.deepEqual(p.legs.map(l=>Number(l.ticket.odds)),[2.03,2.45,3.56,2.54,2.24,3.61]);assert.equal(M.summarize(p).odds,363.665);assert.equal(M.summarize(p).max,76733.32);assert.equal(M.summarize(p).payout,null);assert(p.legs.every(l=>!l.ticket.date));
for(const l of p.legs){let home=l.ticket.selection==='home';l.api={fixture:{status:{short:'FT'}},score:{fulltime:{home:home?1:0,away:home?0:1}}};Object.assign(l,M.evaluateLeg(l));}
assert.equal(M.summarize(p).payout,76733.32);
p.legs[0].api.score.fulltime={home:0,away:1};Object.assign(p.legs[0],M.evaluateLeg(p.legs[0]));assert.equal(M.summarize(p).payout,0);

// V14: agent strip, printed ID + live baseline override impossible American odds,
// without claiming unlabeled money is a genuine settlement.
const strip=M.parseTicket('Real Avila OF (0.8\nHDP10000000001\nSPAIN CUP\nx 1,000 @ 1)\nReal Avila CF vs Real Madrid (0 - 1)\n+2.75 @ -1.040\nAgent 80% 1,000.00 1,000.00 5.00 1,005.00\n17/12 Result: 1-3\nID), Agent:');
const stripAI=V.decode({...document,ticketId:'HDP10000000001',maxPayout:'1005',printedReturn:'1005',legs:[{...base,home:'Real Avila CF',away:'Real Madrid',dateText:'17/12',league:'SPAIN CUP',format:'american',printedScore:'1:3'}]});
const sr=V.merge(strip,stripAI);assert.equal(sr.visionConflicts.length,0);assert.equal(sr.visionResolved.length,2);assert.equal(sr.legs[0].ticket.format,'indo');assert.equal(sr.printedPayout,undefined);assert.equal(sr.printedReturn,undefined);
sr.legs[0].api={fixture:{status:{short:'FT'}},score:{fulltime:{home:1,away:3}}};Object.assign(sr.legs[0],M.evaluateLeg(sr.legs[0]));assert.equal(M.summarize(sr).label,'FULL WIN');assert.ok(Math.abs(M.summarize(sr).payout-1961.53846)<.001);assert.equal(sr.stakeAssumed,true);
const changed=V.merge(strip,V.decode({...document,ticketId:'HDP10000000001',stake:'1050',legs:stripAI.legs.map(()=>({...base,home:'Real Avila CF',away:'Real Madrid',dateText:'17/12',league:'SPAIN CUP',format:'american'}))}));assert(changed.moneyConflicts.length);changed.legs[0].api=sr.legs[0].api;Object.assign(changed.legs[0],M.evaluateLeg(changed.legs[0]));assert.equal(M.summarize(changed).label,'FULL WIN');assert.equal(M.summarize(changed).payout,null);

// Missing model row and contradictory markets must not silently settle.
assert(V.merge(par,V.decode({...document,type:'parlay',legCount:2,legs:[base]})).visionConflicts.length);
assert.throws(()=>V.extractResponse({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'{}'}]}}]}));
assert.throws(()=>V.extractResponse({candidates:[{finishReason:'STOP',content:{parts:[{text:'invalid'}]}}]}));
(async()=>{
 let calls=0;const mock=async(url,options)=>{calls++;assert(url.endsWith('gemini-3.1-flash-lite:generateContent'));assert(!url.includes('fake-key'));assert.equal(options.headers['x-goog-api-key'],'fake-key');let b=JSON.parse(options.body);assert.equal(b.contents[0].parts[1].inlineData.mimeType,'image/png');assert.equal(b.generationConfig.responseMimeType,'application/json');return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(document)}]}}]})}};
 let r=await V.request({mime:'image/png',data:'AAAA'},{key:'fake-key',fetcher:mock});assert.equal(r.ticketId,'TEST12345');assert.equal(calls,1);
 for(const status of [400,401,403,404,429,500])await assert.rejects(V.request({mime:'image/png',data:'AAAA'},{key:'fake-key',fetcher:async()=>({ok:false,status})}),e=>e.status===status);
 await assert.rejects(V.request({mime:'image/png',data:'AAAA'},{fetcher:mock}),/API key/);assert.equal(calls,1);
 console.log('Vision tests passed: synthetic extraction, six-leg merge, no fabricated score, odds conflict, malformed response, one-call request, quota and credential rejection.');
})().catch(e=>{console.error(e);process.exitCode=1;});
