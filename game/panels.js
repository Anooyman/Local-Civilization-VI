
// ── 群岛宪章 v2 · 玩家决策 ──
let survey=null,draft=[];
const sg=n=>n>0?"+"+n:String(n);
const deltaText=d=>keys(YIELDS).filter(k=>d[k]).map(k=>`<span class="${d[k]>0?"mint":"pink"}">${YIELDS[k]} ${sg(d[k])}</span>`).join("　")||"暂无变化";
const siteLabel=i=>terrainLabel(G.map[i])+" · "+(X(i)+1)+"/"+(Y(i)+1);
function zoneForecast(c,k,i){
 const r=zonePreview(c,k,i),side=[];
 if(r.housing)side.push("住房 "+sg(r.housing));
 if(r.amenity)side.push("宜居度 "+sg(r.amenity));
 const water=waterSiteInfo(c,k,i),impacts=zoneImpacts(c,k,i);
 const value=homeDistrict12(k)?appealLabel12(c,k,i,[...c.ds,{k,i}]):DOUBLE_ZONE[k]?zoneCaption(c,{k,i}):side.join(" · ")||CIV.describe(c.f,k);
 const others=impacts.map(v=>'<br><span class="mint">'+(v.i===c.i?"本城联动":v.city+"（另计）")+" · "+v.name+" "+v.yield+" "+sg(v.before)+" → "+sg(v.after)+"</span>").join("");
 return '<b class="gold">'+value+'</b>'+(water?"<br>"+water:"")+others+'<br>本城净变化（每回合产出）　'+deltaText(r.delta)+((DOUBLE_ZONE[k]||homeDistrict12(k))&&side.length?" · "+side.join(" · "):"")
}
function zoneBadge(c,k,i){
 if(DOUBLE_ZONE[k])return YIELDS[ZONES[k][1]]+sg(zoneBreakdown({i,k},[],c).amount);
 if(homeDistrict12(k))return "住房+"+homeSite12(k,i,c.ds).housing;
 if(k==="orchard"||k==="dam")return "住房"+sg(homes(c,[...c.ds,{i,k}])-homes(c));
 if(k==="entertainment"||k==="waterpark")return "宜居+1";
 if(k==="plaza"||k==="canal")return "联动"+zoneImpacts(c,k,i).length+"区";
 return "可建"
}
function zoneAt(i){
 let c=G.cities.find(c=>c.site===i&&!Wonders.is(c.q)||c.ds.some(d=>d.i===i));if(!c)return;
 return {c,k:c.site===i?c.q:c.ds.find(d=>d.i===i).k,building:c.site===i}
}
function describeZone(i){
 let a=zoneAt(i);if(!a)return "";
 const {c,k,building}=a,z=ZONES[k];
 if(c.f&&!G.end)return '<b class="gold">'+(Intel.met(c.f)?CIV.name(c.f,k):z[0])+(building?" · 建设中":"")+'</b> · '+Intel.territory(c);
 return `<b style="color:${z[5]}">${CIV.name(c.f,k)}${building?" · 建设中":""}</b> · ${c.name}<br><small>${DOUBLE_ZONE[k]||homeDistrict12(k)?zoneCaption(c,{k,i})+"。":""}${CIV.describe(c.f,k)}${building?"完工后不再采集原地形。":"已替代原地形产出。"}</small>`
}
function planner(c){
 show(c.name+" · 区划规划",`<div class="stack">
 <div class="box">人口 ${c.pop}　专业区 ${usedZones(c)} / ${capZ(c)}　<span class="mint">每城每类限 1 座</span>
 <p>人口达到 1 / 4 / 7 / 10 / 13 时各开 1 个专业区名额。水渠、堤坝、运河、社区、宇航中心和奇观不计入。区划占用未改良、无资源的领地，市民会自动换岗。选类型，再到地图比选位置。</p></div>
 <div class="grid">${keys(ZONES).filter(k=>productionUnlocked(c,k)).map(k=>{
   const z=ZONES[k],spots=territory(c).filter(i=>legalSite(c,k,i));
   const why=zoneReason(c,k)||(!spots.length?"无合适空地":spots.length+" 个选址");
   return button("site:"+c.i+":"+k,`<div class="line"><b style="color:${z[5]}">${CIV.name(c.f,k)}</b><span>${specialty(k)?"专业区":"免名额"}</span></div><small>${CIV.describe(c.f,k)}</small><small class="gold">${why}　·　${z[3]} 产能</small>`,"choice",!spots.length)
 }).join("")||"<small>暂无已解锁区域，可前往科技树和市政树查看。</small>"}</div>${button("cat:"+c.i+":zone","区划升级 · 查看专属建筑","primary")}${button("build:"+c.i,"查看常规建造")}</div>`)
}
function startSite(c,k){
 const ids=territory(c).filter(i=>legalSite(c,k,i));if(!ids.length)return;
 modal.close();survey={c,k,ids};selected=c.i;selId=-1;
 zoom=Math.max(.82,Math.min(1.38,vh/400,vw/415));focus(c.i);$("scroll").scrollTop=0;update()
}
function siteList(){
 let {c,k,ids}=survey,z=ZONES[k];
 return `<span class="eyebrow">${c.name} · 区划选址</span><h2>${CIV.name(c.f,k)}</h2><p>${CIV.describe(c.f,k)}</p><small>数字为相邻加成，另列本城净变化。点击高亮格或下方选项查看详情。</small>${button("adjacency","相邻速查 · A","small")}
 ${ids.map((i,n)=>button("pickSite:"+i,`<div class="line"><b>${n+1}. ${siteLabel(i)}</b></div><small>${zoneForecast(c,k,i)}</small>`,"choice left")).join("")}
 ${button("cancelSite","取消选址 · Esc") }`
}
function confirmSite(i){
 let {c,k,ids}=survey;if(!ids.includes(i))return toast("请点选有数字的区划位置。");
 const z=ZONES[k];
 show(CIV.name(c.f,k)+" · "+siteLabel(i),`<div class="stack">
 <div class="box"><p>${CIV.describe(c.f,k)}</p>
 <div class="impact">${zoneForecast(c,k,i)}</div></div>
 <p>落成后，此处${terrainLabel(G.map[i])}不再提供原产出。变化按当前政策和周围地块计算；人口变化另计。完工后无法搬迁。</p>
 <p>将替换「${CIV.name(c.f,c.q)}」，保留已有产能。按目前每回合 ${projectRate(c,k)} 产能，约 ${left(z[3],c.work,projectRate(c,k))} 回合。</p>
 <div class="row grow">${button("close","比较别处") }${button("ground:"+i,"在此开工","hot")}</div></div>`)
}
function drawSurvey(c,i){
 if(!survey||!survey.ids.includes(i))return;
 let {c:t,k,ids}=survey;
 hex(c,46);c.fillStyle="#1139379e";c.fill();c.strokeStyle="#fff0a1";c.lineWidth=3.5;c.stroke();
 oval(c,0,-13,13,13,"#12353b","#edd28c",1.5);words(c,0,-13,ids.indexOf(i)+1,"#fff4d7",14);
 c.save();c.translate(0,14);
 const sz=Math.min(1,1/zoom);c.scale(sz,sz);
 rect(c,-36,-11,72,23,6,"#102d34ed","#efd08b");words(c,0,0,zoneBadge(t,k,i),"#ffe6a4",13);c.restore()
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
 const preamble=pre?"当前为预览。先建立首都，再完成市政「法典」即可装卡。":!unlocked?"完成市政「法典」可解锁首批 4 张政策。":ended?"本局已结束，仅可查看。":policyInfo||"点政策卡加入草案，点已选卡移除。确认后才改变产出。";
 const title=Policy.seatNames(Policy.mask(0)),base=total(0),alt=total(0,draft);
 const delta=Object.entries({prod:"生产力",sci:"科技值",gold:"金币",culture:"文化值",faith:"信仰值",food:"粮食"}).map(([k,n])=>{
   const d=(alt[k]||0)-(base[k]||0);return d?`<span class="${d>0?"mint":"pink"}">${n} ${sg(d)}</span>`:""
 }).filter(Boolean).join(" · ");
 const disabled=!unlocked||pre||ended||!draft.length||!changed||p.gold<fee;
 const reason=ended?"已结算":pre?"尚未建都":!unlocked?"尚未完成法典":!draft.length?"请选择一张政策卡":!changed?"草案与当前相同":p.gold<fee?"金币不足，还差 "+(fee-p.gold):fee?"改组花费 "+fee+" 金币":"本次免费";
 const tabs=[["all","全部"],["ready","可用"],["m","军事"],["e","经济"],["d","外交"]];
 const cards=Policy.kList.filter(scope),available=cards.filter(k=>!gate(k)),later=cards.filter(k=>gate(k)&&gate(k).kind!=="obsolete"),old=cards.filter(k=>gate(k)?.kind==="obsolete");
 const detail=policyFocus&&isKnown(policyFocus)?policyFocus:"",g=detail?gate(detail):null;
 const slot=({kind,key})=>{
  const inner=`<small>${Policy.names[kind]}</small><b>${key?safe(label(key)):"空槽"}</b>`;
  return key?button("policyRemove:"+key,inner,"polSlot pol-"+kind).replace("<button ",`<button title="移除${safe(label(key))}" `):`<span class="polSlot pol-${kind} empty">${inner}</span>`
 };
 const card=k=>{
   const issue=gate(k),on=draft.includes(k),active=p.pol.includes(k),kind=type(k);
   const action=issue?"policyInspect:"+k:"policy:"+k;
   const state=issue?issue.text:on?"✓ 草案已选":active?"已从草案移除":"＋ 加入草案";
   return button(action,`<span class="polHead"><small>${Policy.names[kind]}</small><b>${safe(label(k))}</b>${active?'<i>施行中</i>':""}</span>
    <span class="polDesc">${safe(CARDS[k][2])}</span><span class="polState">${safe(state)}</span>`,
    "polCard pol-"+kind+(on?" selected":"")+(issue?" locked":"")+(detail===k?" inspected":"")).replace("<button ",`<button aria-pressed="${on}" `)
 };
 const section=(title,group)=>group.length?`<section><h4>${title} <small>${group.length}</small></h4><div class="polGrid">${group.map(card).join("")}</div></section>`:"";
 const next=detail?RESEARCH.cards[detail]:unlocked?civic.target:"law";
 const tool=button("tree:gov","政体对比 ›","small")+button(next?"tree:civic:"+next:"civics",next?"查看「"+text(next)+"」 ›":"市政树 ›","small");
 const instructions=detail?`<div class="polDetail pol-${type(detail)}"><b>${safe(label(detail))}</b><small>${safe(CARDS[detail][2])}</small><span>${g?safe(g.text):"来源："+text(RESEARCH.cards[detail])}</span></div>`:"";
 show("政体与政策",`<div class="polSheet p8Sheet">
 <div class="polNav"><div><b>${gov[0]}</b>　<span>${title}</span>${CIV.slotBonus(0)?" · 含文明额外通配槽":""}</div><div>${tool}</div></div>
 <div class="polColumns">
 <div class="polLeft policyBar">
  <div class="polGroup"><h4>正在施行</h4><div class="polActive">${p.pol.map(label).join(" · ")||"尚未配置政策"}</div><small>${safe(gov[3])}</small>
  <small>金币 ${p.gold}　·　信仰值 ${p.faith}（+${base.faith} / 回合）</small></div>
  <div class="polGroup polDraft"><h4>拟定政策 <small>${draft.length} / ${slots(0)}</small></h4>
  <div class="polSlots">${review.places.map(slot).join("")}</div>
  <div class="polYield">每回合变化　${delta||"当前产出无变化"}</div>
  <div id="p8Reason" role="status">${safe(preamble)}</div>
  <div class="polSubmit">${button("enact","确认施行","hot",disabled)}<small>${reason}</small></div></div>
  ${instructions}
  <small>通配槽可装任意类型。新市政完成后，可免费调整一次。其他回合的调整费用以确认栏为准。</small>
 </div>
 <div class="polRight"><div class="polFilter">${tabs.map(([id,title])=>button("policyTab:"+id,title+" "+(id==="all"?Policy.kList.length:id==="ready"?ready.length:Policy.kList.filter(k=>type(k)===id).length),id===policyTab?"small primary":"small")).join("")}</div>
 <div class="polCollection">${section("已解锁",available)}${section("待解锁",later)}${section("已淘汰",old)}${cards.length?"":'<p>暂无可用政策。先研究市政「法典」。</p>'}</div></div>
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
   draft=draft.filter(x=>x!==k);msg="已移除「"+CARDS[k][0]+"」。"
 }else{
   const trial=[...draft,k];
   if(!Policy.seats(0,trial).rejected.length){
      draft=trial;msg="「"+CARDS[k][0]+"」已加入草案。确认后生效。"
   }else{
      const possible=draft.filter(x=>CARDS[x][3]===CARDS[k][3]&&!Policy.seats(0,[...draft.filter(v=>v!==x),k]).rejected.length);
      if(possible.length===1){
        const old=possible[0];draft=draft.map(a=>a===old?k:a);msg="草案中「"+CARDS[k][0]+"」替换了「"+CARDS[old][0]+"」。"
      }else msg="缺少"+Policy.names[CARDS[k][3]]+"或通配空槽。可先点已选卡移除，或改用有相应槽位的政体。"
   }
 }
 openCiv(false,k,msg)
}
function diplomacy(){
 const actName={trade:"开通商路",war:"宣战",peace:"议和",gift:"赠礼"};
 const n=routeNum(0),rGold=5+zoneCount(0,"harbor")+(active(0,"ecommerce")?5:active(0,"triangular")?4:active(0,"caravanserai")?2:0),rCulture=1+Number(active(0,"tradeConfed"));
 show("外交 · 国际议事厅",`<div class="stack">
 <div class="box"><div class="line"><b class="gold">商路 ${n} / ${routeLimit(0)}</b><span>国库 ${G.ps[0].gold} 金币</span></div>
 <p>通商 6 回合，双方互不进攻。每条商路给我方每回合 +${rGold} 金币、+${rCulture} 文化${active(0,"tradeConfed")?"、+1 科技值":""}${active(0,"ecommerce")?"、+2 生产力":active(0,"triangular")?"、+1 信仰值":""}，对方也受益。市场或灯塔在本城增加 1 条商路容量，同城不叠加。</p></div>
 ${Intel.missing()?Intel.blank():""}
 ${Intel.others().map(f=>{
   const r=rel(0,f),alive=towns(f).length;
   if(!alive)return `<div class="box">${getname(f)} · ${beforeCapital(f)&&army(f).some(u=>u.type==="settler")?"尚未建都":"已出局"}${Intel.summary(f)}</div>`;
   let options=r.state==="peace"?["trade","gift","war"]:r.state==="war"?["peace"]:["gift"];
   return `<div class="box stack"><div class="line">${button("nation:"+f,portrait(f)+getname(f)+" · "+FA[f].displayLeader,"small v4leader")}<b class="${war(0,f)?"pink":"mint"}">${relationName[r.state]}</b><span>好感 ${r.att}</span></div>
   <small>${styleText(f)}取向　科技 ${G.ps[f].tech.length}　市政 ${G.ps[f].civic.length}　文化 ${G.ps[f].culture}</small>
   ${Intel.summary(f)}
   <p>${r.until?"条约还有效 "+(r.until-G.turn)+" 回合。":r.state==="war"?"已交战 "+(G.turn-r.since)+" 回合。议和后停战 5 回合，重复议和会加价。":"竞争使好感每回合 −"+tension(f)+"。第 "+safetyTurn()+" 回合起相邻对手好感耗尽可能宣战。"}</p>
   <div class="row grow">${options.map(a=>button("offer:"+f+":"+a,actName[a]+(diplomacyCost(f,a)?" · "+diplomacyCost(f,a):""),"small "+(a==="trade"?"primary":a==="war"?"pink":""),!!noDeal(f,a))).join("")}</div>
   ${alarm(f)?`<small class="pink">对手已警觉。和平状态下可能宣战，赠礼无法消除围堵风险。</small>`:""}${DEAL.panel(f)}${options.filter(a=>noDeal(f,a)).map(a=>`<small>${actName[a]}：${noDeal(f,a)}</small>`).join("")}</div>`
 }).join("")}
 ${Intel.others().length>1?"<h3>已接触文明间的关系</h3>"+foreignTable():""}<small>和平时不得攻击对方。赠礼 +20 好感，快速扩张容易招致敌意。商路到期后有 2 回合间隔。电脑各自判断距离、商路与胜利威胁，在和平、贸易或战争之间转变。标准和困难难度下，扩张或冲刺胜利可能引起围堵。通商和停战到期后不再提供保护。</small></div>`)
}
function extraAction(a,b,k,j,c){
 switch(a){
   case "districts":planner(c);return true;
   case "site":startSite(c,k);return true;
   case "cancelSite":survey=null;update();return true;
   case "pickSite":confirmSite(j);return true;
   case "ground":{
     if(!survey||!assignZone(survey.c,survey.k,j))return true;
     const t=survey.c;survey=null;modal.close();flip(t.i,false);toast(t.name+" · "+CIV.name(t.f,t.q)+"开工");return true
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
     if(!G.end&&choosePolicy(0,draft)){modal.close();update();toast("政策已施行："+G.ps[0].pol.map(k=>CARDS[k][0]).join("、"))}
     else openCiv(false,"","不能施行，请检查槽位或金币。");
     return true;
   case "diplomacy":diplomacy();return true;
   case "offer":
     if(noDeal(j,k))return true;
     if(k==="war")show("向"+getname(j)+"宣战？",`<div class="stack"><p>双方可相互进攻。至少交战两回合后才能付金币议和。</p>${button("declare:"+j,"确认宣战","hot")}${button("diplomacy","取消")}</div>`);
     else{accord(j,k);update();diplomacy()}return true;
   case "declare":accord(j,"war");update();diplomacy();return true
 }
 return false
}
