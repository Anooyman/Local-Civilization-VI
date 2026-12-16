/* Operational HUD. Game mutations still go through existing rules and actions. */
window.TidalHUD7=(()=>{
 let placed=false,drawer=-1,tab="all",closed=-1,last=null,summary,task,desktop,alerts,fullCity=-1;
 const categories={all:"全部",district:"区划",building:"建筑",unit:"单位",wonder:"奇观",end:"工程"};
 const glyphs={found:"⚑",policy:"❖",tech:"✦",civic:"❖",city:"▣",unit:"⚑",end:"➜",result:"♜"};
 const byId=id=>document.getElementById(id);
 function node(tag,id,owner){const a=document.createElement(tag);a.id=id;owner.append(a);return a}
 function mount(){
  if(placed)return;placed=true;
  const chart=byId("chart");document.body.classList.add("hud7");
  chart.setAttribute("aria-label","游戏地图");
  summary=node("div","h7Tracker",chart);task=node("div","h7Task",chart);
  alerts=node("div","h7Alerts",chart);
  byId("panel").setAttribute("aria-label","选中对象与城市生产");
  byId("chart").append(byId("lower"));
  byId("chart").append(byId("tools"));
  byId("crest").title="文明与领袖";
  const nav=document.querySelector("header .nav");
  nav.insertAdjacentHTML("beforeend",button("h7Menu","更多","h7Top"));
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
   const txt=zoneReason(c,k)||(!siteCount(c,k)?"三圈内没有合适的领地":"");
   if(txt&&!x.some(a=>a.text===txt||a.kind==="population"&&txt.includes("人口")))x.push({kind:"land",key:k,text:txt});
  }
  if(Wonders.is(k)){
   const opt=Wonders.options(c).find(z=>z.id===k),why=opt?.why;if(why&&!x.some(t=>t.text===why))x.push({kind:"land",key:k,text:why});
  }
  return x;
 }
 function popHelp14(c,full=false){
  const cap=capZ(c),used=usedZones(c),free=cap-used,gate=nextZonePop(c);
  const message=free<0?"保留已有专业区及排队名额":free===0?"专业区名额已满":"还可建 "+free+" 个专业区";
  const next=gate<=13?"人口 "+gate+" 时再增 1 个可用名额":free<0?"已预留全部 5 个名额":"本局上限 5 个名额";
  const cost=c.pop<2?"开拓者需 2 人口"+(c.q==="settler"?"，暂停生产，保留进度":""):"开拓者完工消耗 1 人口（"+c.pop+" → "+(c.pop-1)+"）";
  return '<div class="pop14" data-free="'+Math.max(0,free)+'"><div>'+message+' · '+next+'</div>'+(full?'<small>人口 1 / 4 / 7 / 10 / 13 解锁专业区名额。已建、施工和排队共用。</small>':'')+'<div>'+cost+'</div></div>'
 }
 function queuePanel(c){
  let q=c.q,t=ITEMS[q],b=q==="trade"?null:buildBlock(c,q,{current:true}),leftover=q==="trade"?0:left(t[1],c.work,projectRate(c));
  const resource=stockKind(q),gap=stockCost(q)-stock14(c.f,resource);
  return `<section class="h7Current"><div class="h7Flex"><span><small>当前生产</small><h3>${q==="trade"&&!c.tradeFocus?"尚未指定":CIV.name(c.f,q)}</h3></span>
 <b>${b?"已暂停":q==="trade"?"待选择":gap>0&&cityReady(c)?"等待资源":"约 "+leftover+" 轮"}</b></div>
 ${q==="trade"?"":bar(c.work,Math.max(1,t[1]),"#f2b66f")}
 ${b?`<small class="pink">${safeText(b.text)}</small>`:""}
 ${gap>0?`<small class="pink">完工还缺 ${gap} ${GOODS[resource]}。 ${button("supplies","查看仓库","small")}</small>`:""}
 <div class="h7Row">${q!=="trade"&&!rushBlock(c)?button("rush:"+c.i,"加速 · "+hurry(c)+" 金","small"):""}
 ${q!=="trade"?button("h7Cancel:"+c.i,"取消当前","small"):""}</div>
 ${c.queue.length?`<div class="h7Queued"><b>队列 · ${c.queue.length}/4</b>${c.queue.map((k,n)=>`<div class="h7Flex"><span>${n+1}. ${CIV.name(c.f,k)}${zoned(k)?" · 第 "+dist(c.i,c.qsites[k])+" 圈":""}</span><div>${button("h7Prior:"+c.i+":"+n,"↑","h7Tiny",!n)} ${button("h7Remove:"+c.i+":"+n,"移除","h7Tiny")}</div></div>`).join("")}</div>`:""}</section>`
 }
 function planCard(c,k,why){
  const t=ITEMS[k],type=gameKind(k),zone=type==="district",wonder=type==="wonder",label=CIV.name(c.f,k),active=c.q===k&&(k!=="trade"||c.tradeFocus),eta=t[1]?left(t[1],projectWork(c,k),projectRate(c,k)):null;
  const desc=CIV.describe(c.f,k);
  const links=why.filter(d=>["tech","civic"].includes(d.kind));
  const cmds=why.length||active?"":zone?
     button("citySite:"+c.i+":"+k,"地图选址","h7Do")+(!["trade",k].includes(c.q)&&c.queue.length<4?button("cityQueue:"+c.i+":"+k,"排队选址","h7Secondary"):""):
     wonder?button("wonder:"+c.i,"规划奇观","h7Do"):
     button("queue:"+c.i+":"+k,"开工","h7Do")+(k!=="trade"&&c.q!=="trade"&&queueAllowed(c,k)?button("h7Append:"+c.i+":"+k,"＋排队","h7Secondary"):"");
  return `<article class="h7Project ${why.length?"locked":""}"><div class="h7Flex">
    <strong>${why.length?"◇ ":""}${label}</strong><small>${active?"施工中":t[1]?t[1]+" 产能":""}${stockCost(k)?" · "+stockCost(k)+" "+GOODS[stockKind(k)]:""}</small></div>
    ${why.length?`<div class="h7Why">${why.slice(0,4).map(t=>safeText(t.text)).join(" · ")}</div>`:`<div class="h7Description">${safeText(desc)}${c.q!==k&&c.invested?.[k]?" · 已保留 "+c.invested[k]+" 产能":""}${eta?" · 约 "+eta+" 轮":""}</div>`}
    ${!why.length&&type==="building"?Buildings12.hint(c,k):""}
    ${links.length||cmds?`<div class="h7Row">${cmds}${links.map(t=>button("buildGate:"+t.kind+":"+t.key,(t.kind==="tech"?"科技":"市政")+"前置 ›","h7Secondary")).join("")}</div>`:""}</article>`;
 }
 function production(c){
  const detail=byId("detail"),scroll=byId("scroll"),top=scroll.scrollTop,a=income(c);
  const rows=keys(ITEMS).filter(k=>productionUnlocked(c,k)).filter(k=>k!=="trade"&&!done(c,k)&&!(zoned(k)&&c.ds.some(d=>d.k===k))&&!(upgrades[k]&&zoneTier(c.ds,upgrades[k].k)>=upgrades[k].level))
    .filter(k=>tab==="all"||gameKind(k)===tab)
    .map(k=>({k,why:reasons(c,k)})).sort((a,b)=>a.why.length-b.why.length);
  detail.innerHTML=`<div class="h7Prod"><header class="h7ProdTitle">
    <span><small>${getname(c.f)} · CITY PRODUCTION</small><h2>${c.name} · 生产</h2></span>${button("h7Close","×","h7Tiny")}
    </header><div class="h7Stats">${["food","prod","sci","culture","gold"].map(k=>`<span><small>${YIELDS[k]}</small><b>${sg(a[k])}</b></span>`).join("")}</div>
    <div class="h7Meta">人口 ${c.pop} / 住房 ${homes(c)}　专业区名额 ${usedZones(c)} / ${capZ(c)}　宜居度 ${sg(mood(c))}${a.faith?"　信仰 +"+a.faith:""}</div>
    ${popHelp14(c,true)}
    ${tab==="district"&&c.ds.length?'<div class="h7Meta">'+c.ds.map(d=>'<b>'+CIV.name(c.f,d.k)+'</b>　'+(DOUBLE_ZONE[d.k]||homeDistrict12(d.k)?zoneCaption(c,d):CIV.describe(c.f,d.k))).join("<br>")+"</div>":""}
    ${Buildings12.panel(c)}
    ${queuePanel(c)}
    <div class="h7Tabs">${keys(categories).map(id=>button("h7Tab:"+id,categories[id],"h7Tab "+(id===tab?"active":""))).join("")}</div>
    ${tab==="end"&&G.ps[c.f].mission?'<div class="h7Meta">'+SpaceFlight.label(G.ps[c.f])+'</div>':""}
    <div class="h7List">${rows.map(r=>planCard(c,r.k,r.why)).join("")||"<small>这一类暂无已解锁的待建项目。</small>"}</div>
    <div class="h7Row h7Mgmt">${button("labour:"+c.i,"市民","h7Secondary")}${button("cityLand:"+c.i,"购地","h7Secondary")}${button("civ","政策","h7Secondary")}</div></div>`;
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
  task.innerHTML=survey?button("cancelSite","取消选址","h7Action"):`<div class="h7Prompt">
    <small>${confirm?"下一步 · "+state.wait+" 项待处理":state.skips?"已跳过 "+state.skips+" 项":"回合指令"}</small>
    ${button(acts,`<span>${glyphs[next.kind]||"➜"}</span><div><strong>${safeText(next.title)}</strong><small>${safeText(next.detail||"")}</small></div>`,"h7Action")}
    ${confirm?`<div class="h7Row">${button("skipPriority","本轮暂缓","h7Secondary")}${button("forceEnd","强制结束","h7Secondary")}</div>`:""}</div>`;
  alerts.innerHTML=beforeCapital(0)?(next.kind==="found"?`<span>先勘察首都位置；选中开拓者后确认建城</span>`:""):state.bulletins?.length?button("log",safeText(globalThis.HexNames?.log?.(state.bulletins[0].msg)??state.bulletins[0].msg),"h7Notice"):G.turn<=2?`<span>点城名打开生产　·　右键移动或预览攻击</span>`:"";
  let panel=survey?"survey":u?"unit":c&&closed!==c.i?"city":state.detail&&closed!==selected?"detail":"free";
  if(!survey&&drawer!==-1&&c?.i===drawer&&!c.f&&!u&&!G.end){panel="production";production(c)}
  else if(!survey&&c?.i!==drawer)drawer=-1;
  if(panel==="city"&&c&&!c.f){
   const b=button("build:"+c.i,"选择生产 ›","wide h7Action");
   if(fullCity===c.i)byId("detail").insertAdjacentHTML("afterbegin",popHelp14(c,true)+button("h8Glance:"+c.i,"收起城市详情","small")+b);
   else{
    const t=income(c),eta=c.q==="trade"?0:left(ITEMS[c.q][1],c.work,projectRate(c)),s=typeof Tactics!=="undefined"?Tactics.siege(c):null;
    byId("detail").innerHTML=`<section class="h8Glance"><div class="h7Flex"><span><small>${getname(c.f)} · ${cap.includes(c.i)?"首都":"城市"}</small><h2>${c.name}</h2></span>${button("h7Close","×","h7Tiny")}</div>
    <div class="h8Nums"><span>人口 <b>${c.pop} / ${homes(c)}</b></span><span>专业区 <b>${usedZones(c)} / ${capZ(c)}</b></span></div>
    ${popHelp14(c)}
    <div class="h8Now"><small>${c.q==="trade"&&!c.tradeFocus?"尚未指定生产":CIV.name(c.f,c.q)+(c.q==="settler"&&c.pop<2?" · 暂停":eta?" · 约 "+eta+" 轮":"")}</small>${c.q!=="trade"?bar(c.work,ITEMS[c.q][1],"#dcca83"):""}</div>
    ${s&&s.cut?`<small class="${s.besieged?"pink":""}">${s.besieged?"围城":"补给尚通"} · 城防 ${c.hp}/${maxcity(c)} · ${s.open}/${s.total} 开放</small>`:""}
    ${b}<div class="h7Row">${button("h8Glance:"+c.i,"城市详情","h7Secondary")}${button("cityLand:"+c.i,"领土与购地","h7Secondary")}</div></section>`;
   }
  }
  byId("main").dataset.hudPanel=panel;
 }
 function act(action){
  const [a,b,n]=action.split(":");
  if(a==="h7Menu"){show("帝国事务",`<div class="grid">${[["atlas:guide","建造图鉴"],["supplies","物资仓库"],["overview","文明概况"],["log","世界纪事"],["nation","文明与领袖"]].map(([a,t])=>button(a,t,"choice")).join("")}</div>`);return true}
  if(a==="h7Close"){closed=selected;drawer=-1;fullCity=-1;update();return true}
  if(a==="h8Glance"){fullCity=fullCity===+b?-1:+b;update();return true}
  if(a==="h7Tab"&&Object.hasOwn(categories,b)){const c=cityAt(drawer);if(c){tab=b;byId("scroll").scrollTop=0;production(c)}return true}
  if(!["h7Prior","h7Remove","h7Append","h7Cancel"].includes(a))return false;
  const c=window.TidalHUD7&&cityAt(+b);
  if(!c||c.f||G.end)return true;
  if(a==="h7Prior"&&Number.isInteger(+n)&&+n>0&&+n<c.queue.length){let k=c.queue[n];c.queue[n]=c.queue[n-1];c.queue[n-1]=k}
  if(a==="h7Remove")removeQueued(c,+n);
  if(a==="h7Append"&&!queueAdd(c,n))toast(buildBlock(c,n)?.text||"无法排入当前队列");
  if(a==="h7Cancel")cancelProject(c);
  update();return true;
 }
 function cityAt(i){return G.cities.find(c=>c.i===i)}
 return {mount,refresh,city,act};
})();
