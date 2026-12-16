/* Operational HUD. Game mutations still go through existing rules and actions. */
window.TidalHUD7=(()=>{
 let placed=false,drawer=-1,tab="all",closed=-1,last=null,summary,task,desktop,alerts,fullCity=-1;
 const categories={all:"All",district:"Districts",building:"Buildings",unit:"Units",wonder:"Wonders",end:"Projects"};
 const glyphs={found:"⚑",policy:"❖",tech:"✦",civic:"❖",city:"▣",unit:"⚑",end:"➜",result:"♜"};
 const byId=id=>document.getElementById(id);
 function node(tag,id,owner){const a=document.createElement(tag);a.id=id;owner.append(a);return a}
 function mount(){
  if(placed)return;placed=true;
  const chart=byId("chart");document.body.classList.add("hud7");
  chart.setAttribute("aria-label","Game map");
  summary=node("div","h7Tracker",chart);task=node("div","h7Task",chart);
  alerts=node("div","h7Alerts",chart);
  byId("panel").setAttribute("aria-label","Selection and city production");
  byId("chart").append(byId("lower"));
  byId("chart").append(byId("tools"));
  byId("crest").title="Civilization & Leader";
  const nav=document.querySelector("header .nav");
  nav.insertAdjacentHTML("beforeend",button("h7Menu","More","h7Top"));
  nav.querySelectorAll("button").forEach(b=>b.title=b.textContent);
  byId("main").addEventListener("pointerdown",e=>{if(e.target.id==="map"&&window.TidalHUD7)closed=-1})
 }
 function gameKind(k){return Wonders.is(k)?"wonder":zoned(k)?"district":ITEMS[k][4]?"unit":SpaceFlight.is(k)?"end":"building"}
 const safeText=t=>safe(String(t??""));
 function siteCount(c,k){return territory(c).filter(i=>legalSite(c,k,i)).length}
 function reasons(c,k){
  let x=typeof RESEARCH!=="undefined"?RESEARCH.requirements(c,k):[],base=buildBlock(c,k);
  if(base&&!x.some(t=>t.text===base.text))x=[base,...x];
  if(zoned(k)){
   const txt=zoneReason(c,k)||(!siteCount(c,k)?"No valid site within three tiles":"");
   if(txt&&!x.some(a=>a.text===txt||a.kind==="population"&&/population/i.test(txt)))x.push({kind:"land",key:k,text:txt});
  }
  if(Wonders.is(k)){
   const opt=Wonders.options(c).find(z=>z.id===k),why=opt?.why;if(why&&!x.some(t=>t.text===why))x.push({kind:"land",key:k,text:why});
  }
  return x;
 }
 function popHelp14(c,full=false){
  const cap=capZ(c),used=usedZones(c),free=cap-used,gate=nextZonePop(c);
  const message=free<0?"Existing slots retained":free===0?"No slots free":free+" free slot"+(free===1?"":"s");
  const next=gate<=13?"Next free slot at "+gate+" population":free<0?"All 5 slots claimed":"5-slot limit";
  const cost=c.pop<2?"Settlers require 2 population"+(c.q==="settler"?". Paused; progress kept.":""):"Settler cost on completion: 1 population ("+c.pop+" → "+(c.pop-1)+")";
  return '<div class="pop14" data-free="'+Math.max(0,free)+'"><div>'+message+' · '+next+'</div>'+(full?'<small>Slots at 1 / 4 / 7 / 10 / 13 population. Built, active and queued districts count.</small>':'')+'<div>'+cost+'</div></div>'
 }
 function queuePanel(c){
  let q=c.q,t=ITEMS[q],b=q==="trade"?null:buildBlock(c,q,{current:true}),leftover=q==="trade"?0:left(t[1],c.work,projectRate(c));
  const resource=stockKind(q),gap=stockCost(q)-stock14(c.f,resource);
  return `<section class="h7Current"><div class="h7Flex"><span><small>Current production</small><h3>${q==="trade"&&!c.tradeFocus?"No project":CIV.name(c.f,q)}</h3></span>
 <b>${b?"Paused":q==="trade"?"Idle":gap>0&&cityReady(c)?"Awaiting supplies":"About "+leftover+(leftover===1?" turn":" turns")}</b></div>
 ${q==="trade"?"":bar(c.work,Math.max(1,t[1]),"#f2b66f")}
 ${b?`<small class="pink">${safeText(b.text)}</small>`:""}
 ${gap>0?`<small class="pink">Need ${gap} more ${GOODS[resource]} to finish. ${button("supplies","Stockpiles","small")}</small>`:""}
 <div class="h7Row">${q!=="trade"&&!rushBlock(c)?button("rush:"+c.i,"Rush · "+hurry(c)+" Gold","small"):""}
 ${q!=="trade"?button("h7Cancel:"+c.i,"Cancel project","small"):""}</div>
 ${c.queue.length?`<div class="h7Queued"><b>Queue · ${c.queue.length}/4</b>${c.queue.map((k,n)=>`<div class="h7Flex"><span>${n+1}. ${CIV.name(c.f,k)}${zoned(k)?" · Ring "+dist(c.i,c.qsites[k]) :""}</span><div>${button("h7Prior:"+c.i+":"+n,"↑","h7Tiny",!n)} ${button("h7Remove:"+c.i+":"+n,"Remove","h7Tiny")}</div></div>`).join("")}</div>`:""}</section>`
 }
 function planCard(c,k,why){
  const t=ITEMS[k],type=gameKind(k),zone=type==="district",wonder=type==="wonder",label=CIV.name(c.f,k),active=c.q===k&&(k!=="trade"||c.tradeFocus),eta=t[1]?left(t[1],projectWork(c,k),projectRate(c,k)):null;
  const desc=CIV.describe(c.f,k);
  const links=why.filter(d=>["tech","civic"].includes(d.kind));
  const cmds=why.length||active?"":zone?
     button("citySite:"+c.i+":"+k,"Pick site","h7Do")+(!["trade",k].includes(c.q)&&c.queue.length<4?button("cityQueue:"+c.i+":"+k,"Queue site","h7Secondary"):""):
     wonder?button("wonder:"+c.i,"Plan wonder","h7Do"):
     button("queue:"+c.i+":"+k,"Start","h7Do")+(k!=="trade"&&c.q!=="trade"&&queueAllowed(c,k)?button("h7Append:"+c.i+":"+k,"+ Queue","h7Secondary"):"");
  return `<article class="h7Project ${why.length?"locked":""}"><div class="h7Flex">
    <strong>${why.length?"◇ ":""}${label}</strong><small>${active?"In progress":t[1]?t[1]+" Production":""}${stockCost(k)?" · "+stockCost(k)+" "+GOODS[stockKind(k)]:""}</small></div>
    ${why.length?`<div class="h7Why">${why.slice(0,4).map(t=>safeText(t.text)).join(" · ")}</div>`:`<div class="h7Description">${safeText(desc)}${c.q!==k&&c.invested?.[k]?" · Saved "+c.invested[k]+" Production":""}${eta?" · About "+eta+(eta===1?" turn":" turns"):""}</div>`}
    ${!why.length&&type==="building"?Buildings12.hint(c,k):""}
    ${links.length||cmds?`<div class="h7Row">${cmds}${links.map(t=>button("buildGate:"+t.kind+":"+t.key,(t.kind==="tech"?"Technology":"Civic")+" required ›","h7Secondary")).join("")}</div>`:""}</article>`;
 }
 function production(c){
  const detail=byId("detail"),scroll=byId("scroll"),top=scroll.scrollTop,a=income(c);
  const rows=keys(ITEMS).filter(k=>productionUnlocked(c,k)).filter(k=>k!=="trade"&&!done(c,k)&&!(zoned(k)&&c.ds.some(d=>d.k===k))&&!(upgrades[k]&&zoneTier(c.ds,upgrades[k].k)>=upgrades[k].level))
    .filter(k=>tab==="all"||gameKind(k)===tab)
    .map(k=>({k,why:reasons(c,k)})).sort((a,b)=>a.why.length-b.why.length);
  detail.innerHTML=`<div class="h7Prod"><header class="h7ProdTitle">
    <span><small>${getname(c.f)} · CITY PRODUCTION</small><h2>${(globalThis.HexNames?.city?.(c.name)??c.name)}</h2></span>${button("h7Close","×","h7Tiny")}
    </header><div class="h7Stats">${["food","prod","sci","culture","gold"].map(k=>`<span><small>${k==="prod"?"Prod.":YIELDS[k]}</small><b>${sg(a[k])}</b></span>`).join("")}</div>
    <div class="h7Meta">Pop. ${c.pop} / Housing ${homes(c)} · Specialty slots ${usedZones(c)} / ${capZ(c)} · Amenities ${sg(mood(c))}${a.faith?" · Faith +"+a.faith:""}</div>
    ${popHelp14(c,true)}
    ${tab==="district"&&c.ds.length?'<div class="h7Meta">'+c.ds.map(d=>'<b>'+CIV.name(c.f,d.k)+'</b> '+(DOUBLE_ZONE[d.k]||homeDistrict12(d.k)?zoneCaption(c,d):CIV.describe(c.f,d.k))).join("<br>")+"</div>":""}
    ${Buildings12.panel(c)}
    ${queuePanel(c)}
    <div class="h7Tabs">${keys(categories).map(id=>button("h7Tab:"+id,categories[id],"h7Tab "+(id===tab?"active":""))).join("")}</div>
    ${tab==="end"&&G.ps[c.f].mission?'<div class="h7Meta">'+SpaceFlight.label(G.ps[c.f])+'</div>':""}
    <div class="h7List">${rows.map(r=>planCard(c,r.k,r.why)).join("")||"<small>No unlocked projects left in this category.</small>"}</div>
    <div class="h7Row h7Mgmt">${button("labour:"+c.i,"Citizens","h7Secondary")}${button("cityLand:"+c.i,"Buy tiles","h7Secondary")}${button("civ","Policies","h7Secondary")}</div></div>`;
  scroll.scrollTop=top;
 }
 function city(c,t="all"){
  if(!c||c.f||G.end)return false;
  drawer=c.i;closed=-1;tab=t;byId("main").dataset.hudPanel="production";
  production(c);byId("scroll").scrollTop=0;return true
 }
 function refresh(state){
  last=state;mount();
  const c=state.city,u=state.unit;
  summary.innerHTML=RESEARCH.tracker("tech",state.science)+RESEARCH.tracker("civic",state.civic);
  const next=state.next,acts=next.kind==="end"||next.kind==="result"?next.action:next.kind==="found"&&canSettle(u)&&next.action==="ready:"+u.id?"settle":"nextPriority",confirm=next.kind!=="end"&&next.kind!=="result";
  task.innerHTML=survey?button("cancelSite","Cancel placement","h7Action"):`<div class="h7Prompt">
    <small>${confirm?"Up next · "+state.wait+" pending":state.skips?"Deferred "+state.skips:"Turn actions"}</small>
    ${button(acts,`<span>${glyphs[next.kind]||"➜"}</span><div><strong>${safeText(next.title)}</strong><small>${safeText(next.detail||"")}</small></div>`,"h7Action")}
    ${confirm?`<div class="h7Row">${button("skipPriority","Defer","h7Secondary")}${button("forceEnd","End anyway","h7Secondary")}</div>`:""}</div>`;
  alerts.innerHTML=beforeCapital(0)?(next.kind==="found"?`<span>Choose a site and select your Settler to found a capital</span>`:""):state.bulletins?.length?button("log",safeText(globalThis.HexNames?.log?.(state.bulletins[0].msg)??state.bulletins[0].msg),"h7Notice"):G.turn<=2?`<span>Select a city for production · Right-click to move or preview combat</span>`:"";
  let panel=survey?"survey":u?"unit":c&&closed!==c.i?"city":state.detail&&closed!==selected?"detail":"free";
  if(!survey&&drawer!==-1&&c?.i===drawer&&!c.f&&!u&&!G.end){panel="production";production(c)}
  else if(!survey&&c?.i!==drawer)drawer=-1;
  if(panel==="city"&&c&&!c.f){
   const b=button("build:"+c.i,"Choose Production ›","wide h7Action");
   if(fullCity===c.i)byId("detail").insertAdjacentHTML("afterbegin",popHelp14(c,true)+button("h8Glance:"+c.i,"Hide city details","small")+b);
   else{
    const t=income(c),eta=c.q==="trade"?0:left(ITEMS[c.q][1],c.work,projectRate(c)),s=typeof Tactics!=="undefined"?Tactics.siege(c):null;
    byId("detail").innerHTML=`<section class="h8Glance"><div class="h7Flex"><span><small>${getname(c.f)} · ${cap.includes(c.i)?"Capital":"City"}</small><h2>${(globalThis.HexNames?.city?.(c.name)??c.name)}</h2></span>${button("h7Close","×","h7Tiny")}</div>
    <div class="h8Nums"><span>Population <b>${c.pop} / ${homes(c)}</b></span><span>Specialty slots <b>${usedZones(c)} / ${capZ(c)}</b></span></div>
    ${popHelp14(c)}
    <div class="h8Now"><small>${c.q==="trade"&&!c.tradeFocus?"No production selected":CIV.name(c.f,c.q)+(c.q==="settler"&&c.pop<2?" · paused":eta?" · About "+eta+(eta===1?" turn":" turns"):"")}</small>${c.q!=="trade"?bar(c.work,ITEMS[c.q][1],"#dcca83"):""}</div>
    ${s&&s.cut?`<small class="${s.besieged?"pink":""}">${s.besieged?"Besieged":"Supplied"} · City HP ${c.hp}/${maxcity(c)} · ${s.open}/${s.total} open</small>`:""}
    ${b}<div class="h7Row">${button("h8Glance:"+c.i,"City details","h7Secondary")}${button("cityLand:"+c.i,"Buy tiles","h7Secondary")}</div></section>`;
   }
  }
  byId("main").dataset.hudPanel=panel;
 }
 function act(action){
  const [a,b,n]=action.split(":");
  if(a==="h7Menu"){show("Empire",`<div class="grid">${[["atlas:guide","Build Guide"],["supplies","Stockpile"],["overview","Overview"],["log","World History"],["nation","Civilization & Leader"]].map(([a,t])=>button(a,t,"choice")).join("")}</div>`);return true}
  if(a==="h7Close"){closed=selected;drawer=-1;fullCity=-1;update();return true}
  if(a==="h8Glance"){fullCity=fullCity===+b?-1:+b;update();return true}
  if(a==="h7Tab"&&Object.hasOwn(categories,b)){const c=cityAt(drawer);if(c){tab=b;byId("scroll").scrollTop=0;production(c)}return true}
  if(!["h7Prior","h7Remove","h7Append","h7Cancel"].includes(a))return false;
  const c=window.TidalHUD7&&cityAt(+b);
  if(!c||c.f||G.end)return true;
  if(a==="h7Prior"&&Number.isInteger(+n)&&+n>0&&+n<c.queue.length){let k=c.queue[n];c.queue[n]=c.queue[n-1];c.queue[n-1]=k}
  if(a==="h7Remove")removeQueued(c,+n);
  if(a==="h7Append"&&!queueAdd(c,n))toast(buildBlock(c,n)?.text||"Cannot queue this project.");
  if(a==="h7Cancel")cancelProject(c);
  update();return true;
 }
 function cityAt(i){return G.cities.find(c=>c.i===i)}
 return {mount,refresh,city,act};
})();
