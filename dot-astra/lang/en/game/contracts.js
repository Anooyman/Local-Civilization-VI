// 双边交易：交割现货，清算分期，按方向授予通行权。
// 草稿仅属于当前谈判；G.deal 中的已签文本、履约记录和保证金可随局存档。
const DEAL=(()=>{
 const goods=stockKeys14, spot=["gold",...goods], rows=["gold","gpt",...goods];
 const name={...GOODS,gold:"Gold",gpt:"Per turn",iron:"Iron",silk:"Silk",salt:"Salt",open:"Open Borders"};
 const status={done:"Delivered",expired:"Expired",war:"Ended by war",fallen:"Partner eliminated",debt:"Our default",refused:"Their default"};
 const num=(v,n=1e7)=>Number.isInteger(v)&&v>=0&&v<=n;
 const side=()=>({...Object.fromEntries(rows.map(k=>[k,0])),open:false});
 const times=()=>[...new Set([3,6,9].map(n=>Math.min(n,MAX-G.turn+1)))];
 const blank=()=>({give:side(),take:side(),term:Math.min(6,MAX-G.turn+1)});
 const fresh=d=>({term:d.term,give:{...d.give},take:{...d.take}});
 const ongoing=d=>!!(d.give.open||d.take.open||d.give.gpt||d.take.gpt);
 const offered=s=>s.open||rows.some(k=>s[k]>0);
 const max=k=>k==="gpt"?12:k==="gold"?999:99;
 const stock=(f,k)=>k==="gold"?G.ps[f].gold:stock14(f,k);
 const admitted=(f,k)=>!strategic14.includes(k)||discovered14(0,k)&&discovered14(f,k);
 const marketGoods=f=>goods.filter(k=>admitted(f,k)&&(stock(0,k)>0||stock(f,k)>0));
 const moveGoods=(f,k,n)=>{
   if(k==="coal")G.ps[f].coal12=stock(f,k)+n;
   else G.ps[f].stock[k]=stock(f,k)+n
 };
 const known=f=>opponents.includes(f);
 const activeFor=f=>(G.deal?.live||[]).filter(d=>(f===0||d.f===f)&&d.until>G.turn);
 const current=d=>towns(0).length&&towns(d.f).length&&!war(0,d.f);
 const foe=f=>FA.some((_,i)=>i!==f&&towns(i).length&&war(f,i));
 const capFor=f=>towns(f)[0];
 const hasKey=(o,k)=>typeof k==="string"&&Object.hasOwn(o,k);
 function init(){G.deal={live:[],past:[],mail:nations.map(()=>null),block:nations.map(()=>0),paid:0}}
 function sideOK(s){return !!s&&typeof s.open==="boolean"&&rows.every(k=>num(s[k],max(k))||(!["gold","gpt","silk","salt","iron"].includes(k)&&s[k]===undefined))}
 function formOK(d){
   return !!d&&sideOK(d.give)&&sideOK(d.take)&&d.pact===undefined&&num(d.term,9)&&d.term>0&&
     !rows.some(k=>d.give[k]&&d.take[k])
 }
 function valid(s){
   try{
     const b=s.deal;
     if(!b||!Array.isArray(b.mail)||b.mail.length!==FA.length||!b.mail.every((m,i)=>m===null||(known(i)&&goods.includes(m.k)&&num(m.until,MAX+1)))||!num(b.paid,s.turn)||!Array.isArray(b.live)||b.live.length>opponents.length*3||!Array.isArray(b.past)||b.past.length>12||
          !Array.isArray(b.block)||b.block.length!==FA.length||!b.block.every(t=>num(t,MAX+8)))return false;
     const check=d=>formOK(d)&&known(d.f)&&num(d.from,s.turn)&&d.from>=1&&([3,6,9].includes(d.term)||d.term===MAX-d.from+1)&&
       !!((offered(d.give)&&offered(d.take)))&&
       d.until===d.from+(ongoing(d)?d.term:0)&&d.until<=MAX+1&&
       num(d.bond,d.term*(d.give.gpt+d.take.gpt))&&num(d.paid,d.term);
     if(!b.past.every(d=>check(d)&&hasKey(status,d.status)&&num(d.end,s.turn)&&d.end>=d.from&&d.end<=d.until&&d.bond===0))return false;
     for(const d of b.live){
       if(!check(d)||Object.hasOwn(d,"status")||Object.hasOwn(d,"end")||d.until<=s.turn||!ongoing(d)||s.rels[d.f-1].state==="war"||
          d.paid!==s.turn-d.from+Number(b.paid===s.turn)||d.bond>(d.term-d.paid)*(d.give.gpt+d.take.gpt))return false;
     }
     return opponents.every(f=>{
       const a=b.live.filter(d=>d.f===f);
       return a.length<=3&&a.filter(d=>d.give.open).length<=1&&a.filter(d=>d.take.open).length<=1
     })
   }catch{return false}
 }
 function canEnter(visitor,owner){
   if(visitor===owner||!(visitor===0&&known(owner)||owner===0&&known(visitor)))return false;
   return activeFor(visitor||owner).some(d=>current(d)&&(owner===0?d.give:d.take).open)
 }
 const payer=d=>d.give.gpt?0:d.f, rate=d=>d.give.gpt+d.take.gpt;
 // 现货不可撤回。用分期换取的现货差价须交保证金，抵扣末期约金，避免收货即宣战套利。
 const due=d=>Math.min(rate(d),Math.max(0,rate(d)*(d.term-d.paid)-d.bond));
 function net(f){
   if(G.deal?.paid===G.turn)return 0;
   return activeFor(f).reduce((n,d)=>n+(current(d)?due(d)*(payer(d)===f?-1:1):0),0)
 }
 function notePast(d,why){
   const b=G.deal;
   b.live=b.live.filter(x=>x!==d);
   if(d.bond){G.ps[why==="fallen"||why==="expired"?payer(d):d.f-payer(d)].gold+=d.bond;d.bond=0}
   b.past.unshift({...d,end:G.turn,status:why});b.past.length=Math.min(12,b.past.length);
   if(why!=="done")note("Trade with "+getname(d.f)+": "+status[why]+(why==="debt"||why==="refused"?". Talks suspended for 6 turns.":"."))
 }
 function cancel(a,b){
   if(!((a===0&&known(b))||(b===0&&known(a))))return;
   if(G.deal)G.deal.mail[a||b]=null;
   for(const d of G.deal?.live||[])if(d.f===(a||b))notePast(d,G.turn>=d.until?"expired":"war")
 }
 function start(){
   for(const f of opponents){
     const m=G.deal?.mail?.[f];
     if(m&&(m.until<=G.turn||!towns(f).length||war(0,f)))G.deal.mail[f]=null
   }
   for(const d of G.deal?.live||[]){
     if(G.turn>=d.until)notePast(d,"expired");
     else if(!towns(0).length||!towns(d.f).length)notePast(d,"fallen");
     else if(war(0,d.f))notePast(d,"war")
   }
 }
 function capture(){start()}
 function turn(f){
   const b=G.deal;
   if(f!==0||!b||b.paid===G.turn)return;
   start();b.paid=G.turn;
   // 先按签约顺序扣付，再统一入账，避免用同一期尚未到账的钱循环担保。
   const receipts=nations.map(()=>0);
   for(const d of b.live){
     const n=rate(d),a=payer(d),p=G.ps[a],dest=d.f-a;
     const payment=Math.min(due(d),p.gold);
     const escrow=Math.min(d.bond,n-payment);
     p.gold-=payment;d.bond-=escrow;receipts[dest]+=payment+escrow;
     if(payment+escrow<n){
       const r=rel(0,d.f);r.att=Math.max(-50,r.att-25);b.block[d.f]=G.turn+6;
       notePast(d,a===0?"debt":"refused")
     }else d.paid++
   }
   receipts.forEach((v,i)=>{G.ps[i].gold+=v})
 }

 // 库存越少，下一件货的边际价值越高；买入和卖出沿同一价格曲线计算。
 function unitValue(f,k,left,atWar=foe(f)){
   const v=strategic14.includes(k)?4+2*Number(armyStyle(f))+2*Number(atWar):k==="silk"?5+2*Number(studyStyle(f)):5;
   return left<2?v+4:left<5?v+1:left<9?v:Math.ceil(v/2)
 }
 function value(f,s,buy,atWar){
   let n=s.gold;
   for(const k of goods){
     const base=stock(f,k);
     for(let i=0;i<s[k];i++)n+=unitValue(f,k,base+(buy?i:-1-i),atWar)
   }
   return n
 }
 function blockedReason(f){
   if(!known(f)||!Intel.met(f))return "Meet this civilization first";
   if(G.end||!towns(0).length||!towns(f).length||G.turn===G.deal.paid)return "No negotiations available";
   if(war(0,f))return "Make peace first";
   if(G.deal.block[f]>G.turn)return "Default: talks suspended until turn "+G.deal.block[f];
   return ""
 }
 function inspect(f,d){
   const stop=reason=>({ok:false,reason}),invalid=blockedReason(f);
   if(invalid)return stop(invalid);
   if(!formOK(d)||!times().includes(d.term))return stop("Check quantities and duration. You cannot give and receive the same item.");
   const r=rel(0,f),a=d.give,b=d.take,n=d.term,live=activeFor(f);
   if(ongoing(d)&&live.length>=3)return stop("Up to three ongoing deals per partner. Instant trades are still available.");
   if((a.open&&canEnter(f,0))||(b.open&&canEnter(0,f)))return stop("The border is already open in that direction.");
   if(b.open&&r.att<10)return stop("They require 10 Favor to open borders.");
   if(!offered(a)&&!offered(b))return stop("Pick terms to see their valuation.");
   for(const k of spot){
     if(!a[k]&&!b[k])continue;
     if(!admitted(f,k))return stop("Both sides must discover the resource before trading.");
     if(strategic14.includes(k)&&((a[k]||0)+stock(f,k)>cap14(f)||(b[k]||0)+stock(0,k)>cap14(0)))return stop("This trade would exceed storage capacity.");
     if(a[k]>stock(0,k)||b[k]>stock(f,k))return stop((a[k]>stock(0,k)?"You":"They")+" lack "+name[k]+".")
   }
   const atWar=foe(f),markup=Math.max(106,Math.min(158,132-Math.floor(r.att/2)+(atWar?5:0)-(r.state==="trade"?6:0)));
   const incoming=value(f,a,true,atWar),outgoing=value(f,b,false,atWar);
   const offer=incoming+Math.floor(a.gpt*n*.85)+(a.open?Math.floor(n*(atWar?1.5:1)):0);
   const price=outgoing+b.gpt*n+(b.open?Math.ceil(n*(armyStyle(f)?2:1.5)):0);
   const ask=Math.ceil(price*markup/100),gap=ask-offer;
   const bond=a.gpt?Math.min(n*a.gpt,Math.max(0,outgoing-incoming)):b.gpt?Math.min(n*b.gpt,Math.max(0,incoming-outgoing)):0;
   const rr={ok:false,offer,ask,gap,price,bond,markup,atWar};
   if((a.gpt||b.gpt)){
     const i=a.gpt?0:f,h=i?b:a;
     const free=stock(i,"gold")-h.gold-bond;
     const dues=activeFor(i).filter(x=>payer(x)===i).reduce((n,x)=>n+due(x),0);
     if(free<0)return {...rr,reason:(i?"They":"You")+" cannot cover the required deposit of "+bond+" Gold."};
     if(free<dues+Math.min(h.gpt,n*h.gpt-bond))return {...rr,reason:(i?"They":"You")+" cannot afford the first payment."}
   }
   if(!offered(b))return {...rr,reason:a.gold?"Choose what to request in return.":"No offer yet. They can pay in Gold."};
   if(gap>0)return {...rr,reason:"They want another "+gap+" Gold in value."};
   return {...rr,ok:true,reason:"They accept these terms."}
 }
 function quote(f,d){
   const q=inspect(f,d);
   if(q.ok||q.gap===undefined)return q;
   const test=c=>{
     const r=inspect(f,c);
     if(!r.ok)return false;
     q.counter=c;return true
   };
   let c=fresh(d);
   if(!offered(c.take)){
     // 主动出售时，给出对方买得起的最高现款价；现款不能对倒。
     if(!c.give.gold){
       c.take.gold=Math.min(999,stock(f,"gold"),Math.floor(q.offer*100/q.markup));
       if(c.take.gold&&test(c))return q
     }
     for(const k of marketGoods(f)){
       if(c.give[k]||stock(f,k)===0)continue;
       c=fresh(d);c.take[k]=1;
       if(test(c))return q
     }
     return q
   }
   if(q.gap<=0)return q;
   // 优先满足原要求，再尝试分期、实物补价或降低要求中的现款；不代签。
   if(!d.take.gold){
     c.give.gold+=q.gap;if(test(c))return q
   }
   if(!d.take.gpt&&!d.take.gold)for(let g=d.give.gpt+1;g<=max("gpt");g++){
     c=fresh(d);c.give.gpt=g;if(test(c))return q
   }
   for(const k of marketGoods(f)){
     if(d.take[k])continue;
     c=fresh(d);
     while(c.give[k]<Math.min(max(k),stock(0,k),d.give[k]+8)){
       c.give[k]++;if(test(c)){
         if(d.take.gold){
           const updated=inspect(f,c);
           c.take.gold=Math.min(999,stock(f,"gold"),Math.floor(updated.offer*100/updated.markup)-updated.price+c.take.gold)
         }
         return q
       }
     }
   }
   if(d.take.gold){
     c=fresh(d);c.take.gold=Math.max(0,Math.floor(q.offer*100/q.markup)-q.price+d.take.gold);
     if(c.take.gold<d.take.gold&&test(c))return q
   }
   return q
 }
 function sign(f,d){
   const q=inspect(f,d);
   if(!q.ok)return false;
   const t={...fresh(d),f,from:G.turn,until:G.turn+(ongoing(d)?d.term:0),paid:0,bond:q.bond};
   const p=G.ps[0],x=G.ps[f];
   for(const k of goods){const delta=(d.take[k]||0)-(d.give[k]||0);if(delta){moveGoods(0,k,delta);moveGoods(f,k,-delta)}}
   const diff=d.take.gold-d.give.gold;
   p.gold+=diff;x.gold-=diff;
   if(t.bond)G.ps[payer(t)].gold-=t.bond;
   G.deal.mail[f]=null;
   if(ongoing(t))G.deal.live.push(t);else notePast(t,"done");
   const message14="Trade with "+getname(f)+(ongoing(t)?" for "+t.term+" turns":" (instant)")+": "+describe(t)+".";
   note(message14.length<260?message14:("Trade with "+getname(f)+": see Trade History for terms."));
   return true
 }

 // 单一草稿表：两列始终分别表示本方付出和对方付出。反报价只回填，不直接扣款。
 const label=s=>rows.filter(k=>s[k]).map(k=>s[k]+({gold:" Gold",gpt:" Gold/turn"}[k]||" "+name[k])).concat(s.open?["Open Borders"]:[]).join(", ");
 const describe=d=>[offered(d.give)&&("We give: "+label(d.give)),offered(d.take)&&("They give: "+label(d.take))].filter(Boolean).join("; ");
 const ledger=f=>G.deal.live.concat(G.deal.past).filter(d=>d.f===f);
 function history(f){
   const lines=ledger(f).map(d=>`<div style="border-top:1px solid var(--line);padding:7px 0">
   <div class="line"><strong class="${d.status?"gold":"mint"}">${d.status?status[d.status]:"Active · "+(d.until-G.turn)+" turns"}</strong>
   <small>Turn ${d.from}${d.status&&d.end!==d.from?" to "+d.end:""}${!d.status?" (signed)":""}</small></div>
   <div>${describe(d)}</div>${rate(d)?`<small>Paid ${d.paid}/${d.term} installments${d.bond?" · Deposit left "+d.bond:""}</small>`:""}</div>`).join("");
   return `<div class="box stack"><div class="line"><b class="gold">Trade with ${getname(f)}</b>${button("deal:"+f,"Draft a deal","small",!!blockedReason(f))}</div>${lines||"<small>No confirmed deals yet.</small>"}<small>Shows all active deals and the last 12 concluded deals across all partners.</small></div>`
 }
 function panel(f){
   if(!known(f)||!Intel.met(f)||!towns(f).length||!G.deal)return "";
   const why=blockedReason(f),live=activeFor(f);
   const detail=live.map(d=>(d.give.open||d.take.open?"Access":"Installments")+" "+(d.until-G.turn)+" turns").join(" · ");
   return `<div class="row grow">${button("deal:"+f,G.deal.mail[f]&&admitted(f,G.deal.mail[f].k)&&!why?"Talks · Seeking "+name[G.deal.mail[f].k]:"Negotiate","small primary",!!why)}${button("dealBook:"+f,"Deals · "+live.length,"small")}</div>${why||detail?`<small>${why||detail}</small>`:""}`
 }
 function ai(f){
   // 偏好决定询盘方向，不代替玩家签约。现价随库存和关系浮动。
   if(!known(f)||G.turn>=MAX||G.turn%12!==((f*2)%12)||blockedReason(f)||G.deal.mail[f])return;
   const d=suggestion(f),k=goods.find(k=>d?.give[k]);
   if(k&&d.take.gold&&stock(f,k)<6){
     G.deal.mail[f]={k,until:Math.min(MAX+1,G.turn+4)};
     note(getname(f)+" wants to buy "+name[k]+". Negotiate in Diplomacy. Prices vary.")
   }
 }
 function suggestion(f){
   const desired=marketGoods(f);
   desired.sort((a,b)=>unitValue(f,b,stock(f,b))-unitValue(f,a,stock(f,a)));
   const m=G.deal.mail[f];if(m&&admitted(f,m.k))desired.unshift(m.k);
   for(const k of desired){
     if(stock(0,k)<1)continue;
     const c=blank();c.give[k]=1;
     const q=quote(f,c);if(q.counter)return q.counter
   }
   for(const k of [...desired].reverse()){
     if(!stock(f,k))continue;
     const c=blank();c.take[k]=1;
     const q=quote(f,c);if(q.counter)return q.counter
   }
   const c=blank();c.take.open=true;return quote(f,c).counter
 }
 let session=null;
 function open(f=1,book=false){
   if(!known(f)||!Intel.met(f)||!towns(f).length)f=Intel.others().find(id=>towns(id).length);
   if(!G.deal||f===undefined||!towns(f).length){
    session=null;
    return show("Trade · No partners",'<div class="stack">'+(Intel.missing()?Intel.blank():'<p>No cities available for trade.</p>')+button("diplomacy","View diplomacy","primary")+'</div>')
   }
   session={g:G,t:G.turn,f,d:blank(),step:1};
   draw(book||!!blockedReason(f),true)
 }
 function draw(book=false,reset=false){
   const {f,d,step}=session,r=rel(0,f),scroll=reset?0:modal.scrollTop;
   const nav=`<div class="row">${Intel.others().filter(id=>towns(id).length).map(id=>button("deal:"+id,getname(id),"small "+(id===f?"primary":""))).join("")}</div><div class="line">${button("diplomacy","‹ Diplomacy","small plain")}<span>Favor ${r.att}</span>${book?"":button("dealBook:"+f,"Deals · "+activeFor(f).length,"small")}</div>`;
   if(book){
     show("Deals · "+getname(f),`<div class="stack">${nav}${history(f)}${blockedReason(f)?`<small>${blockedReason(f)}</small>`:""}</div>`);return
   }
   const q=quote(f,d),empty=!offered(d.give)&&!offered(d.take),hint=empty?suggestion(f):null;
   const pc=(b,k)=>{
     const id=b==="give"?0:f,n=d[b][k],avail=k==="gpt"?max(k):Math.min(max(k),stock(id,k)),op=b==="give"?"take":"give";
     const ctl="dealAmt:"+b+":"+k+":";
     const control=(dir,symbol,disabled)=>button(ctl+dir,symbol,"small",disabled).replace("<button ",'<button aria-label="'+(id?"They":"You")+(dir==="u"?" add ":" remove ")+name[k]+'" ');
     return `<div class="seaAmt">${control("d","−",!n)}
       <strong class="${n?"gold":"dim"}">${n||"0"}</strong>${control("u","+",n>=avail||d[op][k]>0)}</div>`
   };
   const passage=(b,visitor,owner)=>canEnter(visitor,owner)?"<small class='mint'>Open</small>":
      button("dealOpen:"+b,(d[b].open?"✓ ":"")+(!owner?"Let them enter":"Let us enter"),"small"+(d[b].open?" primary":""));
   const marketRows=marketGoods(f);
   const wants=marketRows.slice().sort((a,b)=>unitValue(f,b,stock(f,b))-unitValue(f,a,stock(f,a)))[0];
   const market=!wants?"No goods in stock to trade. Gold and Open Borders remain available.":`${getname(f)+" favors "+styleText(f)}${foe(f)?"; strategic goods cost more at war":""}. Top demand: ${name[wants]} (first unit worth ${unitValue(f,wants,stock(f,wants))} Gold).`;
   const reply=q.counter||hint;
   const deal=`<style>
   .seaDesk{gap:7px;line-height:1.55}.seaDesk .box{padding:9px 10px}.seaQuote>div{line-height:1.36}
   .seaQuote{display:grid;grid-template-columns:minmax(0,1fr) minmax(68px,.7fr) minmax(0,1fr);align-items:center;text-align:center;gap:6px 3px}
   .seaAmt{display:flex;justify-content:center;align-items:center;gap:3px}
   .seaAmt strong{min-width:28px;line-height:1;font-size:14px}
   .seaAmt button{padding:1px 5px;width:33px;min-height:32px;font-size:16px}
   .seaQuote small{display:block;font-size:11px;line-height:1.28}
   .seaQuote>button{padding:5px 1px}
   .seaBar{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
   .seaBar .small{padding:4px 8px;min-height:31px}
   @media(max-width:390px){.seaAmt strong{min-width:23px}.seaAmt button{width:26px}.seaQuote>button{font-size:11px}.seaQuote{font-size:13px}}
   </style><div class="stack seaDesk">${nav}
   <div class="seaBar"><b class="gold">Term</b>${times().map(t=>button("dealTerm:"+t,t+" turns","small"+(d.term===t?" primary":""))).join("")}<span style="flex:1"></span>${button("dealStep","Step ×"+step,"small")}</div>
   <div class="box seaQuote">
    <strong class="mint">We give</strong><small>Us / Them</small><strong style="color:${FA[f].light}">They give</strong>
    ${["gold","gpt",...marketRows].map(k=>pc("give",k)+`<div>${name[k]}<small>${k==="gpt"?"Gold · max 12":stock(0,k)+" / "+stock(f,k)}</small></div>`+pc("take",k)).join("")}
    ${passage("give",f,0)}<span>Access</span>${passage("take",0,f)}
   </div>
   <small>Open Borders allows passage through territory, not entry into City Centers.</small>
   <div class="box" aria-live="polite">
   <b class="${q.ok?"mint":empty?"gold":"pink"}">${q.reason}</b>
   ${q.ask===undefined?"":`<div>Offer value <b>${q.offer}</b> Gold · Asking <b>${q.ask}</b> Gold <small>Markup ${q.markup-100}%</small></div>`}
   ${q.bond?`<div class="gold">${d.give.gpt?"You":"They"} post a deposit of ${q.bond} Gold toward the final payments.</div>`:""}
   ${reply?`<div style="margin-top:5px"><b class="gold">${hint?"Request":"Counteroffer"} </b>${describe(reply)}</div>${button("dealCounter",hint?"Use request":"Use counteroffer","small primary")}`:""}
   ${q.ok?`<div>${describe(d)}${ongoing(d)?" · "+d.term+" turns":" · Instant delivery"}</div>`:""}
   </div>
   <div class="row grow">${button("dealReset","Reset","small")}${button("dealSign","Confirm deal","hot",!q.ok)}</div>
   <small>${market} Low stock and poor relations raise prices. They value installments at 85%.</small>
   <small>Goods and lump sums change hands immediately. Installments start this turn. War cancels the deal and sends the deposit to the payee. A missed payment uses the deposit first. Any remaining shortfall ends the deal, costs 25 Favor and suspends talks for 6 turns.</small>
   </div>`;
   show("Negotiate · "+getname(f),deal);modal.scrollTop=scroll
 }
 function act(action){
   if(typeof action!=="string"||!action.startsWith("deal"))return false;
   const [key,b,k,x]=action.split(":");
   if(key==="deal"||key==="dealBook"){open(+b||1,key==="dealBook");return true}
   if(!session||session.g!==G||session.t!==G.turn||blockedReason(session.f))return true;
   const {d,f}=session;
   if(key==="dealAmt"&&["give","take"].includes(b)&&rows.includes(k)&&admitted(session.f,k)){
     const n=k==="gpt"?max(k):Math.min(max(k),stock(b==="give"?0:f,k));
     if(!d[b==="give"?"take":"give"][k])d[b][k]=Math.min(n,Math.max(0,d[b][k]+(x==="u"?1:-1)*session.step))
   }else if(key==="dealTerm"&&times().includes(+b))d.term=+b;
   else if(key==="dealStep")session.step=({1:5,5:10,10:1})[session.step];
   else if(key==="dealOpen"&&["give","take"].includes(b))d[b].open=!d[b].open;
   else if(key==="dealCounter"){
     const c=quote(f,d).counter||(!offered(d.give)&&!offered(d.take)&&suggestion(f));
     if(c)session.d=c
   }else if(key==="dealReset")session.d=blank();
   else if(key==="dealSign"){
     if(sign(f,d)){
       session=null;update();show("Deal confirmed",`<div class="stack"><div class="box"><b class="mint">${describe(d)}</b><p>${ongoing(d)?"Effective this turn for "+d.term+" turns.":"Gold and goods exchanged."}</p></div>${button("diplomacy","Back to diplomacy","primary")}${history(f)}</div>`);return true
     }
   }else return true;
   draw();return true
 }
 return {init,start,turn,ai,capture,valid,open,act,panel,cancel,canEnter,net,blank,quote,sign}
})();
