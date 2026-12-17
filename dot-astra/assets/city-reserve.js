// 城市规划地图及焦点的兼容入口；前厅和主模拟之间不共享临时面板状态。
window.TidalCityUI=(()=>{
 const ring=i=>dist(survey.c.i,i);
 const modeLabel={land:"扩地",site:"建设区划",queue:"排队留地"};
 const owned=c=>c?.f===0&&city(c.i)===c&&!G.end;
 const tileText=(c,i)=>siteLabel(i)+" · 第 "+dist(c.i,i)+" 圈";
 function disabled(c,k){return zoneReason(c,k)||(!c.land.some(i=>legalSite(c,k,i))?"没有符合条件的地块":"")}
 function explain(c,i){
  const t=G.map[i],who=holding(i);
  if(who===c)return c.ds.some(d=>d.i===i)?"已建区划":c.site===i?"建设中":reserves(c).some(d=>d.i===i)?"已留地":"本城领地";
  return who?"属 "+Intel.territory(who):buyReason(c,i,{ignoreGold:true})||"可买";
 }
 function townTools(c){
  const p=landProgress(c);
  return `<div class="row wrap">${button("cityLand:"+c.i,"城市领地 · "+p.count+" 格","small primary")}${button("cityPlan:"+c.i,"三圈区划 · "+usedZones(c)+"/"+capZ(c),"small")}</div><small>自然扩地 ${p.have}/${p.need} · ${p.next<0?"已达边界":p.turns?`约 ${p.turns} 回合`:"等待文化"}</small>`;
 }
 function planner(c){
  if(!owned(c))return;
  show(c.name+" · 规划市域",`<div class="stack">
  <div class="box"><div class="line"><b>已用专业区 ${usedZones(c)} / ${capZ(c)}</b><b>人口 ${c.pop}</b></div><p>每城第 1、4、7、10、13 人口开放名额。已建、施工与排队同时计入；水渠、堤坝、运河、社区、宇航中心、奇观、市中心不占。只可在同城的第一至第三圈选址。</p></div>
  ${townTools(c)} ${button("adjacency:"+c.i,"相邻速查 · A","small")}
  <div class="grid">${keys(ZONES).filter(k=>productionUnlocked(c,k)).map(k=>{
    const why=disabled(c,k),z=ZONES[k],gate=buildBlock(c,k);return `<div class="box stack"><div class="line"><b>${CIV.name(c.f,k)}</b><small>${specialty(k)?"专业区":"免名额"}</small></div><small>${CIV.describe(c.f,k)}</small>
    <div class="row wrap">${button("citySite:"+c.i+":"+k,"地图选址","small",!!why)}${button("cityQueue:"+c.i+":"+k,"排队选址","small",!!why||c.queue.length>=4||c.q==="trade")}</div>
    ${gate&&["civic","tech"].includes(gate.kind)?button("buildGate:"+gate.kind+":"+gate.key,"查看研究前置","small"):""}${why?`<small class="gold">${why}</small>`:""}</div>`;
  }).join("")}</div>${keys(ZONES).some(k=>productionUnlocked(c,k))?"":"<small>本城暂无已解锁的待建区域。</small>"}${button("atlas:guide","建造图鉴","small")}</div>`);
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
  return `<div class="stack"><div class="eyebrow">${c.name} · ${modeLabel[mode]}</div><h2>${land?"领地与边界":CIV.name(c.f,k)}</h2>
  ${land?`<p>只买相连的三圈以内中立格。自然扩张 ${p.have}/${p.need} 文化。${p.next>=0?" 下一格："+tileText(c,p.next):" 暂无可扩地块。"}</p>`:`<p>图中标注相邻加成（含政策）。列表另算本城净变化，包含市民换岗和周边区域的变化。</p>`}
  <div class="row grow">${button("cancelSite","返回 · Esc","small")}${land?"":button("adjacency","相邻速查 · A","small")}</div>
  ${[1,2,3].map(r=>`<details ${ids.some(i=>ring(i)===r)?"open":""}><summary>第 ${r} 圈 · ${ids.filter(i=>ring(i)===r).length} 个候选</summary>${ids.filter(i=>ring(i)===r).map(i=>button("cityPick:"+i,`<b>${tileText(c,i)}</b><br><small>${land?landPrice(c,i)+" 金币"+(buyReason(c,i)?" · "+buyReason(c,i):""):zoneForecast(c,k,i)}</small>`,"choice left")).join("")}</details>`).join("")}</div>`;
 }
 function pick(i){
  if(!survey||!survey.mode||!G.map[i])return false;
  const {c,k,mode}=survey,land=mode==="land",why=land?buyReason(c,i):siteReason(c,k,i,{queue:mode==="queue"});
  const info=land?explain(c,i):why||"合法选址";
  show(c.name+" · "+tileText(c,i),`<div class="stack"><div class="box"><b>${info}</b><p>${why||(land?landPrice(c,i)+" 金币。买地后地格归本城。":zoneForecast(c,k,i))}</p></div>
  <div class="row grow">${button("close","继续比较")}${button("cityConfirm:"+i,land?"支付并购地":mode==="queue"?"保留地块并排队":"在此开工","hot",!!why)}</div></div>`);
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
   if(ok){modal.close();if(mode==="land"){survey.ids=ringFrontier(c);update();toast(G.log[0].msg)}else{survey=null;flip(c.i,false);toast(mode==="queue"?"已预留该区划的地块":"已开工")}}
   return true
  }
  return false
 }
 return {act,townTools,drawFlat:null,draw3D:null,list,pick}
})();
