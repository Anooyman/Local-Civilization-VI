/* A visible hint and immediate, bilingual help for the map dock.
   The controls keep their original click handlers and keyboard shortcuts. */
(() => {
 'use strict';
 const english=window.HexLocale.code==="en";
 const tr=(zh,en)=>english?en:zh;
 const dock=document.getElementById("tools"),legend=document.getElementById("mapLegend");
 const help={
  plus:["放大地图","靠近地块，看清资源、地貌和队伍。","Zoom in","Move closer to see resources, terrain and units."],
  minus:["缩小地图","拉远镜头，比较路线和城市位置。","Zoom out","Step back to compare routes and city locations."],
  fit:["查看全图","调整比例让整张地图入镜。未探索的地区仍有迷雾。","Fit map","Frame the entire map. Unexplored territory stays hidden."],
  home:["返回首都","把镜头移到首都。尚未建城时回到起点。","Center on capital","Return to the capital, or the starting tile before founding."],
  rotateL:["向左旋转","把立体地图向左旋转 45°。","Rotate left","Turn the 3D view 45° to the left."],
  rotateR:["向右旋转","把立体地图向右旋转 45°。","Rotate right","Turn the 3D view 45° to the right."],
  tilt:["切换俯视角度","调整立体镜头的倾角，查看山脉后方的地块。","Change tilt","Adjust the 3D camera to see behind hills and mountains."],
  mapStyle:["平面与立体","在 2D 和 3D 地图之间切换，不会重开游戏。","2D / 3D","Switch views without starting a new game."],
  grid:["六角网格","显示或隐藏地块边界，便于数距离。","Hex grid","Toggle tile boundaries to count distances."],
  yieldLens:["地块产出","显示或隐藏已探索地块的产出。让市民工作才能获得这份收益。","Tile yields","Show or hide yields on explored tiles. Citizens collect them by working tiles."],
  motion:["移动动画","点击轮换动画速度。播放中可按 Esc 跳过，命令仍然有效。","Movement animation","Click to cycle animation speeds. Esc skips playback, not the order."],
  terrainNames:["地貌标记","显示或隐藏特殊地貌的名称。","Terrain labels","Toggle labels for special terrain features."],
  mapTheme:["轮换画风","点击切到下一款画风。旁边的三角按钮可打开全部画风。","Cycle art styles","Switch to the next style. Use the arrow for the full gallery."],
  stylePicker:["选择画风","展开四种立体地图画风，点击预览卡切换。","Choose an art style","See all four 3D styles and pick one from the gallery."],
  adjacency:["区域与建筑","查看区域选址、相邻加成和建筑条件，不会开始建造。","Districts and buildings","Review placement, adjacency bonuses and requirements without starting construction."],
  mapLegend:["资源与村庄","点击后选一个图标，看它是什么、怎么开发。点坐标就能定位，不会移动单位。","Resources & villages","Click a symbol to learn what it is and how to use it. Select a location to look there without moving units."]
 };
 const hint=document.createElement("span");
 hint.id="controlHint14";
 hint.textContent=tr("点击查用途与位置","Click for uses & locations");
 legend.append(hint);
 const tip=document.createElement("div");
 tip.id="controlTip14";tip.hidden=true;tip.setAttribute("role","tooltip");
 const title=document.createElement("strong"),desc=document.createElement("span");
 tip.append(title,desc);document.body.append(tip);
 let active=null;
 function hide(){tip.hidden=true;active=null}
 function show(b,key,t){
   if(inLobby||document.querySelector("dialog[open]"))return;
   const offset=english?2:0;
   active=b;
   let state=b.hasAttribute("aria-pressed")?" · "+(b.getAttribute("aria-pressed")==="true"?tr("已开启","On"):tr("已关闭","Off")):"";
   if(key==="mapStyle"||key==="mapTheme")state=" · "+b.textContent;
   if(key==="motion")state=" · "+(english?{normal:"Normal",fast:"Fast",reduced:"Reduced",off:"Off"}:{normal:"正常",fast:"快速",reduced:"轻动",off:"关闭"})[motionMode];
   title.textContent=t[offset]+state;
   desc.textContent=(b.disabled||(["tilt","rotateL","rotateR"].includes(key)&&mapMode()==="2d"))?
    tr("请先切换到 3D 地图，再使用这个按钮。","First switch the map to 3D to use this control."):t[offset+1];
   tip.hidden=false;
   const box=b.getBoundingClientRect(),edge=dock.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
   const x=edge.right+10+w<innerWidth?edge.right+10:Math.max(6,Math.min(innerWidth-w-6,box.left));
   const y=x>=edge.right?box.top+(box.height-h)/2:edge.top-h-6;
   tip.style.left=x+"px";tip.style.top=Math.max(6,Math.min(innerHeight-h-6,y))+"px"
 }
 for(const b of dock.querySelectorAll("button")){
   const key=b.id||b.dataset.act,t=help[key];if(!t)continue;
   b.setAttribute("aria-label",t[english?2:0]);
   b.setAttribute("aria-description",t[english?3:1]);
   b.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch")show(b,key,t)});
   b.addEventListener("focus",()=>show(b,key,t));
   for(const event of ["blur","pointerleave","pointercancel","pointerdown","click"])b.addEventListener(event,()=>{if(active===b)hide()});
 }
 addEventListener("resize",hide);
 addEventListener("blur",hide);
 document.addEventListener("keydown",hide,true);
 document.addEventListener("pointerdown",hide,true);
})();
