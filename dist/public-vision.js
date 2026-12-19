(function(root){
const cfg=root.TICKET_PUBLIC_CONFIG||{},proxy=cfg.visionProxy||'',siteKey=cfg.turnstileSiteKey||'';
let loading;
function script(){if(root.turnstile)return Promise.resolve();if(!loading)loading=new Promise((resolve,reject)=>{let s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.onload=resolve;s.onerror=()=>reject(Error('Verifikasi keamanan tidak tersedia.'));document.head.append(s);});return loading;}
async function token(action='ticket_scan'){
 await script();return new Promise((resolve,reject)=>{let modal=document.createElement('dialog'),box=document.createElement('div');box.className='dialog';let title=document.createElement('h2');title.textContent=action==='sport_chat'?'Verifikasi sebelum mengirim chat':action==='ticket_search'?'Verifikasi sebelum mencari pertandingan':'Verifikasi sebelum membaca tiket';let info=document.createElement('p');info.textContent='Selesaikan pemeriksaan keamanan untuk menggunakan kuota AI publik.';let widget=document.createElement('div'),close=document.createElement('button');close.className='secondary wide';close.textContent='Batal';box.append(title,info,widget,close);modal.append(box);document.body.append(modal);modal.showModal();let id,timer,done=false;
 const finish=(e,v)=>{if(done)return;done=true;clearTimeout(timer);if(id!=null)root.turnstile.remove(id);modal.close();modal.remove();e?reject(e):resolve(v);};
 close.onclick=()=>finish(Error('Verifikasi dibatalkan.'));modal.oncancel=e=>{e.preventDefault();finish(Error('Verifikasi dibatalkan.'));};timer=setTimeout(()=>finish(Error('Verifikasi kedaluwarsa.')),120000);
 try{id=root.turnstile.render(widget,{sitekey:siteKey,action,callback:v=>finish(null,v),'error-callback':()=>finish(Error('Verifikasi gagal.')),'expired-callback':()=>finish(Error('Verifikasi kedaluwarsa.'))});}catch(e){finish(e);}
 });
}
root.PublicVision={available:!!(proxy&&siteKey&&proxy.startsWith('https://')),proxy,token};
})(window);
