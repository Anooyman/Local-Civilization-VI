/*
 * 离线版《文明 VI》 v1.0 / The Gilded Atlas
 * Original WebGL terrain, camera, mesh lighting, visibility and ground picking.
 * No external textures, libraries or network requests. World units: one hex radius.
 */
(function(root){
'use strict';
const PI=Math.PI, TAU=2*PI, RAD=PI/180, SQ=Math.sqrt(3), A=SQ*50;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), mix=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
const palette=new Map();
function rgb(h){
 if(Array.isArray(h))return h;
 if(palette.has(h))return palette.get(h);
 let s=(h||'#fff').slice(1);if(s.length===3)s=s.replace(/(.)/g,'$1$1');
 let c=parseInt(s.slice(0,6),16),v=[(c>>16)/255,(c>>8&255)/255,(c&255)/255];
 palette.set(h,v);return v
}
function random(seed){let v=seed|0;return ()=>((v=(Math.imul(v,1664525)+1013904223)|0)>>>0)/4294967296}
const VS=`
attribute vec3 p;
attribute vec3 color;
attribute float material;
uniform vec3 focus,axisX,axisY,axisZ;
uniform vec2 shadowSize;
varying vec3 C,P;
varying vec2 S;
varying float M;
void main(){
 vec3 r=p-focus;
 gl_Position=vec4(dot(r,axisX),dot(r,axisY),dot(r,axisZ),1.);
 C=color; P=p; M=material;
 S=(p.xz+vec2(.72,.38)*p.y+3.)/shadowSize;
}`;
const FS=`
precision highp float;
varying vec3 C,P;
varying vec2 S;
varying float M;
uniform sampler2D noiseMap,shadowMap,atlasMap;
uniform float time,texel;
uniform vec2 res;
float shadow(){

 vec2 ip=S/texel-.5;
 vec2 t=fract(ip),base=(floor(ip)+.5)*texel;
 float h=(P.y+.065)*.25;
 vec4 q=vec4(texture2D(shadowMap,base).r,texture2D(shadowMap,base+vec2(texel,0.)).r,
 texture2D(shadowMap,base+vec2(0.,texel)).r,texture2D(shadowMap,base+vec2(texel)).r);
 q=smoothstep(vec4(h),vec4(h+.023),q);
 return mix(mix(q.x,q.y,t.x),mix(q.z,q.w,t.x),t.y);

}
// Chart lines have no connection to world resources or actual coastlines.
vec3 chart(vec2 p, float contact, vec4 n){
   vec4 wash=texture2D(noiseMap,p*.047+n.gb*.064);
   float tide=wash.r*.53+wash.g*.24+wash.b*.13+n.g*.1;
   vec3 ink=mix(vec3(.046,.119,.157),vec3(.156,.325,.338),tide);
   float level=abs(fract(11.*(.78*wash.r+.17*wash.g+.05*wash.b))-.5);
   ink+=vec3(.04,.064,.069)*(1.-smoothstep(.01,.10,level))*(.40+.60*wash.g);
   float plate=texture2D(atlasMap,p/15.+vec2(.21,.13)).r;
   vec3 gilt=mix(vec3(.85,.592,.273),vec3(1.,.932,.658),clamp(n.r*.4+n.g*.45+wash.b*.48,0.,1.));
   ink=mix(ink,gilt,plate*(.65+.28*wash.g));
   float shore=contact+.076*(.63*n.r+.44*n.g+.26*n.b-.62);
   float edge=1.-smoothstep(.004,.024,abs(shore-.287));
   float parallel=1.-smoothstep(.001,.010,abs(shore-.202));
   ink+=vec3(.073,.142,.137)*smoothstep(.057,.468,shore);
   return mix(ink,gilt,.66*edge+.305*parallel);
}
void main(){
 float K=mod(M,16.);
 bool old=M>15.5;
 vec3 col=C; float alpha=1.;
 vec2 pos=P.xz;
 vec2 uv=gl_FragCoord.xy/res;
 float grain=texture2D(noiseMap,gl_FragCoord.xy/256.).a-.5;
 if(K>3.5&&K<4.5||K>5.5&&K<6.5){
   gl_FragColor=vec4(C,K>5.5?.38:.90);return;
 }
 float frontier=0.;
 if(K>2.5&&K<3.5){
   vec4 n=texture2D(noiseMap,pos*.22);
   col=chart(pos,C.r,n);
 }else{
   if(K>1.5&&K<2.5||K>4.5&&K<5.5){
     vec4 a=texture2D(noiseMap,pos*vec2(.059,.095)+time*vec2(.004,.006));
     vec4 b=texture2D(noiseMap,pos*vec2(.117,.343)-time*vec2(.004,.009)+a.gr*.054);
     vec4 ripple=texture2D(noiseMap,pos*vec2(.169,.72)+b.ggrr.xy*.029+time*vec2(.0,.008));
     float water=clamp(C.r+.067*(a.g-.5)+.097*(b.r-.5),0.,1.);
     vec3 deep=mix(vec3(.025,.158,.303),vec3(.044,.365,.518),a.r);
     col=mix(vec3(.021,.590,.660),deep,smoothstep(.22,1.,water));
     col=mix(vec3(.443,.856,.712),col,smoothstep(.0,.39,water));
     col+=vec3(.042,.071,.081)*(b.g+b.b-1.);
     float crest=b.g*.62+a.b*.36+b.b*.47;
     col+=vec3(.45,.564,.497)*smoothstep(1.047,1.33,crest);
     col+=vec3(.18,.267,.273)*smoothstep(.709,.89,ripple.g*.65+ripple.b*.43);
     float rays=abs(fract(5.*(a.g*.64+a.b*.22+b.r*.14))-.5);
     col+=vec3(.041,.139,.11)*(1.-smoothstep(.004,.102,rays))*(1.-smoothstep(.022,.59,water));
     if(K<2.5){
       float edge=water+.047*sin(time*.91+a.g*10.)+.067*(b.b-.5)+.024*(ripple.g-.5);
       col=mix(col,vec3(.92,1.,.922),.95*(1.-smoothstep(.026,.097,edge)));
       col+=vec3(.38,.37,.36)*(1.-smoothstep(.002,.029,abs(edge-.136)))*(.27+.88*b.b);
       col+=vec3(.19,.25,.21)*(1.-smoothstep(.002,.028,abs(edge-.191)))*a.b;
       frontier=(K-2.)*2.6;
     }else{
       col=mix(vec3(.068,.46,.444),col,.724);
       col+=vec3(.36,.35,.32)*(1.-smoothstep(.007,.136,C.r));
       col+=vec3(.33)*smoothstep(.77,.93,b.b*.73+ripple.g*.31);
     }
     col*=C.b;
   }else if(K>9.5){
     vec4 n=texture2D(noiseMap,pos*.58+P.y*.143);
     vec4 f=texture2D(noiseMap,pos*.91+n.rg*.041+P.y*.34);
     float dabs=smoothstep(.32,.61,.46*f.b+.35*n.g+.25*f.r);
     col*=.696+.25*n.r+.205*f.g+.287*dabs;
     col+=smoothstep(.598,.866,.58*f.g+.395*f.b+.23*n.b)*vec3(.155,.150,.041);
     col+=vec3(.11,.135,.042)*(1.-smoothstep(.03,.154,abs(.5-f.b)))*n.b;
   }else if(K>8.5){
     vec2 cliff=vec2(P.x+P.z*.64+P.y*.34,P.z*.64-P.x*.73+P.y*.16);
     vec4 n=texture2D(noiseMap,cliff*vec2(.57,.32));
     vec4 f=texture2D(noiseMap,cliff*1.04+P.y*.27+n.rr*.056);
     float vein=abs(n.g-.43)*.94+f.g*.56+n.r*.41;
     col*=.722+.478*vein+.146*f.b;
     float strata=smoothstep(.77,.99,fract((P.y+.097*n.r+.031*n.g+P.x*.094)*12.));
     col+=strata*vec3(.042,.033,.025);
     col*=1.-.24*(1.-smoothstep(.0,.065,abs(n.g-.22)));
     col+=vec3(.12,.106,.066)*smoothstep(.68,.75,f.g);
   }else if(K>.5){
     vec4 a=texture2D(noiseMap,pos*.117);
     vec4 f=texture2D(noiseMap,pos*.44+a.gr*.032);
     vec4 brush=texture2D(noiseMap,vec2(pos.x-.51*pos.y,pos.y)*vec2(.53,1.374)+f.gr*.051);
     float pigment=.189*a.r+.127*a.g+.096*a.b+.168*f.g+.107*f.b+.154*brush.g+.123*brush.b-.483;
     float soil=clamp((C.r-C.g)*2.+.41,.0,1.);
     col=col*(1.+pigment*.68)+vec3(.058,.039,-.026)*(a.r*2.-1.);
     float strokes=brush.g*.66+f.g*.29+.11*f.b;
     float grainMask=smoothstep(.425,.62,a.r*.62+a.g*.38);
     // Short brush dabs in a prevailing wind; sweeps of iron sand closer to dunes.
     vec4 blades=texture2D(noiseMap,vec2(pos.x*.894-pos.y*.47,pos.y*2.48)+f.gr*.083);
     float tracks=smoothstep(.448,.80,blades.g*.56+blades.b*.41+.114*f.b);
     float dunes=sin(pos.y*71.+pos.x*32.+f.g*4.+a.r*7.);
     col+=mix(vec3(.119,.106,.016)*(tracks-.42),vec3(.033,.021,.004)*dunes,soil)*grainMask;
     col+=vec3(.035,.049,.012)*smoothstep(.60,.86,strokes);
     col-=vec3(.002,.028,.012)*(1.-smoothstep(.247,.47,strokes));
     col+=vec3(.085,.071,.042)*smoothstep(.614,.798,brush.b*.61+f.g*.35);
     float meadow=smoothstep(.37,.75,a.g*.51+f.g*.32+brush.r*.21);
     col+=vec3(.082,.041,-.017)*(meadow-.43);
     col+=vec3(.038,.050,.019)*smoothstep(.684,.86,.34*f.r+.63*brush.g);
     if(K>6.5)frontier=(K-7.)*2.6;
   }else{
     vec4 f=texture2D(noiseMap,(pos+P.y*.7)*1.12);
     col*=.928+.135*f.g;
   }
   float slopeMask=(K<1.5||K>8.5)?clamp(4.*(K-floor(K+.5)),0.,1.):0.;
   col*=mix(vec3(1.),vec3(.49,.597,.72),mix(shadow(),.285,slopeMask));
   col*=mix(vec3(.936,.957,1.020),vec3(1.061,1.046,.996),uv.x*.44+uv.y*.42);
   // Lazy shadows from passing high cloud, in world coordinates rather than screen space.
   if(!old){
     vec4 weather=texture2D(noiseMap,pos*.024+time*vec2(.0012,-.00039));
     float sun=smoothstep(.25,.715,.73*weather.r+.24*weather.g+.03*weather.b);
     col*=mix(vec3(.835,.903,.99),vec3(1.085,1.054,1.005),sun);
     col+=vec3(.026,.016,.001)*sun;
   }
   if(old){
     // Engraved copper-and-parchment memory, clearly not current sight.
     vec4 dry=texture2D(noiseMap,pos*.382+P.y*.2);
     float value=dot(col,vec3(.285,.571,.144));
     float split=abs(fract((P.x-P.z*.48+P.y*.57)*6.+.24*dry.g)-.5);
     float hatch=(1.-smoothstep(.014,.16,split))*(1.-smoothstep(.236,.66,value));
     bool sea=(K>1.5&&K<2.5||K>4.5&&K<5.5);
     vec3 plate=sea?mix(vec3(.141,.257,.298),vec3(.669,.773,.675),smoothstep(.113,.762,value+.022*dry.g)):
       mix(vec3(.204,.190,.181),vec3(.936,.838,.646),smoothstep(.042,.729,value+.033*dry.g));
     col=mix(plate,col,sea?.064:.131)-vec3(.079,.074,.061)*(sea?0.:hatch)+vec3(.038,.028,.019)*(dry.b-.5);
   }
   if(frontier>.036){
     vec4 n=texture2D(noiseMap,pos*.22);
     float edge=frontier+.263*(n.r*.38+n.g*.42+n.b*.26-.51);
     float feather=smoothstep(.211,.395,edge);
     col=mix(col,chart(pos,1.-frontier,n),feather);
     col+=vec3(.183,.133,.061)*(1.-smoothstep(.017,.118,abs(edge-.241)));
   }
 }
 float vignette=dot(uv-.5,uv-.5);
 col=mix(col,vec3(.641,.814,.862),smoothstep(.54,1.29,uv.y)*.21);
 gl_FragColor=vec4(col*(1.025-.33*vignette)+grain*.036,alpha);
}`;
// Matte miniature mode uses a separate shader program and meshes. The
// 'classic' path above remains selectable without mutating the game state.
const MINI=FS.slice(0,FS.indexOf('// Chart lines'))+`
vec3 cover(vec2 p,float edge,vec4 tint){
  vec4 wash=texture2D(noiseMap,.025*p+tint.rg*.022);
  vec3 blue=mix(vec3(.095,.194,.249),vec3(.169,.316,.364),.43*wash.r+.30*wash.g+.22*tint.r+.08*tint.g);
  float accent=texture2D(atlasMap,p/15.+vec2(.21,.13)).r;
  // A faint compass engraving and double stamped rim, independent of unseen tiles.
  float dist=edge+(tint.r*1.12+tint.g*.33+tint.b*.17-.81)*.045;
  float rim=.72*(1.-smoothstep(.003,.026,abs(dist-.292)))+.18*(1.-smoothstep(.004,.016,abs(dist-.193)));
  blue*=.99-.23*smoothstep(.082,.45,dist);
  return mix(blue,vec3(.952,.802,.541),clamp(rim+accent*.51,0.,.85));
}
float ribbon(float v,float w){return 1.-smoothstep(w,w+.021,abs(v));}
void main(){
 float k=mod(M,16.);
 bool old=M>15.5;
 vec3 c=C;vec2 p=P.xz,uv=gl_FragCoord.xy/res;
 float grain=texture2D(noiseMap,gl_FragCoord.xy/256.).a-.5;
 if(k>3.5&&k<4.5||k>5.5&&k<6.5){gl_FragColor=vec4(C,k>5.5?.345:.96);return;}
 if(k>2.5&&k<3.5){
   gl_FragColor=vec4(cover(p,C.r,texture2D(noiseMap,p*.18))+grain*.013,1.);return;
 }
 float frontier=0.;
 bool ocean=k>1.5&&k<2.5;
 bool river=k>4.5&&k<5.5;
 bool flags=k<.5;
 vec4 breeze=texture2D(noiseMap,p*.031+time*vec2(.0012,-.00039));
 if(ocean||river){
   vec4 n=texture2D(noiseMap,p*vec2(.068,.203)+time*vec2(.004,.006));
   vec4 wave=texture2D(noiseMap,p*vec2(.087,.584)+n.rr*.041+time*vec2(-.002,.006));
   float depth=clamp(C.r+.034*(n.g-.5)+.063*(n.r-.5),0.,1.);
   vec3 blue=mix(vec3(.042,.424,.650),vec3(.08,.54,.716),breeze.r);
   vec3 shallow=mix(vec3(.488,.894,.838),vec3(.097,.749,.814),smoothstep(.0,.40,depth));
   c=mix(shallow,blue,smoothstep(.29,1.,depth));
   // Short crescent glints, broken in two axes instead of long UV strokes.
   vec4 chop=texture2D(noiseMap,p*vec2(.395,.583)+time*vec2(.017,.009));
   float bar=abs(fract(p.y*5.68+n.r*.705+chop.r*.37+n.g*.243-time*.083)-.50);
   float flicker=smoothstep(.609,.79,chop.g*.52+chop.r*.33+wave.g*.15);
   if(ocean){
     float edge=depth+.033*sin(time*.76+n.g*6.)+.030*(wave.b-.5);
     float rays=abs(fract(3.8*n.r+2.3*n.g+wave.r*.21)-.5);
     c+=vec3(.044,.040,.007)*smoothstep(.15,.33,depth)*(1.-smoothstep(.27,.6,depth))*(1.-smoothstep(.014,.058,rays));
     c=mix(c,vec3(.935,1.,.949),.98*(1.-smoothstep(.025,.083,edge))+.56*ribbon(edge-.124,.006));
     c+=vec3(.042,.063,.064)*(breeze.g*.5+wave.g*.39+n.g*.58-.75);
     frontier=(k-2.)*2.6;
   }else{
     c=mix(vec3(.055,.392,.660),vec3(.213,.861,.866),1.-smoothstep(.0,.714,depth));
     c+=.084*(n.g+n.r-1.);
     c+=vec3(.44,.379,.34)*(1.-smoothstep(.067,.105,depth));
   }
   c+=vec3(.451,.42,.31)*flicker*(1.-smoothstep(.028,.098,bar));
   c*=C.b;
 }else if(k>9.5){
   c+=vec3(.028,.033,.012)*breeze.g;
 }else if(k>8.5){
   c=mix(c,c*vec3(.881,.966,1.125)+vec3(.011,.031,.04),.46);
 }else if(!flags){
   vec4 clay=texture2D(noiseMap,p*.123);
   vec4 f=texture2D(noiseMap,p*.29+clay.rg*.045);
   float contour=.703*clay.r+.21*clay.g+.10*f.g;
   c*=.96+.087*contour;
   c+=vec3(.041,.025,.001)*(smoothstep(.45,.50,contour)-.5)+.013*(f.b-.5);
   if(k>6.5)frontier=(k-7.)*2.6;
 }
 float slopeMask=(k<1.5||k>8.5)?clamp(4.*(k-floor(k+.5)),0.,1.):0.;
 float darkness=mix(shadow(),.193,slopeMask);
 c*=mix(vec3(1.),vec3(.631,.747,.837),darkness);
 c+=vec3(.014,.033,.059)*darkness;
 if(flags){c=c*vec3(.962,.98,1.)+vec3(.037,.031,.035);}
 if(old){
   float value=dot(c,vec3(.33,.53,.14));
   vec3 printCol=ocean||river?mix(vec3(.157,.285,.322),vec3(.612,.768,.726),smoothstep(.14,.729,value)):
      mix(vec3(.252,.252,.203),vec3(.911,.826,.64),smoothstep(.056,.76,value));
   c=mix(printCol,c,.07)*(.98+.03*breeze.g);
   float hatch=abs(fract((p.x+p.y*.51+P.y*.22)*6.)-.5);
   c*=.95+.05*smoothstep(.066,.13,hatch);
 }else{
   c*=mix(vec3(.938,.945,1.036),vec3(1.041,1.032,.978),smoothstep(.19,.845,.466*breeze.r+.346*breeze.g+.188*uv.y));
 }
 if(frontier>.036){
   vec4 n=texture2D(noiseMap,p*.18);
   float edge=frontier+.095*(n.r*.52+n.g*.41+n.b*.1-.51);
   c=mix(c,cover(p,1.-frontier,n),smoothstep(.311,.366,edge));
   c+=vec3(.123,.091,.04)*(1.-smoothstep(.005,.042,abs(edge-.28)));
 }
 float vignette=dot(uv-.5,uv-.5);
 c=mix(c,vec3(.723,.893,.938),smoothstep(.59,1.31,uv.y)*.167);
 gl_FragColor=vec4(c*(1.018-.163*vignette)+grain*.011,1.);
}`;

// Shared elevations and fog masks, but different light, vegetation, water
// and ground materials. All frequencies are in world space, not screen UVs.
// No tile data is read for cloud cover or the blank areas of the paper.
function terrainShader(paper){
 return (paper?'#define PAPER 1\n':'')+FS.slice(0,FS.indexOf('// Chart lines'))+`
float softLine(float t,float r){return 1.-smoothstep(r*.18,r,abs(t));}
vec3 veil(vec2 p,float a,vec4 n){
 vec4 bank=texture2D(noiseMap,p*.048+n.rg*.063);
 float density=.46*bank.r+.23*bank.g+.11*bank.b+.16*n.r+.08*n.g;
 float d=a+.092*(n.r*.55+n.g*.37+n.b*.19-.53);
 #ifdef PAPER
  float ink=texture2D(atlasMap,p/15.+vec2(.21,.13)).r;
  vec3 fibre=mix(vec3(.687,.522,.348),vec3(.966,.911,.761),density);
  float border=.83*softLine(d-.292,.025)+.56*softLine(d-.243,.013);
  return mix(fibre,vec3(.241,.177,.143),clamp(border+ink*.46,0.,1.));
 #else
  // A cloud bank facing the sun with deep occlusion beneath the lip.
  vec3 blue=mix(vec3(.058,.122,.178),vec3(.251,.367,.456),density);
  float mist=smoothstep(.065,.353,d);
  blue=mix(blue,vec3(.431,.542,.567),mist*(.236+.336*bank.g));
  return blue+vec3(.079,.082,.058)*softLine(d-.238,.123);
 #endif
}
void main(){
 float k=mod(M,16.);
 bool old=M>15.5;
 if(k>3.5&&k<4.5||k>5.5&&k<6.5){gl_FragColor=vec4(C,k>5.5?.345:.96);return;}
 vec2 p=P.xz,uv=gl_FragCoord.xy/res;
 float grain=texture2D(noiseMap,gl_FragCoord.xy/256.).a-.5;
 if(k>2.5&&k<3.5){
   gl_FragColor=vec4(veil(p,C.r,texture2D(noiseMap,p*.18))+grain*.035,1.);return;
 }
 float frontier=0.;
 bool ocean=k>1.5&&k<2.5,river=k>4.5&&k<5.5;
 bool model=k<1.5,rock=k>8.5&&k<9.5,woody=k>9.5&&k<10.5;
 vec3 c=C;
 vec4 climate=texture2D(noiseMap,p*.033+time*vec2(.0012,-.00038));
 vec4 soil=texture2D(noiseMap,.108*p);
 vec4 fine=texture2D(noiseMap,.372*p+.037*soil.rg);
 float light=.51*climate.r+.32*climate.g+.17*uv.y;
 float occlusion=shadow();
 if(ocean||river){
   vec4 chop=texture2D(noiseMap,p*vec2(.116,.31)+time*vec2(.006,.008)+.04*climate.rg);
   vec4 swell=texture2D(noiseMap,p*vec2(.143,.641)+chop.rg*.053-time*vec2(.004,.008));
   float d=clamp(C.r+.07*(soil.g-.5)+.035*(soil.b-.5),0.,1.);
   float beach=d+.026*sin(time*.98+chop.r*7.)+.029*(swell.b-.5);
   float strake=abs(fract(p.y*6.+chop.r*1.33+chop.g*.42+swell.b*.149-time*.078)-.5);
   #ifdef PAPER
    c=mix(vec3(.61,.838,.828),vec3(.189,.495,.563),smoothstep(.06,1.,d));
    float pond=.6*soil.r+.31*soil.g+.12*soil.b;
    c+=vec3(.145,.105,.057)*(smoothstep(.33,.42,pond)*.57+smoothstep(.62,.69,pond)-.59);
    c+=vec3(.275,.188,.128)*softLine(strake,.106)*smoothstep(.49,.74,chop.g);
    if(ocean){
      c=mix(c,vec3(.986,.961,.826),.86*softLine(d-.101,.029)+.58*softLine(d-.173,.017));
      c=mix(c,vec3(.091,.205,.219),.76*(1.-smoothstep(.016,.042,d)));
    }else c=mix(vec3(.115,.361,.415),c,smoothstep(.045,.118,d));
   #else
    // Turbid estuary, Continental shelf and deeper open water. The glints
    // run perpendicular to the dominant swell, not along the coast.
    vec3 deep=mix(vec3(.023,.171,.280),vec3(.056,.346,.431),climate.r);
    vec3 base=mix(vec3(.688,.816,.677),vec3(.082,.554,.550),smoothstep(.015,.302,d));
    c=mix(base,deep,smoothstep(.173,.899,d));
    c+=vec3(.027,.069,.072)*(soil.r+soil.g*.78+fine.b*.34-1.03);
    float sun=smoothstep(.50,.86,light);
    float crest=.44*swell.g+.33*swell.b+.24*chop.b;
    c+=vec3(.117,.154,.146)*(crest-.53);
    if(ocean){
      float ray=abs(fract(chop.g*1.76+soil.r*2.+chop.r*.43)-.5);
      c+=vec3(.082,.111,.083)*softLine(ray,.117)*(1.-smoothstep(.12,.677,d));
      float brine=1.-smoothstep(.008,.057,beach);
      c=mix(c,vec3(.899,.959,.929),.86*brine+.51*softLine(beach-.082,.024)*swell.g);
    }else{
      c=mix(vec3(.064,.248,.287),vec3(.267,.632,.615),1.-smoothstep(.04,.796,d));
      c+=vec3(.087,.117,.114)*(chop.g-.53)+.196*softLine(d-.077,.031)*swell.g;
    }
    c+=vec3(1.,.964,.782)*(.34+.75*sun)*(smoothstep(.767,.894,crest)+.42*softLine(strake,.083)*smoothstep(.58,.77,swell.r));
   #endif
   c*=C.b;
   if(ocean)frontier=(k-2.)*2.6;
 }else if(model){
   // Retain faction colours, but separate roof and wall materials.
   #ifdef PAPER
    c=mix(c,vec3(.966,.845,.691),.146);
    c+=.055*(floor(4.*c+.5)-4.*c);
   #else
    float l=dot(c,vec3(.3,.55,.15));
    c=mix(c,vec3(l),.157)*(.929+.117*fine.b)+vec3(.022,.018,.014);
   #endif
 }else if(k>10.5&&k<11.5){
   c*=.911+.228*fine.g;
 }else if(woody){
   vec4 branch=texture2D(noiseMap,.58*p+P.y*vec2(.041,.351));
   #ifdef PAPER
    c*=.9+.208*smoothstep(.35,.46,branch.g);
    c+=vec3(.056,.043,.015)*softLine(branch.r-.54,.036);
   #else
    c*=.774+.384*branch.b+.155*(branch.a-.31);
    c+=vec3(.09,.074,.016)*smoothstep(.583,.781,.56*branch.g+.44*branch.r);
   #endif
 }else{
   float broad=.45*soil.r+.32*soil.g+.14*soil.b+.09*fine.g;
   float patch=.33*soil.g+.28*fine.r+.2*fine.g+.19*fine.b;
   vec4 detail=texture2D(noiseMap,vec2(.272*p.x+.092*p.y,.268*p.y-.079*p.x)+P.y*vec2(.047,.318)+.021*soil.gb);
   if(rock){
     float shelf=abs(fract(P.y*7.1+p.x*.693+p.y*.425+detail.r*.617+detail.g*.179)-.5);
     float frost=smoothstep(1.009,1.097,P.y+.236*(detail.r-.5)+.144*(detail.g-.5)+.115*(detail.b-.5));
     #ifdef PAPER
      c=mix(c,vec3(.995,.955,.819),.839*frost);
      c*=1.-.089*softLine(shelf,.141);
      float h=abs(fract(p.x*9.51+p.y*3.19+P.y*2.43+.139*detail.g)-.5);
      c*=1.-.343*softLine(h,.177)*(1.-frost)*(1.-smoothstep(.26,.51,C.r));
     #else
      c=mix(c,vec3(.934,.959,.980)*(.79+.373*C.g),frost);
      c*=1.-.185*softLine(shelf,.163)*(1.-frost);
      c*=.799+.2*detail.g+.215*detail.b+.213*(detail.a-.5);
     #endif
   }else{
     #ifdef PAPER
      float band=smoothstep(.31,.35,broad)*.68+smoothstep(.607,.645,broad)-.75;
      c+=vec3(.073,.051,.045)*band;
      float contour=abs(fract(P.y*10.33+.178*detail.r+.039*detail.b)-.5);
      c*=1.-.17*softLine(contour,.077)*smoothstep(.229,.449,P.y);
      c*=.973+.078*detail.b;
     #else
      // Wind-blown grass, dark soil pockets and sunbleached worn ridges.
      float arid=smoothstep(.066,.159,c.r-c.g);
      float stony=smoothstep(.369,.659,P.y+.083*detail.b);
      float moist=smoothstep(.32,.67,broad);
      c+=mix(vec3(.084,.041,-.042),vec3(.061,.05,.037),arid)*(.55-moist);
      c*=.776+.221*broad+.183*patch+.097*(detail.b-.45)+.114*(detail.a-.5);
      c=mix(c,c*vec3(.85,.91,.84),.56*(1.-smoothstep(.255,.331,patch)));
      c+=vec3(.068,.060,.033)*smoothstep(.641,.761,patch);
      c+=vec3(.091,.083,.046)*stony*(detail.g-.512);
      float drift=abs(fract(p.x*1.7+p.y*3.21+soil.r*1.47+soil.g*.613+detail.r*.237)-.5);
      c+=vec3(.031,.024,.017)*arid*softLine(drift,.117);
     #endif
   }
   if(k>6.5&&k<7.5)frontier=(k-7.)*2.6;
 }
 float mask=(model||rock)?clamp(4.*(k-floor(k+.5)),0.,1.):0.;
 float shade=mix(occlusion,.18,mask);
 #ifdef PAPER
  c*=mix(vec3(1.),vec3(.721,.806,.832),shade);
  c=mix(c,vec3(.988,.874,.701),.091);
 #else
  c*=mix(vec3(1.),vec3(.497,.636,.782),shade);
  c+=vec3(.018,.037,.058)*shade;
  c*=mix(vec3(.848,.912,.982),vec3(1.096,1.071,1.008),smoothstep(.17,.774,light));
 #endif
 if(old){
   float l=dot(c,vec3(.305,.541,.154));
   vec3 memory=ocean||river?mix(vec3(.134,.219,.255),vec3(.635,.716,.695),l):
     mix(vec3(.184,.183,.167),vec3(.853,.804,.702),l);
   c=mix(memory,c,.095);
   float hatch=abs(fract((p.x+.57*p.y+.6*P.y)*5.89)-.5);
   c*=1.-.078*softLine(hatch,.172);
 }
 if(frontier>.036){
   vec4 n=texture2D(noiseMap,p*.18);
   float d=frontier+.091*(n.r*.55+n.g*.37+n.b*.19-.53);
   #ifdef PAPER
    c=mix(c,veil(p,1.-frontier,n),smoothstep(.307,.36,d));
    c=mix(c,vec3(.225,.227,.179),.82*softLine(d-.288,.022));
   #else
    c=mix(c,veil(p,1.-frontier,n),smoothstep(.145,.366,d));
   #endif
 }
 float vig=dot(uv-.5,uv-.5);
 #ifdef PAPER
  c=c*(1.028-.164*vig)+.054*grain;
 #else
  c=mix(c,vec3(.724,.835,.893),.177*smoothstep(.47,1.073,uv.y));
  c=c*(1.045-.277*vig)+.023*grain;
 #endif
 gl_FragColor=vec4(c,1.);
}`
}

const DEPTHVS=`
attribute vec3 p;
uniform vec2 shadowSize;
varying float h;
void main(){
 vec2 st=(p.xz+vec2(.72,.38)*p.y+3.)/shadowSize;
 h=p.y*.25;gl_Position=vec4(st*2.-1.,-h,1.);
}`,DEPTHFS=`
precision mediump float;
varying float h;
void main(){gl_FragColor=vec4(h,0.,0.,1.);}
`;
function program(gl,vs,fs){
 const p=gl.createProgram();
 for(let [source,type] of [[vs,gl.VERTEX_SHADER],[fs,gl.FRAGMENT_SHADER]]){
   const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(p,shader);gl.deleteShader(shader);
 }
 ['p','color','material'].forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 return p
}
function texture(gl,slot,sz,data,noise=false){
 const tex=gl.createTexture(),k=gl.TEXTURE_2D;
 gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(k,tex);
 gl.texImage2D(k,0,gl.RGBA,sz,sz,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
 gl.texParameteri(k,gl.TEXTURE_MAG_FILTER,noise?gl.LINEAR:gl.NEAREST);
 gl.texParameteri(k,gl.TEXTURE_MIN_FILTER,noise?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);
 gl.texParameteri(k,gl.TEXTURE_WRAP_S,noise?gl.REPEAT:gl.CLAMP_TO_EDGE);
 gl.texParameteri(k,gl.TEXTURE_WRAP_T,noise?gl.REPEAT:gl.CLAMP_TO_EDGE);
 if(noise)gl.generateMipmap(k);
 return tex
}
function makeNoise(){
 const r=random(5018),data=new Uint8Array(256*256*4);
 // The channels contain periodic value-noise octaves and independent fine grain.
 for(let c=0;c<4;c++){
   const dim=[8,27,83,256][c],map=Float32Array.from({length:dim*dim},r);
   for(let y=0;y<256;y++)for(let x=0;x<256;x++){
     let u=x/256*dim,v=y/256*dim,i=u|0,j=v|0,f=u-i,g=v-j;
     f=f*f*(3-2*f);g=g*g*(3-2*g);
     const row=t=>mix(map[dim*t+i],map[dim*t+(i+1)%dim],f);
     data[(x+y*256)*4+c]=mix(row(j),row((j+1)%dim),g)*255;
   }
 }
 return data
}
// A relief plate, plotted at startup. Only world XY is used; no seed or tile data.
function engrave(){
 const plate=document.createElement('canvas');plate.width=plate.height=1024;
 const c=plate.getContext('2d'),r=random(94158);
 c.fillStyle='#000';c.fillRect(0,0,1024,1024);
 c.strokeStyle=c.fillStyle='#fff';c.lineCap='round';
 const line=(points,a=.26,w=1,fill=false)=>{
   c.globalAlpha=a;c.lineWidth=w;c.beginPath();c.moveTo(...points[0]);
   for(let j=1;j<points.length;j++)c.lineTo(...points[j]);
   if(fill)c.fill();else c.stroke()
 };
 const circle=(x,y,q,a,w=1)=>{c.globalAlpha=a;c.lineWidth=w;c.beginPath();c.arc(x,y,q,0,TAU);c.stroke()};
 const point=(x,y,q,t)=>[x+Math.sin(t)*q,y-Math.cos(t)*q];
 for(let j=0;j<4;j++){
   let q=102.5+j*256;line([[q,0],[q,1024]],.125);line([[0,q],[1024,q]],.125);
   for(let l=0;l<64;l++){
     let a=l*16+6,w=l%4?2.1:4;
     line([[a,q-w],[a,q+w]],.13);line([[q-w,a],[q+w,a]],.13)
   }
 }
 for(let i=0;i<122;i++){
   let x=3+r()*1018,y=3+r()*1018;
   if(i%6)circle(x,y,.41+r()*.98,.27);
   else for(let a=0;a<4;a++)line([point(x,y,5.2,a*PI/2),point(x,y,1.2,a*PI/2+.78),point(x,y,5.2,(a+1)*PI/2) ],.24)
 }
 function rose(x,y,k,main){
   c.save();c.translate(x,y);c.scale(k,k);
   const pt=(d,t)=>point(0,0,d,t);
   if(main){
     for(let j=0;j<8;j++){
       let t=j*PI/8;
       line([pt(151,t),pt(386,t)],.15,1);line([pt(-151,t),pt(-386,t)],.15,1)
     }
   }
   for(const [d,a,w] of [[11,.72,1.8],[19,.38,1],[68,.34,1.3],[72,.61,1.4],[85,.35,1.15],[89,.6,1],[114,.29,1.1],[148,.19,1]])circle(0,0,d,a,w);
   for(let i=0;i<96;i++){
     const t=i*TAU/96;
     line([pt(73,t),pt(i%4?77:84,t)],i%4?.41:.65,1.4);
     if(i%6===0)circle(...pt(114,t),2.1,.49,1.4);
   }
   for(let i=0;i<16;i++){
     const t=i*PI*.125,L=i%2?60:i%4?102:136;
     const c=pt(12,t),tip=pt(L,t),a=pt(25,t-.385),b=pt(25,t+.385);
     line([a,tip,c],.48,1,true);line([a,tip,b,c,a],.82,1.4);
     line([c,tip],.75,1);
   }
   circle(0,0,6,.83,1.5);circle(0,0,3,.79,4);
   c.restore()
 }
 rose(358,358,1,true);rose(870,870,.45,false);
 // Current marks, surveying dots and loxodromes stop at the chart's edge.
 for(let i=0;i<25;i++){
   let x=42+r()*940,y=37+r()*950;
   if(Math.hypot(x-358,y-358)<200)continue;
   for(let j=0;j<3;j++){
     const w=j?19:31;
     line(Array.from({length:25},(_,k)=>[x+(k/12-1)*w,y+j*5+Math.sin(k*PI/6)*1.6]),.20-j*.04,1)
   }
 }
 for(let j=0;j<4;j++){
   let x=102+j*256,y=870-j*256;
   for(let i=0;i<4;i++)line([point(x,y,14,i*PI/2),point(x,y,2,i*PI/2+.79),point(x,y,14,(i+1)*PI/2)],.33,1.5);
   circle(x,y,23,.19);circle(x,y,17,.18)
 }
 line([[0,972],[972,0]],.143);line([[50,1024],[1024,50]],.144);
 return c.getImageData(0,0,1024,1024).data
}
class Batch{
 constructor(gl){this.gl=gl;this.buf=gl.createBuffer();this.b=new Float32Array(4096);this.n=0;this.bytes=0}
 push(p,c,k){
   if(this.n+7>this.b.length){let b=new Float32Array(this.b.length*2);b.set(this.b);this.b=b}
   let j=this.n;const b=this.b;b[j++]=p[0];b[j++]=p[1];b[j++]=p[2];
   b[j++]=c[0];b[j++]=c[1];b[j++]=c[2];b[j++]=k;this.n=j
 }
 tri(p,q,r,color,k=0,b=color,c=color,shade=1){
   let a=rgb(color);b=rgb(b);c=rgb(c);
   if(k===0||k===1||k===9){
     let x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2],u=r[0]-p[0],v=r[1]-p[1],w=r[2]-p[2];
     let nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
     let light=(-.72*nx+ny-.38*nz)/(1.29*Math.sqrt(nx*nx+ny*ny+nz*nz)+1e-10);
     const cosine=k===1&&ny<0?-light:light;
     shade*=k===9?.63+.58*Math.max(0,cosine):.66+.48*Math.max(0,cosine);
     // A triangle nearly parallel to a sun ray cannot sample its own shadow reliably.
     // Encode a slope mask in the unused fractional range of the material attribute.
     k+=.25*clamp((.55-cosine)*3,0,1);
   }
   if(shade!==1){a=mul(a,shade);b=mul(b,shade);c=mul(c,shade)}
   if(this.old)k+=16;
   this.push(p,a,k+(p[6]||0));this.push(q,b,k+(q[6]||0));this.push(r,c,k+(r[6]||0))
 }
 quad(a,b,c,d,col,k){this.tri(a,b,c,col,k);this.tri(a,c,d,col,k)}
 upload(){
   const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);
   this.bytes=this.n*4;
   if(this.n)gl.bufferData(gl.ARRAY_BUFFER,this.b.subarray(0,this.n),gl.DYNAMIC_DRAW)
 }
 bind(depth){
   const g=this.gl;g.bindBuffer(g.ARRAY_BUFFER,this.buf);
   g.vertexAttribPointer(0,3,g.FLOAT,false,28,0);
   if(!depth){g.vertexAttribPointer(1,3,g.FLOAT,false,28,12);g.vertexAttribPointer(2,1,g.FLOAT,false,28,24)}
 }
 render(depth=false){if(!this.n)return;this.bind(depth);this.gl.drawArrays(this.gl.TRIANGLES,0,this.n/7)}
}
function create(canvas){
 let gl=null;try{gl=canvas.getContext('webgl',{antialias:true,alpha:false,depth:true,stencil:false,powerPreference:'high-performance'})}catch(_){}
 if(!gl)return null;
 try{return scene(canvas,gl)}catch(e){console.error('3D 初始化失败',e);return null}
}
function scene(canvas,g){
 const debug=g.getExtension('WEBGL_debug_renderer_info');
 const software=!!debug&&/swiftshader|llvmpipe|softpipe|software|basic render/i.test(g.getParameter(debug.UNMASKED_RENDERER_WEBGL));
 let mini=true,natural=false,ink=false,preset='mini';
 const shaders=Object.create(null),d=program(g,DEPTHVS,DEPTHFS);
 let p,u;
 function activate(chosen){
   if(!['natural','ink','mini','classic'].includes(chosen))chosen='mini';
   if(!shaders[chosen]){
     const source=chosen==='classic'?FS:chosen==='mini'?MINI:terrainShader(chosen==='ink');
     shaders[chosen]=program(g,VS,source)
   }
   u={};p=shaders[chosen];preset=chosen;
   mini=chosen!=='classic';natural=chosen==='natural';ink=chosen==='ink';
   g.useProgram(p);
   for(const k of ['focus','axisX','axisY','axisZ','shadowSize','noiseMap','shadowMap','atlasMap','time','texel','res'])u[k]=g.getUniformLocation(p,k);
   g.uniform1i(u.noiseMap,0);g.uniform1i(u.shadowMap,1);g.uniform1i(u.atlasMap,2);g.uniform1f(u.texel,1/textureSize)
 }
 function style(){return preset}
 function setStyle(name){
   if(name!==style()){
     activate(name);
     for(const v of world)v.signature='';
     for(const b of parcels)b.dirty=b.lowDirty=true;
     live=overlay=dynRevision=actorsRevision='';renderRevision=null;
     crewMesh.clear()
   }
   return style()
 }
 const textureSize=Math.min(g.getParameter(g.MAX_TEXTURE_SIZE),g.getParameter(g.MAX_RENDERBUFFER_SIZE),software?1024:2048);
 const texNoise=texture(g,0,256,makeNoise(),true),texDepth=texture(g,1,textureSize,null);
 const texAtlas=texture(g,2,1024,new Uint8Array(engrave().buffer),true);
 const fb=g.createFramebuffer(),rb=g.createRenderbuffer();
 g.bindFramebuffer(g.FRAMEBUFFER,fb);g.bindRenderbuffer(g.RENDERBUFFER,rb);
 g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,textureSize,textureSize);
 g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,texDepth,0);
 g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,rb);
 if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Shadow framebuffer incomplete');
 g.bindFramebuffer(g.FRAMEBUFFER,null);activate('natural');
 const ds=g.getUniformLocation(d,'shadowSize');
 g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.disable(g.DITHER);g.enableVertexAttribArray(0);
 const empty=new Float32Array(4096);let staging=empty;
 let renderRevision=null,field=null,parcels=[],triangles=0,bytes=0,drawn=0,builds=0;
 const marks=new Batch(g),sea=new Batch(g),standing=new Batch(g),streams=new Batch(g);
 let W,H,tiles,seed,world=[],mw=1,mh=1,vw=1,vh=1,cx=0,cz=0,zoom=1,angle=-10,tilt=46;
 let ca,sa,st,ct,r,live='',overlay='',frameData=null,disposed=false;
 function axes(){ca=Math.cos(angle*RAD);sa=Math.sin(angle*RAD);st=Math.sin(tilt*RAD);ct=Math.cos(tilt*RAD);r=50*zoom}
 axes();
 function resize(w,h,dpr=1){
   vw=Math.max(1,w);vh=Math.max(1,h);const ratio=clamp(Math.min(dpr,Math.sqrt((software?1040000:3620000)/(vw*vh))),.6,2);
   if(canvas.width!==Math.round(vw*ratio))canvas.width=Math.round(vw*ratio);
   if(canvas.height!==Math.round(vh*ratio))canvas.height=Math.round(vh*ratio);
 }
 function project(x,h,z){
   x-=cx;z-=cz;const v=sa*x+ca*z;
   return [vw*.5+r*(ca*x-sa*z),vh*.5+r*(v*st-h*ct),zoom,-v*ct-h*st]
 }
 function unproject(x,y,h=0){
   const a=(x-vw*.5)/r,b=((y-vh*.5)/r+h*ct)/st;
   return [cx+ca*a+sa*b,cz-sa*a+ca*b]
 }
 function screen(i,h=0){
   const v=world[i];if(!v)return null;
   const a=project(v.x,Math.max(0,v.y)+h,v.z),margin=r*1.7;
   return a[0]<-margin||a[0]>vw+margin||a[1]<-margin||a[1]>vh+margin?null:a
 }
 function resourceScreen(i){
   const v=world[i];
   if(!v?.known||!v.resource)return null;
   const isStone=v.resource==='stone';
   const x=v.x+(isStone?-.245:mini?-.353:-.31);
   const z=v.z+(isStone?-.194:mini?-.242:-.23);
   const h=(isStone?.247:v.resource==='silk'?.309:.382)*(v.lit&&v.imp?.856:1);
   return project(x,sample(v,x,z)+h,z)
 }
 function state(){
   return {cx:cx*50,cy:cz*50,zoom,angle,tilt,corners:[[0,0],[vw,0],[vw,vh],[0,vh]].map(pt=>unproject(...pt).map(x=>x*50))}
 }
 function clampCam(){cx=clamp(cx,.75,mw-.75);cz=clamp(cz,1,mh-1)}
 function go(x,y){cx=x/50;cz=y/50;clampCam()}
 function pan(dx,dy){[cx,cz]=unproject(vw*.5-dx,vh*.5-dy);clampCam()}
 function focus(i,reset=false){
   const v=world[i];if(!v)return;
   if(reset){zoom=clamp(Math.min(vw/774,vh/408),.87,2.24);angle=-12;tilt=42;axes()}
   cx=v.x;cz=v.z
 }
 function fit(){
   axes();cx=mw*.5;cz=mh*.5;
   zoom=.0189*Math.min(vw/(Math.abs(ca)*mw+Math.abs(sa)*mh),vh/(st*(Math.abs(sa)*mw+Math.abs(ca)*mh)+1.2));
   axes()
 }
 function zoomBy(f,x=vw*.5,y=vh*.5){
   let old=unproject(x,y);
   zoom=clamp(zoom*f,Math.min(.30,vw/mw/60,vh/mh/60),3.7);axes();
   let now=unproject(x,y);cx+=old[0]-now[0];cz+=old[1]-now[1];clampCam()
 }
 function rotate(n){angle=(angle+n+540)%360-180;axes()}
 function pitch(n){tilt=clamp(tilt+n,32,76);axes()}
 function setWorld(data){
   ({W,H,tiles,seed}=data);mw=SQ*(W+.5);mh=H*1.5+1;
   world=tiles.map((t,i)=>{
     const x=SQ*(i%W+((i/W|0)&1)*.5+.5),z=(i/W|0)*1.5+1.24;
     return {i,x,z,y:0,t,adj:[],mesh:[],seed:(Math.imul(i+1,231789)^seed)>>>0}
   });
   for(const v of world){
     for(let j=Math.max(v.i-W-1,0);j<=Math.min(v.i+W+1,world.length-1);j++){
       let w=world[j];if(j!==v.i&&(w.x-v.x)**2+(w.z-v.z)**2<3.2)v.adj.push(w)
     }
   }
   for(const b of parcels){g.deleteBuffer(b.buf);if(b.lo)g.deleteBuffer(b.lo.buf)}
   parcels=[];triangles=bytes=drawn=builds=0;
   const cols=Math.ceil(W/4);
   for(const v of world){
     const n=(v.i%W>>2)+((v.i/W|0)>>2)*cols;
     if(!parcels[n])parcels[n]=Object.assign(new Batch(g),{tiles:[],dirty:true,minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity});
     const b=v.parcel=parcels[n];b.tiles.push(v);
     b.minX=Math.min(v.x,b.minX);b.maxX=Math.max(v.x,b.maxX);
     b.minZ=Math.min(v.z,b.minZ);b.maxZ=Math.max(v.z,b.maxZ);
     v.near=[v,...v.adj]
   }
   for(const b of parcels){
     b.x=(b.minX+b.maxX)*.5;b.z=(b.minZ+b.maxZ)*.5;
     // The projected bounds are computed in paint() for the current rotation.
   }
   if(plate)plate.key=null;
   renderRevision=null;live=overlay=actorsRevision=dynRevision='';frameData=null;motion?.reset();poses.clear();crewMesh.clear();standing.n=streams.n=0;cx=mw*.5;cz=mh*.5
 }
 function landscape(v){
   const rnd=random(v.seed^0x9e3779b9),type=v.t.type;
   if(v.ct||v.zn||v.wd)return;
   if((natural||ink)&&v.t.feature!=='geothermal')return ranges(v,rnd,type);
   if(mini)return miniature(v,rnd,type);
   const occupied=v.occupied||v.ct||v.zn||v.wd||v.lit&&(v.t.s||v.imp)||v.resource;
   function cone(x,y,z,rad,h,c,n=6,slope=0){
     let a=[x+rad,y,z],tip=[x+slope,y+h,z];
     for(let q=1;q<=n;q++){
       let t=q*2*PI/n,b=[x+Math.cos(t)*rad,y,z+Math.sin(t)*rad];
       field.tri(a,tip,b,c,0,c,c,v.tint);a=b
     }
   }

   function crown(x,y,z,R,height,tone){
     const n=5,side=[],tuft=[],top=[x-R*.13,y+height,z-R*.11],base=[x,y-height*.76,z];
     const c=mul(rgb(tone),v.tint),phase=rnd()*PI;
     const wide=height<R*1.6,topHue=blend(mul(c,1.287),rgb('#dcdf75'),.19*v.tint);
     const breadth=.82+rnd()*.38;
     for(let j=0;j<n;j++){
       const a=phase+j*TAU/n,dx=Math.sin(a),dz=Math.cos(a),q=R*(.89+rnd()*.21);
       side.push([x+dx*q*breadth,y+(rnd()-.56)*height*.41,z+dz*q,mul(c,.65-.23*dx-.13*dz)]);
       if(wide)tuft.push([x+Math.sin(a+.38)*q*.75*breadth,y+height*(.45+rnd()*.38),z+Math.cos(a+.38)*q*.72,mul(c,1.03-.32*dx-.15*dz)])
     }
     for(let j=0;j<n;j++){
       const a=side[j],b=side[(j+1)%n];
       if(wide){
         const m=tuft[j],l=tuft[(j+1)%n];
         field.tri(a,b,m,a[3],10,b[3],m[3]);
         field.tri(b,m,l,b[3],10,m[3],l[3]);
         field.tri(l,m,top,l[3],10,m[3],topHue)
       }else field.tri(a,b,top,a[3],10,b[3],topHue);
       field.tri(a,b,base,a[3],10,b[3],mul(c,.32))
     }
   }
   // Each massif has a sunlit shoulder, an eroded bench and a steep shaded face.
   // Hollow strata alternate with vegetation rather than a stack of perfect cones.
   function ridge(x,z,R,H,az,granite,crag,shape=1){
     const n=granite?13:10;
     const ca=Math.cos(az),sa=Math.sin(az),foot=sample(v,x,z)-.084;
     const offset=(rnd()-.5)*.45,earth=blend(rgb('#597233'),v.color,.31);
     const drift=R*(.18+.59*rnd()),extent=R*(.50+.24*rnd());
     const cuts=Array.from({length:n},(_,j)=>({
       theta:(j+.38*rnd())*TAU/n,offset:(j%2?.49:.78)+rnd()*.335,
       split:(rnd()-.5)*.195,plane:(rnd()-.5)*.165
     }));
     let prev;
     const layers=granite?[0,.32,.55,.77,.94,1.]:[0,.31,.45,.728,.865,1.];
     const widths=granite?[1.185,1.02,.73,.417,.188,.015]:shape===0?[1.13,1.04,.86,.64,.39,.092]:[1.08,.92,.79,.56,.451,.254];
     for(let layer=0;layer<layers.length;layer++){
       const ring=[],l=layers[layer],width=widths[layer];
       for(let j=0;j<n;j++){
         const {theta,offset:q,split,plane}=cuts[j],rx=Math.cos(theta),rz=Math.sin(theta);
         const ridged=width*q*(.89+.16*rnd()),u=R*rx*ridged+drift*(l-.36),w=extent*rz*ridged+offset*R*l;
         let px=x+u*ca-w*sa,pz=z+u*sa+w*ca;
         const rim=Math.hypot(px-v.x,pz-v.z);
         if(rim>.704){
           const r=.704/rim;px=v.x+r*(px-v.x);pz=v.z+r*(pz-v.z)
         }
         const slope=clamp((l+split*(layer===0?0:1)+rx*.153+rz*.081),0,1);
         let py=foot+H*(l+(layer===0?0:plane)+rx*.084*width+rz*.057*width);
         if(layer===0)py=sample(v,px,pz)-.075;
         let tone=granite?blend(rgb('#464d65'),rgb('#758195'),slope):blend(earth,rgb(crag),clamp(slope*1.78-.435,0,1));
         if(granite)tone=blend(tone,rgb('#fff8db'),clamp((slope-.66)*4.5,0,1));
         else if(layer>=4&&shape!==0)tone=blend(tone,rgb('#d8c592'),.48+n*.005);
         if(layer===2&&!granite)tone=blend(tone,earth,clamp(rz*1.64,0,.86));
         ring.push([px,py,pz,mul(tone,(layer===0?.64:layer===1?.78:layer===2?.835:.94+layer*.037)*v.tint)])
       }
       if(prev)for(let j=0;j<n;j++){
         const k=(j+1)%n,a=prev[j],b=prev[k],p=ring[j],q=ring[k];
         field.tri(a,p,b,a[3],9,p[3],b[3]);field.tri(b,p,q,b[3],9,p[3],q[3])
       }
       prev=ring
     }
     for(let j=2;j<n;j++)field.tri(prev[0],prev[j],prev[j-1],prev[0][3],9,prev[j][3],prev[j-1][3])
   }
   if(type==='hill'||type==='crystal'){
     const ore=type==='crystal',az=(rnd()-.5)*2.25,ca=Math.cos(az),sa=Math.sin(az),style=rnd()<.535?1:0;
     const crag=['#ad8057','#b99167','#99806b','#bda280'][Math.floor(4*rnd())];
     const x=v.x+(rnd()-.5)*.126,z=v.z-(occupied?(v.occupied?.519:.406):.019);
     const H=occupied?(v.occupied?.302:.409):ore?1.13+.346*rnd():style?.309+.242*rnd():.447+.264*rnd();
     const R=occupied?(v.occupied?.246:.337):ore?.58:.501+rnd()*.12;
     ridge(x,z,R,H,az,ore,crag,style);
     const chain=ore?3:occupied?1:2+((rnd()*2)|0);
     for(let j=0;j<chain;j++){
       const d=j%2?-.341:.347,off=(j===2?-.292:.114)+.105*rnd(),px=x+ca*d-sa*off,pz=z+sa*d+ca*off;
       if((occupied&&pz>v.z-.218)||Math.hypot(px-v.x,pz-v.z)>.786||sample(v,px,pz)<.083)continue;
       ridge(px,pz,.196+.128*rnd(),H*(.51+rnd()*.291),az+.54*rnd(),ore&&j<2,crag,0)
     }
     for(let m=0;m<(occupied?5:10);m++){
       const a=m*2.341,r=.501+.249*rnd(),px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;
       if(Math.hypot(px-v.x,pz-v.z)>.707||occupied&&pz>v.z-.174)continue;
       const q=.033+.064*rnd(),py=sample(v,px,pz);
       if(py>.068){
         if(m%3)crown(px,py+.042,pz,q,q*1.07,m%2?'#467538':'#8ca548');
         else cone(px,py-.015,pz,q*1.23,q*1.13,'#c3a16d',5,.019)
       }
     }
   }
   if(v.t.feature==="geothermal"&&!occupied){
     for(let j=0;j<10;j++){
       const x=v.x+.34*Math.sin(j*.64),z=v.z+.15*Math.cos(j*.64);
       cone(x,sample(v,x,z)-.02,z,.101,.12,j%2?"#a37c51":"#d5bc7b",6,.016)
     }
     for(let j=0;j<6;j++){
       const x=v.x+(j-2.5)*.081;
       cone(x,sample(v,x,v.z),v.z,.105,.078,"#4febdb",7,.006)
     }
   }

   // Wind-bent stalks and drift stones enrich the ground at close zoom.
   if((type==='grass'||type==='sand')&&!v.t.river){
     const n=type==='grass'?13:4;
     for(let j=0;j<n;j++){
       const a=PI*2*rnd(),d=(occupied?.55:.12)+rnd()*(occupied?.24:.68),x=v.x+d*Math.cos(a),z=v.z+d*Math.sin(a),y=sample(v,x,z);
       if(y<.094||d>.626&&v.adj.some(w=>!w.known))continue;
       if(type==='sand'||rnd()<.15){
         const w=.026+rnd()*.044;
         cone(x,y-.009,z,w*1.33,w*.96,type==='sand'?'#bf9759':'#b8b084',5)
       }else for(let k=0;k<4;k++){
         const w=(rnd()-.5)*.139,m=x+(rnd()-.5)*.116,n=z+(rnd()-.5)*.116,y2=sample(v,m,n);
         const gold=(j&3)===0,tall=.036+rnd()*.073;
         if(k<2&&(j%4===1||j%6===2)){
           const L=.013+rnd()*.019;
           const hue=j%4===1?'#ffe7ac':j===2?'#ff866f':'#efd587';
           field.tri([m-L,y2+tall-.029,n-L],[m-L,y2+tall+.012,n+L],[m+L,y2+tall+.009,n],hue,7,hue,hue,v.tint)
         }
         field.tri([m-.018,y2-.022,n],[m+.018,y2-.022,n],[m+w,y2+tall,n-.025],gold?'#b9902e':'#547c2c',1,gold?'#c7933e':'#849637',gold?'#fdd870':'#c4cb57',v.tint)
       }
     }
   }
   if(type==='forest'||type==='grass'){

     const forest=type==='forest',count=forest?14+(rnd()*6|0):rnd()<.655?3:0;
     const angle0=rnd()*TAU,conifers=rnd()<.48?.795:.15;
     const bloom=forest&&rnd()<.224,ochre=forest&&rnd()<.32;
     for(let j=0;j<count;j++){
       const a=angle0+(forest?j*2.39:rnd()*.66),d=forest&&!occupied?.705*Math.sqrt((j+.42)/count):.456+rnd()*.25;
       const x=v.x+Math.sin(a)*d,z=v.z+Math.cos(a)*d,y=sample(v,x,z);
       if(y<.094||d>.629&&v.adj.some(w=>!w.known)||occupied&&z>v.z+.07&&Math.abs(x-v.x)<.55)continue;
       if(v.resource&&Math.hypot(x-v.x+.31,z-v.z+.23)<.427)continue;
       let s=(.74+rnd()*.652)*(forest?1:.701)*(v.occupied?.62:occupied?.812:1);
       if(d>.61)s*=.77;
       const evergreen=rnd()<conifers,tall=evergreen?.69:.492;
       cone(x,y-.054,z,.038*s,tall*.719*s,'#70492c',4);
       if(evergreen){
         const hue=rnd()<.55?['#125149','#175f51','#297861']:['#1d5b51','#27785b','#4e8f6a'];
         // Notched, slightly leaning pine whorls with lighter shoots.
         const shift=(rnd()-.5)*.108;
         for(let k=0;k<3;k++){
           const q=(.184-k*.036)*s,n=6,l=y+s*(.121+.167*k),X=x+shift*k*.38;
           const top=[X+shift*.41,l+.324*s,z-.027],rim=[],start=rnd()*TAU;
           for(let m=0;m<n;m++){
             const a=start+m*TAU/n,b=q*(.85+.35*rnd());
             const tint=mul(rgb(hue[k]),(.691-.214*Math.sin(a)-.25*Math.cos(a))*v.tint);
             rim.push([X+b*Math.sin(a),l+s*(m%2?.04:-.037)+.038*rnd(),z+b*Math.cos(a),tint])
           }
           for(let m=0;m<n;m++){
             let a=rim[m],b=rim[(m+1)%n];
             field.tri(a,b,top,a[3],10,b[3],mul(rgb(hue[k]),(k===2?1.641:1.16)*v.tint))
           }
         }
       }else{
         const hue=bloom&&j%4===1?'#eeaa8b':ochre&&j%3===2?'#d2a345':['#45844a','#6a9341','#327b51','#9fb648'][Math.floor(4*rnd())];
         const q=.183*s,base=y+.27*s;
         crown(x,base,z,q,q*(1.02+.44*rnd()),hue);
         for(let k=0;k<2;k++){
           const t=a+PI*k+.821*rnd(),l=.695+rnd()*.216;
           crown(x+q*Math.cos(t)*.79,base-q*(k?.217:.483),z+q*Math.sin(t)*.781,q*l,q*(k?.815:.692),hue)
         }
       }
     }
     if(forest)for(let j=0;j<12;j++){
       const a=j*2.406+angle0,d=.555+.229*rnd(),x=v.x+Math.cos(a)*d,z=v.z+Math.sin(a)*d,y=sample(v,x,z);
       if(y<.082||occupied&&z>v.z+.066&&Math.abs(x-v.x)<.56)continue;
       const q=.036+.059*rnd();
       if(y<.118||Math.hypot(x-v.x,z-v.z)>.644&&v.adj.some(m=>!m.known))continue;
       crown(x,y+.054,z,q,q*.97,['#528337','#779b43','#556b36'][j%3]);
     }
   }
 }
  // Hand-carved atlas: one local deterministic palette per grove. Silhouettes
 // distinguish broad, terraced hills from inaccessible snow ridges.

 // The relief and gouache presets have their own mesh grammar. The domain
 // is bounded to the explored tile: no neighbours decide a hidden tree,
 // cliff, river edge or settlement. All scatter is stable per world seed.
 function ranges(v,rnd,type){
   const {t,x:X,z:Z,occupied:unit}=v;
   const built=v.lit&&(v.imp||t.s),claims=unit||built,ore=v.resource;
   const hill=type==='hill',peak=type==='crystal',desert=type==='sand',jungle=t.feature==='rainforest';
   const draw=(a,b,c,k=10)=>field.tri(a,b,c,a[3],k,b[3],c[3]);
   const color=(c,f=1)=>mul(rgb(c),f*v.tint);
   const dot=(x,y,z,c,f=1)=>[x,y,z,color(c,f)];
   const choose=L=>L[Math.floor(rnd()*L.length)];
   function inkLine(a,b,r,hue='#453c32'){
     // An actual stroke on the relief, rather than a screen-space filter.
     const d=Math.hypot(a[0]-b[0],a[2]-b[2])||.01;
     const u=r*(a[2]-b[2])/d,w=r*(b[0]-a[0])/d;
     const corner=(p,c)=>[p[0]+c*u,p[1]+.005,p[2]+c*w];
     field.tri(corner(a,1),corner(b,1),corner(a,-1),color(hue),11);
     field.tri(corner(a,-1),corner(b,1),corner(b,-1),color(hue),11)
   }
   function outcrop(x,z,r,H,az,m,detail=1){
     const base=sample(v,x,z),n=m?(ink?11:17):(ink?12:14);
     const ca=Math.cos(az),sa=Math.sin(az),lean=.69*(rnd()-.5),narrow=m?.80:.62+rnd()*.18;
     const front=rnd()*TAU,phase=rnd()*TAU;
     const loam=blend(v.color,rgb(ink?'#c3945d':'#71503a'),.33);
     const rock=ink?'#877565':'#8f7e68';
     const moss=blend(v.color,rgb(ink?'#c3bd6d':'#a3a354'),.66);
     const rays=Array.from({length:n},(_,j)=>{
       const a=phase+TAU*(j+.373*rnd())/n,face=Math.cos(a-front);
       const ledge=.132*Math.sin(3*a)+.116*(rnd()-.5);
       return {u:Math.cos(a),w:Math.sin(a),face,ledge,
         height:.75+.226*rnd(),ripple:(j%2?.186:-.115)+rnd()*.129}
     });
     // Ridge toes, broken buttresses, headwall and cornice. Higher rings
     // retain their valley ray; a neighbouring spur uses the same azimuth.
     const levels=m?[[0,1.034],[.168,.87],[.407,.59],[.560,.47],[.788,.286],[.905,.134],[1,.064]]:
       [[0,1.24],[.219,1.054],[.441,.791],[.712,.634],[.853,.563],[.944,.326],[1,.105]];
     let prev;
     for(let k=0;k<levels.length;k++){
       const [ratio,width]=levels[k],cur=[];
       for(const ray of rays){
         const {u,w,face,ledge,ripple,height}=ray;
         // Form cliff shelves only on the lee side of a hill.
         const steep=!m&&face>.31&&k>1&&k<5;
         const radius=(steep?.919-.048*k:width)*(1+.114*(rnd()-.54)+ripple*(m?1.03:.482));
         const a=(u*radius+ratio*lean)*r,b=(w*radius*narrow+ratio*.126)*r;
         let dx=x-X+a*ca-b*sa,dz=z-Z+a*sa+b*ca;
         const d=Math.hypot(dx,dz);
         if(d>.801){dx*=.801/d;dz*=.801/d}
         const elevation=k===0?sample(v,X+dx,Z+dz)-.045:
           base+H*(ratio*(k<6?height:1)+ledge*(k<6?.72:.119));
         const pigment=m?(k===0?blend(v.color,rgb('#565340'),.18):k===1?ink?'#998970':'#716857':
           k===2?ink?'#8a7462':'#857a6a':k===3?ink?'#957e6c':'#9e8d75':k>4?ink?'#f6efe1':'#b3b5b6':ink?'#cbb89c':'#86898a'):
           k===0?v.color:k===1?loam:steep&&k<4?rock:k<3?loam:moss;
         let scale=.794+.147*height+.052*k+(rnd()-.48)*(m?.18:.089);
         if(!m)scale*=.931-.133*(u*ca-w*sa)-.094*(u*sa+w*ca);
         cur.push(dot(X+dx,elevation,Z+dz,pigment,scale))
       }
       if(prev)for(let j=0;j<n;j++){
         const h=(j+1)%n,A=prev[j],B=prev[h],C=cur[j],D=cur[h];
         const k1=m?9:12;
         draw(A,C,B,k1);draw(B,C,D,k1);
         if(ink&&detail){
           if(k>1&&(j===2||j===7))inkLine(A,C,.008,'#675141')
         }
       }
       prev=cur
     }
     for(let j=2;j<n;j++)draw(prev[0],prev[j],prev[j-1],m?9:12)
   }

   // Ridgelets are height fields, never capped blocks. Trace the daylight
   // vector analytically across each soft summit. At the foot they sink
   // just BELOW the shared ground; shore and rivers keep their own grade.
   function ridge(x,z,scale,az,H){
     const ca=Math.cos(az),sa=Math.sin(az);
     const twin=(rnd()-.5)*.56,cutSide=rnd()<.5?-1:1;
     const length=scale*(.721+.083*rnd()),width=scale*(.495+.141*rnd());
     const amplitude=H*(ink?1.045:.955);
     function relief(a,b){
       const crest=.218*Math.sin(a*3.6+az)+twin*.243;
       const bend=b-crest;
       const u=a*a+b*b,skirt=Math.max(0,1-u);
       const slope=Math.exp(-2.85*bend*bend);
       const cliff=(1-Math.tanh((bend*cutSide-.427)*8.54))*.5;
       const shoulder=.212+.161*Math.sin(a*6.3+az);
       return amplitude*(.165*skirt+skirt*skirt*(.665*slope+shoulder)*(.448+.68*cliff))-.059*u*u
     }
     function vertex(a,b){
       const u=a*length,w=b*width,dx=x-X+ca*u-sa*w,dz=z-Z+sa*u+ca*w;
       const cut=clamp((.79-Math.hypot(dx,dz))/.188,0,1);
       const xp=X+dx,zp=Z+dz,ground=terrain(v,xp,zp);
       const y=ground[1]+mix(-.063,relief(a,b),cut);
       const A=(relief(a+.024,b)-relief(a-.024,b))/(length*.048);
       const B=(relief(a,b+.024)-relief(a,b-.024))/(width*.048);
       const lit=(1+.72*(A*ca-B*sa)+.38*(B*ca+A*sa))/Math.sqrt(1+A*A+B*B);
       const outer=clamp((a*a+b*b-.282)*1.75,0,1);
       const grit=clamp((Math.abs(B)-.253)*1.47,0,1);
       const green=blend(v.color,rgb(ink?'#b7ad68':'#939448'),.625);
       const flank=blend(green,rgb(ink?'#9c7249':'#8c7655'),grit);
       const far=blend(flank,ground[3],outer);
       const intensity=mix((ink?.76:.643)+(ink?.275:.403)*lit,1,outer);
       return [xp,y,zp,mul(far,intensity)]
     }
     // Both axes are resolved; the wire silhouette is a natural moving
     // profile, not an outline painted on a fixed camera projection.
     const n=ink?12:14,m=10;
     let prev;
     for(let i=0;i<=n;i++){
       const row=[];
       for(let j=0;j<=m;j++){
         const s=i===0||i===n||j===0||j===m?0:Math.sin(.83*i+2.76*j);
         let a=2*(i+s*.21)/n-1,b=2*(j-s*.14)/m-1;
         const r=Math.hypot(a,b);
         if(r>1){a/=r;b/=r}
         const pt=vertex(a,b);
         row.push(pt);
         if(prev&&j){
           const A=prev[j-1],B=prev[j],C=row[j-1];
           draw(A,B,C,12);draw(B,pt,C,12);
           if(ink&&j===5&&i>2&&i<n-1)inkLine(B,pt,.007,'#78623e');
           if(ink&&i%2&&j===5+cutSide*2)inkLine(C,pt,.004,'#865e3f')
         }
       }
       prev=row
     }
     for(let l=0;l<(ink?4:9);l++){
       const a=.72*(rnd()*2-1),b=.262*Math.sin(a*3.6+az)+cutSide*(.203+.143*rnd());
       const pt=vertex(a,b);
       if(pt[1]<.12)continue;
       boulder(pt[0],pt[2],(.022+.058*rnd())*scale,l%3?'#836b51':'#b39770',pt[1])
     }
   }

   function boulder(x,z,r,col,y=sample(v,x,z)){
     const n=5,top=dot(x-.17*r,y+r*(.59+.42*rnd()),z+.15*r,col,1.29);
     let a;
     for(let j=0;j<=n;j++){
       const angle=TAU*j/n,u=Math.cos(angle),w=Math.sin(angle);
       const b=dot(x+r*u,y-r*.24,z+r*w*.76,col,.795-.22*u-.18*w);
       if(a)draw(a,top,b,12);
       a=b
     }
   }
   function tree(x,z,h,kind){
     const y=sample(v,x,z);
     if(y<.091)return;
     const pine=kind===0,droop=kind===1;
     const tone=pine?choose(ink?['#2a564c','#4f7253','#416556']:['#294a30','#3b5426','#355633','#2e492e','#506628']):
       droop?choose(ink?['#b8933e','#739252','#df8856','#729a59','#87a568']:['#869436','#688432','#6c7929','#869036','#986d2e']):
       choose(ink?['#287862','#619656','#3e7b5f']:['#386b30','#49682c','#39653b','#538437']);
     const w=h*(pine?ink?.29:.276:droop?.41:.446),phase=rnd()*TAU;
     const top=h*(pine?.79:droop?.64:.81),lean=h*.099*(rnd()-.53);
     const foot=dot(x,y-.024,z,'#413425'),crown=dot(x+lean,y+top,z,'#836548');
     const limb=h*(ink?.044:.032);
     for(let j=0;j<2;j++){
       const dx=j?limb:0,dz=j?0:limb;
       draw([x+dx,y-.025,z+dz,foot[3]],[x-dx,y-.025,z-dz,foot[3]],crown,11)
     }
     if(pine){
       // Interleaved asymmetric bough tiers, dark on their undersides.
       for(let l=0;l<(ink?2:3);l++){
         const size=ink?1-l*.297:1-l*.265;
         const py=ink?.203+l*.305:.129+l*.25;
         const apex=dot(x+lean*(l+1)*.31,y+h*Math.min(1.046,py+.48),z,tone,1.43);
         const N=ink?6:7;
         let a;
         for(let j=0;j<=N;j++){
           const angle=phase+TAU*(j%N)/N+l*.41,u=Math.cos(angle),v=Math.sin(angle);
           const r=w*size*(1+.173*Math.sin(3*angle));
           const b=dot(x+r*u,y+h*(py+.062*Math.cos(2*angle)),z+r*v,tone,.665+.117*l-.259*u-.147*v);
           if(a){
             draw(a,apex,b);
             if(ink&&j%2===0)inkLine(a,apex,.006,'#36483a')
           }
           a=b
         }
       }
     }else{
       const N=ink?8:6,A=[],B=[];
       const tip=dot(x+lean,y+h,z,tone,1.416),base=dot(x,y+h*.325,z,tone,.42);
       for(let j=0;j<N;j++){
         const angle=phase+j*TAU/N,u=Math.cos(angle),v=Math.sin(angle);
         const r=w*(.816+rnd()*.28),light=.823-.219*u-.163*v;
         A.push(dot(x+r*u,y+h*(.49+.166*rnd()),z+r*v,tone,light*.805));
         B.push(dot(x+.717*r*u+lean,y+h*(.784+.142*rnd()),z+.721*r*v,tone,light*1.312))
       }
       for(let j=0;j<N;j++){
         const k=(j+1)%N;
         draw(base,A[j],A[k]);draw(A[j],B[j],A[k]);draw(A[k],B[j],B[k]);draw(B[j],tip,B[k]);
         if(ink)inkLine(A[j],A[k],.007,'#423f29')
       }
       if(ink&&droop)inkLine(B[1],B[2],.009,'#f6dd8d')
     }
   }
   function edgeSite(r,a){
     const x=X+r*Math.cos(a),z=Z+r*Math.sin(a);
     if(ore&&(x<X+.022&&z<Z+.108||Math.hypot(x-X+.353,z-Z+.242)<.418))return;
     if(claims&&z>Z-.11&&Math.abs(x-X)<.467)return;
     if(t.river&&v.bank&&Math.abs((x-X)*v.bank[0]+(z-Z)*v.bank[1])<.128)return;
     if(r>.628&&terrain(v,x,z)[6]>.092)return;
     return [x,z]
   }
   const phase=rnd()*TAU;
   if(peak||hill){
     let x=X+(ore?.275:0),z=Z+(claims?-.485:ore?.111:-.041);
     if(t.river&&v.bank&&!claims){
       x=X+1.25*v.bank[0];z=Z+1.25*v.bank[1];
       if(ore&&Math.hypot(x-X+.35,z-Z+.24)<.434){x=X-1.25*v.bank[0];z=Z-1.25*v.bank[1]}
     }
     const scale=claims?.49:t.river?.436:ore?.677:1;
     const H=(peak?1.106+rnd()*.226:.288+rnd()*.110)*scale;
     if(peak)outcrop(x,z,scale*.748,H,phase,true);else ridge(x,z,scale,phase,H*1.27);
     if(peak&&!claims&&!t.river&&!ore){
       const n=2;
       for(let j=0;j<n;j++){
         const a=phase+(j?1:-1)*(1.193+.391*rnd());
         outcrop(X+Math.cos(a)*.408,Z+Math.sin(a)*.408,peak?.45:.357,H*(j?.57:.71),a-.267,peak,0)
       }
     }
     for(let j=0;j<9;j++){
       const p=edgeSite(.56+.154*rnd(),phase+j*2.413);
       if(!p)continue;
       if(j%4===0)tree(...p,.143+rnd()*.168,0);
       else boulder(...p,.033+rnd()*.071,choose(['#75624d','#967a5d','#a39373']))
     }
     return
   }
   if(type==='forest'){
     const n=ink?(jungle?12:16):jungle?31:42;
     const pineFraction=rnd()>.29?.81:.53;
     for(let j=0;j<n;j++){
       const r=claims?.534+.176*rnd():.695*Math.sqrt((j+.111)/n)*(.93+.175*rnd());
       const p=edgeSite(r,phase+j*2.399+.21*rnd());if(!p)continue;
       const kind=jungle?2:rnd()<pineFraction?0:1;
       const h=(kind===0?.397:kind===1?.323:.362)*(ink?1.423:1)*(.642+.658*rnd())*(claims?.753:1);
       tree(...p,h,kind)
     }
     return
   }
   if(!claims&&!ore&&!t.river&&!desert&&rnd()>.57){
     const x=X-.291+.467*rnd(),z=Z-.378;
     for(let j=0;j<3;j++)tree(x+.141*(j%2),z+.119*(j>>1),.103+rnd()*.149,1)
   }
   for(let j=0;j<(desert?9:14);j++){
     const point=edgeSite((claims||ore?.52:.09)+(claims||ore?.195:.625)*rnd(),phase+j*2.407);
     if(!point)continue;
     const [x,z]=point,y=sample(v,x,z);
     if(y<.101)continue;
     if(j%5===0||desert&&j%2){
       boulder(x,z,.025+rnd()*.047,desert?'#af7f50':'#95855b');continue
     }
     const bottom=t.floodplain?'#926026':desert?'#895e36':ink?'#476840':'#55632b';
     const tip=t.floodplain?'#efb451':desert?'#ceb271':ink?'#668748':'#b2b647';
     for(let i=0;i<4;i++){
       const d=(i-1.5)*.018,w=ink?.012:.008;
       field.tri([x+d-w,y-.011,z],[x+d+w,y-.011,z],[x+d*1.71+.017,y+.036+rnd()*.045,z-.013],bottom,11,bottom,tip,v.tint)
     }
   }
 }



 function miniature(v,rnd,type){
   const {x:X,z:Z,t,occupied:unit}=v;
   const claims=unit||v.lit&&(v.imp||t.s),resource=v.resource;
   const busy=claims||resource;
   const tone=(c,f=1)=>mul(rgb(c),f*v.tint);
   const triangle=(a,b,c,k=10)=>field.tri(a,b,c,a[3],k,b[3],c[3]);
   function strip(A,B){
     for(let j=0;j<A.length;j++){
       const n=(j+1)%A.length;
       triangle(A[j],B[j],A[n]);triangle(A[n],B[j],B[n])
     }
   }
   // Lathed forms with deliberately irregular planes. Ambient occlusion is
   // baked at the foot of each ridge, stone, stem and canopy.
   function bead(x,y,z,w,h,c,slim=1,n=7,lean=0){
     const off=rnd()*PI;
     let A=[];
     for(let j=0;j<n;j++){
       let a=off+j*TAU/n;
       A.push([x+w*Math.cos(a),y,z+slim*w*Math.sin(a),tone(c,.814-.223*Math.cos(a)-.136*Math.sin(a))])
     }
     let top=[x+lean,y+h,z,tone(c,1.20)],bot=[x,y-h*.75,z,tone(c,.50)];
     for(let j=0;j<n;j++){
       const k=(j+1)%n;
       triangle(A[j],top,A[k]);triangle(A[k],bot,A[j])
     }
   }
   function mount(m,x,z,r,h,az,n){
     const cs=Math.cos(az),sn=Math.sin(az);
     const lean=(rnd()-.5)*.59,phase=rnd()*TAU,base=sample(v,x,z);
     const rays=Array.from({length:n},(_,j)=>{
       const a=phase+TAU*(j+.28*rnd())/n;
       const c=Math.cos(a),d=Math.sin(a),width=m?.72+rnd()*.314+.086*(j%2):.802+rnd()*.186;
       const glow=.92-.165*c-.129*d;
       return {c,d,width,glow,bank:rnd()*.204-.12}
     });
     const hill=blend(v.color,rgb('#afc66a'),.77);
     const narrow=m?.829:.526+.277*rnd(),cliff=.36+1.51*rnd();
     const colors=m?['#51666b','#6e8190','#8b939c','#f3fcff','#fffdf5']:[blend(v.color,rgb('#80984b'),.522),'#b1ba68','#c69464','#eac584',hill];
     let prev;
     const levels=m?[[0,1.12],[.255,.94],[.654,.546],[.728,.526],[.94,.23],[1,.045]]:[[0,1.29],[.23,1.048],[.52,.813],[.716,.64],[.911,.381],[1,.062]];
     levels.forEach(([mH,w],j)=>{
       const ring=rays.map(({c,d,width:q,glow,bank},l)=>{
         const a=r*((q*w*c)+lean*mH), b=r*(q*w*d*narrow+.063*mH);
         let u=x+a*cs-b*sn,p=z+a*sn+b*cs;
         const lim=Math.hypot(u-X,p-Z);
         if(lim>.729){u=X+(u-X)*.729/lim;p=Z+(p-Z)*.729/lim}
         const orig=!j?sample(v,u,p):base;
         let peak=mH+(j<5?bank*(m?1:.57):0);
         if(j===2||j===3)peak+=m?Math.cos(l*4.49)*.037:.043*Math.sin(l*2.15);
         const py=!j?orig-.051:base+h*peak;
         const cut=c*Math.cos(cliff)+d*Math.sin(cliff)>.52;
         const tint=m?(j<=2?colors[j]:j===3?colors[3]:colors[4]):(j===0?colors[0]:j===1?colors[1]:(j===2||j===3)&&cut?colors[j]:colors[4]);
         const curve=m?(j<2?.859:1.027):(j===0?.94:j===1?.977:j===5?1.134:1.026);
         return [u,py,p,mul(rgb(tint),(m?glow:mix(1,glow,j>3?.214:.849))*curve*v.tint)]
       });
       if(prev){
         for(let i=0;i<n;i++){
           const k=(i+1)%n;
           const A=prev[i],B=prev[k],C=ring[i],D=ring[k];
           // Consistent sunlight on lateral faces and crisp snow line.
           let snow=m&&j===3;
           const light=(i%2?.972:1.034);
           const color=u=>mul(u[3],light),first=snow?blend(color(A),color(C),.09):color(A),other=snow?blend(color(B),color(D),.09):color(B);
           field.tri(A,C,B,first,10,color(C),other);
           field.tri(B,C,D,other,10,color(C),color(D))
         }
       }
       prev=ring
     });
     for(let j=2;j<n;j++)triangle(prev[0],prev[j-1],prev[j])
   }
   if(type==='hill'||type==='crystal'){
     const snowy=type==='crystal',az=rnd()*TAU;
     let x=X+(resource?.221:.104*rnd()-.052),z=Z+(claims?-.441:resource?.134:-.075);
     if(t.river&&v.bank&&!claims){
       x=X+1.21*v.bank[0];z=Z+1.21*v.bank[1];
       if(resource&&Math.hypot(x-X+.35,z-Z+.24)<.446){x=X-1.24*v.bank[0];z=Z-1.24*v.bank[1]}
     }
     const size=claims?.321:t.river?.283:resource?.438:snowy?.594:.516+rnd()*.101;
     const h=(snowy?1.105+rnd()*.263:.237+.140*rnd())*(claims?.60:resource?.775:1);
     mount(snowy,x,z,size,h,az,snowy?10:11);
     if(!busy&&!t.river){
       const n=snowy?2:Math.floor(rnd()*2.85),phase=az+1.19+rnd()*.69;
       for(let j=0;j<n;j++){
         let a=phase+2.89*j,u=X+.414*Math.sin(a),p=Z+.414*Math.cos(a);
         mount(snowy,u,p,.276+.093*rnd(),h*(snowy?.493+rnd()*.184:.447+rnd()*.374),az+rnd()-.53,8)
       }
     }
     for(let j=0;j<8;j++){
       const a=TAU*j/8+rnd()*.25,u=X+Math.sin(a)*.61,p=Z+Math.cos(a)*.612,y=sample(v,u,p);
       if(y<.087||claims&&p>Z-.095||resource&&u<X&&p<Z)continue;
       const width=.034+rnd()*.049;
       bead(u,y+width*.33,p,width,width*.62,j%3===1?'#bcc587':snowy?'#8f9a9a':'#7b9a4b')
     }
   }
   function wood(x,z,h,kind,color){
     const y=sample(v,x,z),n=7,a=rnd()*TAU;
     if(y<.086)return;
     const r=h*(kind===2?.235:kind===1?.309:.366);
     bead(x,y+h*.125,z,h*.051,h*.542,'#96553a',1,5);
     let prev;
     const parts=kind===2?[[.16,.45,.46],[.23,1,.81],[.57,.425,1.03],[.492,.846,.96],[.801,.24,1.147],[.704,.603,.986],[1.04,.04,1.25]]:
       kind===1?[[.148,.334,.536],[.393,.876,.84],[.642,1,.96],[.906,.623,1.118],[1,.213,1.245]]:
       [[.43,.42,.615],[.62,1.18,.887],[.88,.93,1.04],[.969,.49,1.21]];
     for(let i=0;i<parts.length;i++){
       const [level,w,intensity]=parts[i];
       const ring=Array.from({length:n},(_,j)=>{
         const angle=a+j*TAU/n+i*.1;
         const b=Math.cos(angle),c=Math.sin(angle),dy=.036*(rnd()-.5);
         const shade=intensity-.151*b-.096*c;
         return [x+b*w*r,y+(level+dy)*h,z+c*w*r,tone(color,shade)]
       });
       if(prev)strip(prev,ring);
       prev=ring
     }
     for(let j=2;j<n;j++)triangle(prev[0],prev[j],prev[j-1]);
     if(kind===0&&rnd()<.46){
       // Varied fans around the rainforest canopy catch the light.
       const P=[x,y+h,z];
       for(let j=0;j<8;j++){
         const t=a+TAU*j/8,u=Math.sin(t)*h,w=Math.cos(t)*h;
         const L=[x+.287*u-.091*w,y+h*1.159,z+.287*w+.091*u],
               R=[x+.287*u+.091*w,y+h*1.159,z+.287*w-.091*u];
         field.tri(P,L,R,tone('#42ac62'),10);
         field.tri(L,[x+.528*u,y+h*(.887+.151*rnd()),z+.528*w],R,tone(j%2?'#8dce52':'#56bd63'),10)
       }
     }
     if(kind===0)for(let q=0;q<2;q++){
       const ang=a+q*3.17;
       bead(x+r*.793*Math.cos(ang),y+h*.597,z+r*.755*Math.sin(ang),r*.68,h*.186,q?'#329767':'#78c65e',1,6)
     }
   }
   if(type==='forest'){
     const jungle=t.feature==='rainforest';
     const pn=!jungle&&rnd()<.632;
     const total=busy?8:jungle?10:12,phase=TAU*rnd();
     for(let j=0;j<total;j++){
       const a=phase+2.399*j,r=busy?.538+.095*rnd():.65*Math.sqrt((j+.13)/total);
       const x=X+r*Math.sin(a),z=Z+r*Math.cos(a);
       if(claims&&z>Z+.08&&Math.abs(x-X)<.48||resource&&z<Z+.09&&x<X+.067)continue;
       const pine=!jungle&&rnd()<(pn?.85:.257);
       const tints=jungle?['#16956e','#45ad55','#4a9954','#57be6a']:pine?['#226f5c','#28855a','#248675','#38875e']:['#669d46','#7bb83e','#9bc747','#65ac42','#efae49'];
       wood(x,z,(.736+rnd()*.533)*(pine?.652:jungle?.593:.543)*(busy?.705:1),jungle?0:pine?2:1,tints[Math.floor(rnd()*tints.length)])
     }
   }
   if(t.feature==='geothermal'&&!claims){
     for(let j=0;j<9;j++){
       const a=TAU*j/9,x=X+.286*Math.cos(a),z=Z+.18*Math.sin(a);
       bead(x,sample(v,x,z)+.036,z,.119,.109,j%2?'#b07d47':'#e0b079')
     }
     bead(X,v.y+.093,Z,.297,.033,'#0ec4c1',.669,14)
   }
   if(type==='sand'||type==='grass'){
     const sand=type==='sand';
     if(!busy&&!sand&&!t.river&&rnd()<.35){
        const x=X-.254+rnd()*.436,z=Z-.381;
        wood(x,z,.312,1,'#7fab47');wood(x+.146,z+.091,.225,1,'#abc344')
     }
     const count=t.river?4:sand?4:8;
     for(let j=0;j<count;j++){
       const p=TAU*rnd(),r=busy||t.river?.549+rnd()*.14:.061+rnd()*.643;
       const x=X+r*Math.sin(p),z=Z+r*Math.cos(p),y=sample(v,x,z);
       if(y<.098)continue;
       if(sand||j%6===3){bead(x,y+.017,z,.028+rnd()*.06,.043,sand?'#cc9551':'#b9b477',.742,5);continue}
       for(let i=0;i<3;i++){
         const s=(i-1)*.039;
         const tint=t.floodplain?'#c08337':i===0?'#669a44':'#76ad39';
         field.tri([x+s-.021,y-.013,z],[x+s+.023,y-.013,z],[x+s*1.45,y+.06+rnd()*.053,z-.021],tint,10,tint,t.floodplain?'#ffd765':'#bdce46')
       }
       if(j===4)for(let i=0;i<3;i++)bead(x-i*.038,y+.054+i*.015,z-.01,rnd()*.014+.023,.018,i%2?'#ff8b53':'#fee893',1,4)
     }
   }
 }

 const biomes={grass:'#8db359',forest:'#397253',hill:'#aa995f',crystal:'#718689',sand:'#d9ac6c',sea:'#e2d38f',fog:'#21505a'};

 function terrain(v,x,z){
   if(!v.known){
     let power=0,weight=0;
     if(v.fringe)for(const w of v.near){
       const q=Math.max(0,2.54-(x-w.x)**2-(z-w.z)**2);
       if(w.known)power+=q*q;weight+=q*q
     }
     return [x,v.y,z,[power/(weight||1),0,0],0]
   }

   let h=0,weight=0,cloud=0,apron=0,c0=0,c1=0,c2=0,shade=0,shore=0,nx=0,nz=0,wx=0,wz=0;
   const warpX=.064*Math.sin(z*5.2+x*3.1)+.048*Math.sin(z*10.-x*9.8);
   const warpZ=.072*Math.cos(x*5.1+z*2.7)+.031*Math.cos(z*16.5+x*8.3);
   for(const w of v.near){
     if(!w.known){
       const alpha=(x-v.x)*(w.x-v.x)+(z-v.z)*(w.z-v.z);
       cloud+=Math.max(0,2.54-(x-w.x)**2-(z-w.z)**2)**2;
       apron=Math.max(apron,alpha);continue
     }
     const a=x+warpX*(mini?.605:1)-w.x,b=z+warpZ*(mini?.605:1)-w.z,q=Math.max(0,2.54-a*a-b*b);
     if(!q)continue;
     const f=q*q;
     h+=w.y*f;weight+=f;shade+=w.tint*f;c0+=w.color[0]*f;c1+=w.color[1]*f;c2+=w.color[2]*f;
     wx+=q*a;wz+=q*b;nx+=w.y*q*a;nz+=w.y*q*b;
     if(w.wet)shore+=f
   }
   if(!weight)return [x,v.y,z,v.color,0];
   h/=weight;
   if(v.ct){
     let g=clamp((Math.hypot(x-v.x,z-v.z)-.655)*5.7,0,1);
     h=mix(v.y,h,g*g*(3-2*g))
   }
   const normalX=4*(h*wx-nx)/weight,normalZ=4*(h*wz-nz)/weight;
   // A soft undulation between true hex centres; keep city footprints level.
   if(h>.043&&!v.ct&&!v.zn&&!v.wd&&!v.t.river){
     const radius=Math.hypot(x-v.x,z-v.z);
     const amp=clamp((h-.04)*7,0,1)*Math.sin(Math.min(1,radius/.813)*PI);
     h+=amp*(natural?1.12:ink?.82:mini?.556:1)*(.034*Math.sin(x*4.52+z*2.7)+.018*Math.sin(z*8.2+x*.54))
   }
   const light=.67+.343*(1+.72*normalX+.38*normalZ)/Math.sqrt(1+normalX**2+normalZ**2);
   const seaWeight=shore/weight;
   const color=blend([c0/weight,c1/weight,c2/weight],mul(rgb('#f3db9f'),shade/weight),clamp((seaWeight-.22)*5.8,0,.98));
   const frontier=Math.max(cloud/(cloud+weight),clamp((apron-.876)*.92,0,.616));
   if(apron>1.09){
     const t=clamp((apron-1.09)/.404,0,1);
     const rim=natural||ink?.001:.005;
     if(h>rim)h=mix(h,rim,t*t*(3-2*t))
   }
   return [x,h,z,mul(color,light),seaWeight,shade/weight,frontier*.383]
 }
 function sample(v,x,z){
   const h=terrain(v,x,z)[1];return Math.max(.002,h)
 }
 function edge(v,i,radius=1){
   const n=Math.floor(i),t=i-n,a=n*PI/3,b=a+PI/3;
   return [v.x+radius*mix(Math.sin(a),Math.sin(b),t),v.z-radius*mix(Math.cos(a),Math.cos(b),t)]
 }
 function ground(v,low=false){
   const mesh=[];
   if(low)v.overview=mesh;else v.mesh=mesh;
   field.old=v.known&&!v.lit;
   const N=v.known?(low?12:24):v.fringe?12:6,wet=v.wet;
   const center=terrain(v,v.x,v.z);
   let prev=null;
   const emit=(a,b,c)=>{
     if(!v.known)field.tri(a,b,c,a[3],3,b[3],c[3]);
     else{
       if(a[1]>0||b[1]>0||c[1]>0)field.tri(a,b,c,a[3],7,b[3],c[3]);
       if(a[1]<=0||b[1]<=0||c[1]<=0){
         const water=q=>[q[0],.001,q[2],null,null,null,q[6]],tone=q=>[clamp(-q[1]*1.75,0,1),.7,q[5]||v.tint];
         field.tri(water(a),water(b),water(c),tone(a),2,tone(b),tone(c))
       }
     }
     mesh.push(a,b,c)
   };
   const radii=low?[1]:!v.known?(v.fringe?[.70,1]:[1]):wet&&v.adj.every(w=>w.wet&&w.known)?[1]:v.ct?[.57,.69,.78,.89,1]:[.48,.77,1];
   for(const radius of radii){
     const ring=Array.from({length:N},(_,i)=>terrain(v,...edge(v,i*6/N,radius)));
     for(let i=0;i<N;i++){
       let j=(i+1)%N;emit(prev?prev[i]:center,ring[j],ring[i]);if(prev)emit(prev[i],prev[j],ring[j])
     }
     prev=ring
   }
   // Fog and sea meet at identical heights; suppress artificial cut faces in the blank margin.
   if((natural||ink)&&!v.known)return;
   // Cut faces on the edge of the chart, including the frontier of discovered land.
   for(let i=0;i<N;i++){
     let a=prev[i],b=prev[(i+1)%N];
     if(a[1]<=0&&b[1]<=0)continue;
     const mx=(a[0]+b[0])*.5,mz=(a[2]+b[2])*.5;
     if(v.adj.some(w=>Math.hypot(w.x-mx,w.z-mz)<1.001))continue;
     field.quad(a,b,[b[0],-.245,b[2]],[a[0],-.245,a[2]],'#254655',1)
   }
 }
 function river(v,low=false){
   // A visible river may continue to the edge, never queries its hidden destination.
   const out=world[v.t.out],up=world[v.t.up];if(!out)return;
   const bx=(out.x-v.x)*.5,bz=(out.z-v.z)*.5,ax=up?(up.x-v.x)*.5:-bx*.45,az=up?(up.z-v.z)*.5:-bz*.45;
   const bend=(v.i%2?1:-1)*.294;
   const decoration=random(v.seed^0x155);
   function curve(s){
     const t=1-s;
     const bulge=bend+.077*Math.sin(s*TAU+v.seed*.002)+.024*Math.sin(s*TAU*2.+v.seed*.061);
     return [v.x+ax*t*t+bx*s*s+(bz-az)*t*s*bulge*2,v.z+az*t*t+bz*s*s-(bx-ax)*t*s*bulge*2]
   }
   const [mx,mz]=curve(.5);
   const side=(bz-az)*(v.x-mx)-(bx-ax)*(v.z-mz)<0?-1:1;
   const div=Math.hypot(bz-az,bx-ax)||1;
   v.bank=[.395*side*(bz-az)/div,-.395*side*(bx-ax)/div];
   let last=null;
   const count=low?6:24;
   for(let j=0;j<=count;j++){
     let t=j/count,[x,z]=curve(t),[b,c]=curve(t+.002),l=Math.hypot(b-x,c-z)||1;
     const r=(natural?[-.169,-.089,-.071,0,.071,.089,.169]:mini?[-.168,-.107,-.085,0,.085,.107,.168]:[-.188,-.120,-.087,0,.087,.120,.188]).map((w,k)=>{
       const width=.98+Math.sin(17*x+12*z)*.087+Math.cos(6*x-14*z)*.114+.135*Math.sin(4.687*x+3.28*z);
       // A small widening at the spring; retain the exact shared downstream seam.
       w*=mini?.946+(width-1)*.601:width;
       if(mini&&!up)w*=Math.min(1.,(natural||ink?.027:.17)+2.5*t);
       // At a shared endpoint the next tributary may turn sharply: align
       // the last cross section to the common edge, not its local tangent.
       let dx=(c-z)/l,dz=-(b-x)/l;
       if(j===0&&up){dx=-az/Math.hypot(ax,az);dz=ax/Math.hypot(ax,az)}
       if(j===count){dx=bz/Math.hypot(bx,bz);dz=-bx/Math.hypot(bx,bz)}
       let u=x+w*dx,y=z+w*dz;return [u,sample(v,u,y)+(k===0||k===6?.007:k===1||k===5?.026:.038),y]
     });
     if(j===0&&!up&&!mini){
       // Round off the head of a spring where no tributary enters this tile.
       const p=r[3],h=p[1];
       for(let n=0;n<12;n++){
         const dot=(n,w)=>[p[0]+Math.cos(n*TAU/12)*w,h+.005,p[2]+Math.sin(n*TAU/12)*w];
         field.tri(dot(n,.136),dot(n+1,.136),p,[.131,.73,v.tint],5,[.121,.73,v.tint],[.448,.73,v.tint])
       }
     }
     if(last)for(let k=0;k<6;k++){
       const shore=k===0||k===5,tones=[0,.072,.330,.557,.330,.072,0];
       const tint=n=>shore?mul(blend(rgb(natural?'#485c2d':ink?'#405b4a':mini?'#81a85d':'#707f34'),rgb(natural?'#b49960':ink?'#aba067':mini?'#ffe4a1':'#ead68c'),(n===0||n===6?.07:.666)+.209*Math.sin(z*12+x*7)),v.tint):[tones[n],.73,v.tint];
       field.tri(last[k],last[k+1],r[k+1],tint(k),shore?7:5,tint(k+1),tint(k+1));
       field.tri(last[k],r[k+1],r[k],tint(k),shore?7:5,tint(k+1),tint(k))
     }
     // Pebbles and willow rushes are planted on natural bank gaps.
     if(!low&&j%2===1&&decoration()<.77&&!v.ct&&!v.zn){
       const left=decoration()<.50,bank=r[left?0:6];
       const [x,y,z]=bank;
       if(y>.06)for(let l=0;l<4;l++){
         const a=x+(decoration()-.5)*.145,b=z+(decoration()-.5)*.112,w=.016+decoration()*.023;
         const peak=[a+.028,y+w*(l===3?.76:2.55),b-.014];
         const tint=l===3?'#806f56':'#315934',tip=l===3?'#d5c4a5':'#a8b948';
         field.tri([a-w,y-.027,b],[a+w,y-.027,b],peak,tint,7,tint,tip,v.tint);
         field.tri([a,y-.032,b-w],[a,y-.032,b+w],peak,tint,7,tint,tip,v.tint);
       }
     }
     last=r
   }
   if(mini&&out.known&&out.wet){
     // Blend the river mouth out onto the visible shore. An unexplored
     // neighbour never affects this extension or the geometry hash.
     for(let l=1;l<=5;l++){
       const t=l*.2;
       const next=last.map(([x,h,z],k)=>{
         const ox=x+bx*.061,oz=z+bz*.061;
         return [ox,sample(out,ox,oz)+(.025-.019*t),oz]
       });
       for(let k=1;k<=4;k++){
         const tint=(i,s)=>[mix([0,.072,.330,.557,.330,.072,0][i],.088,s),.72,v.tint];
         field.tri(last[k],last[k+1],next[k+1],tint(k,t-.2),5,tint(k+1,t-.2),tint(k+1,t));
         field.tri(last[k],next[k+1],next[k],tint(k,t-.2),5,tint(k+1,t),tint(k,t))
       }
       last=next
     }
   }
 }
 // Geometry, not sprites: landmarks and inhabitants supplied by art/art.js.
 function actors(v,s){
   const {ct:town,zn,wd,t}=v;
   function spawn(kind,id,f,x=0,z=0,size=1,extra={}){
     if(!root.TidalArt?.build)return;
     const fa=s.FA?.[f],y=v.known?sample(v,v.x+x,v.z+z)+(kind==='city'?.007:.026):v.y+.025;
     if(natural&&id!=='dam'&&id!=='canal'){
       size*=kind==='city'?.90:kind==='improve'?.846:kind==='resource'?.84:.92;
     }
     const pt=p=>[v.x+x+p[0]*size,y+p[1]*size,v.z+z+p[2]*size];
     const opt={kind,id,era:v.era||0,civ:s.G.ps?.[f]?.civ||'',f,color:fa?.color||'#bc7247',light:fa?.light||'#ffebaf',
       seed:v.seed,size:1,mini,selected:false,t,ct:town||null,pop:town?.pop||0,...extra};
     root.TidalArt.build(opt,(a,b,c,color)=>field.tri(pt(a),pt(b),pt(c),color,0,color,color,v.tint))
   }
   if(town)spawn('city',s.cap?.includes(v.i)?'capital':'town',town.f,0,0,1);
   if(wd||zn){
     const a=wd||zn,extra={building:a.building,tier:a.c.ds.find(d=>d.i===v.i)?.tier||0};
     if(a.k==='dam'&&world[t.out]){
       const to=world[t.out],from=world[t.up]||v;
       extra.flow=Math.atan2(to.x-from.x,to.z-from.z)
     }
     // Orient a cut only when the layout around it can be seen. Before
     // that, the neutral lock model cannot hint at an undiscovered exit.
     if(a.k==='canal'&&v.adj.every(n=>n.lit)&&typeof canalPorts==='function'){
       extra.ports=canalPorts(s.G,v.i).map(i=>{
         const w=world[i],x=(w.x+v.x)*.5,z=(w.z+v.z)*.5;
         return {a:Math.atan2(w.x-v.x,w.z-v.z),d:.865,y:sample(v,x,z)-sample(v,v.x,v.z)-.039}
       })
     }
     spawn(wd?'wonder':'zone',a.k,a.c.f,0,0,1,extra)
   }
   if(v.lit&&t.s)spawn('special',t.s,v.specialOwner);
   if(v.known&&!town&&!wd&&!zn){
     if(mini&&t.feature==='reef')spawn('resource','reef',-1);
     if(v.resource==='stone'){
       if(v.imp!=='quarry')spawn('resource','stone',v.owner,-.245,-.194,.905);
     }else if(v.resource){
       const wet=t.type==='sea';
       spawn('resource',v.resource,v.owner,wet?-.215:mini?-.353:-.31,wet?-.097:mini?-.242:-.23,v.imp?.60:mini?.809:.71);
     }
   }
   if(v.imp)spawn('improve',v.imp,v.owner,v.resource?.09:0,0,v.resource?.91:1);

 }
 function prep(s){

   let changed=false;
   for(const v of world){
     const {t,i}=v,g=s.G;
     v.known=!!(g.seen[i]||g.end);v.lit=!!(s.visible.has(i)||g.end);
     // No raw deposit (including legacy iron) enters occupancy, scatter,
     // mesh choice or the LOD cache key before the viewer can identify it.
     v.resource=v.known&&typeof Resource14!=="undefined"?Resource14.visible(i,0,g):"";
     v.imp=v.lit?Intel.improvement(i,t.imp):"";
     const met=f=>f===0||g.end||typeof Intel==='undefined'||Intel.met(f);
     v.ct=v.lit&&(s.city?.(i)||g.cities.find(c=>c.i===i));
     if(v.ct&&!met(v.ct.f))v.ct=null;
     v.era=v.ct&&typeof era==='function'?era(v.ct.f):0;
     v.zn=v.lit&&s.zoneAt?.(i);v.wd=v.lit&&s.Wonders?.at(i);
     v.owner=(v.lit&&(v.ct||s.holding?.(i)))?.f??-1;
     if(v.zn&&!met(v.zn.c.f))v.zn=null;
     if(v.wd&&!met(v.wd.c.f))v.wd=null;
     if(v.owner>=0&&!met(v.owner))v.owner=-1;
     v.specialOwner=v.lit&&t.owner>=0&&met(t.owner)?t.owner:-1;
     v.occupied=v.lit&&!!s.at?.(i);
     let signature=v.known?(v.lit?'L':'D'):'_';
     if(v.known)signature+=[t.type,t.deep,t.water,v.lit&&t.s,v.specialOwner,v.imp,v.resource,t.floodplain,t.feature,v.owner,v.occupied,v.era,v.ct?.f,v.ct?.pop,v.ct?.b?.length,v.ct?.b?.includes('wall'),v.zn?.tier??v.zn?.c?.ds?.find(d=>d.i===v.i)?.tier,v.zn?.k,v.zn?.building,v.wd?.k,v.wd?.building].join('/');
     if(signature!==v.signature){
       changed=true;v.signature=signature;
       for(const w of v.near)w.parcel.dirty=true
     }
   }
   builds=0;
   if(!changed)return false;
   live=(live|0)+1;

   for(const v of world){
     let type=v.known?v.t.type:'fog';
     v.fringe=!v.known&&v.adj.some(w=>w.known);v.wet=type==='sea';v.tint=v.lit?1:.892;
     const rand=random(v.seed);
     const oldY=v.y;
     v.y=type==='hill'?.283+rand()*.115:type==='crystal'?.31+rand()*.14:type==='sand'?.112+rand()*.06:v.wet?(v.adj.some(w=>w.known&&w.t.type!=='sea')?-.254:-.55):type==='fog'?(natural||ink?.001:.005):.183+rand()*.089;
     const climate=clamp(.50+.28*Math.cos(v.x*.85+v.z*.22)+.17*Math.sin(v.z*1.17-v.x*.26)+.13*(rand()-.5),0,1);
     const land=type==='grass'?blend(rgb('#78ac59'),rgb('#c3ba62'),climate):type==='hill'?blend(rgb('#81904c'),rgb('#cda16b'),climate):rgb(biomes[type]||biomes.grass);
     v.color=mul(land,(.968+rand()*.091)*v.tint);
     if(natural||ink){
       const dyes=ink?
         {forest:v.t.feature==='rainforest'?'#53947d':'#8da96e',crystal:'#939f93',sand:'#e0b077',fog:'#bda069'}:
         {forest:v.t.feature==='rainforest'?'#405d37':'#5e733c',crystal:'#7d826e',sand:'#c6a16c',fog:'#325062'};
       const turf=type==='grass'?blend(rgb(ink?'#a2c283':'#739542'),rgb(ink?'#dccd7c':'#c7ae5b'),climate):
          type==='hill'?blend(rgb(ink?'#a5ac71':'#8e8e4c'),rgb(ink?'#d49868':'#ad8554'),climate):rgb(dyes[type]||biomes[type]||biomes.grass);
       v.color=mul(v.known&&v.t.floodplain?blend(turf,rgb(ink?'#d99e4d':'#ae8439'),.63):turf,(.955+rand()*.118)*v.tint)
     }else if(mini){
       const dyes={forest:v.t.feature==='rainforest'?'#579973':'#739e50',crystal:'#8e9e86',sand:'#e9bb7c',fog:'#31505c'};
       const turf=type==='grass'?blend(rgb('#8fc970'),rgb('#c4d575'),climate):type==='hill'?blend(rgb('#babc66'),rgb('#ddba75'),climate):rgb(dyes[type]||biomes[type]||biomes.grass);
       v.color=mul(v.known&&v.t.floodplain?blend(turf,rgb('#efc369'),.56):turf,(.976+rand()*.056)*v.tint)
     }

     if(oldY!==v.y)for(const w of v.near)w.parcel.dirty=true
   }
   let left=mw,right=0,top=mh,bottom=0;
   triangles=bytes=0;
   for(const b of parcels){
     if(b.dirty){
       field=b;b.lowDirty=true;b.n=0;b.b=staging;b.dirty=false;builds++;
       for(const v of b.tiles){
         ground(v);
         if(v.known&&v.t.river)river(v);
         if(v.known&&!v.wet)landscape(v);
         if(v.known)actors(v,s)
       }
       b.upload();
       left=Math.min(left,b.minX);right=Math.max(right,b.maxX);
       top=Math.min(top,b.minZ);bottom=Math.max(bottom,b.maxZ);
       // The GPU owns the active copy. Share one transient array on future
       // edits instead of retaining full-sized CPU copies in every parcel.
       if(b.b.length>4096){staging=b.b;b.b=empty}
     }
     triangles+=b.n/21;bytes+=b.bytes
   }
   sea.n=0;
   // Surrounding sea is below picking depth, outside the playable boundary.
   const bg=[.919,1,.49];
   sea.quad([-170,-.012,-170],[-170,-.012,170],[170,-.012,170],[170,-.012,-170],ink?[0,0,0]:bg,ink?3:2);
   sea.upload();
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,textureSize,textureSize);g.useProgram(d);
   g.uniform2f(ds,mw+6,mh+6);g.disableVertexAttribArray(1);g.disableVertexAttribArray(2);
   // Redraw the changed shadow rectangle plus all casters reaching it.
   const sx=textureSize/(mw+6),sz=textureSize/(mh+6);
   const full=builds===parcels.length;
   if(!full){
     g.enable(g.SCISSOR_TEST);
     g.scissor(Math.floor((left-.5)*sx),Math.floor((top-.5)*sz),
       Math.ceil((right-left+7)*sx)+2,Math.ceil((bottom-top+7)*sz)+2)
   }
   g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   for(const b of parcels)if(full||!(b.maxX<left-7.5||b.minX>right+7.5||b.maxZ<top-7.5||b.minZ>bottom+7.5))b.render(true);
   g.disable(g.SCISSOR_TEST);
   g.bindFramebuffer(g.FRAMEBUFFER,null);return true
 }
 function highlight(s,changed){
   const k=[s.selected,s.hover,s.unit?.id,s.unit?.mp,s.unit?.i,s.grid,s.G.turn,s.G.end?.f,Array.from(s.targets||[]).join(',')].join(':');
   if(k===overlay&&!changed)return;overlay=k;marks.n=0;
   function line(v,color,radius,width,sides=63,dy=.04,layer=4){
     const n=24;
     function point(i,radius){
       const [x,z]=edge(v,i*6/n,radius);return [x,sample(v,x,z)+dy,z]
     }
     for(let j=0;j<n;j++){
       if(!(sides&(1<<(j>>2))))continue;
       const a=point(j,radius),b=point(j+1,radius),c=point(j+1,radius-width),d=point(j,radius-width);
       if(sides!==63&&radius>=.95){
         const dx=(b[0]-a[0])*width*1.35,dz=(b[2]-a[2])*width*1.35;
         if(!(j%4))for(let v of [a,d]){v[0]-=dx;v[2]-=dz}
         if(j%4===3)for(let v of [b,c]){v[0]+=dx;v[2]+=dz}
       }
       marks.quad(a,b,c,d,color,layer)
     }
   }
   for(const v of world){
     const i=v.i,attack=s.targets?.has(i),reach=s.unit&&i!==s.unit.i&&s.moves?.costs?.[i]<=s.unit.mp&&!s.G.end;
     if(s.grid)line(v,v.known?'#59776a':'#294855',.999,.011,63,.021);
     if(v.owner>=0){
       let sides=0;
       for(let j=0;j<6;j++){
         const [x,z]=edge(v,j+.5,2);
         if(!v.adj.some(a=>a.owner===v.owner&&Math.abs(a.x-x)<.01&&Math.abs(a.z-z)<.01))sides|=1<<j
       }
       if(sides){
         const c=s.FA?.[v.owner]?.color||'#7b4f23',p=s.FA?.[v.owner]?.light||'#f4d761';
         if(mini){
           line(v,c,.999,.053,sides,.064,6);
           line(v,c,.990,.021,sides,.067);
           line(v,p,.969,.009,sides,.068)
         }else{
           line(v,c,.997,.075,sides,.048,6);
           line(v,c,.992,.022,sides,.051);
           line(v,p,.967,.009,sides,.053)
         }
       }
     }
     if(i===s.selected||attack||reach||i===s.hover){
       let sel=i===s.selected,tint=sel?'#ffedab':attack?'#ff725a':i===s.hover?'#ffffff':'#c1f3e4';
       const width=sel?.026:attack?.041:.018;
       line(v,sel?'#d58115':attack?'#822c24':'#265f5e',.883,width+.015,63,.082,6);
       line(v,tint,.871,width,63,.095)
     }
   }
   marks.upload()
 }
  // Units are rebuilt in a small stream VBO, independent of the terrain and sun map.
 // Local meshes are cached by faction, role, embark state and quantized gait phase.
 const crewMesh=new Map();
 let actorsRevision='',dynRevision='',poses=new Map(),sequence=0,alarm=0,clock=0,wall=0,bailout=0;
 const lowMotion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
 const motion=root.TerrainMotion?.create({
   size:()=>world.length,now:()=>clock,visible:i=>!!(frameData?.visible?.has(i)||frameData?.G?.end),
   reduce:()=>!!lowMotion?.matches,locate:unitAnchor,
   exists:u=>frameData?.G?.units.some(v=>v.id===u.id&&v.f===u.f&&(!v.f||frameData.visible.has(v.i)||frameData.G.end))
 });
 function unitAnchor(u,i,center=false){
   const v=world[i];if(!v)return null;
   const shared=!center&&(v.ct||v.zn||v.wd||v.t.s||v.imp);
   const harbor=(v.ct||v.zn)&&v.wet,compact=!!shared;
   const shift=!compact&&v.known&&v.t.river&&v.bank;
   const rough=['forest','hill'].includes(v.t.type)||v.t.feature==='rainforest';
   return {rough,x:v.x+(compact?.305:shift?shift[0]:0),z:v.z+(compact?.38:shift?shift[1]:0),tile:i,wet:v.wet&&!harbor,scale:compact?.79:shift?1.07:mini?1.21:1.17,yaw:motion?.facing(u.id)??.24}
 }
 function anchorY(a){
   const v=world[a.tile];
   if(a.walk&&a.blend>.002&&a.blend<.998){
     const l=world[a.startTile],r=world[a.endTile];
     if(l&&r){
       const h=w=>w.wet?.018:sample(w,a.x,a.z);
       return mix(h(l),h(r),a.blend)+.025
     }
   }
   return (a.wet?.018:sample(v,a.x,a.z))+.025
 }
 function gaitHeight(a,u){
   const t=(a.phase||0)*TAU,k=a.amplitude||0;
   // Keep the planted foot at grade. A brief weight transfer follows braking.
   return (a.wet?Math.sin(t+.15)*.038:u.type==='horse'?Math.max(0,Math.sin(t*2))*.085:
     a.gait==='wheel'?.006*(1-Math.cos(t*2)):.021*(1-Math.cos(t*2)))*k-.016*(a.weight||0)
 }
 function unitScreen(u,h=0){
   const a=poses.get(u?.id)||unitAnchor(u,u?.i);if(!a||a.dead&&a.scale<.057)return null;
   const q=project(a.x,anchorY(a)+gaitHeight(a,u)+h,a.z),m=r*1.6;
   return q[0]<-m||q[0]>vw+m||q[1]<-m||q[1]>vh+m?null:q
 }
 function enqueue(e){
   if(!motion||!e)return false;
   // Snapshot a Set at the event edge. No replay if world or 3D was reset.
   const visible=new Set(e.visible||frameData?.visible||[]);
   if(!motion.active())wall=clock=performance.now()
   const accepted=motion.put({...e,visible});
   if(accepted){
     bailout=performance.now()+(software?8150:4890);
     sequence++;scheduleMotion()
   }
   return accepted
 }
 function moving(){return !!motion?.active()}
 function finishMotion(){
   if(alarm){clearTimeout(alarm);alarm=0}
   motion?.clear();poses.clear();sequence++;actorsRevision='';dynRevision='flush';
   if(frameData&&!disposed){drawUnits(frameData);paint();frameData.onMotionFrame?.()}return true
 }
 function setMotion(mode){
   const current=motion?.mode()||'off',state=motion?.set(mode)||'off';
   if(current!==state)finishMotion();
   return state
 }
 function scheduleMotion(){
   if(alarm||!motion?.active()||disposed)return;
   alarm=setTimeout(()=>{
     alarm=0;if(!frameData||disposed)return;
     // A 3D toggle or minimized page should not leave a queue waiting to play.
     if(canvas.hidden||document.hidden){motion.clear();poses.clear();sequence++;return}
     drawUnits(frameData);paint();frameData.onMotionFrame?.();scheduleMotion()
   },software?34:16)
 }
 function unitBatches(s,m,bool){
   const batch=bool?streams:standing;
   function crew(a,u){
     if(!a||a.scale<.037)return;
     const q=project(a.x,anchorY(a),a.z),of=r*1.9;
     if(q[0]<-of||q[0]>vw+of||q[1]<-of||q[1]>vh+of)return;
     const tint=s.FA?.[u.f],civ=s.G.ps?.[u.f]?.civ||'rome',seaPose=a.wet||u.type==='galley';
     const frame=(a.phase*16|0)%16,phase=frame/16,amp=a.amplitude??0,move=amp>.045;
     const strobe=move?`${frame}/${a.attack==null?'walk':'strike'}/${Math.round(amp*3)}`:'still';
     const key=[u.type,u.grade||0,u.f,civ,tint?.color,seaPose,strobe].join('/');
     let tris=crewMesh.get(key);
     if(!tris){
       tris=[];
       root.TidalArt?.build({mini,kind:'unit',id:u.type,civ,color:tint?.color,light:tint?.light,seed:seed^u.f,size:1,
         t:{type:seaPose?'sea':'grass'},phase,amplitude:Math.round(amp*3)/3,attack:a.attack==null?0:amp,u},(p,q,r,c)=>tris.push([p,q,r,c]));
       if(crewMesh.size>=152)crewMesh.delete(crewMesh.keys().next().value);
       crewMesh.set(key,tris)
     }
     const yaw=a.yaw??motion?.facing(u.id)??.24,ca=Math.cos(yaw),sa=Math.sin(yaw);
     const w=(a.phase||0)*TAU,roll=a.roll||0,land=a.weight||0;
     const rock=seaPose?(Math.sin(w+.63)*.092*amp-.135*roll+.068*land):
       (.037*Math.sin(w)*amp-.137*roll)*(a.gait==='wheel'?.45:1);
     const stride=seaPose?Math.cos(w)*.071*amp+.067*land:
       (a.gait==='gallop'?.088*Math.cos(w*2):a.gait==='wheel'?.008*Math.cos(w):-.067)*amp-.093*land;
     const bounce=gaitHeight(a,u);
     const y=anchorY(a)+bounce,v=world[a.tile],sc=a.scale,sel=u.id===s.unit?.id&&!a.dead;
     // Tilt uphill or downhill, independent of the camera's azimuth.
     const slope=move&&!seaPose?clamp((sample(v,a.x+.15*sa,a.z+.15*ca)-sample(v,a.x-.15*sa,a.z-.15*ca))/.30,-.21,.21)*amp:0;
     const lean=stride+slope;
     const vertex=p=>{
       const x=(p[0]-p[1]*rock)*sc,z=(p[2]-p[1]*lean)*sc,yy=(p[1]+p[0]*rock+p[2]*lean)*sc;
       return [a.x+x*ca+z*sa,y+yy,a.z+z*ca-x*sa]
     };
     const disk=(rad,inner,color,h,zOff=0,xOff=0,material=4)=>{
       const n=19,pt=(j,sz)=>{
         const phi=j*TAU/n,x=a.x+xOff+Math.cos(phi)*sz,z=a.z+zOff+Math.sin(phi)*sz;
         return [x,(a.wet?.002:sample(v,x,z))+h,z];
       };
       for(let j=0;j<n;j++)if(inner)batch.quad(pt(j,rad),pt(j+1,rad),pt(j+1,inner),pt(j,inner),color,material);
       else batch.tri(pt(j,rad),pt(j+1,rad),pt(0,0),color,material);
     };
     // Dynamic sun contact, command ring and wake are ground-conforming world geometry.
     if(!a.wet){
       disk((u.type==='horse'?.308:.261)*sc,0,'#263629',.023,.052,.067,6);
       disk((u.type==='horse'?.286:.21)*sc,0,'#263627',.024,.026,.035,6)
     }
     if(mini&&!a.wet&&!move){
       const badge=tint?.color||'#384338';
       disk(.38*sc,.336*sc,badge,.039);
       disk(.35*sc,.335*sc,'#ffefbe',.044);
     }
     if(sel){disk(.39*sc,.35*sc,'#cc8733',.082);disk(.42*sc,.38*sc,'#fff0a7',.091)}
     if(a.wet&&move&&a.foam?.length>1){
       // Twin ribbons follow the *past* course, rather than a decal that
       // swings sideways when the bow passes through a corner.
       for(const side of [-1,1]){
         let last;
         a.foam.forEach((pt,i)=>{
           const wave=Math.cos(w*1.47-i*1.51+side)*.042;
           const spread=(.118+i*.060+wave)*sc,thick=(.046+.024*Math.sin(i*.71))*amp;
           const foam=d=>[pt.x+side*d*Math.cos(pt.yaw),.048+wave*.155,pt.z-side*d*Math.sin(pt.yaw)];
           const edge=[foam(spread),foam(spread+thick)];
           if(last)batch.quad(last[0],edge[0],edge[1],last[1],i<3?'#f2fff9':i%2?'#9adfdc':'#bdeee9',6);
           last=edge
         })
       }
     }
     if(!a.wet&&move&&a.walk&&a.traveled>.12){
       const track=a.gait==='wheel',gallop=a.gait==='gallop',count=gallop?9:track?6:5;
       const dust=v.t.type==='forest'?'#c8c88e':v.t.type==='sand'?'#ffe5a6':'#e0c68f';
       for(let j=0;j<count;j++){
         const side=j%2?-1:1,life=(a.traveled*1.68+j*.379)%1;
         const lag=.12+life*(gallop?.78:.55);
         if(lag>a.traveled)continue;
         const dx=side*((track?.175:.086)+.105*life+.037*Math.sin(4*j)),dz=-lag;
         const x=a.x+dx*ca+dz*sa,z=a.z+dz*ca-dx*sa;
         const h=sample(v,x,z)+.04+Math.sin(life*PI)*(track?.04:.127);
         const sz=amp*Math.sin(life*PI)*(gallop?.079:track?.051:.064);
         batch.quad([x-sz,h,z],[x,h+sz,z+sz*.4],[x+sz,h,z],[x,h-sz*.6,z-sz],dust,6)
       }
     }
     if(a.settle>0&&(sel||!u.f)){
       const wave=a.still?.485:.402+.217*a.settle;
       const line=(a.still?.042:.058)*Math.sin(a.settle*PI);
       if(line>.004)disk(wave*sc,(wave-line)*sc,seaPose?'#d6fcfc':'#fff2aa',.076,0,0,6)
     }
     for(const [p,q,r,col] of tris)batch.tri(vertex(p),vertex(q),vertex(r),col);
   }
   if(bool){
     for(const a of poses.values())crew(a,s.G.units.find(u=>u.id===a.u.id)||a.u);
     const sight=a=>!world[a.tile]||world[a.tile].lit;
     for(const {a,b,f,kind} of m.missiles){
       if(!sight(a)||!sight(b))continue;
       const groundDist=Math.hypot(b.x-a.x,b.z-a.z),height=kind==='siege'?.65:kind==='naval'?.32:.39;
       const loc=t=>[mix(a.x,b.x,t),mix(anchorY(a)+.47,anchorY(b)+.23,t)+Math.sin(PI*t)*(height+groundDist*.07),mix(a.z,b.z,t)];
       const p=loc(f),q=loc(Math.max(0,f-(kind==='siege'?.06:.12))),r=kind==='siege'?.085:.037,c=kind==='siege'?'#ff8b43':kind==='naval'?'#fce5a2':'#fff8c7';
       batch.tri([p[0]-r,p[1],p[2]],q,[p[0],p[1]+r,p[2]+r],c,4);
       batch.tri([p[0]+r,p[1],p[2]],q,[p[0],p[1]-r,p[2]-r],c,4);
       batch.tri([p[0]-r,p[1],p[2]],q,[p[0]+r,p[1],p[2]],c,4)
     }
     for(const {at,k,kind} of m.impacts){
       if(!sight(at))continue;
       const h=anchorY(at)+.09,width=.14+k*.33;
       for(let j=0;j<7;j++){
         const a=j*TAU/7,dx=Math.sin(a),dz=Math.cos(a),col=j%2?'#ffca73':'#fff6b8';
         batch.tri([at.x+dx*width,h+k*.08,at.z+dz*width],[at.x+dx*(width-.11),h-.042,at.z+dz*(width-.08)],[at.x+dx*(width-.08)+.053,h,at.z+dz*(width-.07)],col,6)
       }
     }
   }else for(const u of s.G.units){
     if(poses.has(u.id)||!world[u.i]?.lit)continue;
     crew(unitAnchor(u,u.i),u)
   }
 }
 function drawUnits(s){
   if(!root.TidalArt?.build)return;
   const now=performance.now();
   if(motion?.active()){
     // A compositor stall drops a frame, not the entire on-screen move.
     // SwiftShader can be much slower than a single display refresh. Keep
     // the path moving without skipping whole edges on a delayed first frame.
     const step=motion.mode()==='fast'?(software?102:49):(software?193:79);
     clock+=Math.min(Math.max(0,now-wall),step);wall=now;
     if(now>bailout)motion.clear()
   }
   const m=motion?.sample(clock)||{poses:new Map(),missiles:[],impacts:[]};
   poses=m.poses;
   // Culling is world/camera-aware. Keep units on either side of the visible edge in memory.
   const visibleActors=s.G.units.filter(u=>world[u.i]?.lit).map(u=>[u.id,u.i,u.f,u.type,u.grade,motion?.facing(u.id)]);
   const k=[sequence,cx,cz,zoom,angle,tilt,vw,vh,s.unit?.id,s.G.turn,live,[...poses.keys()].join(','),visibleActors.join(';')].join('|');
   if(k!==actorsRevision){actorsRevision=k;standing.n=0;unitBatches(s,m,false);standing.upload()}
   const next=poses.size||m.missiles.length||m.impacts.length?String(performance.now()):'';
   if(next!==dynRevision){dynRevision=next;streams.n=0;unitBatches(s,m,true);streams.upload()}
 }


 // Chart-scale LOD is compiled lazily. Unit, district, city and landmark
 // geometry remains identical. Use the same simplified ground for picking.
 function smallParcel(b){
   if(b.lo&&!b.lowDirty)return b.lo;
   field=b.lo||(b.lo=new Batch(g));
   field.n=0;field.b=staging;b.lowDirty=false;
   for(const v of b.tiles){
     ground(v,true);
     if(v.known&&v.t.river)river(v,true);
     if(v.ct||v.zn||v.wd||v.known&&(v.lit&&(v.t.s||v.imp)||v.resource||v.t.feature==="reef"))actors(v,frameData);
     if(v.ct||v.zn||v.wd||!v.known)continue;
     let type=v.t.type,leaf=type==='forest',ore=type==='crystal';
     if(!(leaf||ore||type==='hill'))continue;
     const n=leaf?7:3;
     for(let j=0;j<n;j++){
       const a=2.38*j,dx=j?.48*Math.sin(a):0,dz=j?.44*Math.cos(a):0;
       const x=v.x+dx,z=v.z+dz,y=sample(v,x,z),r=j?.279:.38;
       const H=(leaf?.49:j?.447:ore?1.15:.711)*(v.occupied?.5:1);
       const c=mul(rgb(leaf?(j%2?'#357042':'#71a144'):ore?'#899198':'#a78d65'),v.tint);
       const tip=[x,y+H*(mini&&!ore&&!leaf?.52:1),z];
       for(let k=0;k<5;k++){
         const rim=i=>[x+Math.cos(i*TAU/5)*r,y-.083,z+Math.sin(i*TAU/5)*r];
         field.tri(rim(k),tip,rim(k+1),c,0,mini&&ore?rgb('#fbffff'):mini&&type==='hill'?rgb('#d6d274'):mul(c,1.36),c)
       }
     }
   }
   field.upload();staging=field.b;field.b=empty;return field
 }

 // Software rasterizers can be especially slow on high-density screens.
 // During one uninterrupted movement only, hold an unoccupied photographic
 // plate of the static scene. Refresh the live depth and colour of the
 // moving area for each pose, with the exact same material/time as the plate.
 // New visibility, actors, orders, selection, style or camera expire it.
 let plate=null;
 const maxPlate=software?g.getParameter(g.MAX_TEXTURE_SIZE):0;
 function makePlate(){
   const pass=program(g,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}',
    'precision highp float;uniform sampler2D bg;uniform vec2 dim;void main(){gl_FragColor=texture2D(bg,gl_FragCoord.xy/dim);}');
   const buf=g.createBuffer();
   g.bindBuffer(g.ARRAY_BUFFER,buf);
   g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);
   const tex=texture(g,3,1,null);
   return {pass,buf,tex,dim:g.getUniformLocation(pass,'dim'),bg:g.getUniformLocation(pass,'bg'),key:null}
 }
 function replayPlate(){
   const W=canvas.width,H=canvas.height;
   g.disable(g.DEPTH_TEST);g.disable(g.BLEND);
   g.useProgram(plate.pass);g.disableVertexAttribArray(1);g.disableVertexAttribArray(2);
   g.bindBuffer(g.ARRAY_BUFFER,plate.buf);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
   g.uniform1i(plate.bg,3);g.uniform2f(plate.dim,W,H);g.drawArrays(g.TRIANGLES,0,3);
   g.enable(g.DEPTH_TEST);g.useProgram(p);
   let left=W,right=0,top=H,bottom=0;
   const b=streams.b;
   for(let i=0;i<streams.n;i+=7){
     const q=project(b[i],b[i+1],b[i+2]),x=q[0]*W/vw,y=q[1]*H/vh;
     left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
   }
   left=Math.floor(left)-3;top=Math.floor(top)-3;
   right=Math.ceil(right)+3;bottom=Math.ceil(bottom)+3;
   g.enable(g.SCISSOR_TEST);
   g.scissor(left,H-bottom,right-left,bottom-top);
   g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
 }

 function paint(){
   if(!frameData||disposed||g.isContextLost())return;
   g.viewport(0,0,canvas.width,canvas.height);g.useProgram(p);
   g.clearColor(.074,.236,.32,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   const cache=software&&streams.n&&motion?.active()&&canvas.width<=maxPlate&&canvas.height<=maxPlate;
   const key=cache?[preset,live,overlay,actorsRevision,canvas.width,canvas.height,cx,cz,zoom,angle,tilt].join('@'):null;
   const replay=cache&&key===plate?.key;
   if(cache&&!plate)plate=makePlate();
   if(replay)replayPlate();
   if(!cache&&plate)plate.key=null;
   g.uniform2f(u.shadowSize,mw+6,mh+6);g.uniform2f(u.res,canvas.width,canvas.height);
   const time=replay?plate.time:(performance.now()*.001)%3000;
   g.uniform1f(u.time,time);
   g.uniform3f(u.focus,cx,0,cz);
   const x=r*2/vw,y=-r*2/vh,z=-.011;
   g.uniform3f(u.axisX,ca*x,0,-sa*x);
   g.uniform3f(u.axisY,sa*st*y,-ct*y,ca*st*y);
   g.uniform3f(u.axisZ,sa*ct*z,st*z,ca*ct*z);
   g.enableVertexAttribArray(1);g.enableVertexAttribArray(2);
   // Terrain is opaque. Reserve alpha compositing for routes, banners and wakes.
   g.disable(g.BLEND);drawn=0;
   for(const b of parcels){
     // Project the actual bounds; a fixed enclosing sphere wastes many off-screen draws at low pitch.
     const q=project(b.x,.84,b.z),dx=.5*(b.maxX-b.minX),dz=.5*(b.maxZ-b.minZ);
     const marginX=r*(Math.abs(ca)*dx+Math.abs(sa)*dz+1.42);
     const marginY=r*((Math.abs(sa)*dx+Math.abs(ca)*dz+1.42)*st+1.52*ct);
     if(q[0]<-marginX||q[0]>vw+marginX||q[1]<-marginY||q[1]>vh+marginY)continue;
     const batch=zoom<.38?smallParcel(b):b;drawn+=batch.n/21;batch.render()
   }
   sea.render();g.enable(g.BLEND);marks.render();standing.render();
   if(replay)g.disable(g.SCISSOR_TEST);
   else if(cache){
     g.activeTexture(g.TEXTURE3);g.bindTexture(g.TEXTURE_2D,plate.tex);
     g.copyTexImage2D(g.TEXTURE_2D,0,g.RGB,0,0,canvas.width,canvas.height,0);
     plate.key=key;plate.time=time
   }
   streams.render()
 }
 function draw(s){
   if(!world.length||!s?.G)return;
   frameData=s;const changed=prep(s);highlight(s,changed);drawUnits(s);
   // Opening a journal, scorecard or research drawer repaints HTML, not the whole globe.
   // Match the compositor's last state; animations still draw each frame and are never skipped.
   const revision=[live,overlay,actorsRevision,dynRevision,canvas.width,canvas.height,cx,cz,zoom,angle,tilt].join('@');
   if(changed||revision!==renderRevision||motion?.active()){
     paint();renderRevision=motion?.active()?null:revision
   }
   scheduleMotion()
 }
 function pick(x,y){
   if(!world.length)return -1;
   let found=-1,closest=Infinity;
   for(const v of world){
     const p=project(v.x,Math.max(0,v.y),v.z);
     if(Math.abs(x-p[0])>r*1.04||Math.abs(y-p[1])>r*1.57)continue;
     const m=zoom<.38&&v.overview&&!v.parcel.lowDirty?v.overview:v.mesh;
     for(let n=0;n<m.length;n+=3){
       const pt=a=>project(a[0],Math.max(0,a[1]),a[2]);
       const a=pt(m[n]),b=pt(m[n+1]),c=pt(m[n+2]);
       let ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],w=ux*vy-vx*uy;
       if(Math.abs(w)<1e-8)continue;
       let h=((x-a[0])*vy-(y-a[1])*vx)/w,j=((y-a[1])*ux-(x-a[0])*uy)/w;
       if(h<-.00001||j<-.00001||h+j>1.00001)continue;
       let depth=a[3]*(1-h-j)+h*b[3]+j*c[3];if(depth<closest){found=v.i;closest=depth}
     }
   }
   return found
 }
 function stats(){return {triangles:triangles+(marks.n+standing.n+streams.n)/21,drawn,builds,parcels:parcels.length,overview:zoom<.38,vboBytes:bytes+parcels.reduce((q,b)=>q+(b.lo?.bytes||0),0)+marks.bytes+standing.bytes+streams.bytes,dynamicBytes:streams.n*4,motion:motion?.info(),software,shadowBytes:textureSize**2*6,canvas:[canvas.width,canvas.height]}}
 // On software rasterizers keep the same meshes, light and picking; animate on input only.
 const calm=software||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const timer=calm?null:setInterval(()=>{
   if(!document.hidden&&canvas.isConnected&&canvas.clientWidth&&canvas.clientHeight&&
      (typeof inLobby==='undefined'||!inLobby)&&!document.querySelector('dialog[open]'))paint()
 },98);
 function destroy(){if(plate){g.deleteProgram(plate.pass);g.deleteBuffer(plate.buf);g.deleteTexture(plate.tex);plate=null}disposed=true;clearInterval(timer);clearTimeout(alarm);motion?.reset();crewMesh.clear();[...parcels,...parcels.filter(b=>b.lo).map(b=>b.lo),sea,marks,standing,streams].forEach(b=>g.deleteBuffer(b.buf));g.deleteFramebuffer(fb);g.deleteRenderbuffer(rb);[texNoise,texDepth,texAtlas].forEach(t=>g.deleteTexture(t));Object.values(shaders).forEach(shader=>shader&&g.deleteProgram(shader));g.deleteProgram(d)}
 canvas.addEventListener('webglcontextlost',destroy,{once:true});
 return {style,setStyle,setWorld,draw,resize,focus,fit,zoomBy,pan,rotate,pick,screen,resourceScreen,tilt:pitch,state,go,stats,destroy,enqueue,finishMotion,setMotion,moving,unitScreen}
}
root.Terrain3D=Object.freeze({create,supported:!!root.WebGLRenderingContext})
})(window);
