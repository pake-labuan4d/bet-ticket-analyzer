(function(){
 'use strict';
 const intro=document.getElementById('siteIntro');
 if(!intro)return;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const started=performance.now();
 let closing=false;
 let cap;
 intro.hidden=false;
 function close(){
  if(closing)return;
  closing=true;
  clearTimeout(cap);
  intro.classList.add('is-leaving');
  window.setTimeout(()=>{intro.hidden=true;},reduced?0:700);
 }
 function ready(){
  if(closing)return;
  const delay=Math.max(0,(reduced?0:900)-(performance.now()-started));
  window.setTimeout(close,delay);
 }
 // Do not wait for remote APIs, live scores, or images. The page always becomes usable.
 cap=window.setTimeout(close,2800);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});
 else ready();
 window.addEventListener('pageshow',e=>{if(e.persisted)close();});
})();
