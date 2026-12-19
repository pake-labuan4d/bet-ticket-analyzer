(function(root){
const E=typeof module!=='undefined'?require('./engine.js'):root.Engine;
const pair=p=>p&&Number.isInteger(p.home)&&Number.isInteger(p.away)&&p.home>=0&&p.away>=0?[p.home,p.away]:null;
const eq=(a,b)=>!!(a&&b&&a[0]===b[0]&&a[1]===b[1]);
const sub=(a,b)=>a&&b&&a.every((x,i)=>x>=b[i])?a.map((x,i)=>x-b[i]):null;
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(fc|cd|cf|afc|sc|club|football club)\b/g,'').replace(/[^a-z0-9]/g,'');
function match(t,fixtures){if(!t.date||!norm(t.home)||!norm(t.away))return {matches:[],reason:'Lengkapi tanggal dan kedua tim.'};const day=fixtures.filter(f=>String(f.fixture?.date||'').slice(0,10)===t.date),h=norm(t.home),a=norm(t.away),keys=team=>[team?.name,...(team?.aliases||[])].map(norm).filter(Boolean),fold=x=>x.replace(/rn/g,'m');let matches=day.filter(f=>keys(f.teams?.home).includes(h)&&keys(f.teams?.away).includes(a));if(!matches.length){matches=day.filter(f=>{let fh=keys(f.teams?.home),fa=keys(f.teams?.away);return (fh.includes(h)&&fa.some(v=>fold(v)===fold(a)))||(fa.includes(a)&&fh.some(v=>fold(v)===fold(h)));});}if(!matches.length&&t.allowOCRMatch){const edit=(x,y)=>{if(Math.min(x.length,y.length)<5||Math.abs(x.length-y.length)>1)return false;let i=0,j=0,n=0;while(i<x.length&&j<y.length){if(x[i]===y[j]){i++;j++;}else{if(++n>1)return false;if(x.length>=y.length)i++;if(y.length>=x.length)j++;}}return n+(x.length-i)+(y.length-j)<=1;};matches=day.filter(f=>{let fh=keys(f.teams?.home),fa=keys(f.teams?.away);return (fh.includes(h)&&fa.some(v=>edit(v,a)))||(fa.includes(a)&&fh.some(v=>edit(v,h)));});}return {matches,reason:matches.length===1?'Cocok unik berdasarkan tanggal dan dua tim.':matches.length?'Lebih dari satu fixture cocok. Pilih ID manual.':'Tidak ada pasangan nama/tanggal yang persis cocok.'};}
function correction(t){t={...t};const notes=[];if(t.home)t.home=t.home.replace(/^[|\s]+|[|\s]+$/g,'');if(t.away)t.away=t.away.replace(/^[|\s]+|[|\s]+$/g,'');let d=E.decimal(t.odds,t.format),s=+t.stake,p=+t.maxPayout;if(!/half|lose|lost|won|win|void|push/i.test(t.ticketStatus||'')&&s>0&&p>s&&t.odds&&!t.format&&!d){let found=['decimal','indo','malay','hk','american'].map(f=>({f,d:E.decimal(t.odds,f)})).filter(x=>x.d&&Math.abs(x.d*s-p)<=Math.max(.02,p*.002));if(found.length&&found.every(x=>Math.abs(x.d-found[0].d)<1e-8)){if(found.length===1){t.format=found[0].f;notes.push('Format odds dikoreksi sesuai stake dan max payout.')}else{const raw=t.odds;t.rawOdds=raw;t.odds=Number(found[0].d.toFixed(8));t.format='decimal';notes.push('Odds asli '+raw+' dinormalisasi ke decimal karena beberapa format memberi payout identik.')}}else notes.push('Payout tidak konsisten; angka perlu diperiksa.');}return {ticket:t,notes};}
function parseLegs(raw){const main=String(raw||'').split('---OCR VALUE COLUMN---')[0];let lines=main.split(/\r?\n/);let indexes=lines.map((l,i)=>/\s*-vs-\s*|\s+vs\.?\s+/i.test(l)?i:-1).filter(i=>i>=0);if(indexes.length<=1){const r=correction(E.parse(raw));return r.ticket.home&&r.ticket.away?[r.ticket]:[];}let result=[];let start=0;for(let n=0;n<indexes.length;n++){let i=indexes[n],end=n===indexes.length-1?lines.length:Math.min(indexes[n+1],i+5);let after=lines.slice(i+1,end);let oddsAt=after.findIndex(l=>/^\s*Odds\b/i.test(l));if(oddsAt>=0)end=i+oddsAt+2;let t=correction(E.parse(lines.slice(start,end).join('\n'))).ticket;if(t.home&&t.away){if(!t.date)t.date=main.match(/\b20\d\d-\d\d-\d\d\b/)?.[0]||'';result.push(t);}start=end;}return result;}
function periodScore(f,p){
 const st=f.fixture?.status?.short||'',elapsed=f.fixture?.status?.elapsed, sc=f.score||{}, ht=pair(sc.halftime), ft=pair(sc.fulltime), ext=pair(sc.extratime), total=pair(f.goals), final=['FT','AET','PEN'].includes(st), after90=['ET','BT','P','AET','PEN'].includes(st);
 const pending=(reason,score=null)=>({status:'pending',score,reason});
 const done=(score,reason)=>score?{status:'final',score,reason}:pending('Score periode tidak tersedia.');
 if(p==='PEN'){const pen=pair(sc.penalty);return st==='PEN'?done(pen,'Skor adu penalti dari API'):pending(st==='P'?'Adu penalti masih berlangsung.':'Adu penalti belum terverifikasi.',st==='P'?pen:null);}
 if(p==='HT')return (final||['HT','2H','ET','BT','P'].includes(st))?done(ht,'Halftime API'):pending('Babak pertama belum selesai.',st==='1H'?total:null);
 if(p==='FT')return final||after90?done(ft,'Skor 90 menit dari API'):pending('Waktu normal belum selesai.',total);
 if(p==='2H')return final||after90?done(sub(ft,ht),'Fulltime dikurangi halftime'):pending('Babak kedua belum selesai.',st==='2H'?sub(total,ht):null);
 if(!['ET','ET1','ET2'].includes(p))return pending('Periode tidak dikenal.');
 if(st==='FT')return pending('Laga berakhir tanpa Extra Time. Void hanya sesuai aturan bandar.');
 if(!after90)return pending('Extra Time belum dimulai.');
 if(!ft||!Array.isArray(f.events))return pending('Score 90 menit atau kronologi gol tidak tersedia.');
 const groups=[[0,0],[0,0],[0,0]];let bad=false;
 for(const event of f.events){
  if(event.type==='Var'&&/goal cancel/i.test(event.detail||'')){bad=true;continue;}
  if(event.type!=='Goal'||/missed/i.test(event.detail||''))continue;
  const min=event.time?.elapsed,team=event.team?.id,side=team===f.teams?.home?.id?0:team===f.teams?.away?.id?1:-1;
  if(!Number.isInteger(min)||side<0){bad=true;continue;}
  if(min<=90)groups[0][side]++;else if(min<=105)groups[1][side]++;else if(min<=120)groups[2][side]++;
 }
 if(bad||!eq(groups[0],ft))return pending('Kronologi gol tidak konsisten dengan skor 90 menit.');
 let et=add(groups[1],groups[2]), cumulative=add(ft,et);
 if(final||st==='P'){if(!ext||!(eq(ext,cumulative)||eq(ext,et)))return pending('Kronologi Extra Time tidak cocok dengan skor ET API.');if(st==='AET'&&total&&!eq(total,cumulative))return pending('Skor akhir tidak cocok dengan kronologi.');}
 else if(!total||!eq(total,cumulative))return pending('Kronologi live belum konsisten dengan skor saat ini.');
 let score=p==='ET'?et:p==='ET1'?groups[1]:groups[2];
 if(final||st==='P'||(p==='ET1'&&st==='ET'&&elapsed>105))return done(score,'Kronologi gol direkonsiliasi dengan skor 90 menit dan skor ET; penalti shootout tidak dihitung.');
 return pending('Extra Time masih berlangsung.',score);
}
function factor(t,h,a,status){return E.calc({...t,stake:1},h,a,status);}
function parlay(legs,stake){if(legs.length<2)throw Error('Parlay membutuhkan minimal dua leg.');const s=Number(stake);if(!Number.isFinite(s)||s<=0)throw Error('Stake parlay harus lebih dari 0.');let product=1,missing=0,dec=1;let loss=false,allVoid=true;for(const l of legs){let d=E.decimal(l.ticket.odds,l.ticket.format);if(!d)throw Error('Odds leg belum valid.');dec*=d;if(!l.result){missing++;continue;}if(l.result.payout===0)loss=true;if(l.result.payout!==1)allVoid=false;product*=l.result.payout;}return {max:s*dec,decimal:dec,payout:loss?0:missing?null:s*product,profit:loss?-s:missing?null:s*(product-1),label:loss?'LOSE':missing?'PENDING':allVoid?'PUSH / VOID':product>1?'WIN / PARTIAL':product<1?'PARTIAL LOSE':'PUSH',missing};}
const api={pair,eq,norm,match,correction,parseLegs,periodScore,factor,parlay};if(typeof module!=='undefined')module.exports=api;else root.Advanced=api;
})(globalThis);
