/* Tide order planner. Hover, previews and armed touch target never mutate G. */
(function(root){
 'use strict';
 const titles={move:"Move",future:"Multi-turn route",march:"On the move",paused:"Route paused",ranged:"Ranged attack",melee:"Melee attack",capture:"Capture city",war:"Declaration required",diplomacy:"Closed borders",blocked:"Out of reach",idle:"Choose a target"};
 const attackKinds=new Set(["ranged","melee","capture"]);
 let armed=-1,hovered=-1,mode="hover",anchor=null,pending=null,pendingWar=null,panel=null,panelKey="",long=null,standby=null;
 const validI=i=>Number.isInteger(i)&&i>=0&&i<SZ;
 const point=i=>X(i)+1+" / "+(Y(i)+1);
 const landName=t=>LAND[t.type]?.[0]||"Land";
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
   if(!u||!validI(i)||u.i===i)return {kind:"idle",i,note:"Hover over a tile to preview the route."};
   const tile=G.map[i],terrainName=landName(tile);
   const p={i,unit:u.id,terrainName,coords:point(i),target:terrainName};
   if(!visible.has(i))return {...p,kind:"blocked",note:"Out of sight. Routes cannot cross unknown tiles.",terrainName:G.seen[i]?terrainName:"Fog",target:G.seen[i]?terrainName:"Fog"};
   if(Intel.site(i)?.s==="ruin")p.target="Tribal Village · +22 Gold / +9 Science";
   const target=at(i)||city(i);
   if(target&&target.f!==u.f){
     const foe=target.f,descriptor=target.type?unitName(target):(globalThis.HexNames?.city?.(target.name)??target.name),party=getname(foe),enemy={...p,foe,target:party+" · "+descriptor};
     if(u.mp<=0)return {...enemy,kind:"blocked",note:"No movement left for this unit."};
     if(!Tactics.physical(u,i)){
       const note=civilian(u)?"This unit cannot attack.":inBoat(u)?"Disembark before attacking.":navy(u)&&tile.type!=="sea"&&!city(i)?"Ships cannot attack this inland target.":"Target out of range.";
       return {...enemy,kind:"blocked",note}
     }
     if(!war(u.f,foe)){
       const denied=noDeal(foe,"war");
       return {...enemy,kind:denied?"diplomacy":"war",note:denied||"You must declare war before attacking."}
     }
     if(!canAttack(u,i))return {...enemy,kind:"blocked",note:"An attack is not possible here."};
     const report=Tactics.report(u,i),kind=report.ranged?"ranged":report.capture?"capture":"melee";
     report.removedHp=target.hp-report.defenderAfter;report.lostHp=u.hp-report.attackerAfter;
     const note=report.attackerGone?"The attacker will be lost":report.capture?"Break through and capture the city":report.advance?"Advance after defeating the defender":report.cityFloor?"City HP drops to 1; ranged units cannot occupy it":report.garrison?"Defeat the garrison first, then take the city":report.ranged?"Attack without advancing":"Fight and hold position";
     return {...enemy,kind,report,note}
   }
   if(Tactics.slotBlock(u,i))return {...p,kind:"blocked",note:"Another unit occupies this tile."};
   // A deal-aware route is authoritative, even if a generic border check says blocked.
   const plan=opts.plan??(u===picked()?moves:null)??flood(u);
   let path=readyPath(u,i,plan);
   if(path&&path.turn===1&&path.cost<=u.mp){
     return {...p,...path,terrainName:path.segments.at(-1)?.name||terrainName,kind:"move",note:path.segments.at(-1)?.stop?"Enemy zone of control: movement ends on arrival":"Reachable this turn"}
   }
   if(blocked(u.f,i)||territoryBlock(u.f,i)&&!tradeAccess(u,holding(i)?.f)){
     const foe=holding(i)?.f??tile.owner;
     if(!Intel.met(foe))return {...p,kind:"blocked",note:"Unidentified border. Find a unit or city center to make contact."};
     return {...p,kind:"diplomacy",foe,note:"No right of passage. Moving does not declare war."}
   }
   if(!canNavigate(u,i)){
     let note=navy(u)?"Ships cannot move onto land.":tile.type==="sea"?(shallowAt(i)?"Research Shipbuilding to embark land units. Builders only need Sailing.":(G.ps[u.f].civ==="norway"?"Research Shipbuilding to enter the ocean.":"Research Cartography to enter the ocean.")):"This unit cannot enter.";
     return {...p,kind:"blocked",note}
   }
   if(opts.future!==false&&u.mp>=0){
     if(!long||long.g!==G||long.u!==u||long.turn!==G.turn||long.mp!==u.mp||long.ref!==plan){
       long={g:G,u,turn:G.turn,mp:u.mp,ref:plan,path:flood(u,Math.min(400,speed(u)*70))};
     }
     path=readyPath(u,i,long.path);
     if(path&&path.turn>1)return {...p,...path,terrainName:path.segments.at(-1)?.name||terrainName,kind:"future",note:"Arrival: turn "+path.turn+" of travel. Pauses if blocked."}
   }
   return {...p,kind:"blocked",note:u.mp?"No valid route through visible tiles.":"No movement left this turn."}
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
   const p={...route,kind:o.paused?"paused":"march",i,unit:u.id,coords:point(i),target:"Destination",
     note:o.paused?Tactics.reasonsForStop[o.reason]:"Follows this route each turn. Pauses if blocked."};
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
     if(m.paused)commands.push(button("order-resume:"+u.id,"Resume","small"));
     else commands.push(button("order-pause:"+u.id,"Pause","small"));
     commands.push(button("order-stop:"+u.id,"Cancel route","small plain"));
   }else if(!short){
     if(u.fort)commands.push(button("order-awake:"+u.id,"Wake","small primary"));
     else if(Tactics.fortifiable(u))commands.push(button("order-fortify:"+u.id,"Fortify · +2 Defense","small",!u.mp));
   }
   if(!commands.length)return "";
   const status=short?"":m?(m.paused?"Route paused · "+(Tactics.reasonsForStop[m.reason]||"Issue new orders"):"Following route"):
     u.fort?"Fortified · Defense +"+u.fort*2+" until moving or attacking":"";
   return `<div class="t8OrderCommands">${status?"<small>"+safe(status)+"</small>":""}<div class="row wrap">${commands.join("")}</div></div>`
 }
 function ensure(){
   if(panel?.isConnected)return;
   panel=document.createElement("section");panel.id="tide-order-panel";panel.className="t7Order";
   panel.setAttribute("aria-label","Map orders");panel.hidden=true;chart.append(panel)
 }
 function terrainBits(p){
   if(!p.segments?.length)return "";
   const steps=p.segments,all=[];
   if(steps.some(s=>s.crosses))all.push("River crossing");
   if(steps.some(s=>s.stop))all.push("Zone of control");
   if(steps.some(s=>s.transition==="embark"))all.push("Embark");
   if(steps.some(s=>s.transition==="land"))all.push("Land");
   for(const name of ["Woods","Rainforest","Hills","Shallow Water","Ocean"])if(steps.some(s=>s.name===name))all.push(name);
   return all.length?" · "+all.join(" / "):""
 }
 function buttonText(p){
   if(p.kind==="move")return "Move here";
   if(p.kind==="future")return "Start route";
   if(p.kind==="war")return "Review declaration";
   if(p.kind==="diplomacy")return "Diplomacy";
   if(attackKinds.has(p.kind))return "Preview combat";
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
     `<span>Route: <b>${p.segments.length}</b> ${p.segments.length===1?"tile":"tiles"} · ${p.kind==="move"?"Cost <b>"+p.cost+"</b> MP · Left <b>"+p.mp+"</b>":"Total <b>"+p.cost+"</b> MP"}${terrainBits(p)}</span>`:
     p.report?`<span class="t7OrderDamage">Enemy −${p.report.removedHp} · You −${p.report.lostHp}</span>`:"";
   panel.innerHTML=`<div class="t7OrderCopy"><div class="t7OrderTop"><strong>${titles[p.kind]||""}</strong>
    <span>${safe(p.kind==="blocked"&&p.target==="Fog"?"Fog":p.target||p.terrainName||"")} · ${p.coords||""}</span></div>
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
       c.fillStyle="#fff6d8";c.font="700 11px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText(k.stop?"×":String(k.turn),b[0],b[1]+.5)
     }else{
       c.fillStyle=col;c.strokeStyle="#21352c";c.lineWidth=1.5;c.beginPath();c.arc(b[0],b[1],4,0,Math.PI*2);c.fill();c.stroke()
     }
     if(k.crosses||k.transition){
       const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5;
       c.fillStyle="#103d4e";c.fillRect(x-14,y-7,28,14);
       c.fillStyle="#e0fbfb";c.font="650 9px sans-serif";c.textAlign="center";c.textBaseline="middle";
       c.fillText(k.crosses?"Ford":k.transition==="embark"?"Sail":"Land",x,y)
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
   return `<section class="t7BattleSide ${kind}"><div class="t7BattleCaption">${safe(caption)}<span>${kind==="attacker"?"Attacker":"Defender"}</span></div>
    <h3>${safe(name)}</h3><div class="t7BattleNumbers"><strong>${hp}</strong><span> / ${max} → </span><strong>${next}</strong></div>
    <div class="t7BattleBar" aria-label="HP ${hp} to ${next}"><i style="width:${ratio(hp)}%"></i><b style="width:${ratio(next)}%"></b></div>
    <div class="t7BattlePower"><span>Effective strength</span><b>${power}</b></div>
    <ul>${items||"<li><span>No modifiers</span></li>"}</ul></section>`
 }
 function openBattle(u,p){
   const i=p.i,a=at(i),t=a||city(i),d=Tactics.report(u,i);
   if(!t||!canAttack(u,i))return false;
   pending={g:G,turn:G.turn,actor:u.id,from:u.i,i,defender:a?"u:"+t.id:"c:"+t.i,track:t.hp,hp:u.hp,hit:d.hit,loss:d.loss};
   const east=combatSide("attacker",unitName(u),getname(u.f),u.hp,maxhp(u),d.attackerAfter,d.attack,d.attacker),
         west=combatSide("defender",a?unitName(a):(globalThis.HexNames?.city?.(t.name)??t.name),getname(t.f)+" · "+(a?"HP":"City HP"),t.hp,a?maxhp(a):maxcity(t),d.defenderAfter,d.defense,d.defender);
   const detail=d.effects.length?"<div class='t7BattleEffects'>Damage modifiers: "+d.effects.map(k=>safe(k.name)+" "+brief(k.value)).join(" · ")+"</div>":"";
   const siegeInfo=!a&&adj[i].every(j=>visible.has(j))?Tactics.siege(t):null;
   const supply=siegeInfo?`<span>${siegeInfo.besieged?"City supply cut":"Open supply routes "+siegeInfo.open+" / "+siegeInfo.total}</span>`:"";
   const consequence=d.capture?"We will advance and capture the city. Its defenses will recover to "+d.newFortHp+" HP.":d.advance?"We will advance onto the tile when the defender falls.":d.cityFloor?"City HP cannot drop below 1. Send a melee unit to capture it.":d.garrison?"This attack targets the garrison, not the city.":d.ranged?"Ranged units fire in place and cannot capture the target.":"We will hold our position.";
   const status=d.attackerGone?"The attacker will be lost. ":d.defenderGone&&!d.capture?"The defender will be lost. ":"";
   const title=d.capture?"Capture preview":d.ranged?"Ranged attack preview":"Melee attack preview";
   show(title,`<div class="t7Battle" data-kind="${d.capture?"capture":d.ranged?"ranged":"melee"}">
    <div class="t7BattleHeading"><span>Tile ${point(i)} · ${safe(p.terrainName)}</span><span>${d.ranged?"Range":"Melee reach"} ${firingRange(u)} · Uses remaining movement</span></div>
    <div class="t7BattleGrid">${east}${west}</div>
   ${supply?'<div class="t7BattleEffects">'+supply+'</div>':""}
    <div class="t7BattleOutcome"><b>Estimated HP change · Enemy −${t.hp-d.defenderAfter} / You −${u.hp-d.attackerAfter}</b>
      <span>${d.retaliates?"The defender will retaliate. ":d.ranged?"No immediate retaliation. The defender can strike back on its turn. ":"The defender cannot retaliate. "}${status}${consequence}</span></div>${detail}
    <div class="t7BattleButtons">${button("close","Cancel","plain")}${button("attack:"+i,d.capture?"Capture":d.ranged?"Fire":"Attack","hot")}</div></div>`);
   if(panel)panel.hidden=true;
   return true
 }
 function openWar(u,p){
   pending=null;
   const f=p.foe,denied=noDeal(f,"war");
   if(denied){DEAL.open(f);return}
   pendingWar={g:G,turn:G.turn,actor:u.id,from:u.i,i:p.i,f};
   show("Declare War",`<div class="t7War" data-kind="war">
    <div class="t7WarSign" aria-hidden="true">!</div>
    <div><h3>Declare war on ${safe(getname(f))}?</h3><p>Target: ${safe(p.target)} (${p.coords}).</p></div>
    <p>Declaring war ends all active agreements immediately. The battle preview will open, but you must confirm the attack separately.</p>
    <div class="t7BattleButtons">${button("close","Stay at peace","primary")}${button("orderwar:"+p.i+":"+u.id+":"+f,"Declare War","hot")}</div>
    </div>`);
   if(panel)panel.hidden=true
 }
 function dispatch(i,expected=null){
   const u=sync();if(!u||!validI(i)||expected!=null&&u.id!==expected||survey||modal.open)return false;
   const p=preview(u,i);
   if(p.kind==="move"){
     const route=u===picked()&&moves||flood(u);
     // Don't use a speculative multi-turn path for execution.
     if(route.costs[i]>u.mp){toast("The route has changed.");return true}
     const before=G.log[0];move(u,i,route);
     dismiss();
     if(u.i===i)flip(i);
     else{update();toast("This route is no longer available.")}
     if(G.log[0]&&G.log[0]!==before)toast(G.log[0].msg);
   }else if(p.kind==="future"){
     const before=u.i;
     if(!Tactics.issue(u,p.path)){toast("Cannot use this route.");return true}
     dismiss();
     if(u.i!==before)flip(u.i);
     else update();
     toast(u.march?.paused?"Route paused. Check the path.":"Multi-turn route set.");
   }else if(attackKinds.has(p.kind))openBattle(u,p);
   else if(p.kind==="war")openWar(u,p);
   else if(p.kind==="diplomacy"&&Number.isInteger(p.foe)&&p.foe>=0){
     if(p.note==="No right of passage. Moving does not declare war.")DEAL.open(p.foe);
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
       if(u&&current)openBattle(u,preview(u,i));else toast("Conditions have changed. Select a target again.");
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
     if(modal.open)modal.close();toast("Diplomatic conditions changed. War was not declared.");return true;
   }
   if(accord(f,"war")){modal.close();update();let now=preview(u,i);if(attackKinds.has(now.kind))openBattle(u,now)}
   else{modal.close();toast("Diplomatic conditions changed. War was not declared.")}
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
 map.setAttribute("aria-label","Map. Select a unit, hover to preview and right-click to give orders. On touchscreens, tap a tile and use the action button. Use the arrow keys to preview and press Enter to confirm.");
 map.addEventListener("keydown",readKeyboard);
 modal.addEventListener("close",()=>{if(!modal.open){pending=pendingWar=null;if(isOn())requestFrame()}});
 root.TidalOrders=Object.freeze({preview,watch,tap,paint,dispatch,dismiss,clear,action,battle:openBattle,plan:targetPlan,unitControls});
})(window);
