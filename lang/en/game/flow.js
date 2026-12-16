// 回合序列：状态来自现有玩法；不替玩家选科技、市政、生产或目标。
const TidalFlow=(()=>{
 let activeState=null,turn=-1,skipped=new Set(),focusUnit=-1;
 function sync(){
  if(!G)return;
  if(G!==activeState||turn!==G.turn){activeState=G;turn=G.turn;skipped.clear();focusUnit=-1}
 }
 // Only a legal action this turn can require an order. Waiting, healing,
 // defensive stances and planning a future march are optional.
 function needsOrders(u){
  if(!u||u.f||u.mp<=0||G.end||Tactics.ordered(u))return false;
  if(Tactics.canMoveNow(u))return true;
  if(u.type==="settler")return canSettle(u);
  if(u.type==="builder")return u.uses>0&&allowedImp(u.f,u.i);
  if(u.type==="caravan")return wagonTargets(u).length>0;
  return near(u.i,firingRange(u)).some(i=>visible.has(i)&&canAttack(u,i))||
   ((holding(u.i)||city(u.i))?.f===u.f&&!upgradeWhy(u));
 }
 function review(){
  sync();
  if(!G||G.end)return {next:{kind:"result",key:"result",title:"View Results",action:"victory"},pending:[],skips:0};
  const push=(list,kind,key,title,detail,action)=>list.push({kind,key,title,detail,action});
  const list=[],founded=!beforeCapital(0),ready=army(0).filter(needsOrders);
  const founders=founded?[]:ready.filter(canSettle);
  for(const f of founders)push(list,"found","u:"+f.id,"Found Capital","Select your Settler to found a city","ready:"+f.id);
  if(founded){
   for(const kind of ["tech","civic"]){
    const s=RESEARCH.status(0,kind),label=kind==="tech"?"Technology":"Civic";
    if(s&&!s.target&&s.done<s.total)push(list,kind,kind,"Choose "+label,"Research not set",kind==="tech"?"research":"civics")
   }
   for(let c of towns(0))if(c.q==="trade"&&!c.queue.length&&!c.tradeFocus)
    push(list,"city","c:"+c.i,"Choose Production",(globalThis.HexNames?.city?.(c.name)??c.name),"build:"+c.i);
   const p=G.ps[0];
   if(G.turn>1&&p.civic.length&&p.reform===G.turn)
    push(list,"policy","policy","Review Policies",RESEARCH.govName(0)+" · "+p.pol.length+"/"+slots(0)+" slots","reviewPolicy");
  }
  const a=ready.filter(u=>!founders.includes(u)).sort((a,b)=>(a.id===focusUnit)-(b.id===focusUnit)||(+civilian(a))-(+civilian(b)));
  for(const u of a){
   const relocate=!founded&&u.type==="settler";
   push(list,"unit","u:"+u.id,relocate?"Move Settler":"Unit Needs Orders",
     relocate?(legal(u.i,u.f)?"Founding costs "+SETTLE_MP+" MP · "+u.mp+" remaining":"Cannot found here · "+u.mp+" MP left"):unitName(u)+" · "+u.mp+" MP","ready:"+u.id)
  }
  const pending=list.filter(e=>!skipped.has(e.key));
  return {next:pending[0]||{kind:"end",key:"end",title:"End Turn",detail:"Ready for the next turn",action:"end"},pending,skips:list.length-pending.length}
 }
 function focusCity(c){
  if(!c||c.f||G.end)return false;
  const hud=typeof window!=="undefined"&&window.TidalHUD7;
  if(!hud?.city)return false;
  if(modal.open)modal.close();
  if(survey)survey=null;
  if(selected!==c.i||picked())flip(c.i,false,true);
  hud.city(c,"all");
  return true
 }
 function act(action){
  if(action==="skipPriority"){
   const {next}=review();if(next.kind==="end"||next.kind==="result")return false;
   skipped.add(next.key);toast("Deferred this turn: "+next.title);update();return true
  }
  if(action==="nextPriority"){const {next}=review();actGlobal(next.action);return true}
  if(action==="reviewPolicy"){skipped.add("policy");openCiv();update();return true}
  if(action==="forceEnd"){
   const {pending}=review();
   if(!pending.length){actGlobal("end");return true}
   show("End turn anyway?",`<div class="stack"><p>Deferred: ${pending.slice(0,5).map(x=>safe(x.title)+(x.kind==="city"?" ("+safe(x.detail)+")":"")).join(", ")}${pending.length>5?" ("+pending.length+" pending)":""}.</p><p>If no research is selected, your points carry over. Idle cities lose this turn of production. Before you found a capital, you earn no Science or Culture.</p><div class="row grow">${button("close","Keep playing")}${button("forceEndConfirm","End Turn Anyway","hot")}</div></div>`);
   return true
  }
  if(action.startsWith("ready:")){
   const n=Number(action.split(":")[1]),u=army(0).find(u=>u.id===n&&needsOrders(u));
   if(u){focusUnit=u.id;flip(u.i,true,true)}else update();
   return true
  }
  return false
 }
 function refresh(){
  if(typeof window==="undefined"||!window.TidalHUD7)return;
  const {next,pending,skips}=review(),c=Intel.visible(selected)?city(selected):null,u=picked();
  const science=RESEARCH.status(0,"tech"),civic=RESEARCH.status(0,"civic");
  const bulletins=G.log.filter(x=>x.turn>=G.turn-1).filter(x=>/你我|我方|解锁|完成|首都|开拓|生产|取得|自然扩|改组|\b(?:your?|we|our|unlock\w*|complet\w*|capital|settler|produc\w*|gained|expand\w*|reform\w*|founded|built|finished)\b/i.test(x.msg)).slice(0,4);
  window.TidalHUD7.refresh({next,pending,science,civic,city:c&&!u?c:null,detail:!u&&!c&&(Intel.visible(selected)||G.seen[selected]),unit:u,wait:pending.length,skips,bulletins});
 }
 return {needsOrders,review,focusCity,act,refresh,sync};
})();
function actGlobal(action){return act(action)}
