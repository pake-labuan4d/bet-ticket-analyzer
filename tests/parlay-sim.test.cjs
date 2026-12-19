const assert=require('node:assert/strict'),fs=require('node:fs'),M=require('../dist/ticket-model'),P=require('../dist/parlay-sim');
const r=M.parseTicket(fs.readFileSync(__dirname+'/fixtures/parlay-six-ocr.txt','utf8'));
const win=Array(6).fill('win'),base=P.calculate(r,win);
assert.equal(base.payout,76733.32);assert.equal(base.effective,363.665);
const expected=[37799.62,31319.69,21554.28,30209.94,34255.91,21255.74];
for(let i=0;i<6;i++){
 for(const state of ['lose','draw','void']){
 const a=[...win];a[i]=state;const calc=P.calculate(r,a);
 assert.equal(Number(calc.payout.toFixed(2)),state==='void'?expected[i]:0);
 if(state!=='void')assert.equal(calc.profit,-211);
 }
}
assert.equal(P.calculate(r,Array(6).fill('void')).payout,211);
assert.equal(P.calculate(r,['halfwin',...win.slice(1)]).error,'Skenario tidak sesuai market tiket.');
let asian=structuredClone(r);asian.totalOdds=null;asian.maxPayout=null;asian.legs[0].ticket.market='ah';asian.legs[0].ticket.line='-0.25';
assert(P.options(asian.legs[0].ticket).some(x=>x[0]==='halflose'));
let half=P.calculate(asian,['halflose',...win.slice(1)]);assert.equal(Number(half.payout.toFixed(2)),18899.81);
asian.legs[0].ticket.line='+0.25';assert(P.options(asian.legs[0].ticket).some(x=>x[0]==='halfwin'));
assert.equal(Number(P.calculate(asian,['halfwin',...win.slice(1)]).payout.toFixed(2)),57266.43);
let draw=structuredClone(r);draw.legs[0].ticket.selection='draw';assert.equal(P.options(draw.legs[0].ticket)[0][1],'Pertandingan seri (Win)');
let error=structuredClone(r);error.totalOdds=999;assert(P.inspect(error).error);error=structuredClone(r);error.legs[0].visionConflicts=['Odds conflict'];assert(P.inspect(error).error);
error=structuredClone(r);error.legs.pop();assert(P.inspect(error).error);
assert.equal(M.summarize(r).payout,null); // Simulations never mutate actual settlement
console.log('V16 scenario tests: six individual losses, draws, voids, all-win printed payout, Asian quarter lines, conflicts and untouched settlement passed.');
