export const MODEL='gemini-3.1-flash-lite';
export const clean=(s,n=120)=>typeof s==='string'?s.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,n):'';
export const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const leagues=[
 [/championship/i,'eng.2','en.2'],[/^(?:english |england )?premier league$/i,'eng.1','en.1'],[/serie\s*a/i,'ita.1','it.1'],[/serie\s*b/i,'ita.2','it.2'],
 [/segunda|liga\s*2|la liga\s*2/i,'esp.2','es.2'],[/la\s*liga|primera divisi/i,'esp.1','es.1'],
 [/2\.?\s*bundesliga/i,'ger.2','de.2'],[/bundesliga/i,'ger.1','de.1'],[/ligue\s*1/i,'fra.1','fr.1'],[/ligue\s*2/i,'fra.2','fr.2'],
 [/league one/i,'eng.3','en.3'],[/league two/i,'eng.4','en.4'],[/copa del rey|spain cup/i,'esp.copa_del_rey',''],
 [/champions league/i,'uefa.champions','']
];
const leagueFor=x=>leagues.find(([r])=>r.test(x||''))||[null,'all',''];
const norm=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(?:fc|cf|afc|ac|sc|calcio|football club)\b/g,'').replace(/[^a-z0-9]/g,'');
const scorePair=(a,b)=>a!==null&&b!==null&&a!==''&&b!==''&&/^\d{1,2}$/.test(String(a))&&/^\d{1,2}$/.test(String(b))?String(a)+' : '+String(b):'';
function distance(a,b){let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){const next=[i+1];for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+(a[i]===b[j]?0:1)));row=next;}return row[b.length];}
function strength(name,aliases){const a=norm(name);return Math.max(0,...aliases.map(norm).filter(Boolean).map(b=>a===b?3:a.length>=5&&b.length>=5&&distance(a,b)<=1?2:0));}
function fit(t,c){if(c.date!==t.date)return 0;const h=strength(t.home,[c.home,...c.homeAliases]),a=strength(t.away,[c.away,...c.awayAliases]);return h>=2&&a>=2&&(h===3||a===3)?h+a:0;}
function fromESPN(data,t){return (Array.isArray(data?.events)?data.events:[]).flatMap(e=>{
 const c=e?.competitions?.[0],h=c?.competitors?.find(x=>x.homeAway==='home'),a=c?.competitors?.find(x=>x.homeAway==='away'),id=String(e.id||''),date=String(e.date||c?.date||'').slice(0,10);
 if(!h?.team||!a?.team||!/^\d{5,12}$/.test(id)||!validDate(date))return [];
 const st=e.status?.type||c.status?.type||{},state=st.state,final=state==='post'&&st.completed===true&&st.name==='STATUS_FINAL';
 return [{source:'ESPN',home:clean(h.team.displayName||h.team.name),away:clean(a.team.displayName||a.team.name),homeAliases:[h.team.shortDisplayName,h.team.name],awayAliases:[a.team.shortDisplayName,a.team.name],date,league:clean(data.leagues?.[0]?.name||t.league),score:state==='pre'?'':scorePair(h.score,a.score),status:final?'Selesai 90 menit':state==='in'?'Berlangsung':state==='pre'?'Belum mulai':'Status belum pasti',final,espnId:id,url:'https://www.espn.com/soccer/match/_/gameId/'+id}];
 });}
function fromArchive(data,t,season,code){return (Array.isArray(data?.matches)?data.matches:[]).filter(x=>x.date===t.date).map(x=>{const s=x.score?.ft;return {source:'OpenFootball',home:clean(x.team1),away:clean(x.team2),homeAliases:[],awayAliases:[],date:x.date,league:clean(data.name||t.league),score:Array.isArray(s)&&s.length===2?scorePair(...s):'',status:Array.isArray(s)?'Hasil arsip (bukan live)':'Jadwal arsip',final:Array.isArray(s)&&s.length===2&&!!scorePair(...s),espnId:'',url:'https://github.com/openfootball/football.json/blob/master/'+season+'/'+code+'.json'};});}
const seasonFor=d=>{const y=Number(d.slice(0,4))-(Number(d.slice(5,7))<7?1:0);return y+'-'+String(y+1).slice(-2);};
function output(t,rows,selected,aiAvailable){
 // An AI can only select a supplied candidate; scores and links are copied from the feeds.
 const ranked=rows.map((c,i)=>({...c,index:i,fit:fit(t,c)})).filter(c=>c.fit>0);
 const exact=ranked.filter(c=>c.fit===6),considered=exact.length?exact:ranked.filter(c=>selected.includes(c.index));
 const unique=source=>{const x=considered.filter(c=>c.source===source);return x.length===1?x[0]:null;};
 const espn=unique('ESPN'),archive=unique('OpenFootball'),primary=espn||archive;
 if(!primary)return {found:false,sources:[],error:ranked.length?'Identitas pertandingan belum unik atau belum dikonfirmasi.':'Pertandingan belum ditemukan pada sumber yang tersedia.'};
 const conflict=!!(espn?.final&&archive?.final&&espn.score&&archive.score&&espn.score!==archive.score);
 return {found:true,home:primary.home,away:primary.away,date:primary.date,league:primary.league,status:conflict?'Sumber berbeda — periksa skor':primary.status,score:conflict?'':primary.score,espnId:espn?.espnId||'',conflict,aiUsed:aiAvailable,sourceCount:[espn,archive].filter(Boolean).length,sources:[espn,archive].filter(Boolean).map(c=>({url:c.url,title:c.source+(c.source==='OpenFootball'?' · arsip':'')}))};
}
function parseChoices(body,n){const c=body?.candidates?.[0];let raw=(c?.content?.parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('').trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'');const a=JSON.parse(raw);if(!Array.isArray(a)||a.length!==n||a.some(x=>!Array.isArray(x)||x.some(i=>!Number.isInteger(i))))throw Error('invalid choice');return a;}
export async function hybridSearch(matches,{fetcher,gemini}){
 const cache=new Map();const get=url=>{if(!cache.has(url))cache.set(url,(async()=>{try{const r=await fetcher(url,{signal:AbortSignal.timeout(10000),redirect:'error'});return r.ok?await r.json():null;}catch{return null;}})());return cache.get(url);};
 const lists=await Promise.all(matches.map(async t=>{
  const [,league,code]=leagueFor(t.league),season=seasonFor(t.date);
  const [espn,archive]=await Promise.all([get('https://site.api.espn.com/apis/site/v2/sports/soccer/'+league+'/scoreboard?limit=1000&dates='+t.date.replace(/-/g,'')),code&&get('https://raw.githubusercontent.com/openfootball/football.json/master/'+season+'/'+code+'.json')]);
  return [...fromESPN(espn,t),...fromArchive(archive,t,season,code)].filter(c=>fit(t,c)>0).slice(0,10);
 }));
 let choices=matches.map(()=>[]),aiAvailable=false;
 if(lists.some(x=>x.length))try{
  const payload={contents:[{parts:[{text:'Match football fixture identities using only these supplied data. Each ticket has candidates indexed from zero. Select only candidates that describe the same two teams in the same home/away order, league and date. Multiple sources for the same match are allowed. Return JSON array of arrays of indices, one array per ticket; empty array if ambiguous. Never generate scores or URLs. Data: '+JSON.stringify(matches.map((t,i)=>({ticket:t,candidates:lists[i].map((c,j)=>({index:j,source:c.source,home:c.home,away:c.away,date:c.date,league:c.league}))})))}]}],generationConfig:{temperature:0,maxOutputTokens:2048,responseMimeType:'application/json'}};
  const r=await gemini(MODEL,payload);if(r.ok){choices=parseChoices(await r.json(),matches.length);aiAvailable=true;}
 }catch{}
 return matches.map((t,i)=>output(t,lists[i],choices[i],aiAvailable));
}
