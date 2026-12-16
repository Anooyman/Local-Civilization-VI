
function research(){return typeof RESEARCH!=="undefined"?RESEARCH.open("tech"):openAtlas("tech")}
function projects(c){if(!TidalFlow.focusCity(c))construct(c)}
function empire(){
 show(getname(0)+" · 城市",`<div class="stack"><h3>城市 · 点选定位</h3><div class="grid">
 ${towns(0).map(c=>button("town:"+c.i,`<b>${c.name}　${c.pop} 人口</b><br><span class="gold">专业区 ${usedZones(c)} / ${capZ(c)}</span><br><small>${CIV.name(c.f,c.q)}　产能 +${projectRate(c)}</small>`)).join("")}
 </div><h3>部队 · 点选定位</h3><div class="grid">
 ${army(0).map(u=>button("unit:"+u.i,`<b>${unitName(u)}　${u.mp} 移动力</b><br><small>生命值 ${u.hp} / ${maxhp(u)}</small>`)).join("")}</div></div>`)
}
function victory(){
 const e=G.end;
 const done=e?'<div class="box"><h2>'+(e.f<0?"本局失利":getname(e.f)+"获胜")+'</h2><small>第 '+G.turn+' 回合 · '+ROUTES[e.route]+'</small></div>':"";
 show(e?"对局结束":"胜利条件",done+victoryRules()+(e?button("file","存档与新局","hot"):""))
}
const guide=()=>`<div class="stack"><div class="eyebrow">离线版《文明 VI》 v1.0 · 非官方规则实验版</div>
<div class="row grow">${button("nation",getname(0)+"领袖","primary")}${button("atlas:guide","建造图鉴")}${button("victory","胜利条件")}</div>
<h3>开局</h3><p>建城消耗 2 点移动力。生命值和移动力是两项独立数值。选中开拓者并建立首都，点城市名选择生产。单击选中部队，再点目标查看路线；右键下令。用滚轮缩放，拖动平移，Q / E 旋转，R 切换视角。尚未接触的文明与尚未发现的城市会保持未知。</p>
<h3>语言与存档</h3><p>在前厅或对局顶栏点击地球图标，即可切换简体中文和英文。切换时会在当前浏览器标签页临时保留对局进度。移动游戏文件或清除浏览器数据前，请先导出 JSON 存档。</p>
<div class="row grow">${button("switchLanguage","English")}${button("file","存档")}</div>
<h3>资源与村庄</h3><p>金色帐篷代表部落村庄，首支进入的单位为其文明领取随机赠礼：金币、尤里卡、鼓舞或遗物。领取后会提示并记入世界纪事。灰色帐篷是上次侦察的记录。其他资源不能直接走过去领取。点左下角「资源与村庄」，选一种图标，再点坐标即可定位，不会移动单位。也可以按键盘字母 I 打开。战略资源要等相应科技研究完成后才会出现。</p>
<div class="row grow">${button("mapGuide","资源与村庄")}</div>
<h3>研究与政策</h3><p>科技消耗科技值，市政消耗文化值，同时推进。按 T 或 V 进入对应的研究树，点节点查看前置、解锁项目和尤里卡或鼓舞条件，完成条件可加快研究。城市生产只列出已解锁的项目。若地形、人口或资源暂不满足要求，项目卡会说明原因。图鉴中还列有部分仅供查阅的内容。市政会逐步解锁政策卡，点卡可看效果和槽位要求。</p>
<div class="row grow">${button("research","科技树 · T")}${button("civics","市政树 · V")}${button("civ","政策卡 · P")}</div>
<h3>城市规划</h3><p>在本城领土内、距市中心 1 至 3 格选址。人口 1、4、7、10、13 各开放一个专业区域名额。生产开拓者需至少 2 人口，完工时消耗 1 人口。相邻位置会改变收益，例如学院每邻一格山脉获得 +1 科技值。新区域选址时先比较候选格，再确认生产。按 M 轮换四款 3D 画风，或点左下角 ▾ 自选。按 L 标注地貌，按 A 打开区域速查，可搜建筑与相邻加成。</p><div class="row grow">${button("adjacency","区域速查 · A")}${button("catalog","查区域与建筑")}</div>
<p>本作为独立开发的本地六角策略游戏，采用部分公开规则，非官方产品。地图、对战、外交和数值节奏经过简化。游戏内「胜局」区分可达成与仅供查阅的胜利类型。</p></div>`;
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
 show("存档与新局",`<div class="stack"><h3>v1.0 · ${summaryLabel(G)}</h3>
 <p>${["简单","标准","困难"][G.mode]} · ${worldLabel(G.size)+" "+W+"×"+H} · 种子 ${G.seed}</p>
 <small>${Intel.civs().map(getname).join("　/　")}　·　${Intel.count()}</small>
 <p>${saved?"当前浏览器已自动保存。移动 HTML、清理浏览器或切换设备可能导致记录不可用。":"自动保存不可用。关闭前请手动导出。"}请用 JSON 文件长期备份。导入前请先备份当前进度。</p>
 <div class="row grow">${button("export","导出存档","primary")}${button("import","导入存档")}</div>
 <hr><p>开启新局将覆盖当前自动存档，建议先导出进度。</p>
 ${button("lobby","返回前厅 · 选择文明与地图","hot")}${button("close","回到当前游戏")}</div>`)
}
function boot(){
 $("ribbon").textContent="拖动平移　·　滚轮缩放　·　点选地块";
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
   show("载入存档？",`<div class="stack"><p>${summaryLabel(queued)} · 种子 ${queued.seed}。确认后会替换当前进度。${queued.resources14?"":"旧地图保留原有资源。要体验新增矿藏、奢侈品和加成资源，请另开新局。"}</p>${button("load","确认载入","hot")}${button("close","取消")}</div>`)
 }catch(err){queued=undefined;show("无法导入",err.message==="legacy"?"存档格式不兼容，当前进度未改变。":"无法识别存档，请选择游戏导出的完整 JSON。原进度未改变。")}
};
function act(action){
 if(action==="close"){modal.close();return}
 if(action==="dismissVillageGifts"){dismissVillageGifts();return}
 if(action==="load"&&queued){G=queued;queued=undefined;configure(G);modal.close();if(inLobby){inLobby=false;closeLauncher()}boot();toast("已载入第 "+G.turn+" 回合");return}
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
   if(beforeCapital(0)&&["learn","treeGov","enact"].includes(a))return toast("请先在地图上建立首都。");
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
 if(a==="help")return show("游戏指南",guide());
 if(a==="file")return fileMenu();
 if(a==="export"){
   let url=URL.createObjectURL(new Blob([JSON.stringify(G)],{type:"application/json"})),link=document.createElement("a");
   link.href=url;link.download="HexCivilizations-v1.0-"+G.seed+"-T"+G.turn+".json";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);return
 }
 if(a==="import")return $("importer").click();
 if(a==="log")return show("世界纪事",G.log.map(l=>`<div class="log"><span class="gold">第 ${l.turn} 回合　</span>${safe(globalThis.HexNames?.log?.(l.msg)??l.msg)}</div>`).join(""));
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
   if(!choices.length)return toast("所有城市均已安排生产。");
   let t=choices[(choices.indexOf(city(selected))+1)%choices.length];flip(t.i,false,true);return
 }
 if(a==="tech"&&available(0,b)){close();p.target=b;toast("正在研究："+TECH[b][0])}
 if(a==="build"&&c&&!c.f)return projects(c);
 if(a==="queue"&&c&&!c.f&&k!=="trade"&&ordinary(k)){
   const gate=buildBlock(c,k);
   if(gate){toast(gate.text);return}
   close();if(switchTo(c,k)){c.tradeFocus=k==="trade";toast(c.name+" · "+CIV.name(c.f,k))}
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
 if(a==="settle"&&u){const first=beforeCapital(0);if(settle(u)){selId=-1;toast(G.log[0].msg);update();if(first)return;return projects(city(selected))}toast(u.mp<SETTLE_MP?"建城需要 "+SETTLE_MP+" 点移动力。":settlementWhy(u.i));return}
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
