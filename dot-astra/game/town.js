
// ── 执政台、劳力与建设 ──
const chip=(v,k)=>`<span class="${k}">${v}</span>`;
function yieldLabel14(v){
 return v.map((a,j)=>a?["粮","产","学","金","文","信"][j]+" "+a:"").filter(Boolean).join(" ")
}
function tileYield(i,mod=Intel.improvement(i)){
 const k=Resource14.visible(i,0),d=Resource14.defs[k],v=harvest(i,mod);
 const extra=d&&d.imp===mod&&rate14(k)?GOODS[k]+" +"+rate14(k)+"/回合":"";
 return [yieldLabel14(v),extra].filter(Boolean).join(" ")
}
function resourceUse14(k){
 return {iron:"训练剑士或将勇士升级成剑士，基础消耗 2 铁。",horses:"训练或升级骑手基础消耗 2 马。",
   coal:"供燃煤发电厂使用。",oil:"供燃油发电厂使用。",uranium:"供核电站使用。",
   niter:"可储备或交易，当前无生产项目消耗。",aluminum:"可储备或交易，当前无生产项目消耗。"}[k]||""
}
function resourceCard13(i){
 if(!Intel.visible(i))return "";
 const t=G.map[i],c=holding(i)||city(i),mine=c?.f===0,k=Resource14.visible(i,0),d=Resource14.defs[k];
 const feature=["reef","geothermal"].includes(t.feature);
 if(t.s||(!d&&!feature))return "";
 const group={luxury:"奢侈资源",bonus:"加成资源",strategic:"战略资源"}[d?.kind]||"地貌";
 const use=[],actions=[],link=(id,text)=>{if(!G.end)actions.push(button(id,text,"small"))};
 if(d){
   const opt=improvement(i),imp=Intel.improvement(i),covered=city(i)||district(i)||Wonders.occupied(i);
   const gate=!covered&&imp!==opt&&RESEARCH.improvementReason(0,opt),amount=rate14(k);
   if(covered)use.push("已建城区或奇观覆盖，解锁后自动接入。");
   else if(imp!==opt)use.push((imp?"派建造者替换现有设施，改建":"不是拾取物。派建造者修建")+IMP[opt]+"。");
   else use.push("已建"+IMP[opt]+"。");
   if(amount)use.push((covered||imp===opt?"每回合自动入库 ":"接通后每回合自动入库 ")+amount+" 份，不占用市民。");
   if(d.kind==="luxury")use.push("每 4 回合消耗 1 份，最多 4 城各 +1 宜居度，持续到下次结算。同种不叠加。");
   else if(d.kind==="bonus")use.push("市民工作时产出提高，不入库。");
   else use.push(resourceUse14(k));
   if(t.type==="sea")use.push("相邻港口 +1 金币。");
   if(opt==="quarry")use.push("采石场为相邻工业区 +1 生产力。");
   if(!G.end){
     if(!c){
       const buyer=towns(0).find(v=>!buyReason(v,i,{ignoreGold:true}));
       use.push("先将此格纳入己方领地。");
       if(buyer)link("cityLand:"+buyer.i,"查看购地")
     }else if(!mine)use.push("非己方领地，无法开发。");
     if(gate&&(!c||mine)){
       use.push(gate.text+"。");
       link("buildGate:"+gate.kind+":"+gate.key,"查看"+TECH[gate.key][0])
     }else if(mine&&!covered&&imp!==opt){
       if(!allowedImp(0,i))use.push("当前地块不可施工。");
       else{
         const b=army(0).filter(u=>u.type==="builder"&&u.uses).sort((a,b)=>dist(i,a.i)-dist(i,b.i))[0];
         if(!b)link("build:"+c.i,"城市生产");
         else if(b.i!==i)link("unit:"+b.i,"选中建造者")
       }
     }
     if(mine&&!covered)link("labour:"+c.i,workers(c).includes(i)?"管理市民":"安排市民");
     if(amount)link("supplies","查看仓库")
   }
 }
 if(feature){
   if(G.ps[0].civ!=="maya")use.push("相邻学院基础科技值 +2。");
   use.push(t.feature==="reef"?"礁石在市民工作时提供额外食物。":"相邻水渠使所在城市宜居度 +1。");
   link("adjacency","相邻速查")
 }
 return '<div class="stack resource13" style="margin-top:.65rem;border-top:1px solid #d7bb784d;padding-top:.55rem"><b class="gold">'+group+' · '+(d?GOODS[k]:featureLabel(t))+'</b><small>'+use.join("")+'</small>'+(actions.length?'<div class="row wrap">'+actions.join("")+'</div>':'')+'</div>'
}
function tileInfo(i){
 if(!G.seen[i]&&!Intel.visible(i))return "";
 let t=G.map[i],lit=Intel.visible(i),c=lit&&holding(i),imp=Intel.improvement(i),k=Resource14.visible(i,0);
 const suffix=k&&GOODS[k]!==terrainLabel(t)?" · "+GOODS[k]:"";
 if(!lit)return '<b class="gold">'+terrainLabel(t)+(t.river?' · 河畔':'')+suffix+'</b><br><small>已探明地形。地块归属和产出待重新侦察。</small>';
 return `<b class="gold">${terrainLabel(t)}${t.river?" · 河畔":""}${suffix}</b> ${imp?IMP[imp]:""}<br>
 <small>${Intel.canReportYield(i)?tileYield(i):"未确认产出"} · ${t.type==="sea"?(shallowAt(i)?"浅海 · 造船术开放陆军登船":(G.ps[0].civ==="norway"?"深海 · 造船术开放航行":"深海 · 制图学开放航行")):t.type==="crystal"?"不可通行 · 相邻圣地 +1 信仰值"+(G.ps[0].civ==="maya"?"":"、学院 +1 科技值"):(["forest","hill"].includes(t.type)?"林丘通常耗 2 移动力":"耗 1 移动力")}</small>
 ${c?`<br><small>${Intel.territory(c)}　${c.f?"":workers(c).includes(i)?"已开工":"无人工作"}</small>`:""}${resourceCard13(i)}`
}
function labour(c){
 let w=workers(c),a=income(c),free=workplaces(c),p=G.ps[c.f];
 let save=modal.open&&$("title").textContent===c.name+" · 市民"?modal.scrollTop:0;
 show(c.name+" · 市民",`<div class="stack">
 <div class="box"><div class="line"><b>住房 ${c.pop} / ${homes(c)}</b><b>宜居度 ${sg(mood(c))}</b></div>
 <p>净粮 ${sg(a.food)}　产能 +${a.prod}　科技值 +${a.sci}　金币 +${a.gold}${a.faith?"　信仰值 +"+a.faith:""}</p>
 <small>每人口工作 1 格并消耗 1 粮，封顶 13 人。只余 1 住房时增长减半，满住房时约为四分之一。宜居度达到 2 时产能和科技值各 +1，低于 0 则各 −1，增长用粮也减 2。粮仓见底后，连续三回合缺粮会减少人口，但不会拆毁区划。</small></div>
 <div class="line"><h3>分工 · ${w.length}/${c.pop} 人</h3>${button("unlock:"+c.i,"取消所有锁定","small")}</div>
 <div class="row wrap">${keys(JOB).map(k=>button("job:"+c.i+":"+k,JOB[k],"small "+(k===c.focus?"primary":""))).join("")}</div>
 <small>点格子锁定市民，再点取消。其余人口自动按偏好分配。市民负责地块产出。接通的战略、奢侈资源自动入库，不占用市民。奢侈资源宜居度 +${luxury14(c)}。</small>
 <div class="grid">${free.map(i=>{
   let lock=c.locks.includes(i),t=G.map[i];
   return button("lock:"+c.i+":"+i,`<div class="line"><b>${siteLabel(i)}</b> <span class="${lock?"gold":"mint"}">${lock?"锁定":w.includes(i)?"工作中":"空闲"}</span></div>
   <small>${Resource14.visible(i,0)?GOODS[Resource14.visible(i,0)]+" · ":""}${Intel.improvement(i)?IMP[Intel.improvement(i)]+" · ":""}${tileYield(i)}</small>`,"left choice "+(lock?"focus":""),!lock&&c.locks.length>=c.pop)
 }).join("")}</div><div class="row grow">${button("supplies","物资仓库")}${button("close","回到地图","hot")}</div>
 </div>`);modal.scrollTop=save
}
function warehouse(){
 const p=G.ps[0],n=production(0),grid=Buildings12.grid(0),cap=cap14(0);
 const discovered=strategic14.filter(k=>discovered14(0,k));
 const active=luxuries14.filter(k=>p.lux[k]),goods=luxuries14.filter(k=>p.lux[k]||n[k]||stock14(0,k));
 const luxury=k=>`<div class="box"><div class="line"><b>${GOODS[k]} ${p.stock[k]}</b>
 <span class="mint">+${n[k]}/回合</span></div>
 <div class="line"><small>${p.lux[k]?"供应中":"未供应"}</small>${button("lux:"+k,p.support[k]?"下期供给 · 开":"下期供给 · 关","small "+(p.support[k]?"primary":""),!!G.end)}</div></div>`;
 show(getname(0)+" · 仓库",`<div class="stack">
 <div class="line"><h3>战略资源 ${discovered.length} / ${strategic14.length}</h3>${button("deal:1","与邻邦交易","primary")}</div>
 <small>解锁对应科技后才显示矿藏。接通后自动入库，不占用市民。每种上限 50，军营每座建筑另加 10。</small>
 ${discovered.length?`<div class="grid">${discovered.map(k=>{
    const fuel=grid.fuels?.[k],stock=stock14(0,k),next=fuel?.next??Math.min(stock+n[k],cap);
    return `<div class="box stack"><div class="line"><b class="gold">${GOODS[k]}</b><b>${stock} / ${cap}</b></div>
    <small class="mint">采集 +${n[k]}${fuel?" · 发电 −"+fuel.spent:""} → ${next}</small><small>${resourceUse14(k)}</small></div>`
 }).join("")}</div>`:"<small>尚未解锁战略资源。</small>"}
 <h3>奢侈资源 · 已供给 ${active.length} 种</h3>
 <small>本版简化规则：交易所得与自产共用库存。每 4 回合，每种已启用的资源消耗 1 份，最多 4 城各 +1 宜居度，持续到下次结算。同种不叠加。下次结算：第 ${Math.ceil(G.turn/4)*4} 回合末。</small>
 ${goods.length?`<div class="grid">${goods.map(luxury).join("")}</div>`:"<small>尚未开发或进口奢侈品。</small>"}
 <small>加成资源不入库。安排市民工作即可获得地块产出。</small>
 </div>`)
}
function builderUI(u){
 const i=u.i,t=G.map[i],opt=improvement(i),c=holding(i),ok=allowedImp(0,i);
 const gate=allowedImp(0,i,{ignoreResearch:true})&&RESEARCH.improvementReason(0,opt);
 const why=gate?gate.text:Intel.improvement(i)?"已有改良设施："+IMP[t.imp]:
  !c||c.f?"只能在己方城市领地上施工。":
  t.type==="sea"||t.type==="crystal"||t.feature==="geothermal"?"该地形不能施工。":
  "城市、建筑及预留地块不能改良。";
 const preview=(t.imp?"将替换"+IMP[t.imp]+"。":"")+"改良后："+tileYield(i,opt);
 return `<div class="box stack"><div class="line"><b class="gold">建造者</b><span>剩余次数 · ${u.uses}</span></div>
 <small>${ok?preview:why}</small>${ok&&!u.mp?"<small>行动力已耗尽，下回合可施工。</small>":""}
 ${button("improve",ok||gate?"施工 · "+IMP[opt]:"此处不能施工","hot",!ok||!u.mp||!u.uses)}${gate?button("buildGate:"+gate.kind+":"+gate.key,"查看研究前置","small"):""}${button("supplies","物资与消耗","small")}</div>`
}
function workPanel(c){
 let t=income(c),rate=projectRate(c),q=ITEMS[c.q],idle=c.q==="trade",cost=hurry(c),gap=stockCost(c.q)-stock14(0,stockKind(c.q));
 const wait=buildBlock(c,c.q,{current:true})?.text||(gap>0?"缺 "+gap+" "+GOODS[stockKind(c.q)]:cityReady(c)?"等待结算或空位":"约 "+left(q[1],c.work,rate)+" 回合");
 const up=c.ds.map(d=>{
   const buildings=keys(upgrades).filter(k=>upgrades[k].k===d.k&&Buildings12.hasBuilding(c,k)).map(k=>CIV.name(c.f,k));
   for(const k of c.b)if(RESEARCH.gates(k)?.zone===d.k)buildings.unshift(CIV.name(c.f,k));
   return "<b>"+CIV.name(c.f,d.k)+"</b>"+(buildings.length?" · "+buildings.join("、"):"")+(DOUBLE_ZONE[d.k]||homeDistrict12(d.k)?'<br><small class="mint">'+zoneCaption(c,d)+"</small>":"")
 }).join("<br>");
 const g=growth(c,t.food);
 return `<div class="line"><span class="eyebrow">${cap.includes(c.i)?"首都":"城市"} · ${getname(c.f)}</span><small>城防 ${c.hp} / ${maxcity(c)}</small></div>
 <div class="line"><h2>${c.name}</h2><b class="gold">人口 ${c.pop} / 住房 ${homes(c)}</b></div>
 <div class="box"><div class="line"><span>净粮 ${sg(t.food)}</span><b>产能 +${rate}</b><span>科技值 +${t.sci}</span></div>
 <small>金币 +${t.gold}　文化 +${t.culture}${t.faith?"　信仰值 +"+t.faith:""}　宜居度 ${sg(mood(c))}</small>${bar(c.food,need(c),"#d0d982")}
 <small>${c.pop>=13?"已达人口上限":g?left(need(c),c.food,g)+" 回合后人口增长":"增长停滞"}　·　${workers(c).length} 人工作${c.hunger?" · 缺粮 "+c.hunger+"/3":""}</small></div>
 ${c.villageRelic?`<p class="gold">宫殿遗物 · 每回合 +${VILLAGE_RELIC_FAITH} 信仰值</p>`:""}
 <div class="row grow">${button("labour:"+c.i,"市民管理","small")}</div>
 ${button("districts:"+c.i,"规划区划　"+usedZones(c)+" / "+capZ(c)+"　›","hot")}
 <div class="box stack"><div class="line"><b class="gold">${CIV.name(c.f,c.q)}</b><small>${idle?"选择项目后投入生产":wait}</small></div>
 ${idle?"":bar(c.work,q[1],"#e6c576")}
 <small>队列　${c.queue.map(k=>CIV.name(c.f,k)).join(" → ")||"暂无"}</small>
 ${button("build:"+c.i,"建造与队列","primary")}${window.TidalCityUI?.townTools(c)||""}
 ${!idle&&!Wonders.is(c.q)&&!SpaceFlight.is(c.q)&&c.q!=="spaceport"?button("rush:"+c.i,"立即完成 · "+cost+" 金币","small",!!rushBlock(c)):""}</div>
 ${Buildings12.panel(c)}
 ${Wonders.panel(c)}
 ${at(c.i)?button("unit:"+c.i,"查看驻军 · "+CIV.name(c.f,at(c.i).type)):""}
 <div class="dim">区划　${up||"暂无"}<br>建筑　${c.b.map(q=>CIV.name(c.f,q)).join("、")||"暂无"}</div>${CIV.summary(c)}`
}
function construct(c,page="all",retain=false){
 let tab=page,scroll=retain?modal.scrollTop:0;
 let tabs={all:"常用项目",army:"兵种与人员",zone:"区域建筑",aim:"胜利工程"};
 let candidates=keys(ITEMS).filter(k=>k!=="trade"&&!Buildings12.hasBuilding(c,k)&&ordinary(k)&&productionUnlocked(c,k)&&
 (tab==="zone"?(upgrades[k]||RESEARCH.gates(k)?.zone&&!SpaceFlight.is(k)):tab==="army"?ITEMS[k][4]:tab==="aim"?SpaceFlight.is(k):!upgrades[k]&&!SpaceFlight.is(k)));
 show(c.name+" · 建造队列",`<div class="stack"><div class="box"><div class="line"><b class="gold">${CIV.name(c.f,c.q)}</b><small>已有 ${c.work} 产能 · 待建 ${c.queue.length} / 4</small></div>
 ${c.queue.map((q,n)=>`<div class="line queued">${n+1}. ${CIV.name(c.f,q)}${buildBlock(c,q,{current:true})?" · "+buildBlock(c,q,{current:true}).text:""}${zoned(q)?" · 第 "+dist(c.i,c.qsites[q])+" 圈留地":""}<div>${button("prior:"+c.i+":"+n+":"+tab,"提前","small",n===0)} ${button("removeQ:"+c.i+":"+n+":"+tab,"移出","small")}</div></div>`).join("")}
 <small>点项目替换当前工程，原工程保留各自进度，点「排队」追加。专业区排队立即预留名额和选址；移出即解除。奇观需要直接开工。</small></div>
 <div class="row wrap">${keys(tabs).map(t=>button("cat:"+c.i+":"+t,tabs[t],"small "+(tab===t?"primary":""))).join("")}</div>
 <div class="grid">${candidates.map(k=>{
   const gate=buildBlock(c,k),t=ITEMS[k],locked=k==="galley"&&!adj[c.i].some(i=>G.map[i].type==="sea")?"城市须邻接海岸":gate?.text||"";
   const rate=projectRate(c,k);
   return `<div class="stack choiceCard">${button("queue:"+c.i+":"+k,`<div class="line"><b>${CIV.name(c.f,k)}</b><small class="gold">${locked||(!t[1]?"持续":left(t[1],projectWork(c,k),rate)+" 回合")}</small></div>
   <small>${CIV.describe(c.f,k)}</small>${locked?"":Buildings12.hint(c,k)}<small class="mint">${t[1]?t[1]+" 产能":""}${stockCost(k)?" · "+stockCost(k)+" "+GOODS[stockKind(k)]:""}${t[4]?" · 战 "+power({type:k,f:c.f,i:c.i})+" / 移 "+speed({type:k,f:c.f,i:c.i}):""}</small>`,"choice "+(k===c.q?"focus":""),!!locked)}
   ${gate&&["civic","tech"].includes(gate.kind)?button("buildGate:"+gate.kind+":"+gate.key,"查看研究前置","small"):""}${queueAllowed(c,k)&&c.q!=="trade"?button("append:"+c.i+":"+k+":"+tab,"＋ 排队","small"):""}</div>`
 }).join("")}</div>
 ${!candidates.length?"<p>此分类暂时没有已解锁的待建项目。请在建造图鉴查看解锁条件。</p>":""}
 <div class="row grow">${button("atlas:guide","建造图鉴","small")}${button("districts:"+c.i,"区划规划","primary")}${c.q!=="trade"?button("cancelProject:"+c.i+"::"+tab,"取消当前工程","small"):""}${button("wonder:"+c.i,"世界奇观")}${button("close","返回地图")}</div></div>`);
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
 show("文明概况 · 第 "+G.turn+" 回合",`<div class="stack">
 ${FA.map((a,f)=>f&&!G.end?Intel.report(f):`<div class="box stack">
 <div class="line">${button("nation:"+f,portrait(f)+a.name+" · "+a.leader,"small v4leader")}<b>${towns(f).length?score(f)+" 分":beforeCapital(f)&&army(f).some(u=>u.type==="settler")?"尚未建都":"已出局"}</b></div>
 <small>${towns(f).length} 城　${army(f).length} 队　${G.ps[f].tech.length}/${keys(TECH).length} 科技　市政 ${G.ps[f].civic.length}/${keys(RESEARCH.civic).length}　文化 ${G.ps[f].culture}</small>
 ${missionMarkup(f)}
 ${towns(f).filter(c=>SpaceFlight.is(c.q)).map(c=>`<div>${c.name} · ${CIV.name(c.f,c.q)}　${c.work} / ${ITEMS[c.q][1]}</div>`).join("")}</div>`).join("")}
 ${Intel.missing()?Intel.blank():""}
 ${button("victory","查看胜利条件","primary")}</div>`)
}
