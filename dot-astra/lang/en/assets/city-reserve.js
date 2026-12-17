// 城市规划地图及焦点的兼容入口；前厅和主模拟之间不共享临时面板状态。
window.TidalCityUI=(()=>{
 const ring=i=>dist(survey.c.i,i);
 const modeLabel={land:"Buy land",site:"Build district",queue:"Reserve site"};
 const owned=c=>c?.f===0&&city(c.i)===c&&!G.end;
 const tileText=(c,i)=>siteLabel(i)+" · Ring "+dist(c.i,i);
 function disabled(c,k){return zoneReason(c,k)||(!c.land.some(i=>legalSite(c,k,i))?"No eligible tiles":"")}
 function explain(c,i){
  const t=G.map[i],who=holding(i);
  if(who===c)return c.ds.some(d=>d.i===i)?"District":c.site===i?"Building":reserves(c).some(d=>d.i===i)?"Reserved":"City territory";
  return who?"Owner: "+Intel.territory(who):buyReason(c,i,{ignoreGold:true})||"For sale";
 }
 function townTools(c){
  const p=landProgress(c);
  return `<div class="row wrap">${button("cityLand:"+c.i,"City land · "+p.count+" tiles","small primary")}${button("cityPlan:"+c.i,"Districts · "+usedZones(c)+"/"+capZ(c),"small")}</div><small>Border growth ${p.have}/${p.need} · ${p.next<0?"At boundary":p.turns?`About ${p.turns} turns`:"Waiting for Culture"}</small>`;
 }
 function planner(c){
  if(!owned(c))return;
  show(HexNames.city(c.name)+" · District planner",`<div class="stack">
  <div class="box"><div class="line"><b>Specialty slots used ${usedZones(c)} / ${capZ(c)}</b><b>Population ${c.pop}</b></div><p>Gain a slot at 1, 4, 7, 10 and 13 population. Completed, active and queued districts count. Aqueducts, Dams, Canals, Neighborhoods, Spaceports, Wonders and the City Center are exempt. Build within the first three rings of this city.</p></div>
  ${townTools(c)} ${button("adjacency:"+c.i,"Adjacency guide · A","small")}
  <div class="grid">${keys(ZONES).filter(k=>productionUnlocked(c,k)).map(k=>{
    const why=disabled(c,k),z=ZONES[k],gate=buildBlock(c,k);return `<div class="box stack"><div class="line"><b>${CIV.name(c.f,k)}</b><small>${specialty(k)?"Specialty":"No slot needed"}</small></div><small>${CIV.describe(c.f,k)}</small>
    <div class="row wrap">${button("citySite:"+c.i+":"+k,"Pick site","small",!!why)}${button("cityQueue:"+c.i+":"+k,"Queue site","small",!!why||c.queue.length>=4||c.q==="trade")}</div>
    ${gate&&["civic","tech"].includes(gate.kind)?button("buildGate:"+gate.kind+":"+gate.key,"View prerequisites","small"):""}${why?`<small class="gold">${why}</small>`:""}</div>`;
  }).join("")}</div>${keys(ZONES).some(k=>productionUnlocked(c,k))?"":"<small>No new districts unlocked for this city.</small>"}${button("atlas:guide","Build guide","small")}</div>`);
 }
 function select(c,mode,k){
  if(!owned(c))return;
  const ids=mode==="land"?ringFrontier(c):c.land.filter(i=>legalSite(c,k,i,{queue:mode==="queue"}));
  survey={kind:mode,mode,c,k,ids};selected=c.i;selId=-1;
  modal.close();focus(c.i,true);if(mapMode()==="3d"&&vw<550)scaleBy(.71);update()
 }
 function list(){
  if(!survey||!survey.mode)return null;
  const {c,mode,ids,k}=survey;
  const land=mode==="land",p=land&&landProgress(c);
  return `<div class="stack"><div class="eyebrow">${HexNames.city(c.name)} · ${modeLabel[mode]}</div><h2>${land?"Territory & borders":CIV.name(c.f,k)}</h2>
  ${land?`<p>Buy adjacent neutral land within three rings. Border growth: ${p.have}/${p.need} Culture.${p.next>=0?" Next tile: "+tileText(c,p.next):" No land left to claim."}</p>`:`<p>Map labels include policy bonuses. The list also shows net city changes from reassigned citizens and neighboring districts.</p>`}
  <div class="row grow">${button("cancelSite","Back · Esc","small")}${land?"":button("adjacency","Adjacency guide · A","small")}</div>
  ${[1,2,3].map(r=>`<details ${ids.some(i=>ring(i)===r)?"open":""}><summary>Ring ${r} · ${ids.filter(i=>ring(i)===r).length} sites</summary>${ids.filter(i=>ring(i)===r).map(i=>button("cityPick:"+i,`<b>${tileText(c,i)}</b><br><small>${land?landPrice(c,i)+" Gold"+(buyReason(c,i)?" · "+buyReason(c,i):""):zoneForecast(c,k,i)}</small>`,"choice left")).join("")}</details>`).join("")}</div>`;
 }
 function pick(i){
  if(!survey||!survey.mode||!G.map[i])return false;
  const {c,k,mode}=survey,land=mode==="land",why=land?buyReason(c,i):siteReason(c,k,i,{queue:mode==="queue"});
  const info=land?explain(c,i):why||"Valid site";
  show(HexNames.city(c.name)+" · "+tileText(c,i),`<div class="stack"><div class="box"><b>${info}</b><p>${why||(land?landPrice(c,i)+" Gold. This city will own the tile.":zoneForecast(c,k,i))}</p></div>
  <div class="row grow">${button("close","Compare")}${button("cityConfirm:"+i,land?"Buy tile":mode==="queue"?"Reserve & queue":"Build here","hot",!!why)}</div></div>`);
  return true
 }
 function act(action){
  const [a,b,k]=action.split(":"),i=+b,c=city(i);
  if((a==="districts"||a==="cityPlan")&&owned(c)){planner(c);return true}
  if(a==="cityLand"&&owned(c)){select(c,"land");return true}
  if((a==="citySite"||a==="cityQueue")&&owned(c)){select(c,a==="cityQueue"?"queue":"site",k);return true}
  if(a==="cityPick"&&survey?.mode)return pick(i);
  if(a==="cityConfirm"&&survey?.mode){
   const {c,k,mode}=survey;
   if(!owned(c))return true;
   const ok=mode==="land"?buyLand(c,i):mode==="queue"?queueDistrict(c,k,i):assignZone(c,k,i);
   if(ok){modal.close();if(mode==="land"){survey.ids=ringFrontier(c);update();toast(G.log[0].msg)}else{survey=null;flip(c.i,false);toast(mode==="queue"?"District site reserved":"Worked")}}
   return true
  }
  return false
 }
 return {act,townTools,drawFlat:null,draw3D:null,list,pick}
})();
