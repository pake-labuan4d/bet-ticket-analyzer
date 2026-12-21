// Ticket grouping, OCR normalization and conservative settlement presentation.
(function(root){
 const E=typeof module!=='undefined'?require('./engine.js'):root.Engine,A=typeof module!=='undefined'?require('./advanced-engine.js'):root.Advanced;
 const markets={'ou':'Over / Under','ah':'Asian Handicap (HDP)','1x2':'1X2','btts':'Both Teams to Score','cs':'Correct Score'};
 const periods={'FT':'90 menit','HT':'Babak pertama','2H':'Babak kedua','ET':'Extra Time','ET1':'Extra Time babak 1','ET2':'Extra Time babak 2','PEN':'Adu penalti saja'};
 const finite=n=>n!==null&&n!==''&&n!==undefined&&Number.isFinite(Number(n))?Number(n):null;
 const positive=n=>finite(n)>0?Number(n):null;
 const pick=t=>t.market==='ou'?(t.selection==='over'?'Over':t.selection==='under'?'Under':'Over/Under')+' '+(t.line??''):t.market==='ah'?(t.selection==='home'?t.home:t.selection==='away'?t.away:'HDP')+' '+(finite(t.line)!==null&&+t.line>0&&!String(t.line).startsWith('+')?'+':'')+(t.unsignedLine&&!t.line?t.unsignedLine+' (tanda belum pasti)':t.line??''):t.market==='1x2'?(t.selection==='home'?t.home:t.selection==='away'?t.away:t.selection==='draw'?'Draw / Seri':'Pilihan belum terbaca'):t.market==='btts'?(t.selection==='yes'?'Kedua tim cetak gol':t.selection==='no'?'Tidak keduanya mencetak gol':'Pilihan belum terbaca'):t.market==='cs'?'Skor tepat '+(t.line||'—'):'Market belum dikenali';
 function value(text,labels){const m=String(text).match(new RegExp('(?:^|\\n)\\s*(?:'+labels+')\\s*[|:=-]*\\s*([+-]?\\d[\\d.,]*)','i'));if(!m)return null;let s=m[1];if(/,/.test(s)&&/\./.test(s))s=s.replace(/,/g,'');else if(/^\d{1,3}(,\d{3})+$/.test(s))s=s.replace(/,/g,'');else s=s.replace(',','.');return positive(s);}
 // Normalize punctuation and common OCR confusions only in field labels.
 function normalize(raw){return String(raw||'').replace(/\r/g,'').replace(/[−–—]/g,'-').replace(/\u00a0/g,' ').replace(/^[|_]+\s*/gm,'').replace(/\b(?:Ty[pt]e|T[vy]pe)\s*[:;：]?\s*/gi,'Type: ').replace(/\b(?:Be[trf]|B[eoc]t|8et|8ct|Set|See)\b\s*[:;：]?\s*(?=\S)/gi,'Bet: ').replace(/\bBet:\s*Amount\b/gi,'Bet Amount').replace(/\b0dds\b/gi,'Odds').replace(/\bTTALY(?=\s+SERIE)/gi,'ITALY').replace(/\bResu[lI1]t\s*[:;：]?/gi,'Result:').replace(/\b(?:H[DO]P)\s*[/\\]?\s*(?=\d{6,})/gi,'HDP').replace(/\bO\s*\/\s*U\b/gi,'O/U');}
 const teamKey=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 function near(a,b){let x=teamKey(a),y=teamKey(b);if(x===y||A.norm(a)===A.norm(b))return 0;if(!x||!y)return 99;let d=Array.from({length:x.length+1},(_,i)=>i);for(let j=1;j<=y.length;j++){let z=[j];for(let i=1;i<=x.length;i++)z[i]=Math.min(d[i]+1,z[i-1]+1,d[i-1]+(x[i-1]!==y[j-1]));d=z;}return d[x.length];}
 function choice(name,h,a){name=String(name||'').trim().replace(/\s+(?:To\s+)?(?:W[iIl1!][nm]|W[iIl1!]\s*n|Winner|Wm|Wn)\s*$/i,'').trim();if(/^(draw|tie|x|seri)$/i.test(name))return 'draw';if(/^(home|1)$/i.test(name))return 'home';if(/^(away|2)$/i.test(name))return 'away';if(!name||!h||!a)return '';let dh=near(name,h),da=near(name,a),limit=teamKey(name).length>=9?2:teamKey(name).length>=5?1:0;return dh<=limit&&dh<da?'home':da<=limit&&da<dh?'away':'';}
 function detectMarket(txt){if(/\b(?:[1Il]\s*[Xx×*]\s*[2Zz]|money\s*line|match winner)\b/i.test(txt))return '1x2';if(/\b(?:over\s*\/?\s*under|O\s*\/\s*U|OU|total goals?|over|under)\b/i.test(txt))return 'ou';if(/\b(?:asian handicap|handicap|HDP|AH)\b/i.test(txt))return 'ah';if(/\b(?:BTTS|both teams to score)\b/i.test(txt))return 'btts';if(/\b(?:correct score|CS)\b/i.test(txt))return 'cs';return '';}
 function detectPeriod(txt){let q=String(txt||'');if(/(?:penalty\s*shootout|shootout|adu\s*penalti|\(PEN\)|period\s*[:=]\s*(?:PEN|penalties)|\bpenalties\b)/i.test(q))return 'PEN';let et=/extra\s*time|\(ET\)|\bET[12]\b/i.test(q),first=/first\s*half|1st\s*half|babak\s*(?:pertama|1)|\b(?:1H|HT|ET1)\b|half\s*time/i.test(q),second=/second\s*half|2nd\s*half|babak\s*(?:kedua|2)|\b(?:2H|ET2)\b/i.test(q);return et?(first?'ET1':second?'ET2':'ET'):(first?'HT':second?'2H':'FT');}
 function oddsFormat(q){let m=String(q||'').match(/\(\s*(INDO|ID|I|1|l|DEC|E|HK|MALAY|MY|M|US|A|AMERICAN)\s*\)|\b(Indonesian|Indonesia|Indo|Decimal|European|Malay(?:sian|sia)?|Hong\s*Kong|American)\b/i),x=(m?.[1]||m?.[2]||(/^(?:ID|I|E|DEC|HK|MY|M|A|US)$/i.test(String(q).trim())?String(q).trim():'')).toLowerCase().replace(/\s/g,'');return ({indo:'indo',id:'indo',i:'indo','1':'indo',l:'indo',indonesian:'indo',indonesia:'indo',dec:'decimal',e:'decimal',decimal:'decimal',european:'decimal',hk:'hk',hongkong:'hk',malay:'malay',my:'malay',m:'malay',malaysian:'malay',malaysia:'malay',us:'american',a:'american',american:'american'})[x]||'';}
 function original(t){let v=t.rawOdds??t.odds;return v===null||v===undefined||v===''?'—':String(v);}
 function originalFormat(t){return t.rawOdds&&!t.printedFormat?'':t.printedFormat||t.format||'';}
 const dtRe=/^(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{4}))?(?:\s+(\d{1,2}\s*[:.\-]\s*\d{2}))?\b/;
 const leagueRe=/^(?:\d+\s*[|:]?\s*)?(?:ITALY|ITALIA|ENGLISH|ENGLAND|SPAIN|SPANISH|GERMANY|GERMAN|FRANCE|FRENCH|UEFA|EUROPE|PORTUGAL|NETHERLANDS|SCOTLAND|BRAZIL|ARGENTINA|INTERNATIONAL)\b/i;
 const versus=/\s+(?:-\s*vs\s*-|vs\.?|v\.?|versus)\s+/i;
 const parseNum=v=>{let q=String(v||'').replace(/,/g,'');return /^\d+(?:\.\d+)?$/.test(q)?positive(q):null;};
 function dateFields(dm){return {date:dm?.[3]?dm[3]+'-'+dm[2].padStart(2,'0')+'-'+dm[1].padStart(2,'0'):'',datePart:dm?dm[2].padStart(2,'0')+'-'+dm[1].padStart(2,'0'):'',kickoff:dm?.[4]&&Number(dm[4].split(/[:.\-]/)[0])<24?dm[4].replace(/\s/g,'').replace(/[.\-]/,':'):''};}
 function parseReceipt(raw){
   const lines=normalize(raw).split('\n').map(x=>x.trim()).filter(Boolean);
   const matches=lines.map((l,i)=>versus.test(l)?i:-1).filter(i=>i>=0);
   const isParlay=/\b(?:parlay|accumulator|multi\s*bet)\b|\bPAR\s*\d{6,}/i.test(raw);
   if(!/\b(?:Type\s*[:;]|Bet\s*Amount|Ref\s*No|Game\s*Type)\b|\bPAR\s*\d{6,}/i.test(raw)&&!lines.some(x=>/^Type\s*:/i.test(x)))return null;
   if(!matches.length||(!isParlay&&!(matches.length>1&&/\bType\s*:/i.test(raw)&&/\bBet\s*Amount/i.test(raw))))return null;
   const footer=lines.findIndex(x=>/^(?:Bet\s*Amount|Total Stake|Stake|Modal)\b/i.test(x));
   const getFooter=re=>{let i=lines.findIndex((l,k)=>re.test(l)&&(footer<0||k>=footer));if(i<0)return null;return parseNum(lines[i].match(/[:@]\s*([\d,.]+)\s*$/)?.[1]||(/^[\d,.]+$/.test(lines[i+1]||'')?lines[i+1]:''));};
   const stake=getFooter(/^(?:Bet\s*Amount|Total Stake|Stake|Modal)\b/i),totalOdds=getFooter(/^(?:Total Odds|Combined Odds|Odds)\s*:/i),maxPayout=getFooter(/^(?:Est\.?\s*\/?\s*Payout|Max(?:imum)? Payout|Potential Return)\b/i);
   let legs=matches.map((idx,j)=>{
     const stop=Math.min(matches[j+1]??lines.length,footer>=0?footer:lines.length),block=lines.slice(idx,stop);
     let game=block[0].replace(/^\d+\s*[|:]?\s*/,'');let dateAt=block.findIndex(x=>dtRe.test(x));
     if(dateAt>1){let rest=block.slice(1,dateAt).filter(x=>!/^\d|^(type|bet|result|odds)\b/i.test(x)&&!leagueRe.test(x));game+=' '+rest.join(' ');}
     let [home,away]=game.split(versus);home=home.trim();away=(away||'').trim().replace(/\s*\(\s*\d+\s*[-:]\s*\d+\s*\)\s*$/,'');
     let dm=block[dateAt]?.match(dtRe);
     const league=lines.slice(Math.max(0,idx-3),idx).reverse().find(x=>leagueRe.test(x))?.replace(/^\d+\s*[|:]?\s*/,'')||'';
     const typeLine=block.find(x=>/^Type\s*:/i.test(x))||block.find(x=>/\bOdds\s*[:;]/i.test(x))||'',betAt=block.findIndex(x=>/^(?:Bet|Pick|Selection|Pilihan)\s*:/i.test(x)&&!/^Bet\s*Amount/i.test(x));
     const winRe=/\b(?:W[iIl1!][nm]|W[iIl1!]\s*n|Wm|Wn|Winner|Draw)\b/i;
     let betLine=betAt>=0?block[betAt].replace(/^(?:Bet|Pick|Selection|Pilihan)\s*:\s*/i,''):'';
     if(betAt>=0&&!winRe.test(betLine)&&winRe.test(block[betAt+1]||'')&&/^(?:to\s+)?(?:W[iIl1!][nm]|Wm|Wn|Draw)$/i.test(block[betAt+1]))betLine+=' '+block[betAt+1];
     if(betAt>=0&&!betLine.trim()&&block[betAt+1]&&!/^(?:@|Type|Odds|Result)/i.test(block[betAt+1]))betLine=block[betAt+1];
     // A printed team + Win may survive when the Bet label was misread. Only use unique team evidence in the pick section.
     if(!choice(betLine,home,away)&&!detectMarket(betLine)&&!/[+-]\s*\d/.test(betLine)){
       const options=block.slice(Math.max(1,dateAt+1)).map((x,k,ar)=>{
         let q=x.replace(/^\s*(?:[B8][a-z]{1,4}\s*[:;]?\s+)/i,'');
         if(!winRe.test(q)&&winRe.test(ar[k+1]||'')&&/^(?:W[iIl1!][nm]|Wm|Wn|Draw)$/i.test(ar[k+1]))q+=' '+ar[k+1];
         return winRe.test(q)&&choice(q,home,away)?q:'';
       }).filter(Boolean);
       if(new Set(options).size===1)betLine=options[0];
     }
     let odd1=parseNum((typeLine.match(/\bOdds\s*[:;]?\s*(\d+(?:\.\d+)?)/i)||block.find(x=>/^Odds\s*:/i.test(x))?.match(/^Odds\s*:\s*(\d+(?:\.\d+)?)/i))?.[1]);
     const odd2Text=block.find(x=>/^[@©®&S6]+\s+\d/.test(x)||/^[@©®]+\s*\d/.test(x))?.match(/^[@©®&S6]+\s*(\d+(?:\.\d+)?)/)?.[1];
     let repair1=odd1&&Number.isInteger(odd1)&&odd1>=100?odd1/100:null;let odd2=parseNum(odd2Text),repair=odd2Text&&/^\d{4,6}$/.test(odd2Text)?Number(odd2Text)/1000:null;
     if(odd1&&repair&&Math.abs(odd1-repair)<.005)odd2=repair; if(repair1&&repair&&Math.abs(repair1-repair)<.005){odd1=repair1;odd2=repair;}
     // Keep both observed numbers for later reconciliation; never invent odds.
     let odds=odd1&&odd2&&Math.abs(odd1-odd2)>.005?null:odd2||odd1;
     let market=detectMarket(typeLine.split(/Odds/i)[0]),selection='',line='';
     if(!market&&/\b(over|under)\s*\d/i.test(betLine))market='ou';
     if(!market&&/\s[+-]\d+(?:\.\d+)?\s*$/.test(betLine))market='ah';
     if(!market&&winRe.test(betLine)&&choice(betLine,home,away))market='1x2';
     // A damaged '1X2' label can be recovered only with a unique team pick and evidence of a winner market.
     if(!market&&choice(betLine,home,away)&&/^Type\s*:\s*(?:[1Il|][xX×*]?[2Zz]|[D0O3][2Zz]|[1Il|]?[Xx×*][2Zz])\b/i.test(typeLine))market='1x2'; if(!market&&/^(?:home|away|draw|seri)\s*(?:win)?$/i.test(betLine.trim()))market='1x2';
     if(market==='1x2')selection=choice(betLine,home,away);
     if(market==='1x2'&&!selection){let opts=block.filter(x=>!versus.test(x)&&!leagueRe.test(x)&&!dtRe.test(x)).map(x=>choice(x.replace(/^(?:Bet|Pick|Selection)\s*[:|]?\s*/i,''),home,away)).filter(Boolean);if(new Set(opts).size===1)selection=opts[0];}
     else if(market==='ou'){let m=betLine.match(/\b(over|under)\s*([\d.]+)/i);if(m){selection=m[1].toLowerCase();line=m[2];}}
     else if(market==='ah'){let m=betLine.match(/^(.*?)\s+([+-]\d+(?:\.\d+)?)\s*$/);if(m){selection=choice(m[1],home,away);line=m[2];}}
     else if(market==='btts'){selection=/\byes\b/i.test(betLine)?'yes':/\bno\b/i.test(betLine)?'no':'';}
     else if(market==='cs'){let m=betLine.match(/\b\d+\s*:\s*\d+\b/);if(m){line=m[0];selection='score';}}
     const explicit=oddsFormat(typeLine)||oddsFormat(block.find(x=>/^Odds\s*:/i.test(x))||'')||oddsFormat(block.find(x=>/^[@©®]/.test(x))||'');
     const signed=(typeLine.match(/\bOdds\s*[:;]?\s*([+-]?\d+(?:[.,]\d+)?)/i)||block.find(x=>/^Odds\s*:/i.test(x))?.match(/^Odds\s*:\s*([+-]?\d+(?:[.,]\d+)?)/i))?.[1]?.replace(',','.');
     const explicitValue=explicit&&E.decimal(signed,explicit)?signed:'';
     const result=block.join(' ').match(/\bResult\s*:\s*(\d+)\s*[-:]\s*(\d+)/i);
     return {ticket:{home,away,...dateFields(dm),league,market,selection,line,period:detectPeriod(typeLine+' '+block[0]),odds:explicit?explicitValue:odds&&odds>1&&!(Number.isInteger(odds)&&odds>=100)?odds:'',oddsEvidence:explicit?[]:[...new Set([odd1,odd2,repair,repair1].filter(x=>x>1&&!(Number.isInteger(x)&&x>=100)))],format:explicit|| (odds&&odds>1?'decimal':''),printedFormat:explicit||'',isLive:false,printedScore:result?[+result[1],+result[2]]:null},rule:'period',baseH:0,baseA:0,fixtureId:'',provider:'',api:null,result:null,period:null,note:''};
   });
   let expectedLegs=Math.max(legs.length,lines.filter(x=>/^Type\s*:/i.test(x)).length,2);
   return {type:'parlay',receipt:true,layout:'receipt',ticketId:raw.match(/\bPAR\s*\d{6,}\b/i)?.[0]?.replace(/\s/g,'')||'',stake,maxPayout,totalOdds,printedPayout:maxPayout,legs,expectedLegs,raw,notes:[]};
 }
 // Horizontal transactions can be read even when the reference or Result label is damaged.
 function parseStrip(raw){
   const q=normalize(raw),lines=q.split('\n').map(l=>l.trim()).filter(Boolean);
   if(/\bparlay\b|\bPAR\s*\d{6,}/i.test(q))return null;
   const ref=q.match(/\b(HDP|O\/?U|1X2)\s*([0-9OIl]{6,})\b/i);
   const base=/\(\s*(\d+)\s*[-:]\s*(\d+)\s*\)/;
   const price=q.match(/([+-]\s*\d+(?:[.,]\d+)?)\s*[@©]\s*([+-]?\s*\d+(?:[.,]\d+)?)(?![\d.])/i);
   const amount=q.match(/\bx\s*([\d,]+(?:\.\d+)?)\s*[@©]\s*\d/i);
   const marker=ref&&(price||amount||/\bAgent\b/i.test(q))||/\bAgent\b/i.test(q)&&(/\bResult\s*:/i.test(q)||price||amount);
   if(!marker)return null;
   let matchLine=lines.find(l=>versus.test(l));
   if(!matchLine)return null;
   let [home,away]=matchLine.split(versus);let baseline=away.match(base);if(baseline)away=away.slice(0,baseline.index);
   // A row-wise OCR pass can combine account, date and fixture. Strip only recognized prefixes.
   home=home.replace(/^.*?\b(?:\d{1,2}[/-]\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?)\s+/i,'').replace(/^.*?\b(?:SPAIN CUP|COPA DEL REY|ITALY SERIE A|ENGLISH CHAMPIONSHIP)\s+/i,'').trim();
   away=away.replace(/\s+[+-]\d.*$/,'').trim();
   if(/\d{1,2}[/:]\d{1,2}|\b(?:HDP|OU|1X2)\d{6,}/.test(home)||!home||!away)return null;
   let result=q.match(/(?:\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\s+)?\bResult\s*:[ \t]*(?:(\d+)\s*[-:]\s*(\d+)|-)?/i);
   let datePart=result?.[1]?result[2].padStart(2,'0')+'-'+result[1].padStart(2,'0'):'',date=result?.[3]?result[3]+'-'+datePart:'';
   let fmt=q.match(/\(?\b(ID|INDO|I|HK|MY|M|DEC|E|US)\b\)?\s*,?\s*Agent\s*:/i)?.[1]||q.match(/\(\s*(ID|INDO|I|HK|MY|M|DEC|E|US)\s*\)/i)?.[1]||'';
   fmt=({ID:'indo',INDO:'indo',I:'indo',HK:'hk',MY:'malay',M:'malay',DEC:'decimal',E:'decimal',US:'american'})[fmt.toUpperCase()]||'';
   const candidateLines=lines.filter(x=>!versus.test(x)&&/\(\s*\d/.test(x));
   let matched=new Set();for(const x of candidateLines){let s=choice(x.split('(')[0],home,away);if(s==='home'||s==='away')matched.add(s);}
   let selection=matched.size===1?[...matched][0]:'';
   const code=ref?.[1]?.toUpperCase().replace('/','');let market=code==='HDP'?'ah':code==='OU'?'ou':code==='1X2'?'1x2':detectMarket(q);
   if(!market&&price&&baseline&&selection)market='ah';
   const cleanNum=x=>String(x||'').replace(/\s/g,'').replace(',','.');
   let line=cleanNum(price?.[1]),odds=cleanNum(price?.[2]);
   if(market==='ou'){let ou=q.match(/\b(over|under)\s*([\d.]+)(?:\s*[@©]\s*([+-]?\s*\d+(?:[.,]\d+)?))?/i);selection=ou?.[1].toLowerCase()||'';line=ou?.[2]||'';if(ou?.[3])odds=cleanNum(ou[3]);}
   if(!odds&&market==='1x2'){let m=q.match(/(?:\bOdds\s*:|@)\s*([+-]?\d+\.\d+)\s*\(?\s*(?:ID|INDO|HK|MY|DEC|US)\b/i);odds=m?.[1]||'';}
   let stake=amount?positive(amount[1].replace(/,/g,'')):value(q,'Actual Stake|Stake|Bet Amount');
   let league=q.match(/\b(?:SPAIN CUP|COPA DEL REY|ITALY SERIE A|ENGLISH CHAMPIONSHIP|PREMIER LEAGUE)\b/i)?.[0]||lines.find(x=>/^[A-Z]+\s+(?:CUP|LEAGUE)$/i.test(x))||'';
   let t={home,away,date,datePart,league,market,selection,line,period:detectPeriod(q),odds,format:fmt,printedFormat:fmt,isLive:!!baseline,baseH:baseline?+baseline[1]:null,baseA:baseline?+baseline[2]:null,printedScore:result?.[4]!==undefined&&result?.[5]!==undefined?[+result[4],+result[5]]:null};
   return {type:'single',receipt:true,layout:'strip',ticketId:ref?ref[0].replace(/\s/g,''):'',stake,stakeAssumed:!!amount,expectedLegs:1,raw,notes:[],legs:[{ticket:t,rule:baseline?(market==='ah'?'compare':'unknown'):'period',baseH:t.baseH,baseA:t.baseA,fixtureId:'',provider:'',api:null,result:null,period:null,note:date?'':'Konfirmasi tahun pertandingan.'}]};
 }
 function semanticSingle(raw,base={}){
   const q=normalize(raw).replace(/^Bet:\s*(Type|ID)\s*:/gim,'Bet $1:').split('---OCR VALUE COLUMN---')[0],lines=q.split('\n').map(x=>x.trim()).filter(Boolean),t={...base};
   const field=(names)=>{let re=new RegExp('^(?:'+names+')\\s*[:|=]\\s*(.+)$','i');for(let i=0;i<lines.length;i++){let m=lines[i].match(re);if(m)return m[1].trim();if(new RegExp('^(?:'+names+')\\s*[:|=]?$', 'i').test(lines[i])&&lines[i+1])return lines[i+1];}return '';};
   const home=field('Home Team|Home|Tuan Rumah'),away=field('Away Team|Away|Tim Tamu');
   if(!t.home&&home)t.home=home;if(!t.away&&away)t.away=away;
   const fixture=field('Match|Fixture|Event|Pertandingan');if(fixture&&versus.test(fixture)){let [h,a]=fixture.split(versus);if(h&&a){t.home=h.trim();t.away=a.trim();}}
   for(const side of ['home','away'])if(t[side])t[side]=t[side].replace(/^(?:match|fixture|event|pertandingan)\s*[:|=]\s*/i,'').replace(/\s*\((?:ET|PEN)\)\s*$/i,'').trim();
   let l=field('League|Competition|Liga|Kompetisi');if(l)t.league=l;else if(!t.league)t.league=lines.find(x=>leagueRe.test(x)&&!versus.test(x))?.replace(/^\d+\s*[|:]?\s*/,'')||'';
   const marketText=field('Market|Bet Type|Type|Jenis Taruhan'),pickText=field('Selection|Bet|Pick|Choice|Pilihan(?: Bet)?|Team Selected');
   let market=detectMarket(marketText)||detectMarket(pickText);if(!market&&/^(?:home\s*[/–-]\s*away|match result|full time result|moneyline)$/i.test(marketText))market='1x2';
   if(!market&&/^(?:home|away|draw|seri)(?:\s+win)?$/i.test(pickText))market='1x2';
   if(!market&&pickText&&/\bwin\b/i.test(pickText)&&choice(pickText,t.home,t.away))market='1x2';
   if(market)t.market=market;
   if(pickText){if(t.market==='1x2'){let c=choice(pickText.replace(/\s*@\s*Live.*$/i,''),t.home,t.away);if(c)t.selection=c;}
   if(t.market==='ah'){let n=pickText.match(/^(.*?)\s*([+-]\s*\d+(?:[.,]\d+)?)(?:\s|$)/);if(n){let c=choice(n[1].replace(/\s*@\s*Live/i,''),t.home,t.away);if(c){t.selection=c;t.line=n[2].replace(/\s/g,'').replace(',','.');}}else {let c=choice(pickText,t.home,t.away);if(c)t.selection=c;}}
   if(t.market==='ou'){let n=pickText.match(/\b(over|under)\s*(?:@?Live\s*)?(\d+(?:[.,]\d+)?)?/i);if(n){t.selection=n[1].toLowerCase();if(n[2])t.line=n[2].replace(',','.');}}
   if(t.market==='btts'&&/^(yes|no|ya|tidak)$/i.test(pickText))t.selection=/^(yes|ya)$/i.test(pickText)?'yes':'no';
   if(t.market==='cs'&&/\d+\s*:\s*\d+/.test(pickText)){t.selection='score';t.line=pickText.match(/\d+\s*:\s*\d+/)[0];}}
   const line=field('Line|Handicap|Goal Line|Total Goals|Garis');if(['ah','ou'].includes(t.market)&&/^[+-]?\d+(?:[.,]\d+)?$/.test(line))t.line=line.replace(',','.');
   const periodText=field('Period|Match Period|Time Period|Periode');t.period=detectPeriod(periodText+' '+marketText+' '+lines.filter(x=>versus.test(x)).join(' ')+(t.period&&t.period!=='FT'?' '+({'HT':'1H','2H':'2H','ET':'(ET)','ET1':'ET1','ET2':'ET2','PEN':'(PEN)'})[t.period]:''));
   const odds=field('Odds|Price|Harga Odds|Odds Asli'),fmt=oddsFormat(odds)||oddsFormat(field('Odds Format|Format Odds|Odds Type'));
   const v=odds.match(/^([+-]?\d+(?:[.,]\d+)?)\s*(?:\([^)]*\)|[A-Za-z ]*)?$/);
   if(v&&fmt){t.odds=v[1].replace(',','.');t.format=fmt;t.printedFormat=fmt;delete t.rawOdds;}
   const matchDate=field('Match Date|Kickoff|Kick Off|Fixture Date|Event Date|Tanggal Pertandingan|Jadwal|Match Time');
   if(matchDate){let iso=matchDate.match(/\b(20\d{2}-\d{2}-\d{2})\b/);let dm=matchDate.match(dtRe);if(iso)t.date=iso[1];else if(dm)Object.assign(t,dateFields(dm));let tm=matchDate.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);if(tm)t.kickoff=tm[0];}
   return t;
 }
 function parseTicket(raw,mode='auto'){
  raw=String(raw||'');const strip=parseStrip(raw);if(strip&&mode!=='parlay')return strip;const receipt=parseReceipt(raw);if(receipt)return receipt;let main=raw.split('---OCR VALUE COLUMN---')[0],clean=main.replace(/[–—]/g,'-').replace(/^[|_]+\s*/gm,'');
  const explicitParlay=/\b(parlay|accumulator|multi\s*bet|mix\s*parlay|combination bet|multiple bet)\b/i.test(clean);let found=A.parseLegs(raw),whole=A.correction(E.parse(raw)).ticket;
  let matchCount=(clean.match(/[^\n]+(?:\s-vs-\s|\s+vs\.?\s+)[^\n]+/gi)||[]).length;
  // If OCR fails to find a market or odds in a leg, preserve the fixture and permit a correction.
  if(!found.length&&whole.home&&whole.away)found=[whole];
  let isParlay=mode==='parlay'||explicitParlay||matchCount>1||found.length>1;
  if(!isParlay){let t=semanticSingle(raw,whole);if(t.home&&t.away)found=[t];whole=t;}
  if(isParlay&&found.length>1)found=found.map(t=>({...t,stake:'',maxPayout:''}));
  let printedStake=value(clean,'Stake'),actualStake=value(clean,'Actual Stake');let stake=printedStake||actualStake||(isParlay?value(clean,'Total Stake|Bet Amount|Wager')||positive(whole.stake):positive(whole.stake)||value(clean,'Bet Amount|Wager|Modal|Taruhan'));
  let max=isParlay?value(clean,'Max(?:imum)? Payout|Potential Payout|Potential Return|Total Payout|To Win')||positive(whole.maxPayout):positive(whole.maxPayout)||value(clean,'Max(?:imum)? Payout|Potential Payout|Potential Return|Est(?:imated)?[. ]*Payout|Bayaran Maksimal');
  let totalOdds=isParlay?value(clean,'Total Odds|Combined Odds|Parlay Odds'):null;
  // Explicit combined odds are interpreted as decimal only when a matching return is present.
  if(totalOdds&&stake&&max&&Math.abs(stake*totalOdds-max)>Math.max(.02,max*.005))totalOdds=null;
  const legs=found.map(t=>{let x={...t};const fmt=E.decimal(x.odds,x.format);if(!fmt&&isParlay&&x.odds&&/\b(?:decimal|european)\b/i.test(clean)&&positive(x.odds)>1)x.format='decimal';return {ticket:x,rule:x.isLive?(x.unsignedLine?'compare':x.market==='ah'&&x.period==='FT'&&Number.isInteger(x.baseH)&&Number.isInteger(x.baseA)?'baseline':x.zeroBaseline?'period':x.market==='ou'||x.market==='1x2'?'period':'unknown'):'period',baseH:x.baseH??0,baseA:x.baseA??0,fixtureId:'',provider:'',api:null,result:null,period:null,note:''};});
  // If a parlay is explicitly recognized but OCR parsed fewer than two legs, do not silently settle it as a single.
  return {type:isParlay?'parlay':'single',stake,printedStake,actualStake,maxPayout:max,printedPayout:finite(whole.maxPayout)??max,printedReturn:finite(whole.printedReturn),totalOdds,rawOdds:whole.rawOdds||'',ticketStatus:whole.ticketStatus||'',ticketId:clean.match(/(?:Ref(?:erence)?\s*(?:No|Number)|Ticket\s*(?:No|ID|Number)|Bet\s*ID|No\s*Tiket)\s*[:|=]?\s*([A-Za-z0-9-]{5,})/i)?.[1]||whole.ticketId||'',legs,expectedLegs:Math.max(matchCount,legs.length,isParlay?2:1),raw,notes:[]};
 }
 function validate(t){const c={'ou':['over','under'],'ah':['home','away'],'1x2':['home','away','draw'],'btts':['yes','no'],'cs':['score']};return Object.hasOwn(c,t.market)&&c[t.market].includes(t.selection);}
 function missing(t){let a=[];if(!t.home||!t.away)a.push('nama tim');if(!t.date&&!t.datePart)a.push('tanggal');if(!t.market)a.push('market');if(!Object.hasOwn(periods,t.period))a.push('periode');if(!validate(t))a.push('pilihan');if(['ou','ah','cs'].includes(t.market)&&String(t.line??'').trim()==='')a.push('garis');if(!E.decimal(t.odds,t.format))a.push('odds');return [...new Set(a)];}
 function quality(r){let count=r.legs.length,full=r.legs.filter(l=>!missing(l.ticket).length).length,fields=r.legs.reduce((n,l)=>n+6-missing(l.ticket).length,0);let validProduct=r.type==='parlay'&&r.totalOdds&&r.legs.every(l=>E.decimal(l.ticket.odds,l.ticket.format))&&Math.abs(r.legs.reduce((n,l)=>n*E.decimal(l.ticket.odds,l.ticket.format),1)-r.totalOdds)<Math.max(.001,r.totalOdds*.000005);return (r.layout?25:0)+count*12+full*12+fields*3+(r.stake?7:0)+(r.ticketId?3:0)+(validProduct?16:0)-(Math.max(0,r.expectedLegs-count)*8);}
 function complete(r){return r.legs.length>=r.expectedLegs&&r.legs.length>0&&r.stake&&r.legs.every(l=>!missing(l.ticket).length)&&!(r.type==='parlay'&&r.totalOdds&&Math.abs(r.legs.reduce((n,l)=>n*E.decimal(l.ticket.odds,l.ticket.format),1)-r.totalOdds)>Math.max(.001,r.totalOdds*.000005));}
 function bestRead(candidates,mode='auto'){
   let sorted=candidates.map(c=>({...c,record:parseTicket(c.text,mode)})).sort((a,b)=>quality(b.record)-quality(a.record)||Number(b.confidence||0)-Number(a.confidence||0));let best=sorted[0];
   if(!best)return best;
   if(best.record.type==='single'){
     const r=best.record,t=r.legs[0]?.ticket;if(!t)return best;
     const peers=sorted.filter(x=>x.record.type==='single'&&x.record.legs.length===1&&(!r.ticketId||!x.record.ticketId||r.ticketId===x.record.ticketId)&&near(x.record.legs[0].ticket.home,t.home)===0&&near(x.record.legs[0].ticket.away,t.away)===0);
     const ts=peers.map(x=>x.record.legs[0].ticket);
     for(const field of ['market','selection','line','league','date','datePart','kickoff']){const vals=[...new Set(ts.filter(o=>!t.market||!o.market||o.market===t.market).map(o=>o[field]).filter(Boolean))];if(!t[field]&&vals.length===1&&!(field==='line'&&t.unsignedLine))t[field]=vals[0];}
     const prices=[...new Map(ts.filter(o=>E.decimal(o.odds,o.format)).map(o=>[original(o)+'|'+originalFormat(o),o])).values()];
     if(!E.decimal(t.odds,t.format)&&prices.length===1){for(const k of ['odds','format','rawOdds','printedFormat']){if(prices[0][k]!==undefined)t[k]=prices[0][k];}}
     for(const k of ['stake','maxPayout','ticketId']){let vals=[...new Set(peers.map(x=>x.record[k]).filter(Boolean))];if(!r[k]&&vals.length===1)r[k]=vals[0];}
     return best;
   }
   if(best.record.layout!=='receipt')return best;
   const rec=best.record,peers=sorted.filter(x=>x.record.layout==='receipt'&&(!rec.ticketId||!x.record.ticketId||rec.ticketId===x.record.ticketId));
   const same=(a,b)=>{let h=near(a.home,b.home),v=near(a.away,b.away);if(a.datePart&&b.datePart&&a.datePart!==b.datePart)return false;if(h===0&&v===0)return true;const prefix=(x,y)=>{let q=String(x).toLowerCase(),r=String(y).toLowerCase();return Math.min(q.length,r.length)>=7&&(q.startsWith(r+' ')||r.startsWith(q+' '));};if(a.datePart&&a.datePart===b.datePart&&((h===0&&prefix(a.away,b.away))||(v===0&&prefix(a.home,b.home))))return true;return !!a.datePart&&a.datePart===b.datePart&&teamKey(a.home).length>=6&&teamKey(a.away).length>=6&&((h<=1&&v<=1)||(h===0&&v<=2)||(v===0&&h<=2));};
   for(const l of rec.legs){let t=l.ticket,others=peers.flatMap(x=>{let matches=x.record.legs.filter(y=>same(t,y.ticket));return matches.length===1?[matches[0].ticket]:[];});
     for(const [field,other] of [['home','away'],['away','home']]){let longer=[...new Set(others.filter(o=>A.norm(o[other])===A.norm(t[other])&&o[field].toLowerCase().startsWith(t[field].toLowerCase()+' ')).map(o=>o[field]))];if(longer.length===1)t[field]=longer[0];}
     for(const field of ['league','datePart','date','kickoff','market']){let vals=[...new Set(others.map(o=>o[field]).filter(Boolean))];if(!t[field]&&vals.length===1&&!(field==='line'&&t.unsignedLine))t[field]=vals[0];}
     let compatible=others.filter(o=>o.market===t.market);
     for(const field of ['selection','line']){let vals=[...new Set(compatible.map(o=>o[field]).filter(Boolean))];if(!t[field]&&vals.length===1&&!(field==='line'&&t.unsignedLine))t[field]=vals[0];}
     if(t.printedFormat&&t.printedFormat!=='decimal')continue; t.oddsEvidence=[...new Set(others.filter(o=>!o.printedFormat||o.printedFormat==='decimal').flatMap(o=>[...(o.oddsEvidence||[]),E.decimal(o.odds,o.format)]).filter(x=>x>1))];
     if(!t.odds&&t.oddsEvidence.length===1){t.odds=t.oddsEvidence[0];t.format='decimal';}
   }
   for(const field of ['stake','totalOdds','maxPayout','ticketId']){let vals=[...new Set(peers.map(o=>o.record[field]).filter(Boolean))];if(!rec[field]&&vals.length===1)rec[field]=vals[0];}
   // If printed combined odds exist, choose a unique combination of numbers actually read across passes.
   const choices=rec.legs.map(l=>l.ticket.oddsEvidence||[]), combinations=choices.reduce((n,x)=>n*x.length,1);
   if(rec.totalOdds&&rec.legs.every(l=>!l.ticket.printedFormat||l.ticket.printedFormat==='decimal')&&rec.legs.length===rec.expectedLegs&&combinations>0&&combinations<=256){
     let matches=[];function visit(i,p,sofar){if(i===choices.length){if(Math.abs(p-rec.totalOdds)<=Math.max(.001,rec.totalOdds*.000005))matches.push(sofar);return;}for(const x of choices[i])visit(i+1,p*x,[...sofar,x]);}visit(0,1,[]);
     if(matches.length===1)rec.legs.forEach((l,i)=>{l.ticket.odds=matches[0][i];l.ticket.format='decimal';});
   }
   return best;
 }
 function evaluateLeg(l){
  l.result=null;l.period=null;if(l.visionConflicts?.length)return {label:'OCR / AI PERLU CEK',state:'review',reason:l.visionConflicts.join(' · ')};const unread=missing(l.ticket).filter(x=>x!=='odds'&&(x!=='tanggal'||!l.api));if(unread.length)return {label:'OCR PERLU CEK',state:'review',reason:'Belum terbaca: '+unread.join(', ')+'.'};if(!l.api){if(!E.decimal(l.ticket.odds,l.ticket.format))return {label:'OCR ODDS PERLU CEK',state:'review',reason:'Odds atau format odds belum lengkap. '+(l.note||'')};return {label:'MENUNGGU DATA',state:'pending',reason:l.note||'Mencari pertandingan.'};}
  const t=l.ticket,f=l.api;
  if(l.visionDateDisagreement){
    const v=l.visionDateDisagreement,actual=String(f.fixture?.date||'').slice(5,10);
    // Resolve only when the verified fixture's UTC date is the AI date, while OCR
    // is at most one adjacent day away. Otherwise no settlement on this row.
    if(actual!==v.ai)return {label:'TANGGAL PERLU CEK',state:'review',reason:'Tanggal OCR dan AI berbeda; tanggal UTC belum menguatkan pembacaan AI.'};
  }
  const p=A.periodScore(f,t.period);l.period=p;const st=f.fixture?.status?.short;
  if(p.status!=='final'){return {label:['1H','HT','2H','ET','BT','P','LIVE'].includes(st)?'LIVE':'MENUNGGU',state:['1H','HT','2H','ET','BT','P','LIVE'].includes(st)?'live':'pending',reason:p.reason};}
  if(['ah','ou','cs'].includes(t.market)&&String(t.line??'').trim()==='')return {label:'PERLU CEK',state:'review',reason:t.unsignedLine?'Tanda handicap belum tercetak atau belum pasti.':'Garis taruhan belum terbaca.'};
  if(!validate(t)||!['period','baseline','compare'].includes(l.rule))return {label:'PERLU CEK',state:'review',reason:l.rule==='unknown'?'Periksa aturan skor taruhan live.':'Periksa pilihan market dan odds.'};
  let h=p.score[0],a=p.score[1];if(l.rule==='baseline'){let bh=finite(l.baseH),ba=finite(l.baseA);if(!Number.isInteger(bh)||!Number.isInteger(ba)||bh<0||ba<0||bh>h||ba>a)return {label:'PERLU CEK',state:'review',reason:'Baseline skor belum valid.'};h-=bh;a-=ba;}
  try{if(l.rule==='compare'){
    const bh=finite(l.baseH),ba=finite(l.baseA);if(!Number.isInteger(bh)||!Number.isInteger(ba)||bh<0||ba<0||bh>h||ba>a)return {label:'PERLU CEK',state:'review',reason:'Skor awal tidak konsisten.'};
    const c1=A.factor({...t,odds:2,format:'decimal'},h,a,'final'),c2=A.factor({...t,odds:2,format:'decimal'},h-bh,a-ba,'final');
    if(c1.label!==c2.label)return {label:'PERLU CEK',state:'review',reason:'Aturan skor awal dan skor penuh menghasilkan settlement berbeda.'};
 }
 const d=E.decimal(t.odds,t.format),classification=A.factor({...t,odds:2,format:'decimal'},h,a,'final');const label=classification.label;let f=d?A.factor(t,h,a,'final'):['FULL LOSE','HALF LOSE','PUSH'].includes(label)?classification:{label,payout:null,profit:null};l.result=f;return {label,state:label.includes('WIN')?'win':label.includes('LOSE')?'lose':'push',reason:l.rule==='baseline'?'Skor setelah taruhan '+h+' : '+a+'.':l.rule==='compare'?'Skor penuh dan perubahan skor menghasilkan status yang sama.':'Estimasi berdasarkan skor periode.'};}catch(e){return {label:'PERLU CEK',state:'review',reason:e.message};}
 }
 function summarizeCore(rec){
  let legs=rec.legs||[],stake=positive(rec.type==='single'?rec.actualStake??rec.stake:rec.stake),known=legs.length>0&&legs.every(l=>!!E.decimal(l.ticket.odds,l.ticket.format)),odds=known?legs.reduce((n,l)=>n*E.decimal(l.ticket.odds,l.ticket.format),1):positive(rec.totalOdds);
  if(rec.type==='parlay'&&legs.length<rec.expectedLegs)odds=positive(rec.totalOdds);if(rec.type==='single')odds=legs.length===1?E.decimal(legs[0].ticket.odds,legs[0].ticket.format):null;
  let printed=positive(rec.totalOdds),coherent=rec.receipt&&known&&legs.length===rec.expectedLegs&&printed&&Math.abs(printed-odds)<=Math.max(.001,odds*.000005);
  const printedVerified=rec.type==='parlay'&&printed&&stake&&positive(rec.maxPayout)&&Math.abs(stake*printed-rec.maxPayout)<=Math.max(.02,rec.maxPayout*.000005);
  if(coherent||printedVerified)odds=printed;else if(rec.receipt&&known&&printed&&!coherent)odds=null;
  let max=stake&&odds?stake*odds:null;
  if((coherent||printedVerified)&&positive(rec.maxPayout)&&Math.abs(rec.maxPayout-max)<=Math.max(.02,max*.000005))max=rec.maxPayout;
  let out={odds,max,stake,payout:null,profit:null,label:'MENUNGGU',state:'pending'};if(rec.visionConflicts?.length){out.label='OCR / AI PERLU CEK';out.state='review';return out;}
  if(rec.type==='single'&&legs.length!==1){out.label='PERLU CEK';out.state='review';return out;}let states=legs.map(l=>l.state||'pending');if(rec.receipt&&known&&printed&&!coherent){out.label='PERLU CEK ODDS';out.state='review';return out;}if(rec.type==='parlay'&&legs.length<Math.max(2,rec.expectedLegs||2)){out.label='PERLU CEK';out.state='review';return out;}
  let same=rec.type==='parlay'&&new Set(legs.map(l=>l.fixtureId).filter(Boolean)).size<legs.filter(l=>l.fixtureId).length;
  if(same){out.label='PERLU CEK';out.state='review';return out;}
  if(!legs.length){out.label='PERLU CEK';out.state='review';return out;}
  if(legs.some(l=>l.result?.payout===0)){out.label='FULL LOSE';out.state='lose';if(stake){out.payout=0;out.profit=-stake;}return out;}
  if(legs.every(l=>l.result)){
    if(rec.type==='single'){out.label=legs[0].result.label;out.state=legs[0].state;if(stake&&legs[0].result.payout!==null){out.payout=stake*legs[0].result.payout;out.profit=out.payout-stake;}return out;}
    if(legs.some(l=>l.result.payout===null)){out.label='SELESAI · ODDS KURANG';out.state='review';return out;}
    const f=legs.reduce((n,l)=>n*l.result.payout,1);out.label=f>1?(legs.every(l=>l.result.label==='FULL WIN')?'FULL WIN':'PARTIAL WIN'):f<1?'PARTIAL LOSE':'PUSH / VOID';out.state=f>1?'win':f<1?'lose':'push';if(stake){out.payout=coherent&&legs.every(l=>l.result.label==='FULL WIN')?max:stake*f;out.profit=out.payout-stake;}return out;}
  if(states.includes('review')){out.label='PERLU CEK';out.state='review';}else if(states.includes('live')){out.label='LIVE';out.state='live';}return out;
 }
 function summarize(rec){const out=summarizeCore(rec);if(rec.moneyConflicts?.length){out.odds=null;out.max=null;out.payout=null;out.profit=null;out.moneyReview=true;}return out;}
 function conversions(d){if(!d||d<=1)return null;let b=d-1;return {decimal:d,indo:b>=1?b:-1/b,malay:b<=1?b:-1/b,hk:b,american:b>=1?b*100:-100/b};}
 function printedEstimate(rec){if(rec.layout!=='strip'||rec.legs.length!==1)return null;let l=rec.legs[0],t=l.ticket,p=t.printedScore;if(!Array.isArray(p)||p.length!==2||!validate(t)||!positive(rec.stake)||!E.decimal(t.odds,t.format))return null;try{let a=E.calc({...t,stake:rec.stake},p[0],p[1],'final');if(l.rule==='compare'){let b=E.calc({...t,stake:rec.stake},p[0]-l.baseH,p[1]-l.baseA,'final');if(a.label!==b.label)return null;}else if(l.rule==='baseline'){a=E.calc({...t,stake:rec.stake},p[0]-l.baseH,p[1]-l.baseA,'final');}else if(l.rule!=='period')return null;return a;}catch{return null;}}
 const api={original,originalFormat,detectPeriod,semanticSingle,bestRead,quality,complete,missing,printedEstimate,conversions,parseStrip,parseReceipt,parseTicket,evaluateLeg,summarize,markets,periods,pick,positive};if(typeof module!=='undefined')module.exports=api;else root.TicketModel=api;
})(globalThis);
