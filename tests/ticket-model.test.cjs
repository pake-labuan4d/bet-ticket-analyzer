const assert=require('node:assert/strict'),M=require('../dist/ticket-model');
let r=M.parseTicket('Parlay\n2026-12-18\nOver 2.5\nGreen FC -vs- Blue FC\nOdds 1.90 (E)\nUnder 3.5\nRed FC -vs- Yellow FC\nOdds 1.80 (E)\nStake 100000\nMax Payout 342000');
assert.equal(r.type,'parlay');assert.equal(r.legs.length,2);assert.equal(M.summarize(r).odds,3.42);
for(const [i,l] of r.legs.entries()){l.fixtureId=String(i);l.api={fixture:{status:{short:'FT'}},goals:{home:2,away:1},score:{fulltime:{home:2,away:1}}};Object.assign(l,M.evaluateLeg(l));}
assert.equal(M.summarize(r).state,'win');assert.equal(M.summarize(r).payout,342000);
r.legs.pop();assert.equal(M.summarize(r).state,'review');
console.log('Simplified ticket grouping and settlement tests passed');
for(const [line,odds,printed,status,payout] of [['-0.50','1.53','0','Lose',0],['-0.25','1.51','5000','Half Lose',5000]]){
 const raw='2026-12-17\nFC Andorra@Live '+line+' @1:1\nHandicap\nSPAIN CUP\nFC Andorra -vs- CD Tenerife [1:0][1:1]\nOdds '+odds+' (I)\nStake 10000.000000\nActual Stake 10000.000000\nMax Payout '+printed+'.000000\nWin/Loss '+printed+'.000000\nStatus '+status;
 for(const unsettled of [false,true]){
 const t=M.parseTicket(unsettled?raw.replace(/Status .*$/,'Status Running').replace(/Max Payout .*\n/,'Max Payout 0.000000\n'):raw),l=t.legs[0];
 assert.equal(l.rule,'baseline');assert.equal(l.ticket.format,'indo');assert.equal(t.stake,10000);
 l.api={fixture:{status:{short:'PEN'}},goals:{home:1,away:1},score:{fulltime:{home:1,away:1},penalty:{home:1,away:3}}};
 Object.assign(l,M.evaluateLeg(l));const out=M.summarize(t);assert.equal(out.payout,payout);assert.equal(out.profit,payout-10000);assert.equal(out.label,line==='-0.50'?'FULL LOSE':'HALF LOSE');assert.equal(out.odds,1+Number(odds));
 l.ticket.format='';Object.assign(l,M.evaluateLeg(l));assert.equal(M.summarize(t).payout,payout);
 }}
console.log('Live baseline and half-loss tests passed with and without printed settlement');
// Cropped ticket without the Win/Loss or Status rows.
{
 const t=M.parseTicket('123456789\nFootball\n2026-12-17 03:28:30 (GMT-4)\nSporting Gijon@Live -0.50 @1:0\nHandicap\nSPAIN CUP\nCadiz CF -vs- Sporting Gijon [1:0][1:1]\nOdds 2.17 (I)\nStake 10000.000000\nActual Stake 10000.000000\nMax Payout 31700.000000'),l=t.legs[0];
 l.api={fixture:{status:{short:'AET'}},goals:{home:2,away:4},score:{fulltime:{home:1,away:1},extratime:{home:2,away:4}}};
 Object.assign(l,M.evaluateLeg(l));const out=M.summarize(t);assert.equal(l.ticket.format,'indo');assert.equal(out.label,'FULL WIN');assert.equal(out.odds,3.17);assert.equal(out.payout,31700);assert.equal(out.profit,21700);
}
// Grid detection must accept a partial screenshot with visible Odds/Stake/Actual/Max rows.
{
 const {grid}=require('../dist/table-ocr.js'),w=459,h=307,d=new Uint8ClampedArray(w*h*4).fill(255);
 const black=(x,y)=>{let i=(y*w+x)*4;d[i]=d[i+1]=d[i+2]=0;};
 for(let y=15;y<=302;y++)for(const x of [3,107,395])black(x,y);
 for(const y of [15,88,184,214,243,273,302])for(let x=3;x<=395;x++)black(x,y);
 const found=grid({width:w,height:h,getContext:()=>({getImageData:()=>({data:d})})});assert.equal(found.ys.length,7);
}
console.log('Cropped-ticket geometry and full-win tests passed');
// OCR may miss "(I)" but the printed stake/payout can establish an equivalent decimal.
{
 let t=M.parseTicket('2026-12-17\nSporting Gijon@Live -0.50 @1:0\nHandicap\nCadiz CF -vs- Sporting Gijon [1:0][1:1]\nOdds 2.17\nStake 10000.000000\nActual Stake 10000.000000\nMax Payout 31700.000000');
 assert.equal(t.legs[0].ticket.rawOdds,'2.17');assert.equal(M.summarize(t).odds,3.17);
}
// Multi-leg receipt with day/month only, wrapped team name, OCR variant "Ber" and numbered league.
{
 const receipt=`Ref No: PAR123456789
 Date/Time: 16/12 11:49:50 am
 GameType: Parlay
 ITALY SERIE A
 Torino vs Cagliari
 20/12 22:00
 Result: -
 Type: 1X2 Odds: 2.03
 Bet Torino Win
 @ 2.030
 ITALY SERIE A
 AC Milan vs Como
 20/12 01:00
 Result: -
 Type: 1X2 Odds: 2.45
 Bet AC Milan Win
 @ 2.450
 ITALY SERIE A
 AS Rorna vs Juventus
 20/12 03:45
 Result: -
 Type: 1X2 Odds: 3.56
 Ber Juventus Win
 @ 3.560
 4 | ENGLISH CHAMPIONSHIP
 Bristol City vs Cardiff City
 19/12 20:30
 Result: -
 Type: 1X2 Odds: 2.54
 Bet Bristol City Win
 @ 2.540
 ITALY SERIE A
 Frosinone vs Lazio
 19/12 01:30
 Result: -
 Type: 1X2 Odds: 2.24
 Bet Lazio Win
 @ 2.240
 ENGLISH CHAMPIONSHIP
 West Bromwich Albion vs Sheffield
 United
 19/12 04:00
 Result: -
 Type: 1X2 Odds: 3.61
 Bet Sheffield United Win
 @ 3.610
 Bet Amount: 211.00
 Odds: 363.665
 Est. /Payout: 76,733.32`;
 let r=M.parseTicket(receipt);assert.equal(r.legs.length,6);assert.deepEqual(r.legs.map(l=>l.ticket.selection),['home','home','away','home','away','away']);assert.equal(r.legs[5].ticket.away,'Sheffield United');assert.equal(r.legs[3].ticket.league,'ENGLISH CHAMPIONSHIP');assert(r.legs.every(l=>!l.ticket.date));let out=M.summarize(r);assert.equal(out.odds,363.665);assert.equal(out.max,76733.32);assert.equal(out.payout,null);
 for(let l of r.legs){let home=l.ticket.selection==='home';l.api={fixture:{status:{short:'FT'}},score:{fulltime:{home:home?1:0,away:home?0:1}},goals:{home:home?1:0,away:home?0:1}};Object.assign(l,M.evaluateLeg(l));}
 assert.equal(M.summarize(r).payout,76733.32);
 r.legs[1].api.score.fulltime={home:0,away:1};Object.assign(r.legs[1],M.evaluateLeg(r.legs[1]));assert.equal(M.summarize(r).payout,0);
}
console.log('Receipt parlay tests passed');
// Anonymized horizontal agent row: correct a unique OCR club suffix, keep printed score separate.
{
 const raw='Real Avila OF (0.8\nHDP10000000001\nSPAIN CUP\nx 1,000 @ 1)\nReal Avila CF vs Real Madrid (0 - 1)\n+2.75 @ -1.040\nAgent 80% 1,000.00 1,000.00 5.00 1,005.00\n17/12 Result: 1-3\nID), Agent:';
 const r=M.parseTicket(raw),l=r.legs[0],t=l.ticket;
 assert.equal(r.layout,'strip');assert.equal(r.stake,1000);assert.equal(r.stakeAssumed,true);assert.equal(t.selection,'home');assert.equal(t.line,'+2.75');assert.equal(M.pick(t),'Real Avila CF +2.75');assert.equal(t.format,'indo');assert.deepEqual(t.printedScore,[1,3]);assert.equal(t.date,'');assert.equal(t.datePart,'12-17');
 const x=M.printedEstimate(r);assert.equal(x.label,'FULL WIN');assert.ok(Math.abs(x.payout-1961.53846)<.001);assert.equal(M.summarize(r).payout,null);
 const pending=M.parseTicket(raw.replace('Result: 1-3','Result: -'));assert.equal(pending.layout,'strip');assert.equal(pending.legs[0].ticket.printedScore,null);assert.equal(M.printedEstimate(pending),null);
 const ambiguous=M.parseTicket(raw.replace('+2.75','+1.50'));assert.equal(M.printedEstimate(ambiguous),null);
 const unknown=M.parseTicket(raw.replace('Real Avila OF (0.8','Unknown Team (0.8'));assert.equal(unknown.legs[0].ticket.selection,'');assert.equal(M.printedEstimate(unknown),null);
}
console.log('Horizontal agent row OCR and conditional settlement tests passed');
// Layout variations: combined row, missing reference, Type OCR corruption and Bet label omitted.
{
 const row='Team Alpha (0.8\nHDP123456789 SPAIN CUP x 1,000 @ 1)\n18/12 4:28:57 am Team Alpha vs Team Beta (0 - 1) +2.75 @ -1.040 Agent 80% 1,000.00\n17/12 Result: 1-3 (ID), Agent:';
 for(const text of [row,row.replace('HDP123456789','???')]){
  const r=M.parseTicket(text),t=r.legs[0].ticket;assert.equal(r.layout,'strip');assert.equal(t.market,'ah');assert.equal(t.home,'Team Alpha');assert.equal(t.away,'Team Beta');assert.equal(t.selection,'home');assert.equal(t.odds,'-1.040');assert.equal(r.stake,1000);assert.equal(M.complete(r),true);
 }
 const ou=M.parseTicket('O/U123456789\nSPAIN CUP\nTeam Alpha vs Team Beta (0-0)\nOver 2.5 @ -1.040\nx 1,000 @ 1\n17/12 Result: -\n(ID), Agent:');assert.equal(ou.legs[0].ticket.market,'ou');assert.equal(ou.legs[0].ticket.selection,'over');assert.equal(ou.legs[0].ticket.odds,'-1.040');assert.equal(ou.legs[0].ticket.line,'2.5');
 const p='GameType: Parlay\nITALY SERIE A\nTeam Alpha vs Team Beta\n20/12 22:00\nType: 1X2 Odds: 2.03\nBet Team Alpha Win\n@ 2.030\nENGLISH CHAMPIONSHIP\nTeam Gamma vs Team Delta\n19/12 20:30\nType: D2 Odds: 2.54\nTeam Delta Win\n@ 2.540\nBet Amount: 100';
 let r=M.parseTicket(p);assert.equal(r.legs.length,2);assert.equal(r.legs[1].ticket.market,'1x2');assert.equal(r.legs[1].ticket.selection,'away');
 assert.equal(M.bestRead([{text:'Team Alpha vs Team Beta',confidence:99},{text:p,confidence:70}]).record.legs.length,2);
}
console.log('Cross-layout OCR evidence ranking and market recognition tests passed');
// Parlay card displays the settlement before compact match details for each outcome.
{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const script=fs.readFileSync(path.join(__dirname,'../dist/simple.js'),'utf8').split('const empty=')[0];
 const ctx={ParlaySim:require('../dist/parlay-sim.js'),TicketVision:require('../dist/vision.js'),TicketModel:M,Engine:require('../dist/engine.js'),Advanced:require('../dist/advanced-engine.js')};
 vm.createContext(ctx);vm.runInContext(script+'\nthis.renderCard=card;',ctx);
 const leg=(i,goals,status='FT')=>({ticket:{home:'Home '+i,away:'Away '+i,date:'2026-12-17',market:'ah',selection:'home',line:'0',period:'FT',odds:2,format:'decimal'},rule:'period',api:{fixture:{status:{short:status}},goals:{home:goals[0],away:goals[1]},score:{fulltime:{home:goals[0],away:goals[1]}}}});
 for(const [legs,expected,payout,net] of [
 [[leg(1,[2,0]),leg(2,[2,0])],'Menang penuh','400','+300'],
 [[leg(1,[0,2]),leg(2,[0,0],'NS')],'Kalah penuh','0','−100'],
 [[leg(1,[0,0]),leg(2,[1,1])],'Modal kembali','100','0'],
 [[leg(1,[2,0]),leg(2,[0,0])],'Menang sebagian','200','+100'],
 [[leg(1,[2,0]),leg(2,[0,0],'NS')],'Menunggu hasil','Belum dihitung','Belum dihitung']
 ]){
   let html=ctx.renderCard({id:'test',type:'parlay',expectedLegs:2,stake:100,legs});
   assert(html.includes(expected));assert(html.indexOf('Ringkasan tiket parlay')<html.indexOf('Detail pertandingan'));
   assert(html.includes('<strong>'+payout+'</strong>'));assert(html.includes('>'+net+'</strong>'));
   assert(html.includes('Penjelasan tiket parlay'));assert(html.includes('Simulasi hasil setiap pertandingan'));assert(html.includes('compact-details'));assert(html.includes('Total odds'));assert(html.includes('Bayaran jika semua menang'));
 }
}
console.log('Parlay summary presentation verified for win, lose, push, partial and pending');
// Complementary OCR passes with damaged 1X2, missing decimal point, and wrapped club names.
{
 const header='Game Type: Parlay\n';
 const a=header+'ITALY SERIE A\nTeam Alpha vs Team Beta\n20/12 22200\nType: D2 Odds: 2.45\nBet: Team Alpha Wln\n@ 2450\nENGLISH CHAMPIONSHIP\nTown City vs Long Club\n19/12 04.00\nType: IX2 Odds: 2.24\nBet Long Club Win\n@ 2240\nBet Amount: 100\nOdds: 5.488';
 const r=M.bestRead([{text:a,confidence:75}]).record;assert.equal(r.legs.length,2);assert.equal(r.legs[0].ticket.selection,'home');assert.equal(r.legs[0].ticket.market,'1x2');assert.equal(r.legs[0].ticket.odds,2.45);assert.equal(r.legs[0].ticket.datePart,'12-20');assert.equal(r.legs[1].ticket.selection,'away');assert(M.complete(r));
 const b=a.replace('Bet: Team Alpha Wln','Bet: [unreadable]').replace('Type: D2 Odds: 2.45','Type: D2 Odds: 2.45');
 const c=a.replace('Bet Long Club Win','Bet [unreadable]').replace('Type: IX2 Odds: 2.24','Type: DX Odds: 2.24');
 let merged=M.bestRead([{text:b,confidence:90},{text:c,confidence:90}]).record;assert.equal(merged.legs[0].ticket.selection,'home');assert.equal(merged.legs[1].ticket.selection,'away');assert(M.complete(merged));
}
console.log('Damaged receipt and complementary OCR recovery tests passed');

// A real degraded OCR pass must not show a fantasy payout from malformed whole-number odds.
{
 const raw='Ref No: PAR10000000001\nGame Type: Parlay\nITALY SERIE A\nTorino vs Cagliari\n20/12 22:00\nType: D2 Odds: 2.03\nBet Torino Win\n6 2030\nITALY SERIE A\nAC Milan vs Como\n20/12 01:00\nType DQ Odds: 245\nBet AC Milan Win\nS 2450\nITALY SERIE A\nAS Roma vs Juventus\n20/12 02:45\nType: DQ Odds: 3.56\nSet Juventus Win\n& 3560\nENGLISH CHAMPIONSHIP\nBristol Ory vs Cardiff Gry\n29/12 20:30\nType: D2 Odds 24\nSee Bristol Cry Win\nITALY SERIE A\nFrosinone vs Lario\n19/12 05:30\nOdds: 2.24\nBet Lazio Win\nENGLISH CHAMPIONSHIP\nWest Bromwich Albion vs Sheffield United\n19/12 04:00\nType: 1X2 Odds: 3461\nBet Sheffield United Win\n& 3610\nBet Amount: 211.00\nOdds: 363.665\nEst. /Payout: 76,733.32';
 const rec=require('../dist/ticket-model.js').bestRead([{text:raw}]).record;
 const summary=require('../dist/ticket-model.js').summarize(rec);
 require('node:assert/strict').equal(rec.legs[1].ticket.odds,2.45);
 require('node:assert/strict').equal(rec.legs[2].ticket.selection,'away');
 require('node:assert/strict').equal(summary.odds,363.665);
 require('node:assert/strict').equal(summary.max,76733.32);
 require('node:assert/strict').equal(summary.payout,null);
}

// V12: layout independent fields and original price are preserved.
{
 const raw='Ticket No: HDP123456789\nOdds: -1.040 (ID)\nStake: 1000\nMarket: Asian Handicap\nSelection: Real Avila CF +2.75\nLeague: SPAIN CUP\nKickoff: 17/12/2026 21:00\nMatch: Real Avila CF vs Real Madrid\nPeriod: 90 minutes\nMax Payout: 1005.00';
 const r=M.parseTicket(raw,'single'),t=r.legs[0].ticket;
 assert.equal(r.ticketId,'HDP123456789');assert.equal(t.home,'Real Avila CF');assert.equal(t.date,'2026-12-17');assert.equal(t.kickoff,'21:00');assert.equal(t.selection,'home');assert.equal(t.line,'+2.75');assert.equal(M.original(t),'-1.040');assert.equal(t.format,'indo');
 assert.equal(r.stake,1000);assert.equal(r.printedPayout,1005);
 assert.ok(Math.abs(M.summarize(r).max-1961.5384615)<.001);
 r.legs[0].api={fixture:{status:{short:'FT'}},score:{fulltime:{home:1,away:3}},goals:{home:1,away:3}};
 Object.assign(r.legs[0],M.evaluateLeg(r.legs[0]));assert.equal(M.summarize(r).label,'FULL WIN');
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const script=fs.readFileSync(path.join(__dirname,'../dist/simple.js'),'utf8').split('const empty=')[0];
 const ctx={ParlaySim:require('../dist/parlay-sim.js'),TicketVision:require('../dist/vision.js'),TicketModel:M,Engine:require('../dist/engine.js'),Advanced:require('../dist/advanced-engine.js')};vm.createContext(ctx);vm.runInContext(script+'\nthis.renderCard=card;',ctx);
 const html=ctx.renderCard({...r,id:'original-price'});
 assert(html.includes('-1.040 INDO'));assert(html.includes('Konversi desimal: 1.9615'));assert(!html.includes('Total odds'));assert(html.includes('Max payout tercetak'));assert(html.includes('1.005'));
}
{
 const a=M.parseTicket('Ref No: ABCD12345\nPick: Away\nOdds Format: Indo\nOdds: -1.04\nMarket: 1X2\nHome Team: Club Alpha\nAway Team: Club Beta\nLeague: ITALY SERIE A\nMatch Date: 2026-12-18\nPeriod: Penalty Shootout\nStake: 100','auto'),l=a.legs[0];
 assert.equal(l.ticket.selection,'away');assert.equal(l.ticket.period,'PEN');
 l.api={fixture:{status:{short:'PEN'}},score:{fulltime:{home:1,away:1},penalty:{home:3,away:4}},goals:{home:1,away:1}};
 Object.assign(l,M.evaluateLeg(l));assert.equal(M.summarize(a).label,'FULL WIN');
 l.ticket.period='FT';Object.assign(l,M.evaluateLeg(l));assert.equal(M.summarize(a).label,'FULL LOSE');
 const b=M.parseTicket('Ticket No: 123456789\nMarket: O/U\nPick: Under 2.25\nOdds: 1.92 (DEC)\nHome Team: Club Alpha\nAway Team: Club Beta\nMatch Date: 20/12/2026 19:30\nPeriod: First Half\nStake: 100');
 assert.equal(b.legs[0].ticket.period,'HT');assert.equal(b.legs[0].ticket.line,'2.25');assert.equal(b.legs[0].ticket.selection,'under');
}
{
 const mixed=M.parseTicket('Game Type: Parlay\nITALY SERIE A\nTeam Alpha vs Team Beta\n20/12/2026 22:00\nType: 1X2 Odds: -1.04 (I)\nBet Team Alpha Win\nENGLISH CHAMPIONSHIP\nTeam Gamma vs Team Delta\n19/12/2026 20:30\nType: 1X2 Odds: 1.2 (I)\nBet Team Delta Win\nBet Amount: 100','parlay');
 assert.equal(mixed.legs.length,2);assert.equal(M.original(mixed.legs[0].ticket),'-1.04');assert.equal(M.original(mixed.legs[1].ticket),'1.2');assert.equal(mixed.legs[1].ticket.format,'indo');
 assert.ok(Math.abs(M.summarize(mixed).odds-4.315384615)<.001);
}
console.log('V12 shuffled fields, original odds, penalty isolation, and mixed-format parlay passed');
{
 const receipt='Game Type: Parlay\nITALY SERIE A\nAlpha City vs Beta Town\n20/12 22:00\nType: D2 Odds: 2.03\nBet Alpha City\n@ 2.030\nITALY SERIE A\nDelta Town vs Gamma City\n20/12 23:00\nType: 1X2 Odds: 2.45\nBet Gamma City Win\n@ 2.450\nBet Amount: 211';
 const r=M.parseTicket(receipt);
 assert.equal(r.legs[0].ticket.market,'1x2');
 assert.equal(r.legs[0].ticket.selection,'home');
 assert.equal(r.legs[0].ticket.odds,2.03);
 assert.equal(r.legs[1].ticket.selection,'away');
}
