
// ── 群岛宪章 v2 · 玩家决策 ──
let survey=null,draft=[];
const sg=n=>n>0?"+"+n:String(n);
const deltaText=d=>keys(YIELDS).filter(k=>d[k]).map(k=>`<span class="${d[k]>0?"mint":"pink"}">${YIELDS[k]} ${sg(d[k])}</span>`).join(" ")||"No change";
const siteLabel=i=>terrainLabel(G.map[i])+" · "+(X(i)+1)+"/"+(Y(i)+1);
function zoneForecast(c,k,i){
 const r=zonePreview(c,k,i),side=[];
 if(r.housing)side.push("Housing "+sg(r.housing));
 if(r.amenity)side.push("Amenities "+sg(r.amenity));
 const water=waterSiteInfo(c,k,i),impacts=zoneImpacts(c,k,i);
 const value=homeDistrict12(k)?appealLabel12(c,k,i,[...c.ds,{k,i}]):DOUBLE_ZONE[k]?zoneCaption(c,{k,i}):side.join(" · ")||CIV.describe(c.f,k);
 const others=impacts.map(v=>'<br><span class="mint">'+(v.i===c.i?"This city":(globalThis.HexNames?.city?.(v.city)??v.city)+" (separate)")+" · "+v.name+" "+v.yield+" "+sg(v.before)+" → "+sg(v.after)+"</span>").join("");
 return '<b class="gold">'+value+'</b>'+(water?"<br>"+water:"")+others+'<br>Net change per turn in this city: '+deltaText(r.delta)+((DOUBLE_ZONE[k]||homeDistrict12(k))&&side.length?" · "+side.join(" · "):"")
}
function zoneBadge(c,k,i){
 if(DOUBLE_ZONE[k])return ({prod:"Prod.",sci:"Sci.",culture:"Cult."}[ZONES[k][1]]||YIELDS[ZONES[k][1]])+" "+sg(zoneBreakdown({i,k},[],c).amount);
 if(homeDistrict12(k))return "Housing +"+homeSite12(k,i,c.ds).housing;
 if(k==="orchard"||k==="dam")return "Housing "+sg(homes(c,[...c.ds,{i,k}])-homes(c));
 if(k==="entertainment"||k==="waterpark")return "Amenity +1";
 if(k==="plaza"||k==="canal")return "Links: "+zoneImpacts(c,k,i).length;
 return "Available"
}
function zoneAt(i){
 let c=G.cities.find(c=>c.site===i&&!Wonders.is(c.q)||c.ds.some(d=>d.i===i));if(!c)return;
 return {c,k:c.site===i?c.q:c.ds.find(d=>d.i===i).k,building:c.site===i}
}
function describeZone(i){
 let a=zoneAt(i);if(!a)return "";
 const {c,k,building}=a,z=ZONES[k];
 if(c.f&&!G.end)return '<b class="gold">'+(Intel.met(c.f)?CIV.name(c.f,k):z[0])+(building?" · Under construction":"")+'</b> · '+Intel.territory(c);
 return `<b style="color:${z[5]}">${CIV.name(c.f,k)}${building?" · Under construction":""}</b> · ${(globalThis.HexNames?.city?.(c.name)??c.name)}<br><small>${DOUBLE_ZONE[k]||homeDistrict12(k)?zoneCaption(c,{k,i})+". ":""}${CIV.describe(c.f,k)}${building?" Original tile yields will be lost on completion.":" Replaces the original tile yields."}</small>`
}
function planner(c){
 show((globalThis.HexNames?.city?.(c.name)??c.name)+" · Plan Districts",`<div class="stack">
 <div class="box">Population ${c.pop} Specialty districts ${usedZones(c)} / ${capZ(c)} <span class="mint">Limit 1 per type per city</span>
 <p>Each population milestone at 1 / 4 / 7 / 10 / 13 unlocks 1 specialty district slot. Aqueducts, Dams, Canals, Neighborhoods, Spaceports and wonders do not count. Choose an unimproved tile in your territory with no resources. Citizens move to other tiles automatically. Select a district to compare sites on the map.</p></div>
 <div class="grid">${keys(ZONES).filter(k=>productionUnlocked(c,k)).map(k=>{
   const z=ZONES[k],spots=territory(c).filter(i=>legalSite(c,k,i));
   const why=zoneReason(c,k)||(!spots.length?"No suitable tiles":spots.length+(spots.length===1?" site":" sites"));
   return button("site:"+c.i+":"+k,`<div class="line"><b style="color:${z[5]}">${CIV.name(c.f,k)}</b><span>${specialty(k)?"Specialty":"No slot needed"}</span></div><small>${CIV.describe(c.f,k)}</small><small class="gold">${why} · ${z[3]} Production</small>`,"choice",!spots.length)
 }).join("")||"<small>No districts unlocked yet. Check the research trees for unlocks.</small>"}</div>${button("cat:"+c.i+":zone","District upgrades · Buildings","primary")}${button("build:"+c.i,"Other projects")}</div>`)
}
function startSite(c,k){
 const ids=territory(c).filter(i=>legalSite(c,k,i));if(!ids.length)return;
 modal.close();survey={c,k,ids};selected=c.i;selId=-1;
 zoom=Math.max(.82,Math.min(1.38,vh/400,vw/415));focus(c.i);$("scroll").scrollTop=0;update()
}
function siteList(){
 let {c,k,ids}=survey,z=ZONES[k];
 return `<span class="eyebrow">${(globalThis.HexNames?.city?.(c.name)??c.name)} · Choose a site</span><h2>${CIV.name(c.f,k)}</h2><p>${CIV.describe(c.f,k)}</p><small>Numbers show adjacency bonuses. Net yield changes are listed separately. Select a highlighted tile or an entry below to inspect it.</small>${button("adjacency","Adjacency Guide · A","small")}
 ${ids.map((i,n)=>button("pickSite:"+i,`<div class="line"><b>${n+1}. ${siteLabel(i)}</b></div><small>${zoneForecast(c,k,i)}</small>`,"choice left")).join("")}
 ${button("cancelSite","Cancel · Esc") }`
}
function confirmSite(i){
 let {c,k,ids}=survey;if(!ids.includes(i))return toast("Select a numbered district site.");
 const z=ZONES[k];
 show(CIV.name(c.f,k)+" · "+siteLabel(i),`<div class="stack">
 <div class="box"><p>${CIV.describe(c.f,k)}</p>
 <div class="impact">${zoneForecast(c,k,i)}</div></div>
 <p>Completing this project replaces the yields of this tile: ${terrainLabel(G.map[i])}. This estimate uses current policies and nearby tiles, excluding population changes. Districts cannot be moved once built.</p>
 <p>Replaces ${CIV.name(c.f,c.q)} but keeps its production progress. At ${projectRate(c,k)} Production per turn, expect about ${left(z[3],c.work,projectRate(c,k))} turns.</p>
 <div class="row grow">${button("close","Compare sites") }${button("ground:"+i,"Build here","hot")}</div></div>`)
}
function drawSurvey(c,i){
 if(!survey||!survey.ids.includes(i))return;
 let {c:t,k,ids}=survey;
 hex(c,46);c.fillStyle="#1139379e";c.fill();c.strokeStyle="#fff0a1";c.lineWidth=3.5;c.stroke();
 oval(c,0,-13,13,13,"#12353b","#edd28c",1.5);words(c,0,-13,ids.indexOf(i)+1,"#fff4d7",14);
 c.save();c.translate(0,14);
 const sz=Math.min(1,1/zoom);c.scale(sz,sz);
 rect(c,-36,-11,72,23,6,"#102d34ed","#efd08b");words(c,0,0,zoneBadge(t,k,i),"#ffe6a4",11);c.restore()
}
let policyTab="all",policyFocus="",policyInfo="";
function openCiv(reset=true,focus="",message=""){
 const p=G.ps[0],gov=RESEARCH.governments[p.civicGovernment],fee=Policy.cost(0),pre=beforeCapital(0),ended=!!G.end;
 const unlocked=p.civic.includes("law"),civic=RESEARCH.status(0,"civic"),isKnown=k=>Object.hasOwn(CARDS,k);
 const label=k=>CARDS[k]?.[0]||"",type=k=>CARDS[k][3],text=k=>RESEARCH.civic[k]?.[0]||"",gate=k=>RESEARCH.policyGate(0,k);
 const scroll=reset?0:modal.scrollTop,listScroll=reset?0:document.querySelector(".polCollection")?.scrollTop||0;
 if(reset){draft=p.pol.slice();policyTab="all";policyInfo="";policyFocus=""}
 if(focus&&isKnown(focus))policyFocus=focus;
 policyInfo=message;
 const review=Policy.seats(0,draft),changed=draft.length!==p.pol.length||draft.some(k=>!p.pol.includes(k));
 const ready=Policy.kList.filter(k=>!gate(k)),scope=k=>policyTab==="all"||policyTab==="ready"&&!gate(k)||type(k)===policyTab;
 const preamble=pre?"Preview only. Found a capital and complete Code of Laws to equip policies.":!unlocked?"Complete Code of Laws to unlock your first 4 policies.":ended?"Game over. View only.":policyInfo||"Select a card to add it to your draft. Select it again to remove it. Only confirmed changes affect yields.";
 const title=Policy.seatNames(Policy.mask(0)),base=total(0),alt=total(0,draft);
 const delta=Object.entries({prod:"Production",sci:"Science",gold:"Gold",culture:"Culture",faith:"Faith",food:"Food"}).map(([k,n])=>{
   const d=(alt[k]||0)-(base[k]||0);return d?`<span class="${d>0?"mint":"pink"}">${n} ${sg(d)}</span>`:""
 }).filter(Boolean).join(" · ");
 const disabled=!unlocked||pre||ended||!draft.length||!changed||p.gold<fee;
 const reason=ended?"Game over":pre?"No capital yet":!unlocked?"Requires Code of Laws":!draft.length?"Choose a policy card":!changed?"No changes":p.gold<fee?"Not enough Gold. Short by "+(fee-p.gold):fee?"Cost: "+fee+" Gold":"Free this time";
 const tabs=[["all","All"],["ready","Available"],["m","Military"],["e","Economic"],["d","Diplomatic"]];
 const cards=Policy.kList.filter(scope),available=cards.filter(k=>!gate(k)),later=cards.filter(k=>gate(k)&&gate(k).kind!=="obsolete"),old=cards.filter(k=>gate(k)?.kind==="obsolete");
 const detail=policyFocus&&isKnown(policyFocus)?policyFocus:"",g=detail?gate(detail):null;
 const slot=({kind,key})=>{
  const inner=`<small>${Policy.names[kind]}</small><b>${key?safe(label(key)):"Empty"}</b>`;
  return key?button("policyRemove:"+key,inner,"polSlot pol-"+kind).replace("<button ",`<button title="Remove ${safe(label(key))}" `):`<span class="polSlot pol-${kind} empty">${inner}</span>`
 };
 const card=k=>{
   const issue=gate(k),on=draft.includes(k),active=p.pol.includes(k),kind=type(k);
   const action=issue?"policyInspect:"+k:"policy:"+k;
   const state=issue?issue.text:on?"✓ In draft":active?"Removed":"+ Add to draft";
   return button(action,`<span class="polHead"><small>${Policy.names[kind]}</small><b>${safe(label(k))}</b>${active?'<i>Active</i>':""}</span>
    <span class="polDesc">${safe(CARDS[k][2])}</span><span class="polState">${safe(state)}</span>`,
    "polCard pol-"+kind+(on?" selected":"")+(issue?" locked":"")+(detail===k?" inspected":"")).replace("<button ",`<button aria-pressed="${on}" `)
 };
 const section=(title,group)=>group.length?`<section><h4>${title} <small>${group.length}</small></h4><div class="polGrid">${group.map(card).join("")}</div></section>`:"";
 const next=detail?RESEARCH.cards[detail]:unlocked?civic.target:"law";
 const tool=button("tree:gov","Governments ›","small")+button(next?"tree:civic:"+next:"civics",next?"View "+text(next)+" ›":"Civics Tree ›","small");
 const instructions=detail?`<div class="polDetail pol-${type(detail)}"><b>${safe(label(detail))}</b><small>${safe(CARDS[detail][2])}</small><span>${g?safe(g.text):"Unlocked by: "+text(RESEARCH.cards[detail])}</span></div>`:"";
 show("Government & Policies",`<div class="polSheet p8Sheet">
 <div class="polNav"><div><b>${gov[0]}</b> <span>${title}</span>${CIV.slotBonus(0)?" · Includes a bonus wildcard slot":""}</div><div>${tool}</div></div>
 <div class="polColumns">
 <div class="polLeft policyBar">
  <div class="polGroup"><h4>Active policies</h4><div class="polActive">${p.pol.map(label).join(" · ")||"No active policies"}</div><small>${safe(gov[3])}</small>
  <small>Gold ${p.gold} · Faith ${p.faith} (+${base.faith} / turn)</small></div>
  <div class="polGroup polDraft"><h4>Draft <small>${draft.length} / ${slots(0)}</small></h4>
  <div class="polSlots">${review.places.map(slot).join("")}</div>
  <div class="polYield">Change per turn: ${delta||"No change"}</div>
  <div id="p8Reason" role="status">${safe(preamble)}</div>
  <div class="polSubmit">${button("enact","Confirm","hot",disabled)}<small>${reason}</small></div></div>
  ${instructions}
  <small>Wildcard slots accept any card. Completing a civic grants one free policy change. Otherwise, check the cost before confirming.</small>
 </div>
 <div class="polRight"><div class="polFilter">${tabs.map(([id,title])=>button("policyTab:"+id,title+" "+(id==="all"?Policy.kList.length:id==="ready"?ready.length:Policy.kList.filter(k=>type(k)===id).length),id===policyTab?"small primary":"small")).join("")}</div>
 <div class="polCollection">${section("Unlocked",available)}${section("Locked",later)}${section("Obsolete",old)}${cards.length?"":'<p>No policies yet. Research Code of Laws first.</p>'}</div></div>
 </div></div>`);
 modal.scrollTop=scroll;
 const box=modal.querySelector(".polCollection");if(box)box.scrollTop=listScroll;
 if(focus){
   const elem=modal.querySelector(".polCard.inspected");
   if(elem){elem.focus({preventScroll:true});if(reset)elem.scrollIntoView({block:"nearest"})}
 }
}
function policyEdit(k){
 if(!Object.hasOwn(CARDS,k))return;
 if(G.end||beforeCapital(0)||RESEARCH.policyGate(0,k)){openCiv(false,k);return}
 let msg="";
 if(draft.includes(k)){
   draft=draft.filter(x=>x!==k);msg="Removed "+CARDS[k][0]+"."
 }else{
   const trial=[...draft,k];
   if(!Policy.seats(0,trial).rejected.length){
      draft=trial;msg=CARDS[k][0]+" added to the draft. Confirm to apply."
   }else{
      const possible=draft.filter(x=>CARDS[x][3]===CARDS[k][3]&&!Policy.seats(0,[...draft.filter(v=>v!==x),k]).rejected.length);
      if(possible.length===1){
        const old=possible[0];draft=draft.map(a=>a===old?k:a);msg=CARDS[k][0]+" replaces "+CARDS[old][0]+" in your draft."
      }else msg="No free "+Policy.names[CARDS[k][3]]+" or wildcard slot. Remove a selected card or change to a government with a suitable slot."
   }
 }
 openCiv(false,k,msg)
}
function diplomacy(){
 const actName={trade:"Establish route",war:"Declare war",peace:"Make peace",gift:"Send gift"};
 const n=routeNum(0),rGold=5+zoneCount(0,"harbor")+(active(0,"ecommerce")?5:active(0,"triangular")?4:active(0,"caravanserai")?2:0),rCulture=1+Number(active(0,"tradeConfed"));
 show("Diplomacy · Foreign Relations",`<div class="stack">
 <div class="box"><div class="line"><b class="gold">Trade routes ${n} / ${routeLimit(0)}</b><span>Treasury ${G.ps[0].gold} Gold</span></div>
 <p>Trade agreements last 6 turns and prevent attacks by either party. Each route gives you +${rGold} Gold, +${rCulture} Culture${active(0,"tradeConfed")?", +1 Science":""}${active(0,"ecommerce")?", +2 Production":active(0,"triangular")?", +1 Faith":""} per turn. Your partner benefits too. A Market or Lighthouse adds 1 trade route slot per city. Their bonuses do not stack.</p></div>
 ${Intel.missing()?Intel.blank():""}
 ${Intel.others().map(f=>{
   const r=rel(0,f),alive=towns(f).length;
   if(!alive)return `<div class="box">${getname(f)} · ${beforeCapital(f)&&army(f).some(u=>u.type==="settler")?"No capital yet":"Eliminated"}${Intel.summary(f)}</div>`;
   let options=r.state==="peace"?["trade","gift","war"]:r.state==="war"?["peace"]:["gift"];
   return `<div class="box stack"><div class="line">${button("nation:"+f,portrait(f)+getname(f)+" · "+FA[f].displayLeader,"small v4leader")}<b class="${war(0,f)?"pink":"mint"}">${relationName[r.state]}</b><span>Favor ${r.att}</span></div>
   <small>${styleText(f)} focus · Technologies ${G.ps[f].tech.length} Civics ${G.ps[f].civic.length} Culture ${G.ps[f].culture}</small>
   ${Intel.summary(f)}
   <p>${r.until?"Treaty ends in "+(r.until-G.turn)+" turns.":r.state==="war"?"Turns at war: "+(G.turn-r.since)+". Peace grants a 5-turn truce. Repeated peace deals cost more.":"Rivalry: Favor per turn −"+tension(f)+". From turn "+safetyTurn()+", neighboring rivals with no Favor left may declare war."}</p>
   <div class="row grow">${options.map(a=>button("offer:"+f+":"+a,actName[a]+(diplomacyCost(f,a)?" · "+diplomacyCost(f,a):""),"small "+(a==="trade"?"primary":a==="war"?"pink":""),!!noDeal(f,a))).join("")}</div>
   ${alarm(f)?`<small class="pink">This rival is on alert and may declare war. Gifts cannot prevent a coalition.</small>`:""}${DEAL.panel(f)}${options.filter(a=>noDeal(f,a)).map(a=>`<small>${actName[a]}: ${noDeal(f,a)}</small>`).join("")}</div>`
 }).join("")}
 ${Intel.others().length>1?"<h3>Relations between known civilizations</h3>"+foreignTable():""}<small>You cannot attack while at peace. Gifts grant +20 Favor. Rapid expansion can provoke rivals. Trade routes have a cooldown of 2 turns. Each rival considers distance, trade opportunities and threats to victory. On Standard and Hard, rivals may join forces against an expanding empire or a leader close to victory. Expired agreements offer no protection.</small></div>`)
}
function extraAction(a,b,k,j,c){
 switch(a){
   case "districts":planner(c);return true;
   case "site":startSite(c,k);return true;
   case "cancelSite":survey=null;update();return true;
   case "pickSite":confirmSite(j);return true;
   case "ground":{
     if(!survey||!assignZone(survey.c,survey.k,j))return true;
     const t=survey.c;survey=null;modal.close();flip(t.i,false);toast((globalThis.HexNames?.city?.(t.name)??t.name)+" · "+CIV.name(t.f,t.q)+" started");return true
   }
   case "civ":openCiv();return true;
   case "policyGov":
     if(RESEARCH.setGovernment(0,b)){update();openCiv()}return true;
   case "policyTab":
     policyTab=b;policyFocus="";openCiv(false);modal.querySelector(".polCollection").scrollTop=0;return true;
   case "policyFocus":openCiv(true,b);return true;
   case "policyInspect":openCiv(false,b,RESEARCH.policyGate(0,b)?.text||"");return true;
   case "policyRemove":if(draft.includes(b))policyEdit(b);return true;
   case "policy":policyEdit(b);return true;
   case "enact":
     if(!G.end&&choosePolicy(0,draft)){modal.close();update();toast("Policies enacted: "+G.ps[0].pol.map(k=>CARDS[k][0]).join(", "))}
     else openCiv(false,"","Check your policy slots and Gold.");
     return true;
   case "diplomacy":diplomacy();return true;
   case "offer":
     if(noDeal(j,k))return true;
     if(k==="war")show("Declare war on "+getname(j)+"?",`<div class="stack"><p>Both sides will be able to attack. You must fight at least two turns before you can pay for peace.</p>${button("declare:"+j,"Declare War","hot")}${button("diplomacy","Cancel")}</div>`);
     else{accord(j,k);update();diplomacy()}return true;
   case "declare":accord(j,"war");update();diplomacy();return true
 }
 return false
}
