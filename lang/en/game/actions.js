
function research(){return typeof RESEARCH!=="undefined"?RESEARCH.open("tech"):openAtlas("tech")}
function projects(c){if(!TidalFlow.focusCity(c))construct(c)}
function empire(){
 show(getname(0)+" · Empire",`<div class="stack"><h3>Cities · Select to locate</h3><div class="grid">
 ${towns(0).map(c=>button("town:"+c.i,`<b>${(globalThis.HexNames?.city?.(c.name)??c.name)} · Population ${c.pop}</b><br><span class="gold">Specialty districts ${usedZones(c)} / ${capZ(c)}</span><br><small>${CIV.name(c.f,c.q)} Production +${projectRate(c)}</small>`)).join("")}
 </div><h3>Units · Select to locate</h3><div class="grid">
 ${army(0).map(u=>button("unit:"+u.i,`<b>${unitName(u)} ${u.mp} MP</b><br><small>Health ${u.hp} / ${maxhp(u)}</small>`)).join("")}</div></div>`)
}
function victory(){
 const e=G.end;
 const done=e?'<div class="box"><h2>'+(e.f<0?"Defeat":getname(e.f)+" wins")+'</h2><small>Turn '+G.turn+' · '+ROUTES[e.route]+'</small></div>':"";
 show(e?"Game Over":"Victory Conditions",done+victoryRules()+(e?button("file","Saves & New Game","hot"):""))
}
const guide=()=>`<div class="stack"><div class="eyebrow">Civilization VI Offline v1.0 · Unofficial strategy project</div>
<div class="row grow">${button("nation",getname(0)+" · Leader","primary")}${button("atlas:guide","Build Guide")}${button("victory","Victory Conditions")}</div>
<h3>Getting started</h3><p>Founding costs 2 movement points. Health does not pay for actions. Select your Settler, found a capital, then select the city name to choose production. Select a unit and a destination to preview its route. Right-click to issue orders. Scroll to zoom, drag to pan, press Q / E to rotate and R to change the camera angle. You must meet other civilizations and spot their cities before they appear on the map.</p>
<h3>Language & saves</h3><p>Use the globe in the lobby or the top bar to switch between English and Simplified Chinese. Your current game carries over in this browser tab. Keep a JSON backup if you move the game or clear browser data.</p>
<div class="row grow">${button("switchLanguage","简体中文")}${button("file","Saves")}</div>
<h3>Resources & villages</h3><p>A gold tent marks a Tribal Village. The first unit to enter claims a random gift for its civilization: Gold, a Eureka, an Inspiration or a Relic. The map shows a reward card and the journal keeps the entry. A gray tent marks a past sighting. Other resources are not collected by walking over them. Click Resources &amp; villages above the minimap, choose a symbol, then click a location to center the camera. The I key is optional. Strategic resources appear only after research.</p>
<div class="row grow">${button("mapGuide","Resources & villages")}</div>
<h3>Research & policies</h3><p>Science advances technologies (T), while Culture advances civics (V). Select a node to check its prerequisites, unlocks and Eureka or Inspiration objective. Complete the objective to gain a research boost. City production lists only unlocked projects. If a project still needs land, population or resources, its card explains why. The guide also lists reference-only entries. Completing civics unlocks policies. Select a card to see its effects and slot requirements.</p>
<div class="row grow">${button("research","Technology Tree · T")}${button("civics","Civics Tree · V")}${button("civ","Policies · P")}</div>
<h3>City planning</h3><p>Build within city territory, 1 to 3 tiles from its center. Gain a specialty district slot at population 1, 4, 7, 10 and 13. New Settlers require 2 population and consume 1 on completion. Adjacency matters: a Campus gains +1 Science for each adjacent mountain. Compare sites before confirming production. Press M to cycle through the four 3D map styles or use ▾ in the lower left to choose one. Press L for terrain labels and A for the district guide, including building and adjacency bonuses.</p><div class="row grow">${button("adjacency","District Guide · A")}${button("catalog","Districts & Buildings")}</div>
<p>This independent offline strategy game adapts some familiar rules. Maps, combat, diplomacy and pacing are simplified. See Victory for the distinction between playable victory conditions and reference entries.</p></div>`;
let saved=false;
function backup(){try{localStorage.setItem(DATA,JSON.stringify(G));saved=true}catch{saved=false}}
function decode(s){
 let obj=JSON.parse(s);
 if(obj?.version===10){
   // 只迁移导入文件的解析副本，不读写本地自动存档，也不重新生成地图或重放回合。
   if(!Array.isArray(obj.map)||obj.map.length>2223)throw Error("bad save");
   TIDAL_MAP.markFloodplains?.(obj.map);
   obj.version=12;
 }else if(obj?.version===11)obj.version=12;
 if([12,13].includes(obj?.version))upgradeResourceSave14(obj);
 else if(obj?.version!==14)throw Error("legacy");
 if(!valid(obj))throw Error("bad save");return obj
}
function fileMenu(){
 show("Saves & New Game",`<div class="stack"><h3>v1.0 · ${summaryLabel(G)}</h3>
 <p>${["Easy","Standard","Hard"][G.mode]} difficulty · ${worldLabel(G.size)+" "+W+"×"+H} · Seed ${G.seed}</p>
 <small>${Intel.civs().map(getname).join(" / ")} · ${Intel.count()}</small>
 <p>${saved?"This browser has saved your game. Moving the HTML file, clearing browser data or changing devices may make it inaccessible. ":"Autosave is unavailable. Export before closing. "}Keep a JSON backup. Back up your progress before importing another save.</p>
 <div class="row grow">${button("export","Export Save","primary")}${button("import","Import Save")}</div>
 <hr><p>Starting a new game replaces your autosave. Export first to keep your progress.</p>
 ${button("lobby","Main Menu · Choose civilization & map","hot")}${button("close","Resume Game")}</div>`)
}
function boot(){
 $("ribbon").textContent="Drag to pan · Scroll to zoom · Click a tile to inspect";
 survey=null;cx=undefined;hover=-1;drag=null;moves=null;selId=-1;selected=-1;zoom=1;$("toast").style.display="none";
 window.TidalHUD7?.mount?.();window.Chartroom?.prepare();buildAtlas();vision();resize();
 const founder=beforeCapital(0)&&army(0).find(u=>u.type==="settler");
 const i=founder?.i??towns(0)[0]?.i??cap[0];
 focus(i,true);flip(i,!!founder);if(G.end)victory()
}
let queued,inLobby=true;
$("importer").onchange=async e=>{
 const file=e.target.files[0];e.target.value="";if(!file)return;
 try{
   if(file.size>3500000)throw Error();queued=decode(await file.text());
   show("Load this save?",`<div class="stack"><p>${summaryLabel(queued)} · Seed ${queued.seed}. This will replace your current progress. ${queued.resources14?"":"This save retains its original resource map. Start a new game for the expanded resource set."}</p>${button("load","Load Save","hot")}${button("close","Cancel")}</div>`)
 }catch(err){queued=undefined;show("Import failed",err.message==="legacy"?"Incompatible save format. Current progress is unchanged.":"Choose a complete JSON save exported by the game. Current progress is unchanged.")}
};
function act(action){
 if(action==="close"){modal.close();return}
 if(action==="dismissVillageGifts"){dismissVillageGifts();return}
 if(action==="load"&&queued){G=queued;queued=undefined;configure(G);modal.close();if(inLobby){inLobby=false;closeLauncher()}boot();toast("Loaded turn "+G.turn);return}
 if(inLobby||!G)return;
 if(action==="switchLanguage")return window.HexLocale?.change();
 if(action==="mapGuide"){if(modal.open)modal.close();return $("mapLegend")?.click()}
 if(action==="terrainNames")return toggleTerrainNames();
 if(action==="mapTheme")return toggleTabletop();
 if(action==="catalog")return districtGuide(undefined,"catalog");
 if(action==="adjacency"||action.startsWith("adjacency:"))return districtGuide(action.split(":")[1]);
 if(TidalFlow.act(action)||window.TidalOrders?.action(action))return;
 if(action==="end"&&!survey&&TidalFlow.review().pending.length)return TidalFlow.act("nextPriority");
 let [a,b,k]=action.split(":"),u=picked(),p=G.ps[0],j=+b,c=city(j);
 const close=()=>modal.close();
 if(a==="close")return close();
 if(a==="lobby")return showLobby();
 if(typeof RESEARCH!=="undefined"){
   if(beforeCapital(0)&&["learn","treeGov","enact"].includes(a))return toast("Found your capital first.");
   if(a==="buildGate"&&(b==="tech"||b==="civic"))return RESEARCH.open(b,k);
   if(a==="civics"||a==="atlas"&&(b==="tech"||b==="civic"))return RESEARCH.open(a==="civics"?"civic":b,k);
   if(RESEARCH.act(action))return;
 }
 if(window.TidalHUD7?.act?.(action))return;

 if(a==="nation")return nation(Number.isInteger(j)?j:0);
 if(window.TidalCityUI?.act(action))return;
 if(atlasAct(action))return;
 if(DEAL.act(action)||Wonders.act(action)||townAct(action))return;
 if(extraAction(a,b,k,j,c))return;
 if(survey&&!(["fit","plus","minus","help","grid","yieldLens","rotateL","rotateR","tilt","mapStyle","motion"].includes(a))){survey=null;update();if(a==="end"||a==="forceEndConfirm")return}
 if(a==="help")return show("How to Play",guide());
 if(a==="file")return fileMenu();
 if(a==="export"){
   let url=URL.createObjectURL(new Blob([JSON.stringify(G)],{type:"application/json"})),link=document.createElement("a");
   link.href=url;link.download="HexCivilizations-v1.0-"+G.seed+"-T"+G.turn+".json";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);return
 }
 if(a==="import")return $("importer").click();
 if(a==="log")return show("World History",G.log.map(l=>`<div class="log"><span class="gold">Turn ${l.turn} · </span>${safe(globalThis.HexNames?.log?.(l.msg)??l.msg)}</div>`).join(""));
 if(a==="empire")return empire();
 if(a==="victory")return victory();
 if(a==="research")return research();
 if(a==="home"){let i=towns(0)[0]?.i??cap[0];focus(i,true);flip(i,false);return}
 if(a==="fit")return fit();
 if(a==="rotateL"||a==="rotateR")return rotateChart(a==="rotateL"?-45:45);
 if(a==="tilt")return tiltChart();
 if(a==="mapStyle")return toggleMap();
 if(a==="motion")return cycleMotion();
 if(a==="grid"||a==="yieldLens"){
   if(a==="grid")mapGrid=!mapGrid;else yieldLens=!yieldLens;
   const control=document.querySelector('[data-act="'+a+'"]');
   control?.setAttribute("aria-pressed",String(a==="grid"?mapGrid:yieldLens));frame();return
 }
 if(a==="plus"||a==="minus")return scaleBy(a==="plus"?1.2:1/1.2);
 if(a==="unit"||a==="town"){if(!Intel.visible(j)&&!(a==="town"&&Intel.city(j)))return;close();flip(j,a==="unit",true);if(a==="town"&&Intel.visible(j)&&c&&!c.f)TidalFlow.focusCity(c);return}
 if(G.end)return victory();
 if(a==="next")return chooseNext();
 if(a==="idle"){
   const choices=towns(0).filter(c=>c.q==="trade");
   if(!choices.length)return toast("Every city already has a project.");
   let t=choices[(choices.indexOf(city(selected))+1)%choices.length];flip(t.i,false,true);return
 }
 if(a==="tech"&&available(0,b)){close();p.target=b;toast("Researching: "+TECH[b][0])}
 if(a==="build"&&c&&!c.f)return projects(c);
 if(a==="queue"&&c&&!c.f&&k!=="trade"&&ordinary(k)){
   const gate=buildBlock(c,k);
   if(gate){toast(gate.text);return}
   close();if(switchTo(c,k)){c.tradeFocus=k==="trade";toast((globalThis.HexNames?.city?.(c.name)??c.name)+" · "+CIV.name(c.f,k))}
 }
 if(a==="rush"&&rush(c))toast(G.log[0].msg);
 if(a==="skip"&&u){if(typeof Tactics!=="undefined")Tactics.drop(u);u.mp=0}
 if(a==="rest"&&u&&u.mp)restore(u);
 if(a==="upgrade"&&upgradeUnit(u)){update();toast(G.log[0].msg);return}
 if(a==="deliver"&&deliver(u,j)){selId=-1;update();toast(G.log[0].msg);return}
 if(a==="attack"&&u&&canAttack(u,j)){
   close();combat(u,j);toast(G.log[0].msg);
   if(picked())selected=u.i;else {selId=-1;selected=j}
 }
 if(a==="settle"&&u){const first=beforeCapital(0);if(settle(u)){selId=-1;toast(G.log[0].msg);update();if(first)return;return projects(city(selected))}toast(u.mp<SETTLE_MP?"Founding costs "+SETTLE_MP+" movement points.":settlementWhy(u.i));return}
 if(a==="end"||a==="forceEndConfirm"){
   if(modal.open)modal.close();
   if(typeof movingOnChart==="function"&&movingOnChart())stopChartMotion();
   let before=G.log[0];tick();vision();
   const same=army(0).find(v=>v.id===selId);
   if(!G.end&&same)selected=same.i;else selId=-1;
   if(before!==G.log[0])toast(G.log[0].msg);
   $("scroll").scrollTop=0
 }
 update();if(G.end)victory()
}
document.addEventListener("click",e=>{let b=e.target.closest("[data-act]");if(b&&!b.disabled){b.blur();act(b.dataset.act)}});
window.addEventListener("keydown",e=>{
 if(e.target.closest?.("button,input,select,textarea,[contenteditable=true]")||inLobby||e.ctrlKey||e.altKey||e.metaKey||modal.open||e.repeat)return;
 if(e.key==="Escape"&&movingOnChart()){stopChartMotion();return}
 if(survey&&e.key==="Escape"){act("cancelSite");return}
 let a=({l:"terrainNames",m:"mapTheme",a:"adjacency",q:"rotateL",e:"rotateR",r:"tilt",y:"yieldLens",n:"nation",b:"deal:1",p:"civ",v:"civics",d:"diplomacy",Enter:e.shiftKey?"forceEnd":"nextPriority"," ":"next",c:"home",t:"research",h:"help","+":"plus","-":"minus"})[e.key];
 if(a){e.preventDefault();act(a)}
});
window.addEventListener("resize",()=>{if(!inLobby)resize()});
if(typeof ResizeObserver==="function")new ResizeObserver(()=>{if(!inLobby&&G&&(map.clientWidth!==vw||map.clientHeight!==vh))resize()}).observe($("chart"));
try{G=decode(localStorage.getItem(DATA));configure(G)}catch{G=null}
showLobby();
