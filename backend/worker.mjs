import {CHAT_MODEL,validMessages,chatPayload,chatText} from './chat-contract.mjs';
import {PROMPT,schema,MODELS} from './vision-contract.mjs';
import {MODEL as SEARCH_MODEL,validDate,decode,payload as searchPayload} from './search-contract.mjs';
const MAX=12*1024*1024, SEARCH_MAX=12, SEARCH_BODY_MAX=16000;
const asJson=(body,status,origin)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(origin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{})}});
const limit=(x,def,max)=>Math.max(1,Math.min(max,Number.isInteger(Number(x))&&Number(x)>0?Number(x):def));
async function readBody(req,max=MAX){
 const reader=req.body?.getReader();if(!reader)throw Error('empty');let n=0,chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw Error('large');}chunks.push(value);}const merged=new Uint8Array(n);let offset=0;for(const c of chunks){merged.set(c,offset);offset+=c.length;}return JSON.parse(new TextDecoder().decode(merged));}finally{reader.releaseLock();}
}
function validText(s,required=false){return typeof s==='string'&&s.length<=120&&(!required||s.trim().length>0)&&/^[\p{L}\p{N}\p{M} .,'’()&+\-]*$/u.test(s);}
function validMatch(t){return t&&validText(t.home,true)&&validText(t.away,true)&&validText(t.league)&&typeof t.date==='string'&&validDate(t.date)&&typeof t.time==='string'&&(!t.time||/^\d{1,2}:\d{2}$/.test(t.time));}
async function takeQuota(env){
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const cap=limit(env.DAILY_LIMIT,100,500);
 return env.QUOTA.prepare('INSERT INTO quota(day,n) VALUES(?1,1) ON CONFLICT(day) DO UPDATE SET n=n+1 WHERE n<?2 RETURNING n').bind(day,cap).first();
}
export function createWorker(fetcher=fetch){
 async function gemini(env,model,payload,timeout=40000,key=env.GEMINI_API_KEY){return fetcher('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(payload),signal:AbortSignal.timeout(timeout),redirect:'error'});}
 return {async fetch(req,env){
  const origin=req.headers.get('Origin')||'',allowed=(env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(!allowed.includes(origin))return asJson({error:'origin'},403);
  const path=new URL(req.url).pathname,isSearch=path==='/api/search',isChat=path==='/api/chat';
  if(!isChat&&!isSearch&&path!=='/api/vision')return asJson({error:'not found'},404,origin);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Access-Control-Max-Age':'600'}});
  if(req.method!=='POST')return asJson({error:'method'},405,origin);
  if(!env.TURNSTILE_SECRET_KEY||(isChat?!env.GEMINI_CHAT_API_KEY:!env.GEMINI_API_KEY||(!isSearch&&!env.QUOTA)))return asJson({error:'server not configured'},503,origin);
  const max=isChat?100000:isSearch?SEARCH_BODY_MAX:MAX;
  if(!req.headers.get('Content-Type')?.startsWith('application/json')||Number(req.headers.get('Content-Length'))>max)return asJson({error:'invalid body'},400,origin);
  let body;try{body=await readBody(req,max);}catch{return asJson({error:'invalid or large body'},400,origin);}
  const {model,image,token,matches}=body||{};
  if(typeof token!=='string'||token.length>2048||!token)return asJson({error:'invalid token'},400,origin);
  if(isChat){if(!validMessages(body.messages))return asJson({error:'invalid messages'},400,origin);}
  else if(isSearch){if(!Array.isArray(matches)||!matches.length||matches.length>SEARCH_MAX||!matches.every(validMatch))return asJson({error:'invalid matches'},400,origin);}
  else if(!MODELS.includes(model)||!image||!['image/png','image/jpeg','image/webp'].includes(image.mime)||typeof image.data!=='string'||!image.data.length||image.data.length>MAX-4096||!/^[A-Za-z0-9+/]+={0,2}$/.test(image.data))return asJson({error:'invalid fields'},400,origin);
  try{
   const res=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(10000),redirect:'error'});
   const v=await res.json();if(!res.ok||!v.success||v.hostname!==new URL(origin).hostname||v.action!==(isChat?'sport_chat':isSearch?'ticket_search':'ticket_scan'))return asJson({error:'challenge failed'},403,origin);
   if(isChat){
    const up=await gemini(env,CHAT_MODEL,chatPayload(body.messages),45000,env.GEMINI_CHAT_API_KEY);
    if(up.status===429){const retry=up.headers.get('Retry-After');return asJson({error:'gemini quota',retryAfter:retry&&/^\d+$/.test(retry)?Math.min(Number(retry),86400):null},429,origin);}
    if(!up.ok)return asJson({error:'chat provider unavailable'},[401,403,404].includes(up.status)?503:502,origin);
    const text=chatText(await up.json());return text?asJson({text},200,origin):asJson({error:'empty response'},502,origin);
   }
   if(isSearch){
    const results=[];let halted=false;
    for(let i=0;i<matches.length;i+=4){
     const batch=matches.slice(i,i+4);
     const group=await Promise.all(batch.map(async t=>{
      if(halted)return {error:'Kuota AI publik habis atau penyedia tidak tersedia.'};
      // Only allowlisted match metadata, never arbitrary prompts or other ticket fields.
      const {home,away,league,date,time}=t;
      try{const up=await gemini(env,SEARCH_MODEL,searchPayload({home,away,league,date,time}),25000);
       if(!up.ok){if([401,403,429].includes(up.status))halted=true;return {error:up.status===429?'Batas Gemini tercapai. Coba kembali setelah jeda atau reset kuota.':'Penyedia pencarian AI belum tersedia.'};}
       return decode(await up.json());
      }catch{return {error:'Temuan AI tanpa rujukan yang memadai atau pencarian gagal.'};}
     }));
     results.push(...group);
    }
    return asJson({results},200,origin);
   }
   if(!await takeQuota(env))return asJson({error:'daily quota'},429,origin);
   const payload={contents:[{role:'user',parts:[{text:PROMPT},{inlineData:{mimeType:image.mime,data:image.data}}]}],generationConfig:{temperature:0,responseMimeType:'application/json',responseJsonSchema:schema,maxOutputTokens:10000}};
   const up=await gemini(env,model,payload);
   if(!up.ok)return asJson({error:'provider request failed'},[400,401,403,404,429].includes(up.status)?up.status:502,origin);
   const data=await up.json();const candidate=data?.candidates?.[0];if(!candidate)return asJson({error:'empty provider response'},502,origin);
   return asJson({candidates:[{finishReason:candidate.finishReason,content:{parts:(candidate.content?.parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>({text:p.text}))}}]},200,origin);
  }catch{return asJson({error:'server request failed'},502,origin);}
 }};
}
export default createWorker();
