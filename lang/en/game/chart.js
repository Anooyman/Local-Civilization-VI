
// 地图视图。游戏逻辑只使用格号，缩放和平移不影响存档。
const $=id=>document.getElementById(id), map=$("map"), ctx=map.getContext("2d"), mini=$("mini"), modal=$("modal");
const A=86.60254, px=i=>A*(X(i)+(Y(i)%2)/2+.5), py=i=>Y(i)*75+62;
let MW,MH;
let vw,vh,zoom=1,cx,cy,selected=-1,selId=-1,hover=-1,moves=null,drag=null,tm=null,cache,cacheFog;
const picked=()=>G.units.find(u=>u.id===selId&&u.f===0);

const scene=document.getElementById("terrain3d"), chart=document.getElementById("chart");
const motionPreference=window.matchMedia?.("(prefers-reduced-motion: reduce)");
let motionMode=motionPreference?.matches?"reduced":"normal",terrainNames=false,paintStyle="natural";
const paletteKey="hex-civilizations-style";
const artStyles={
 natural:["Natural","Ridges, foliage and shoreline"],
 ink:["Ink","Paper grain and fine lines"],
 mini:["Diorama","Bright tiles and miniatures"],
 classic:["Chart","Deep blue seas and gold edges"]
};
const artKeys=Object.keys(artStyles),styleButton=$("stylePicker"),styleDeck=$("styleDeck");
const nextStyle=()=>artKeys[(artKeys.indexOf(paintStyle)+1)%artKeys.length];
try{const pref=localStorage.getItem(paletteKey);if(artKeys.includes(pref))paintStyle=pref}catch{}
function dismissPalette(){
 if(!styleDeck||styleDeck.hidden)return;
 styleDeck.hidden=true;styleButton.setAttribute("aria-expanded","false")
}
function syncTabletop(mode){
 const button=document.querySelector('[data-act="mapTheme"]');
 const current=mode==="3d"?paintStyle:"flat";
 if(chart.dataset.palette===current&&button?.dataset.style===current)return;
 chart.dataset.palette=current;
 if(!button)return;
 button.dataset.style=current;
 button.disabled=current==="flat";
 button.textContent=button.disabled?"Flat":artStyles[current][0];
 button.title=button.disabled?"Switch to 3D to choose a map style":"Switch to "+artStyles[nextStyle()][0]+" (M) · Use ▾ for all styles";
 button.setAttribute("aria-label",button.textContent+" · "+button.title);
 if(styleButton){
  styleButton.disabled=button.disabled;
  styleButton.title=button.disabled?button.title:"Choose map style";
  if(button.disabled)dismissPalette();
  for(const b of styleDeck.querySelectorAll("button[data-style-choice]"))b.setAttribute("aria-pressed",String(b.dataset.styleChoice===current))
 }
}
function toggleTabletop(key=nextStyle()){
 dismissPalette();
 if(mapMode()!=="3d"||!terrain?.setStyle)return toast("Switch to 3D to choose a map style.");
 if(!artKeys.includes(key)||paintStyle===key)return;
 terrain.finishMotion?.();
 terrain.setStyle(key);paintStyle=key;
 try{localStorage.setItem(paletteKey,paintStyle)}catch{}
 syncTabletop("3d");frame()
}
if(styleButton&&styleDeck){
 styleDeck.innerHTML='<header><strong>Map style</strong><small>Press M to cycle</small></header>'+artKeys.map(k=>
  '<button data-style-choice="'+k+'" aria-pressed="'+(paintStyle===k)+'"><i aria-hidden="true"></i><span>'+artStyles[k][0]+'<small>'+artStyles[k][1]+'</small></span></button>'
 ).join("");
 styleButton.onclick=()=>{
   if(!styleDeck.hidden)return dismissPalette();
   const r=$("tools").getBoundingClientRect();
   styleDeck.hidden=false;
   styleDeck.style.left=Math.max(6,Math.min(r.left,innerWidth-styleDeck.offsetWidth-6))+"px";
   styleDeck.style.top=Math.max(6,Math.min(r.top-styleDeck.offsetHeight-6,innerHeight-styleDeck.offsetHeight-6))+"px";
   styleButton.setAttribute("aria-expanded","true");
   styleDeck.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
 };
 styleDeck.onclick=e=>{let b=e.target.closest("[data-style-choice]");if(b)toggleTabletop(b.dataset.styleChoice)};
 const away=e=>{if(!styleDeck.hidden&&!styleDeck.contains(e.target)&&!styleButton.contains(e.target))dismissPalette()};
 document.addEventListener("pointerdown",away,true);document.addEventListener("focusin",away,true);
 window.addEventListener("resize",dismissPalette);
 window.addEventListener("keydown",e=>{
   if(styleDeck.hidden)return;
   if(e.key==="Escape"){dismissPalette();styleButton.focus({preventScroll:true})}
   else if(e.key==="m"&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat)toggleTabletop();
   else if(/^Arrow(Up|Down|Left|Right)$/.test(e.key)){
    const step=e.key==="ArrowUp"||e.key==="ArrowLeft"?-1:1;
    const index=artKeys.indexOf(document.activeElement?.dataset?.styleChoice);
    styleDeck.querySelectorAll("button")[(index+step+artKeys.length)%artKeys.length].focus();
   }else return;
   e.preventDefault();e.stopImmediatePropagation()
 },true)
}
function toggleTerrainNames(){
 terrainNames=!terrainNames;
 const btn=document.querySelector('[data-act="terrainNames"]');
 btn.setAttribute("aria-pressed",String(terrainNames));
 btn.title=(terrainNames?"Hide ":"Show ")+"terrain labels (L)";frame()
}
function mapFeature(t){
 const label=t.stone?"":featureLabel(t);
 return label|| (t.floodplain?"Floodplains":"")
}
// Cartographic overlays use the same observed sites in both renderers.
// The widget reads live village / improvement state only inside current sight.
function chartGood(i){return Resource14.visible(i,0)}
function mapYield14(i){return harvest(i,Intel.site(i)?.imp||"",undefined,holding(i),0)}
function chartShape(c,points,color,stroke,width=1){
 c.beginPath();for(const [a,b] of points)c.lineTo(a,b);
 c.closePath();c.fillStyle=color;c.fill();
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function resourceDot(c,x,y,k,improved,scale=1,live=true){
 ResourceUI14.draw(c,x,y,k,improved,scale,live)
}
function drawVillageBeacon(c,x,y,s,live){
 c.save();c.translate(x,y);c.scale(s,s);c.lineJoin="round";
 const edge=live?"#fff1a6":"#d7d3c4",body=live?"#ecaf3e":"#81888a",ink=live?"#432310":"#24313a";
 c.shadowColor="#0c1725b0";c.shadowBlur=5;c.shadowOffsetY=2;
 chartShape(c,[[0,-16],[15,-5],[10,12],[-10,12],[-15,-5]],body,ink,4);
 c.shadowBlur=c.shadowOffsetY=0;
 chartShape(c,[[0,-16],[15,-5],[10,12],[-10,12],[-15,-5]],body,edge,2);
 chartShape(c,[[-10,7],[0,-8],[10,7],[3,7],[0,0],[-3,7]],ink);
 c.strokeStyle=ink;c.lineWidth=1.7;c.beginPath();c.moveTo(-3,-10);c.lineTo(1,-5);c.moveTo(3,-10);c.lineTo(-1,-5);c.stroke();
 if(!live){oval(c,9,-8,6,6,"#24313a",edge,1.2);c.strokeStyle=edge;c.lineWidth=1.3;c.beginPath();c.moveTo(9,-12);c.lineTo(9,-8);c.lineTo(12,-7);c.stroke()}
 c.restore()
}
function villageTitle(site,live){
 return live?"Tribal Village":"Village · T"+site.turn
}
function villageAction(site,live){
 return !live?"Last seen on turn "+site.turn+". Scout again to check.":G.end?"Unvisited village":"Move here for +22 Gold / +9 Science"
}
function villageTooltip(c,x,y,i){
 const site=Intel.site(i);if(site?.s!=="ruin")return;
 const live=Intel.visible(i),title=live?villageTitle(site,true):"Village record",action=villageAction(site,live);
 c.save();c.font="bold 11px sans-serif";
 const w=Math.min(vw-12,Math.max(c.measureText(action).width+28,145));
 const bounds=map.getBoundingClientRect(),half=w/2,align=a=>Math.min(vw-6-half,Math.max(6+half,a));
 // Prefer a short vertical offset. If a dock covers that spot, tuck the
 // label against its nearest edge rather than clipping the reward text.
 const docks=["panel","h7Tracker","h7Task","tide-order-panel","tools","atlas"]
   .map(id=>$(id)?.getBoundingClientRect()).filter(b=>b?.width&&b.height);
 let xx=align(x),yy=Math.max(28,Math.min(vh-31,y>76?y-52:y+49)),best=Infinity;
 for(const cy of [y-52,y+52]){
   if(cy<26||cy>vh-26)continue;
   let ax=align(x);
   for(const b of docks){
     if(cy+24<b.top-bounds.top||cy-24>b.bottom-bounds.top)continue;
     const l=b.left-bounds.left-7,r=b.right-bounds.left+7;
     if(ax+half>l&&ax-half<r)ax=align(Math.abs(ax-l)<Math.abs(ax-r)?l-half:r+half)
   }
   if(Math.abs(ax-x)<best){best=Math.abs(ax-x);xx=ax;yy=cy}
 }
 c.shadowColor="#111823bb";c.shadowBlur=6;c.shadowOffsetY=2;
 rect(c,xx-w/2,yy-21,w,42,7,"#112c38f7",live?"#eac57a":"#9facb1");
 c.shadowBlur=c.shadowOffsetY=0;words(c,xx,yy-8,title,live?"#ffdb8a":"#ddd9cf",12);
 words(c,xx,yy+8,action,"#f2f4eb",11);c.restore()
}
// 2D and 3D consume the same committed trace. Never derive a path from
// the current cursor, future orders, or territory outside both sightings.
const flatMotion=window.TerrainMotion?.create({
 size:()=>G.map.length,visible:i=>visible.has(i)||G.end,
 exists:u=>G.units.some(v=>v.id===u.id&&v.f===u.f&&(!v.f||visible.has(v.i)||G.end)),
 reduce:()=>motionPreference?.matches,
 locate:(u,i)=>({tile:i,x:px(i)/50,z:py(i)/50,scale:1,wet:G.map[i].type==="sea",
   rough:["hill","forest"].includes(G.map[i].type)||G.map[i].feature==="rainforest",
   yaw:flatMotion?.facing(u.id)??.24})
});
function chartMotion(e){
 if(document.hidden)return false;
 if(mapMode()==="3d")return terrain?.enqueue?.(e);
 const accepted=flatMotion?.put({...e,visible:new Set(e.visible||visible)});
 if(accepted)requestFrame();
 return accepted
}
function movingOnChart(){return mapMode()==="3d"?!!terrain?.moving?.():!!flatMotion?.active()}
function stopChartMotion(){
 flatMotion?.clear();
 if(terrain?.moving?.())terrain.finishMotion?.();
 requestFrame()
}
function syncMotionMode(){
 flatMotion?.set(motionMode);terrain?.setMotion?.(motionMode);
 const b=document.querySelector('[data-act="motion"]');
 if(!b)return;
 b.textContent=({normal:"1×",fast:"»",reduced:"Min",off:"Off"})[motionMode];
 const name=({normal:"Normal",fast:"Fast",reduced:"Reduced (arrival only)",off:"Off"})[motionMode];
 b.title="Movement: "+name+" · "+(motionPreference?.matches?"System prefers reduced motion: reduced or off":"Normal / fast / reduced / off")+" · Esc to skip";
 b.setAttribute("aria-label",b.title)
}
function cycleMotion(){
 motionMode=motionPreference?.matches?(motionMode==="off"?"reduced":"off"):
    ({normal:"fast",fast:"reduced",reduced:"off",off:"normal"})[motionMode];
 syncMotionMode();requestFrame()
}
motionPreference?.addEventListener?.("change",()=>{
 if(motionMode!=="off")motionMode=motionPreference.matches?"reduced":"normal";
 syncMotionMode();requestFrame()
});
document.addEventListener("visibilitychange",()=>{
 if(document.hidden&&movingOnChart())stopChartMotion()
});
let terrain=null,prefer3D=!new URLSearchParams(location.search).has("fallback")&&new URLSearchParams(location.search).get("view")!=="2d";
let yieldLens=false,mapGrid=false,renderFault="",hitBoxes=[],sched=false;
const mapMode=()=>prefer3D&&terrain?"3d":"2d";
function use3D(){
 if(!prefer3D)return false;
 if(!terrain)try{
   terrain=window.Terrain3D?.create(scene)||null;
   if(!terrain)renderFault="WebGL unavailable";else terrain.setStyle?.(paintStyle);
 }catch(e){console.warn("3D initialization:",e);renderFault="WebGL unavailable"}
 return !!terrain
}
function recordedCam(){
 let s=mapMode()==="3d"?terrain.state():null;
 if(s){cx=s.cx;cy=s.cy;zoom=s.zoom}
}
function toggleMap(){
 if(movingOnChart())stopChartMotion();
 prefer3D=mapMode()!=="3d";
 const tile=selected;
 if(prefer3D&&!use3D()){toast("Your browser cannot start 3D. Keeping the 2D map.");return}
 buildAtlas();resize();focus(tile<0?cap[0]:tile,true);update()
}
function rotateChart(n){
 if(mapMode()!=="3d"){toast("The flat map cannot rotate. Switch to 3D to rotate.");return}
 terrain.rotate(n);recordedCam();frame()
}
function tiltChart(){
 if(mapMode()!=="3d")return;
 // 朝向不变，三档便于看山脉立体感、平衡信息与作战规划。
 let current=terrain.state().tilt;
 const next=current<44?53:current<57?68:40;
 terrain.tilt(next-current);recordedCam();frame()
}
function projectTile(i,z=0){
 if(mapMode()==="3d")return terrain.screen(i,z);
 return [vw/2+(px(i)-cx)*zoom,vh/2+(py(i)-cy)*zoom,zoom,0]
}
function plaque(c,x,y,k,p,q,fg="#ffecc6",bg="#202c28f0",edge="#e0c378",sz=12){
 let font='600 '+sz+'px "PingFang SC","Microsoft Yahei",sans-serif';
 c.font=font;let ww=Math.min(208,Math.max(sz*1.6,c.measureText(k).width+14));
 c.shadowColor="#020a10a0";c.shadowBlur=6;c.shadowOffsetY=2;
 rect(c,x-ww/2,y-sz*.7,ww,sz*1.4,4,bg,edge);
 c.shadowBlur=0;c.shadowOffsetY=0;words(c,x,y,k,fg,sz);
 if(p>=0&&q>0){
   const hp=Math.max(0,Math.min(1,p/q)),yy=y+sz*.75;
   rect(c,x-ww/2,yy,ww,4,2,"#152325");
   if(hp>0)rect(c,x-ww/2,yy,ww*hp,4,2,hp>.45?"#a8c976":"#df785d");
 }
 return {x:x-ww/2,y:y-sz*.7,w:ww,h:sz*1.45}
}
// 候选点只放一个小屋。名称跟随悬停，避免满屏标签压住地形。
function homeMark(c,x,y,scale,prime=false){
 c.save();c.translate(x,y);const z=Math.min(1.12,Math.max(.79,scale));c.scale(z,z);
 const ink=prime?"#ffdf8f":"#ccf9df";
 c.shadowColor="#142a32b8";c.shadowBlur=3;c.shadowOffsetY=1;
 oval(c,0,0,7.4,7.4,"#123c38da",ink,1);
 c.shadowBlur=0;c.shadowOffsetY=0;
 c.beginPath();c.moveTo(-4.9,-.4);c.lineTo(0,-4.9);c.lineTo(4.9,-.4);c.lineTo(3.3,-.4);c.lineTo(3.3,3.5);c.lineTo(.9,3.5);
 c.lineTo(.9,.5);c.lineTo(-.9,.5);c.lineTo(-.9,3.5);c.lineTo(-3.3,3.5);c.lineTo(-3.3,-.4);c.closePath();c.fillStyle=ink;c.fill();c.restore()
}
const unitChar={builder:"B",settler:"S",scout:"Sc",guard:"W",heavy:"Sw",bow:"A",spear:"Sp",horse:"H",siege:"Ct",galley:"G",caravan:"T"};
function frame3(){
 const u=picked(),target=new Set();
 if(u&&u.mp&&!civilian(u)&&!G.end)for(let i of near(u.i,firingRange(u)))if(canAttack(u,i))target.add(i);
 const townsHere=new Map(G.cities.map(v=>[v.i,v])),unitsHere=new Map(G.units.map(v=>[v.i,v]));
 const districtHere=new Map(G.cities.flatMap(t=>t.ds.map(d=>[d.i,{c:t,k:d.k,tier:d.tier,building:false}]).concat(zoned(t.q)&&t.site>=0?[[t.site,{c:t,k:t.q,tier:0,building:true}]]:[])));
 const layers={u,target,townsHere,unitsHere,districtHere};
 terrain.draw({G,visible,selected,hover,moves,unit:u,survey,targets:target,FA,holding,city:i=>townsHere.get(i),at:i=>unitsHere.get(i),zoneAt:i=>districtHere.get(i),cap,Wonders,grid:mapGrid,onMotionFrame:()=>frame3Overlay(layers)});
 recordedCam();frame3Overlay(layers);overview()
}
function frame3Overlay({u,target,townsHere,unitsHere,districtHere}){
 if(inLobby||mapMode()!=="3d")return;
 const c=ctx;c.clearRect(0,0,vw,vh);hitBoxes=[];
 const points=[],annotations=[];let focusVillage;
 for(let i of cells){
   let a=projectTile(i);
   if(a&&a[0]>=-80&&a[0]<vw+80&&a[1]>=-95&&a[1]<vh+95)points.push([i,a])
 }
 points.sort((a,b)=>b[1][3]-a[1][3]);
 const add=(i,rect)=>hitBoxes.push({i,...rect});
 for(let [i,[x,y,s]] of points){
   const known=G.seen[i]||G.end,lit=visible.has(i)||G.end,t=G.map[i],ct=lit&&townsHere.get(i),v=lit&&unitsHere.get(i),d=lit&&districtHere.get(i);
   const memo=known&&!lit&&Intel.city(i),site=known&&Intel.site(i);
   const feature=known&&!d&&!v&&!ct&&mapFeature(t);
   if(feature&&s>.49&&!survey?.ids.includes(i)&&(survey||terrainNames||i===hover||i===selected))
     annotations.push([0,i,x,y+(yieldLens?-24:23)*s,feature,-1,1,"#ffefce","#173943e0","#aed2bc70",Math.max(9,Math.min(11,11*s))]);
   if(memo)annotations.push([1,i,x,y,"◷ "+(globalThis.HexNames?.city?.(memo.name)??memo.name),-1,1,"#e1cfaa","#323b3ad9","#b6a991",Math.max(9,Math.min(12,s*11))]);
   if(survey?.mode==="land"&&dist(survey.c.i,i)<=3&&G.seen[i]&&!city(i)){
      const own=holding(i)===survey.c;
      if(survey.ids.includes(i))add(i,plaque(c,x,y-12*s,landPrice(survey.c,i)+"g",-1,1,"#342810","#f4d379","#fdebb1",Math.max(10,Math.min(13,12*s))));
      else if(own&&s>.60)plaque(c,x,y-12*s,"R"+dist(survey.c.i,i),-1,1,"#d1fff0","#2d554a","",9);
   }
   if(survey&&survey.mode!=="land"&&ZONES[survey.k]&&survey.ids.includes(i)){
      const value=zoneBadge(survey.c,survey.k,i),l=Math.max(11,Math.min(14,14*s));
      add(i,plaque(c,x,y-19*s,value,-1,1,"#2a2b11","#f4d379","#fdebb1",l))
   }
   if(u?.type==="settler"&&u.i!==i&&moves?.costs[i]<=u.mp&&settlementCandidate(i)){
     if(i===hover)plaque(c,x,y+10*s,"City site",-1,1,"#d5ffe6","#113935e8","#91d9ad",11);
     else if(s>.38)homeMark(c,x,y+8*s,s,G.starts[u.f]?.site===i)
   }
   if(yieldLens&&lit&&s>.37&&Intel.canReportYield(i)&&!v&&!ct&&(!t.s||t.s==="ruin")){
      const tt=mapYield14(i),amt=tt.map((a,j)=>[a,["F","P","S","G","C","✦"][j]]).filter(([a])=>a>0);
      if(amt.length){c.textAlign="center";let w=18*amt.length;for(let j=0;j<amt.length;j++){
        let dx=x+(j+.5)*18-w/2;rect(c,dx-8,y+9,16,15,4,["#3b6338","#7a4d2a","#315281","#71642e","#633985","#635d49"][["F","P","S","G","C","✦"].indexOf(amt[j][1])]);
        words(c,dx,y+16,amt[j][1]+amt[j][0],"#fff4cf",9)
      }}
   }
   const resource=known&&chartGood(i);
   if(resource&&s>.34){
     const [rx,ry]=terrain.resourceScreen?.(i)||[x-21*s,y-11*s];
     const size=Math.max(.61,Math.min(1.07,s+.15));
     resourceDot(c,rx,ry,resource,ResourceUI14.matches(resource,site),size,lit);
     add(i,{x:rx-10*size,y:ry-10*size,w:20*size,h:20*size})
   }
   if(site?.s==="ruin"){
     const size=Math.max(.48,Math.min(1.04,s+.12)),by=y-(yieldLens?9:5)*size;
     drawVillageBeacon(c,x,by,size,lit);
     add(i,{x:x-14*size,y:by-15*size,w:28*size,h:27*size});
     if(i===hover||i===selected&&hover<0)focusVillage=[x,by,i];
     else if(s>.62&&!yieldLens&&!survey)annotations.push([1.75,i,x,by+22*size,villageTitle(site,lit),-1,1,lit?"#ffdc90":"#ced4d1","#152f36e9",lit?"#d5a452":"#91aaa6",10])
   }
   if(target.has(i))plaque(c,x,y+3,"▼",-1,1,"#ffdfb4","#933b26","#f2aa6d",12);
   if(d&&!v&&s>.69){
     const n=Intel.met(d.c.f)?CIV.name(d.c.f,d.k):ZONES[d.k][0];
     annotations.push([1,i,x,y+24*s,d.building?"Building: "+n:n,-1,1,Intel.met(d.c.f)?FA[d.c.f].light:"#ecd598","#292e28e5","",Math.max(9,Math.min(12,10*s))])
   }
   if(ct){let a=projectTile(i,.66)||[x,y],dy=v?5*s:-1;
     const name=(cap.includes(i)?"◇ ":"")+(globalThis.HexNames?.city?.(ct.name)??ct.name)+" · "+ct.pop;
     annotations.push([4,i,a[0],a[1]-11*s+dy,name,ct.hp,maxcity(ct),"#fff5d8",FA[ct.f].color+"f0",FA[ct.f].light,Math.max(10,Math.min(14,12*s))])}
 }
 for(const v of unitsHere.values()){
   if(!(visible.has(v.i)||G.end))continue;
   const a=terrain.unitScreen(v,(v.type==="galley"||G.map[v.i].type==="sea") ? .83 : v.type==="horse" ? .75 : .54);
   if(!a||!(a[2]>.40||v.id===selId))continue;
   const color=FA[v.f].light,name=v.f===0&&v.id===selId?unitName(v):unitChar[v.type]||"U";
   annotations.push([v.id===selId?3:2,v.i,a[0],a[1]-Math.min(14,8*a[2]),name,v.hp,maxhp(v),color,"#222f30ef",v.id===selId?"#fff3a9":color,v.id===selId?11:9])
 }
 window.TidalOrders?.paint(c);
 annotations.sort((a,b)=>b[0]-a[0]);
 for(const [importance,i,x,y,title,hp,max,color,bg,edge,sz] of annotations){
   c.font='600 '+sz+'px "PingFang SC","Microsoft Yahei",sans-serif';
   const w=Math.min(208,Math.max(sz*1.6,c.measureText(title).width+14)),h=sz*1.4+4;
   const overlap=(x,y)=>hitBoxes.some(b=>x-w/2<b.x+b.w&&x+w/2>b.x&&y-h/2<b.y+b.h+2&&y+h/2>b.y-1);
   const opts=importance===2||importance===3?[[x,y],[x+24,y],[x-24,y],[x+29,y+12],[x-29,y+12],[x,y+20]]:[[x,y],[x,y-18],[x+w*.64,y-9],[x-w*.64,y-9],[x,y+18],[x,y+31]];
   const p=opts.find(([u,v])=>!overlap(u,v));
   if(importance===2&&p){
     const [a,b]=p,r=7.6;
     oval(c,a,b,r,r,"#263936ed",color,1.1);words(c,a,b,title,"#f8ecd5",10);
     if(hp<max){rect(c,a-r,b+r+1,r*2,2,1,"#303a31");if(hp>0)rect(c,a-r,b+r+1,r*2*hp/max,2,1,"#ddb16d")}
     add(i,{x:a-11,y:b-11,w:22,h:23})
   }else if(p||importance>2)add(i,plaque(c,p?p[0]:x,p?p[1]:y,title,hp,max,color,bg,edge,sz))
 }
 if(focusVillage)villageTooltip(c,...focusVillage)
}
function frame(){
 if(!G)return;
 if(mapMode()==="3d"){
   try{frame3();return}catch(e){
     console.warn("3D rendering:",e);renderFault="3D rendering failed. Switched to 2D.";
     prefer3D=false;buildAtlas();recordedCam();frameFlat();return
   }
 }
 frameFlat()
}
function requestFrame(){
 if(!sched){sched=true;requestAnimationFrame(()=>{sched=false;frame()})}
}

function buildAtlas(){
 flatMotion?.reset();
 MW=A*(W+.5);MH=H*75+50;
 hitBoxes=[];const mode=use3D()?"3d":"2d";chart.dataset.view=mode;syncTabletop(mode);
 if(scene)scene.hidden=mode!=="3d";
 const viewBtn=document.querySelector('[data-act="mapStyle"]');if(viewBtn){viewBtn.textContent=mode==="3d"?"3D":"2D";viewBtn.title=renderFault||"Toggle 3D / 2D map"}
 if(mode==="3d"){terrain.setWorld({W,H,tiles:G.map,seed:G.seed});syncMotionMode();cache=cacheFog=null;return}
 syncMotionMode();
 cache=document.createElement("canvas");cacheFog=document.createElement("canvas");
 for(let layer of [cache,cacheFog]){
   layer.width=Math.ceil(MW)+2;layer.height=MH;
   const c=layer.getContext("2d");for(let i of cells){
     c.save();c.translate(px(i),py(i));c.scale(1.007,1.007);
     ART.tile(c,layer===cacheFog?"fog":G.map[i].type,G.seed+i*9629);c.restore()
   }
 }
}
function hex(c,r=50){
 c.beginPath();for(let n=0;n<6;n++){let q=n*Math.PI/3;c.lineTo(Math.sin(q)*r,-Math.cos(q)*r)}c.closePath()
}
function oval(c,x,y,r,s,fill,edge="",w=1){
 c.beginPath();c.ellipse(x,y,r,s,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
 if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
}
function rect(c,x,y,w,h,r,fill,line){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
 if(line){c.lineWidth=1.5;c.strokeStyle=line;c.stroke()}
}
function words(c,x,y,t,cl,size){
 c.fillStyle=cl;c.textAlign="center";c.textBaseline="middle";
 c.font='bold '+size+'px "Microsoft Yahei","PingFang SC","Noto Sans CJK SC",sans-serif';c.fillText(t,x,y)
}
function medallion(c,u,cityHere){
 if(["scout","settler","builder","guard","heavy"].includes(u.type)){ART.drawUnit(c,u,cityHere,u.id===selId);return}
 const a=FA[u.f],y=cityHere?3:-2;oval(c,0,y,15,15,"#263744",a.light,2.1);words(c,0,y,unitChar[u.type]||"U",a.light,15)
}
function label(c,town){ART.drawLabel(c,town)}
function edgePaint(c,i){
 let owner=holding(i)||city(i);if(!owner)return;
 for(let j of adj[i]){
   let other=Intel.visible(j)&&(holding(j)||city(j));if(other?.f===owner.f)continue;
   let dx=px(j)-px(i),dy=py(j)-py(i),a=dx*.47,b=dy*.47;
   c.beginPath();c.moveTo(a-.29*dy,b+.29*dx);c.lineTo(a+.29*dy,b-.29*dx);
   c.strokeStyle="#16313b7a";c.lineWidth=4;c.stroke();
   c.strokeStyle=Intel.met(owner.f)?FA[owner.f].light:"#cfc0a4";c.lineWidth=2;c.stroke()
 }
}
function clampCam(){
 const d=Math.min(MW/2,vw/zoom*.40),e=Math.min(MH/2,vh/zoom*.42);
 cx=Math.max(d,Math.min(MW-d,cx));cy=Math.max(e,Math.min(MH-e,cy))
}
function paintFlatMotion(c,poses){
 for(const a of poses.values()){
   const u=a.u,amp=a.amplitude||0,turn=a.roll||0,phase=(a.phase||0)*Math.PI*2;
   if(a.scale<.04||u.f&&!(visible.has(a.tile)||G.end))continue;
   c.save();c.translate(a.x*50,a.z*50);c.scale(a.scale,a.scale);
   if(a.walk&&amp>.06){
     c.save();c.rotate(-a.yaw);c.globalAlpha=.82*amp;
     for(const side of [-1,1]){
       c.beginPath();c.moveTo(side*6,-8);c.quadraticCurveTo(side*8,-16,side*(a.wet?21:12),-28);
       c.strokeStyle=a.wet?"#d3fff5":"#fff0b6";c.lineWidth=a.wet?2.9:1.8;c.stroke();
       if(!a.wet)for(let j=0;j<3;j++){
         const k=(j/3+a.traveled*1.4+(side<0?.125:0))%1;
         oval(c,side*(5+5*k),-7-20*k,2.5*(1-k),2.7*(1-k),"#eed39b")
       }
     }
     c.restore()
   }
   if(a.settle>0&&!u.f)oval(c,0,0,23,23,"transparent","#fff3b6",3*Math.sin(a.settle*Math.PI));
   c.translate(0,-Math.abs(Math.sin(phase))*amp*(a.gait==="gallop"?4:2));c.rotate(.10*turn+.055*amp*Math.sin(phase));
   medallion(c,u,!!city(a.tile));c.restore()
 }
}
function frameFlat(){
 if(!G||!cache)return;clampCam();const c=ctx,u=picked(),post=[];let focusVillage;
 const movingPoses=flatMotion?.sample()?.poses||new Map();
 c.clearRect(0,0,vw,vh);c.save();c.translate(vw/2,vh/2);c.scale(zoom,zoom);c.translate(-cx,-cy);
 c.lineJoin="round";c.drawImage(cacheFog,0,0);
 const show=cells.filter(i=>Math.abs(px(i)-cx)<vw/zoom/2+65&&Math.abs(py(i)-cy)<vh/zoom/2+78);
 for(let i of show)if(G.seen[i]||G.end){
   c.save();c.translate(px(i),py(i));hex(c,50.4);c.clip();c.drawImage(cache,px(i)-44,py(i)-51,88,102,-44,-51,88,102);c.restore()
 }
 for(let i of show){
   const t=G.map[i],known=G.seen[i]||G.end,lit=visible.has(i)||G.end,site=Intel.site(i),ct=lit&&city(i),v=lit&&at(i);
   c.save();c.translate(px(i),py(i));
   if(known&&t.type==='sea')ART.shore(c,i,G,adj,px,py);
   if(known&&t.river)TIDAL_MAP.drawRiver(c,i,G,px,py);
   const az=lit&&zoneAt(i);
   if(lit&&Wonders.draw(c,i)){}else if(az){
     const who=Intel.met(az.c.f);districtArt(c,az.k,who?FA[az.c.f].color:"#807254",az.building);
     let tier=az.c.ds.find(d=>d.i===i)?.tier||0;for(let l=0;l<tier;l++)oval(c,17+l*7,-18,3.3,3.3,"#ffe982","#273945",1);
     if(!v&&zoom>.54){
       c.save();c.translate(0,27);const scl=Math.min(1,1/zoom);c.scale(scl,scl);
       plaque(c,0,0,az.building?"Building":who?CIV.name(az.c.f,az.k):ZONES[az.k][0],-1,1,ZONES[az.k][5],"#10272ce8",who?FA[az.c.f].light:"#d9b774",12);
       c.restore()
     }
   }else if(known&& !ct)ART.decor(c,t.type,G.seed+i*9629,site?.s,t.feature||(t.type==="sea"&&chartGood(i))||(t.floodplain?'floodplain':''));
   if(known&&!az&&!ct&&!v&&mapFeature(t)&&!survey?.ids.includes(i)&&zoom>.52){
     c.save();c.translate(0,yieldLens?-25:28);const q=Math.min(1.3,1/zoom);c.scale(q,q);
     if(terrainNames||survey||i===hover||i===selected)plaque(c,0,0,mapFeature(t),-1,1,"#f8edd6","#153d43db","#879c86",11);
     else if(!t.seaResource){
       const k=({rainforest:"R",geothermal:"G",reef:"C"})[t.feature]||(t.seaResource?"F":"P");
       oval(c,0,0,8,8,"#153d43db","#adc8a5",1);words(c,0,0,k,"#fff4d9",10)
     }
     c.restore()
   }

   if(lit&&site?.imp)ART.improve(c,site.imp);
   if(mapGrid){hex(c,49.8);c.lineWidth=.9;c.strokeStyle="#f1e7ce70";c.stroke()}
   if(yieldLens&&lit&&Intel.canReportYield(i)&&!ct&&!v&&!t.s){const v=mapYield14(i).map((a,j)=>a?["F","P","S","G","C","✦"][j]+a:"").filter(Boolean).join("  ");if(v)plaque(c,0,9,v,-1,1,"#fff4cf","#3c492fe8","",10)}
   if(lit)edgePaint(c,i);
   if(known&&!lit){hex(c);c.fillStyle="#0d273458";c.fill()}
   if(ct){ART.city(c,FA[ct.f].color,ct.pop,cap.includes(i));post.push(ct)}
   else if(!lit&&Intel.city(i))plaque(c,0,0,"◷ "+Intel.label(i),-1,1,"#e1cfaa","#323b3ad9","#b6a991",11);
   const reach=u&&i!==u.i&&moves&&moves.costs[i]<=u.mp&&!G.end;
   const target=lit&&u&&canAttack(u,i)&&!G.end;
   if(reach||target||i===selected||i===hover){
     hex(c,46);c.lineWidth=i===selected?4:target?3:2;
     c.strokeStyle=i===selected?"#fff0ab":target?"#ff5e48":reach?"#befff0":"#ffffffaa";
     c.fillStyle=target?"#ff3e293d":reach?"#1fffc61a":i===hover?"#ffffff1d":"#fff8ae21";
     c.fill();c.stroke();
     if(reach&&!t.s&&!ct&&u.type!=="settler")oval(c,0,3,5,5,"#f1fff0","#25796b",2)
   }
   if(reach&&u.type==="settler"&&settlementCandidate(i)){
     if(i===hover)plaque(c,0,0,"City site",-1,1,"#d5ffe6","#113935e8","#91d9ad",11);
     else homeMark(c,0,3,1,G.starts[u.f]?.site===i)
   }
   const resource=known&&chartGood(i);
   if(resource&&zoom>.28)resourceDot(c,-22,-12,resource,ResourceUI14.matches(resource,site),Math.min(1.65,1/zoom),lit);
   if(site?.s==="ruin"){
     const size=Math.min(1.8,1/zoom);
     drawVillageBeacon(c,0,-6,size,lit);
     if(i===hover||i===selected&&hover<0)focusVillage=[vw/2+(px(i)-cx)*zoom,vh/2+(py(i)-cy-6)*zoom,i];
     else if(zoom>.67&&!yieldLens&&!survey){
       c.save();c.translate(0,17);c.scale(Math.min(size,.96),Math.min(size,.96));
       plaque(c,0,0,villageTitle(site,lit),-1,1,lit?"#ffdc90":"#ced4d1","#152f36e9",lit?"#d5a452":"#91aaa6",10);c.restore()
     }
   }
   if(v&&!movingPoses.has(v.id))medallion(c,v,ct);
   if(target)words(c,0,-33,"▼","#ff684d",18);if(survey?.mode==="land"&&survey.ids.includes(i)){hex(c,46);c.lineWidth=2.5;c.strokeStyle="#ffe5a0";c.stroke();plaque(c,0,-13,landPrice(survey.c,i)+"g",-1,1,"#352611","#f4d379","#ffd87d",13)}else if(survey&&ZONES[survey.k])drawSurvey(c,i);
   c.restore()
 }
 if(movingPoses.size){paintFlatMotion(c,movingPoses);requestFrame()}
 for(let t of post){c.save();c.translate(px(t.i),py(t.i));label(c,t);c.restore()}
 c.restore();window.TidalOrders?.paint(c);if(focusVillage)villageTooltip(c,...focusVillage);overview()
}
let ribbonTile=-1;
const initialRibbon="Drag to pan · Scroll to zoom · Click a tile to inspect";
function updateTileRibbon(j){
      ribbonTile=j;
      const t=G.map[j],known=G.seen[j]||G.end,cityStamp=Intel.city(j),zone=Intel.visible(j)&&zoneAt(j);
      const key=known&&chartGood(j);
      let msg=known?ResourceUI14.land(j):"Fog";
      if(known&&t.river)msg+=" · River";
      if(key)msg=ResourceUI14.label(key)+" · "+msg;
      if(known&&Intel.site(j)?.imp)msg+=" · "+IMP[Intel.site(j).imp];
      const site=known&&Intel.site(j);if(site?.s==="ruin")msg=(Intel.visible(j)?villageTitle(site,true):"Village")+" · "+villageAction(site,Intel.visible(j))+" · "+msg;
      if(zone)msg+=" · "+(Intel.met(zone.c.f)?CIV.name(zone.c.f,zone.k):ZONES[zone.k][0]);
      if(cityStamp)msg+=" · "+getname(cityStamp.f)+" · "+(globalThis.HexNames?.city?.(cityStamp.name)??cityStamp.name)+(Intel.visible(j)?"":" · Last seen: turn "+cityStamp.turn);
      if(moves&&j!==selected&&Number.isFinite(moves.costs[j]))msg+=" · MP "+moves.costs[j];
      const text=key||site?.s==="ruin"?msg:msg+(picked()?" · Hover to preview / Right-click to order":mapMode()==="3d"?" · Drag to pan / Q E to rotate":" · Scroll to zoom / Drag to pan");
      if($("ribbon").textContent!==text)$("ribbon").textContent=text;
}
function overview(){
 if(hover>=0&&hover<G.map.length)updateTileRibbon(hover);
 else if(ribbonTile>=0){$("ribbon").textContent=initialRibbon;ribbonTile=-1}
 const c=mini.getContext("2d");c.clearRect(0,0,316,220);
 for(let i of cells){
   let x=px(i)/MW*316,y=py(i)/MH*220,t=G.map[i];
   c.save();c.translate(x,y);hex(c,9.5*23/W);c.fillStyle=G.seen[i]||G.end?t.type==="sea"?"#277387":"#7d9d77":"#1d3b44";c.fill();
   const town=Intel.city(i),site=Intel.site(i),lit=Intel.visible(i);
   if(G.seen[i]&&!lit){hex(c,9.5*23/W);c.fillStyle="#13293260";c.fill()}
   if(!town&&site?.s==="ruin"){
    const r=Math.max(2.5,4.2*23/W);
    chartShape(c,[[0,-r],[r,r*.84],[-r,r*.84]],lit?"#ffcf58":"#a8aeb7","#453321",1)
   }
   if(town){
    const w=Math.max(3.5,6*23/W);
    rect(c,-w,-w,w*2,w*2,1,lit?FA[town.f].color:"#394b48",lit?"#ffebc5":"#c5b796")
   }
   c.restore()
 }
 c.strokeStyle="#f8eabf";c.lineWidth=2;
 if(mapMode()==="3d"){
 const p=terrain.state().corners?.filter(v=>v&&v.every(Number.isFinite));
 if(p?.length>=3){c.beginPath();p.forEach(([x,y],j)=>{let nx=Math.min(316,Math.max(0,x/MW*316)),ny=Math.min(220,Math.max(0,y/MH*220));if(j)c.lineTo(nx,ny);else c.moveTo(nx,ny)});c.closePath();c.stroke()}
 }else c.strokeRect((cx-vw/zoom/2)/MW*316,(cy-vh/zoom/2)/MH*220,vw/zoom/MW*316,vh/zoom/MH*220)
}
function resize(){
 let d=Math.min(2,window.devicePixelRatio||1);vw=map.clientWidth;vh=map.clientHeight;
 map.width=Math.round(vw*d);map.height=Math.round(vh*d);ctx.setTransform(d,0,0,d,0,0);
 if(mapMode()==="3d")terrain.resize(vw,vh,d);
 if(cx!==undefined)frame()
}
function focus(i,reset=false){
 if(mapMode()==="3d"){terrain.focus(i,reset);recordedCam();frame();return}
 if(reset)zoom=Math.max(.56,Math.min(1.35,(vw/10.1)/A,vh/720));
 cx=px(i);cy=py(i);frame()
}
function fit(){if(mapMode()==="3d"){terrain.fit();recordedCam();frame();return}zoom=Math.min(vw/MW,vh/MH)*.97;cx=MW/2;cy=MH/2;frame()}
function scaleBy(r,x=vw/2,y=vh/2){
 if(mapMode()==="3d"){terrain.zoomBy(r,x,y);recordedCam();frame();return}
 let nz=Math.min(2.2,Math.max(Math.min(.35,vw/MW,vh/MH)*.97,zoom*r));
 cx+=(x-vw/2)*(1/zoom-1/nz);cy+=(y-vh/2)*(1/zoom-1/nz);zoom=nz;frame()
}
function pickPoint(x,y){
 if(mapMode()==="3d"){let i=terrain.pick(x,y);return Number.isInteger(i)&&i>=0&&i<SZ?i:-1}
 x=(x-vw/2)/zoom+cx;y=(y-vh/2)/zoom+cy;
 let best=-1,low=2600;
 for(let i of cells){let dx=Math.abs(px(i)-x),dy=Math.abs(py(i)-y),d=dx*dx+dy*dy;
   if(dx<=43.302&&dy+dx/Math.sqrt(3)<=50.01&&d<low){best=i;low=d}
 }
 return best
}
function taggedPoint(x,y){
 for(let k=hitBoxes.length-1;k>=0;k--){const a=hitBoxes[k];if(x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h)return a.i}
 return pickPoint(x,y)
}
function pointerTile(x,y){let i=pickPoint(x,y),u=picked();
 // 地块有明确操作时（移动/落区/攻击）优先选脚下，而非别人突出的标签。
 if(moves&&u&&i>=0&&(moves.costs[i]<=u.mp||canAttack(u,i))||survey?.ids.includes(i))return i;
 return mapMode()==="3d"?taggedPoint(x,y):i
}
scene?.addEventListener("webglcontextlost",e=>{
  e.preventDefault();renderFault="WebGL context lost. Switched to 2D.";
  prefer3D=false;terrain?.destroy?.();terrain=null;buildAtlas();resize();focus(selected<0?cap[0]:selected,true);toast(renderFault)
});
map.onwheel=e=>{e.preventDefault();scaleBy(e.deltaY<0?1.14:1/1.14,e.offsetX,e.offsetY)};
map.oncontextmenu=e=>{if(!inLobby)e.preventDefault()};
map.onpointerdown=e=>{
 if(![0,2].includes(e.button)||drag||inLobby||modal.open)return;
 map.focus({preventScroll:true});map.setPointerCapture(e.pointerId);
 const right=e.button===2;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,cx,cy,moved:false,rotate:e.shiftKey,button:e.button,device:e.pointerType};
 if(right){e.preventDefault();map.classList.add("order-drag");window.TidalOrders?.watch(pointerTile(e.offsetX,e.offsetY),"drag");requestFrame()}
 else map.classList.add("down")
};
map.onpointermove=e=>{
 const orders=window.TidalOrders;
 if(inLobby||modal.open||!G)return;
 if(drag){
   if(drag.id!==e.pointerId)return;
   let dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=drag.moved||Math.hypot(dx,dy)>(drag.device==="touch"?8:5);
   if(drag.button===2){
     const j=pointerTile(e.offsetX,e.offsetY);hover=j;
     orders?.watch(j,"drag");requestFrame();return
   }
   if(drag.moved){
     if(mapMode()==="3d"){if(e.shiftKey||drag.rotate)terrain.rotate((e.clientX-drag.lastX)*.27);else terrain.pan(e.clientX-drag.lastX,e.clientY-drag.lastY)}
     else{cx=drag.cx-dx/zoom;cy=drag.cy-dy/zoom}
     drag.lastX=e.clientX;drag.lastY=e.clientY;hover=-1;orders?.watch(-1);requestFrame()
   }
 }else{
   let j=mapMode()==="3d"?taggedPoint(e.offsetX,e.offsetY):pickPoint(e.offsetX,e.offsetY);
   ResourceUI14.hoverAt(j,e);
   if(j!==hover){hover=j;orders?.watch(j);map.style.cursor=j>=0?"pointer":"grab";requestFrame();
    if(j>=0)updateTileRibbon(j)
   }
 }
};
map.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return;
 const detail=drag,orders=window.TidalOrders,i=pointerTile(e.offsetX,e.offsetY);
 drag=null;map.classList.remove("down","order-drag");
 if(detail.button===2){
   if(detail.moved){orders?.watch(i,"tap");requestFrame()}
   else if(!orders?.dispatch(i))orders?.dismiss();
   return
 }
 if(!detail.moved&&!orders?.tap(i,detail.device==="mouse"?"mouse":"touch"))clickTile(i)
};
map.onpointercancel=()=>{
 const right=drag?.button===2;drag=null;map.classList.remove("down","order-drag");
 if(right)window.TidalOrders?.dismiss()
};
map.onpointerleave=()=>{hover=-1;window.TidalOrders?.watch(-1);requestFrame()};

mini.onclick=e=>{cx=e.offsetX/mini.clientWidth*MW;cy=e.offsetY/mini.clientHeight*MH;if(mapMode()==="3d")terrain.go(cx,cy);frame()};
