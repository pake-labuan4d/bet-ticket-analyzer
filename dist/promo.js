(function(){
  'use strict';
  const dock=document.getElementById('promoDock'),track=document.getElementById('promoTrack'),close=document.getElementById('promoClose');
  if(!dock||!track||!close)return;
  const set=track.firstElementChild;if(!set)return;
  for(let i=0;i<7;i++){const copy=set.cloneNode(true);copy.setAttribute('aria-hidden','true');track.appendChild(copy);}
  track.classList.add('is-ready');
  close.addEventListener('click',()=>{dock.hidden=true;});
})();
