(function(){
'use strict';
const root=document.getElementById('heroCarousel');
if(!root)return;
const slides=[...root.querySelectorAll('.hero-slide')];
if(slides.length<2)return;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
let index=0,hover=false,focused=false,timer=null;
function show(i){index=(i+slides.length)%slides.length;slides.forEach((el,n)=>el.classList.toggle('is-active',n===index));}
function schedule(){clearInterval(timer);timer=null;if(!reduced.matches&&!hover&&!focused&&!document.hidden){timer=setInterval(()=>show(index+1),7000);}}
root.addEventListener('mouseenter',()=>{hover=true;schedule();});
root.addEventListener('mouseleave',()=>{hover=false;schedule();});
root.addEventListener('focusin',()=>{focused=true;schedule();});
root.addEventListener('focusout',e=>{if(!root.contains(e.relatedTarget)){focused=false;schedule();}});
document.addEventListener('visibilitychange',schedule);
reduced.addEventListener?.('change',schedule);
show(0);schedule();
})();
