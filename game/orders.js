/* Tide order planner. Hover, previews and armed touch target never mutate G. */
(function(root){
 'use strict';
 const titles={move:"移动",future:"跨回合行军",march:"正在续行",paused:"续行已暂停",ranged:"远程攻击",melee:"近战攻击",capture:"占领城市",war:"需要先宣战",diplomacy:"边境封闭",blocked:"本回合不可达",idle:"选择目标"};
 const attackKinds=new Set(["ranged","melee","capture"]);
 let armed=-1,hovered=-1,mode="hover",anchor=null,pending=null,pendingWar=null,panel=null,panelKey="",long=null,standby=null;
 const validI=i=>Number.isInteger(i)&&i>=0&&i<SZ;
 const point=i=>X(i)+1+" / "+(Y(i)+1);
 const landName=t=>LAND[t.type]?.[0]||"陆地";
 const isOn=()=>typeof G!=="undefined"&&G&&!inLobby&&!G.end;
 const brief=n=>n>0?"+"+n:String(n);
 const color={route:"#99edde",future:"#c8b882",battle:"#fc9c69",war:"#ffc08d"};
 function clear(){
   hovered=armed=-1;anchor=pending=pendingWar=standby=long=null;mode="hover";panelKey="";
   if(panel){panel.hidden=true;panel.innerHTML=""}
 }
 function sync(){
   const u=isOn()?picked():null;
   if(!u||survey){
     if(anchor||armed>=0||hovered>=0)clear();
     return null
   }
   if(!anchor||anchor.g!==G||anchor.id!==u.id||anchor.i!==u.i||anchor.t!==G.turn){
     const old=anchor;anchor={g:G,id:u.id,i:u.i,t:G.turn};
     armed=hovered=-1;pending=pendingWar=null;standby=long=null;mode="hover";panelKey="";
     if(old?.g!==G&&panel)panel.hidden=true
   }
   return u
 }
 function readyPath(u,i,plan){
   if(!Number.isFinite(plan?.costs[i]))return null;
   const path=Tactics.path(plan.prev,u.i,i);return path&&Tactics.itinerary(u,path)
 }
 function preview(u,i,opts={}){
   if(!u||!validI(i)||u.i===i)return {kind:"idle",i,note:"将指针移到地块上查看路径。"};
   const tile=G.map[i],terrainName=landName(tile);
   const p={i,unit:u.id,terrainName,coords:point(i),target:terrainName};
   if(!visible.has(i))return {...p,kind:"blocked",note:"当前视野外。不会按未知地块规划路线。",terrainName:G.seen[i]?terrainName:"迷雾",target:G.seen[i]?terrainName:"迷雾"};
   if(Intel.site(i)?.s==="ruin")p.target="部落村庄 · +22 金币 / +9 科技值";
   const target=at(i)||city(i);
   if(target&&target.f!==u.f){
     const foe=target.f,descriptor=target.type?unitName(target):target.name,party=getname(foe),enemy={...p,foe,target:party+" · "+descriptor};
     if(u.mp<=0)return {...enemy,kind:"blocked",note:"这支部队本回合已无行动力。"};
     if(!Tactics.physical(u,i)){
       const note=civilian(u)?"这支队伍不能攻击。":inBoat(u)?"运输中的队伍须登陆后攻击。":navy(u)&&tile.type!=="sea"&&!city(i)?"舰队无法攻击这个内陆目标。":"目标不在有效攻击范围。";
       return {...enemy,kind:"blocked",note}
     }
     if(!war(u.f,foe)){
       const denied=noDeal(foe,"war");
       return {...enemy,kind:denied?"diplomacy":"war",note:denied||"确认宣战前不会进入战斗。"}
     }
     if(!canAttack(u,i))return {...enemy,kind:"blocked",note:"当前战场条件不允许攻击。"};
     const report=Tactics.report(u,i),kind=report.ranged?"ranged":report.capture?"capture":"melee";
     report.removedHp=target.hp-report.defenderAfter;report.lostHp=u.hp-report.attackerAfter;
     const note=report.attackerGone?"攻方将溃散":report.capture?"击破城防后推进并占领":report.advance?"击退守方后推进至目标":report.cityFloor?"城防将压至 1；远程不占格":report.garrison?"先攻击驻军，城市仍需另行攻取":report.ranged?"原地射击，不进入目标格":"交锋不推进，仍占原地";
     return {...enemy,kind,report,note}
   }
   if(Tactics.slotBlock(u,i))return {...p,kind:"blocked",note:"已有其他单位占据这个地块。"};
   // A deal-aware route is authoritative, even if a generic border check says blocked.
   const plan=opts.plan??(u===picked()?moves:null)??flood(u);
   let path=readyPath(u,i,plan);
   if(path&&path.turn===1&&path.cost<=u.mp){
     return {...p,...path,terrainName:path.segments.at(-1)?.name||terrainName,kind:"move",note:path.segments.at(-1)?.stop?"敌方控制区：抵达即耗尽移动力":"本回合可到达"}
   }
   if(blocked(u.f,i)||territoryBlock(u.f,i)&&!tradeAccess(u,holding(i)?.f)){
     const foe=holding(i)?.f??tile.owner;
     if(!Intel.met(foe))return {...p,kind:"blocked",note:"这里有未知边界。先寻找对方的部队或市中心。"};
     return {...p,kind:"diplomacy",foe,note:"当前未获通行权；移动不会自动宣战。"}
   }
   if(!canNavigate(u,i)){
     let note=navy(u)?"舰船不能登陆。":tile.type==="sea"?(shallowAt(i)?"需要造船术才能让陆军登船；建造者只需航海术。":(G.ps[u.f].civ==="norway"?"需要造船术才能进入深海。":"需要制图学才能进入深海。")):"当前单位无法进入。";
     return {...p,kind:"blocked",note}
   }
   if(opts.future!==false&&u.mp>=0){
     if(!long||long.g!==G||long.u!==u||long.turn!==G.turn||long.mp!==u.mp||long.ref!==plan){
       long={g:G,u,turn:G.turn,mp:u.mp,ref:plan,path:flood(u,Math.min(400,speed(u)*70))};
     }
     path=readyPath(u,i,long.path);
     if(path&&path.turn>1)return {...p,...path,terrainName:path.segments.at(-1)?.name||terrainName,kind:"future",note:"预计第 "+path.turn+" 回合抵达；遇阻自动暂停"}
   }
   return {...p,kind:"blocked",note:u.mp?"在可见范围内未找到合法路径。":"本回合已无行动力。"}
 }
 function planFor(u,i){
   if(!standby||standby.g!==G||standby.moves!==moves||standby.i!==i||standby.unit!==u||standby.mp!==u.mp)
     standby={g:G,moves,i,unit:u,mp:u.mp,plan:preview(u,i)};
   return standby.plan
 }
 function watch(i,how="hover"){
   const u=sync();if(!u)return;
   if(how==="hover"){hovered=i;if(mode!=="tap")mode="hover"}
   else{armed=i;hovered=i;mode=how}
   standby=null
 }
 function dismiss(){
   if(armed<0&&hovered<0)return false;
   armed=hovered=-1;mode="hover";standby=null;requestFrame();return true
 }
 function activeMarch(u){
   const o=u?.march;if(!o?.path.length)return null;
   const i=o.path.at(-1),key=[i,o.path[0],o.path.length,o.paused,o.reason,G.turn,u.mp].join("/");
   if(standby?.saved===key&&standby.unit===u&&standby.moves===moves)return standby.plan;
   const route=o.paused?null:Tactics.itinerary(u,[u.i,...o.path]);
   const p={...route,kind:o.paused?"paused":"march",i,unit:u.id,coords:point(i),target:"目的地",
     note:o.paused?Tactics.reasonsForStop[o.reason]:"每回合自动沿此路径前进；遇阻暂停"};
   standby={saved:key,unit:u,moves,plan:p};return p
 }
 function targetPlan(){
   const u=sync();if(!u)return null;
   const i=armed>=0?armed:hovered;
   return i>=0&&i!==u.i?planFor(u,i):activeMarch(u)
 }
 function unitControls(u,{short=false}={}){
   if(!u||u.f||G.end)return "";
   const m=u.march,commands=[];
   if(m){
     if(m.paused)commands.push(button("order-resume:"+u.id,"继续续行","small"));
     else commands.push(button("order-pause:"+u.id,"暂停","small"));
     commands.push(button("order-stop:"+u.id,"取消路线","small plain"));
   }else if(!short){
     if(u.fort)commands.push(button("order-awake:"+u.id,"解除布防","small primary"));
     else if(Tactics.fortifiable(u))commands.push(button("order-fortify:"+u.id,"布防 · +2 防御","small",!u.mp));
   }
   if(!commands.length)return "";
   const status=short?"":m?(m.paused?"续行暂停 · "+(Tactics.reasonsForStop[m.reason]||"请重新下令"):"跨回合续行中"):
     u.fort?"布防中 · 防御 +"+u.fort*2+"，移动或攻击后解除":"";
   return `<div class="t8OrderCommands">${status?"<small>"+safe(status)+"</small>":""}<div class="row wrap">${commands.join("")}</div></div>`
 }
 function ensure(){
   if(panel?.isConnected)return;
   panel=document.createElement("section");panel.id="tide-order-panel";panel.className="t7Order";
   panel.setAttribute("aria-label","地图指令");panel.hidden=true;chart.append(panel)
 }
 function terrainBits(p){
   if(!p.segments?.length)return "";
   const steps=p.segments,all=[];
   if(steps.some(s=>s.crosses))all.push("越河");
   if(steps.some(s=>s.stop))all.push("控制区");
   if(steps.some(s=>s.transition==="embark"))all.push("登船");
   if(steps.some(s=>s.transition==="land"))all.push("登陆");
   for(const name of ["树林","雨林","丘陵","浅海","深海"])if(steps.some(s=>s.name===name))all.push(name);
   return all.length?" · "+all.join("／"):""
 }
 function buttonText(p){
   if(p.kind==="move")return "移动到此";
   if(p.kind==="future")return "下令续行";
   if(p.kind==="war")return "查看宣战确认";
   if(p.kind==="diplomacy")return "打开外交";
   if(attackKinds.has(p.kind))return "查看战斗预览";
   return ""
 }
 function display(p){
   ensure();
   if(!p||!isOn()||survey||modal.open){
     if(!panel.hidden){panel.hidden=true;panelKey=""}
     return
   }
   const order=picked()?.march,key=p.kind+"|"+p.unit+"|"+p.i+"|"+p.note+"|"+mode+"|"+p.cost+"|"+p.report?.hit+"|"+p.report?.loss+"|"+order?.paused+"|"+order?.path?.length;
   if(key===panelKey&&!panel.hidden)return;
   panelKey=key;panel.hidden=false;panel.dataset.kind=p.kind;
   const actionable=buttonText(p), route=p.segments?.length?
     `<span>经 <b>${p.segments.length}</b> 格 · ${p.kind==="move"?"耗 <b>"+p.cost+"</b> 行动力 · 余 <b>"+p.mp+"</b>":"合计 <b>"+p.cost+"</b> 行动力"}${terrainBits(p)}</span>`:
     p.report?`<span class="t7OrderDamage">预计对方 −${p.report.removedHp} · 我方 −${p.report.lostHp}</span>`:"";
   panel.innerHTML=`<div class="t7OrderCopy"><div class="t7OrderTop"><strong>${titles[p.kind]||""}</strong>
    <span>${safe(p.kind==="blocked"&&p.target==="迷雾"?"迷雾":p.target||p.terrainName||"")} · ${p.coords||""}</span></div>
    <small>${route}${route?"<i> · </i>":""}${safe(p.note||"")}</small></div>
    ${actionable?button("order:"+p.i+":"+p.unit,actionable,"t7OrderGo"):''}
    ${order?unitControls(picked(),{short:true}):''}
    ${mode!=="hover"?button("order-clear","×","t7OrderX"):''}`;
 }
 function drawRoute(c,p){
   const u=picked();if(!p||!u||!p.path||p.path.length<2)return;
   const last=p.path.length-1,pts=p.path.map(i=>projectTile(i,.18));
   // Set the arrival marker beside the tent, never across the symbol.
   if(pts[last]&&pts[last-1]&&Intel.site(p.path[last])?.s==="ruin"){
     const [x,y]=pts[last],dx=pts[last-1][0]-x,dy=pts[last-1][1]-y,d=Math.hypot(dx,dy)||1,q=Math.min(.39,28/d);
     pts[last]=[x+dx*q,y+dy*q];
   }
   c.save();c.lineCap="round";c.lineJoin="round";
   for(let j=1;j<=last;j++){
     const a=pts[j-1],b=pts[j];if(!a||!b)continue;
     const k=p.segments[j-1],future=k.turn>1||p.kind==="paused",dash=future?[7,7]:[];
     const col=k.stop?color.battle:future?color.future:color.route;
     c.setLineDash(dash);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.strokeStyle="#102f2fdf";c.lineWidth=7;c.stroke();
     c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.strokeStyle=col;c.lineWidth=future?2.45:3.75;c.stroke();
     c.setLineDash([]);
     const label=j===last||k.stop||k.turn!==(p.segments[j]?.turn??k.turn);
     if(label){
       c.fillStyle=future?"#4b4534":"#163c36";c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.arc(b[0],b[1],j===last?11:9,0,Math.PI*2);c.fill();c.stroke();
       c.fillStyle="#fff6d8";c.font="700 11px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText(k.stop?"止":String(k.turn),b[0],b[1]+.5)
     }else{
       c.fillStyle=col;c.strokeStyle="#21352c";c.lineWidth=1.5;c.beginPath();c.arc(b[0],b[1],4,0,Math.PI*2);c.fill();c.stroke()
     }
     if(k.crosses||k.transition){
       const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5;
       c.fillStyle="#103d4e";c.fillRect(x-14,y-7,28,14);
       c.fillStyle="#e0fbfb";c.font="650 9px sans-serif";c.textAlign="center";c.textBaseline="middle";
       c.fillText(k.crosses?"越河":k.transition==="embark"?"登船":"登陆",x,y)
     }
   }
   c.restore()
 }
 function drawAim(c,p){
   if(!p||!["war","capture","melee","ranged"].includes(p.kind))return;
   const a=projectTile(picked()?.i,.24),b=projectTile(p.i,.27);if(!a||!b)return;
   const rgb=p.kind==="war"?color.war:color.battle,dx=b[0]-a[0],dy=b[1]-a[1],w=Math.hypot(dx,dy)||1;
   c.save();c.lineCap="round";c.strokeStyle="#38251a";c.lineWidth=6.5;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();
   c.strokeStyle=rgb;c.lineWidth=2.8;if(p.kind==="ranged"||p.kind==="war")c.setLineDash([6,6]);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();
   c.setLineDash([]);c.fillStyle=rgb;c.beginPath();c.moveTo(b[0],b[1]);c.lineTo(b[0]+(-dx*15+dy*6)/w,b[1]+(-dy*15-dx*6)/w);c.lineTo(b[0]+(-dx*15-dy*6)/w,b[1]+(-dy*15+dx*6)/w);c.closePath();c.fill();
   c.restore()
 }
 function paint(c,updatePanel=true){
   const p=targetPlan();
   if(p){drawRoute(c,p);drawAim(c,p)}
   if(updatePanel)display(p)
 }
 function combatSide(kind,name,caption,hp,max,next,power,terms){
   const ratio=n=>Math.max(0,Math.min(100,n*100/Math.max(1,max)));
   const items=terms.map(t=>`<li><span>${safe(t.name)}</span><b class="${t.value<0?"sub":"add"}">${brief(t.value)}</b></li>`).join("");
   return `<section class="t7BattleSide ${kind}"><div class="t7BattleCaption">${safe(caption)}<span>${kind==="attacker"?"攻方":"守方"}</span></div>
    <h3>${safe(name)}</h3><div class="t7BattleNumbers"><strong>${hp}</strong><span> / ${max}　→　</span><strong>${next}</strong></div>
    <div class="t7BattleBar" aria-label="当前 ${hp}，交锋后 ${next}"><i style="width:${ratio(hp)}%"></i><b style="width:${ratio(next)}%"></b></div>
    <div class="t7BattlePower"><span>有效战力</span><b>${power}</b></div>
    <ul>${items||"<li><span>无额外修正</span></li>"}</ul></section>`
 }
 function openBattle(u,p){
   const i=p.i,a=at(i),t=a||city(i),d=Tactics.report(u,i);
   if(!t||!canAttack(u,i))return false;
   pending={g:G,turn:G.turn,actor:u.id,from:u.i,i,defender:a?"u:"+t.id:"c:"+t.i,track:t.hp,hp:u.hp,hit:d.hit,loss:d.loss};
   const east=combatSide("attacker",unitName(u),getname(u.f),u.hp,maxhp(u),d.attackerAfter,d.attack,d.attacker),
         west=combatSide("defender",a?unitName(a):t.name,getname(t.f)+" · "+(a?"耐久":"城防"),t.hp,a?maxhp(a):maxcity(t),d.defenderAfter,d.defense,d.defender);
   const detail=d.effects.length?"<div class='t7BattleEffects'>伤害修正："+d.effects.map(k=>safe(k.name)+" "+brief(k.value)).join(" · ")+"</div>":"";
   const siegeInfo=!a&&adj[i].every(j=>visible.has(j))?Tactics.siege(t):null;
   const supply=siegeInfo?`<span>${siegeInfo.besieged?"城防补给中断":"城防恢复通路 "+siegeInfo.open+" / "+siegeInfo.total}</span>`:"";
   const consequence=d.capture?"城防被击破后，我方推进并占领；城防重整为 "+d.newFortHp+"。":d.advance?"守方溃散后，我方会推进到目标地块。":d.cityFloor?"城防最少保留 1，须派近战部队占领。":d.garrison?"此战攻击驻军，城市不会随之失守。":d.ranged?"远程原地进行，不会占领目标。":"交锋后仍在原地。";
   const status=d.attackerGone?"攻方将溃散。":d.defenderGone&&!d.capture?"守方将溃散。":"";
   const title=d.capture?"占城预览":d.ranged?"远程攻击预览":"近战攻击预览";
   show(title,`<div class="t7Battle" data-kind="${d.capture?"capture":d.ranged?"ranged":"melee"}">
    <div class="t7BattleHeading"><span>地块 ${point(i)} · ${safe(p.terrainName)}</span><span>${d.ranged?"射程":"近战距离"} ${firingRange(u)} · 消耗剩余行动</span></div>
    <div class="t7BattleGrid">${east}${west}</div>
   ${supply?'<div class="t7BattleEffects">'+supply+'</div>':""}
    <div class="t7BattleOutcome"><b>预计耐久变化 · 对方 −${t.hp-d.defenderAfter} / 我方 −${u.hp-d.attackerAfter}</b>
      <span>${d.retaliates?"守方会反击。":d.ranged?"远程不会触发即时反击；对方可在其行动时反攻。":"守方无法反击。"}${status}${consequence}</span></div>${detail}
    <div class="t7BattleButtons">${button("close","取消","plain")}${button("attack:"+i,d.capture?"确认占领":d.ranged?"确认射击":"确认进攻","hot")}</div></div>`);
   if(panel)panel.hidden=true;
   return true
 }
 function openWar(u,p){
   pending=null;
   const f=p.foe,denied=noDeal(f,"war");
   if(denied){DEAL.open(f);return}
   pendingWar={g:G,turn:G.turn,actor:u.id,from:u.i,i:p.i,f};
   show("确认宣战",`<div class="t7War" data-kind="war">
    <div class="t7WarSign" aria-hidden="true">!</div>
    <div><h3>向${safe(getname(f))}宣战？</h3><p>目标：${safe(p.target)}（${p.coords}）。</p></div>
    <p>宣战会立即改变两国关系，并中止双方尚未到期的协定。确认宣战后仍只显示战斗预览，必须另行确认才攻击。</p>
    <div class="t7BattleButtons">${button("close","保持和平","primary")}${button("orderwar:"+p.i+":"+u.id+":"+f,"确认宣战","hot")}</div>
    </div>`);
   if(panel)panel.hidden=true
 }
 function dispatch(i,expected=null){
   const u=sync();if(!u||!validI(i)||expected!=null&&u.id!==expected||survey||modal.open)return false;
   const p=preview(u,i);
   if(p.kind==="move"){
     const route=u===picked()&&moves||flood(u);
     // Don't use a speculative multi-turn path for execution.
     if(route.costs[i]>u.mp){toast("该路径已经改变。");return true}
     const before=G.log[0];move(u,i,route);
     dismiss();
     if(u.i===i)flip(i);
     else{update();toast("该路径已不可用。")}
     if(G.log[0]&&G.log[0]!==before)toast(G.log[0].msg);
   }else if(p.kind==="future"){
     const before=u.i;
     if(!Tactics.issue(u,p.path)){toast("这条路线已不能提交。");return true}
     dismiss();
     if(u.i!==before)flip(u.i);
     else update();
     toast(u.march?.paused?"续行暂停，请检查路线。":"已下令跨回合续行。");
   }else if(attackKinds.has(p.kind))openBattle(u,p);
   else if(p.kind==="war")openWar(u,p);
   else if(p.kind==="diplomacy"&&Number.isInteger(p.foe)&&p.foe>=0){
     if(p.note==="当前未获通行权；移动不会自动宣战。")DEAL.open(p.foe);
     else diplomacy()
   }else if(p.kind==="idle")return false;
   else{watch(i,"tap");requestFrame()}
   return true
 }
 function tap(i,device="mouse"){
   if(!validI(i)||survey||!isOn())return false;
   const here=at(i),u=sync();
   if(here?.f===0||u?.i===i){
     dismiss();return false // existing selector handles cities and unit-vs-city toggle
   }
   if(!u)return false;
   const p=preview(u,i);
   if(device!=="touch"&&mode==="tap"&&armed===i&&buttonText(p))return dispatch(i);
   watch(i,"tap");requestFrame();return true
 }
 function action(value){
   if(typeof value!=="string")return false;
   if(value==="order-clear"){dismiss();return true}
   const [key,w,id,foe]=value.split(":");
   if(key==="attack"&&pending){
     const u=picked(),i=+w,t=at(i)||city(i),old=pending;
     pending=null;
     const current=u&&canAttack(u,i)?Tactics.report(u,i):null;
     if(!current||old.g!==G||old.turn!==G.turn||old.actor!==u.id||old.from!==u.i||old.i!==i||
        old.defender!==(t.type?"u:"+t.id:"c:"+t.i)||old.track!==t.hp||old.hp!==u.hp||old.hit!==current.hit||old.loss!==current.loss){
       if(modal.open)modal.close();
       if(u&&current)openBattle(u,preview(u,i));else toast("交锋条件已经改变，请重新选目标。");
       return true
     }
     dismiss();return false // the normal attack handler performs the single authoritative combat transaction
   }
   if(key==="order")return dispatch(+w,+id)||true;
   if(["order-pause","order-resume","order-stop","order-fortify","order-awake"].includes(key)){
     const u=picked();if(!u||u.id!==+w||survey||modal.open)return true;
     const before=u.i;
     const change=({"order-pause":Tactics.pause,"order-resume":Tactics.resume,"order-stop":Tactics.cancel,
       "order-fortify":Tactics.fortify,"order-awake":Tactics.awake})[key];
     if(change(u)){dismiss();if(u.i!==before)flip(u.i);else update()}return true
   }
   if(key!=="orderwar")return false;
   const u=sync(),i=+w,f=+foe,old=pendingWar;
   pendingWar=null;
   if(!old||old.g!==G||old.turn!==G.turn||!u||old.actor!==u.id||old.from!==u.i||old.i!==i||old.f!==f||u.id!==+id||survey||!validI(i)){if(modal.open)modal.close();return true}
   const p=preview(u,i);
   if(p.kind!=="war"||p.foe!==f||!modal.open||noDeal(f,"war")){
     if(modal.open)modal.close();toast("外交条件已改变，未宣战。");return true;
   }
   if(accord(f,"war")){modal.close();update();let now=preview(u,i);if(attackKinds.has(now.kind))openBattle(u,now)}
   else{modal.close();toast("外交条件已改变，未宣战。")}
   return true
 }
 function readKeyboard(e){
   if(!isOn()||survey||modal.open||e.target!==map||e.altKey||e.ctrlKey||e.metaKey||!picked())return;
   const key=e.key;
   if(key==="Escape"&&(armed>=0||hovered>=0)&&!terrain?.moving()){
     if(dismiss()){e.preventDefault();e.stopPropagation()}return
   }
   if(key==="Enter"&&armed>=0){
     if(dispatch(armed)){e.preventDefault();e.stopPropagation()}return
   }
   const direct=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]})[key];
   if(!direct)return;
   const i=armed>=0?armed:picked().i,a=projectTile(i);
   if(!a)return;
   const next=adj[i].map(j=>{
     const q=projectTile(j);if(!q)return null;const dx=q[0]-a[0],dy=q[1]-a[1],d=Math.hypot(dx,dy)||1;
     return {j,score:(dx*direct[0]+dy*direct[1])/d}
   }).filter(x=>x&&x.score>.1).sort((a,b)=>b.score-a.score)[0];
   if(next){e.preventDefault();e.stopPropagation();watch(next.j,"tap");requestFrame()}
 }
 map.tabIndex=0;
 map.setAttribute("aria-label","地图。点选单位；指针悬停预览，右键下令。触屏点地块后用行动按钮。键盘方向键预览，Enter 执行。");
 map.addEventListener("keydown",readKeyboard);
 modal.addEventListener("close",()=>{if(!modal.open){pending=pendingWar=null;if(isOn())requestFrame()}});
 root.TidalOrders=Object.freeze({preview,watch,tap,paint,dispatch,dismiss,clear,action,battle:openBattle,plan:targetPlan,unitControls});
})(window);
