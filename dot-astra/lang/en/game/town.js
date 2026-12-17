
// ── 执政台、劳力与建设 ──
const chip=(v,k)=>`<span class="${k}">${v}</span>`;
function yieldLabel14(v){
 return v.map((a,j)=>a?["Food","Prod","Sci","Gold","Culture","Faith"][j]+" "+a:"").filter(Boolean).join(" ")
}
function tileYield(i,mod=Intel.improvement(i)){
 const k=Resource14.visible(i,0),d=Resource14.defs[k],v=harvest(i,mod);
 const extra=d&&d.imp===mod&&rate14(k)?GOODS[k]+" +"+rate14(k)+"/turn":"";
 return [yieldLabel14(v),extra].filter(Boolean).join(" ")
}
function resourceUse14(k){
 return {iron:"A Swordsman or Warrior upgrade costs 2 Iron.",horses:"Training or upgrading a Horseman costs 2 Horses.",
   coal:"Fuel for Coal Power Plants.",oil:"Fuel for Oil Power Plants.",uranium:"Fuel for Nuclear Power Plants.",
   niter:"Stockpile or trade. No current production cost.",aluminum:"Stockpile or trade. No current production cost."}[k]||""
}
function resourceCard13(i){
 if(!Intel.visible(i))return "";
 const t=G.map[i],c=holding(i)||city(i),mine=c?.f===0,k=Resource14.visible(i,0),d=Resource14.defs[k];
 const feature=["reef","geothermal"].includes(t.feature);
 if(t.s||(!d&&!feature))return "";
 const group={luxury:"Luxury resource",bonus:"Bonus resource",strategic:"Strategic resource"}[d?.kind]||"Feature";
 const use=[],actions=[],link=(id,text)=>{if(!G.end)actions.push(button(id,text,"small"))};
 if(d){
   const opt=improvement(i),imp=Intel.improvement(i),covered=city(i)||district(i)||Wonders.occupied(i);
   const gate=!covered&&imp!==opt&&RESEARCH.improvementReason(0,opt),amount=rate14(k);
   if(covered)use.push("An existing city, district or wonder connects the deposit automatically.");
   else if(imp!==opt)use.push((imp?"Use a Builder to replace this improvement with ":"Not a pickup. Send a Builder: ")+IMP[opt]+". ");
   else use.push("Improved with "+IMP[opt]+". ");
   if(amount)use.push((covered||imp===opt?"Auto-collect ":"Once connected: ")+"+"+amount+"/turn. No citizen needed. ");
   if(d.kind==="luxury")use.push("Every 4 turns, spend 1 for +1 Amenity in up to four cities until the next payment. Duplicates do not stack. ");
   else if(d.kind==="bonus")use.push("Work for extra yields, not stock. ");
   else use.push(resourceUse14(k));
   if(t.type==="sea")use.push(" +1 Gold to adjacent Harbors. ");
   if(opt==="quarry")use.push("A Quarry adds 1 Production to adjacent Industrial Zones. ");
   if(!G.end){
     if(!c){
       const buyer=towns(0).find(v=>!buyReason(v,i,{ignoreGold:true}));
       use.push(" Claim the tile first. ");
       if(buyer)link("cityLand:"+buyer.i,"View land prices")
     }else if(!mine)use.push(" Outside your territory. ");
     if(gate&&(!c||mine)){
       use.push(gate.text+". ");
       link("buildGate:"+gate.kind+":"+gate.key,"View "+TECH[gate.key][0])
     }else if(mine&&!covered&&imp!==opt){
       if(!allowedImp(0,i))use.push(" Construction is unavailable here. ");
       else{
         const b=army(0).filter(u=>u.type==="builder"&&u.uses).sort((a,b)=>dist(i,a.i)-dist(i,b.i))[0];
         if(!b)link("build:"+c.i,"Production");
         else if(b.i!==i)link("unit:"+b.i,"Select Builder")
       }
     }
     if(mine&&!covered)link("labour:"+c.i,workers(c).includes(i)?"Manage citizens":"Assign citizen");
     if(amount)link("supplies","Stockpiles")
   }
 }
 if(feature){
   if(G.ps[0].civ!=="maya")use.push(" +2 base Science for adjacent Campuses. ");
   use.push(t.feature==="reef"?"Reefs give extra Food when worked.":"Adjacent Aqueducts give +1 Amenity.");
   link("adjacency","Adjacency guide")
 }
 return '<div class="stack resource13" style="margin-top:.65rem;border-top:1px solid #d7bb784d;padding-top:.55rem"><b class="gold">'+group+' · '+(d?GOODS[k]:featureLabel(t))+'</b><small>'+use.join(" ")+'</small>'+(actions.length?'<div class="row wrap">'+actions.join("")+'</div>':'')+'</div>'
}
function tileInfo(i){
 if(!G.seen[i]&&!Intel.visible(i))return "";
 let t=G.map[i],lit=Intel.visible(i),c=lit&&holding(i),imp=Intel.improvement(i),k=Resource14.visible(i,0);
 const suffix=k&&GOODS[k]!==terrainLabel(t)?" · "+GOODS[k]:"";
 if(!lit)return '<b class="gold">'+terrainLabel(t)+(t.river?' · River':'')+suffix+'</b><br><small>Known terrain. Scout again to check ownership and yields.</small>';
 return `<b class="gold">${terrainLabel(t)}${t.river?" · River":""}${suffix}</b> ${imp?IMP[imp]:""}<br>
 <small>${Intel.canReportYield(i)?tileYield(i):"Unknown yields"} · ${t.type==="sea"?(shallowAt(i)?"Shallow Water · Shipbuilding enables embarkation":(G.ps[0].civ==="norway"?"Ocean · Shipbuilding unlocks travel":"Ocean · Cartography unlocks travel")):t.type==="crystal"?"Impassable · Adjacent Holy Sites gain +1 Faith"+(G.ps[0].civ==="maya"?"":", Campuses +1 Science"):(["forest","hill"].includes(t.type)?"Woods and Hills usually cost 2 movement":"Costs 1 movement")}</small>
 ${c?`<br><small>${Intel.territory(c)} ${c.f?"":workers(c).includes(i)?"Worked":"Unworked"}</small>`:""}${resourceCard13(i)}`
}
function labour(c){
 let w=workers(c),a=income(c),free=workplaces(c),p=G.ps[c.f];
 let save=modal.open&&$("title").textContent===HexNames.city(c.name)+" · Citizens"?modal.scrollTop:0;
 show(HexNames.city(c.name)+" · Citizens",`<div class="stack">
 <div class="box"><div class="line"><b>Housing ${c.pop} / ${homes(c)}</b><b>Amenities ${sg(mood(c))}</b></div>
 <p>Net Food ${sg(a.food)} · Production +${a.prod} · Science +${a.sci} · Gold +${a.gold}${a.faith?" · Faith +"+a.faith:""}</p>
 <small>Each citizen works one tile and eats 1 Food. The population cap is 13. Growth halves with one Housing left and falls to about a quarter when full. At 2 or more Amenities, gain +1 Production and Science. Below 0, lose 1 of each and 2 Food toward growth. After stores run out, three turns of shortages cost population but leave districts intact.</small></div>
 <div class="line"><h3>Assignments · ${w.length}/${c.pop} citizens</h3>${button("unlock:"+c.i,"Unlock all","small")}</div>
 <div class="row wrap">${keys(JOB).map(k=>button("job:"+c.i+":"+k,JOB[k],"small "+(k===c.focus?"primary":""))).join("")}</div>
 <small>Select a tile to lock a citizen there. Select again to release. Other citizens follow your focus. Citizens earn tile yields. Improved strategic and luxury resources stockpile automatically. Amenities from luxuries: +${luxury14(c)}.</small>
 <div class="grid">${free.map(i=>{
   let lock=c.locks.includes(i),t=G.map[i];
   return button("lock:"+c.i+":"+i,`<div class="line"><b>${siteLabel(i)}</b> <span class="${lock?"gold":"mint"}">${lock?"Locked":w.includes(i)?"Working":"Idle"}</span></div>
   <small>${Resource14.visible(i,0)?GOODS[Resource14.visible(i,0)]+" · ":""}${Intel.improvement(i)?IMP[Intel.improvement(i)]+" · ":""}${tileYield(i)}</small>`,"left choice "+(lock?"focus":""),!lock&&c.locks.length>=c.pop)
 }).join("")}</div><div class="row grow">${button("supplies","Stockpiles")}${button("close","Back to map","hot")}</div>
 </div>`);modal.scrollTop=save
}
function warehouse(){
 const p=G.ps[0],n=production(0),grid=Buildings12.grid(0),cap=cap14(0);
 const discovered=strategic14.filter(k=>discovered14(0,k));
 const active=luxuries14.filter(k=>p.lux[k]),goods=luxuries14.filter(k=>p.lux[k]||n[k]||stock14(0,k));
 const luxury=k=>`<div class="box"><div class="line"><b>${GOODS[k]} ${p.stock[k]}</b>
 <span class="mint">+${n[k]}/turn</span></div>
 <div class="line"><small>${p.lux[k]?"Supplied":"Not supplied"}</small>${button("lux:"+k,p.support[k]?"Next supply: On":"Next supply: Off","small "+(p.support[k]?"primary":""),!!G.end)}</div></div>`;
 show(getname(0)+" · Stockpiles",`<div class="stack">
 <div class="line"><h3>Strategic resources ${discovered.length} / ${strategic14.length}</h3>${button("deal:1","Trade","primary")}</div>
 <small>Technology reveals deposits. Connected resources accumulate without citizens. Each has a cap of 50, plus 10 per Encampment building.</small>
 ${discovered.length?`<div class="grid">${discovered.map(k=>{
    const fuel=grid.fuels?.[k],stock=stock14(0,k),next=fuel?.next??Math.min(stock+n[k],cap);
    return `<div class="box stack"><div class="line"><b class="gold">${GOODS[k]}</b><b>${stock} / ${cap}</b></div>
    <small class="mint">Collect +${n[k]}${fuel?" · Power −"+fuel.spent:""} → ${next}</small><small>${resourceUse14(k)}</small></div>`
 }).join("")}</div>`:"<small>No strategic resource unlocked yet.</small>"}
 <h3>Luxury resources · Supplied ${active.length} types</h3>
 <small>Local supply rule: imports and domestic goods share one stockpile. Every 4 turns, spend 1 per enabled type for +1 Amenity in up to four cities until the next payment. Duplicates do not stack. Next payment: end of turn ${Math.ceil(G.turn/4)*4}</small>
 ${goods.length?`<div class="grid">${goods.map(luxury).join("")}</div>`:"<small>No luxuries developed or imported yet.</small>"}
 <small>Bonus resources are not stored. Work their tiles to earn the yields.</small>
 </div>`)
}
function builderUI(u){
 const i=u.i,t=G.map[i],opt=improvement(i),c=holding(i),ok=allowedImp(0,i);
 const gate=allowedImp(0,i,{ignoreResearch:true})&&RESEARCH.improvementReason(0,opt);
 const why=gate?gate.text:Intel.improvement(i)?"Already improved: "+IMP[t.imp]:
  !c||c.f?"Only your own territory can be improved.":
  t.type==="sea"||t.type==="crystal"||t.feature==="geothermal"?"This terrain cannot be improved.":
  "Cannot improve occupied or reserved sites.";
 const preview=(t.imp?"Replaces "+IMP[t.imp]+". ":"")+"After improvement: "+tileYield(i,opt);
 return `<div class="box stack"><div class="line"><b class="gold">Builder</b><span>Charges · ${u.uses}</span></div>
 <small>${ok?preview:why}</small>${ok&&!u.mp?"<small>No movement left. Build next turn.</small>":""}
 ${button("improve",ok||gate?"Build · "+IMP[opt]:"Cannot build here","hot",!ok||!u.mp||!u.uses)}${gate?button("buildGate:"+gate.kind+":"+gate.key,"View prerequisites","small"):""}${button("supplies","Resources & upkeep","small")}</div>`
}
function workPanel(c){
 let t=income(c),rate=projectRate(c),q=ITEMS[c.q],idle=c.q==="trade",cost=hurry(c),gap=stockCost(c.q)-stock14(0,stockKind(c.q));
 const wait=buildBlock(c,c.q,{current:true})?.text||(gap>0?"Need "+gap+" "+GOODS[stockKind(c.q)]:cityReady(c)?"Waiting for turn end or space":"About "+left(q[1],c.work,rate)+" turns");
 const up=c.ds.map(d=>{
   const buildings=keys(upgrades).filter(k=>upgrades[k].k===d.k&&Buildings12.hasBuilding(c,k)).map(k=>CIV.name(c.f,k));
   for(const k of c.b)if(RESEARCH.gates(k)?.zone===d.k)buildings.unshift(CIV.name(c.f,k));
   return "<b>"+CIV.name(c.f,d.k)+"</b>"+(buildings.length?" · "+buildings.join(", "):"")+(DOUBLE_ZONE[d.k]||homeDistrict12(d.k)?'<br><small class="mint">'+zoneCaption(c,d)+"</small>":"")
 }).join("<br>");
 const g=growth(c,t.food);
 return `<div class="line"><span class="eyebrow">${cap.includes(c.i)?"Capital":"City"} · ${getname(c.f)}</span><small>Defense ${c.hp} / ${maxcity(c)}</small></div>
 <div class="line"><h2>${HexNames.city(c.name)}</h2><b class="gold">Population ${c.pop} / Housing ${homes(c)}</b></div>
 <div class="box"><div class="line"><span>Net Food ${sg(t.food)}</span><b>Production +${rate}</b><span>Science +${t.sci}</span></div>
 <small>Gold +${t.gold} · Culture +${t.culture}${t.faith?" · Faith +"+t.faith:""} · Amenities ${sg(mood(c))}</small>${bar(c.food,need(c),"#d0d982")}
 <small>${c.pop>=13?"Population limit reached":g?left(need(c),c.food,g)+" turns until growth":"Growth stalled"} · ${workers(c).length} working${c.hunger?" · Shortage "+c.hunger+"/3":""}</small></div>
 ${c.villageRelic?`<p class="gold">Palace Relic · +${VILLAGE_RELIC_FAITH} Faith per turn</p>`:""}
 <div class="row grow">${button("labour:"+c.i,"Manage citizens","small")}</div>
 ${button("districts:"+c.i,"Plan districts · "+usedZones(c)+" / "+capZ(c)+" ›","hot")}
 <div class="box stack"><div class="line"><b class="gold">${CIV.name(c.f,c.q)}</b><small>${idle?"Choose a project to start production":wait}</small></div>
 ${idle?"":bar(c.work,q[1],"#e6c576")}
 <small>Queue: ${c.queue.map(k=>CIV.name(c.f,k)).join(" → ")||"None"}</small>
 ${button("build:"+c.i,"Production queue","primary")}${window.TidalCityUI?.townTools(c)||""}
 ${!idle&&!Wonders.is(c.q)&&!SpaceFlight.is(c.q)&&c.q!=="spaceport"?button("rush:"+c.i,"Rush · "+cost+" Gold","small",!!rushBlock(c)):""}</div>
 ${Buildings12.panel(c)}
 ${Wonders.panel(c)}
 ${at(c.i)?button("unit:"+c.i,"Garrison · "+CIV.name(c.f,at(c.i).type)):""}
 <div class="dim">Districts: ${up||"None"}<br>Buildings: ${c.b.map(q=>CIV.name(c.f,q)).join(", ")||"None"}</div>${CIV.summary(c)}`
}
function construct(c,page="all",retain=false){
 let tab=page,scroll=retain?modal.scrollTop:0;
 let tabs={all:"General",army:"Units",zone:"District buildings",aim:"Space race"};
 let candidates=keys(ITEMS).filter(k=>k!=="trade"&&!Buildings12.hasBuilding(c,k)&&ordinary(k)&&productionUnlocked(c,k)&&
 (tab==="zone"?(upgrades[k]||RESEARCH.gates(k)?.zone&&!SpaceFlight.is(k)):tab==="army"?ITEMS[k][4]:tab==="aim"?SpaceFlight.is(k):!upgrades[k]&&!SpaceFlight.is(k)));
 show(HexNames.city(c.name)+" · Production queue",`<div class="stack"><div class="box"><div class="line"><b class="gold">${CIV.name(c.f,c.q)}</b><small>Stored ${c.work} Production · Queued ${c.queue.length} / 4</small></div>
 ${c.queue.map((q,n)=>`<div class="line queued">${n+1}. ${CIV.name(c.f,q)}${buildBlock(c,q,{current:true})?" · "+buildBlock(c,q,{current:true}).text:""}${zoned(q)?" · Ring "+dist(c.i,c.qsites[q])+" reserved":""}<div>${button("prior:"+c.i+":"+n+":"+tab,"Move up","small",n===0)} ${button("removeQ:"+c.i+":"+n+":"+tab,"Remove","small")}</div></div>`).join("")}
 <small>Pick a project to switch production. Each project keeps its own progress. Queue adds it to the list. Queued specialty districts reserve a slot and a site until removed. Wonders must be started directly.</small></div>
 <div class="row wrap">${keys(tabs).map(t=>button("cat:"+c.i+":"+t,tabs[t],"small "+(tab===t?"primary":""))).join("")}</div>
 <div class="grid">${candidates.map(k=>{
   const gate=buildBlock(c,k),t=ITEMS[k],locked=k==="galley"&&!adj[c.i].some(i=>G.map[i].type==="sea")?"Must be on the coast":gate?.text||"";
   const rate=projectRate(c,k);
   return `<div class="stack choiceCard">${button("queue:"+c.i+":"+k,`<div class="line"><b>${CIV.name(c.f,k)}</b><small class="gold">${locked||(!t[1]?"Ongoing":left(t[1],projectWork(c,k),rate)+" turns")}</small></div>
   <small>${CIV.describe(c.f,k)}</small>${locked?"":Buildings12.hint(c,k)}<small class="mint">${t[1]?t[1]+" Production":""}${stockCost(k)?" · "+stockCost(k)+" "+GOODS[stockKind(k)]:""}${t[4]?" · Strength "+power({type:k,f:c.f,i:c.i})+" / Move "+speed({type:k,f:c.f,i:c.i}):""}</small>`,"choice "+(k===c.q?"focus":""),!!locked)}
   ${gate&&["civic","tech"].includes(gate.kind)?button("buildGate:"+gate.kind+":"+gate.key,"View prerequisites","small"):""}${queueAllowed(c,k)&&c.q!=="trade"?button("append:"+c.i+":"+k+":"+tab,"+ Queue","small"):""}</div>`
 }).join("")}</div>
 ${!candidates.length?"<p>No unlocked projects left in this category. Check the build guide for requirements.</p>":""}
 <div class="row grow">${button("atlas:guide","Build guide","small")}${button("districts:"+c.i,"District planner","primary")}${c.q!=="trade"?button("cancelProject:"+c.i+"::"+tab,"Cancel project","small"):""}${button("wonder:"+c.i,"World Wonders")}${button("close","Back to map")}</div></div>`);
 modal.scrollTop=scroll
}
function townAct(action){
 const [a,b,k,tab]=action.split(":"),j=+b,c=city(j);
 if(a==="supplies"){warehouse();return true}
 if(a==="overview"){overviewV3();return true}
 if(G.end)return false;
 if(a==="lux"&&luxuries14.includes(b)){G.ps[0].support[b]=!G.ps[0].support[b];update();warehouse();return true}
 if(a==="improve"){
   const u=picked();if(improve(u)){toast(G.log[0].msg);if(!u.uses)selId=-1;update()}return true
 }
 if(!c||c.f)return false;
 switch(a){
   case "labour":labour(c);return true;
   case "job":c.focus=k;break;
   case "lock":if(c.locks.includes(+k))c.locks=c.locks.filter(i=>i!==+k);else if(c.locks.length<c.pop&&workplaces(c).includes(+k))c.locks.push(+k);break;
   case "unlock":c.locks=[];break;
   case "cat":construct(c,k);return true;
   case "append":queueAdd(c,k);update();construct(c,tab,true);return true;
   case "removeQ":removeQueued(c,+k);update();construct(c,tab,true);return true;
   case "cancelProject":if(cancelProject(c)){update();construct(c,tab||"all",true)}return true;
   case "prior":if(+k>0){let a=c.queue;c.queue.splice(+k-1,2,a[+k],a[+k-1])}update();construct(c,tab,true);return true;
   default:return false
 }
 update();labour(c);return true
}
function overviewV3(){
 show("Civilizations · Turn "+G.turn,`<div class="stack">
 ${FA.map((a,f)=>f&&!G.end?Intel.report(f):`<div class="box stack">
 <div class="line">${button("nation:"+f,portrait(f)+a.name+" · "+a.leader,"small v4leader")}<b>${towns(f).length?score(f)+" points":beforeCapital(f)&&army(f).some(u=>u.type==="settler")?"No capital yet":"Eliminated"}</b></div>
 <small>${towns(f).length} cities · ${army(f).length} units · ${G.ps[f].tech.length}/${keys(TECH).length} technologies · Civics ${G.ps[f].civic.length}/${keys(RESEARCH.civic).length} · Culture ${G.ps[f].culture}</small>
 ${missionMarkup(f)}
 ${towns(f).filter(c=>SpaceFlight.is(c.q)).map(c=>`<div>${HexNames.city(c.name)} · ${CIV.name(c.f,c.q)} ${c.work} / ${ITEMS[c.q][1]}</div>`).join("")}</div>`).join("")}
 ${Intel.missing()?Intel.blank():""}
 ${button("victory","Victory conditions","primary")}</div>`)
}
