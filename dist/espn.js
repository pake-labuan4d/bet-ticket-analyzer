/* ESPN public scoreboard adapter. No key, no scraping credentials; undocumented feed may change. */
(function(root){
const BASE='https://site.api.espn.com/apis/site/v2/sports/soccer/';
const num=x=>x!==null&&x!==''&&x!==undefined&&/^\d+$/.test(String(x))?Number(x):null;
const scoreObj=(h,a)=>Number.isInteger(h)&&Number.isInteger(a)?{home:h,away:a}:null;
const sum=(x,y)=>[x[0]+y[0],x[1]+y[1]];
const equal=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
function status(s){
 const n=s?.type?.name||'',state=s?.type?.state||'',p=s?.period,elapsed=Number(String(s?.displayClock||'').match(/^\d+/)?.[0])||null;
 let short='NS';
 if(/FINAL_PEN|FINAL.*SHOOTOUT/.test(n))short='PEN';
 else if(/FINAL.*(AET|EXTRA|ET)|STATUS_FINAL_OT/.test(n))short='AET';
 else if(n==='STATUS_FINAL'||(state==='post'&&s?.type?.completed&&p<3))short='FT';
 else if(/POSTPONED/.test(n))short='PST';
 else if(/CANCEL/.test(n))short='CANC';
 else if(/SUSPEND|ABANDON/.test(n))short='ABD';
 else if(/SHOOTOUT|PENALTY_SHOOTOUT/.test(n)||p===5&&state==='in')short='P';
 else if(/HALFTIME/.test(n))short=p>=3?'BT':'HT';
 else if(state==='in'){short=p===3||p===4||/EXTRA_TIME/.test(n)?'ET':p===2?'2H':p===1?'1H':'LIVE';}
 else if(state==='post')short='UNKNOWN';
 return {short,elapsed,description:s?.type?.description||n,display:s?.displayClock||'',completed:['FT','AET','PEN'].includes(short)};
}
function adapt(e,league=null,keyEvents=null){
 const c=e?.competitions?.[0];if(!c)return null;const h=c.competitors?.find(x=>x.homeAway==='home'),a=c.competitors?.find(x=>x.homeAway==='away');if(!h?.team?.id||!a?.team?.id)return null;
 const st=status({...c.status,...e.status,type:e.status?.type||c.status?.type});const hs=num(h.score),as=num(a.score),total=scoreObj(hs,as);const homeId=Number(h.team.id),awayId=Number(a.team.id);
 const raw=Array.isArray(keyEvents)&&keyEvents.length?keyEvents:c.details;const groups=[[0,0],[0,0],[0,0],[0,0]],events=[];let bad=false;
 if(Array.isArray(raw))for(const d of raw){
  if(d.shootout===true||d.period?.number===5)continue;
  if(!d.scoringPlay)continue;
  if(d.scoreValue!==undefined&&Number(d.scoreValue)!==1){bad=true;continue;}
  let minute=Number(String(d.clock?.displayValue||'').match(/^\d+/)?.[0]);let period=d.period?.number;
  if(!Number.isFinite(minute)||minute<1||minute>120){bad=true;continue;}
  if(period===1)minute=Math.min(minute,45);if(period===2)minute=Math.max(46,Math.min(minute,90));if(period===3)minute=Math.max(91,Math.min(minute,105));if(period===4)minute=Math.max(106,Math.min(minute,120));
  let team=Number(d.team?.id),side=team===homeId?0:team===awayId?1:-1;if(side<0){bad=true;continue;}
  let g=minute<=45?0:minute<=90?1:minute<=105?2:3;groups[g][side]++;
  events.push({type:'Goal',detail:d.type?.text||'Goal',time:{elapsed:minute,extra:Number(String(d.clock?.displayValue||'').match(/\+\s*(\d+)/)?.[1])||null},team:{id:team,name:side===0?h.team.displayName:a.team.displayName},player:{name:d.athletesInvolved?.[0]?.displayName||''}});
 }
 const n90=sum(groups[0],groups[1]),extra=sum(groups[2],groups[3]),all=sum(n90,extra);
 const reconciled=Array.isArray(raw)&&!bad&&equal(all,total&&[hs,as]);
 const make=x=>scoreObj(x[0],x[1]);let ht=null,ft=null,et=null;
 if(reconciled){if(!['NS','1H','LIVE','UNKNOWN'].includes(st.short))ht=make(groups[0]);if(['FT','AET','PEN','ET','BT','P'].includes(st.short))ft=st.short==='FT'?total:make(n90);if(['AET','PEN','P'].includes(st.short))et=total;}
 if(st.short==='FT'&&total)ft=total; // final regular-time score is explicit even without goal timeline
 const leagueName=league?.name||c.altGameNote?.split(',')[0]||'Kompetisi tidak tersedia';
 return {provider:'ESPN',fixture:{id:Number(e.id||c.id),date:e.date||c.date||'',status:st},teams:{home:{id:homeId,name:h.team.displayName||h.team.name,aliases:[h.team.shortDisplayName,h.team.name].filter(x=>typeof x==='string'&&x.length>=5)},away:{id:awayId,name:a.team.displayName||a.team.name,aliases:[a.team.shortDisplayName,a.team.name].filter(x=>typeof x==='string'&&x.length>=5)}},league:{name:leagueName},goals:total,score:{halftime:ht,fulltime:ft,extratime:et,penalty:scoreObj(num(h.shootoutScore),num(a.shootoutScore))},events:reconciled?events:undefined,goalTimelineVerified:reconciled,sourceUrl:'https://www.espn.com/soccer/match/_/gameId/'+encodeURIComponent(e.id||c.id)};
}
const cache=new Map(),CACHE_MS=20000;
async function get(path,competition='all'){const r=await fetch(BASE+competition+'/'+path,{signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('ESPN HTTP '+r.status);const j=await r.json();return j;}
function remember(f){if(f?.fixture?.id)cache.set(String(f.fixture.id),{fixture:f,at:Date.now()});return f;}
function leagueCode(name){const s=String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();if(/(?:italy|italian|italia)\s+serie\s*a|^serie\s*a$/.test(s))return 'ita.1';if(/(?:england|english|efl)\s+(?:league )?championship|^championship$/.test(s))return 'eng.2';if(/spain cup|copa del rey/.test(s))return 'esp.copa_del_rey';if(/english premier league|england premier league|^premier league$/.test(s))return 'eng.1';if(/la liga|laliga|spain primera/.test(s))return 'esp.1';return '';}
async function scoreboard(date,competition='all'){let j=await get('scoreboard?limit=1000'+(date?'&dates='+encodeURIComponent(date.replace(/-/g,'')):''),competition);if(!Array.isArray(j.events))throw Error('Respons scoreboard ESPN tidak valid.');return j.events.map(e=>{const f=adapt(e,e.league||e.competitions?.[0]?.league||(competition!=='all'?j.leagues?.[0]:null));if(f)f.league.code=competition;return f;}).filter(Boolean).map(remember);}
async function detail(id){let c=cache.get(String(id));if(c&&Date.now()-c.at<CACHE_MS)return c.fixture;let j;try{j=await get('summary?event='+encodeURIComponent(id),c?.fixture?.league?.code||'all');}catch(e){if(!c?.fixture?.league?.code||c.fixture.league.code==='all')throw e;j=await get('summary?event='+encodeURIComponent(id));}let h=j.header;if(!h?.competitions?.length)throw Error('Fixture ESPN tidak tersedia: '+id);const f=adapt({...h,date:h.competitions[0].date,status:h.competitions[0].status},h.league,j.keyEvents);if(f)f.league.code=c?.fixture?.league?.code||'all';return remember(f);}
async function request(path){const [end,query='']=path.split('?'),q=new URLSearchParams(query);if(end==='fixtures/events'){let f=await detail(q.get('fixture'));return f?.events||[];}if(end!=='fixtures')throw Error('Endpoint tidak didukung oleh adapter ESPN.');if(q.has('date'))return scoreboard(q.get('date'),leagueCode(q.get('league'))||'all');if(q.get('live')==='all'){let rows=await scoreboard();return rows.filter(f=>['1H','HT','2H','ET','BT','P','LIVE'].includes(f.fixture.status.short));}let ids=q.get('ids')?.split('-')||(q.has('id')?[q.get('id')]:[]);if(ids.length){const out=[];let errors=[];for(let i=0;i<ids.length;i+=4){let rr=await Promise.allSettled(ids.slice(i,i+4).map(detail));for(const x of rr){if(x.status==='fulfilled'&&x.value)out.push(x.value);else errors.push(x.reason?.message||'Fixture tidak tersedia');}}if(!out.length&&errors.length)throw Error(errors[0]);return out;}throw Error('Masukkan tanggal atau fixture ID.');}
const api={adapt,status,request,scoreboard,leagueCode};if(typeof module!=='undefined')module.exports=api;else root.ESPN=api;
})(globalThis);
