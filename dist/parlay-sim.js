(function(root){
'use strict';
const E=typeof module==='object'?require('./engine'):root.Engine;
const M=typeof module==='object'?require('./ticket-model'):root.TicketModel;
const labels={win:'Full Win',lose:'Full Lose',draw:'Pertandingan seri',void:'Void / batal',push:'Push / modal kembali',halfwin:'Half Win',halflose:'Half Lose'};
function options(t){
 if(t.market==='1x2')return t.selection==='draw'?[['win','Pertandingan seri (Win)'],['lose','Tidak seri (Lose)'],['void',labels.void]]:[['win','Tim pilihan menang'],['lose','Tim pilihan kalah'],['draw','Pertandingan seri (Lose)'],['void',labels.void]];
 let a=[['win',labels.win],['lose',labels.lose]];
 if(['ah','ou'].includes(t.market)){
   let q=((Math.round(Number(t.line)*4)%4)+4)%4;
   if(q===0)a.push(['push',labels.push]);
   if(q===1||q===3){let hw=(q===1);if(t.market==='ou'&&t.selection==='over')hw=!hw;a.push([hw?'halfwin':'halflose',labels[hw?'halfwin':'halflose']]);}
 }
 return [...a,['void',labels.void]];
}
function inspect(r){
 const legs=r.legs||[],stake=M.positive(r.stake);
 if(r.type!=='parlay'||legs.length<2||legs.length!==Number(r.expectedLegs||legs.length))return {error:'Jumlah pilihan belum lengkap.'};
 if(r.visionConflicts?.length||r.moneyConflicts?.length||r.stakeAssumed||legs.some(l=>l.visionConflicts?.length))return {error:'Konfirmasi perbedaan OCR, AI atau nominal tiket terlebih dahulu.'};
 if(!stake)return {error:'Modal belum terbaca.'};
 let identities=new Set();
 for(const l of legs){
  const t=l.ticket,unread=M.missing(t).filter(s=>s!=='tanggal');
  if(unread.length)return {error:'Pilihan atau odds belum lengkap: '+unread.join(', ')+'.'};
  if(['ou','ah'].includes(t.market)&&(!Number.isFinite(+t.line)||Math.abs(+t.line*4-Math.round(+t.line*4))>1e-8||t.market==='ou'&&+t.line<0))return {error:'Garis handicap atau total gol belum valid.'};
  if(t.market==='cs'&&!/^\d+\s*:\s*\d+$/.test(t.line))return {error:'Pilihan correct score belum valid.'};
  const teams=[t.home,t.away].map(n=>n.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')).sort().join('|');
  const k=l.fixtureId?'id:'+l.fixtureId:'teams:'+teams;
  if(identities.has(k)||identities.has('teams:'+teams))return {error:'Pilihan pada pertandingan yang sama memerlukan aturan parlay khusus.'};
  identities.add(k);identities.add('teams:'+teams);
 }
 const decimals=legs.map(l=>E.decimal(l.ticket.odds,l.ticket.format));
 const product=decimals.reduce((a,b)=>a*b,1);
 if(!Number.isFinite(product))return {error:'Total odds tidak valid.'};
 const printed=M.positive(r.totalOdds);
 if(printed&&Math.abs(printed-product)>Math.max(.001,printed*.000005))return {error:'Total odds tercetak berbeda dari hasil perkalian odds tiap pilihan.'};
 const total=printed||product,expected=stake*total,payout=M.positive(r.maxPayout);
 if(payout&&Math.abs(payout-expected)>Math.max(.02,expected*.000005))return {error:'Bayaran maksimal tercetak berbeda dari modal × odds.'};
 return {stake,decimals,product,total,max:payout||expected};
}
function factor(d,state){return ({win:d,lose:0,draw:0,void:1,push:1,halfwin:(d+1)/2,halflose:.5})[state];}
function calculate(r,states){
 const p=inspect(r);if(p.error)return p;
 if(states.length!==p.decimals.length||states.some((s,i)=>!options(r.legs[i].ticket).some(o=>o[0]===s)))return {error:'Skenario tidak sesuai market tiket.'};
 let effective=p.decimals.reduce((n,d,i)=>n*factor(d,states[i]),1),allWin=states.every(s=>s==='win');
 if(allWin)effective=p.total;
 const payout=allWin?p.max:p.stake*effective,profit=payout-p.stake;
 const label=effective===0?'FULL LOSE':allWin?'FULL WIN':Math.abs(effective-1)<1e-9?'PUSH / VOID':effective>1?'PARTIAL WIN':'PARTIAL LOSE';
 return {...p,effective,payout,profit,label};
}
function scenarios(r){const p=inspect(r);if(p.error)return p;return {...p,rows:r.legs.map((l,i)=>{const states=r.legs.map(()=> 'win');states[i]='void';return {selection:M.pick(l.ticket),void:calculate(r,states)};})};}
const api={options,inspect,calculate,scenarios};if(typeof module==='object')module.exports=api;else root.ParlaySim=api;
})(globalThis);
