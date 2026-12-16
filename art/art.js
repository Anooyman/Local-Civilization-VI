/*
 * 离线版《文明 VI》 v1.0 · 山海画坊
 * Original mesh library. Local +Y is up, +Z faces the viewer. One unit = hex radius.
 * No imports, images, scene sprites, gameplay state or event listeners.
 * build(options, emit) emits only non-indexed triangles with opaque sRGB albedo.
 */
(function(root){
  "use strict";
  const PI=Math.PI, TAU=2*PI, sin=Math.sin, cos=Math.cos;
  const ivory='#fff3cf', linen='#fffbec', stone='#dec69c', ochre='#b39062', gold='#ffc54a',
    wood='#92502e', teak='#613b2a', iron='#42536a', dark='#242436', jade='#298773',
    sea='#32bdd4', red='#d04124', orange='#ff8940', leaf='#539b42', tile='#d9502a';
  // Walls, roofing and trim. Roof silhouettes and civic landmarks vary separately.
  const palette={
    china:['#fae6b5','#135963','#ab3725'], japan:['#fff7e2','#273f60','#d44632'],
    egypt:['#ffd28c','#108391','#a8713f'], mali:['#db8a44','#f6c26c','#884421'],
    rome:['#ffecbd','#d34a26','#903627'], greece:['#fff9e2','#2177c6','#428ac3'],
    england:['#d4c8aa','#394965','#70456b'], norway:['#be6537','#3e4851','#763927'],
    maya:['#eee0ba','#24a49b','#c9472f'], inca:['#c9b799','#df932e','#9a3725'],
    mongolia:['#fff4d8','#df6232','#285d7f'], persia:['#ffdb9b','#098da6','#235b92']
  };
  function build(opt,emit){
    const {id,kind,color='#bb3e38',light='#ffdf85',civ='rome',tier=0,pop=1,building=false}=opt;
    const {mini}=opt;
    const porcelain={rome:['#ffefc5','#e35d36','#b83724'],china:['#fff3c6','#106f81','#c3372b'],japan:['#fffbed','#2a4c7c','#d74328'],greece:['#fffbed','#1788bb','#db7143']};
    const [wall,roof,trim]=(mini&&porcelain[civ])||palette[civ]||palette.rome;
    const veteran=!!opt.u?.grade;
    let offset=[0,0,0],sc=opt.size||1,co=1,si=0,next=opt.seed|0,nFaces=0;
    const rand=()=>((next=(Math.imul(next,1664525)+1013904223)|0)>>>0)/4294967296;
    const vertex=([x,y,z])=>[offset[0]+sc*(x*co+z*si), offset[1]+sc*y, offset[2]+sc*(z*co-x*si)];
    function at(x,y,z,angle,size,fn){
      const o=offset,s=sc,c=co,t=si;
      offset=vertex([x,y,z]); sc*=size;co=c*cos(angle)-t*sin(angle);si=t*cos(angle)+c*sin(angle);
      fn(); offset=o;sc=s;co=c;si=t;
    }
    function tri(a,b,c,k){emit(vertex(a),vertex(b),vertex(c),k);nFaces++}
    function quad(a,b,c,d,k){tri(a,b,c,k);tri(a,c,d,k)}
    function cap(A,k){for(let j=2;j<A.length;j++)tri(A[0],A[j-1],A[j],k)}
    function band(A,B,k){
      for(let j=0;j<A.length;j++){
        const i=(j+1)%A.length;
        quad(A[j],A[i],B[i],B[j],k)
      }
    }
    function rect(x,y,z,w,d){
      w*=.5;d*=.5;
      return [[x-w,y,z-d],[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d]]
    }
    function box(x,y,z,w,h,d,k,u=w,v=d,top=k){
      const A=rect(x,y,z,w,d),B=rect(x,y+h,z,u,v);
      band(A,B,k);if(top)cap(B,top)
    }
    function ring(x,y,z,r,n=8,a=0,d=r){
      const v=[];
      for(let i=0;i<n;i++){const t=a+i*TAU/n;v.push([x+r*sin(t),y,z+d*cos(t)])}
      return v
    }
    function cyl(x,y,z,r,h,s,k,n=8,top=k,a=0){
      const A=ring(x,y,z,r,n,a);
      if(!s){for(let i=0;i<n;i++)tri(A[i],A[(i+1)%n],[x,y+h,z],k);return}
      const B=ring(x,y+h,z,s,n,a);
      band(A,B,k);if(top)cap(B,top)
    }
    // Lathed volumes give the small figures a carved rather than cuboid profile.
    function profile(x,y,z,levels,n=8,depth=1,phase=0){
      let last;
      for(const [dy,q,k] of levels){
        const row=ring(x,y+dy,z,q,n,phase,q*depth);
        if(last)band(last,row,k);
        last=row
      }
      cap(last,levels[levels.length-1][2])
    }
    function beam(a,b,w,k,capTop=false){
      const [x,y,z]=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],len=Math.hypot(x,y,z),s=Math.hypot(x,z);
      if(!len)return;
      const ux=s?z/s:1,uz=s?-x/s:0,vx=y*uz/len,vy=(z*ux-x*uz)/len,vz=-y*ux/len;
      const face=([X,Y,Z])=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
        [X+(u*ux+v*vx)*w*.5,Y+v*vy*w*.5,Z+(u*uz+v*vz)*w*.5]);
      const A=face(a),B=face(b);band(A,B,k);if(capTop)cap(B,k)
    }
    function patch(x,y,z,w,d,k){cap(rect(x,y,z,w,d),k)}
    function facade(x,y,z,w,h,k){
      quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],k)
    }
    function stairs(x,y,z,w,h,d,n,k){
      for(let i=0;i<n;i++){
        const step=h/n,run=d/n;
        box(x,y,z+run*(i+.5),w,h-i*step,run,k)
      }
    }
    function hip(x,y,z,w,h,d,k,e=.6){
      const [A,B,C,D]=rect(x,y,z,w,d),L=[x-w*e/2,y+h,z],R=[x+w*e/2,y+h,z];
      tri(A,B,L,k);quad(B,C,R,L,k);tri(C,D,R,k);quad(D,A,L,R,k)
    }
    function lantern(x,y,z,r,k){
      cyl(x,y,z,r*.7,r*.95,r,k,6,null);
      cyl(x,y+r*.95,z,r,r*.75,0,k,6)
    }
    function mast(x,y,z,h,k=color,r=.012){
      box(x,y,z,r*2,h,r*2,teak);
      const u=h*.39,v=y+h-.025;
      quad([x,v-u*.68,z],[x+u*.88,v-u*.78,z-.04],[x+u*.88,v-u*.1,z-.04],[x,v,z],k);
      tri([x+u*.88,v-u*.78,z-.04],[x+u*1.48,v-u*.32,z+.02],[x+u*.88,v-u*.1,z-.04],k);
      quad([x,v,z+.002],[x+u*.88,v-u*.10,z-.038],[x+u*.88,v+.025-u*.1,z-.038],[x,v+.025,z+.002],light);
      cyl(x,y+h,z,r*2.1,h*.07,0,gold,5)
    }
    function tree(x,y,z,r,k=leaf){
      cyl(x,y,z,r*.203,r*1.81,r*.161,wood,5,null);
      profile(x,y,z,[[r*.69,r*.55],[r*1.106,r*.903,k],[r*1.95,r*.851,k],[r*2.554,r*.47,k],[r*2.815,r*.093,k]],6)
    }
    function palm(x,y,z,h){
      beam([x-h*.1,y,z],[x,y+h,z],h*.11,wood);
      for(let i=0;i<7;i++){
        const t=i*TAU/7,u=h*sin(t),v=h*cos(t),m=y+h;
        const L=[x+.33*u-.13*v,m+h*.13,z+.33*v+.13*u],R=[x+.33*u+.13*v,m+h*.13,z+.33*v-.13*u];
        tri([x,m,z],L,R,i%2?leaf:'#8ebe39');
        tri(L,[x+u*.74,m-h*(i%3)*.10,z+v*.74],R,i%2?'#267047':'#639e31')
      }
    }
    function island(r,k=stone,h=.06,n=8){
      cyl(0,-.055,0,r,h+.055,r*.94,ochre,n,k,PI/n)
    }
    // Glazed roofs. Projecting eaves roll up at all four corners;
    // a ridged spine and rows of tile ribs pick up the low morning sun.
    function eaves(y,w,d,h,k,edge,small=false){
      const steps=small?4:8;
      function strip(lift,rise,span,depth,material,from){
        const line=[];
        for(let f=0;f<4;f++)for(let j=0;j<steps;j++){
          const u=2*j/steps-1,dx=[-1,u,1,-u][f],dz=[u,1,-u,-1][f];
          const wave=u*u*u*u;
          line.push([span*dx*.5,y+rise+lift*wave,depth*dz*.5])
        }
        if(from)band(from,line,material);
        return line
      }
      const base=strip(h*.495,0,w,d);
      const brow=strip(h*.495,h*.118,w,d,edge,base);
      const midway=strip(h*.198,h*.298,w*.761,d*.674,k,brow);
      const crown=strip(h*.063,h,w*.49,d*.068,k,midway);
      const t=small?.012:.015;
      box(0,y+h,0,w*.581,t*1.17,t*1.87,edge);
      for(let j=0;j<4*steps;j++){
        if(j%steps===0){
          beam(brow[j],midway[j],t*1.23,edge,true);
          beam(midway[j],crown[j],t,edge,true);
          const [x,v,z]=brow[j];
          cyl(x,v,z,t*1.037,t*3.15,.001,gold,5)
        }else if(!small&&j%2===1){
          const up=p=>[p[0],p[1]+.003,p[2]];
          beam(up(brow[j]),up(midway[j]),t*.44,k);
          beam(up(midway[j]),up(crown[j]),t*.44,k);
        }
      }
      if(!small)for(const i of [-1,1]){
        beam([w*.214*i,y+h,0],[w*.315*i,y+h+.041,0],.018,edge,true);
        cyl(w*.273*i,y+h,0,.015,.081,.002,gold,6)
      }
    }
    function dwelling(x,y,z,a,s,roofAlt){
      at(x,y,z,a,s,()=>{
        if(civ==='mongolia'){
          cyl(0,0,0,.129,.124,.129,linen,7,null);cyl(0,.122,0,.14,.08,.048,roofAlt||wall,7,trim);
          cyl(0,.09,0,.132,.025,.132,trim,7,null);
          facade(0,0,.13,.057,.091,dark)
        }else{
          const flat=civ==='egypt'||civ==='mali'||civ==='persia';
          box(0,0,0,.245,.173,.188,wall,.245,.188,flat?ochre:null);
          facade(-.042,0,.096,.056,.11,teak);facade(.05,.074,.096,.043,.041,dark);
          if(flat){
            box(0,.153,0,.272,.037,.21,trim,.272,.21,wall);
            box(.051,.19,-.032,.128,.057,.121,wall,.128,.121,roofAlt||stone)
          }else{
            hip(0,.16,0,.306,.11,.244,roofAlt||roof,civ==='norway'?.88:.59);
            if(civ==='japan'||civ==='china'){
              box(0,.255,0,.231,.017,.021,roofAlt===roof?ochre:'#d6a772');
              box(0,.155,0,.311,.019,.252,'#56392b');
              for(let i of [-1,1]){
                box(i*.104,.016,.096,.014,.144,.012,trim);
                beam([i*.070,.254,0],[i*.143,.292,0],.013,'#dfbf79');
                beam([i*.143,.186,.114],[i*.187,.233,.152],.012,roof)
              }
            }else box(0,.153,0,.303,.02,.245,'#774e36')
            if(civ==='england')box(.066,.19,-.06,.044,.112,.046,wood)
          }
        }
      })
    }
    function shrine(){
      if(civ==='china'||civ==='japan'){
        const tang=civ==='china',cap=tang?'#f7b42b':roof;
        box(0,0,0,.532,.046,.406,ochre,.519,.396,stone);
        box(0,.046,0,.493,.043,.373,ivory);
        stairs(0,0,.185,.205,.093,.139,4,ivory);
        for(let l=0;l<3;l++){
          const y=.086+l*.178,w=.451-l*.109,d=.321-l*.070,h=l===0?.145:.119;
          const tile=l===2?cap:l===1?(tang?'#146274':'#2c4361'):roof;
          box(0,y,0,w,h,d,l===0?'#753325':wall,w,d,null);
          for(const i of [-1,1])at(0,y+.002,i*d*.517,i===1?0:PI,1,()=>{
            facade(0,.006,.002,w*.894,h-.026,'#422c2d');
            for(let j=-2;j<=2;j++){
              box(w*j*.219,.004,.013,.021,h,.024,trim);
              if(l<=1)box(w*j*.219,h-.033,.013,.031,.016,.036,gold)
            }
            if(!l)for(const j of [-1,1])lantern(j*.171,.034,.049,.028,'#e43b28')
          });
          eaves(y+h-.012,w+.218,d+.181,l===0?.124:.137,tile,tang?'#fbc352':'#cfbe9b')
        }
        cyl(0,.68,0,.027,.092,0,gold,6)
      }else if(civ==='egypt'){
        // Long shadows under the gold cap; a gateway and pair of slender pylons face the square.
        box(0,0,-.07,.545,.473,.44,wall,.071,.061);
        box(0,.47,-.07,.076,.065,.067,gold,.002,.002);
        for(let i of [-1,1]){
          box(.166*i,0,.175,.186,.244,.124,wall,.153,.107);
          box(.166*i,.234,.175,.169,.035,.126,roof,.203,.152,gold);
          box(.304*i,0,.205,.048,.329,.048,stone,.026,.026);
          cyl(.304*i,.329,.205,.027,.05,0,gold,4)
        }
        box(0,.154,.18,.18,.049,.12,roof);
        facade(0,.006,.153,.153,.152,teak)
      }else if(civ==='maya'||civ==='inca'){
        for(let i=0;i<4;i++){
          const s=.558-i*.081;
          box(0,i*.083,0,s,.083,s*.82,wall,s-.04,s*.82-.032,trim)
        }
        stairs(0,.008,.102,.127,.319,.244,7,ivory);
        box(0,.332,0,.232,.127,.18,wall);
        facade(0,.332,.091,.088,.106,dark);
        if(civ==='maya'){
          box(0,.456,0,.269,.055,.209,roof);
          box(0,.51,0,.159,.092,.064,trim,.089,.06,gold)
        }else hip(0,.459,0,.289,.137,.229,roof)
      }else if(civ==='england'){
        box(0,0,0,.427,.38,.287,wall);
        hip(0,.362,0,.46,.161,.337,roof);
        facade(0,.002,.145,.116,.153,teak);
        for(let i of [-1,1]){
          cyl(i*.18,0,.13,.089,.369,.084,stone,7,null);
          cyl(i*.18,.363,.13,.106,.08,.111,ivory,7,null);
          cyl(i*.18,.44,.13,.124,.185,0,roof,7)
        }
      }else if(civ==='mali'){
        box(0,0,0,.518,.273,.309,wall,.43,.236);
        for(let i of [-1,0,1]){
          const h=i?.418:.575,x=i*.17;
          box(x,0,.126,.147,h,.147,wall,.082,.08,roof);
          cyl(x,h,.126,.034,.057,0,ivory,6);
          for(let j=1;j<4;j++)box(x,j*.102,.179,.026,.026,.119,teak)
        }
        facade(0,.001,.20,.076,.156,dark)
      }else if(civ==='norway'){
        for(let i=0;i<3;i++){
          const w=.482-i*.153,d=.33-i*.084;
          box(0,i*.167,0,w,.134,d,wall);
          hip(0,i*.167+.115,0,w+.08,.176,d+.074,i?roof:trim,.77)
        }
        cyl(0,.585,0,.039,.159,0,gold,4);facade(0,0,.166,.086,.128,dark)
      }else if(civ==='mongolia'||civ==='persia'){
        const tent=civ==='mongolia';
        cyl(0,0,0,.259,.234,.253,wall,10,trim);
        cyl(0,.19,0,.274,.048,.281,trim,10,null);
        if(tent){
          cyl(0,.237,0,.281,.197,.09,roof,10,gold);
          cyl(0,.43,0,.094,.084,0,gold,8)
        }else{
          cyl(0,.24,0,.189,.16,.212,roof,10,null);cyl(0,.40,0,.212,.12,.15,roof,10,null);
          cyl(0,.52,0,.15,.087,0,roof,10);
          for(const i of [-1,1]){
            cyl(.209*i,0,.159,.058,.398,.044,wall,6,null);
            cyl(.209*i,.398,.159,.072,.126,0,roof,6)
          }
        }
        cyl(0,tent?.501:.592,0,.026,.091,0,gold,5);
        box(0,0,.243,.129,.185,.069,wall);
        facade(0,.002,.28,.079,.157,dark)
      }else{
        box(0,.002,0,.544,.064,.412,stone);
        box(0,.066,0,.49,.033,.36,ivory);
        stairs(0,.002,.20,.287,.09,.121,3,ivory);
        box(0,.094,-.046,.36,.25,.231,ochre);
        for(let i=-2;i<=2;i++){
          cyl(i*.102,.092,.145,.033,.032,.033,stone,7);
          cyl(i*.102,.122,.145,.027,.201,.023,linen,7);
          cyl(i*.102,.32,.145,.032,.031,.034,ivory,7);
        }
        for(let t of [-1,1])for(let j=0;j<3;j++)cyl(t*.201,.104,.069-.106*j,.022,.238,.019,ivory,7);
        box(0,.35,0,.511,.055,.374,ivory);
        hip(0,.405,0,.581,.165,.424,roof,.26);
        tri([-.25,.398,.189],[.25,.398,.189],[0,.54,.189],ivory);
        tri([-.152,.418,.191],[.152,.418,.191],[0,.502,.191],trim);
        cyl(0,.561,0,.029,.064,0,gold,5)
      }
    }
    function city(){

      // An inhabited hill, not a round platform. Street endpoints sit inside
      // the graded earth of this one cell; they do not imply extra farm yields.
      const capital=id==='capital',age=opt.era||0,east=civ==='china'||civ==='japan';
      const trees=['egypt','persia','mali'].includes(civ)?palm:tree;
      const roof2=east?'#414d54':civ==='rome'?'#ca5531':civ==='greece'?'#bc603c':trim;
      const path=age>=2?'#e7d4a9':'#cfa862';
      // Individual plots border a continuous pale public square.
      const ochrePaving=age>=2?'#ddc8ac':'#daba81';
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        if(Math.abs(i)+Math.abs(j)>3)continue;
        patch(.209*i,.001,.185*j,.203,.18,(i+j)%2?ochrePaving:'#c9a474')
      }
      patch(0,.002,0,.099,1.31,path);
      patch(.023,.003,-.012,1.27,.086,path);
      patch(0,.004,.094,.355,.241,stone);
      // The alley bends slightly with each stretch of housing.
      for(let j=0;j<4;j++)at(0,.003,j%2?.303:-.287,(j<2?1:-1)*.142,1,()=>{
        patch((j<2?1:-1)*.262,0,0,.504,.043,path)
      });
      // Furrows, threshing strips, corner orchards.
      for(const sign of [-1,1]){
        for(let l=0;l<2;l++)at(sign*(.156+l*.219),.006,l?.454:.546,(.094+.24*l)*sign,1,()=>{
          patch(0,0,0,.184,.174,'#a88736');
          for(let j=-2;j<=2;j++)patch(.035*j,.003,0,.026,.153,(j+l)%2?l?'#8aa341':'#e4b342':l?'#b4c85a':'#ffe080')
        });
        for(let row=0;row<2;row++)for(let i=0;i<2;i++){
          let x=sign*(.191+.217*i),z=(row===0?.178:-.172)+.024*sign;
          if(row===0&&i===0)x*=.87;
          if(row===1&&i===0)continue;
          dwelling(x,.007,z,-.11+.28*rand(),.52+rand()*.16,(row+i)%2?roof:roof2)
        }
        dwelling(sign*.323,.006,-.39,-sign*.22,.59,roof2);
        if(capital||pop>2)dwelling(sign*.124,.006,-.471,sign*.15,.54,roof);
        if(pop>3||age>=1)dwelling(sign*.537,.006,.052,sign*1.41,.51,roof2);
        if(pop>4||age>=2)dwelling(sign*.163,.006,.353,-sign*.32,.5,roof);
        if(pop>6||age>=3)dwelling(sign*.488,.006,-.286,sign*.37,.45,roof);
        for(let i=0;i<3;i++)trees(sign*(.512-.116*i),.003,i?.303:-.207,trees===palm?.156:.046+i*.007,i%2?leaf:'#27764b')
      }
      at(0,.008,-.099,0,(capital?.893:.76)+.026*age,shrine);
      // The gateway is deliberately asymmetric with the civic roof behind it.
      if(east){
        at(0,.009,.333,0,1,()=>{
          for(let i of [-1,1])box(i*.075,0,0,.029,.146,.035,trim);
          box(0,.116,0,.195,.028,.062,trim,.206,.065,gold);
          eaves(.138,.273,.137,.059,roof,gold,true)
        })
      }else if(civ==='rome'||civ==='greece'){
        for(let i of [-1,1])cyl(i*.076,.009,.324,.026,.114,.022,ivory,6);
        box(0,.123,.324,.214,.035,.069,stone,.235,.08,ivory);
        hip(0,.158,.324,.239,.061,.113,roof,.466)
      }
      for(let i of [-1,1]){
        at(i*.48,.009,.236,-i*.58,.416,()=>dwelling(0,0,0,.289,1,roof2));
        if(capital)dwelling(i*.497,.008,-.275,i*.32,.51,roof);
        if(age<1)dwelling(i*.503,.008,.031,i*1.55,.468,roof2);
        for(let j=0;j<3;j++){
          const x=i*(.253+j*.072),z=-.485+.045*j;
          if(!j)continue;
          trees(x,.004,z,trees===palm?.124:.044+j*.01,j===2?'#2c7451':'#497d31')
        }
      }
      mast(-.362,.018,-.171,capital?.471:.396,color,.009);
      if(capital){
        for(let i of [-1,1]){
          box(.090*i,.008,.207,.027,.077,.027,ochre);
          lantern(.09*i,.076,.207,.027,gold)
        }
      }
      if(age>=1){
        // Covered market, then a clock/pavilion tower, then a copper roof.
        for(let x of [-.305,.305])at(x,.009,.313,0,.58,()=>{
          for(let s of [-1,1])box(s*.135,0,0,.026,.135,.026,teak);
          for(let j=0;j<5;j++)hip((j-2)*.057,.115,0,.058,.056,.152,j%2?linen:trim,1)
        })
      }
      if(age>=2)at(.243,.005,-.225,.06,1,()=>{
        box(0,0,0,.153,.245,.144,wall,.119,.122,stone);
        facade(0,.12,.071,.034,.07,dark);
        if(east)eaves(.245,.209,.204,.095,roof,gold);
        else cyl(0,.24,0,.115,.118,.007,age===3?jade:roof,7);
        if(age===3){
          cyl(0,.298,0,.06,.139,.043,stone,7);
          cyl(0,.418,0,.072,.077,.001,jade,7);
          lantern(0,.48,0,.029,gold)
        }
      });

      if(opt.ct?.b?.includes('wall')){
        const A=ring(0,.035,0,.60,12,-PI/12);
        for(let i=1;i<A.length;i++){
          const a=A[i],b=A[(i+1)%A.length],x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5;
          at(x,.027,z,i*PI/6,1,()=>{box(0,0,0,.318,.106,.05,ochre,.309,.05,stone)});
          if(i%2===1){
            box(a[0],.024,a[2],.109,.158,.11,stone);
            box(a[0],.182,a[2],.13,.027,.13,trim,.13,.13,ivory)
          }
        }
      }
    }

    // Stylised crews, identifiable by silhouette even when their overhead insignia are hidden.
    function wheel(x,y,z,r){
      const xy=(r,z)=>ring(x,z,y,r,8).map(([X,Z,Y])=>[X,Y,Z]).reverse();
      const A=xy(r,z),B=xy(r,z+.039);
      band(A,B,teak);cap(B,wood);
      cap(xy(r*.74,z+.04),dark);cap(xy(r*.26,z+.048),gold);
      // Unequal spoke tips make rotation readable even at low frame rates.
      const phase=(opt.phase||0)*TAU;
      for(let j=0;j<5;j++){
        const a=phase+j*TAU/5,dx=cos(a),dy=sin(a);
        const tip=(len,w)=>[x+r*(dx*len-dy*w),y+r*(dy*len+dx*w),z+.045];
        quad(tip(.21,-.087),tip(.77,-.071),tip(.77,.071),tip(.21,.087),j===0?gold:ochre)
      }
    }
    function sailboat(k,simple=false){
      box(0,.006,0,.54,.149,.209,wood,.841,.282,teak);
      box(0,.155,0,.863,.041,.294,teak,.9,.312,ochre);
      box(0,.183,.157,.899,.027,.014,gold);
      box(-.073,.195,0,.028,.629,.03,teak);
      box(-.069,.737,.012,.531,.023,.024,teak);
      const A=[-.302,.723,.02], B=[.162,.723,.02],C=[-.35,.505,.108],D=[.21,.505,.108],
        E=[-.293,.28,.044],F=[.187,.28,.044];
      quad(C,D,B,A,linen);quad(E,F,D,C,linen);
      quad([-.159,.505,.112],[.02,.505,.112],[.018,.723,.023],[-.13,.723,.023],k);
      quad([-.13,.28,.058],[.02,.28,.058],[.02,.505,.112],[-.159,.505,.112],k);
      tri([.22,.303,.019],[.427,.303,.019],[.22,.674,.019],light);
      tri([-.076,.757,0],[.161,.812,.01],[-.076,.836,0],k);
      if(!simple)for(let i=-2;i<3;i++){
        const x=i*.137;beam([x-.043,.15,.167],[x+.027,.02,.297],.021,wood)
      }
    }
    function shield(x,y,z,heavy){
      if(heavy){
        box(x,y-.118,z,.228,.292,.061,gold);
        facade(x,y-.096,z+.032,.197,.248,color);
        facade(x,y-.096,z+.036,.032,.248,light);
        facade(x,y+.014,z+.036,.197,.032,light);
        tri([x-.113,y-.116,z+.03],[x,y-.204,z+.03],[x+.113,y-.116,z+.03],gold)
      }else{
        const circle=(r,z)=>ring(x,z,y,r,9).map(([X,Z,Y])=>[X,Y,Z]).reverse();
        const A=circle(.146,z),B=circle(.143,z+.039),C=circle(.114,z+.046),D=circle(.042,z+.075);
        band(A,B,iron);band(B,C,gold);band(C,D,color);cap(D,gold)
      }
    }
    function person(role,side,mounted=false){
      const scout=role==='scout',builder=role==='builder',settler=role==='settler', archer=role==='bow',spearman=role==='spear',
        worker=settler||builder,heavy=role==='heavy',guard=!worker&&!scout&&!archer&&!spearman,
        skin=['mali','egypt','inca','maya'].includes(civ)?'#a76139':'#e6a16c';
      // Feet, flared coat, contrasting belt; the face is recessed under each hat.
      for(let i of [-1,1]){
        const walk=(opt.phase||0)*TAU+(i<0?0:PI)+(side?.75:0),amp=opt.amplitude||0,
          step=sin(walk)*.15*amp,b=Math.max(0,cos(walk))*.117*amp;
        if(mounted){
          const knee=[i*.214,.086,.071],heel=[i*.22,-.047,.044];
          beam([i*.063,.151,0],knee,.077,teak);
          beam(knee,heel,.056,teak);
          box(heel[0],heel[1]-.022,heel[2]+.031,.068,.06,.097,dark);
        }else{
          const knee=[.069*i,.105+b*.83,.049+step*.38+i*.019];
          box(.064*i,.005+b,step+i*.031,.075,.066,.132,teak,.072,.109);
          beam([.061*i,.159,.014],knee,.058,worker?ochre:teak);
          beam(knee,[.064*i,.041+b,step+i*.031],.055,worker?ochre:teak)
        }
        if(!guard||i===-1){
          const swing=mounted?-.043:step*.56;
          beam([i*.084,.31,0],[i*.147,.19,.072-swing],.071,worker?ivory:iron);
          box(i*.139,.171,.071-swing,.061,.061,.066,skin)
        }
      }
      const tunic=worker?ivory:guard?iron:color;
      profile(0,0,0,[[.106,.124],[.188,.083,worker?ivory:color],[.252,.098,tunic],[.298,.109,tunic],[.325,.052,worker?light:color]],8,.76,PI/8);
      cyl(0,.181,0,.098,.027,.097,worker?color:teak,9,gold);
      if(!worker){
        // Separate cape and folds: narrow shoulders and a splayed hem.
        for(let j=0;j<5;j++){
          let a=j*.058-.145,lo=[a,.092+(j%2)*.021,-.148+.035*(j%2)];
          let b=[a+.058,.092+((j+1)%2)*.021,-.148+.035*((j+1)%2)];
          quad(lo,b,[(a+.058)*.62,.304,-.061],[a*.62,.304,-.061],j%2?color:trim)
        }
      }
      profile(0,0,.018,[[.31,.041],[.343,.074,skin],[.393,.082,skin],[.438,.072,skin],[.459,.031,skin]],9,.942);
      cyl(0,.389,.011,.084,.045,.075,teak,9,wood);
      if(!guard)for(const i of [-1,1]){
        facade(.029*i,.362,.09,.016,.014,dark);
        cyl(.079*i,.346,.018,.013,.021,.011,skin,5)
      }
      if(archer||spearman){
        if(archer){
          cyl(0,.424,.016,.121,.095,.152,roof,7);
          box(0,.414,.075,.237,.035,.188,color);
          beam([0,.467,-.062],[.008,.604,-.126],.026,light,true);bowArms()
        }else{
          cyl(0,.403,.019,.106,.114,.072,iron,7);
          box(0,.487,.012,.121,.058,.148,color,.054,.107,light);
          spearArms()
        }
      }else if(guard){
        profile(0,0,.012,[[.365,.111],[.381,.114,gold],[.437,.091,iron],[.474,.054,'#809cac'],[.488,.011,gold]],10,.988);
        cyl(0,.353,.016,.095,.027,.112,iron,10,gold);
        for(let i of [-1,1]){
          box(i*.067,.316,.07,.033,.069,.048,'#645442');
          box(i*.067,.312,.097,.036,.015,.015,gold)
        }
        const plume=side?light:color;
        if(heavy||!side){
          for(let j=0;j<4;j++)beam([0,.483-.003*j,.071-j*.036],[0,.54+.033*sin(j*.87),.117-.087*j],.049,plume,true)
        }else cyl(0,.464,.005,.034,.082,0,plume,5);
        if(civ==='japan'&&heavy){
          beam([-.065,.498,.078],[-.144,.583,.097],.027,gold,true);
          beam([.065,.498,.078],[.144,.583,.097],.027,gold,true);
          box(.092,.10,.091,.143,.211,.066,trim,.118,.053,color);
        }else shield(.068,.191,.126,heavy||civ==='rome');
        if(heavy){
          const swing=opt.attack?-.31:.08;
          beam([-.145,.122,.122],[-.145+swing,.557,.158],civ==='japan'?.031:.053,ivory,true);
          box(-.152,.247,.131,.127,.039,.127,gold)
        }else if(!side)mast(-.157,.195,.093,.48,color,.013);
        else box(-.157,.17,.092,.032,.409,.032,gold)
      }else if(scout){
        quad([-.224,.054,-.168],[.203,.053,-.179],[.096,.35,-.087],[-.092,.35,-.087],color);
        profile(0,0,-.037,[[.305,.105],[.389,.131,color],[.451,.116,color],[.552,.045,color],[.591,.001,trim]],8,.85);
        cyl(0,.405,-.012,.101,.054,.117,color,8);
        facade(0,.39,.101,.16,.036,light);
        box(0,.285,.054,.195,.053,.153,light);
        beam([-.147,.01,.088],[-.164,.591,.093],.025,teak,true);
        cyl(-.165,.575,.093,.038,.064,0,gold,5)
      }else if(builder){
        cyl(0,.429,-.029,.208,.034,.206,'#e99820',9,null);
        cyl(0,.462,-.029,.206,.124,0,'#ffdb5c',9);
        beam([-.122,.102,.099],[-.203,.419,.101],.032,wood);
        box(-.219,.404,.119,.201,.096,.102,iron,.219,.119,linen);
        box(0,.27,.09,.2,.044,.035,color)
      }else{
        // Wide brim and the dyed scarf distinguish civilians at map distance.
        cyl(0,.391,.009,.147,.021,.155,'#996337',10,null);
        cyl(0,.411,.009,.155,.055,.093,ivory,10);
        cyl(0,.466,.009,.092,.055,.056,'#edba62',10,ivory);
        cyl(0,.459,.007,.094,.023,.088,color,10);
        cyl(0,.302,.013,.092,.038,.083,color,9,light);
        box(0,.142,-.095,.167,.139,.078,wood,.168,.088,ochre)
      }
    }
    // Dedicated silhouettes: the shape carries the role before the overhead glyph is read.
    function bowArms(){
      const A=[];
      for(let j=0;j<=8;j++){const a=(j/8-.5)*PI*.94;A.push([.181+.129*cos(a),.302+.264*sin(a),.164])}
      for(let j=1;j<A.length;j++)beam(A[j-1],A[j],.028,teak);
      beam(A[0],A[8],.011,linen);
      if(veteran){
        beam([.025,.304,.13],[.034,.292,.339],.038,ochre,true);
        beam([-.13,.302,.327],[.17,.302,.327],.026,iron,true);
        box(.031,.271,.24,.062,.047,.212,wood)
      }else beam([-.114,.297,.061],[.202,.296,.149],.024,ochre,true);
      box(-.093,.126,-.13,.098,.287,.084,wood);
      for(let i=0;i<3;i++)beam([-.133+i*.034,.345,-.116],[-.153+i*.048,.496,-.121],.019,ivory,true);
    }
    function spearArms(){
      beam([-.111,.056,-.02],[-.24,veteran?.83:.704,.153],.037,teak,true);
      const add=veteran?.123:0,a=[-.265,.821+add,.203],b=[-.292,.69+add,.156],c=[-.21,.676+add,.139],d=[-.255,.686+add,.181];
      tri(a,b,c,iron);tri(a,c,d,linen);tri(a,d,b,'#b3c9ce');
      shield(.096,.245,.144,veteran)
    }
    function horse(){
      const horseCo=civ==='mongolia'?'#9b682e':civ==='scythia'?'#d18b53':'#ac7049';
      const phase=(opt.phase||0)*TAU,amp=opt.amplitude||0;
      // Opposite lead legs rock independently around the two shoulders.
      for(let z of [-1,1])for(let x of [-1,1]){
        const a=phase+(x===z?0:PI),k=sin(a)*.151*amp;
        const p=[x*.115,.281,z*.206],q=[x*.127,.131+Math.max(0,cos(a))*.057*amp,z*.213-k*.49],
          r=[x*.125,.023+Math.max(0,cos(a))*.131*amp,z*.23+k];
        beam(p,q,.077,horseCo);beam(q,r,.054,teak);box(r[0],r[1]-.015,r[2]+.025,.069,.061,.092,iron);
      }
      // Rounded barrel, shoulders and haunches. Saddle and legs share the
      // horse's vertical reference, so the rider cannot walk in mid-air.
      const mane='#533425',coat=civ==='mongolia'?'#6d462e':'#81462d';
      const bob=sin(phase*2)*amp*.021,tail=sin(phase+.82)*amp;
      const oval=(z,y,rx,ry)=>{
        const a=[];for(let i=0;i<10;i++)a.push([rx*cos(i*TAU/10),y+ry*sin(i*TAU/10),z]);return a
      };
      const body=[oval(-.346,.342,.041,.057),oval(-.26,.343,.156,.149),oval(-.132,.331,.171,.127),
        oval(.04,.349,.153,.134),oval(.176,.357,.159,.158),oval(.264,.359,.062,.082)];
      cap(body[0],coat);cap(body[5],horseCo);
      for(let j=1;j<body.length;j++)band(body[j-1],body[j],horseCo);
      box(0,.434,-.068,.318,.044,.25,color,.276,.225,trim);
      for(const sign of [-1,1]){
        box(sign*.155,.282,-.067,.026,.17,.218,color,.031,.225,trim);
        box(sign*.155,.29,-.067,.03,.017,.22,gold)
      }
      profile(0,0,.185,[[.303,.115],[.42,.133,horseCo],[.532+bob,.087,horseCo],[.602+bob,.058,horseCo]],8,1.19,.173);
      beam([0,.437,.096],[0,.595+bob,.161],.086,mane,true);
      at(0,bob,0,0,1,()=>{
        const skull=[oval(.163,.55,.054,.076),oval(.246,.553,.102,.094),oval(.32,.528,.077,.072),oval(.401,.475,.067,.051),oval(.427,.465,.048,.038)];
        for(let i=1;i<skull.length;i++)band(skull[i-1],skull[i],i<3?horseCo:coat);
        cap(skull.at(-1),mane);
        if(veteran)box(0,.588,.298,.124,.043,.153,iron,.108,.112,gold);
        for(const i of [-1,1]){
          cyl(i*.054,.621,.221,.032,.095,0,horseCo,5);
          box(i*.09,.555,.268,.022,.022,.022,dark);
          beam([i*.085,.53,.296],[i*.118,.531,.096],.013,teak,true)
        }
      });
      const tailMid=[tail*.026,.273,-.399];
      beam([0,.41,-.274],tailMid,.093,mane,true);
      beam(tailMid,[tail*.071,.132+.033*amp,-.414-amp*.093],.067,mane,true);
      at(0,.392+bob*.33,-.079,0,.874,()=>person(civ==='mongolia'?'bow':'spear',true,true))
    }
    function sling(){
      for(let i of [-1,1]){
        box(i*.151,.105,.003,.075,.103,.58,wood,.067,.58);
        for(let z of [-.176,.176])at(i*.203,.122,z,PI*.5,.92,()=>wheel(0,0,0,.134))
        beam([i*.147,.19,.146],[i*.095,.453,.019],.057,teak,true);
        beam([i*.147,.19,-.181],[i*.11,.436,.027],.055,wood,true)
      }
      beam([-.134,.411,.02],[.134,.411,.02],.10,gold,true);
      if(veteran)for(const x of [-.212,.212])box(x,.215,.001,.108,.122,.475,iron,.086,.457,ochre);
      const k=opt.attack||0;
      beam([0,.245,-.204],[0,.574+.113*k,.23-.275*k],.092,wood,true);
      box(0,.578+.113*k,.235-.275*k,.196,.059,.175,teak,.187,.167,ochre);
      if(k<.63)box(0,.635+.113*k,.239-.275*k,.102,.069,.115,iron,.076,.078,stone);
      mast(-.185,.18,-.247,.521,color);
      at(.245,-.009,-.14,-.188,.66,()=>person('builder',true))
    }
    function convoy(obvious=false){
      at(-.036,0,-.104,-PI/2,.83,()=>{
        box(0,.101,0,.529,.137,.264,wood);box(0,.211,0,.572,.043,.292,teak);
        for(let i of [-1,1]){
          wheel(.166*i,.119,.133,.122);
          at(.166*i,.119,-.133,PI,1,()=>wheel(0,0,0,.122))
        }
        if(obvious){
          for(let i of [-1,1]){
            box(i*.16,.263,0,.20,.131,.299,i<0?'#dba451':'#39937a',.197,.294);
            for(let s of [-1,1])box(i*.16+s*.037,.263,.151,.025,.135,.022,teak);
            cyl(i*.162,.401,.03,.077,.064,.069,iron,6);
          }
          mast(-.194,.229,.133,.468,color)
        }else{
          const L=[],R=[];
          for(let i=0;i<7;i++){
            const t=i*PI/6;L.push([-.244,.244+.231*sin(t),.163*cos(t)]);
            R.push([.244,.244+.231*sin(t),.163*cos(t)])
          }
          for(let i=0;i<6;i++){
            quad(L[i],R[i],R[i+1],L[i+1],i===2||i===3?linen:'#e7d7ae');
            for(let j of [-1,1]){
              const p=j>0?L:R,u=[j*.211,p[i][1]+.005,p[i][2]*1.021],v=[j*.211,p[i+1][1]+.005,p[i+1][2]*1.021];
              beam(u,v,.023,color,true)
            }
          }
          cap(L,stone);cap(R,dark);
          for(const k of [0,1,2,3,4,5])beam(R[k],R[k+1],.025,ivory,true);
          beam([.188,.179,0],[.447,.125,.126],.026,wood,true);
          beam([.188,.179,0],[.447,.125,-.122],.026,wood,true);
          for(let i of [-1,1])box(i*.167,.244,0,.049,.213,.143,color);
          mast(-.195,.221,.131,.434,color)
        }
      });
      at(.169,.003,.215,-.159,.924,()=>person('settler'))
    }
    function warship(){
      // Long red-and-cream sail and split twin oars make the galley unlike a transport.
      at(0,0,0,-PI/2,veteran?1.26:1.11,()=>{
        sailboat(color,true);
        for(let j=0;j<4;j++)for(let s of [-1,1]){
          const x=j*.176-.284,w=sin((opt.phase||0)*TAU)*(opt.amplitude||0)*.069;
          beam([x,.137,s*.16],[x-.109+w,.02,s*.345],.022,wood,true);
          box(x-.109+w,.014,s*.346,.058,.031,.072,ochre)
        }
        cyl(.421,.123,0,.073,.121,.046,gold,6);
        if(veteran){
          box(.264,.164,0,.19,.139,.221,wood,.175,.186,iron);
          for(const j of [0,1,2])box(.25-j*.078,.217,.151,.049,.093,.037,iron,.044,.035,ochre);
          box(-.314,.176,.015,.025,.515,.026,teak);
          quad([-.458,.351,.034],[-.183,.351,.033],[-.209,.665,.025],[-.426,.665,.025],color);
        }
        for(let j=0;j<3;j++)facade(-.278+j*.133,.175,.132,.093,.094,color);
      })
    }
    function lead(){
      if(id==='galley'){warship();return}
      if(opt.t?.type==='sea'||id==='boat'){if(civ==='norway'&&id==='scout')warship();else at(0,0,0,-PI/2,.83,()=>sailboat(color));return}
      if(id==='horse'){horse();return}
      if(id==='siege'){sling();return}
      if(id==='caravan'||id==='settler'){convoy(id==='caravan');return}
      if(id==='bow'||id==='spear'){
        at(-.154,0,-.101,.14,.95,()=>person(id,false));
        at(.145,0,.102,-.08,.88,()=>person(id,true));return
      }

      if(id==='builder'){
        at(-.107,0,.001,.272,1.112,()=>person(id));
        at(.206,0,-.011,-.119,1,()=>{
          box(0,0,0,.216,.159,.219,wood,.216,.219,stone);
          for(let i of [-1,1])box(i*.072,.011,0,.024,.161,.229,teak);
          box(0,.159,0,.214,.03,.046,color)
        })
      }else if(id==='scout'){
        at(-.059,0,-.042,.201,1.137,()=>person(id));
        // A little windhound at the pathfinder's side.
        at(.228,0,.043,.265,.89,()=>{
          for(let i of [-1,1])box(0,0,.088*i,.08,.113,.048,stone);
          box(0,.082,0,.111,.098,.266,ivory);
          box(0,.13,.117,.127,.123,.123,ivory);
          box(0,.168,.201,.076,.043,.066,wood);
          for(let i of [-1,1])cyl(i*.039,.241,.107,.038,.078,0,wood,4);
          beam([0,.146,-.113],[0,.237,-.203],.038,ivory,true)
        })
      }else{
        const big=id==='heavy';
        at(-.165,0,-.108,.238,big?.98:.875,()=>person(id,false));
        at(.105,0,.079,.123,big?1.034:.967,()=>person(id,true))
      }
    }


    function unit(){
      if(id==='galley'||opt.t?.type==='sea'||id==='boat'){
        at(-.048,0,.053,.04,.86,lead);
        if(id==='galley')at(.258,0,-.209,-1.64,.42,()=>sailboat(light,true));
        return
      }
      const foot=(x,z,a,s,role=id)=>at(x,0,z,a,s,()=>person(role,true));
      if(mini&&['guard','warrior','heavy','bow','spear'].includes(id)){
        // A readable three-figure company with pennant; avoid stacking five
        // tiny faces in one silhouette at regular camera distances.
        const s=id==='heavy'?.815:.757;
        at(-.047,0,.088,.025,s,lead);
        foot(.212,-.133,-.157,s*.811);
        mast(-.20,.01,-.126,.767,color,.01);
        return
      }
      if(id==='builder'){
        at(-.087,0,.002,.32,.605,lead);
        foot(.186,-.136,-.34,.545);
        foot(.11,.171,.12,.491);
      }else if(id==='settler'||id==='caravan'){
        if(mini){
          at(.121,0,.036,.091,.863,lead);
          foot(-.185,.189,.141,.707,'settler');
          mast(-.231,.06,-.087,.612,color,.01);return
        }
        at(.076,0,.078,.09,.741,lead);
        at(-.173,0,-.175,-.19,.548,lead);
        foot(-.155,.182,.185,.617,'settler')
      }else if(id==='scout'){
        at(-.049,0,.077,.12,mini?.772:.633,lead);
        foot(.077,-.13,-.342,.532)
      }else if(id==='horse'){
        at(-.102,0,.073,.104,.578,horse);
        at(.159,0,-.094,-.093,.486,horse)
      }else if(id==='siege'){
        at(-.045,0,.005,.071,.767,sling);
        foot(-.259,-.057,.28,.458,'builder')
      }else{
        const s=id==='heavy'?.625:.617;
        at(.015,0,.084,.085,s,lead);
        for(const i of [-1,1])foot(i*.162,-.161,.082*i,s*.877);
        if(id!=='bow')foot(.269,.063,-.08,s*.856)
      }
    }
    function field(x,z,w,d,a,rows,k){
      at(x,.014,z,a,1,()=>{
        box(0,-.038,0,w,.072,d,'#905223',w,d,'#b67a37');
        for(let i=0;i<rows;i++){
          const s=(w-.047)/rows,u=(i+.5-rows*.5)*s,green=k==='#b4ce35';
          box(u,.034,0,s*.87,.058,d*.91,i%2?k:'#f5b32b',s*.64,d*.874,green?(i%2?'#8bc93b':'#c6da33'):i%2?'#ffeb62':'#ffce37')
        }
      })
    }
    function improvement(){
      if(id==='oilWell'){
        island(.48,'#866648',.05);
        // Lattice derrick and a white storage tank with a safety stripe.
        for(const u of [-1,1])for(const v of [-1,1]){
          const foot=[-.1+u*.191,.053,v*.161];
          beam(foot,[-.1+u*.045,.781,v*.045],.031,iron);
          beam(foot,[-.1-u*.117,.41,v*.106],.019,wood)
        }
        for(let j=0;j<3;j++){
          const w=.408-.095*j;
          box(-.1,.25+j*.203,0,w,.035,w,iron,w,w,j===2?gold:ochre)
        }
        box(-.1,.77,0,.169,.065,.137,orange);
        cyl(.26,.046,.122,.14,.212,.14,linen,10,iron);
        cyl(.26,.151,.122,.143,.052,.143,red,10,null);
        return
      }
      if(id==='fishery'){
        // Curved little fishing skiff, tanbark sail and a chain of floats.
        box(.08,-.037,0,.51,.126,.136,teak,.745,.213,wood);
        box(.08,.084,0,.585,.025,.166,ivory);
        beam([.05,.05,0],[.05,.558,0],.024,teak);
        tri([.05,.55,0],[-.227,.149,.024],[.05,.149,.057],ivory);
        tri([.084,.491,0],[.357,.15,-.03],[.085,.15,.03],orange);
        for(let j=0;j<6;j++)cyl((j-2.5)*.14,0,.229+.09*sin(j*.6),.033,.071,.023,j%2?red:ivory,5);
        return
      }
      if(id==='pasture'){
        island(.54,'#8bb849',.039);
        for(const side of [-1,1])for(let j=-1;j<=1;j++){
          box(side*.329,.042,j*.319,.033,.223,.033,wood);
          if(j!==1)box(side*.329,.174,(j+.5)*.319,.026,.046,.332,ochre)
        }
        for(const z of [-.319,.319])box(0,.174,z,.677,.046,.026,ochre);
        dwelling(.22,.049,-.199,.01,.725,'#cc643d');
        box(.013,.042,.152,.21,.108,.102,wood,.205,.1,sea);
        return
      }
      if(id==='camp'){
        island(.522,'#8a9e58',.051);
        tree(-.327,.049,-.129,.134,jade);
        for(const side of [-1,1]){
          const x=.134*side+.096,z=.126*side;
          at(x,.054,z,.52*side,1,()=>{
            hip(0,0,0,.351,.275,.338,side===1?'#c3522d':ochre,.155);
            tri([-.072,.003,.158],[0,.194,.06],[.072,.003,.158],teak)
          })
        }
        cyl(-.219,.066,.22,.099,.099,.054,orange,5,gold);
        return
      }
      if(id==='quarry')return stoneWorks();
      if(id==='farm'){
        field(-.231,.025,.413,.664,.061,5,'#dc9c29');
        field(.198,.211,.395,.351,-1.47,4,'#a6ba28');
        field(.205,-.161,.45,.309,.135,4,'#b4ce35');
        dwelling(.268,.086,-.245,-.21,.837,'#b7351c');
        tree(.443,.021,-.11,.073);
        for(let i=0;i<3;i++)box(-.352+i*.13,.018,.394,.021,.131,.021,teak);
        cyl(-.355,.105,.232,.082,.084,.063,ochre,6,gold);
        cyl(-.355,.189,.232,.076,.066,0,gold,6);
        box(-.22,.094,.395,.364,.022,.021,ivory)
      }else if(id==='mine'){
        // Three raked benches, timber scaffold, elevated chute and open pit.
        island(.518,'#786662',.074,8);
        for(let i=0;i<3;i++){
          const r=.4-i*.106;
          cyl(.044,.075+i*.073,-.03-i*.079,r,.073,r*.946,'#836858',7,i===2?dark:'#c79961')
        }
        for(const i of [-1,1])for(const j of [-1,1]){
          const x=.079+i*.152,z=-.077+j*.117;
          beam([x,.137,z],[.079+i*.106,.566,-.077+j*.063],.035,teak)
        }
        box(.079,.471,-.077,.315,.046,.218,wood);
        hip(.079,.571,-.077,.356,.108,.237,red);
        for(let i of [-1,1])beam([.079+i*.067,.307,-.032],[.248+i*.067,.065,.379],.027,teak);
        for(let i=0;i<5;i++){
          const s=i*.20;
          box(.079+.169*s,.307-.242*s,-.032+.411*s,.172,.022,.034,stone)
        }
        box(-.119,.09,.258,.212,.105,.174,wood,.229,.189,iron)
      }else if(id==='mill'){
        island(.497,'#cc9a56',.041,8);
        for(let i=0;i<4;i++)tree(-.346+i*.18,.041,-.204+rand()*.147,.115+rand()*.04,i%2?'#1f7760':'#72ad37');
        box(.185,.043,.039,.368,.206,.325,wood);
        hip(.185,.236,.039,.442,.167,.416,red,.826);
        facade(.143,.045,.203,.143,.155,teak);
        for(let i=0;i<4;i++){
          const y=i===3?.199:.089,z=i===3?.232:.12+i*.114;
          beam([-.408,y,z],[-.031,y,z],.096,i%2?teak:wood,true)
        }
      }else if(id==='plantation'){
        island(.507,'#a6bf39',.041);
        for(let i=0;i<3;i++)for(let j=0;j<2;j++){
          const x=-.22+i*.229,z=.044+j*.205;
          tree(x,.04,z,.108,i===j?'#7cbe3f':jade);
          lantern(x+.051,.188,z+.061,.043,'#ce4086')
        }
        dwelling(.125,.042,-.234,-.263,1.27,'#ad3f75')
      }else if(id==='saltern'){
        island(.512,ivory,.046);
        for(let x of [-.158,.158])for(let z of [-.154,.154]){
          box(x,.046,z,.305,.033,.301,stone,.301,.295,linen);
          patch(x,.081,z,.26,.25,x*z>0?'#64ddd1':'#48bed0')
        }
        for(let i=0;i<4;i++)cyl(.042+i*.082,.081,.114+i*.038,.122,.152+rand()*.08,0,linen,5)
      }
    }
    function resource(){
      // Only the renderer's already-visible identifier reaches this library.
      if(id==='oil'){
        cyl(0,.006,0,.26,.026,.25,'#312a29',8,'#162937');
        for(const m of [-1,1])cyl(m*.114,.039,m*.072,.087,.029,.048,'#284555',7,'#537779');
        return
      }
      const veins={uranium:['#434752','#a6ca64'],aluminum:['#ae4e34','#f0b080'],coal:['#171f2e','#526277'],niter:['#b9a589','#fff9d5'],
        amber:['#ce7127','#ffc242'],jade:['#176455','#52e9ba'],diamonds:['#557792','#d4ffff'],gypsum:['#c28a72','#f9f2e8'],
        mercury:['#a73331','#c9d6d9'],silver:['#687984','#e0e8ec'],marble:['#9d8489','#f8f6e6'],copper:['#97502a','#dca767']};
      if(veins[id]){
        const [body,edge]=veins[id];
        for(let j=0;j<5;j++){
          const a=j*2.39,d=j?.161:0,x=d*cos(a),z=d*sin(a),h=j?.079+rand()*.123:.239;
          if(id==='marble')box(x,-.044,z,.175,h,.159,body,.161,.149,edge);
          else cyl(x,-.026,z,.111,h,rand()*.047+.035,body,5,edge,a)
        }
        return
      }
      if(['horses','cattle','sheep','deer','ivory','furs'].includes(id)){
        const coat={horses:'#bc692e',sheep:linen,deer:'#d69456',cattle:'#f0dcc8',ivory:'#8c979e',furs:'#824735'}[id];
        const long=id==='horses'||id==='deer',scale=id==='ivory'?1.25:id==='sheep'?.83:1;
        at(.061,.004,0,.21,scale,()=>{
          for(let i of [-1,1])for(let j of [-1,1])box(.095*i,0,.045*j,.029,.166,.023,teak);
          box(0,.11,0,.27,.129,.135,coat,.24,.147);
          const h=long?.311:.196;
          beam([-.085,.186,0],[-.16,h,0],.086,coat);
          box(-.189,h-.02,0,.133,.085,.087,coat);
          beam([.124,.19,0],[.188,.085,.01],.032,teak);
          if(id==='ivory')beam([-.234,h,0],[-.237,.035,0],.046,coat);
          else if(id!=='furs')for(const side of [-1,1])beam([-.175,h+.023,0],[-.163,h+.112,.068*side],.02,long?teak:ivory);
          if(id==='cattle')box(.04,.155,0,.081,.071,.148,dark)
        });
        return
      }
      if(['turtles','whales','crabs','pearls'].includes(id)){
        const tint={turtles:'#6b9234',whales:'#253958',crabs:'#e25730',pearls:'#e9d1ee'}[id];
        for(let j=0;j<(id==='whales'?1:2);j++)at(j?.12:-.087,.007,j?.108:-.064,j?-.23:.317,id==='whales'?1.54:1,()=>{
          const r=id==='whales'?.171:.097;
          cap(ring(0,.024,0,r,8,0,r*.61),tint);
          for(let d of [-1,1])tri([0,.024,0],[r*.32,.024,d*r*.6],[r*.92,.026,d*r*.91],tint);
          if(id==='pearls')cyl(0,.026,0,.06,.054,.034,ivory,6,linen);
          if(id==='whales')tri([-.105,.028,0],[.012,.16,.01],[.067,.026,0],tint);
        });
        return
      }
      if(['wheat','rice','maize','sugar','tobacco'].includes(id)){
        const head={rice:ivory,wheat:gold,maize:orange,sugar:'#92c148',tobacco:'#ba8148'}[id];
        for(let j=0;j<7;j++){
          const x=.16*sin(j*2.4),z=.157*cos(j*2.4),h=.103+rand()*.155;
          beam([x,0,z],[x+.039,h,z],.024,leaf);
          cyl(x+.039,h,z,.043,.093,.014,head,4)
        }
        return
      }
      if(!['stone','reef','fish','silk','salt','iron'].includes(id)){
        const fruit={bananas:gold,citrus:orange,cocoa:'#793d29',coffee:red,cotton:ivory,dyes:'#a947d0',honey:gold,incense:'#db9240',
            olives:'#bace73',spices:'#c8382a',tea:'#94bf43',truffles:'#5b4535',wine:'#7c408e'}[id]||orange;
        for(let j of [-1,1]){
          const x=.097*j,z=j*.061;
          if(id==='bananas')palm(x,.007,z,.262);
          else tree(x,.006,z,.087+.018*rand(),j>0?leaf:jade);
          lantern(x-.007,.122,z+.09,.05,fruit);
          lantern(x+.071,.144,z-.023,.048,fruit)
        }
        return
      }
      if(id==='stone'){
        for(let k=0;k<4;k++){
          const x=k%2?.104:-.106,z=k>1?.088:-.077,q=k===2?.098:k===3?.135:.222;
          box(x,-.084,z,.191,q+.026,.147,'#8996a1',.187,.155);
          box(x,q-.058,z,.188,.044,.151,'#cdd4ce',.139,.132,'#efefde')
        }
        return
      }
      if(id==='reef'){
        // Submerged rock ledges and branched corals, not islands with huts.
        const bed=(x,z,w,h,c,a)=>{
          const points=ring(x,h,z,w,10,a,w*.687);
          for(let i=0;i<10;i++){
            const v=.81+rand()*.33;
            points[i][0]=x+v*(points[i][0]-x);
            points[i][2]=z+v*(points[i][2]-z)
          }
          for(let i=0;i<10;i++)tri(points[i],points[(i+1)%10],[x,h+.006,z],c)
        };
        for(let i=0;i<4;i++){
          const x=(i-1.5)*.179,z=i%2?.091:-.097;
          bed(x,z,.236,-.013,'#56edd6',.39);
          bed(x,z,.192,-.008,'#209795',.119);
          bed(x,z,.143,-.001,i%2?'#197574':'#208283',.256);
          for(let j=0;j<3;j++){
            const a=.721+j*1.85+i*.58,u=x+.095*cos(a),v=z+.054*sin(a),h=.046+.039*rand();
            const point=[u,h,v],color=j===0?'#ffaa4d':j===1?'#ff7580':'#e98058';
            beam([u-.032*cos(a),-.009,v-.03*sin(a)],point,.031,color);
            for(const t of [-1,1])beam(point,[u+t*.041*cos(a),h+rand()*.065+.016,v+t*.04*sin(a)],.024,t<0?color:'#ffd699',true)
          }
        }
        return
      }
      if(id==='fish'){
        for(let j=0;j<3;j++)at((j-1)*.198,.009,(j%2?1:-1)*.109,.28+j*.23,j%2?.97:.761,()=>{
          const tail=[.073,.012,0],shade='#094371';
          tri(tail,[-.03,.032,-.054],[-.153,.015,0],shade);
          tri(tail,[-.03,.032,.054],[-.153,.015,0],'#e3f0d4');
          tri([.067,.014,0],[.15,.019,-.05],[.15,.019,.065],shade)
        });
        return
      }

      if(id==='silk'){

        // Mulberries, drying lines and the red-dyed ribbon at the base.
        for(const i of [-1,1]){
          tree(i*.173,.006,-.137,.113,i<0?'#498d35':'#7ca03b');
          box(i*.204,-.022,.025,.023,.274,.021,teak)
        }
        beam([-.214,.247,.028],[.214,.239,.028],.023,wood);
        for(let k=0;k<4;k++){
          let x=(k-1.5)*.093;
          facade(x,.078+(k%2)*.014,.028,.081,.162,k%2?'#ef91a4':'#c64c73');
          facade(x,.089+(k%2)*.014,.031,.081,.018,gold);
        }

      }else if(id==='salt'||id==='iron'){
        const salt=id==='salt';
        cyl(0,-.021,0,.277,.108,.241,salt?'#7cc5d3':'#ae6547',7,salt?'#d9fbff':'#8c5440');
        for(let i=0;i<4;i++){
          const a=i*1.71,x=.139*sin(a),z=.111*cos(a),h=.131+rand()*.084;
          const k=salt?(i%2?'#a1ebff':'#ffffff'):(i%2?'#66748b':'#303a50');
          cyl(x,.068,z,.104,h,salt?0:.069,k,5,salt?linen:'#b3c4d6',a)
        }
        cyl(-.042,.086,-.058,.132,.286,salt?0:.067,salt?'#ffffff':iron,5,'#ffb35a')
      }
    }
    // New district silhouettes. Local bends are passed in by the visible
    // board, never inferred from hidden occupants or an opponent's queue.
    function lock(){
      const arms=opt.ports?.length===2?opt.ports:[{a:0,d:.634,y:0},{a:PI,d:.634,y:0}];
      for(const arm of arms)at(0,0,0,arm.a,1,()=>{
        const h=.051,y=h+arm.y,d=arm.d;
        quad([-.135,h,-.064],[.135,h,-.064],[.135,y,d],[-.135,y,d],'#219cc8');
        for(const s of [-1,1]){
          const x=s*.138;
          beam([x,h+.023,.13],[x,y+.023,d],.044,ivory,true);
          beam([x,h-.014,.13],[x,y-.014,d],.071,ochre,true);
          beam([s*.097,h+.005,.12],[s*.097,y+.005,d],.021,'#68eff0');
          box(s*.139,-.047,.259,.097,.213,.103,stone,.074,.097,linen)
        }
        beam([-.128,h+.059,.261],[.128,h+.059,.261],.027,teak,true);
        box(.236,.021,.373,.129,.126,.161,ivory);
        hip(.236,.142,.373,.161,.083,.195,red)
      });
      cyl(0,-.031,0,.247,.075,.225,ochre,12,'#1699b9');
      at(0,.05,0,arms[0].a+1.59,.328,()=>sailboat('#127998',true))
    }
    function dam(){
      // Spillways with a stone crest and stepped retaining buttresses.
      box(0,-.064,-.19,.714,.117,.538,'#a6936b',.778,.516,sea);
      box(0,-.054,.289,.538,.118,.318,stone,.512,.351,'#38c3cb');
      for(let i=-2;i<=2;i++){
        const x=i*.169,z=.061-.026*i*i;
        box(x,-.049,z,.105,.439,.351,stone,.104,.144,ivory);
        box(x,.38,z,.124,.078,.193,linen,.108,.172,iron);
        if(i<2){
          const j=(i+.5)*.169;
          box(j,-.025,z-.041,.131,.361,.113,iron);
          beam([j,.282,z+.013],[j,.079,z+.225],.121,'#52c8d9',true);
          beam([j+.012,.274,z+.051],[j+.012,.088,z+.279],.028,linen,true)
        }
      }
      box(0,.342,.002,.851,.06,.119,ochre,.85,.12,ivory);
      dwelling(-.283,.067,-.257,.18,.797,red);
      tree(.368,.049,-.266,.111,jade)
    }
    function beachPier(){
      box(.032,-.116,-.066,.643,.23,.471,'#935339',.646,.48,stone);
      box(.022,.063,.129,.96,.077,.25,teak,.947,.253,'#e2ac68');
      for(let i=-3;i<=3;i++)cyl(i*.142,-.044,.252,.019,.242,.014,teak,5,ivory);
      for(const z of [.008,-.141]){
        for(const side of [-1,1])beam([side*.205,.112,z],[0,.491,z],.037,iron,true);
        for(let i=0;i<12;i++){
          const point=j=>[.32*sin(j*PI/6),.491+.32*cos(j*PI/6),z];
          beam(point(i),point(i+1),.031,z>0?gold:'#ff8344');
          const [x,y]=point(i);
          if(z>0){
            if(i%2===0)beam([0,.491,z],[x,y,z],.017,ivory);
            box(x,y-.064,z,.099,.068,.106,i%3===0?'#db3c29':i%3===1?'#22c297':'#2870ba',.111,.114,linen)
          }
        }
      }
      beam([0,.491,-.161],[0,.491,.072],.085,orange,true);
      cyl(-.313,.133,.126,.176,.093,.153,linen,10,'#36d4de');
      palm(.369,.141,.133,.36);
      for(let j=0;j<2;j++)at(.19+j*.136,.135,.163,.07,.45,()=>{
        cyl(0,0,0,.021,.28,.014,wood,6);cyl(0,.234,0,.169,.127,.003,j?gold:'#ff653a',8)
      })
    }
    function forum(){
      box(0,-.043,0,.833,.122,.714,'#956b4f',.773,.702,stone);
      stairs(0,-.011,.345,.475,.089,.173,4,ivory);
      box(0,.078,-.095,.643,.095,.407,ivory);
      for(const x of [-.26,-.161,.161,.26]){
        cyl(x,.169,.057,.042,.302,.033,linen,8);
        box(x,.454,.057,.087,.044,.09,stone)
      }
      box(0,.169,-.153,.484,.317,.183,'#daaa6e');
      facade(.004,.169,-.058,.158,.245,teak);
      box(0,.491,-.104,.692,.069,.431,ivory,.717,.451,gold);
      hip(0,.554,-.104,.751,.192,.484,roof,.197);
      tri([-.307,.559,.127],[.307,.559,.127],[0,.707,.127],ivory);
      box(0,.602,.13,.062,.047,.022,gold);
      mast(-.326,.078,.23,.48,color);mast(.309,.078,.237,.46,color);
      cyl(0,.079,.216,.116,.048,.094,ivory,9,sea);
      cyl(0,.128,.216,.033,.081,.021,gold,7)
    }
    function holyCourt(){
      box(0,-.043,.015,.749,.117,.664,ochre,.636,.588,'#85b961');
      for(let i=0;i<3;i++)box(0,.072+i*.056,-.057,.517-.056*i,.056,.462-.055*i,stone,.507-.056*i,.454-.055*i,ivory);
      stairs(0,.074,.172,.263,.161,.244,5,linen);
      box(0,.238,-.049,.324,.235,.315,'#ffedbb');
      facade(0,.239,.111,.121,.197,'#6a3536');
      for(const x of [-.193,.193])for(const z of [-.233,.141])cyl(x,.195,z,.025,.317,.028,'#b44322',6,ivory);
      for(let i=0;i<3;i++){
        const r=.308-.069*i,y=.478+i*.113;
        cyl(0,y,-.053,r,.12,r*.46,i===2?gold:'#be3c29',8,gold,PI/8);
        cyl(0,y,-.053,r,.028,r-.02,gold,8,null,PI/8)
      }
      cyl(0,.815,-.053,.062,.162,.004,gold,6);
      for(const s of [-1,1]){tree(s*.28,.072,.176,.108,jade);lantern(s*.171,.081,.286,.053,red)}
    }
    function stoneWorks(){
      for(let j=0;j<3;j++){
        const z=-.29+.192*j,y=.327-.078*j;
        box(0,-.042,z,.857-.144*j,y,.222,'#999992',.827-.144*j,.212,'#ddd6c2');
        for(let k=-1;k<=1;k++)box(k*(.214-.029*j),y-.04,z,.193-.026*j,.072,.159,'#b5b6b4',.17-.026*j,.145,'#f0eee3')
      }
      for(let k=0;k<2;k++)box(-.174+k*.185,-.076,.271,.177,.167,.139,'#aaa69b',.167,.13,ivory);
      for(let x of [.221,.411])beam([x,.02,.253],[.325,.621,.143],.039,teak,true);
      beam([.427,.467,.179],[-.063,.633,.236],.055,wood,true);
      beam([-.028,.601,.234],[-.028,.293,.234],.015,teak,true);
      box(-.028,.215,.234,.131,.091,.121,'#adafaa',.131,.118,'#ebeadf')
    }
    function pier(){
      box(-.044,-.096,.166,.901,.203,.213,teak,.921,.223,'#d49750');
      box(.312,-.087,-.102,.215,.21,.509,wood,.218,.519,ochre);
      for(let i=0;i<11;i++)box(i*.081-.44,.105,.166,.073,.017,.213,i%2?'#f0be7c':'#f9cb98');
      for(let i=0;i<6;i++){
        const x=i*.167-.433;
        cyl(x,-.023,.274,.028,.218,.025,teak,6,ivory);
        beam([x,.142,.204],[x,.027,.354],.025,wood)
      }
      at(-.136,-.043,-.129,-.106,.824,()=>sailboat('#e2442b',true));
      for(let k=0;k<3;k++)beam([-.38+.076*k,.013,-.312-k*.031],[-.192+.057*k,.015,-.336-k*.031],.014,linen,true);
      dwelling(.317,.126,-.211,1.338,.81,'#c84929');
      mast(.347,.124,.127,.49,color)
    }

    function district(){
      if(id==='canal')return lock();
      if(id==='dam')return dam();
      if(id==='waterpark')return beachPier();
      if(id==='holy')return holyCourt();
      if(id==='plaza')return forum();
      if(mini&&id==='harbor')return pier();

      const k=({orchard:'#6cad94',commercial:'#f4b63f',entertainment:'#e8675d',spaceport:'#6696da',harbor:'#e2a840',forge:'#cc5326',college:'#2fb9c9',theatre:'#b75290'})[id]||gold;
      if(mini){
        // Low stepped courtyards, without the gold coasters of the chart.
        box(0,-.073,.002,.844,.129,.679,ochre,.809,.641,'#b3946a');
        box(0,.056,0,.787,.049,.638,stone,.765,.601,id==='camp'||id==='orchard'?'#8ab75a':'#e8d6a8');
        if(id==='orchard'){
          for(let i of [-1,1])at(i*.434,.01,.022,0,.91,()=>tree(0,0,0,.106,jade));
        }else if(id!=='entertainment'&&id!=='camp'){
          stairs(0,-.023,.30,.21,.126,.155,4,ivory);
          tree(-.333,.071,.277,.073,jade)
        }
      }else{
        island(.599,k,.057,8);cyl(0,.058,0,.525,.047,.489,stone,8,id==='harbor'?sea:ivory,PI/8)
      }
      if(id==='camp'){
        patch(0,.113,0,.64,.65,'#bfaa72');
        for(const z of [-.32,.32])for(const x of [-.29,.29]){
          cyl(x,.087,z,.071,.172,.071,stone,6);
          hip(x,.249,z,.144,.082,.138,roof,.52);
        }
        for(const z of [-.289,.289])for(const x of [-.14,.14])box(x,.107,z,.212,.096,.053,wood);
        for(const x of [-.276,.276])box(x,.105,0,.052,.095,.483,wood);
        for(const x of [-.13,.13]){
          mast(x,.117,-.145,.256,color,.009);
          beam([x,.148,.037],[x,.29,.123],.041,teak,true);
        }
      }else if(id==='college'){
        cyl(-.071,.106,-.047,.236,.247,.221,stone,10,iron);
        cyl(-.071,.339,-.047,.256,.049,.272,'#165780',10,gold);
        cyl(-.071,.389,-.047,.237,.101,.224,'#29bdc7',10,null);
        cyl(-.071,.49,-.047,.224,.122,.157,'#12929f',10,null);
        cyl(-.071,.612,-.047,.157,.052,.044,'#4dd7db',10,gold);
        cyl(-.071,.66,-.047,.026,.097,0,gold,5);
        for(let i=0;i<6;i++)box(-.071+.224*sin(i*1.05),.11,-.047+.224*cos(i*1.05),.041,.235,.047,linen);
        stairs(-.069,.106,.183,.157,.154,.203,4,stone);
        dwelling(.272,.106,.045,1.199,.862,'#107b9c');
        tree(-.284,.106,.186,.089,jade)
      }else if(id==='forge'){
        for(let i=0;i<2;i++){
          const h=i?.577:.461,x=.006+i*.246;
          cyl(x,.102,-.201,.102,h,.067,'#934b31',7,null);
          cyl(x,.102+h,-.201,.093,.047,.093,iron,7,orange);
          cyl(x,.051+h,-.201,.079,.031,.079,ivory,7)
        }
        box(-.021,.106,.029,.536,.242,.307,'#ad4d2a');
        hip(-.021,.327,.029,.607,.178,.371,iron,.761);
        if(mini){
          for(const x of [-.237,-.1,.05,.193])beam([x,.509,.029],[x,.334,.218],.022,'#9aa9b3',true);
          for(const x of [-.222,.172])facade(x,.198,.186,.074,.064,gold);
          for(const x of [.006,.252])for(const y of [.341,.407])cyl(x,y,-.201,.092,.028,.094,'#e5b561',7,null)
        }
        facade(-.029,.106,.185,.243,.177,dark);
        facade(-.029,.107,.187,.178,.134,orange);
        facade(-.029,.108,.189,.116,.071,gold);
        for(let i=0;i<3;i++)box(.122+i*.067,.106,.247,.055,.05,.106,iron,.055,.106,stone)
      }else if(id==='harbor'){
        box(-.129,.106,.098,.591,.062,.157,teak,.591,.157,wood);
        box(.119,.106,-.082,.139,.068,.47,wood);
        at(-.137,.128,-.106,-.084,.693,()=>sailboat(red,true));
        dwelling(.268,.106,.052,1.329,.868,'#cb5525');
        for(let i=0;i<4;i++)box(-.327+i*.167,.108,.182,.032,.109,.032,teak)
      }else if(id==='theatre'){
        // A stepped orchestra with exposed tier profiles and a magenta canopy.
        for(let i=0;i<4;i++){
          let A,B;const r=.20+i*.073,y=.13+i*.058;
          for(let j=0;j<=10;j++){
            const t=j*PI/10;
            const a=[r*cos(t),y,-r*sin(t)+.058],b=[(r+.069)*cos(t),y,-(r+.069)*sin(t)+.058];
            if(j){
              quad(A,a,b,B,i%2?ivory:stone);
              quad([A[0],.106,A[2]],A,a,[a[0],.106,a[2]],i===0?trim:'#af6047')
            }
            A=a;B=b
          }
        }
        box(0,.104,.152,.429,.083,.237,'#a65942');
        for(let i of [-1,1])box(i*.181,.187,.184,.037,.294,.041,ivory);
        hip(0,.476,.152,.552,.115,.241,k,.25);
        facade(0,.194,.036,.342,.143,'#be3e85')
      }else if(id==='orchard'){
        patch(0,.11,0,.17,.85,sea);
        for(const x of [-.36,-.12,.12,.36]){
          box(x,.107,.025,.082,.36,.171,stone);
          box(x,.107,.025,.123,.067,.202,ivory);
          box(x,.373,.025,.14,.067,.185,ivory)
        }
        box(0,.433,.025,.88,.081,.173,stone);
        box(0,.513,.025,.88,.012,.12,sea);
        for(const z of [-.05,.101])box(0,.506,z,.88,.048,.038,ivory)
      }else if(id==='commercial'){
        for(const x of [-.257,0,.257])for(const z of [-.175,.166]){
          box(x,.104,z,.17,.118,.197,teak);
          for(const n of [-1,1])box(x+.075*n,.218,z+.062,.022,.123,.022,wood);
          if(mini){
            const awning=x?z<0?"#f78924":"#bc3425":"#169673";
            for(let i=-2;i<3;i++){
              const u=x+i*.045;
              for(const j of [-1,1]){
                const y=z+j*.126;
                quad([u-.022,.329,y],[u+.023,.329,y],[u+.023,.418,z],[u-.022,.418,z],i%2?linen:awning);
                facade(u,.294,y,.045,.035,i%2?linen:awning)
              }
            }
          }else hip(x,.328,z,.229,.106,.258,x?z<0?"#ed9743":"#ce4f43":"#43a585",.32);
          cyl(x,.208,z+.089,.058,.044,.041,gold,6)
        }
      }else if(id==='entertainment'){
        cyl(0,.108,0,.425,.119,.451,stone,16,ivory);
        cyl(0,.227,0,.423,.037,.419,"#ac5443",16);
        cyl(0,.265,0,.309,.023,.296,"#de9c62",16);
        cyl(0,.289,0,.203,.016,.195,"#7c9c46",16);
        for(let j=0;j<16;j++){
          const x=.437*cos(j*PI/8),z=.437*sin(j*PI/8);
          cyl(x,.106,z,.046,.224,.041,ivory,6);
          if(j%4===0)mast(x,.334,z,.196,j?"#ee7958":"#edc239",.01)
        }
      }else if(id==='spaceport'){
        cyl(0,.11,0,.332,.064,.332,iron,12);
        box(-.186,.17,0,.081,.651,.105,"#bc5941");
        for(const y of [.31,.54,.797])box(-.114,y,0,.244,.028,.11,ivory);
        cyl(.062,.182,0,.095,.462,.095,ivory,10);
        cyl(.062,.644,0,.096,.061,.096,"#3f719b",10);
        cyl(.062,.705,0,.095,.213,.004,ivory,10);
        for(const z of [-.113,.113])cyl(.062,.182,z,.036,.271,.034,"#eda15b",7)
      }
      if(tier){
        for(let i=0;i<Math.min(2,tier);i++){
          const x=-.312+i*.155;box(x,.105,.244,.079,.178,.081,stone);
          lantern(x,.278,.244,.054,gold)
        }
        mast(.296,.103,-.211,.477)
      }
    }
    function special(){
      if(id==='ruin'||id==='ruins'){
        island(.426,'#a39865',.036,7);
        box(0,.035,0,.565,.095,.379,ochre,.546,.349,stone);
        for(let i=0;i<3;i++){
          const x=-.183+i*.179,h=i===2?.107:.337;
          cyl(x,.13,-.049,.07,h,.061,stone,6,ivory)
        }
        box(-.093,.458,-.049,.349,.087,.166,stone,.368,.166,'#769938');
        box(.104,.129,.117,.154,.093,.122,wood,.16,.13,gold);
        tree(.27,.042,-.09,.094)
      }
    }

    function wonder(){
      island(.599,gold,.059,10);cyl(0,.062,0,.53,.071,.478,iron,10,ivory);
      if(id==='wWeir'){
        for(let i=0;i<4;i++){
          const w=.686-i*.116,h=i*.102,z=-.076*i;
          box(0,.133+h,z,w,.102,w*.786,jade,w-.032,w*.769,'#7ae7da');
          box(0,.138+h,z+w*.388,.136,.105,.032,'#4fc7f6',.109,.035,'#cffafe');
          for(let j of [-1,1])box(j*w*.438,.232+h,z,.036,.031,w*.75,gold)
        }
        mast(.114,.547,-.211,.327);
        palm(-.333,.139,.048,.333);palm(.288,.139,.165,.29)
      }else if(id==='wQuay'){
        cyl(0,.134,0,.451,.023,.445,'#247793',10,'#198eb6');
        cyl(0,.157,0,.286,.082,.242,stone,8,ivory);
        cyl(0,.239,0,.195,.425,.122,ivory,8,gold);
        cyl(0,.664,0,.167,.044,.167,gold,8,ivory);
        cyl(0,.708,0,.11,.111,.106,'#ffeaaa',8,gold);
        cyl(0,.819,0,.157,.113,0,red,8)
      }else if(id==='wOrbit'){
        for(const x of [-.261,.261,0]){
          const h=x?.283:.43;
          box(x,.134,0,.214,h,.34,'#c9966a',.214,.34,ivory);
          box(x,.134+h,0,.254,.166,.384,'#385571',.04,.384,gold);
          for(const a of [-.05,.05])box(x+a,.202,.171,.039,.125,.018,'#16374a')
        }
        stairs(0,.135,.167,.178,.176,.24,4,stone)
      }else if(id==='wLyre'){
        for(let j=0;j<10;j++){
          const w=.735-.071*j;
          box(0,.134+j*.062,0,w,.062,w,'#d59842',w-.062,w-.062,'#ffd483')
        }
        box(0,.754,0,.058,.061,.058,ivory,.002,.002,gold)
      }
    }
    function scaffold(){
      for(let x of [-.357,.357])box(x,.031,.306,.044,.417,.044,wood);
      box(0,.393,.306,.852,.046,.066,teak);
      beam([-.355,.061,.335],[.355,.402,.335],.039,wood);
      beam([.355,.061,.335],[-.355,.402,.335],.039,wood)
    }
    // Mild, seeded orientation changes on the map do not affect deterministic game generation.
    if(kind==='city')at(0,0,0,.29+(rand()-.5)*.306,1.069,city);
    if(kind==='zone'||kind==='wonder'){
      at(0,0,0,id==='canal'?0:id==='dam'&&opt.flow!=null?opt.flow:.48,building?.82:1,kind==='zone'?district:wonder);
      if(building)scaffold()
    }
    if(kind==='unit')unit();
    if(kind==='special')at(0,0,0,.282,1,special);
    if(kind==='resource')at(0,0,0,.387,1,resource);
    if(kind==='improve')at(0,0,0,.48+(rand()-.5)*.339,1,improvement);
    return nFaces
  }
  root.TidalArt=Object.freeze({build});
})(typeof window==='undefined'?globalThis:window);
