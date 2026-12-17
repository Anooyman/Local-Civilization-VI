;const AtlasSchool=(()=>{

const cost=(f,k)=>RESEARCH.cost(f,"tech",k);
const known=k=>has(0,k),activeTech=k=>G.ps[0].target===k;
const state=k=>known(k)?"done":activeTech(k)?"active":available(0,k)?"ready":"wait";
const status={done:"已掌握",active:"研究中",ready:"可研究",wait:"待前置"};
const open=(tab,k,label,cls="")=>button("atlas:"+tab+(k!==""?":"+k:""),label,"ta-link "+cls);
const techLink=(k,label)=>open("tech",k,label||((known(k)?"✓ ":"")+TECH[k][0]),"ta-"+state(k));
const row=(name,body)=>`<div class="ta-row"><span>${name}</span><div>${body}</div></div>`;
const links=list=>list.map(k=>techLink(k)).join("");
const kind=k=>Wonders.is(k)?"wonder":zoned(k)||upgrades[k]?"district":ITEMS[k][4]?"unit":SpaceFlight.is(k)?"goal":"building";
const kindName={unit:"队伍",building:"建筑",district:"区划",wonder:"奇观",goal:"胜利工程"};
const techGate=k=>typeof RESEARCH!=="undefined"?RESEARCH.gates(k).tech:ITEMS[k][2];
const iron=k=>stockCost(k)?` · ${stockCost(k)} ${GOODS[stockKind(k)]}`:"";
const pay=k=>ITEMS[k][1]+" 产能"+iron(k);
const eraLink=n=>open("civic",n,ERAS[n][0],"ta-culture");
const name=k=>typeof CIV!=="undefined"&&CIV.name?CIV.name(0,k):ITEMS[k][0];
const desc=k=>typeof CIV!=="undefined"&&CIV.describe?CIV.describe(0,k):ITEMS[k][3];


const nation=()=>typeof CIV!=="undefined"?CIV.of(0):null;
const local=s=>ITEMS[nation()?.key]?s.split(ITEMS[nation().key][0]).join(nation().unique):s;
const buildLink=q=>open("guide",q,name(q)+" ›");
const tabs={tech:"科技树",civic:"市政",guide:"建造图鉴",nations:"文明",goals:"胜局"};
function guideSheet(tabKey){
 const q=Object.hasOwn(ITEMS,tabKey)&&tabKey!=="trade"?tabKey:"college",entry=ITEMS[q];
 const gate=techGate(q),full=typeof RESEARCH!=="undefined"?RESEARCH.gates(q):{},w=Wonders.defs?.[q],u=upgrades[q],group=kind(q),z=ZONES[q];
 let details="";
 if(q==="spaceport")details+="<div>宇航中心不占专业区名额，须选择平坦陆地。</div>";
 else if(z){
   const supported=keys(ITEMS).filter(t=>!upgrades[t]&&RESEARCH.gates(t)?.zone===q).concat(keys(upgrades).filter(t=>upgrades[t].k===q));
   details+='<div class="ta-current">'+(specialty(q)?"占 1 个专业区名额":"不占专业区名额")+" · 城市三格内自有领地，同类限一处。</div>";
   if(DOUBLE_ZONE[q])details+="<div>市中心算一个区域。每类成对来源单独计算，不足一对舍去。</div>";
   if(supported.length)details+=row("本区建筑",supported.map(buildLink).join(""));
 }
 if(u)details+=row("先建",q==="upcamp2"?buildLink("upcamp1")+" 或 "+buildLink("stable"):buildLink(u.level===1?u.k:"up"+u.k+1));
 if(full.tier)details+=row("先建",q==="broadcast"?buildLink("uptheatre2")+" 或 "+buildLink("artifactMuseum"):buildLink("up"+full.zone+full.tier));
 if(Buildings12.alternatives(q).length)details+=row("互斥",Buildings12.alternatives(q).map(buildLink).join(" / "));
 if(Buildings12.conversions[q])details+="<div>本城需有不同类型的发电厂</div>";
 if(w)details+=row("时代",ERAS[w.stage][0])+`<div>选址：${w.site}。世界唯一，先建成者获得。</div>`;
 if(entry[4])details+=`<div class="ta-current">基础移动 ${entry[4]} · 战力 ${entry[5]} · 生命值 ${entry[6]}</div>`;
 if(group==="goal")details+=row("本城须建",buildLink("spaceport"))+(SpaceFlight.sequence.indexOf(q)>0?row("先完成",buildLink(SpaceFlight.sequence[SpaceFlight.sequence.indexOf(q)-1])):"")+open("goals","","查看胜利条件 ›");
 if(nation()?.key===q)details+=open("nations",nation().id,"本邦特色 · "+nation().name+" ›");
 let description=desc(q);
 if(u||w||group==="goal")description=local(description);
 const index=keys(kindName).map(kindId=>{
   const items=keys(ITEMS).filter(k=>k!=="trade"&&kind(k)===kindId);
   if(kindId==="district")items.sort((a,b)=>{const order=k=>keys(ZONES).indexOf(upgrades[k]?.k||k)*3+(upgrades[k]?.level||0);return order(a)-order(b)});
   return `<div class="ta-collection"><b>${kindName[kindId]}</b><div class="ta-items ta-${kindId}">${items.map(k=>open("guide",k,(upgrades[k]?["","Ⅰ ","Ⅱ "][upgrades[k].level]:"")+name(k),k===q?"ta-chosen":"")).join("")}</div></div>`
 }).join("");
 return `<div class="ta-grid ta-book"><section class="ta-index">${index}</section>
  <section class="ta-focus">
    <div class="line ta-head"><h2>${name(q)}</h2><b class="gold">${kindName[group]}</b></div>
    <div class="mint">${pay(q)}</div>
    ${row("科技前置",gate?techLink(gate):"无")}
    ${full.civic?row("市政前置",open("civic",full.civic,RESEARCH.civic[full.civic][0]+" ›")):""}
    ${full.zone?row("本城区划",buildLink(full.zone)):""}${full.building?row("本城建筑",buildLink(full.building)):""}
    <div class="ta-desc">${description}</div>
    ${details}
    ${button("catalog","查区域与建筑联动 ›","localBuildLink")}
  </section></div>`
}
function nations(id){
 const x=CIV.get(id)||nation()||CIV.list[0],player=nation()?.id;
 const gate=ITEMS[x.key]?techGate(x.key):null;
 const index=CIV.list.map(m=>{
   const f=G.ps.findIndex(p=>p.civ===m.id);
   return open("nations",m.id,`<span style="color:${m.accent}">${m.name}${f===0?" · 你":f>0&&Intel.met(f)?" · 已接触":""}</span><small>${m.tags.join(" / ")}</small>`,m.id===x.id?"ta-chosen":"")
 }).join("");
 return `<div class="ta-grid ta-book"><section class="ta-flags">${index}</section>
   <section class="ta-focus">
    <div class="line ta-head"><h2 style="color:${x.accent}">${x.name}</h2><b>${x.displayLeader}</b></div>
    <small>文明图鉴 · ${x.id===player?"本国":"通用资料，不代表本局出场"}</small>
    <div class="ta-section">${x.trait}</div><div>${x.desc}</div>
    <div class="ta-section">${x.unique}</div><div>${x.effect}</div>
    ${gate?row("科技",techLink(gate)):""}
    ${player===x.id&&ITEMS[x.key]?open("guide",x.key,"查看"+x.unique+" ›"):""}
    <div class="ta-current">${x.tip}</div>
   </section></div>`
}

function goals(){return victoryRules()}

let fromCouncil=false,priorScroll=0;
function render(tab="tech",key=""){
 const inside=modal.open&&!!$("content").querySelector(".ta-sheet");
 const fromPanel=!inside&&modal.open&&!!$("content").querySelector(".policyBar");
 if(!inside){fromCouncil=fromPanel;priorScroll=fromPanel?modal.scrollTop:0}
 if(tab==="council"){openCiv(!fromCouncil);if(fromCouncil)modal.scrollTop=priorScroll;return}
 const renderers={guide:guideSheet,nations,goals};
 if(!Object.hasOwn(renderers,tab)||tab==="nations"&&typeof CIV==="undefined")return RESEARCH.open(tab==="civic"?"civic":"tech",key);
 const nav=keys(tabs).filter(t=>t!=="nations"||typeof CIV!=="undefined").map(t=>`<button data-act="atlas:${t}" aria-pressed="${t===tab}">${tabs[t]}</button>`).join("");
 const page=renderers[tab](key);
 show("百科全书 · "+tabs[tab],`<div class="ta-sheet"><nav class="ta-nav">${nav}</nav>${page}</div>`);
 const focus=$("content").querySelector(".ta-focus");
 if(inside&&key!==""&&focus){
   const bottom=modal.getBoundingClientRect().bottom,start=focus.getBoundingClientRect().top;
   if(start>bottom-178)modal.scrollTop+=start-bottom+Math.min(focus.offsetHeight+12,Math.max(180,modal.clientHeight*.65))
 }
}
function action(s){
 if(!s.startsWith("atlas:"))return false;
 const [,tab,key]=s.split(":");
 render(tab,key);return true
}
return {cost,render,action}

})();
function atlasResearchCost(f,k){return typeof RESEARCH!=="undefined"?RESEARCH.cost(f,"tech",k):AtlasSchool.cost(f,k)}
function openAtlas(tab,k){return typeof RESEARCH!=="undefined"&&["tech","civic"].includes(tab)?RESEARCH.open(tab,k):AtlasSchool.render(tab,k)}
function atlasAct(action){return AtlasSchool.action(action)}
