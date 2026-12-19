const assert=require('node:assert/strict'),fs=require('node:fs'),M=require('../dist/ticket-model'),V=require('../dist/vision');
const raw=fs.readFileSync(__dirname+'/fixtures/parlay-six-ocr.txt','utf8');
const local=M.parseTicket(raw);
assert.equal(local.legs.length,6);assert.equal(local.expectedLegs,6);assert(M.complete(local));
assert.deepEqual(local.legs.map(l=>l.ticket.selection),['home','home','away','home','away','away']);
assert.deepEqual(local.legs.map(l=>l.ticket.market),Array(6).fill('1x2'));
assert.equal(local.legs[5].ticket.away,'Sheffield United');
let names=[['Torino FC','Cagliari Calcio'],['Milan','Como 1907'],['Roma','Juventus FC'],['Bristol Cty','Cardiff City'],['Frosinone','SS Lazio'],['West Bromwich Albion','Sheffield United']];
const ai=local.legs.map((l,i)=>{let t=l.ticket;return {home:names[i][0],away:names[i][1],league:t.league,dateText:(i===1||i===2?'19/12':i===4||i===5?'18/12':t.datePart.split('-').reverse().join('/'))+' '+t.kickoff,market:'1x2',selection:t.selection,line:'',period:'FT',odds:String(t.odds),format:'decimal',live:false,baseline:'',rule:'period',printedScore:''};});
let response=V.decode({type:'parlay',ticketId:local.ticketId,stake:'211',totalOdds:'363.665',maxPayout:'76733.32',printedReturn:'',ticketStatus:'',legCount:6,legs:ai});
let merged=V.merge(local,response);
assert.equal(merged.visionConflicts.length,0);assert.equal(merged.visionRowIssues.length,0);
assert.equal(merged.legs.filter(l=>l.visionDateDisagreement).length,4);
assert.equal(M.summarize(merged).max,76733.32);assert.equal(M.summarize(merged).payout,null);
for(const l of merged.legs){let t=l.ticket;let utc=l.visionDateDisagreement?.ai||t.datePart;l.api={fixture:{date:'2026-'+utc+'T12:00:00Z',status:{short:'NS'}},score:{}};Object.assign(l,M.evaluateLeg(l));assert.equal(l.state,'pending');}
assert.equal(M.summarize(merged).state,'pending');
let conflicting=structuredClone(response);conflicting.legs[3].ticket.selection='away';
let c=V.merge(local,conflicting);assert.equal(c.visionConflicts.length,0);assert(c.legs[3].visionConflicts.length);
for(const l of c.legs){let t=l.ticket;let utc=l.visionDateDisagreement?.ai||t.datePart;l.api={fixture:{date:'2026-'+utc+'T12:00:00Z',status:{short:'NS'}},score:{}};Object.assign(l,M.evaluateLeg(l));}
assert.equal(c.legs[3].state,'review');assert.equal(c.legs[0].state,'pending');assert.equal(M.summarize(c).payout,null);
let malformed=structuredClone(response);malformed.legs[0].ticket.home='Unrelated club';let incomplete=structuredClone(local);incomplete.legs[0].ticket.market='';incomplete.legs[0].ticket.selection='';let m=V.merge(incomplete,malformed);assert(m.legs[0].visionConflicts.length);assert(!m.legs[1].visionConflicts?.length);
console.log('V15 anonymized regression fixture: six 1X2 picks, original payout, aliases, adjacent UTC date reconciliation, independent row conflicts passed (AI responses simulated).');
