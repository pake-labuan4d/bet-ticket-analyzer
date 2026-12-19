// Recognize the actual cells of a bordered ticket, not an arbitrary sequence of numbers.
(function(root){
function groups(arr,threshold){let out=[],s=-1;for(let i=0;i<=arr.length;i++){if(i<arr.length&&arr[i]>=threshold){if(s<0)s=i;}else if(s>=0){out.push(Math.round((s+i-1)/2));s=-1;}}return out;}
function grid(canvas){const w=canvas.width,h=canvas.height,d=canvas.getContext('2d').getImageData(0,0,w,h).data,cols=new Uint32Array(w),rows=new Uint32Array(h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=(y*w+x)*4;if(d[i]<115&&d[i+1]<115&&d[i+2]<115){cols[x]++;rows[y]++;}}
 let vs=groups(cols,h*.65),hs=groups(rows,w*.55);if(vs.length!==3||vs[2]-vs[0]<w*.55||vs[1]-vs[0]<(vs[2]-vs[0])*.15||vs[1]-vs[0]>(vs[2]-vs[0])*.45)return null;
 // Horizontal borders must cross most of the table itself. Ignore screenshot edges.
 let [left,mid,right]=vs,within=new Uint32Array(h);
 for(let y=0;y<h;y++){for(let x=left;x<=right;x++){let i=(y*w+x)*4;if(d[i]<115&&d[i+1]<115&&d[i+2]<115)within[y]++;}}
 let ys=groups(within,(right-left)*.72);let result=null;
 // A screenshot may end at any complete row (status and Win/Loss are optional).
 // Require Details, Selection, Odds and Stake at minimum; never synthesize missing rows.
 for(let i=0;i+4<ys.length;i++){
   for(let count=Math.min(9,ys.length-i);count>=5;count--){
     let b=ys.slice(i,i+count),g=b.slice(1).map((v,j)=>v-b[j]),small=g.slice(2).reduce((a,b)=>a+b,0)/(g.length-2);
     if(small<12||g[0]<small*1.7||g[1]<small*2||g.slice(2).some(v=>Math.abs(v-small)>small*.2))continue;
     let last=b[b.length-1];
     if(vs.some(x=>{let n=0;for(let y=b[0];y<=last;y++){let j=(y*w+x)*4;if(d[j]<135&&d[j+1]<135&&d[j+2]<135)n++;}return n<(last-b[0])*.7;}))continue;
     if(!result||b.length>result.ys.length)result={left,mid,right,ys:b};
   }
 }return result;}
function crop(canvas,x,y,w,h){const pad=22,c=document.createElement('canvas');c.width=w+pad*2;c.height=h+pad*2;let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(canvas,x,y,w,h,pad,pad,w,h);const im=ctx.getImageData(0,0,c.width,c.height),d=im.data;for(let i=0;i<d.length;i+=4){if(d[i]>d[i+1]+45&&d[i]>d[i+2]+45)d[i]=d[i+1]=d[i+2]=255;}ctx.putImageData(im,0,0);return c;}
// Tighten short numeric cells before OCR: huge blank right margins distort segmentation.
function tightInk(src){
 const w=src.width,h=src.height,ctx=src.getContext('2d'),d=ctx.getImageData(0,0,w,h).data;
 let a=w,b=h,c=-1,e=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=(y*w+x)*4;if(d[i]<125&&d[i+1]<125&&d[i+2]<125){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);e=Math.max(e,y);}}
 if(c<a||e<b)return src;
 const pad=Math.max(16,Math.round((e-b+1)*.3)),out=document.createElement('canvas');out.width=c-a+1+pad*2;out.height=e-b+1+pad*2;
 const g=out.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,out.width,out.height);g.drawImage(src,a,b,c-a+1,e-b+1,pad,pad,c-a+1,e-b+1);return out;
}
async function read(canvas,worker){const g=grid(canvas);if(!g)return null;const {left,mid,right,ys}=g,pad=Math.max(3,Math.floor((ys[3]-ys[2])*.04));let recognize=async(c,mode)=>{await worker.setParameters({tessedit_pageseg_mode:String(mode)});return (await worker.recognize(c)).data.text.trim()};
 try{
 // Read each label in its own border-free cell; a full column can hide short labels.
 const labelAt=async i=>recognize(crop(canvas,left+pad,ys[i]+pad,mid-left-pad*2,ys[i+1]-ys[i]-pad*2),7);
 const priceLabel=await labelAt(2),stakeLabel=await labelAt(3);
 if(!/odds?|0dds?/i.test(priceLabel)||!/sta[kc]e/i.test(stakeLabel))return null;
 if(ys.length>=7&&!/max\s*payout/i.test(await labelAt(5)))return null;
 let vals=[];for(let i=2;i<ys.length-1;i++){let cell=crop(canvas,mid+pad,ys[i]+pad,right-mid-pad*2,ys[i+1]-ys[i]-pad*2);vals.push(await recognize(tightInk(cell),7));}
 if(!/^[+-]?\d+[.,]\d+\s*\([EIM1l£AHK]+\)\s*$/i.test(vals[0])){
 let src=tightInk(crop(canvas,mid+pad,ys[2]+pad,right-mid-pad*2,ys[3]-ys[2]-pad*2)),big=document.createElement('canvas');big.width=src.width*2;big.height=src.height*2;big.getContext('2d').drawImage(src,0,0,big.width,big.height);
 await worker.setParameters({tessedit_char_whitelist:'0123456789.,+-()EIMHKAl£'});let retry;try{retry=await recognize(big,7);}finally{await worker.setParameters({tessedit_char_whitelist:''});}
 if(/^[+-]?\d+[.,]\d+\s*\([EIM1l£AHK]+\)\s*$/i.test(retry))vals[0]=retry;
 else {let m=vals[0].match(/^[+-]?\d+[.,]\d+$/);vals[0]=m?m[0]:'';}
 }
 let det=await recognize(crop(canvas,mid+pad,ys[0]+pad,right-mid-pad*2,ys[1]-ys[0]-pad*2),6),sel=await recognize(crop(canvas,mid+pad,ys[1]+pad,right-mid-pad*2,ys[2]-ys[1]-pad*2),6);
 if(!/\d{7,}/.test(det)||!/-\s*vs\s*-|\bvs\b/i.test(sel))return null;
 return det+'\n'+sel+'\n'+['Odds','Stake','Actual Stake','Max Payout','Win/Loss','Status'].slice(0,vals.length).map((k,i)=>k+' '+vals[i]).join('\n');
 }finally{await worker.setParameters({tessedit_pageseg_mode:'3'});}}
 if(typeof module!=='undefined')module.exports={grid,read};else root.TableOCR={grid,read};
})(globalThis);
