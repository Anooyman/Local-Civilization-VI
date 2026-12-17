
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
     if(civilian(u)||inBoat(u)){toast(inBoat(u)?"运输中的队伍无法进攻，请登陆。":"非战斗队不能发起进攻。");return}
     if(!canAttack(u,i)){toast("目标不在该部队的有效攻击范围内。");return}
     const v=at(i),t=v||city(i),d=damage(u,i);
     show("进攻预览",`<div class="stack"><div class="box">${unitName(u)}　生命值 ${u.hp} → <b class="pink">${Math.max(0,u.hp-d.loss)}</b><hr>${getname(t.f)} · ${v?unitName(v):t.name}　${v?"生命值":"城防"} ${t.hp} → <b class="pink">${(d.defenderAfter??Math.max(v?0:d.ranged||u.hp<=d.loss?1:0,t.hp-d.hit))}</b></div>
     <p>${u.hp<=d.loss?"你的部队将在反击中溃散。":v&&city(i)?"驻防部队会先迎战，击败它后还要攻破城防。":d.ranged?"远程攻击用尽本回合行动，不能占领目标。":"进攻会用尽本回合的移动力。"}</p>
     ${button("attack:"+i,"确认进攻","hot")}${button("close","取消")}</div>`);return
   }
 }
 if(!G.end&&u&&visible.has(i)&&territoryBlock(0,i))return Intel.met(holding(i).f)?DEAL.open(holding(i).f):toast("边界属于未接触的文明。请先寻找对方的部队或市中心。");
 if(!G.seen[i]&&!G.end){toast("尚未探明。让部队向迷雾边缘移动。");return}
 if(!G.end&&city(i)?.f===0&&(i===selected||!at(i))&&TidalFlow.focusCity(city(i)))return;
 if(i===selected&&city(i)&&u)flip(i,false);else flip(i)
}
function chooseNext(){
 let a=army(0).filter(TidalFlow.needsOrders);
 if(!a.length){toast("所有队伍已经行动。可以结束回合。");return}
 let u=a[(a.indexOf(picked())+1)%a.length];flip(u.i,true,true)
}
function landText(i){
 const t=Intel.site(i)||{};let out="";if((G.end||visible.has(i))&&Wonders.at(i))return Wonders.describe(i);if((G.end||visible.has(i))&&zoneAt(i))return describeZone(i);
 if(t.s==="ruin"){
   const live=Intel.visible(i);
   out+="<b class='gold'>✧ "+(live?villageTitle(t,true):"侦察记录 · 村庄")+"</b><br>"+villageAction(t,live)+"<br>";
   if(live&&!G.end)out+="<small>首支进入的单位获得奖励，之后村庄消失。</small><br>";
 }
 if(G.seen[i]||G.end)out+=tileInfo(i);
 return out
}
function noOrdersHint(u){return u.mp>0&&!Tactics.ordered(u)&&!TidalFlow.needsOrders(u)?"<small>本回合没有可执行的指令；没有其他待办时可以结束回合。</small>":""}
function localUnit(u){
 const t=ITEMS[u.type],s=u.type==="settler",own=!u.f,ct=city(u.i),upgrade=upgradeTerms(u);
 return `<div class="line"><span class="eyebrow" style="color:${FA[u.f].light}">${getname(u.f)} · ${own?"我的部队":relationName[rel(0,u.f).state]+"方部队"}</span><small>${X(u.i)+1} / ${Y(u.i)+1}</small></div>
 <div class="line"><h2>${unitName(u)}</h2><span class="tag">${own?"移动力 "+u.mp+" / "+speed(u):relationName[rel(0,u.f).state]}</span></div>
 <div class="box"><div class="line"><span>生命值　${u.hp} / ${maxhp(u)}</span><b>战力 ${power(u)}${civilian(u)?"":" · 射程 "+firingRange(u)}</b></div>${bar(u.hp,maxhp(u))}</div>
 ${own&&!G.end?`${u.type==="builder"?builderUI(u):""}<div class="dim">${u.type==="builder"?"每次改良消耗 1 次使用机会和本回合行动力，不能进攻。":s?legal(u.i)?settlementSummary(u.i)+"。建城消耗开拓者。":settlementWhy(u.i)+"。":u.mp?(civilian(u)?CIV.describe(u.f,u.type):"悬停看路径，右键下令；触屏点地块后用行动按钮。攻击先预览，再确认。"+(inBoat(u)?" 当前在海上运输中。":"")):"移动力已用完；没有其他待办时可以结束回合。"}</div>
 ${noOrdersHint(u)}
 ${window.TidalOrders?.unitControls(u)||""}
 ${s?button("settle","在此建城","hot",!canSettle(u))+"<small>建城消耗 "+SETTLE_MP+" 点移动力。"+(u.mp<SETTLE_MP?"当前剩余 "+u.mp+" 点，本回合不能建城。":"")+"</small>":""}
 ${wagonTargets(u).map(c=>button("deliver:"+c.i,"向"+c.name+"交付货物","hot")).join("")}
 ${upgrade?button("upgrade","升级为"+upgrade.name+" · "+upgrade.gold+" 金币"+(upgrade.amount?" / "+upgrade.amount+" "+GOODS[upgrade.kind]:""),"small",!!upgradeWhy(u)):""}
 ${upgrade&&upgradeWhy(u)?"<small>"+upgradeWhy(u)+"</small>":""}
 <div class="row grow">${button("rest","休整 +"+(ct?5:3),"",!u.mp||u.hp===maxhp(u))}${button("skip","待命","",!u.mp)}</div>`:""}
 ${ct?button("town:"+u.i,(own?"管理城市 · ":"查看城市 · ")+ct.name,"primary"):""}
 <div class="box">${landText(u.i)}</div>`
}
function townText(c){
 if(!c.f&&!G.end)return workPanel(c);
 if(c.f&&!G.end){
  const g=at(c.i),districts=c.ds.filter(d=>Intel.visible(d.i)).map(d=>CIV.name(c.f,d.k));
  return '<div class="line"><span class="eyebrow">'+getname(c.f)+(G.capitals.includes(c.i)?' · 初始首都':' · 城市')+'</span>'+button('h7Close','×','h7Tiny')+'</div>'+
   '<h2>'+c.name+'</h2><div class="box"><div class="line"><b>人口 '+c.pop+'</b><span>城防 '+c.hp+' / '+maxcity(c)+'</span></div>'+bar(c.hp,maxcity(c))+'</div>'+
   '<small>视野内区划　'+(districts.join("、")||"未发现")+'</small>'+
   (g?'<div>驻军 · '+unitName(g)+'　生命值 '+g.hp+' / '+maxhp(g)+'</div>':'')+
   '<div class="row grow">'+button('nation:'+c.f,'查看文明','small')+button('diplomacy','外交','primary small')+'</div>'
 }
 const own=!c.f,t=income(c),q=ITEMS[c.q],idle=c.q==="trade",cost=hurry(c);
 let title=cap.includes(c.i)?"初始首都":"城市";
 return `<div class="line"><span class="eyebrow" style="color:${FA[c.f].light}">${getname(c.f)} · ${title}</span><small>城防 ${c.hp} / ${maxcity(c)}</small></div>
 <div class="line"><h2>${c.name}</h2><b class="gold">人口 ${c.pop}</b></div>
 <div class="box"><div class="line"><span>粮食 +${t.food}</span><span>产能 +${projectRate(c)}</span><span>科技值 +${t.sci}</span></div>
 <small>文化 +${t.culture}　${extraProd(c.q,G.ps[c.f].pol,t.prod,c)?"含政策产能 +"+extraProd(c.q,G.ps[c.f].pol,t.prod,c):""}</small>${c.pop<13?bar(c.food,need(c),"#d0d982")+`<small>${left(need(c),c.food,t.food)} 回合后人口增长　·　金币 +${t.gold}</small>`:"<small>人口已满</small>"}</div>
 ${own&&!G.end?`${button("districts:"+c.i,"规划区划　"+usedZones(c)+" / "+capZ(c)+"　›","hot")}<div class="box stack"><div class="line"><b class="gold">${q[0]}</b><small>${idle?"选择生产":c.work>=q[1]?"等待空位":left(q[1],c.work,projectRate(c))+" 回合"}</small></div>
 ${idle?"<small>选择新项目让产能投入建设。</small>":bar(c.work,q[1],"#e6c576")}
 ${button("build:"+c.i,idle?"选择建造":"更换项目 · 保留进度","primary")}
 ${!idle&&!SpaceFlight.is(c.q)&&c.q!=="spaceport"?button("rush:"+c.i,"立即完成 · "+cost+" 金币","small",cost>G.ps[0].gold||q[4]&&place(c)===undefined):""}</div>`:""}
 ${at(c.i)?button("unit:"+c.i,"查看驻军 · "+CIV.name(c.f,at(c.i).type)):""}
 <div class="dim">区划　${c.ds.map(d=>CIV.name(c.f,d.k)+"（邻接 +"+zoneValue(d)+"）").join("、")||"暂无"}<br>建筑　${c.b.map(q=>CIV.name(c.f,q)).join("、")||"暂无"}</div>`
}
function hint(){
 if(survey)return [survey.mode==="land"?"城市领地 · 三圈可购":survey.mode==="queue"?"专业区留地 · "+CIV.name(0,survey.k):"区划选址 · "+CIV.name(0,survey.k),"点标有符号的地块查看详情。未确认前不会动工或花钱。"];
 const t=G.turn,p=G.ps[0];
 if(G.end)return [ROUTES[G.end.route],"本局已结束。打开「胜局」查看结算，或在存档菜单开始新局。"];
 if(p.mission?.stage===4)return [SpaceFlight.label(p),"飞船每回合前进 1 光年，到达目标即获胜。"];
 if(beforeCapital(0))return ["远古开拓 · 寻找首都","确认落城后，再选择生产和两项独立研究。"];
 if(t===1)return [getname(0)+" · "+FA[0].displayLeader, "左上选择科技和市政。点城市名打开生产，在明亮六角格上为单位下令。"];
 if(towns(0).length<2&&army(0).some(u=>u.type==="settler"))return ["第二步　·　开拓新城","点击房屋标记的开拓者，走到离首都至少 3 格的空地，选择「在此建城」。"];
 if(p.civic.length&&p.pol.length<slots(0))return ["新政策槽已开放","点击上方「政策」选择新政策。你有 "+(slots(0)-p.pol.length)+" 个空槽。"];
 if(!p.target&&p.tech.length<keys(TECH).length)return ["研究席空缺","点击「研究」选择方向。暂不选择时，科技值仍会保留。"];
 return [ERAS[era(0)][0]+" · "+getname(0),"点击小地图定位，点「城市」查看生产与部队。按 P 检查政策卡。"]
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
 host.innerHTML=shown.length?`<strong>✧ 部落村庄 · 赠礼已领取</strong><ul role="status">`+shown.slice().reverse().map(l=>{
   const msg=globalThis.HexNames?.log?.(l.msg)??l.msg;
   return "<li>"+safe(msg.replace(/^(?:部落村庄赠礼|Tribal Village gift)\s*/, ""))+"</li>"
 }).join("")+"</ul><div>"+button("log","世界纪事","small")+button("dismissVillageGifts","收起","small plain")+"</div>":""
}
function update(){
 vision();let i=selected,u=picked(),p=G.ps[0],sum=total(0),v=visible.has(i)||G.end;
 if(i<0){selected=towns(0)[0]?.i??cap[0];i=selected;v=Intel.visible(i)}
 moves=u&&u.mp&&!G.end?flood(u):null;
 $("stats").innerHTML=`<div><small>第 <b class="gold">${G.turn}</b> / ${MAX} 回合</small><br><span class="mint">${ERAS[era(0)][0]}</span></div><div><small>金币</small><br><b class="gold">${p.gold}</b> <small>${sg(sum.gold+DEAL.net(0))}</small></div><div><small>科技值</small><br><b class="mint">${p.rp}</b> <small>+${sum.sci}</small></div><div><small>文化</small><br><b style="color:#f4a8cc">${p.culture}</b> <small>+${sum.culture}</small></div><div><small>城市</small><br><b>${towns(0).length}</b></div>`;
 const emblem=$("crest");emblem.classList.toggle("ready",false);emblem.title=FA[0].displayLeader+" · "+FA[0].trait;emblem.style.setProperty("--crest",FA[0].color);emblem.innerHTML=portrait(0)+`<span>${getname(0)}<small>领袖</small></span>`;const a=hint();$("floating").innerHTML=`<b>${a[0]}</b><p>${a[1]}</p>`;
 $("detail").innerHTML=survey?(window.TidalCityUI?.list?.()||siteList()):u?localUnit(u):v&&city(i)?townText(city(i)):v&&at(i)?localUnit(at(i)):Intel.memory(i)||`<div class="line"><div class="eyebrow">世界地图 · ${X(i)+1} / ${Y(i)+1}</div>${button("h7Close","×","h7Tiny")}</div><h2>${G.seen[i]||G.end?LAND[G.map[i].type][0]:"未知地形"}</h2><div class="box">${landText(i)}</div><p class="dim">${v?"点击己方部队后，选择亮色格移动。":"此地在视野之外，暂时看不到驻军和城市。"}</p>`;
 const t=TECH[p.target],st=typeof RESEARCH!=="undefined"?RESEARCH.status(0,"tech"):null,costResearch=st?.cost??(t?atlasResearchCost(0,p.target):0);
 $("lower").innerHTML=`<div class="row grow">${button("supplies","资源仓库","small")}${button("overview","文明概况","small")}</div><div class="dim">${ERAS[era(0)][0]} · 政策 ${p.pol.length}/${slots(0)}　商路 ${routeNum(0)}/${routeLimit(0)}　${Intel.others().filter(f=>war(0,f)&&towns(f).length).map(f=>"<span class=pink>与"+FA[f].flag+"交战</span>").join(" ")}</div><button data-act="research"><div class="line"><b>${t?"研究 · "+t[0]:p.tech.length===keys(TECH).length?"所有科技已掌握":"请选择下一项研究"}</b><small>${t?(st?.turns??left(costResearch,p.rp,sum.sci))+" 回合":"查看 ›"}</small></div>${t?bar(st?.have??p.rp,costResearch,"#81c6da"):""}</button>
 <div><div class="line"><h3>世界纪事</h3>${button("log","全部 ›","plain small")}</div>
 ${G.log.slice(0,3).map(l=>`<div class="feed"><small>${l.turn}　</small>${safe(globalThis.HexNames?.log?.(l.msg)??l.msg)}</div>`).join("")}</div>`;
 $("bottom").innerHTML=survey?button("cancelSite","取消选址","wide hot"):`<div><div class="row grow">${button("next","待行动 "+army(0).filter(TidalFlow.needsOrders).length+" ›","small",!!G.end)}${button("idle","待生产 "+towns(0).filter(c=>c.q==="trade").length,"small",!!G.end)}</div>
 <button id="end" class="wide hot" style="margin-top:10px" data-act="${G.end?"victory":"end"}">${G.end?"查看结算":"结束回合　›　<small>Enter</small>"}</button></div>`;
 if(window.TidalHUD7)TidalFlow.refresh();else window.TidalHUD?.refresh();frame();backup();window.Chartroom?.refresh();villageGiftUI()
}
