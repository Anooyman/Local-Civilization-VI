// 离线版《文明 VI》 v1.0 · 制图局 | odd-r；所有地理状态均写进普通对象，读档不再消耗随机数。
const TIDAL_MAP=(()=>{
  "use strict";
  const sizes=Object.freeze({small:Object.freeze([23,17,3,4]),standard:Object.freeze([31,21,4,6]),large:Object.freeze([45,31,5,7]),huge:Object.freeze([57,39,6,8])});
  const types=Object.freeze(["heartland","coast","rift","continents","islands"]);
  const ids={
    rome:"plain",egypt:"river",china:"mixed",greece:"mixed",japan:"plain",norway:"port",
    mali:"sand",inca:"hill",england:"port",mongolia:"plain",persia:"sand",maya:"forest"
  };
  function stream(seed){
    let state=seed>>>0;
    return ()=>{
      state=(state+0x9e3779b9)>>>0;
      let v=Math.imul(state^(state>>>16),0x21f0aaad);
      v=Math.imul(v^(v>>>15),0x735a2d97);
      return ((v^(v>>>15))>>>0)/4294967296;
    };
  }
  // 河流以格心线表示：平坦草地/沙漠上的河道为泛滥平原。是否穿越两边另行检查。
  // 读入存档时只派生这一标记，不增删资源、地形或城市。
  function markFloodplains(tiles){
    for(const t of tiles)if(t.river&&!t.feature&&(t.type==="grass"||t.type==="sand"))t.floodplain=true;
    return tiles;
  }
  function generate(options={}){
    // 罕见的狭湾组合若不满足间距和港址限制，沿同一条种子序列重试，不降低公平要求。
    for(let salt=0;salt<32;salt++){
      const map=chart(options,salt);
      if(map)return map;
    }
    throw Error("No valid starting positions found on this map.");
  }
  function chart({seed=0,size="small",type="heartland",civs},salt){
    if(!Object.hasOwn(sizes,size)||!types.includes(type))throw Error("Unknown map size or type.");
    const small=size==="small",coast=type==="coast",rift=type==="rift",heart=type==="heartland";
    const [W,H,minF,maxF]=sizes[size],N=W*H,F=civs?.length;
    if(!Array.isArray(civs)||F<minF||F>maxF)throw Error("This map size does not support that number of civilizations.");
    const all=Array.from({length:N},(_,i)=>i),xs=all.map(i=>i%W),ys=all.map(i=>i/W|0),qs=all.map(i=>xs[i]-(ys[i]>>1));
    const dist=(i,j)=>Math.max(Math.abs(qs[i]-qs[j]),Math.abs(ys[i]-ys[j]),Math.abs(qs[i]-qs[j]+ys[i]-ys[j]));
    const adj=all.map(i=>{
      const x=xs[i],y=ys[i],e=x+(y&1),w=e-1;
      return [[x+1,y],[e,y+1],[w,y+1],[x-1,y],[w,y-1],[e,y-1]].filter(([u,v])=>u>=0&&u<W&&v>=0&&v<H).map(([u,v])=>u+W*v);
    });
    const depth=all.map(i=>Math.min(xs[i],ys[i],W-1-xs[i],H-1-ys[i]));
    const blank=()=>({type:"sea",s:"",res:"",owner:-1,claim:-1,imp:"",river:false,up:-1,out:-1});
    const tiles=all.map(blank),on=all.map(i=>depth[i]>0);
    const dice=stream((seed>>>0)+Math.imul(salt,0x1e35a7bd)),rand=n=>Math.floor(dice()*n);
    const choose=a=>a[rand(a.length)];
    function shuffle(a){for(let i=a.length-1;i>0;i--){let j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
    function maxBy(a,score){let x,v=-Infinity;for(let i of a){let k=score(i);if(k>v){x=i;v=k}}return x}
    function noise(scale){
      const a=all.map(()=>dice()*2-1),mix=(u,v,t)=>u+(v-u)*t;
      return all.map(i=>{
        const u=(xs[i]+(ys[i]&1)*.5)/scale,v=ys[i]/scale,j=(u|0)+W*(v|0);
        return mix(mix(a[j],a[j+1],u%1),mix(a[j+W],a[j+W+1],u%1),v%1);
      });
    }
    const big=size==="large"||size==="huge", water=["continents","islands"].includes(type), islands=type==="islands";
    let homes=[],parts=[],homeOf,supplies=[];
    // Split worlds are made from independently eroded elliptical regions. No component is
    // accidentally bridged, and coast ring navigation remains a derived rule.
    function arch(){
      on.fill(false);
      const vertical=islands||dice()<(small?.89:.70),A=vertical?W:H,B=vertical?H:W;
      let profile=[];
      if(!islands){
        const off=(dice()-.5)*A*.07,gap=Math.max(2,Math.min(4,Math.round(A*.085)));
        for(let side of [-1,1])profile.push({
          u:A*(side<0?.248:.752)+off,v:B*(.49+(dice()-.5)*.11),a:A*.30,b:B*(.428+dice()*.048),
          mask:(u,v)=>{const axis=(A-1)*.5+off+1.5*Math.sin(v*.32+.5)+Math.cos(v*.17+salt);
            return side*(u-axis)>=gap+.1}
        });
      }else{
        const quadrants=shuffle([[-1,-1],[1,-1],[1,1],[-1,1]]);
        for(let [a,b] of quadrants.slice(0,small?2:size==="huge"?4:3)){
          profile.push({u:A*(a<0?.246:.754)+(dice()-.5)*A*.06,v:B*(b<0?.25:.75)+(dice()-.5)*B*.055,
             a:A*((small?.211:.181)+dice()*.037),b:B*((small?.253:.199)+dice()*.034),
             mask:(u,v)=>a*(u-(A-1)*.5)>=(small?1.95:2.55)&&b*(v-(B-1)*.5)>=(small?1.25:1.75)});
        }
      }
      const claim=new Int8Array(N).fill(-1);
      const clouds=noise(big?6:4.7),dents=noise(2.2);
      for(let i of all){
        if(!depth[i])continue;
        const u=vertical?xs[i]+(ys[i]&1)*.5:ys[i],v=vertical?ys[i]:xs[i]+(ys[i]&1)*.5;
        let val=Infinity;
        for(let k=0;k<profile.length;k++){
          const p=profile[k];
          if(!p.mask(u,v))continue;
          const q=((u-p.u)/p.a)**2+((v-p.v)/p.b)**2;
          if(q<val){claim[i]=k;val=q}
        }
        if(val>1+clouds[i]*(islands?.45:.31)+dents[i]*.23)claim[i]=-1;
      }
      const outline=new Set();
      for(let i of all)if(claim[i]>=0&&adj[i].some(j=>claim[j]>=0&&claim[j]!==claim[i]))outline.add(i);
      for(let i of outline)claim[i]=-1;
      for(let k=0;k<profile.length;k++){
        let biggest=[];
        for(let i of all)if(claim[i]===k){
          const q=[i];claim[i]=-1;
          for(let n=0;n<q.length;n++)for(let j of adj[q[n]])if(claim[j]===k){q.push(j);claim[j]=-1}
          if(q.length>biggest.length)biggest=q;
        }
        if(biggest.length<(small?33:39))return false;
        homes.push(biggest);for(let i of biggest)on[i]=true;
      }
      // Supply islands extend existing shoals; each is a true detached component with a
      // trusted landfall and a small hinterland. Reserve some oceans for Astronomy.
      function shallowConnect(){
        const shoal=all.map(i=>on[i]||adj[i].some(j=>on[j])),seen=new Set([homes[0][0]]);
        for(let i of seen)for(let j of adj[i])if(shoal[j])seen.add(j);
        return homes.every(a=>seen.has(a[0]))||!islands&&seen.has(homes[1][0]);
      }
      if(shallowConnect())return false;
      const wanted=islands?(small?2:size==="standard"?3:size==="large"?4:5):big?2:0;
      if(wanted){
        for(let k=0;k<wanted;k++){
          const coastSteps=new Int16Array(N).fill(999),q=all.filter(i=>on[i]);
          for(const i of q)coastSteps[i]=0;
          for(let n=0;n<q.length;n++)for(const j of adj[q[n]])if(coastSteps[j]>coastSteps[q[n]]+1){coastSteps[j]=coastSteps[q[n]]+1;q.push(j)}
          const radius=small?2:size==="huge"?4:3;
          const pool=all.filter(i=>depth[i]>=2&&coastSteps[i]>=4&&coastSteps[i]<=radius+3);
          let wins;
          for(let tries=0;tries<24&&!wins;tries++){
            if(!pool.length)break;
            const i=pool.splice(rand(pool.length),1)[0];
            const limit=2+(small?.45:1.55)*dice()+(radius===4?.65:0);
            const avail=j=>depth[j]>0&&coastSteps[j]>=3&&dist(i,j)<=limit+(dents[j]*.66);
            const a=[i],seen=new Set(a);
            for(let n=0;n<a.length;n++)for(let j of adj[a[n]])if(!seen.has(j)&&avail(j)){a.push(j);seen.add(j)}
            if(a.length>=5&&a.some(j=>coastSteps[j]===3)&&a.some(j=>adj[j].filter(t=>seen.has(t)).length>=3))wins=a;
          }
          if(wins){
            for(let i of wins)on[i]=true;
            if(shallowConnect())for(let i of wins)on[i]=false;else supplies.push(wins);
          }
        }
      }
      if(islands&&!supplies.length)return false;

      parts=[...homes,...supplies];
      homeOf=new Int8Array(N).fill(-1);
      for(let k=0;k<parts.length;k++)for(let i of parts[k])homeOf[i]=k;
      return true;
    }

    // 海岸侵蚀。以边缘高度和多尺度噪声决定侵蚀顺序；候选格邻陆须为连续弧，杜绝断岛。
    // 裂谷的两道陆桥强制保留，桥间是内海。纵向、横向断层都可能出现。
    const locked=new Set(),corridors=[],cut=all.map(()=>0);
    const vertical=rift?dice()<.68:dice()<.74;
    const L=vertical?H:W,B=vertical?W:H;
    const index=(u,v)=>vertical?u+W*v:v+W*u;
    if(water){if(!arch())return null}
    else if(rift){
      let j=(B>>1)+rand(5)-2;
      const a=Math.round(L*.30)+rand(3)-1,b=Math.round(L*.66)+rand(3)-1;
      for(let v=1;v<L-1;v++){
        j=Math.max(Math.floor(B*.34),Math.min(Math.ceil(B*.66),j+rand(3)-1));
        const bridge=v===a||v===a+1||v===b||v===b+1;
        if(bridge){
          for(let u=j-3;u<=j+3;u++)locked.add(index(u,v));
          if(v===a||v===b)corridors.push(index(j,v));
        }else {const width=rand(2);for(let u=j-1;u<=j+width;u++)on[index(u,v)]=false}
      }
    }else if(coast){
      // 从两侧交错切入狭湾，半岛和岬角保留蜿蜒的陆路。
      const n=Math.max(4,Math.round(B/4.3)),flip=rand(2);
      for(let k=0;k<n;k++){
        let u=Math.round((k+.5)*B/n)+rand(3)-1;
        const length=Math.floor(L*(.32+dice()*.31));
        for(let v=1;v<=length;v++){
          if(dice()<.37)u+=rand(2)*2-1;
          u=Math.max(2,Math.min(B-3,u));
          let row=(k+flip)%2?v:L-1-v;
          for(let x=u-2;x<=u+2;x++){
            const i=index(x,row);
            cut[i]=Math.max(cut[i],6.8-2.7*Math.abs(x-u)-1.4*v/length);
          }
        }
      }
    }
    const broad=noise(5),detail=noise(2.2);
    const resistance=all.map(i=>{
      const x=xs[i],y=ys[i];
      const corner=Math.max(0,5-Math.min(x,W-1-x)-Math.min(y,H-1-y));
      return Math.min(depth[i],coast?4:7)*(heart?1.58:1)-corner*.68+2.7*broad[i]+1.62*detail[i]+.92*dice()-cut[i];
    });
    const desired=Math.round(N*(heart?.653+.052*dice():coast?.449+.051*dice():.557+.049*dice()));
    const inside=all.filter(i=>on[i]&&!locked.has(i));
    let total=on.filter(Boolean).length;
    const open=all.map(i=>adj[i].reduce((n,j)=>n+!on[j],0));
    while(!water&&total>desired){
      let winner=-1,low=Infinity;
      for(let i of inside){
        if(!on[i]||!open[i])continue;
        let s=resistance[i]-(coast?.21:.50)*open[i];
        if(s>=low)continue;
        let arcs=0,ring=adj[i];
        for(let k=0;k<6;k++)if(on[ring[k]]&&!on[ring[(k+1)%6]])arcs++;
        if(arcs!==1)continue;
        low=s;winner=i;
      }
      if(winner<0)break;
      on[winner]=false;total--;for(let j of adj[winner])open[j]++;
    }
    const land=all.filter(i=>on[i]),around=adj.map(a=>a.filter(i=>on[i])),shore=land.filter(i=>open[i]);
    function steps(sources){
      let d=new Int16Array(N).fill(999),q=sources.slice();
      for(let i of q)d[i]=0;
      for(let k=0;k<q.length;k++){let i=q[k];for(let j of around[i])if(d[j]===999){d[j]=d[i]+1;q.push(j)}}
      return d;
    }
    const inland=steps(shore);
    // 河源在分水岭上，河道沿到海岸的最短水程严格下降，因此没有环、断流和跨海河。
    let sources=[],riverCount=(small?5:size==="standard"?7:size==="large"?11:15)+(coast?2:0);
    const riverSpace=all.map(()=>14);
    for(let n=0;n<riverCount;n++){
      const basin=water&&n<homes.length?homes[n]:land;
      let i=maxBy(basin,j=>inland[j]>0&&riverSpace[j]>=3?Math.min(7,riverSpace[j])+.96*inland[j]+dice()*1.8:-Infinity);
      if(i===undefined){if(water)continue;break}
      let run=[i];
      while(inland[i]>0){
        let j=maxBy(around[i],j=>inland[j]===inland[i]-1&&!tiles[j].river?Math.min(4,riverSpace[j])*.42+dice():-Infinity);
        if(j===undefined)break;
        run.push(j);i=j;
      }
      if(!open[i])continue;
      run.push(choose(adj[i].filter(j=>!on[j])));
      for(let k=0;k<run.length-1;k++){
        const j=run[k];Object.assign(tiles[j],{river:true,up:k?run[k-1]:-1,out:run[k+1]});
        for(let t of land)riverSpace[t]=Math.min(riverSpace[t],dist(j,t));
      }
      sources.push(run[0]);
    }
    // 地貌以局部气候成片变化，高地偏矿，海岸偏盐，平原偏林田。
    const height=noise(3.2),rain=noise(4.2);
    for(let i of land){
      const t=tiles[i];
      const upland=dice()+height[i]*.32+(t.river?(t.up<0?.14:-.19):0);
      const ridge=water&&!islands?(homeOf[i]===(seed&1)?.775:.863):rift?.565:coast?.81:.828;
      if(upland>ridge)t.type=dice()<(rift?.27:.22)?"crystal":"hill";
      else{
        let arid=dice()+rain[i]*.32+(open[i]?(coast||islands?.17:.045):0)-(t.river?.10:0);
        t.type=arid>(coast||islands?.865:.909)?"sand":arid<(heart?.32:.41)?"forest":"grass";
      }
    }

    // 落位。第二、三圈只计可经陆地抵达的位置；先落实临河、临海等硬约束。
    const bias=civs.map(id=>Object.hasOwn(ids,id)?ids[id]:"mixed");
    const cand=[];
    for(let i of land){
      if(around[i].length<4||depth[i]<2||water&&homeOf[i]>=homes.length)continue;
      let ring2=new Set(),paths=[];
      for(let s of around[i])for(let via of around[s]){
        if(dist(via,i)!==2)continue;
        ring2.add(via);
        for(let site of around[via])if(dist(site,i)===3&&around[site].length>=4)paths.push({settler:s,via,site});
      }
      if(!paths.length||ring2.size+around[i].length<9)continue;
      const scan=[...around[i],...ring2],count=k=>scan.filter(j=>tiles[j].type===k).length;
      const h=count("hill"),a=count("sand"),f=count("forest"),g=count("grass"),port=!!open[i]&&around[i].some(j=>open[j]);
      cand.push({i,ring2:[...ring2],paths,port,score:{
        plain:g*.45+around[i].length,mixed:Math.min(h,3)+Math.min(g,4),
        sand:Math.min(a,5)*1.3,hill:Math.min(h,6)*1.1,forest:Math.min(f,7),
        river:tiles[i].river?7:0,port:port?6:0
      }});
    }
    const pools=bias.map((b,f)=>cand.filter(c=>{
      if(b==="river")return tiles[c.i].river;
      if(b==="port")return c.port&&(civs[f]!=="england"||around[c.i].some(j=>open[j]>=2));
      return around[c.i].length>=5;
    }));
    if(pools.some(a=>!a.length))return null;
    const minSep=(small?8:size==="standard"?9:size==="large"?10:11)+(F<=minF?1:0),fields=new Map();
    const counts=water?homes.map((_,k)=>Math.floor(F/homes.length)):null;
    if(water)for(let k of homes.map((a,k)=>k).sort((a,b)=>homes[b].length-homes[a].length).slice(0,F%homes.length))counts[k]++;
    if(water&&homes.some((a,k)=>a.length<counts[k]*(small?19:24)))return null;
    function area(i){if(!fields.has(i))fields.set(i,steps([i]));return fields.get(i)}
    let bases,best=-Infinity;
    for(let attempt=0;attempt<(big?52:48);attempt++){
      const order=shuffle(bias.map((_,f)=>f)).sort((a,b)=>pools[a].length-pools[b].length);
      let picks=[],spread=Infinity,slots=counts?.slice();
      for(let f of order){
        const b=bias[f];
        const c=maxBy(pools[f],v=>{
          let d=picks.reduce((m,p)=>Math.min(m,dist(p.i,v.i)),100);
          if(d<minSep-1||water&&!slots[homeOf[v.i]])return -Infinity;
          let local=v.ring2.length+around[v.i].length;
          let score=Math.min(d,minSep+2)*2.1+v.score[b]*.6+Math.min(local,15)*.29+Math.min(4,depth[v.i])*.26;
          if(water)score+=slots[homeOf[v.i]]*.48;
          return score+dice()*(attempt%3===0?8:4);
        });
        if(!c)break;
        for(let p of picks)spread=Math.min(spread,dist(c.i,p.i));
        picks.push({...c,f});if(water)slots[homeOf[c.i]]--;
      }
      if(picks.length<F)continue;
      // 陆路 Voronoi 面积分配；过于孤立、狭小或独占大片腹地的方案降权。
      let travel=picks.map(p=>area(p.i)),share=Array(F).fill(0);
      for(let j of land){
        let min=999,count=0;
        for(let d of travel){if(d[j]<min){min=d[j];count=1}else if(d[j]===min)count++}
        if(min!==999)for(let k=0;k<F;k++)if(travel[k][j]===min)share[k]+=1/count;
      }
      const quality=picks.reduce((sum,p)=>sum+p.score[bias[p.f]],0)/F;
      let balance=(Math.max(...share)-Math.min(...share))*F/total;
      let stretch=0;
      if(big||water)for(let k=0;k<F;k++){
        const d=Math.min(...picks.filter((p,f)=>f!==k).map(p=>travel[k][p.i]));
        if(d!==999)stretch+=Math.max(0,d-(big?16:14));
      }
      const grade=Math.min(spread,minSep+2)*1.8-12*balance+quality*.54-stretch*(big?.55:.31);
      if(grade>best){best=grade;bases=picks.sort((a,b)=>a.f-b.f)}
    }
    if(!bases)return null;
    const starts=[],reserve=new Set(),caps=bases.map(c=>c.i);
    const ranges=caps.map(area),closest=all.map(i=>Math.min(...ranges.map(d=>d[i])));
    for(let f=0;f<F;f++){
      const b=bias[f],{i,paths,ring2}=bases[f];
      const plan=maxBy(paths,p=>{
        let d=Math.min(...starts.map(c=>dist(c.site,p.site)),...caps.filter(j=>j!==i).map(j=>dist(j,p.site)));
        return d<3?-Infinity:Math.min(5,d)*2+around[p.site].length*.9+(tiles[p.site].river?1.8:0)+(tiles[p.via].type==="grass"?1:0)
              +(tiles[p.settler].type==="grass"?1:0)+dice()*1.8;
      });
      if(!plan)return null;
      const {settler,via,site}=plan;
      const ring=shuffle(around[i].slice()),free=ring.filter(j=>j!==settler);
      const harbor=open[i]?maxBy(ring,j=>open[j]?open[j]+(j===settler?.4:0):-Infinity):undefined;
      const builder=maxBy(free,j=>j===harbor?-Infinity:+(tiles[j].type==="hill")*2-open[j]*.35+dice());
      const scout=maxBy(free,j=>j===builder?-Infinity:around[j].length+dist(j,site)*.8+dice());
      const others=free.filter(j=>j!==builder);
      tiles[i].type=tiles[settler].type=tiles[via].type=tiles[site].type="grass";
      tiles[builder].type="hill";tiles[builder].res="iron";
      if(b==="hill"||b==="mixed")tiles[others[0]].type="hill";
      if(b==="forest")for(let j of others.slice(0,2))tiles[j].type="forest";
      if(b==="plain")for(let j of others.slice(0,2))tiles[j].type="grass";
      if(b==="sand")tiles[others[0]].type="sand";
      const salt=b==="sand"||b==="port"||(b!=="forest"&&dice()<(open[i]?.72:.24));
      const lux=maxBy(others,j=>j===harbor?-Infinity:(tiles[j].type===(salt?"sand":"forest")?4:0)+(salt?open[j]:0)+(tiles[j].type==="hill"?-8:0)+dice());
      if(salt){tiles[lux].type="sand";tiles[lux].res="salt"}
      else {if(!["grass","forest"].includes(tiles[lux].type))tiles[lux].type="forest";tiles[lux].res="silk"}
      // 铜铁、田地、空置区划位与山脉独立占格，港口不压在资源上。
      const crystal=maxBy(ring2,j=>j===via?-Infinity:(tiles[j].type==="crystal"?3:0)+(!tiles[j].river?2:0)+dice());
      tiles[crystal].type="crystal";
      if(b==="sand")tiles[ring2.find(j=>j!==via&&j!==crystal)].type="sand";
      for(let j of [i,...ring,via,site,crystal])reserve.add(j);
      starts.push({i,scout,settler,builder,via,site});
    }
    for(let s of starts){
      const d=steps([s.scout]);
      const j=maxBy(land,i=>reserve.has(i)||closest[i]<3?-Infinity:-Math.abs(3-d[i])*3+dice());
      if(j!==undefined){tiles[j].s="ruin";reserve.add(j)}
    }
    // 奢侈品有产地差异，非每城都供给两种；同类资源适度分散。
    for(let i of shuffle(land.slice())){
      if(reserve.has(i))continue;
      const t=tiles[i];
      if(closest[i]>=3&&dice()<(big?.028:.043)&&!around[i].some(j=>tiles[j].s)){t.s="ruin";continue}
      const kind=t.type==="hill"||t.type==="crystal"?"iron":t.type==="sand"||open[i]?"salt":"silk";
      let chance=kind==="iron"?.25:kind==="salt"?.24:.155;
      if(around[i].some(j=>tiles[j].res===kind))chance*=.29;
      if(dice()<chance)t.res=kind;
    }
    if(water)for(let a of supplies){
      const sites=a.filter(j=>!tiles[j].s);
      const j=maxBy(sites,t=>around[t].length&&!tiles[t].res?around[t].length+dice():-Infinity);
      if(j!==undefined){tiles[j].type="hill";tiles[j].res="iron"}
      const k=maxBy(sites,t=>t===j||!open[t]?-Infinity:around[t].length+dice());
      if(k!==undefined){tiles[k].type="sand";tiles[k].res="salt"}
    }
    // 以山脉替代旧高地。逐座检查各相邻陆格之间是否仍有通路，不能截断大陆。
    const protectedLand=new Set(starts.flatMap(s=>Object.values(s)));
    const blocked=new Set(),natural=stream((seed^0xd4561f)>>>0);
    for(const i of land)if(tiles[i].type==="crystal"){
      const t=tiles[i],neighbors=around[i].filter(j=>!blocked.has(j));
      if(protectedLand.has(i)||t.res||t.s||!neighbors.length){t.type="hill";continue}
      const reach=new Set([neighbors[0]]);
      for(const n of reach){
        if(neighbors.every(j=>reach.has(j)))break;
        for(const j of around[n])if(j!==i&&!blocked.has(j))reach.add(j)
      }
      if(neighbors.every(j=>reach.has(j)))blocked.add(i);else t.type="hill"
    }
    for(const i of all){
      const t=tiles[i],v=natural();
      if(t.type==="sea"&&around[i].length){
        if(v<.13)t.feature="reef";
        else if(v<.32)t.seaResource="fish"
      }else if(!t.s&&!t.res&&!protectedLand.has(i)){
        if(t.type==="forest"&&v<.45)t.feature="rainforest";
        else if(t.type==="grass"&&v<(around[i].some(j=>blocked.has(j))?.14:.024))t.feature="geothermal"
      }
    }
    for(const s of starts){
      const sea=adj[s.i].filter(i=>tiles[i].type==="sea");
      if(sea.length&&!sea.some(i=>!tiles[i].feature&&!tiles[i].seaResource)){
        delete tiles[sea[0]].feature;delete tiles[sea[0]].seaResource
      }
    }
    markFloodplains(tiles);
    // 独立种子、仅新开局；保留所有起点的开局拓展走廊及原有地形序列。
    const deposits=stream((seed^0x1c41c60d)>>>0);
    for(const i of land){
      const t=tiles[i];
      if(!reserve.has(i)&&!protectedLand.has(i)&&!t.res&&!t.s&&!t.feature&&!t.floodplain&&
        (t.type==="hill"||t.type==="grass")&&deposits()<.072)t.stone=true;
    }
    const meta={size,type,seed:seed>>>0,land:land.length,coast:shore.length,rivers:sources.length,corridors};
    if(water)Object.assign(meta,{components:parts.map((p,k)=>({land:p.length,capitals:k<homes.length?counts[k]:0})),retries:salt});
    return {W,H,tiles,starts,meta};
  }

  // 在当前格的局部坐标中作画。上下游严格共用边中点，不依赖邻格是否已揭雾。
  function drawRiver(c,i,G,px,py){
    const t=G.map[i];if(!t?.river||!(t.out>=0))return;
    const dx=j=>(px(j)-px(i))*.5,dy=j=>(py(j)-py(i))*.5;
    const bx=dx(t.out),by=dy(t.out),head=!(t.up>=0);
    const ax=head?-bx*.41:dx(t.up),ay=head?-by*.41:dy(t.up);
    const shift=(i%2===0?1:-1)*(.13+(i%5)*.021);
    const x=(ax+bx)*.32+(by-ay)*shift,y=(ay+by)*.32-(bx-ax)*shift;
    c.save();c.lineCap="round";c.lineJoin="round";
    c.beginPath();c.moveTo(ax,ay);
    c.bezierCurveTo(ax*.58,ay*.58,x-(bx-ax)*.15,y-(by-ay)*.15,x,y);
    c.bezierCurveTo(x+(bx-ax)*.15,y+(by-ay)*.15,bx*.64,by*.64,bx,by);
    for(const [w,color] of [[10,"#4c632eaa"],[8,"#e8da90"],[6.1,"#126b93"],[3.8,"#3dd2e1"],[1.1,"#d4fff9"]]){
      c.strokeStyle=color;c.lineWidth=w;c.stroke();
    }
    if(head){
      c.beginPath();c.ellipse(ax,ay,6,4.6,0,0,Math.PI*2);
      c.fillStyle="#6de7e8";c.fill();c.strokeStyle="#21687d";c.lineWidth=1.5;c.stroke();
    }
    c.restore();
  }
  return Object.freeze({generate,drawRiver,markFloodplains,sizes,types});
})();
