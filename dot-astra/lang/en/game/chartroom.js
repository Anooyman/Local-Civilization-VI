/* 探索记录 · 只读亲眼发现的地点与已接触的文明。 */
window.Chartroom=(()=>{
 let owner=null,notice=null,anchor=null,timeout,unread=false,contactsBtn,known=[];
 const icons={
  research:'M8 3h8M10 3v7l-6 9 1.5 2h13L20 19l-6-9V3M8 14h8M11 17l1 .5m-2 1.3h.5',
  civics:'M2 9l10-6 10 6v1H2zM4 19h16M2 22h20M6 12v5m4-5v5m4-5v5m4-5v5',
  civ:'M8 3h11l2 3v11l-3 4H4l-2-4h14V6l2-3M7 4H4v10M8 8h5M8 12h4M16 17h4',
  empire:'M2 20h20M4 19V6h3v3h3V6h4v3h3V6h3v13M10 19v-4q2-3 4 0v4M12 6V2l5 1-5 2',
  deal:'M12 3v17M4 7l16-2M8 21h8M6 8l-4 7h8L6 8Zm12-2-4 7h8l-4-7ZM2 15q4 4 8 0m4-2q4 4 8 0',
  diplomacy:'M4 20l6-5-2-3 6-4 1-4 6-1-3 6-3 1-1 5-4 1M6 8L2 9l3 4h4M16 17l4-3 1 5-5 2z',
  victory:'M6 3h12v4q0 8-6 9Q6 15 6 7ZM5 5H2q0 7 6 7m11-7h3q0 7-6 7M12 16v4m-5 1h10',
  help:'M12 7Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 2v13M6 9l3 1M6 13l3 1M15 10l3-1M15 14l3-1',
  file:'M4 4h13l3 4v12H4ZM7 4v6h9V4M8 20v-6h8v6',
  h7Menu:'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
  contact:'M21 12A9 9 0 1 1 3 12a9 9 0 1 1 18 0M12 1v4m0 14v4M1 12h4m14 0h4M8 16l2.3-6L16 8l-2.3 6Z',
  money:'M21 12A9 9 0 1 1 3 12a9 9 0 1 1 18 0M12 7l4 5-4 5-4-5Z',
  close:'M6 6l12 12M6 18 18 6'
 };
 const icon=id=>'<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+(icons[id]||icons.contact)+'"/></svg>';
 const shortcuts={research:'T',civics:'V',civ:'P',deal:'B',diplomacy:'D',contact:'J',help:'H'};
 function mount(){
  const nav=document.querySelector('body>header .nav');
  contactsBtn=document.createElement("button");contactsBtn.dataset.journey="ledger";contactsBtn.textContent="Journal";contactsBtn.id="journey";
  nav.querySelector('[data-act="diplomacy"]').before(contactsBtn);
  nav.append(nav.querySelector('[data-act^="deal"]'),nav.querySelector('[data-act="victory"]'),nav.querySelector('[data-act="help"]'),nav.querySelector('[data-act="file"]'),nav.querySelector('[data-act="h7Menu"]'));
  nav.querySelector('[data-act="civics"]').after(nav.querySelector('[data-act="empire"]'));
  for(let el of nav.querySelectorAll("button")){
   const k=el.dataset.act?.split(":")[0]||"contact";
   el.dataset.kind=k;el.title=el.textContent+(shortcuts[k]?"  "+shortcuts[k]:"");
   el.insertAdjacentHTML("afterbegin",icon(k));
  }
  notice=document.createElement("aside");notice.id="logbookArrival";notice.setAttribute("role","status");notice.hidden=true;$("chart").append(notice);
 }
 const located=(i)=>G.seen[i]&&Number.isInteger(i);
 function stamp(f,c){
  return (c.via==="unit"?"Met a unit":"Spotted a city")+" · Turn "+c.turn;
 }
 function ledger(){
  if(!G||inLobby)return;
  dismiss();unread=false;contactsBtn.classList.remove("hasDispatch");
  const pad=known.map(f=>{
   const a=FA[f],first=G.intel.contacts[f];
   return '<section class="journeyEntry"><div class="line"><div class="row">'+portrait(f,47)+'<div><h3>'+a.name+' · '+a.displayLeader+'</h3><small>'+stamp(f,first)+'</small></div></div>'+button("nation:"+f,"Profile ›","small")+'</div>'+Intel.summary(f)+'</section>';
  });
  const records=known.flatMap(f=>Intel.knownTowns(f));
  const observed=G.seen.reduce((s,t)=>s+Number(t),0);
  show("Exploration Journal",'<div class="stack journal"><div class="journalTotal"><div>Tiles explored<b>'+observed+' / '+G.seen.length+'</b></div><div>Civilizations met<b>'+known.length+' / '+opponents.length+'</b></div><div>Foreign cities<b>'+records.length+'</b></div></div>'+
   '<p>Encounter a unit to meet its civilization. Cities appear here only when you see them. If you lose sight of a city, its last known details stay in the journal.</p>'+
   (pad.length?pad.join(""):'<div class="journalEmpty">'+icon("contact")+'<h3>No contacts yet</h3><p>Send a unit toward the fog. Scouts see farther than most units.</p></div>')+
   '<div class="row grow">'+button("diplomacy","Diplomacy") +button("log","World History")+button("close","Back to map","primary")+'</div></div>');
 }
 function dismiss(){
  clearTimeout(timeout);anchor=null;if(notice){notice.hidden=true;notice.innerHTML=""}
 }
 function arrival(all){
  const a=all.find(c=>c.via!=="discovery")||all[0],f=a.f,who=FA[f];
  const first=a.via!=="discovery",town=a.via==="unit"?null:Intel.city(a.i);
  const headline=first?"First contact":"City discovered";
  const name=first?who.name+" · "+who.displayLeader:(town?(globalThis.HexNames?.city?.(town.name)??town.name):null)||who.name;
  const sub=town?"City recorded: "+(globalThis.HexNames?.city?.(town.name)??town.name)+".":"You met a unit from "+who.name+". Diplomacy is now available.";
  dismiss();anchor=located(a.i)?a.i:null;unread=true;contactsBtn.classList.add("hasDispatch");
  notice.innerHTML=portrait(f,50)+'<div class="arrivalCopy"><small>'+headline+' · Turn '+a.turn+(all.length>1?" and "+(all.length-1)+" more":"")+'</small><strong>'+safe(name)+'</strong><span>'+safe(sub)+'</span></div>'+
    '<div class="arrivalActions"><button data-journey="dismiss" aria-label="Dismiss discovery">'+icon("close")+'</button><button data-journey="ledger">Open Journal</button>'+(anchor!==null?'<button data-journey="goto">Locate</button>':'')+'</div>';
  notice.hidden=false;timeout=setTimeout(dismiss,8000)
 }
 function refresh(){
  if(!contactsBtn)mount();
  if(owner!==G){owner=G;dismiss();unread=false}
  const glyphs=["contact","money","research","civics","empire"];
  $("stats").querySelectorAll(":scope>div").forEach((el,i)=>{el.insertAdjacentHTML("afterbegin",icon(glyphs[i]))});
  const events=Intel.consume();
  known=opponents.filter(f=>!!G.intel.contacts[f]).sort((a,b)=>G.intel.contacts[a].turn-G.intel.contacts[b].turn);
  if(G.end)dismiss();
  else if(events?.length)arrival(events);
  contactsBtn.title="Exploration Journal · Contacts: "+known.length+" / "+opponents.length+" · J";
  contactsBtn.classList.toggle("hasDispatch",unread&&!G.end);
  contactsBtn.setAttribute("aria-label",contactsBtn.title);
 }
 document.addEventListener("click",e=>{
  const a=e.target.closest("[data-journey]")?.dataset.journey;
  if(inLobby||!G||!a)return;
  e.target.closest("button")?.blur();
  if(a==="ledger")ledger();
  else if(a==="goto"&&anchor!==null&&located(anchor)){
    const i=anchor;dismiss();if(survey)survey=null;flip(i,false,true)
  }else dismiss()
 });
 window.addEventListener("keydown",e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||inLobby||!G||modal.open||e.target.closest?.("button,input,select,textarea,[contenteditable=true]"))return;
  if(e.key.toLowerCase()==="j"){e.preventDefault();ledger()}
 });
 return {refresh,prepare:()=>{if(!contactsBtn)mount()}};
})();
