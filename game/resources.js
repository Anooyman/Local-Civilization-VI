"use strict";
// 离线版《文明 VI》 v1.0 | Shared by both localizations. No UI, renderer or map-state dependencies at load time.
// Display and player previews must use visible; simulation uses known. raw is for loading/validation only.
const Resource14=(()=>{
  const defs=Object.create(null);
  // Abstract terrain codes: g = open grass/plains, h = hills, f = woods, j = rainforest,
  // a = dry sand, d/p = desert/grass floodplain, w = coast, r = reef.
  const F=[1], P=[0,1], S=[0,0,1], G2=[0,0,0,2], G3=[0,0,0,3], C=[0,0,0,0,1],
        B=[0,0,0,0,0,1], FG=[1,0,0,1], PG=[0,1,0,1], FP=[1,1];
  function add(kind,k,zh,en,imp,sites,y,tech="",rate=0){
    const bonus=Object.freeze(Array.from({length:6},(_,n)=>y[n]||0));
    defs[k]=Object.freeze({id:k,kind,zh,en,imp,sites,tech,rate,yield:bonus});
  }
  const strategic=(...x)=>add("strategic",...x), luxury=(...x)=>add("luxury",...x), bonus=(...x)=>add("bonus",...x);
  strategic("horses","马","Horses","pasture","g",FP,"animal",2);
  strategic("iron","铁","Iron","mine","h",S,"bronze",2);
  strategic("niter","硝石","Niter","mine","agp",FP,"militaryEngineering",2);
  strategic("coal","煤","Coal","mine","hf",[0,2],"foundry",3);
  strategic("oil","石油","Oil","oilWell","ad",[0,3],"refining",3);
  strategic("aluminum","铝","Aluminum","mine","agj",S,"radio",2);
  strategic("uranium","铀","Uranium","mine","aghfj",[0,2],"combinedArms",3);

  luxury("salt","盐","Salt","saltern","ag",FG);
  luxury("silk","丝绸","Silk","plantation","f",C);
  luxury("amber","琥珀","Amber","mine","fj",C);
  luxury("citrus","柑橘","Citrus","plantation","g",[2]);
  luxury("cocoa","可可","Cocoa","plantation","j",G3);
  luxury("coffee","咖啡","Coffee","plantation","gj",C);
  luxury("cotton","棉花","Cotton","plantation","gpd",G3);
  luxury("diamonds","钻石","Diamonds","mine","hj",G3);
  luxury("dyes","染料","Dyes","plantation","fj",B);
  luxury("furs","毛皮","Furs","camp","f",FG);
  luxury("gypsum","石膏","Gypsum","quarry","hg",PG);
  luxury("honey","蜂蜜","Honey","camp","g",[2]);
  luxury("incense","熏香","Incense","plantation","ag",B);
  luxury("ivory","象牙","Ivory","camp","aghjf",PG);
  luxury("jade","玉石","Jade","mine","g",C);
  luxury("marble","大理石","Marble","quarry","gh",C);
  luxury("mercury","水银","Mercury","mine","g",S);
  luxury("olives","橄榄","Olives","plantation","g",PG);
  luxury("pearls","珍珠","Pearls","fishery","w",B);
  luxury("silver","白银","Silver","mine","a",G3);
  luxury("spices","香料","Spices","plantation","fj",[2]);
  luxury("sugar","糖","Sugar","plantation","dp",[2]);
  luxury("tea","茶叶","Tea","plantation","gh",S);
  luxury("tobacco","烟草","Tobacco","plantation","gfj",B);
  luxury("truffles","松露","Truffles","camp","fj",G3);
  luxury("turtles","海龟","Turtles","fishery","r",S);
  luxury("whales","鲸鱼","Whales","fishery","w",PG);
  luxury("wine","葡萄酒","Wine","plantation","gf",FG);

  bonus("stone","石材","Stone","quarry","gh",P);
  bonus("fish","鱼","Fish","fishery","w",F);
  bonus("bananas","香蕉","Bananas","plantation","j",F);
  bonus("cattle","牛","Cattle","pasture","g",F);
  bonus("copper","铜","Copper","mine","h",G2);
  bonus("crabs","螃蟹","Crabs","fishery","w",G2);
  bonus("deer","鹿","Deer","camp","f",P);
  bonus("maize","玉米","Maize","farm","g",G2);
  bonus("rice","大米","Rice","farm","g",F);
  bonus("sheep","羊","Sheep","pasture","h",F);
  bonus("wheat","小麦","Wheat","farm","gdp",F);
  Object.freeze(defs);
  const groups=Object.create(null), all=Object.freeze(Object.keys(defs));
  for(const kind of ["strategic","luxury","bonus"])groups[kind]=Object.freeze(all.filter(k=>defs[k].kind===kind));
  const ids=kind=>kind===undefined?all:groups[kind]||[];
  const name=(k,en=false)=>defs[k]?.[en?"en":"zh"]||"";
  const gates=Object.freeze({farm:"",mill:"construction",mine:"mining",quarry:"mining",saltern:"mining",
    plantation:"fields",pasture:"animal",camp:"animal",fishery:"sailing",oilWell:"refining"});
  const impTech=imp=>Object.hasOwn(gates,imp)?gates[imp]:"";

  function raw(i,s=G){
    const t=s?.map?.[i];if(!t)return "";
    const k=t.deposit14||t.res||t.bonus14||t.seaResource||(t.stone?"stone":"");
    if(k)return k;
    // Preserve the original coal calculation ONLY for imported maps. No reroll on upgrade.
    if(!s.resources14&&t.type==="hill"&&!t.feature){
      let h=Math.imul((i+7)^s.seed,0x45d9f3b);
      h=Math.imul(h^(h>>>16),0x45d9f3b);
      if(((h^(h>>>16))>>>0)%5===0)return "coal";
    }
    return "";
  }
  function known(i,f=0,s=G){
    const k=raw(i,s),d=defs[k];
    return d&&(!d.tech||s.ps?.[f]?.tech?.includes(d.tech))?k:"";
  }
  const visible=(i,f=0,s=G)=>s?.seen?.[i]?known(i,f,s):"";
  const improvement=(i,f=0,s=G)=>defs[known(i,f,s)]?.imp||"";
  function habitat(t){
    if(t.s||t.feature==="geothermal")return "";
    if(t.type==="sea")return t.feature==="reef"?"r":"w";
    if(t.type==="forest")return t.feature==="rainforest"?"j":"f";
    if(t.type==="hill")return "h";
    if(t.type==="sand")return t.floodplain?"d":"a";
    if(t.type==="grass")return t.floodplain?"p":"g";
    return "";
  }
  function valid(s){
    if(!s||!Array.isArray(s.map)||s.resources14!==undefined&&typeof s.resources14!=="boolean")return false;
    return s.map.every((t,i)=>{
      if(!t||t.stone!==undefined&&typeof t.stone!=="boolean")return false;
      let n=+!!t.stone;
      for(const v of [t.res,t.seaResource,t.deposit14,t.bonus14]){
        if(v!==undefined&&typeof v!=="string")return false;
        if(v)n++;
      }
      if(n>1)return false;
      const k=raw(i,s),d=defs[k];
      if(t.imp==="quarry"&&d?.imp!=="quarry")return false;
      if(t.imp==="fishery"&&d?.imp!=="fishery")return false;
      if(t.imp==="oilWell"&&d?.imp!=="oilWell")return false;
      if(!s.resources14)return !t.deposit14&&!t.bonus14&&(!t.res||["iron","salt","silk"].includes(t.res))&&
          (!t.seaResource||t.seaResource==="fish"&&t.type==="sea");
      if(!n)return true;
      const loc=habitat(t);
      if(!d||!loc||!d.sites.includes(loc))return false;
      if(t.type==="sea")return t.seaResource===k;
      if(d.kind==="strategic")return t.deposit14===k;
      if(d.kind==="luxury")return t.res===k;
      return k==="stone"?!!t.stone:t.bonus14===k;
    });
  }
  // Distribution is deliberately isolated from terrain generation and the simulation RNG.
  function generate(s){
    if(s.resources14)throw Error("Only generate deposits when founding a world.");
    const {map,starts}=s, W=TIDAL_MAP.sizes[s.size][0], N=map.length;
    let state=(s.seed^0x6b7e2b19)>>>0;
    function rng(){
      state=(state+0x9e3779b9)>>>0;
      let z=Math.imul(state^(state>>>16),0x7feb352d);
      z=Math.imul(z^(z>>>15),0x846ca68b);
      return ((z^(z>>>16))>>>0)/4294967296;
    }
    function shuffled(src){
      const a=[...src];
      for(let j=a.length-1;j>0;j--){const n=Math.floor(rng()*(j+1));[a[j],a[n]]=[a[n],a[j]]}
      return a;
    }
    const ids=map.map((_,i)=>i), y=ids.map(i=>Math.floor(i/W)), q=ids.map(i=>i%W-(y[i]>>1));
    function dist(i,j){
      const u=q[i]-q[j],v=y[i]-y[j];return Math.max(Math.abs(u),Math.abs(v),Math.abs(u+v));
    }
    const adj=ids.map(i=>[i-1,i+1,i-W,i+W,i-W-1,i-W+1,i+W-1,i+W+1].filter(j=>j>=0&&j<N&&dist(i,j)===1));
    const locked=new Set(starts.flatMap(a=>[a.i,a.settler,a.via,a.site]));
    // Leave at least one open water tile for each coastal start.
    for(const a of starts){
      const harbor=adj[a.i].find(j=>map[j].type==="sea"&&!map[j].feature&&!map[j].seaResource);
      if(harbor!==undefined)locked.add(harbor);
    }
    const loc=map.map((t,i)=>locked.has(i)?"":habitat(t));
    const land=ids.filter(i=>loc[i]&&map[i].type!=="sea"),water=ids.filter(i=>loc[i]&&map[i].type==="sea"&&adj[i].some(j=>map[j].type!=="sea"));
    const picks=Array(N).fill(""),count=Object.create(null),placed=Object.create(null);
    const fits=(i,k)=>!picks[i]&&loc[i]&&defs[k].sites.includes(loc[i]);
    function put(i,k){
      picks[i]=k;count[k]=(count[k]||0)+1;(placed[k]??=[]).push(i);
    }
    function best(src,score){
      let sel,top=-Infinity;
      for(const x of src){const v=score(x);if(v>top){sel=x;top=v}}
      return sel;
    }
    const regions=ids.map(i=>best(starts.map((_,idx)=>idx),idx=>-dist(i,starts[idx].i)));
    const local=starts.map(()=>new Set());
    const ring=ids.map(i=>dist(i,starts[regions[i]].i));
    // Retain all original stone and reserve one plausible early iron source per capital.
    // The iron is not pinned to the builder: hills in the next two rings are candidates.
    for(const i of land)if(map[i].stone)put(i,"stone");
    for(const a of shuffled(starts)){
      const nearby=land.filter(i=>dist(i,a.i)<=3&&fits(i,"iron"));
      const i=best(nearby,j=>rng()+(dist(a.i,j)<=2?.3:0));
      if(i!==undefined)put(i,"iron");
    }
    const strategicOrder=["oil","horses","coal","niter","aluminum","uranium","iron"];
    const density={oil:.013,horses:.019,coal:.019,niter:.016,aluminum:.014,uranium:.010,iron:.021};
    const targets=Object.fromEntries(strategicOrder.map(k=>[k,Math.max(2,Math.round(land.length*density[k]),
      k==="horses"||k==="coal"?starts.length:0)]));
    function spread(k,candidates){
      return best(candidates,i=>{
        if(!fits(i,k))return -Infinity;
        const distance=(placed[k]||[]).reduce((m,j)=>Math.min(m,dist(i,j)),7);
        return rng()*4+distance-(ring[i]===1?3:0)-adj[i].filter(j=>picks[j]).length*.7;
      });
    }
    // Restrictive terrain first. Limit early per-capital saturation and avoid same-kind clusters.
    for(let n=0;n<Math.max(...Object.values(targets));n++)for(const k of strategicOrder){
      if((count[k]||0)>=targets[k])continue;
      const j=spread(k,land);if(j!==undefined)put(j,k);
    }
    const lux=groups.luxury.filter(k=>defs[k].imp!=="fishery");
    const food=groups.bonus.filter(k=>defs[k].imp!=="fishery"&&k!=="stone");
    function resource(i,options,regional){
      const k=best(options,k=>{
        if(!fits(i,k))return -Infinity;
        const same=adj[i].some(j=>picks[j]===k);
        return rng()*3+(regional&&local[regions[i]].has(k)?1.9:0)-(count[k]||0)*.38-(same?5:0)
          +(map[i].res===k?.65:0);
      });
      if(k){put(i,k);if(regional)local[regions[i]].add(k)}
      return k;
    }
    // One visible amenity within the initial claim, distinct regional trade specialties thereafter.
    for(const a of shuffled(starts)){
      const candidates=adj[a.i].filter(i=>map[i].type!=="sea"&&!locked.has(i)&&!picks[i]&&loc[i]);
      const j=best(candidates,i=>rng()+Number(!!map[i].res));
      if(j!==undefined)resource(j,lux,true);
    }
    function fill(keys,target,regional){
      let slots=target;
      for(const k of shuffled(keys)){
        if(!slots||count[k])continue;
        const j=spread(k,land);
        if(j!==undefined){
          put(j,k);if(regional)local[regions[j]].add(k);
          slots--;
        }
      }
      const candidates=shuffled(land).filter(i=>!picks[i]&&ring[i]>1);
      const pressure=i=>adj[i].filter(j=>picks[j]).length;
      candidates.sort((a,b)=>pressure(a)-pressure(b));
      for(const i of candidates){
        if(!slots)break;
        if(resource(i,keys,regional))slots--;
      }
    }
    fill(food,Math.round(land.length*.090),false);
    fill(lux,Math.round(land.length*.083),true);
    const offshore=shuffled(water);
    for(const i of offshore){
      if(loc[i]==="r"){if(rng()<.21)put(i,"turtles");continue}
      if(map[i].seaResource||rng()<.105)resource(i,rng()<.27?["pearls","whales"]:["fish","crabs"],false);
    }
    return picks;
  }
  function populate(s){
    if(s.resources14)return s;
    const picks=generate(s);
    s.map.forEach((t,i)=>{
      const k=picks[i];
      t.res="";delete t.stone;delete t.seaResource;
      if(!k)return;
      if(defs[k].kind==="strategic")t.deposit14=k;
      else if(t.type==="sea")t.seaResource=k;
      else if(defs[k].kind==="luxury")t.res=k;
      else if(k==="stone")t.stone=true;
      else t.bonus14=k;
    });
    s.resources14=true;
    return s;
  }
  return Object.freeze({defs,ids,name,impTech,raw,known,visible,improvement,generate,populate,valid});
})();
