/* One set of cartographic signs for flat, globe and atlas. The catalogue is
   not the map: every tile lookup here is the human player's observed view. */
const ResourceUI14=(()=>{
 "use strict";
 const en=HexLocale.code==="en",t=(zh,english)=>en?english:zh;
 const groups={
   village:t("部落村庄","Tribal Village"),strategic:t("战略资源","Strategic"),
   luxury:t("奢侈资源","Luxury"),bonus:t("加成资源","Bonus")
 };
 const r=k=>Resource14.defs[k],name=k=>k==="village"?groups.village:Resource14.name(k,en);
 const kind=k=>k==="village"?"village":r(k).kind;
 const label=k=>name(k)+" · "+groups[kind(k)];
 const colors={village:"#ffd478",strategic:"#ffd1a1",luxury:"#f3c4ee",bonus:"#baebbc"};
 const shape={
   strategic:"M0 -13 13 0 0 13 -13 0Z",luxury:"M-11 0a11 11 0 1 0 22 0 11 11 0 1 0-22 0Z",
   bonus:"M-6 -10H6L12 0 6 10H-6L-12 0Z",village:"M0 -13 12 -3 8 11H-8L-12 -3Z"
 };
 // Hand-drawn silhouettes, no icon font/network dependency. Shared paths keep
 // each resource's sign identical on the atlas, map, hover and village panel.
 const glyph={
   village:"M-8 6 0 -7 8 6H2L0 1 -2 6ZM-4 -7 -2 -8 3 -1 1 0Z",
   horses:"M-6 5Q-6 -4 1 -4L3 -7 4 -3 7 2 5 4 1 1 2 6H-5L-2 3Q0 0 -1 -2Z",
   iron:"M-7 2 -3 -3H5L7 0 3 4H-5ZM-4 2H3L5 0H-2Z",
   niter:"M-6 4 -5 -2 -2 1 0 -7 3 -3 2 0 6 -2 4 4 0 6Z",
   coal:"M-7 1 -2 -4 1 -3 2 1 -3 5 -6 4ZM2 -3 5 -3 7 1 4 4 0 4 3 1Z",
   oil:"M0 -8Q2 -5 5 0A5.3 5.3 0 1 1 -5 0Q-2 -6 0 -8ZM-3 -1Q-5 3 0 4L-1 2Z",
   aluminum:"M-7 4 -2 -5H1L-3 4ZM0 4 3 -3 7 4H5L3 0 2 4Z",
   uranium:"M-5 -5H-2V1Q0 6 2 1V-5H5V1Q5 6 0 6T-5 1Z",
   amber:"M0 -7 5 -4 7 1 3 6H-3L-6 2 -5 -3ZM-3 -2 1 -5 -1 -2 -4 2Z",
   citrus:"M-5 -1A5.5 5.5 0 1 1 -5.1 -.9ZM0 -4Q0 -8 6 -7Q5 -3 0 -4Z",
   cocoa:"M-6 6Q-7 -6 6 -6Q7 6 -6 6ZM-4 4Q-1 -2 4 -4Z",
   coffee:"M-7 -2H4V-1H7Q8 4 3 4Q2 7 -3 6Q-7 6 -7 -2ZM4 0V2Q6 2 6 0ZM-4 -3 -5 -7 -3 -7 -2 -3ZM0 -3 -1 -7H1L2 -3Z",
   cotton:"M0 3Q-6 4 -6 -1Q-6 -4 -3 -4Q0 -9 3 -4Q7 -4 6 0Q6 4 0 3ZM-6 3 -1 4 0 7 2 4 6 3 4 6 0 7 -4 6Z",
   diamonds:"M-8 -2 -4 -6H4L8 -2 0 7ZM-5 -2H5L3 -4H-3ZM-2 0 0 4 2 0Z",
   dyes:"M0 -7Q5 -2 3 0A3.5 3.5 0 0 1 -3 0Q-5 -2 0 -7ZM-5 -1Q-1 5 -5 6T-5 -1ZM5 -1Q9 5 5 6T5 -1Z",
   furs:"M-7 -5 -4 -7 0 -3 4 -7 7 -5 4 -2 4 2 7 5 4 7 0 4 -4 7 -7 5 -4 2 -4 -2Z",
   gypsum:"M-7 4 -4 -1 0 3 4 -1 7 4 0 6ZM-3 -3 0 -6 3 -3 0 1Z",
   honey:"M-6 -4H6L3 -2Q6 0 5 5L3 6H-3L-5 5Q-6 0 -3 -2ZM-4 -7H4V-5H-4ZM-3 0H3V3H-3Z",
   incense:"M-7 2H7L4 6H-4ZM-4 1 -5 -4 -3 -4 -2 1ZM-1 1V-7H1V1ZM2 1 3 -4H5L4 1Z",
   ivory:"M-7 -4Q-2 8 6 -6L7 -1Q2 8 -5 4Z",
   jade:"M-7 0A7 7 0 1 1 7 0 7 7 0 1 1-7 0ZM-2.5 0A2.5 2.5 0 1 1 2.5 0 2.5 2.5 0 1 1-2.5 0Z",
   marble:"M-6 -6H6V-3H-6ZM-4 -2H-1V4H-4ZM1 -2H4V4H1ZM-6 5H6V7H-6Z",
   mercury:"M-6 -6 -2 -4H2L6 -6 4 -2Q6 2 1 3V4H4V6H1V8H-1V6H-4V4H-1V3Q-6 2 -4 -2ZM-2 -1A2 2 0 1 1 2 -1 2 2 0 1 1-2 -1Z",
   olives:"M-1 7Q-8 5 -7 0Q-5 -4 0 0Q2 3 -1 7ZM1 -1Q6 -4 7 0Q7 5 2 6ZM-3 -7Q1 -8 3 -3Q-1 -2 -3 -7Z",
   pearls:"M-7 -2Q-3 -7 0 -4Q5 -7 7 -2L3 6H-3ZM-3 1A3 3 0 1 1 3 1 3 3 0 1 1-3 1Z",
   salt:"M-8 4 -3 -5 0 0 3 -6 8 4 0 6ZM3 -3 1 2H4Z",
   silk:"M-6 -6H5L7 -3 4 -1V2L7 4 4 6H-6L-4 2V-2ZM-3 -2H3V0H-3ZM-3 1H3V3H-3Z",
   silver:"M4 -7Q-2 -1 6 4Q-2 10 -6 2T4 -7Z",
   spices:"M-7 5Q0 4 0 -2L5 -3Q8 6 -7 6ZM0 -4Q2 -8 7 -6L5 -5 4 -4Z",
   sugar:"M-6 -3 0 -6 6 -3 0 0ZM-6 -1 -1 1V7L-6 4ZM1 1 6 -1V4L1 7Z",
   tea:"M-6 6Q-8 -6 6 -6Q8 6 -4 6L3 -3Z",
   tobacco:"M-6 -3H1V5Q-6 7 -6 -3ZM2 -1 7 -3 7 -1 2 2ZM-5 -4 -4 -7 -2 -7 -3 -4Z",
   truffles:"M-7 -1Q0 -11 7 -1L5 1H-5ZM-2 2H2L4 6H-4Z",
   turtles:"M-4 -2Q0 -6 4 -2L4 3Q0 7 -4 3ZM-2 -5A2 2 0 1 1 2 -5ZM-5 -3 -8 -5 -7 0 -5 0ZM5 -3 8 -5 7 0 5 0ZM-4 4 -6 7 -7 2ZM4 4 6 7 7 2Z",
   whales:"M-8 -2Q-2 -5 2 -1L4 -4 2 -7 5 -6 8 -7 6 -3Q6 7 -4 5Q-8 4 -8 -2Z",
   wine:"M-5 -6H5Q6 1 1 2V5H4V7H-4V5H-1V2Q-6 1 -5 -6ZM-3 -4H3V-2H-3Z",
   bananas:"M-7 2Q2 4 3 -6L6 -5Q7 6 -3 6ZM-7 -1Q-1 0 1 -6Q2 3 -7 1Z",
   cattle:"M-8 -6 -4 -3H4L8 -6 7 0 4 1 3 6H-3L-4 1 -7 0ZM-2 2H2V4H-2Z",
   copper:"M-6 2 -3 -4 4 -5 7 0 4 5 -3 5ZM-2 0 2 -2 4 1 1 3 -2 2Z",
   crabs:"M-6 0Q0 -5 6 0L3 5H-3ZM-7 0 -9 -6 -6 -4 -4 -6 -4 -3ZM7 0 9 -6 6 -4 4 -6 4 -3ZM-4 4 -8 6 -7 2ZM4 4 8 6 7 2Z",
   deer:"M-1 6 -4 1 -7 -1 -3 -1 -7 -4 -6 -7 -4 -4 -4 -7 -2 -3 0 -1 2 -3 4 -7 4 -4 6 -7 7 -4 3 -1 7 -1 4 1 1 6Z",
   fish:"M-8 0Q-2 -7 4 -2L8 -5V5L4 2Q-2 7 -8 0ZM-5 -1H-3V1H-5Z",
   maize:"M-1 4Q-6 -5 0 -7Q6 -5 1 4L6 -1Q6 4 0 7Q-6 4 -6 -1Z",
   rice:"M-6 7Q5 -3 2 -5L5 -5Q5 2 -3 7ZM-4 2 -6 -3 -3 -2ZM0 -1 -3 -6 0 -6ZM2 5 7 1 7 4Z",
   sheep:"M-7 -3Q-4 -7 0 -5Q5 -8 7 -3L5 2 3 0 2 6H-2L-3 0 -5 2Z",
   stone:"M-8 4 -5 -1 -1 0 0 4ZM1 4 0 0 5 -2 8 4ZM-5 -2 -3 -6 2 -6 4 -3 0 -2Z",
   wheat:"M-1 7V4Q-6 4 -6 0L-1 2V0Q-6 -1 -5 -5L-1 -2 -1 -5 0 -8 1 -5 1 -2 5 -5Q6 -1 1 0V2L6 0Q6 4 1 4V7Z"
 };
 const paths={};
 const path=d=>paths[d]||(paths[d]=new Path2D(d));
 function pin(k){
   const group=kind(k);
   return '<svg aria-hidden="true" viewBox="-15 -15 30 30" width="29" height="29"><path fill="'+colors[group]+'" stroke="#092531" stroke-width="1.5" d="'+shape[group]+'"/><path fill="#122c33" fill-rule="evenodd" d="'+glyph[k]+'"/></svg>'
 }
 function draw(c,x,y,k,improved,scale,live){
   if(!glyph[k])return;
   const group=kind(k);
   c.save();c.translate(x,y);c.scale(scale,scale);c.lineJoin="round";
   if(!live)c.globalAlpha*=.74;
   c.shadowColor="#031624b5";c.shadowBlur=3;c.shadowOffsetY=1;
   c.strokeStyle="#10242e";c.lineWidth=3;c.stroke(path(shape[group]));c.shadowBlur=c.shadowOffsetY=0;
   c.fillStyle=colors[group];c.fill(path(shape[group]));
   c.fillStyle="#112935";c.fill(path(glyph[k]),"evenodd");
   if(improved){
     oval(c,7,7,5,5,"#7ff9ba","#183738",1);
     c.strokeStyle="#173a32";c.lineWidth=1.6;c.beginPath();c.moveTo(4,7);c.lineTo(6,9);c.lineTo(10,5);c.stroke()
   }
   c.restore()
 }
 function matches(k,site){return site?.imp===r(k)?.imp}
 const names=en?["Food","Production","Science","Gold","Culture","Faith"]:["食物","生产力","科技值","金币","文化值","信仰值"];
 const values=(a,plus=false)=>a.map((v,j)=>v?((plus&&v>0?"+":"")+v+(en?" ":"")+names[j]):"").filter(Boolean).join(" · ");
 const yieldLine=k=>values(r(k).yield,true);
 const col=k=>kind(k)==="village"?t("到达即领","One-time reward"):groups[kind(k)];
 function land(i){
   const q=G.map[i],feature=(q.feature||q.floodplain)&&featureLabel(q);
   return [LAND[q.type][0],feature&&feature!==name("stone")&&feature!==name("fish")?feature:""].filter(Boolean).join(" · ")
 }
 const rate=k=>kind(k)==="strategic"?r(k).rate:1;
 function needs(k){
   const x=r(k).imp,gate=Resource14.impTech(x);
   return gate&&!has(0,gate)?TECH[gate]?.[0]:""
 }
 function improveText(k){
   const x=r(k).imp,gate=needs(k),what=IMP[x];
   return (gate?t("先研究"+gate+"。","Research "+gate+" first. "):"")+t("派建造者在领土内修建"+what+"。","Have a Builder construct "+what+" in your territory.")
 }
 function effect(k){
   if(kind(k)==="bonus")return t("市民在此工作可获得地块加成，不进入仓库。","Work this tile for its extra yields. It does not enter storage.");
   if(kind(k)==="luxury")return t("改良后每回合入库 1 份。开启供应后每 4 回合消耗 1 份，至多 4 城宜居度 +1，同类不叠加。","Gain 1 per turn after improvement. Distribution costs 1 every 4 turns for +1 Amenity in up to 4 cities. Copies do not stack.");
   return t("改良后每回合入库 "+rate(k)+" 份，无需市民工作。","Once improved, gain "+rate(k)+" per turn without assigning a citizen.")
 }
 const control=$("mapLegend");
 control.innerHTML=pin("village")+"<span>"+t("资源与村庄","Resources & villages")+"</span>";
 control.title=t("点击查看资源用途、改良方法和已发现的位置","Click to see uses, improvements and discovered locations");
 const known=k=>!r(k).tech||has(0,r(k).tech);
 function enumerate(){
   const all=Object.fromEntries(["village",...Object.keys(Resource14.defs).filter(known)].map(k=>[k,[]]));
   for(let i=0;i<G.map.length;i++){
     if(!G.end&&!G.seen[i])continue;
     const key=Resource14.visible(i,0);
     if(Intel.site(i)?.s==="ruin")all.village.push(i);
     if(key&&all[key])all[key].push(i);
   }
   const pivot=selected>=0?selected:cap[0];
   for(const list of Object.values(all))list.sort((a,b)=>dist(pivot,a)-dist(pivot,b)||a-b);
   return all
 }
 function openLegend(){
   if(inLobby||!G||modal.open)return;
   control.blur();hide();
   const all=enumerate(),origin=selected>=0?selected:cap[0],keys=Object.keys(all);
   keys.sort((a,b)=>a==="village"?-1:b==="village"?1:all[b].length-all[a].length||name(a).localeCompare(name(b),en?"en":"zh-CN"));
   const collection=k=>{
     const group=kind(k),title=name(k)+" · "+col(k)+(k==="village"?"":" · "+yieldLine(k));
     return '<button type="button" data-symbol="'+k+'" data-family="'+group+'" title="'+title+'">'+pin(k)+'<span><b>'+name(k)+'</b><small>'+col(k)+'</small></span><strong>'+all[k].length+'</strong></button>'
   };
   const families=["all","village","bonus","luxury","strategic"].filter(f=>f==="all"||keys.some(k=>kind(k)===f));
   const filters=families.map(f=>'<button type="button" data-mk-filter="'+f+'" aria-pressed="'+(f==="all")+'">'+(groups[f]||t("全部","All"))+'</button>').join("");
   show(t("资源与村庄","Resources & villages"),
     '<div class="map-key"><p>'+t("数字只统计已探明的位置。点击资源看用途，点击坐标定位，不会移动部队。","Counts only include explored locations. Choose a symbol for details, then a location to center the map. Units will not move.")+
     '</p><div class="mk-filters">'+filters+'</div><div class="mk-grid"><nav>'+keys.map(collection).join("")+'</nav><section id="mk-info"></section></div></div>');
   const parent=$("mk-info").closest(".map-key"),buttons=Array.from(parent.querySelectorAll("[data-symbol]"));
   function explain(k){
     const entry=i=>{
       const site=Intel.site(i),live=Intel.visible(i);
       const stamp=live?t("视野内","In sight"):site?.turn?t("第 "+site.turn+" 回合记录","Last seen T"+site.turn):t("已探明","Explored");
       const improvement=site?.imp?(matches(k,site)?"✓ ":"")+IMP[site.imp]+" · ":"";
       return '<button type="button" data-locate="'+i+'" class="'+(live?"":"mk-memory")+'"><b>'+(X(i)+1)+' / '+(Y(i)+1)+'</b><span>'+improvement+stamp+'</span><small>'+t("距此 "+dist(origin,i)+" 格","Distance: "+dist(origin,i))+'　›</small></button>'
     };
     const desc=k==="village"?'<p>'+t("让部队实际走进村庄。最先进入的一方获得金币、尤里卡、鼓舞或遗物中的一种，每处只能领一次。只有自有首都的宫殿有空位时才可能获得遗物。获奖会弹出提示并记入世界纪事。离开视野后，村庄可能已被访问。","Move a unit into the village. The first civilization to arrive receives one of Gold, a Eureka, an Inspiration or a Relic. A Relic needs an empty Palace slot in your own capital. Rewards appear on the map and in the Journal. A village outside your sight may already have been visited.")+'</p>':
         '<div class="mk-yield">'+t("地块加成：","Tile bonus: ")+yieldLine(k)+'</div><p>'+improveText(k)+'</p><p>'+effect(k)+'</p>';
     buttons.forEach(el=>el.setAttribute("aria-pressed",String(el.dataset.symbol===k)));
     $("mk-info").innerHTML='<div class="mk-desc"><h3>'+pin(k)+name(k)+'　<small>'+col(k)+'</small></h3>'+desc+'</div>'+
         (all[k].length?'<div class="mk-spots">'+all[k].map(entry).join("")+'</div>':'<p class="mk-none">'+t("尚未发现。派部队探索新区域。","No known locations. Send units to explore new territory.")+'</p>')
   }
   explain("village");
   parent.addEventListener("click",e=>{
     const b=e.target.closest("button");if(!b)return;
     if(b.dataset.mkFilter){
       parent.querySelectorAll("[data-mk-filter]").forEach(a=>a.setAttribute("aria-pressed",String(a===b)));
       const family=b.dataset.mkFilter;
       buttons.forEach(a=>a.hidden=family!=="all"&&family!==a.dataset.family);
       parent.querySelector("nav").scrollTop=0;
       return explain(buttons.find(a=>!a.hidden).dataset.symbol)
     }
     if(b.dataset.symbol)return explain(b.dataset.symbol);
     if(!b.dataset.locate)return;
     const i=+b.dataset.locate;
     if(!G.end&&!G.seen[i])return;
     modal.close();control.blur();focus(i,zoom<.55);
     if(!survey)flip(i,false)
   })
 }
 control.addEventListener("click",openLegend);
 window.addEventListener("keydown",e=>{
   if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.("button,input,select,textarea,[contenteditable=true]"))return;
   if(e.key.toLowerCase()==="i")openLegend()
 });
 // At a crowded camera angle a pin can project onto the next hex.
 // Read the pin's owner from chart hitboxes, not whatever lies beneath it.
 const hoverCard=document.createElement("div");
 hoverCard.id="mapHover14";hoverCard.hidden=true;hoverCard.setAttribute("role","tooltip");
 chart.append(hoverCard);
 function hide(){hoverCard.hidden=true;hoverCard.replaceChildren()}
 function place(x,y,html){
   if(hoverCard.innerHTML!==html)hoverCard.innerHTML=html;
   hoverCard.hidden=false;
   const w=hoverCard.offsetWidth,h=hoverCard.offsetHeight;
   hoverCard.style.left=Math.max(6,Math.min(x+w+24<vw?x+18:x-w-18,vw-w-6))+"px";
   hoverCard.style.top=Math.max(6,Math.min(y+h+26<vh?y+18:y-h-14,vh-h-6))+"px"
 }
 function hoverAt(i,e,isMini=false){
   if(e.pointerType==="touch"||i<0||inLobby||modal.open||!G||drag)return hide();
   const b=chart.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
   if(!(G.seen[i]||G.end))return hide();
   const key=Resource14.visible(i,0),site=Intel.site(i),live=Intel.visible(i);
   const village=site?.s==="ruin";
   const q=G.map[i],town=Intel.city(i);
   const lines=[],title=village?name("village"):key?label(key):town?Intel.label(i):land(i);
   if(village){
     if(!isMini)return hide(); // full-size map already draws the village balloon
     lines.push(villageAction(site,live))
   }else if(key){
     lines.push(t("地块加成：","Tile bonus: ")+yieldLine(key));
     const imp=IMP[r(key).imp];
     if(live&&(city(i)||zoneAt(i)&&!zoneAt(i).building||Wonders.at(i)&&!Wonders.at(i).building)){
       if(kind(key)!=="bonus")lines.push(t("已有建筑覆盖，无需改良。","Existing structure: no improvement needed."))
     }else if(matches(key,site)){
       lines.push(t("已改良：","Improved: ")+imp+(kind(key)==="bonus"?"":t(" · 每回合 +"," · +")+rate(key)+t(" 份"," / turn")))
     }else{
       const gate=needs(key);
       lines.push((gate?t("先研究"+gate+" · ","First: "+gate+" · "):"")+t("建造者修建"+imp,"Builder: "+imp))
     }
   }else if(!isMini&&!q.feature&&!q.floodplain&&!site?.imp&&!yieldLens)return hide();
   if(!live)lines.push(site?.turn?t("侦察记录 · 第 "+site.turn+" 回合","Last seen on turn "+site.turn):t("已探明，当前不可见","Explored · out of sight"));
   else if(!village&&!isMini&&Intel.canReportYield(i)&&!city(i)&&!zoneAt(i)&&!Wonders.at(i)){
     const v=values(mapYield14(i));if(v)lines.push(t("地块合计：","Tile total: ")+v)
   }
   if(!key&&site?.imp)lines.unshift(IMP[site.imp]);
   if(isMini)lines.push(t("点击小地图定位","Click to center the map"));
   const titleSign=key||village?pin(village?"village":key):"";
   place(x,y,'<strong>'+titleSign+title+'</strong>'+lines.map(v=>'<span>'+v+'</span>').join(""))
 }
 for(const el of [map,mini])for(const type of ["pointerleave","pointerdown","pointercancel","wheel"])el.addEventListener(type,hide);
 window.addEventListener("blur",hide);window.addEventListener("resize",hide);
 document.addEventListener("keydown",hide);
 mini.addEventListener("pointermove",e=>{
   if(!G||modal.open||inLobby)return hide();
   const x=e.offsetX/mini.clientWidth*MW,y=e.offsetY/mini.clientHeight*MH;
   let best=-1,d=2600;
   for(let i of cells){const q=(px(i)-x)**2+(py(i)-y)**2;if(q<d){best=i;d=q}}
   hoverAt(best,e,true)
 });
 return Object.freeze({draw,label,land,hoverAt,matches})
})();
