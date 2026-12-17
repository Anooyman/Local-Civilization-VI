// 离线版《文明 VI》 · 浮雕群岛。所有图形由 Canvas 在本机合成；图块 50px 外接圆不变。
const ART = (() => {
  const TAU=Math.PI*2, H=[0,-50,43.30127,-25,43.30127,25,0,50,-43.30127,25,-43.30127,-25];
  const palette={
    grass:   ['#d3df72','#9ec955','#6aa34d','#ffe991','#49773d'],
    forest:  ['#abd55b','#59ac57','#338961','#e2f782','#255d45'],
    hill:    ['#f6ce79','#c4a35a','#98804d','#fff3ad','#7b593c'],
    sand:    ['#ffe897','#f7c269','#e09d55','#fffac6','#b07241'],
    crystal: ['#c5dcc4','#88b7ac','#659499','#f1f0eb','#596d78'],
    sea:     ['#29bccc','#138ec1','#205da2','#a5ffff','#18548a'],
    fog:     ['#efce8e','#e7c084','#d5a967','#fff4ba','#c59b63']
  };
  function random(seed){let s=seed|0;return ()=>((s=(Math.imul(s,1664525)+1013904223)|0)>>>0)/4294967296}
  function at(c,x,y,s,fn){c.save();c.translate(x,y);c.scale(s,s);fn(c);c.restore()}
  function path(c,a){c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1])}
  function ink(c,k,w){c.strokeStyle=k;c.lineWidth=w;c.lineCap=c.lineJoin='round';c.stroke()}
  function face(c,k){c.fillStyle=k;c.fill()}
  function P(c,k,...a){path(c,a);c.closePath();face(c,k)}
  function L(c,k,w,...a){path(c,a);ink(c,k,w)}
  function E(c,k,x,y,a,b,w=0,line=''){c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);face(c,k);if(w)ink(c,line,w)}
  function Q(c,k,w,x,y,m,n,u,v){c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(m,n,u,v);ink(c,k,w)}
  function grad(g,colors){colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
  function g(c,x,y,a,b,...colors){return grad(c.createLinearGradient(x,y,a,b),colors)}
  function halo(c,x,y,r,k){E(c,grad(c.createRadialGradient(x,y,0,x,y,r),[k+'f5',k+'67',k+'00']),x,y,r,r)}
  function star(c,x,y,s,k){P(c,k,x,y-s,x+s*.16,y-s*.17,x+s*.8,y,x+s*.16,y+s*.17,x,y+s,x-s*.16,y+s*.17,x-s*.8,y,x-s*.16,y-s*.17)}
  function block(c,x,y,w,h,d,top,lit,dark){
    P(c,lit,x-w,y-h,x,y-h+d,x,y+d,x-w,y);
    P(c,dark,x,y-h+d,x+w,y-h,x+w,y,x,y+d);
    P(c,top,x-w,y-h,x,y-h-d,x+w,y-h,x,y-h+d)
  }
  function shadow(c,x,y,w,h,k='#162b48'){c.save();c.translate(x,y);c.scale(w,h);E(c,grad(c.createRadialGradient(0,0,.03,0,0,1),[k+'a0',k+'65',k+'00']),0,0,1,1);c.restore()}
  // Icon variants share a bounded atlas; subsequent pans blit one sprite per landmark.
  const plates=new Map();
  function plate(c,id,draw){
    if(typeof document==='undefined')return draw(c);
    let b=plates.get(id);
    if(!b){
      b=document.createElement('canvas');b.width=192;b.height=208;
      let p=b.getContext('2d');p.setTransform(2,0,0,2,96,120);draw(p);
      if(plates.size>=108)plates.delete(plates.keys().next().value);plates.set(id,b)
    }
    c.drawImage(b,-48,-60,96,104)
  }
  // Seamless nautical paper: the rhumb lines and islands of hatching have no map data.
  const papers=new WeakMap();
  function paper(c){
    const b=c.canvas, m=c.getTransform?.();
    if(!b||!m||typeof document==='undefined'||b.width<180){P(c,'#1b434c',...H);return}
    const W=b.width,V=b.height;let tex=papers.get(b);
    if(!tex||tex.width!==W||tex.height!==V){
      tex=document.createElement('canvas');tex.width=W;tex.height=V;
      const d=tex.getContext('2d'),r=random(56513);
      d.fillStyle=g(d,0,0,W,V,'#102d38','#204b4d','#1c414b','#16424b','#142f3b');d.fillRect(0,0,W,V);
      for(let j=0;j<90;j++){d.globalAlpha=.10;halo(d,r()*W,r()*V,60+r()*180,j%2?'#637d69':'#0c2129')}
      d.globalAlpha=1;
      for(let i=0;i<27000;i++){d.fillStyle=i%3?'#2e241d12':'#fffdf415';d.fillRect(r()*W,r()*V,r()*3+.4,.5+r()*.65)}
      for(let j=0;j<76;j++){
        const x=r()*W,y=r()*V,f=10+r()*15;
        for(let i=0;i<3;i++){let v=y+i*4;Q(d,'#e8c88f23',.85,x-2*f,v,x-1.6*f,v+4,x-f,v);Q(d,'#e8c88f23',.85,x-f,v,x-.6*f,v+4,x,v);Q(d,'#e8c88f23',.85,x,v,x+.6*f,v+4,x+f,v)}
      }
      for(const [x,y,s] of [[.23,.17,.62],[.70,.47,1.12],[.39,.86,.48],[.94,.09,.5],[.04,.56,.47]]){
        at(d,W*x,V*y,s,()=>{
          for(let n=0;n<16;n++){d.rotate(TAU/16);L(d,'#e2c17f24',.72,0,30,0,W+V)}
          for(const j of [16,49,56,70])E(d,'#ffffff00',0,0,j,j,j===49?1.6:.8,'#e4be7b76');
          for(let j=0;j<32;j++){d.rotate(TAU/32);L(d,'#f9d28366',j%4?1:2,0,50,0,j%4?53:56)}
          for(let j=0;j<8;j++){d.rotate(TAU/8);let q=j%2?65:39;P(d,'#b2925864',-9,0,0,-q,0,0);P(d,'#f3da9793',9,0,0,-q,0,0);L(d,'#eba9618f',1,-9,0,0,-q,9,0)}
          E(d,'#ba8f57',0,0,8,8,2,'#58371e72');E(d,'#fceebe',-1,-1,4,4);
        })
      }
      papers.set(b,tex)
    }
    c.save();path(c,H);c.closePath();c.clip();c.setTransform(1,0,0,1,0,0);
    c.drawImage(tex,m.e-46,m.f-53,92,106,m.e-46,m.f-53,92,106);c.restore();
    L(c,'#c6ad7312',.65,...H,0,-50)
  }
  function tile(c,t,s){
    if(t==='fog'){paper(c);return}
    let r=random(s^807667),[a,m,b,h,d]=palette[t]||palette.grass;
    c.save();path(c,H);c.closePath();face(c,g(c,-16,-55,22,55,a,m,b));c.clip();
    for(let i=0;i<20;i++){
      let x=r()*112-59,y=r()*116-56,w=5+r()*26,v=t==='sea'?2+r()*6:3+r()*15;
      c.globalAlpha=.048+r()*.09;
      P(c,i%3?h:b,x-w,y,x-w*.25,y-v,x+w*.35,y-v*.65,x+w,y-v*.35,x+w*.45,y+v*.45,x-w*.15,y+v*.35)
    }
    c.globalAlpha=1;
    if(t==='sea'){
      for(let j=0;j<32;j++){
        let x=r()*88-47,y=r()*97-49,w=2+r()*12;
        Q(c,j%3?'#aaf4ff61':'#00458832',.45+r(),x,y,x+.38*w,y-r()*4,x+w,y-.6)
      }
      for(let i=0;i<4;i++){let x=r()*68-33,y=r()*65-34;L(c,'#ccffffb0',.95,x-8,y+1,x-5,y+.7,x-3,y-1,x+1,y-2,x+4,y-.2,x+7,y)}
    }else{
      for(let j=0;j<110;j++){
        let x=r()*92-45,y=r()*106-52,w=.5+1.9*r();
        c.globalAlpha=.18+.4*r();
        if(t==='grass'||t==='forest'){
          if(j%4){L(c,j%3?h:d,.65,x,y,x+w,y-w*1.12);if(j%2)L(c,h,.7,x,y,x-.8,y-w)}
          else E(c,j%2?h:d,x,y,w,.51)
        }else E(c,j%3?h:d,x,y,w*.72,.45+r()*.45)
      }
    }
    c.globalAlpha=1;
    L(c,'#fff5b565',1.45,-43,-25,0,-49.5,43,-25);
    L(c,t==='sea'?'#10457572':'#284e3f73',1.65,-43,-25,-43,25,0,49.5,43,25,43,-25);
    c.restore()
  }
  function shore(c,i,game,adj,px,py){
    for(let j of adj[i]){
      if((!game.seen[j]&&!game.end)||game.map[j].type==='sea')continue;
      c.save();c.rotate(Math.atan2(py(j)-py(i),px(j)-px(i)));
      const v=1.5+((i*3+j)%4);
      P(c,g(c,21,0,44,0,'#1ad2db00','#3adad4ae','#83edd2','#d9f6b8'),18,-10,43.3,-25,43.3,25,18,10);
      P(c,'#f1bb67',43.4,-25,43.4,25,39,19,40,9,38,3,41,-5,39.5,-11,40,-18);
      L(c,'#fff6ce',1.7,43,-24,39,-17,39,-10,40.5,-5,37,3,39,10,38.5,18,42,24);
      Q(c,'#f6fff7d0',1,35,-17,33-v,-10,35,-5);Q(c,'#f2fff8b6',1.2,34,2,31,9,36,14);
      L(c,'#abfbf6b0',.8,29,-5,28,-1,29,1);E(c,'#fcfff5c9',35,-2,1.1,.65);c.restore()
    }
  }
  function pine(c,x,y,s,j){
    at(c,x,y,s,()=>{
      E(c,'#153e424a',5,0,12,3);
      P(c,'#563922',-1.6,-9,-1.7,1,1.2,0,1.8,-10);
      L(c,'#c98e55',.8,-1.3,-4,-1.3,.5);
      const shades=[['#174f47','#16835f','#4fb85c','#b6dd56'],['#1a5856','#2a8b57','#81c448','#dce856'],['#114357','#107166','#2fa76b','#96d458']][j%3];
      for(let q=0;q<3;q++){
        let v=q*7,w=11-q*2,h=-23-v,B=-7-v;
        P(c,shades[0],0,h,w,B-1,w*.62,B-1,w*.8,B+1,w*.04,B+4,-w*.75,B+2,-w*.46,B,-w,B);
        P(c,shades[1],0,h,w*.37,B-4,w*.08,B+3,-w*.75,B+2,-w*.46,B,-w,B);
        P(c,shades[2],0,h,-w*.13,B-5,-w*.72,B+1,-w*.48,B-1,-w,B);
        L(c,shades[3],.95,-w*.81,B-1.6,-w*.45,B-5,-w*.23,h+4)
      }
    })
  }
  // 黄绿缓坡与尖顶雪山分别表示可通行丘陵和不可通行山脉。
  function ridge(c,x,y,s){
    at(c,x,y,s,()=>{
      E(c,'#58381758',3,1,24,6);
      P(c,'#865633',-24,0,-14,-14,-7,-19,3,-18,11,-14,24,0,12,6,-8,5);
      P(c,'#c58d4a',-24,0,-14,-14,-6,-19,3,-17,-9,5);
      P(c,'#dfb56b',-24,0,-14,-14,-6,-19,-5,-13,-11,-6);
      P(c,'#d6c367',-20,-7,-13,-16,-6,-20,4,-19,12,-13,17,-5,2,-10,-6,-6,-10,-10);
      P(c,'#f4de87',-20,-7,-13,-16,-6,-20,4,-19,2,-16,-6,-16,-9,-14,-14,-13);
      P(c,'#a9a849',1,-18,4,-19,12,-13,17,-5,2,-10,-6,-6,-5,-11);
      L(c,'#6b7230',1.1,-9,-14,-10,-17,-8,-15,-7,-18);
      L(c,'#f6db8f',1,-12,-1,-5,-5,-1,-10);
      L(c,'#aa7937',2,3,-6,5,0,11,2)
    })
  }
  function stone(c,x,y,s){
    at(c,x,y,s,()=>{P(c,'#665145',-4,0,-1,-4,3,-3,5,0,2,2,-2,1);P(c,'#f4cb84',-4,0,-1,-4,3,-3,1,-1);P(c,'#b37745',-4,0,1,-1,2,2,-2,1)})
  }
  function shard(c,x,y,s,q){
    at(c,x,y,s,()=>{
      c.rotate(q);P(c,'#5d449b',-7,-3,-7,-25,0,-39,8,-27,7,-2,1,2);
      P(c,'#19bddd',-7,-3,-7,-25,0,-23,1,2);
      P(c,g(c,-7,-26,0,1,'#edffff','#68eaff','#9880fc'),-7,-25,-2,-24,-2,-1,-7,-3);
      P(c,g(c,3,-26,4,1,'#ac84f5','#7651d1','#513b98'),0,-23,8,-27,4,-16,1,2);
      P(c,'#cdc2ff',0,-39,8,-27,0,-23);
      P(c,'#feffff',-7,-25,0,-39,0,-23);L(c,'#ffffff',.9,-7,-7,-7,-25,0,-23,8,-27)
    })
  }
  function meadow(c,r){
    for(let i=0;i<9;i++){
      let x=r()*56-28,y=r()*50-22;
      E(c,'#48872d43',x+2,y,4.7,1.7);L(c,'#477b3c',1,x-3,y-3,x-1,y,x,y-4,x+1,y,x+4,y-4);L(c,'#ecfa86',.85,x-1,y-1,x-3,y-5);
      if(i%3===0){E(c,'#fff5b4',x+1,y-5,1.8,1.4);E(c,'#ffb551',x+4,y-4,1.3,1.5)}
    }
  }
  function ruin(c){
    shadow(c,4,13,35,13);E(c,'#66594076',0,12,25,9);
    block(c,0,10,26,5,11,'#efd496','#b58550','#936040');
    for(let [x,h] of [[-16,24],[15,34]]){
      block(c,x,6,7,5,3,'#fff2bf','#bea36c','#7c7057');
      block(c,x,2,4.8,h,2,'#fff4c2','#f8df9c','#9c8260');
      L(c,'#ab8653',1,x-2,-h+5,x-2,-2);
      block(c,x,3-h,6.6,4,2.4,'#fff8cb','#ceb070','#a17d52');
      E(c,'#548850',x-4,1-h,4.4,2.4);E(c,'#89b15c',x-6,-h,2.4,3.8);L(c,'#628640',1.8,x-3,1-h,x-4,7-h,x-2,10-h)
    }
    block(c,-20,14,5,8,3,'#f5d992','#ad8e5e','#746b53');block(c,19,10,4,6,3,'#eed890','#cca362','#927442');
    halo(c,0,-5,27,'#ffcf33');block(c,0,13,12,10,5,'#ffeb83','#ae5023','#762c21');
    P(c,'#f59e1a',-12,3,-7,-3,2,-6,12,3,0,9);P(c,'#ffea62',-12,3,-7,-3,2,-6,5,0,0,9);
    L(c,'#ffeb87',1.65,-12,4,0,9,12,4);L(c,'#ffb927',1.3,-12,12,0,17,12,12);P(c,'#fff8b6',-2,8,2,8,2,13,-2,13);
    star(c,0,-16,8,'#ffffc8');star(c,7,-10,3,'#fffdda')
  }
  function decor(c,t,s,k,accent=""){
    if(t==='fog')return;
    if(k==='ruin'){plate(c,k,ruin);return}
    const n=((s^(s>>>11))>>>0)%7;
    plate(c,t+'/'+n+'/'+accent,b=>{
      const r=random(7243+n*7331);
      if(accent==="rainforest"){
        shadow(b,3,8,36,19,'#102f25');
        for(let [x,y,z] of [[-10,-6,.97],[12,-8,.88],[-23,3,.85],[23,7,.89],[0,8,1.1],[-12,17,.9],[12,21,.69]]){
          at(b,x,y,z,()=>{
            Q(b,'#634130',4,1,1,-4,-8,1,-17);Q(b,'#d1a257',1,0,0,-5,-8,0,-17);
            E(b,'#13594c',0,-14,14,9);E(b,'#1a8260',-1,-16,13,9);
            E(b,'#6da642',-5,-19,9,7);E(b,'#bada42',-7,-21,6,4);
            P(b,'#cedf67',-12,-20,-4,-25,1,-24,-4,-23,-7,-19);
            Q(b,'#87ba68',1.3,-7,-11,-6,-5,-2,-4)
          })
        }
        return
      }
      if(accent==="reef"){
        E(b,"#2ab2b286",1,0,31,16);E(b,"#c9d8b67d",1,3,23,10);
        for(let [x,y,col] of [[-14,2,'#ed7362'],[11,8,'#feb661'],[1,9,'#ed8b90']]){
          E(b,"#276f78",x+1,y+2,8,4);
          L(b,col,3,x,y,x+2,y-10,x-1,y-16);L(b,col,3,x+1,y-5,x-6,y-7,x-7,y-13);
          L(b,col,2.8,x+2,y-10,x+8,y-13,x+9,y-17);L(b,'#fff9cc',1,x,y,x+1,y-8)
        }
        Q(b,'#c4f8f6',1,-19,13,0,17,19,11);return
      }
      if(accent==="geothermal"){
        E(b,'#897358',1,2,24,13);E(b,'#efd3a0',0,0,22,11);
        E(b,'#5dd9c3',0,0,18,9);E(b,'#258998',2,0,12,6);
        for(let x of [-9,0,8]){
          Q(b,'#ffffffa8',2,x,-1,x+5,-9,x,-13);Q(b,'#ffffff92',2,x,-13,x-5,-17,x,-23)
        }
        for(let [x,y] of [[-21,4],[-14,10],[5,13],[13,10],[17,6]])stone(b,x,y,.7);return
      }
      if(accent==="fish"){
        for(let [x,y] of [[-5,-7],[7,6],[-11,11]]){
          P(b,"#fec95a",x-2,y,x-11,y-4,x-10,y+4);
          E(b,"#ceeaf1",x,y,7,3.6,1,"#367a9c");E(b,'#125577',x+4,y-1,1,1)
        }
        return
      }
      if(accent==="floodplain"){
        for(let j=-2;j<=2;j++){
          const y=7*j;
          Q(b,"#5ea089",3,-25,y+3,2,y-6,24,y-4);
          Q(b,"#baded6",1,-24,y+4,2,y-5,24,y-3);
        }
        for(let x of [-14,4,19])L(b,'#8a8b38',1.7,x-3,6,x,13,x+2,7);
        return
      }

      if(t==='forest'){
        shadow(b,5,10,36,19,'#123739');
        for(const [x,y,j] of [[-8,-10,.85],[10,-9,.82],[-21,1,.8],[23,4,.83],[1,8,1.26],[-11,14,.91],[13,16,.91],[-24,18,.58],[2,24,.52]]){
          pine(b,x+r()*5-2.5,y+r()*4-2,j*(.86+r()*.24),Math.floor(r()*3))
        }
      }else if(t==='hill'){
        shadow(b,4,12,39,14);ridge(b,15,5,.75+r()*.14);ridge(b,-6,10,1.06+r()*.12);ridge(b,-19,15,.53);
        for(let i=0;i<6;i++)stone(b,r()*43-22,15+r()*8,.39+r()*.46);
        pine(b,21,17,.43,0);pine(b,-26,18,.32,1)
      }else if(t==='crystal'){
        shadow(b,3,13,37,13);
        P(b,'#4b6272',-35,9,-20,-20,0,5,16,-23,36,8,17,15,-18,14);
        P(b,'#81919f',-35,9,-20,-20,-19,-1,-27,9);P(b,'#bbc8cd',2,8,16,-23,13,-4,20,11);
        P(b,'#728694',-28,13,-3,-37,24,14,-2,21);P(b,'#435365',-3,-37,24,14,7,17,6,2,-5,-10);
        P(b,'#fdfff2',-13,-17,-3,-37,8,-16,2,-19,-2,-13,-4,-22,-9,-15);
        P(b,'#e8f5fa',-25,-10,-20,-20,-13,-11,-19,-14,-20,-10);
        P(b,'#faffeb',10,-10,16,-23,23,-12,18,-14,16,-10);
        for(let i=0;i<5;i++)pine(b,-23+i*11,17+r()*3,.29+r()*.13,0)
      }else if(t==='grass')meadow(b,r);
      else if(t==='sand'){
        for(let j=0;j<4;j++){
          let x=r()*34-17,y=j*10-15;
          P(b,'#c1843b7c',x-18,y+4,x-2,y-6,x+15,y+2,x+1,y);P(b,'#ffec9a',x-19,y+6,x-2,y-6,x+1,y-1);Q(b,'#fff7cd',1,x-18,y+5,x-6,y-4,x-2,y-6)
        }
        stone(b,17,17,.8);stone(b,10,20,.47)
      }else if(t==='sea'){
        let x=r()*38-18,y=r()*44-20;star(b,x,y,3,'#cdffffc7');L(b,'#c7ffffa0',1,x-5,y+4,x+6,y+4)
      }
    })
  }
  function flag(c,x,y,k){
    L(c,'#4e3843',1.8,x,y+1,x,y-14);P(c,k,x,y-14,x+14,y-13,x+10,y-9,x+13,y-6,x,y-7);
    L(c,'#fff6b8',1,x,y-14,x+12,y-13);E(c,'#ffec9e',x,y-14,1.3,1.3)
  }
  function roof(c,x,y,s,k){
    at(c,x,y,s,()=>{
      P(c,'#493843',-12,-1,0,-12,12,0,0,6);P(c,k,-12,-2,0,-14,12,-2,0,4);
      P(c,'#ffffbb59',-12,-2,0,-14,0,4);P(c,'#37285255',0,-14,12,-2,0,4);
      L(c,'#ffecac',.95,-12,-2,0,-14,10,-4);L(c,'#ecb254',1,-11,-1,0,5,11,-1)
    })
  }
  function home(c,x,y,s,k){
    at(c,x,y,s,()=>{
      block(c,0,0,9,13,4,'#fff5ce','#ffebad','#b67448');
      L(c,'#59403d',2,-4,-1,-4,-6);L(c,'#714436',1.8,4,-4,4,-7);roof(c,0,-11,.93,k)
    })
  }
  function gate(c,x,y,s){
    at(c,x,y,s,()=>{
      block(c,0,0,5,10,2.4,'#fff8cd','#f0cd88','#ad7555');
      block(c,0,-9,6.1,3.8,2.7,'#fff6c1','#dba85c','#924f3f');
      L(c,'#6f3a2a',1.5,-1.7,-5,-1.7,-8)
    })
  }
  function city(c,k,pop,capital){
    let n=pop>=6?2:pop>=3?1:0;
    plate(c,['city',k,n,!!capital].join('/'),b=>{
      shadow(b,5,13,41,15);block(b,0,12,32,5,12,'#c9a477','#936451','#76534c');
      if(n){home(b,-16,-7,.97,k);home(b,17,-8,1.1,k)}
      if(n>1){home(b,25,-1,.87,'#cc5d32');home(b,-25,0,.93,'#c25d32')}
      home(b,-19,8,1.07,'#e56132');home(b,17,7,1.1,k);
      block(b,0,7,11,26,4.7,'#fff9ce','#feebac','#c68b59');
      for(const x of [-7,-3,3,7]){let y=-12-Math.abs(x)*.35;L(b,'#514148',2.2,x,y,x,y+5)}
      block(b,0,-16,11,3,5,'#fff3b1','#ebb958','#a1593f');
      if(capital){
        block(b,0,-18,8,9,3,'#fff2b0','#fff3c0','#dd9e58');
        for(const x of [-4,0,4])L(b,'#985039',1.8,x,-23,x,-19);
        roof(b,0,-24,1.03,k);flag(b,0,-36,k);star(b,0,-50,4,'#fff39c')
      }else{roof(b,0,-15,1.15,k);flag(b,0,-29,k)}
      home(b,-10,11,.77,k);home(b,11,12,.73,'#dc6832');
      P(b,'#ffe7a3',-29,3,0,11,29,3,29,11,0,21,-29,11);
      P(b,'#ab6544',0,11,29,3,29,11,0,21);
      L(b,'#fffac9',2,-29,3,0,11,29,3);
      for(const x of [-26,-15,15,26])gate(b,x,19-Math.abs(x)*.29,.87);
      P(b,'#5d3839',-4,19,-4,14,-3,11,0,9,3,11,4,14,4,19);
      L(b,'#ebac55',1.6,-5,18,-5,11,0,8,5,11,5,18);
      for(const x of [-7,7]){gate(b,x,17,.83);roof(b,x,7,.54,k)}
    })
  }
  function district(c,kind,k,building){
    plate(c,['zone',kind,k,!!building].join('/'),b=>{
      shadow(b,4,13,38,12);b.save();if(building)b.globalAlpha=.68;
      block(b,0,9,29,4,12,'#cbad79','#8a6b55','#725340');
      if(kind==='college'){
        block(b,0,7,21,17,9,'#bebeaf','#f9e3ac','#ac7654');
        for(const x of [-17,-11,-5,5,11,17]){
          const y=12-Math.abs(x)*.41;
          L(b,'#3b5678',4.2,x,y,x,y-13);L(b,'#fff9cc',1.9,x-2.5,y,x-2.5,y-12)
        }
        block(b,0,-6,23,4,10,'#fff2b5','#e8c986','#b88546');
        E(b,'#31457a',0,-10,18,6);
        b.beginPath();b.moveTo(-18,-10);b.bezierCurveTo(-17,-36,15,-42,18,-10);b.quadraticCurveTo(8,-1,-18,-10);
        face(b,g(b,-16,-20,17,-16,'#79eceb','#178bde','#254ca7','#272c75'));
        for(const x of [-13,-5,6,14])Q(b,'#d7f0ff9a',1.1,0,-30,x,-25,x,-8);
        Q(b,'#f9d256',2,-18,-10,0,-2,18,-10);
        L(b,'#36456e',6,1,-17,24,-30);L(b,'#feb43b',4,1,-18,24,-31);L(b,'#fff2a1',1,1,-20,24,-33);
        L(b,'#582f3c',3,22,-35,27,-26);L(b,'#feeb97',2,21,-35,26,-26);star(b,28,-35,4,'#fffec3');
        block(b,0,13,10,4,4,'#fff8c6','#b7986d','#906550')
      }else if(kind==='forge'){
        for(const [x,y] of [[-8,-34],[9,-26]]){
          E(b,'#dbe6e6c4',x+3,y-5,5,3);E(b,'#f4f0e2b3',x+10,y-9,8,4);
          block(b,x,-4,5,-4-y,2,'#71443d','#cf5433','#972e2b');
          for(let j=0;j<2;j++)block(b,x,y+2+j*8,5.6,3,2,'#875042','#ffe2ab','#c5835a')
        }
        block(b,0,10,24,16,10,'#b96841','#cb5934','#903e35');roof(b,0,-3,1.13,'#485368');
        P(b,'#454e64',-26,-7,-13,-18,0,-12,11,-19,26,-7,0,4);P(b,'#84909b',-26,-7,-13,-18,-9,-11,0,-12,-7,1);
        L(b,'#ffc980',1.7,-26,-6,-13,-18,0,-12,11,-19,26,-7);
        P(b,'#463042',-9,14,-9,5,-4,0,1,1,5,6,5,15);E(b,'#ff5a14',-2,11,6,4);halo(b,-2,10,10,'#ff781a');P(b,'#ffef66',-6,13,-4,5,-1,8,1,4,2,13);
        E(b,'#475266',15,9,7,7,2.2,'#e29737');for(let i=0;i<6;i++)L(b,'#ffb744',1.2,15,9,15+Math.cos(i*TAU/6)*6,9+Math.sin(i*TAU/6)*6)
      }else if(kind==='harbor'||kind==='market'){
        E(b,'#107f9d',1,11,30,10);Q(b,'#9bfff1',1.2,-4,16,10,20,24,13);Q(b,'#a5fff4',.85,-23,14,-18,12,-10,14);
        block(b,-14,11,15,6,7,'#daa563','#976042','#693f39');home(b,-16,3,1.1,'#ed5f27');
        for(const x of [-19,-12]){block(b,x,9,4,6,2,'#fff0ab','#f6b422','#b37222');L(b,'#fff9d8',1,x-3,3,x,4,x+3,3)}
        P(b,'#51313b',-4,4,8,8,31,0,24,10,12,15,3,12);P(b,'#de7636',-4,4,8,8,31,0,24,7,12,12,3,10);
        L(b,'#ffda78',1.5,-4,4,8,8,31,0);L(b,'#583634',1.9,10,9,10,-33);
        P(b,'#fffada',9,-29,-6,-4,9,-2);P(b,'#ffedb9',12,-28,28,-4,12,2);P(b,'#ffab25',13,-22,24,-6,13,-4);
        P(b,'#fff3a3',10,-34,24,-31,10,-27)
      }else if(kind==='theatre'){
        E(b,'#9f4b52',0,3,26,16);P(b,'#c98357',-26,3,-26,-10,26,-10,26,3,16,14,0,19,-15,15);
        for(let x=-21;x<=21;x+=6){let y=16-12*(x/24)**2;L(b,'#673454',3.3,x,y-1,x,y-8);L(b,'#ffefa9',1.7,x+2.7,y-.5,x+2.7,y-10)}
        E(b,'#ffdfa1',0,-8,26,15,2,'#fff5be');E(b,'#bc3b68',0,-8,22,12,1,'#973151');
        E(b,'#791f58',0,-8,16,8,1.5,'#f39597');E(b,'#ffcc7c',0,-6,12,5);
        block(b,0,-6,12,13,5,'#ffdeb0','#fac77f','#c77a46');roof(b,0,-15,1.28,'#c63887');
        P(b,'#8a255b',-6,-6,-6,-16,1,-13,6,-16,6,-5,1,-3);L(b,'#ffdc7f',1.3,-4,-15,0,-11,4,-15);star(b,0,-28,5,'#ffec90')
      }else if(kind==='orchard'){
        for(const x of [-21,-7,7,21])block(b,x,9,3,5,21,'#e9c06d','#c19464','#735438');
        block(b,0,-12,25,5,4,'#c7ad84','#9b7b61','#6d5948');
        L(b,'#50cbf2',2.6,-23,-16,0,-11,23,-16);
      }else if(kind==='canal'||kind==='dam'){
        P(b,'#188c9d',-32,7,-18,-14,32,-5,18,15);
        for(const y of [-11,8]){
          L(b,'#956450',4,-27,y-3,22,y+6);L(b,'#f6dc9e',2,-27,y-5,22,y+4)
        }
        for(const y of [-4,1,5])L(b,'#9debdc',1.4,-19,y-4,13,y+2);
        if(kind==='dam'){
          for(const x of [-11,0,11])block(b,x,3-x*.7,6,15,4,'#dfdfcb','#b4b7b6','#656e7e');
          for(const x of [-8,4])L(b,'#60dcf8',3,x+3,5-x*.7,x+10,9-x*.7);
        }else{
          for(const x of [-20,14]){block(b,x,6,5,11,3,'#e1ce98','#bb8d5d','#704a36');flag(b,x,-4,k)}
        }
      }else if(kind==='holy'||kind==='plaza'){
        for(const y of [10,5,0])block(b,0,y,20+y*.6,5,9,'#eee3bf','#b7a27a','#9e7852');
        for(const x of [-14,-6,6,14])block(b,x,1,2.8,15,1.5,'#ede7cd','#f4daa6','#977c64');
        block(b,0,-12,21,5,8,'#eacb8b','#d39c62','#976d4c');
        roof(b,0,-14,1.3,kind==='holy'?'#468783':'#a53b3a');
        if(kind==='holy')star(b,0,-30,6,'#ffea7e');
      }else if(kind==='waterpark'){
        E(b,'#dcac65',0,0,26,16);E(b,'#72e6f3',0,-4,23,13);
        E(b,'#368cb0',0,-5,17,9);
        for(const x of [-13,0,13]){L(b,'#8b4325',2,x,1,x,-18);roof(b,x,-17,.64,x?'#ff9726':'#e0533e')}
      }else if(kind==='commercial'){
        for(const x of [-16,0,16]){block(b,x,10,7,8,15,'#ffb134','#bb6445','#7c5743');roof(b,x,-5,.89,x?'#e66f3e':'#29a07b')}
        for(const x of [-10,10])E(b,'#ffcd51',x,13,5,3,1,'#eaa629');
      }else if(kind==='entertainment'){
        E(b,'#ac5449',0,5,25,14);E(b,'#fbd692',0,-2,25,14);E(b,'#f85566',0,-2,20,10);E(b,'#689853',0,-2,13,6)
      }else if(kind==='spaceport'){
        block(b,0,11,17,7,7,'#d6d9d8','#989b9d','#4a5f76');
        block(b,-10,4,3,3,30,'#d45944','#cd6654','#8d493e');
        L(b,'#e5ebed',3,-9,-23,4,-23);P(b,'#f8edce',1,8,1,-20,5,-32,9,-20,9,8);L(b,'#266392',4,0,-8,10,-8)
      }else if(['camp','army','encampment','barracks'].includes(kind)){
        block(b,0,8,24,10,9,'#edbf78','#ce8a4c','#98543f');gate(b,-21,9,1.45);gate(b,21,9,1.45);gate(b,1,14,1.5);
        P(b,'#e1543d',-19,-6,-3,-31,16,-7,1,-1);P(b,'#ffefbf',-19,-6,-3,-31,1,-1);P(b,'#6c2d3f',-13,-5,-5,-19,-2,-2)
      }else {home(b,0,-4,1.15,k);home(b,-14,8,1,'#ef7443');home(b,13,10,.92,k)}
      flag(b,-21,-9,k||'#31aca3');b.restore();
      if(building)for(const x of [-24,24]){
        L(b,'#714833',2.7,x-4,17,x-4,-16);L(b,'#714833',2.7,x+4,15,x+4,-18);
        L(b,'#eed294',1.6,x-4,13,x+4,-13);L(b,'#efc581',1.7,x-4,-12,x+4,10);
        for(const y of [-12,2,14])L(b,'#facc77',2.3,x-6,y,x+6,y-2)
      }
    })
  }
  function resource(c,key,improved=false){
    if(!['iron','silk','salt'].includes(key))return;
    plate(c,'res/'+key+'/'+!!improved,b=>at(b,-26,-17,1,()=>{
      E(b,'#1723377d',1,2,12.5,12.5);E(b,'#152c44',0,0,11.7,11.7,1.8,improved?'#50ffb4':'#ffdf89');
      if(key==='iron'){
        for(let [x,y] of [[-4,3],[3,4],[0,-2]])at(b,x,y,.94,()=>{
          P(b,'#57738f',-5,0,-1,-5,4,-4,5,0,1,3,-4,3);
          P(b,'#f1ffff',-5,0,-1,-5,4,-4,0,0);P(b,'#a2bace',-5,0,0,0,1,3,-4,3);L(b,'#39495e',.9,-4,3,1,3,5,0)
        })
      }else if(key==='silk'){
        P(b,'#98247e',-7,-3,1,-7,8,-2,7,5,-1,8,-7,3);P(b,'#ee4f9a',-7,-3,2,-7,7,-2,-1,2);
        L(b,'#ffd9ee',1.8,-7,-3,-2,2,6,-2);L(b,'#ecaae8',1.2,-6,1,-1,5,7,1);L(b,'#fff78c',2,-3,-5,3,0,3,6)
      }else{
        P(b,'#57cedb',-9,1,-5,-4,-1,-3,3,-8,8,2,5,6,-5,5);P(b,'#faffff',-9,1,-5,-4,-3,1,2,-7,6,0,3,3,-5,4);
        P(b,'#cca05b',-9,1,0,3,9,1,5,7,-5,7);L(b,'#ffeeb9',1.6,-9,1,0,3,9,1)
      }
      if(improved){E(b,'#006d54',8,7.5,5.6,5.6,1.2,'#83ffbd');L(b,'#fff7dd',1.7,5,7,7.2,9.5,11,5.5)}
    }))
  }
  function improve(c,type){
    if(!type)return;
    plate(c,'imp/'+type,b=>at(b,16,19,1,()=>{
      shadow(b,2,4,22,8);block(b,0,2,19,4,8,'#e7cd89','#a8653f','#81503a');
      if(type==='farm'){
        block(b,0,1,19,3,8,'#f8c64b','#bc783b','#97613d');
        for(let j=0;j<4;j++){let x=-14+j*4.5;L(b,'#c07625',2,x,j*2,x+14,j*2-7);L(b,'#fff386',1,x,j*2-1,x+14,j*2-8)}
        P(b,'#fff7d3',1,-3,3,-14,9,-14,11,-4,6,-1);roof(b,6,-11,.54,'#bf422a');
        for(let j=0;j<4;j++)at(b,6,-11,1,()=>{b.rotate(.5+j*Math.PI/2);L(b,'#805133',2,0,0,0,-10);L(b,'#fffad1',2,1,-4,1,-10)});
        E(b,'#673826',6,-11,1.7,1.7)
      }else if(type==='quarry'){
        for(const [x,y] of [[-7,-5],[6,-5],[-11,1],[2,1],[-5,-10]])block(b,x,y,6,6,3,'#e4ddd2','#aba4a3','#777574');
        L(b,'#915333',2.2,11,2,11,-20,-3,-19);L(b,'#dfb16e',1.5,11,-10,2,-20);
        L(b,'#3e4949',.8,0,-19,0,-13)
      }else if(type==='mine'){
        P(b,'#596474',-16,-1,-9,-11,-4,-10,1,-19,7,-14,11,-6,16,-3,2,4);
        P(b,'#d7c8aa',-16,-1,-9,-11,-4,-10,1,-19,-1,-7,-6,-2);P(b,'#131e30',-6,1,-6,-8,5,-8,5,4);
        L(b,'#e89840',3,-7,2,-7,-9,6,-9,6,3);L(b,'#ffe0a2',1,-9,-11,9,-11);
        E(b,'#ffe29a',-4,-6,1.3,1.3);L(b,'#6e5247',1.6,-3,1,-9,5);L(b,'#6e5247',1.6,2,2,-3,7)
      }else if(type==='mill'){
        home(b,5,-1,.76,'#b8492c');
        for(let [x,y] of [[-10,-3],[-4,1],[1,4],[-5,-4]]){
          L(b,'#845335',5.7,x,y,x+10,y-4);L(b,'#c9843d',1.8,x,y-2,x+10,y-6);E(b,'#fdd793',x,y,3,2.7,.9,'#704632');E(b,'#b67c40',x,y,1,1)
        }
      }else if(type==='oilWell'){
        for(const dir of [-1,1])L(b,'#283642',3,dir*8,1,dir*2,-24);
        for(let i=0;i<3;i++)L(b,'#e28a42',2,i*1.45-8,-i*7-3,8-i*1.45,-i*7-3);
        block(b,10,1,6,11,4,'#faf1cd','#bebab5','#8b8a86');L(b,'#ae4b33',2,6,-6,13,-6)
      }else if(type==='pasture'){
        block(b,0,1,19,4,8,'#96c560','#6f9349','#597343');
        for(const x of [-12,-4,4,12])L(b,'#8e623c',2,x,5,x,-5);
        L(b,'#f4d6a6',2,-12,-2,12,-2);home(b,3,-9,.63,'#cf6731')
      }else if(type==='fishery'){
        P(b,'#673420',-16,-4,15,-4,9,4,-10,4);L(b,'#472819',2,-1,-3,-1,-23);
        P(b,'#fffbdd',-2,-22,-13,-7,-2,-7);P(b,'#d66b33',1,-20,12,-7,1,-7);
        for(let x of [-11,-6,1,7])E(b,'#abe3e7',x,5,4,1.1)
      }else if(type==='camp'){
        P(b,'#9c5631',-15,1,-6,-15,7,1);P(b,'#fff2be',-15,1,-6,-15,-1,1);
        P(b,'#513428',-11,1,-7,-6,-4,1);P(b,'#f17734',4,2,9,-7,13,2);
        E(b,'#ffd44f',9,1,3.5,2.5)
      }else if(type==='saltern'){
        block(b,0,2,19,4,8,'#40d4d7','#72a59e','#447c90');
        L(b,'#efc68e',1.7,-9,-5,9,2);L(b,'#efc68e',1.7,-10,2,9,-6);
        for(let [x,y] of [[-6,0],[5,-5],[6,2]]){
          P(b,'#ddffff',x-6,y,x,y-9,x+5,y,x,y+2);P(b,'#9cc7e6',x,y-9,x+5,y,x,y+2)
        }
      }else{
        block(b,0,2,19,4,8,'#81ba42','#4e802f','#586134');
        for(let x of [-10,10,0]){
          const y=x?-3:2;L(b,'#6a362d',2,x,y,x,y-8);E(b,'#17644d',x,y-9,6,6);E(b,'#82dc5a',x-2,y-11,4.7,4.5);E(b,'#c33274',x+2,y-8,2,2);E(b,'#ec68a2',x-2,y-6,1.8,1.8)
        }
      }
    }))
  }
  function crest(c,type,k){
    const white='#fff8d5',dark='#15385c',gold='#ffd158';
    if(type==='scout'){
      P(c,white,0,-15,4,-4,14,0,4,4,0,15,-4,4,-14,0,-4,-4);
      P(c,gold,0,-15,4,-4,0,0,-4,4,0,15,0,0,14,0,4,4,0,0,-4,-4,-14,0,0,0);
      E(c,dark,0,0,4,4);E(c,white,0,0,2,2)
    }else if(type==='builder'){
      L(c,white,3,-8,11,7,-9);L(c,white,3.8,-10,-10,8,11);
      P(c,gold,-13,-5,-6,-13,1,-11,-4,-8,-10,-1);L(c,gold,4,2,-12,12,-4);
      E(c,dark,0,1,3.6,3.6);E(c,white,0,1,1.8,1.8)
    }else if(type==='settler'){
      P(c,white,-13,-1,0,-12,13,-1,9,-1,9,10,-9,10,-9,-1);L(c,gold,2.4,-12,-1,0,-12,12,-1);
      P(c,dark,-3,10,-3,2,0,0,3,2,3,10);L(c,dark,1.4,-6,4,-6,6);L(c,dark,1.4,6,4,6,6)
    }else{
      P(c,white,-11,-8,0,-12,11,-8,10,1,7,7,0,13,-7,7,-10,1);
      P(c,dark,-8,-6,0,-9,8,-6,7,1,5,5,0,10,-5,5,-7,1);P(c,k,-6,-5,0,-7,6,-5,5,2,0,8,-5,2);
      if(type==='heavy'){L(c,gold,1.8,-9,-13,0,-16,9,-13);star(c,0,-1,7,gold)}
      else P(c,white,0,-8,6,-5,5,1,0,8)
    }
  }
  function drawUnit(c,u,cityHere,selected){
    const f=FA[u.f],here=typeof selected==='boolean'?selected:u.id===selected;
    c.save();if(cityHere){c.translate(22,-15);c.scale(.74,.74)}
    const R=here?23:20;
    shadow(c,1,6,R+7,R+5);E(c,'#0e2032',0,1,R+2,R+2);
    if(here)at(c,0,0,1,()=>{
      for(let j=0;j<4;j++){c.rotate(TAU/4);P(c,'#4e4024',-6,-24,0,-33,6,-24);P(c,'#fff7b2',-5,-24,0,-32,5,-24)}
    });
    E(c,g(c,-5,-R,6,R,'#ffffe8',here?'#ffcd49':f.light,here?'#ce7623':f.color),0,0,R+1,R+1);
    E(c,'#102941',0,0,R-1.6,R-1.6);
    E(c,g(c,-6,-18,8,20,f.light,f.color,'#163659'),0,0,R-3.8,R-3.8);
    E(c,'#041c3973',0,0,R-3.4,R-3.4);
    at(c,.6,1.3,1,()=>{crest(c,u.type,f.color);E(c,'#0a1f37ca',0,0,R-3.6,R-3.6)});
    crest(c,u.type,f.color);
    if(!u.f&&u.mp>0){E(c,'#0f233e',15,-15,5.4,5.4,1,'#ffec92');E(c,'#fff6b0',15,-15,3.4,3.4)}
    if(u.hp<maxhp(u)){
      L(c,'#11273e',6.6,-15,22,15,22);L(c,u.hp>maxhp(u)/3?'#7de969':'#ff623d',3.3,-15,22,-15+30*u.hp/maxhp(u),22)
    }
    c.restore()
  }
  function drawLabel(c,town){
    const f=FA[town.f],title=HexNames.city(town.name),capital=cap.includes(town.i);
    const font='bold 13px "Segoe UI",Arial,sans-serif';
    c.save();c.font=font;
    const w=Math.min(60,Math.max(28,Math.ceil(c.measureText(title).width/2)+12));c.restore();
    at(c,0,29,1,()=>{
      P(c,'#0d1b32b3',-w-5,2,-w,-8,w,-8,w+5,2,w,13,-w,13);
      P(c,g(c,0,-11,0,11,'#1b475b','#132e48','#12203a'),-w-5,0,-w,-11,w,-11,w+5,0,w,11,-w,11);
      L(c,f.light,1.3,-w-5,0,-w,-11,w,-11,w+5,0,w,11,-w,11,-w-5,0);
      L(c,f.color,2.4,-w+1,9,w-1,9);if(capital)star(c,-w-2,0,6,'#ffe784');
      E(c,'#172841',w-5,0,10.6,10.6,1.65,f.light);
      c.font=font;c.textBaseline='middle';c.textAlign='center';
      c.fillStyle='#fffae8';c.fillText(title,-6,0,2*w-19);c.fillStyle=f.light;c.fillText(town.pop,w-5,.5);
      if(town.hp<maxcity(town)){L(c,'#17243c',5,-w+1,13,w-1,13);L(c,'#ffb04f',2.8,-w+1,13,-w+1+(w-1)*2*town.hp/maxcity(town),13)}
    })
  }
  return {tile,decor,city,shore,resource,improve,drawUnit,drawLabel,district}
})();
function districtArt(ctx,kind,color,building){ART.district(ctx,kind,color,building)}
