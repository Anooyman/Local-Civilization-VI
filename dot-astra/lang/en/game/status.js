
// 交互与中文信息面板
const fmt=(n,d)=>Math.round(n/d*100),left=(k,n,p)=>Math.max(1,Math.ceil((k-n)/p));
const button=(a,t,cls="",disabled=false)=>`<button data-act="${a}" class="${cls}" ${disabled?"disabled":""}>${t}</button>`;
const bar=(n,d,col="#65d9bf")=>`<div class="bar"><i style="width:${Math.max(0,Math.min(100,fmt(n,d)))}%;background:${col}"></i></div>`;
const safe=s=>s.replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
function toast(msg){$("toast").textContent=msg;$("toast").style.display="block";clearTimeout(tm);tm=setTimeout(()=>$("toast").style.display="none",2600)}
function show(title,html){
 $("title").textContent=title;$("content").innerHTML=html;
 if(!modal.open)modal.showModal();modal.scrollTop=0
}
function flip(i,unitFirst=true,center=false){
 const previousUnit=selId;selected=i;let u=at(i);
 selId=unitFirst&&u&&!u.f?u.id:-1;
 // The normal post-order flip keeps the same unit; an explicit selection
 // change snaps pending movement to its already committed destination.
 if(previousUnit!==selId&&typeof movingOnChart==="function"&&movingOnChart())stopChartMotion();
 if(center){if(zoom<.53)zoom=.74;focus(i)}
 $("scroll").scrollTop=0;update()
}
function clickTile(i){
 if(survey){if(window.TidalCityUI?.pick(i))return;return confirmSite(i)}
 if(i<0)return;
 const u=picked();
 if(!G.end&&u&&u.mp&&i!==selected){
   if(moves.costs[i]<=u.mp){
     let before=G.log[0];move(u,i,moves);flip(i);
     if(G.log[0]!==before)toast(G.log[0].msg);return
   }
   if(visible.has(i)&&dist(i,u.i)<=firingRange(u)&&bad(0,i)){
     if(!hostile(0,i))return diplomacy();
     if(civilian(u)||inBoat(u)){toast(inBoat(u)?"Disembark before attacking.":"Civilian units cannot attack.");return}
     if(!canAttack(u,i)){toast("This unit cannot reach that target.");return}
     const v=at(i),t=v||city(i),d=damage(u,i);
     show("Combat preview",`<div class="stack"><div class="box">${unitName(u)} Health ${u.hp} → <b class="pink">${Math.max(0,u.hp-d.loss)}</b><hr>${getname(t.f)} · ${v?unitName(v):(globalThis.HexNames?.city?.(t.name)??t.name)} ${v?"Health":"City HP"} ${t.hp} → <b class="pink">${(d.defenderAfter??Math.max(v?0:d.ranged||u.hp<=d.loss?1:0,t.hp-d.hit))}</b></div>
     <p>${u.hp<=d.loss?"Your unit will fall to the counterattack.":v&&city(i)?"Fight the garrison first. You will still need to breach the city defenses.":d.ranged?"A ranged attack spends all remaining movement and cannot capture the target.":"Attacking spends all remaining movement."}</p>
     ${button("attack:"+i,"Attack","hot")}${button("close","Cancel")}</div>`);return
   }
 }
 if(!G.end&&u&&visible.has(i)&&territoryBlock(0,i))return Intel.met(holding(i).f)?DEAL.open(holding(i).f):toast("This border belongs to an unknown civilization. Find one of its units or city centers first.");
 if(!G.seen[i]&&!G.end){toast("Unexplored. Move a unit to the edge of the fog.");return}
 if(!G.end&&city(i)?.f===0&&(i===selected||!at(i))&&TidalFlow.focusCity(city(i)))return;
 if(i===selected&&city(i)&&u)flip(i,false);else flip(i)
}
function chooseNext(){
 let a=army(0).filter(TidalFlow.needsOrders);
 if(!a.length){toast("All units have acted. You can end the turn.");return}
 let u=a[(a.indexOf(picked())+1)%a.length];flip(u.i,true,true)
}
function landText(i){
 const t=Intel.site(i)||{};let out="";if((G.end||visible.has(i))&&Wonders.at(i))return Wonders.describe(i);if((G.end||visible.has(i))&&zoneAt(i))return describeZone(i);
 if(t.s==="ruin"){
   const live=Intel.visible(i);
   out+="<b class='gold'>✧ "+(live?villageTitle(t,true):"Village record")+"</b><br>"+villageAction(t,live)+"<br>";
   if(live&&!G.end)out+="<small>Only the first unit to enter earns the reward. The village then disappears.</small><br>";
 }
 if(G.seen[i]||G.end)out+=tileInfo(i);
 return out
}
function noOrdersHint(u){return u.mp>0&&!Tactics.ordered(u)&&!TidalFlow.needsOrders(u)?"<small>No legal action this turn. You can end the turn once other units are ready.</small>":""}
function localUnit(u){
 const t=ITEMS[u.type],s=u.type==="settler",own=!u.f,ct=city(u.i),upgrade=upgradeTerms(u);
 return `<div class="line"><span class="eyebrow" style="color:${FA[u.f].light}">${getname(u.f)} · ${own?"Your unit":relationName[rel(0,u.f).state]+" · Unit"}</span><small>${X(u.i)+1} / ${Y(u.i)+1}</small></div>
 <div class="line"><h2>${unitName(u)}</h2><span class="tag">${own?"Movement "+u.mp+" / "+speed(u):relationName[rel(0,u.f).state]}</span></div>
 <div class="box"><div class="line"><span>Health ${u.hp} / ${maxhp(u)}</span><b>Strength ${power(u)}${civilian(u)?"":" · Range "+firingRange(u)}</b></div>${bar(u.hp,maxhp(u))}</div>
 ${own&&!G.end?`${u.type==="builder"?builderUI(u):""}<div class="dim">${u.type==="builder"?"Each improvement costs 1 charge and all remaining movement. Builders cannot attack.":s?legal(u.i)?settlementSummary(u.i)+". Founding a city consumes the Settler.":settlementWhy(u.i)+".":u.mp?(civilian(u)?CIV.describe(u.f,u.type):"Hover to preview a route. Right-click to issue orders, or tap a tile and use the action button. Review and confirm attacks."+(inBoat(u)?" Embarked.":"")):"No movement points left. You can end the turn once other tasks are handled."}</div>
 ${noOrdersHint(u)}
 ${window.TidalOrders?.unitControls(u)||""}
 ${s?button("settle","Found City","hot",!canSettle(u))+"<small>Founding costs "+SETTLE_MP+" movement points. "+(u.mp<SETTLE_MP?"Only "+u.mp+" left; wait for the next turn.":"")+"</small>":""}
 ${wagonTargets(u).map(c=>button("deliver:"+c.i,"Deliver goods to "+(globalThis.HexNames?.city?.(c.name)??c.name) ,"hot")).join("")}
 ${upgrade?button("upgrade","Upgrade to "+upgrade.name+" · "+upgrade.gold+" Gold"+(upgrade.amount?" / "+upgrade.amount+" "+GOODS[upgrade.kind]:""),"small",!!upgradeWhy(u)):""}
 ${upgrade&&upgradeWhy(u)?"<small>"+upgradeWhy(u)+"</small>":""}
 <div class="row grow">${button("rest","Heal +"+(ct?5:3),"",!u.mp||u.hp===maxhp(u))}${button("skip","Skip","",!u.mp)}</div>`:""}
 ${ct?button("town:"+u.i,(own?"Manage · ":"View city · ")+(globalThis.HexNames?.city?.(ct.name)??ct.name),"primary"):""}
 <div class="box">${landText(u.i)}</div>`
}
function townText(c){
 if(!c.f&&!G.end)return workPanel(c);
 if(c.f&&!G.end){
  const g=at(c.i),districts=c.ds.filter(d=>Intel.visible(d.i)).map(d=>CIV.name(c.f,d.k));
  return '<div class="line"><span class="eyebrow">'+getname(c.f)+(G.capitals.includes(c.i)?' · Original capital':' · City')+'</span>'+button('h7Close','×','h7Tiny')+'</div>'+
   '<h2>'+(globalThis.HexNames?.city?.(c.name)??c.name)+'</h2><div class="box"><div class="line"><b>Population '+c.pop+'</b><span>City HP '+c.hp+' / '+maxcity(c)+'</span></div>'+bar(c.hp,maxcity(c))+'</div>'+
   '<small>Visible districts: '+(districts.join(", ")||"None seen")+'</small>'+
   (g?'<div>Garrison · '+unitName(g)+' Health '+g.hp+' / '+maxhp(g)+'</div>':'')+
   '<div class="row grow">'+button('nation:'+c.f,'Profile','small')+button('diplomacy','Diplomacy','primary small')+'</div>'
 }
 const own=!c.f,t=income(c),q=ITEMS[c.q],idle=c.q==="trade",cost=hurry(c);
 let title=cap.includes(c.i)?"Original capital":"City";
 return `<div class="line"><span class="eyebrow" style="color:${FA[c.f].light}">${getname(c.f)} · ${title}</span><small>City HP ${c.hp} / ${maxcity(c)}</small></div>
 <div class="line"><h2>${(globalThis.HexNames?.city?.(c.name)??c.name)}</h2><b class="gold">Population ${c.pop}</b></div>
 <div class="box"><div class="line"><span>Food +${t.food}</span><span>Production +${projectRate(c)}</span><span>Science +${t.sci}</span></div>
 <small>Culture +${t.culture} ${extraProd(c.q,G.ps[c.f].pol,t.prod,c)?"Includes policy production +"+extraProd(c.q,G.ps[c.f].pol,t.prod,c):""}</small>${c.pop<13?bar(c.food,need(c),"#d0d982")+`<small>${left(need(c),c.food,t.food)} turns to growth · Gold +${t.gold}</small>`:"<small>Population at maximum</small>"}</div>
 ${own&&!G.end?`${button("districts:"+c.i,"Plan Districts "+usedZones(c)+" / "+capZ(c)+" ›","hot")}<div class="box stack"><div class="line"><b class="gold">${q[0]}</b><small>${idle?"Choose production":c.work>=q[1]?"Waiting for space":left(q[1],c.work,projectRate(c))+" turns"}</small></div>
 ${idle?"<small>Pick a project to put this city to work.</small>":bar(c.work,q[1],"#e6c576")}
 ${button("build:"+c.i,idle?"Choose production":"Switch project · Keep progress","primary")}
 ${!idle&&!SpaceFlight.is(c.q)&&c.q!=="spaceport"?button("rush:"+c.i,"Finish now · "+cost+" Gold","small",cost>G.ps[0].gold||q[4]&&place(c)===undefined):""}</div>`:""}
 ${at(c.i)?button("unit:"+c.i,"View garrison · "+CIV.name(c.f,at(c.i).type)):""}
 <div class="dim">Districts: ${c.ds.map(d=>CIV.name(c.f,d.k)+" (adjacency +"+zoneValue(d)+")").join(", ")||"None"}<br>Buildings: ${c.b.map(q=>CIV.name(c.f,q)).join(", ")||"None"}</div>`
}
function hint(){
 if(survey)return [survey.mode==="land"?"City territory · Buy up to three tiles away":survey.mode==="queue"?"Reserve a site · "+CIV.name(0,survey.k):"Choose a site · "+CIV.name(0,survey.k),"Select a marked tile for details. Construction and payment require confirmation."];
 const t=G.turn,p=G.ps[0];
 if(G.end)return [ROUTES[G.end.route],"Game over. Open Victory to view results, or start a new game from Saves."];
 if(p.mission?.stage===4)return [SpaceFlight.label(p),"Your expedition travels 1 light-year per turn. Reach the destination to win."];
 if(beforeCapital(0))return ["Ancient Era · Found your capital","Settle first. Then choose production, a technology and a civic."];
 if(t===1)return [getname(0)+" · "+FA[0].displayLeader, "Choose a technology and a civic at top left. Select a city name for production or a highlighted tile to issue orders."];
 if(towns(0).length<2&&army(0).some(u=>u.type==="settler"))return ["Next · Found another city","Move a Settler to open land at least 3 tiles from your capital and select Found City."];
 if(p.civic.length&&p.pol.length<slots(0))return ["New policy slot","Open Policies to fill your slots. Vacancies: "+(slots(0)-p.pol.length)];
 if(!p.target&&p.tech.length<keys(TECH).length)return ["No active research","Choose a technology under Tech. Unspent Science carries over."];
 return [ERAS[era(0)][0]+" · "+getname(0),"Select a location on the minimap to go there, or open Cities to view production and units. Press P to review policies."]
}
// Dedicated receipt: ordinary movement toasts are deliberately hidden when
// the order panel is up. The saved journal remains available after dismissal.
const villageDismissed=new WeakSet();
let villageShown=[];
function villageGiftEntries(){return !G||inLobby?[]:G.log.filter(l=>l.turn===G.turn&&/^(部落村庄赠礼[（：]|Tribal Village gift[: (])/.test(l.msg))}
function dismissVillageGifts(){
 for(const l of villageGiftEntries())villageDismissed.add(l);
 villageGiftUI()
}
function villageGiftUI(){
 const host=$("villageGift");
 if(!host)return;
 const shown=villageGiftEntries().filter(l=>!villageDismissed.has(l));
 if(shown.length===villageShown.length&&shown.every((l,i)=>l===villageShown[i]))return;
 villageShown=shown;host.hidden=!shown.length;
 host.innerHTML=shown.length?`<strong>✧ Tribal Village · Gift claimed</strong><ul role="status">`+shown.slice().reverse().map(l=>{
   const msg=globalThis.HexNames?.log?.(l.msg)??l.msg;
   return "<li>"+safe(msg.replace(/^(?:部落村庄赠礼|Tribal Village gift)\s*/, ""))+"</li>"
 }).join("")+"</ul><div>"+button("log","Journal","small")+button("dismissVillageGifts","Dismiss","small plain")+"</div>":""
}
function update(){
 vision();let i=selected,u=picked(),p=G.ps[0],sum=total(0),v=visible.has(i)||G.end;
 if(i<0){selected=towns(0)[0]?.i??cap[0];i=selected;v=Intel.visible(i)}
 moves=u&&u.mp&&!G.end?flood(u):null;
 $("stats").innerHTML=`<div><small>Turn <b class="gold">${G.turn}</b> / ${MAX}</small><br><span class="mint">${ERAS[era(0)][0]}</span></div><div><small>Gold</small><br><b class="gold">${p.gold}</b> <small>${sg(sum.gold+DEAL.net(0))}</small></div><div><small>Science</small><br><b class="mint">${p.rp}</b> <small>+${sum.sci}</small></div><div><small>Culture</small><br><b style="color:#f4a8cc">${p.culture}</b> <small>+${sum.culture}</small></div><div><small>Cities</small><br><b>${towns(0).length}</b></div>`;
 const emblem=$("crest");emblem.classList.toggle("ready",false);emblem.title=FA[0].displayLeader+" · "+FA[0].trait;emblem.style.setProperty("--crest",FA[0].color);emblem.innerHTML=portrait(0)+`<span>${getname(0)}<small>Leader</small></span>`;const a=hint();$("floating").innerHTML=`<b>${a[0]}</b><p>${a[1]}</p>`;
 $("detail").innerHTML=survey?(window.TidalCityUI?.list?.()||siteList()):u?localUnit(u):v&&city(i)?townText(city(i)):v&&at(i)?localUnit(at(i)):Intel.memory(i)||`<div class="line"><div class="eyebrow">World Map · ${X(i)+1} / ${Y(i)+1}</div>${button("h7Close","×","h7Tiny")}</div><h2>${G.seen[i]||G.end?LAND[G.map[i].type][0]:"Unknown terrain"}</h2><div class="box">${landText(i)}</div><p class="dim">${v?"Select your unit and choose a highlighted tile to move.":"Out of sight. Current city and garrison details are unavailable."}</p>`;
 const t=TECH[p.target],st=typeof RESEARCH!=="undefined"?RESEARCH.status(0,"tech"):null,costResearch=st?.cost??(t?atlasResearchCost(0,p.target):0);
 $("lower").innerHTML=`<div class="row grow">${button("supplies","Stockpiles","small")}${button("overview","Overview","small")}</div><div class="dim">${ERAS[era(0)][0]} · Policies ${p.pol.length}/${slots(0)} Routes ${routeNum(0)}/${routeLimit(0)} ${Intel.others().filter(f=>war(0,f)&&towns(f).length).map(f=>"<span class=pink>At war with "+FA[f].flag+"</span>").join(" ")}</div><button data-act="research"><div class="line"><b>${t?"Research · "+t[0]:p.tech.length===keys(TECH).length?"All technologies researched":"Choose a technology"}</b><small>${t?(st?.turns??left(costResearch,p.rp,sum.sci))+" turns":"Browse ›"}</small></div>${t?bar(st?.have??p.rp,costResearch,"#81c6da"):""}</button>
 <div><div class="line"><h3>World History</h3>${button("log","All ›","plain small")}</div>
 ${G.log.slice(0,3).map(l=>`<div class="feed"><small>${l.turn}</small>${safe(globalThis.HexNames?.log?.(l.msg)??l.msg)}</div>`).join("")}</div>`;
 $("bottom").innerHTML=survey?button("cancelSite","Cancel placement","wide hot"):`<div><div class="row grow">${button("next","Units ready "+army(0).filter(TidalFlow.needsOrders).length+" ›","small",!!G.end)}${button("idle","Idle cities "+towns(0).filter(c=>c.q==="trade").length,"small",!!G.end)}</div>
 <button id="end" class="wide hot" style="margin-top:10px" data-act="${G.end?"victory":"end"}">${G.end?"View results":"End turn › <small>Enter</small>"}</button></div>`;
 if(window.TidalHUD7)TidalFlow.refresh();else window.TidalHUD?.refresh();frame();backup();window.Chartroom?.refresh();villageGiftUI()
}
