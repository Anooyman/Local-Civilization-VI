// Settler · 十二枚珐琅像章，头像与徽章均为本地矢量图。
const Cabinet=(()=>{
const gold="#f7d88e",brown="#62382e",black="#1c2531",cloud="#eee1c0",ink="#36242a";
const masks=[
 {skin:"#dd9b70",hair:"#7a4832",hairdo:"M34 59Q14 29 44 31Q65 15 79 35Q95 35 86 55L79 48L78 39L70 45L61 39L51 46L48 39L38 53",hat:'<path d="M37 45Q30 42 23 24Q35 28 37 40M40 39Q32 26 39 15Q45 21 43 36M44 36Q47 15 62 18Q56 28 44 36M80 44L94 26L91 42M77 37L74 17L85 26L84 41" fill="#c6be69"/>'},
 {skin:"#ae6d46",hair:"#142837",long:true,hat:'<path d="M35 42L24 79L38 77L44 43L68 38L84 44L84 76L100 82L95 36L75 15H44Z" fill="#1e5c81"/><path d="M23 77L35 40L42 26L52 22M30 78L41 42M89 77L83 38L71 22M96 80L90 41M34 42Q58 28 86 42M61 36L59 20Q60 12 67 19L63 28" stroke="#f8d684" stroke-width="4" fill="none"/>'},
 {skin:"#df9b63",hair:"#26242a",beard:1,hat:'<path d="M36 41L37 19L45 13L75 13L83 19L84 41Q61 31 36 41Z" fill="#27242f"/><path d="M19 11L92 7L104 13L26 19Z" fill="#24212c" stroke="#e9c68a" stroke-width="1.7"/><path d="M24 18V46M28 17V42M34 16V35M90 14V38M94 14V42M98 14V46" stroke="#edba62" stroke-width="1.35" stroke-dasharray="1.5 2.4"/><path d="M40 33Q59 25 81 33" fill="none" stroke="#cd9050" stroke-width="2"/>'},
 {skin:"#ca8058",hair:"#432d27",beard:2,hat:'<path d="M34 46L28 35Q45 6 79 17L88 26L90 41L85 56L75 44L62 39L46 42Z" fill="#b0824c"/><path d="M29 34L14 18Q58 -10 88 15L74 23Q53 12 29 34" fill="#a74542"/><path d="M32 43Q60 28 88 41" fill="none" stroke="#ffe2a1" stroke-width="5"/>'},
 {skin:"#ebac84",hair:"#1b2030",long:true,hairdo:"M34 53Q11 19 47 20Q63 0 82 22Q95 24 83 58L69 41L52 36L35 57",hat:'<path d="M38 31L16 18M75 26L109 12" stroke="#eecc86" stroke-width="3"/><g fill="#e17161"><circle cx="78" cy="27" r="10"/><circle cx="85" cy="20" r="7"/><circle cx="90" cy="29" r="6"/></g><circle cx="83" cy="25" r="4" fill="#ffe4a3"/>'},
 {skin:"#da9d74",hair:"#b16a31",beard:2,long:true,hat:'<path d="M29 44Q31 15 61 14Q91 16 92 44L59 36Z" fill="#76889a"/><path d="M29 44Q60 31 92 44M61 14V40" stroke="#e9ce8a" stroke-width="5" fill="none"/>'},
 {skin:"#794331",hair:"#181a23",beard:2,hat:'<path d="M34 45L23 22L43 28L48 9L62 26L76 9L79 27L96 23L88 44Q62 33 34 45" fill="#f3b946"/><path d="M32 36Q61 24 90 36" stroke="#f9edb4" stroke-width="5" fill="none"/><circle cx="61" cy="29" r="7" fill="#418a72"/>'},
 {skin:"#bd7549",hair:"#302329",long:true,hat:'<path d="M35 41L21 23L41 27L43 11L57 23L66 8L74 22L93 15L83 42Z" fill="#bb3f31"/><path d="M33 41Q60 27 87 40M33 34Q60 20 87 34" stroke="#f7d68f" stroke-width="4" fill="none"/><circle cx="60" cy="35" r="7" fill="#efb43e"/><path d="M55 35H65V47L60 57L55 47Z" fill="#fdea96"/>'},
 {skin:"#f4c597",hair:"#9d4c32",long:true,hat:'<path d="M33 44Q15 16 42 17Q62 5 79 19L91 38L84 53L77 41L66 34L56 40L42 34Z" fill="#523b32"/><path d="M37 24Q52 19 73 21L84 35L81 44Q64 37 53 38L40 42Z" fill="#d2c3ad"/><path d="M43 32L43 22L57 29L62 15L69 27L78 21L77 34Z" fill="#edd083" stroke="#fdf1c9" stroke-width="1.2"/><g fill="#eeddc9"><circle cx="46" cy="38" r="2"/><circle cx="53" cy="36" r="2"/><circle cx="61" cy="35" r="2"/><circle cx="68" cy="36" r="2"/><circle cx="76" cy="38" r="2"/></g>'},
 {skin:"#c88860",hair:"#2b2023",beard:1,hat:'<path d="M60 7L97 40L25 40Z" fill="#8f382e"/><path d="M24 39Q59 26 97 39" stroke="#d3ae7a" stroke-width="12" fill="none"/><circle cx="60" cy="12" r="5" fill="#f4d781"/>'},
 {skin:"#bd7958",hair:"#241f24",beard:2,long:true,hat:'<path d="M35 43L29 18Q47 11 57 16Q70 5 88 20L87 41Z" fill="#ece0bd"/><path d="M31 26L82 39M42 35L83 20M34 37L80 41" stroke="#c9995d" stroke-width="3" fill="none"/><circle cx="65" cy="38" r="6" fill="#cc5743"/>'},
 {skin:"#b77554",hair:"#2a2029",long:true,hat:'<path d="M39 43L10 18L41 25L24 4L54 24L57 1L70 25L84 3L83 27L110 15L80 45Z" fill="#3ba692"/><path d="M32 44L45 22L61 12L80 25L86 44Z" fill="#d2a153"/><circle cx="60" cy="29" r="11" fill="#49b390"/><circle cx="60" cy="29" r="5" fill="#f0d47a"/>'}
];
const cards=new Map();
function svg(id){
 const i=CIV.list.findIndex(x=>x.id===id);if(i<0)return "";
 if(cards.has(id))return cards.get(id);
 const a=CIV.get(id),m=masks[i];
 const path=(d,fill=m.hair)=>'<path d="'+d+'" fill="'+fill+'"/>';
 const defs='<defs><radialGradient id="stone" cx=".35" cy=".2" r=".76"><stop offset="0" stop-color="#ead9ad"/><stop offset=".62" stop-color="'+a.color+'"/><stop offset="1" stop-color="#172832"/></radialGradient><linearGradient id="flesh" x1="0" x2="1" y1="0" y2=".6"><stop offset="0" stop-color="#f8dfae"/><stop offset=".33" stop-color="'+m.skin+'"/><stop offset=".74" stop-color="'+m.skin+'"/><stop offset="1" stop-color="#613f37"/></linearGradient><linearGradient id="cloak" x2="1" y2=".8"><stop offset="0" stop-color="'+a.accent+'"/><stop offset=".36" stop-color="'+a.color+'"/><stop offset="1" stop-color="#221e2b"/></linearGradient><pattern id="scores" width="2.8" height="2.8" patternTransform="rotate(32)" patternUnits="userSpaceOnUse"><path d="M0 0H2.8" stroke="#382d23" stroke-width=".28"/></pattern></defs>';
 const body='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">'+defs+
 '<rect width="120" height="120" fill="url(#stone)"/><circle cx="60" cy="61" r="52" fill="#19282d18" stroke="#f6ddb0" stroke-width=".9"/><circle cx="60" cy="61" r="48.5" fill="#3827372d" stroke="#231d19a0" stroke-width="1"/><circle cx="60" cy="61" r="51" fill="url(#scores)" opacity=".5"/><path d="M18 58Q23 19 63 10" fill="none" stroke="#fff1c8b0" stroke-width=".6"/>'+
 (m.long?path("M34 37Q18 59 20 101L44 108L83 105L101 99L84 39Z"):"")+
 path("M0 125L13 99L41 87L53 79H68L83 86L104 95L121 124Z","url(#cloak)")+
 path("M6 121L17 103L33 95L60 112L86 88L92 91L74 120Z","#0d1427")+
 path("M48 75L45 87L61 102L75 87L71 69Z","url(#flesh)")+
 path("M41 84L61 104L79 82L87 87L62 115L33 89Z",gold)+
 path("M34 50Q26 47 30 58L38 65L39 49M82 50Q95 44 90 60L83 66Z",m.skin)+
 path("M34 39Q60 18 86 39L82 63Q81 76 62 87L51 83L39 72L36 57Z","url(#flesh)")+
 path("M64 41L83 42L80 69L64 86L67 72L75 66L67 55Z","#35112030")+
 path("M38 50Q49 43 56 50L55 53Q48 48 38 50M64 50Q75 43 83 50Q73 48 66 53Z")+
 path("M40 54Q46 51 54 54L50 56H44ZM66 54Q73 51 81 53L76 56L70 56Z",ink)+
 '<path d="M58 54L55 65L62 66M52 72Q60 75 68 71" fill="none" stroke="#693137" stroke-linecap="round" stroke-width="2"/>'+
 path(m.hairdo||"M33 55L26 40L43 22L76 21L92 39L85 55L76 41L60 33L44 39Z")+
 (m.beard?path(m.beard===2?"M36 56L42 64L51 70L60 68L69 71L79 63L83 53L82 76L74 93L60 100L46 94L38 76ZM53 74L67 74L62 78L57 78Z":"M38 77L53 68L60 69L67 68L79 76L68 74L63 72L55 72ZM48 76L59 82L73 76L67 94L61 102L53 93Z"):'<g fill="#f5da91"><circle cx="31" cy="65" r="3"/><circle cx="88" cy="65" r="3"/></g>')+
 m.hat+'<path d="M29 40Q56 24 83 36M49 85L60 100L75 86M40 104L55 120M79 99L90 119" fill="none" stroke="#f0d7a24f" stroke-width=".8"/><rect width="120" height="120" fill="url(#scores)" opacity=".23"/><circle cx="61" cy="108" r="5" fill="#e7ae4f" stroke="#faeac2" stroke-width="2"/></svg>';
 const out="background-image:url(data:image/svg+xml,"+encodeURIComponent(body).replace(/\(/g,"%28").replace(/\)/g,"%29")+");background-size:cover;background-position:center;";
 cards.set(id,out);return out
}
return {svg}
})();
function launcherPortrait(id){return Cabinet.svg(id)}

// 前厅与开局配置，不依赖外部资源，也不改动尚未确认替换的旧局。
const lobby=document.createElement("section");lobby.id="cabinet";lobby.hidden=true;document.body.appendChild(lobby);
function closeLauncher(){lobby.hidden=true;lobby.innerHTML="";document.querySelector("header").inert=false;$("main").inert=false}
function openLauncher(cfg){
 document.querySelector("header").inert=true;$("main").inert=true;
 const modeHelp=["Learn at your own pace. AI production and research run at about 78%.","Equal rates. Rivals react to expansion and victory progress.","AI output is about 118%. Rivals act sooner; repeated peace deals cost more."];
 let pick=G?.civ||"china",opts={mode:G?.mode??1,type:G?.type||"heartland",size:G?.size||"standard",speed:G?.speed||"epic",ai:G?.ai||4,startStyle:"founding"};
 let portraits=id=>'<span class="lvPortrait" style="'+launcherPortrait(id)+'"></span>';
 let group=(name,label,choices)=>`<div class="lvGroup"><label>${label}</label><div id="lv-${name}">${choices.map(([val,text])=>`<button data-config="${name}" data-val="${val}" aria-pressed="${val===opts[name]}">${text}</button>`).join("")}</div></div>`;
 lobby.hidden=false;lobby.innerHTML=`<div class="lvBody">
 <div class="lvHead"><div class="lvMark"><span class="lvSeal" aria-hidden="true"><svg viewBox="0 0 76 76" width="64" height="64" stroke="currentColor" fill="none"><circle cx="38" cy="38" r="32"/><circle cx="38" cy="38" r="29" stroke-dasharray="1 3.556" stroke-width="3"/><circle cx="38" cy="38" r="25"/><path d="M38 0v76M0 38h76M13 13l50 50M63 13 13 63" stroke-opacity=".42"/><path d="M38 6 53 52 38 42 23 52Z" fill="#d3994b"/><path d="M38 6v36L23 52Z" fill="#f6dc9f"/><path d="M23 55q4-2 8 0t8 0 8 0 8 0M31 60h15" stroke-width="1.5" stroke="#93d4c4"/></svg></span><div><strong>Civilization VI Offline <em>v1.0</em></strong><small>OFFLINE STRATEGY　 /　UNOFFICIAL PROJECT</small></div></div>
 <div class="lvTools">${cfg.saveLabel?`<button id="lvResume">Continue · ${cfg.saveLabel}</button>`:""}<button id="lvImport">Import save</button></div></div>
 <div class="lvColumns"><div class="lvRail lvPick">
 <div class="lvLine"><h2><i>Ⅰ</i>Choose a civilization</h2><button id="lvRandom">Random</button></div>
 <div class="lvCards">${CIV.list.map(a=>`<button data-leader="${a.id}" style="--main:${a.color};--hi:${a.accent}">${portraits(a.id)}<span><b>${a.name}</b><small>${a.displayLeader}</small></span></button>`).join("")}</div>
 </div>
 <div class="lvFeature" id="lvActive" aria-live="polite"></div>
 <div class="lvRail lvWorld">
 <h2><i>Ⅱ</i>World settings</h2>
 ${group("type","Terrain",[["heartland","Heartland"],["coast","Coast"],["rift","Rift"],["continents","Continents"],["islands","Islands"]])}
 ${group("size","Map size",[["small","Small 23×17"],["standard","Standard 31×21"],["large","Large 45×31"],["huge","Huge 57×39"]])}
 <div id="lvAI"></div>
 ${group("startStyle","Starting position",[["founding","Settler"],["developed","Capital founded"]])}
 <p id="lvOpening"></p>
 ${group("mode","Difficulty",[[0,"Easy"],[1,"Standard"],[2,"Hard"]])}
 <p id="lvDifficulty"></p>
 ${group("speed","Game speed",[["quick","Online · 250 turns"],["epic","Standard · 500 turns"]])}
 <p id="lvSpeed"></p>
 <div class="lvSeed"><label for="lvSeed">Map seed</label><input id="lvSeed" type="number" min="0" max="4294967295" placeholder="Blank for random"><button id="lvRoll">Roll</button></div>
 <button id="lvPlay">Start game　›</button>
 <div id="lvConfirm" hidden><p>A new game replaces your auto-save. Export your current game first if you want to keep it.</p><div class="row grow"><button id="lvNo">Cancel</button><button id="lvYes" class="hot">Start new game</button></div></div>
 <p id="lvError" role="status"></p></div></div>
 <div class="lvFoot"><span>Single-player　/　Local auto-save</span><span>12 civilizations　/　3 paths to victory　/　Up to 8 civilizations per game</span></div></div>`;
 function repaint(){
   const a=CIV.get(pick);
   $("lvActive").innerHTML=a?`<div class="lvDisk" style="--main:${a.color};--hi:${a.accent}">${portraits(a.id)}</div>
   <div class="lvLead"><small>${a.name}　·　${a.capital}</small><h2>${a.displayLeader}</h2><div>${a.tags.join("　/　")}</div></div>
   <div class="lvFact"><h3>◆　${a.trait}</h3><p>${a.desc}</p></div><div class="lvFact"><h3>◇　${a.unique}</h3><p>${a.effect}</p></div><div class="lvTip">${a.tip}</div>`:`<div class="lvUnknown">?</div><h2>Random</h2><p>The map seed chooses one of twelve civilizations at the start. Each civilization appears only once.</p>`;
   lobby.querySelectorAll("[data-leader]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.leader===pick));
   $("lvRandom").setAttribute("aria-pressed",!pick);
   $("lvAI").innerHTML=group("ai","Hidden rivals · "+(opts.ai+1)+" civilizations in total",Array.from({length:gridSpec(opts.size)[3]-gridSpec(opts.size)[2]+1},(_,j)=>{const n=gridSpec(opts.size)[2]+j-1;return [n,n+" AI"]}));
   lobby.querySelectorAll("[data-config]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.val==opts[b.dataset.config]));
   $("lvOpening").textContent=opts.startStyle==="founding"?"Start with a Settler and a melee unit. Choose where to found your capital.":"Start with a capital, Scout, Settler and Builder.";$("lvDifficulty").textContent=modeHelp[opts.mode];$("lvSpeed").textContent=opts.speed==="quick"?"Solo with faster research. Score decides the game on turn 250.":"Solo with standard research. Score decides the game on turn 500.";
   $("lvPlay").textContent="Start · "+(a?.name||"Random")+"　›";
   $("lvConfirm").hidden=true;$("lvPlay").hidden=false;$("lvError").textContent=""
 }
 repaint();lobby.scrollTop=0;
 lobby.onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  const {leader,config,val}=b.dataset;
  if(leader||b.id==="lvRandom"){pick=leader||"";return repaint()}
  if(config){opts[config]=["ai","mode"].includes(config)?Number(val):val;if(config==="size")opts.ai=gridSpec(val)[2]-1+Number(val!=="small");return repaint()}
  switch(b.id){
   case "lvResume":return cfg.resume();
   case "lvImport":return cfg.importSave();
   case "lvRoll":$("lvSeed").value=Math.floor(Math.random()*4294967296);return;
   case "lvNo":return repaint();
   case "lvPlay":
    if(cfg.saveLabel){$("lvConfirm").hidden=false;$("lvPlay").hidden=true;return}
   case "lvYes":{
    const n=$("lvSeed"),seed=n.value===""?Math.floor(Math.random()*4294967296):Number(n.value);
    if(!n.checkValidity()||!Number.isInteger(seed)||seed<0||seed>4294967295){$("lvError").textContent="Enter a whole number from 0 to 4294967295.";return}
    cfg.start({...opts,seed,civ:pick});return
   }
  }
 }
}
