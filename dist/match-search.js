(function(root){
'use strict';
const clean=(s,n=120)=>typeof s==='string'?s.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,n):'';
function fields(t){return {home:clean(t.home),away:clean(t.away),league:clean(t.league),date:clean(t.date,10),time:clean(t.kickoff,10)};}
async function searchPublic(tickets,{proxy,token,fetcher=globalThis.fetch}={}){
 if(!proxy||!token)throw Error('Pencarian gabungan sementara belum tersedia.');
 const matches=tickets.map(fields),res=await fetcher(new URL('/api/search',proxy).href,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({matches,token}),signal:AbortSignal.timeout(120000),credentials:'omit',cache:'no-store'});
 if(!res.ok)throw Error(res.status===429?'Batas layanan tercapai. Coba lagi nanti.':res.status===403?'Verifikasi keamanan gagal.':'Pencarian gabungan belum tersedia (HTTP '+res.status+').');
 const data=await res.json();if(!Array.isArray(data.results)||data.results.length!==matches.length)throw Error('Respons pencarian belum valid.');
 return data.results;
}
const api={fields,searchPublic};if(typeof module==='object')module.exports=api;else root.MatchSearch=api;
})(globalThis);
