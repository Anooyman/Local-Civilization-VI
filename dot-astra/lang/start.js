/* Classic scripts, in original order. No HTTP server, fetch, module loader or
   machine translation is needed. English is selected before the first frame. */
(() => {
  "use strict";
  const localeKey = "hex-civilizations-language", sessionKey = "hex-civilizations-transfer-14";
  const query = new URLSearchParams(location.search).get("lang");
  let stored, transfer;
  try { stored = localStorage.getItem(localeKey) } catch {}
  try {
    const raw = sessionStorage.getItem(sessionKey);
    if (raw) {
      sessionStorage.removeItem(sessionKey);
      const env = JSON.parse(raw);
      if (env.path === location.pathname && Date.now() - env.time < 120000) transfer = env;
    }
  } catch {}
  const code = (transfer?.lang || query || stored) === "en" ? "en" : "zh";
  const english = code === "en";
  document.documentElement.lang = english ? "en" : "zh-CN";
  window.HexLocale = Object.freeze({code, change: switchLanguage});
  if (english) {
    const shell = {
      "离线版《文明 VI》 v1.0 · 非官方规则实验版":"Civilization VI Offline v1.0 · Unofficial strategy project",
      "离线版《文明 VI》 v1.0":"Civilization VI Offline v1.0", "存档与新局":"Saves & new game",
      "文明与领袖":"Civilizations & leaders","科技":"Tech","市政":"Civics","政策":"Policies",
      "交易":"Trade","外交":"Diplomacy","城市":"Cities","胜局":"Victory","图鉴":"Guide","存档":"Saves",
      "六角地图：左键选单位、右键下令；触屏点地格预览":"Hex map: left-click to select, right-click to order. Tap a tile to preview.",
      "放大":"Zoom in","缩小":"Zoom out","全图":"Fit map","回到首都":"Center on capital",
      "向左转 45°（Q）":"Rotate 45° left (Q)","向左旋转":"Rotate left","向右转 45°（E）":"Rotate 45° right (E)","向右旋转":"Rotate right",
      "切换俯瞰角度（R）":"Change tilt (R)","切换俯瞰角度":"Change tilt","切换立体 / 平面地图":"Switch between 3D and 2D",
      "显示或隐藏全局网格":"Toggle hex grid","格":"#","显示或隐藏地块产出":"Toggle tile yields","产":"Y",
      "移动动画：正常／快速／轻动／关闭，Esc 跳过":"Movement: normal, fast, reduced, off. Esc to skip.","动":"▷",
      "显示地貌名称（L）":"Show terrain labels (L)","切换地貌名称":"Toggle terrain labels",
      "切换地图画风（M）":"Switch map style (M)","写实地貌":"Natural","选择地图画风":"Choose map style",
      "区域、建筑与相邻加成速查（A）":"Districts, buildings & adjacency (A)","区域速查":"Districts",
      "点小地图快速定位":"Click the minimap to move the camera","拖动平移　·　滚轮缩放　·　点选地块":"Drag to pan · Scroll to zoom · Click a tile",
      "地图画风":"Map styles","关闭":"Close"
    };
    for(const el of document.querySelectorAll("title,body *:not(script,style,template)")){
      for (const attr of ["title","aria-label"]) {
        const value = el.getAttribute(attr);
        if (Object.hasOwn(shell, value)) el.setAttribute(attr, shell[value]);
      }
      for(const child of el.childNodes) {
        if(child.nodeType === 3 && Object.hasOwn(shell,child.nodeValue)) child.nodeValue = shell[child.nodeValue];
      }
    }
  }

  const globe = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.1" ry="9.5"/><path d="M3 9h18M3 15h18"/></svg>';
  const label = english ? "中文" : "English";
  function mount(where, id) {
    if(!where || document.getElementById(id))return;
    const b = document.createElement("button");
    b.type = "button"; b.id = id; b.dataset.language = english ? "zh" : "en";
    b.className = "locale-toggle"; b.lang = english ? "zh-CN" : "en";
    b.title = english ? "切换到简体中文" : "Switch to English";
    b.innerHTML = globe + "<span>" + label + "</span>";
    b.addEventListener("click",switchLanguage);
    where.append(b);
  }
  function syncButtons() {
    mount(document.querySelector("#cabinet .lvTools"), "lvLanguage");
    if(document.getElementById("journey"))mount(document.querySelector("body > header .nav"), "hudLanguage");
  }
  function draft() {
    const selected = k => lobby.querySelector('[data-config="'+k+'"][aria-pressed="true"]')?.dataset.val;
    return {
      civ:lobby.querySelector('[data-leader][aria-pressed="true"]')?.dataset.leader || "",
      picks:["size","ai","type","speed","mode","startStyle"].map(k=>[k,selected(k)]),
      seed:$("lvSeed").value, scroll:lobby.scrollTop
    };
  }
  function camera() {
    return {
      x:cx, y:cy, zoom, selected, selId, paintStyle, motionMode,
      mapGrid, yieldLens, terrainNames, mode:mapMode(),
      pose:mapMode()==="3d"?terrain.state():null,
      survey:survey ? {...survey,c:survey.c.i}:null,
      panel:$("main").dataset.hudPanel,
      tab:document.querySelector(".h7Tab.active")?.dataset.act?.split(":")[1],
      scroll:$("scroll").scrollTop
    };
  }
  function switchLanguage() {
    const next = english ? "zh" : "en";
    const handoff = {lang:next, path:location.pathname,time:Date.now(),lobby:inLobby,
      game:G ? JSON.stringify(G) : null, draft:inLobby ? draft() : null, view:inLobby ? null : camera()};
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify(handoff));
    } catch {
      // Never navigate away from unsaved progress if browser storage is blocked.
      const note = english ? "Language change needs temporary tab storage. Enable storage for local files. Your game is unchanged." :
        "切换语言需要临时保存当前画面。请允许浏览器使用本地存储，当前对局没有改变。";
      if(inLobby)$("lvError").textContent=note;else toast(note);
      return;
    }
    try{ localStorage.setItem(localeKey, next) }catch {}
    if(query) {
      const dest = new URL(location.href);
      dest.searchParams.set("lang",next);
      location.replace(dest.href);
    } else location.reload();
  }
  function restore() {
    const c = transfer;
    transfer = null;
    if(!c)return;
    if(c.game){
      let recovered;
      try { recovered = decode(c.game) } catch {
        $("lvError").textContent=english?"Could not restore this turn. The auto-save was not replaced.":"未能恢复当前回合，原自动存档未被替换。";
        return;
      }
      G=recovered;
      configure(G);
      if(c.lobby)showLobby();
    }
    if(c.lobby) {
      const d = c.draft;
      if(!d)return;
      const find = (kind,value) => [...lobby.querySelectorAll("[data-"+kind+"]")].find(el=>el.dataset[kind]===value);
      (d.civ?find("leader",d.civ):$("lvRandom"))?.click();
      for (const [k,v] of d.picks) {
        [...lobby.querySelectorAll("[data-config]")].find(b=>b.dataset.config===k&&b.dataset.val===v)?.click();
      }
      $("lvSeed").value=d.seed;
      lobby.scrollTop=d.scroll;
      return;
    }
    if(!G || !c.view)return;
    const v=c.view;
    inLobby=false;
    closeLauncher();
    prefer3D=v.mode==="3d";
    if(artKeys.includes(v.paintStyle))paintStyle=v.paintStyle;
    if(["normal","fast","reduced","off"].includes(v.motionMode))motionMode=v.motionMode;
    boot();
    if(v.mapGrid)act("grid");
    if(v.yieldLens)act("yieldLens");
    if(v.terrainNames)toggleTerrainNames();
    selected=v.selected; selId=v.selId;
    if(v.survey){
      const source=city(v.survey.c);
      if(source?.f===0)survey={...v.survey,c:source};
    }
    if(!survey&&v.panel==="production"&&city(selected)?.f===0){
      TidalFlow.focusCity(city(selected));
      if(["all","district","building","unit","wonder","end"].includes(v.tab))TidalHUD7.city(city(selected),v.tab);
    }
    if(mapMode()==="3d"&&v.pose) {
      const a=terrain.state(), b=v.pose;
      terrain.rotate(b.angle-a.angle);
      terrain.tilt(b.tilt-a.tilt);
      terrain.zoomBy(b.zoom/a.zoom);
      terrain.go(b.cx,b.cy);
      recordedCam();
    } else if (mapMode()==="2d") {
      cx=v.x;cy=v.y;zoom=v.zoom;
    }
    syncMotionMode();
    update();
    $("scroll").scrollTop=v.scroll||0;
  }
  document.addEventListener("DOMContentLoaded",()=>{
    new MutationObserver(syncButtons).observe(lobby,{childList:true});
    new MutationObserver(syncButtons).observe(document.querySelector("body>header .nav"),{childList:true});
    restore();
    syncButtons();
  },{once:true});
  const list = document.querySelector("#gameScripts").content.querySelectorAll("script");
  for(const el of list) {
    const file = el.getAttribute("src");
    const src = english && !["game/map-key.js","game/controls.js","game/resources.js"].includes(file) && !/^(art|renderer|lang)\//.test(file) ? "lang/en/"+file : file;
    document.write('<script defer src="'+src+'"><\/script>');
  }
})();
