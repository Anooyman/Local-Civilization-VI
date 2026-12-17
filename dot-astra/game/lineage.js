// 国家肖像、文明特色与跨国关系
function portrait(f,size=32){
 const x=FA[f],css=typeof launcherPortrait==="function"?launcherPortrait(x.id):"";
 return `<i class="v4face" aria-hidden="true" style="--size:${size}px;--ink:${x.color};--a:${x.light};${css}">${css?"":x.flag}</i>`;
}
function foreignTable(){
 return '<div class="v4pacts">'+Intel.others().filter(t=>towns(t).length).map(a=>{
   const wars=Intel.others().filter(b=>a!==b&&towns(b).length&&war(a,b)).map(getname);
   const trade=Intel.others().filter(b=>a!==b&&towns(b).length&&rel(a,b).state==="trade").map(getname);
   return '<div><b style="color:'+FA[a].light+'">'+getname(a)+'</b><small>'+[wars.length?"交战 · "+wars.join("、"):"",trade.length?"通商 · "+trade.join("、"):""].filter(Boolean).join("　").replace(/^$/,"未见与其他已知文明交战或通商")+'</small></div>'
 }).join("")+'</div>'
}
function nation(f=0){
 if(!Intel.met(f))f=0;
 const a=FA[f],p=G.ps[f],stage=era(f),next=ERAS[stage+1];
 const page=`<div class="stack">
 <div class="v4card" style="--ink:${a.color};--a:${a.light}">${portrait(f,90)}
 <div><small>${f?styleText(f)+"取向":"你的文明"} · ${f?(Intel.city(G.capitals[f])?.name??"首都未探明"):a.capital} · ${ERAS[stage][0]}</small><h2>${a.name} · ${a.displayLeader}</h2><div class="line"><span>${a.tags.join("　/　")}</span><b>${p.culture} 文化</b></div></div></div>
 <div class="grid"><div class="box"><h3>${a.trait}</h3><p>${a.desc}</p></div><div class="box"><h3>${a.unique}</h3><p>${a.effect}</p></div></div>
 <small>${a.tip}</small>
 ${f?Intel.summary(f):""}
 <div class="row wrap v4switch">${Intel.civs().map(i=>button("nation:"+i,portrait(i,23)+getname(i),"small v4leader "+(f===i?"primary":""))).join("")}</div>
 <div class="row grow">${button("diplomacy","外交")}${button("atlas:guide","检索图鉴")}${button("victory","胜局")}</div></div>`;
 show("文明与领袖 · "+a.name,page);
}
function missionMarkup(f){
 const p=G.ps[f];return (!f||G.end)&&p.mission?'<div class="mint">'+SpaceFlight.label(p)+'</div>':""
}
function summaryLabel(g){
 return (CIV.get(g.civ)?.name||"")+" · "+REALMS[g.type]+" · "+(g.ai+1)+" 国 · "+(g.speed==="epic"?"标准":"联机速度")+" · 第 "+g.turn+" 回合"+(g.end?"（已结算）":"")
}
function showLobby(){
 inLobby=true;survey=null;if(modal.open)modal.close();
 function enter(){inLobby=false;closeLauncher();boot()}
 openLauncher({
   start:opts=>{newMap(opts);enter()},
   resume:()=>{if(G)enter()}, close:G?()=>{if(G)enter()}:null,
   saveLabel:G?summaryLabel(G):"",importSave:()=>$("importer").click()
 })
}
