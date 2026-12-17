"use strict";
;const RESEARCH=(()=>{

// GS 规则事实：名称、标准成本、固定前置。场景费用按回合长度和本地经济换算。
// 来源与本地差异见 docs/研究树.md。每行：名称、本地基价、前置、说明、时代、标准价、参考提升。
const stageWords=['远古','古典','中世纪','文艺复兴','工业','现代','原子能','信息','未来'];
const tech={
 mining:["采矿业",6,[],"",0,25,""],
 fields:["灌溉",12,["pottery"],"",0,50,"对一种可耕作的资源完成改良"],
 sailing:["航海术",12,[],"",0,50,""],
 archery:["箭术",12,["animal"],"",0,50,"投石兵击败单位 ×1"],
 wheel:["轮子",18,["mining"],"",0,80,""],
 bastion:["砌砖",18,["mining"],"",0,80,"采石场 ×1"],
 lens:["写作",12,["pottery"],"先选址建成学院，才能在同城兴建图书馆。",0,50,""],
 animal:["畜牧业",6,[],"",0,25,""],
 astrology:["占星术",12,[],"",0,50,"发现自然奇观 ×1"],
 pottery:["制陶术",6,[],"",0,25,""],
 bronze:["铸铜术",18,["mining"],"",0,80,"击败 3 个蛮族单位"],
 hydro:["工程",33,["wheel"],"",1,200,""],
 currency:["货币",20,["lens"],"商业中心与市场分别建设。",1,120,""],
 construction:["建造",33,["bastion","horsebackRiding"],"",1,200,""],
 iron:["炼铁术",20,["bronze"],"",1,120,""],
 horsebackRiding:["骑马",20,["archery"],"",1,120,"牧场 ×1"],
 mathematics:["数学",33,["currency"],"",1,200,""],
 celestialNavigation:["天文导航",20,["sailing","astrology"],"",1,120,"海洋资源改良 ×2"],
 shipbuilding:["造船术",33,["sailing"],"",1,200,""],
 castles:["城堡",51,["construction"],"",2,390,""],
 buttress:["扶壁",39,["shipbuilding","mathematics"],"",2,300,"建成古典时期或更晚的奇观"],
 machinery:["机械",39,["iron","hydro"],"",2,300,""],
 education:["教育",51,["mathematics","apprenticeship"],"拥有学院和图书馆的城市可以建设大学。",2,390,"招募大科学家 ×1"],
 militaryEngineering:["军事工程学",51,["construction"],"",2,390,""],
 stirrups:["马镫",51,["horsebackRiding","apprenticeship"],"",2,390,""],
 apprenticeship:["学徒",39,["currency","horsebackRiding"],"",2,300,""],
 militaryTactics:["战术",39,["mathematics"],"",2,300,"枪兵击败单位 ×1"],
 siegeTactics:["攻城术",80,["castles"],"",3,730,"投石机 ×2"],
 squareRigging:["横帆装置",80,["route"],"",3,730,"火枪手击败单位 ×1"],
 gunpowder:["火药",66,["apprenticeship","stirrups","militaryEngineering"],"",3,600,"兵工厂 ×1"],
 metalCasting:["金属铸造",80,["gunpowder"],"",3,730,"弩手 ×2"],
 massProduction:["批量生产",66,["education","buttress","militaryTactics"],"",3,600,""],
 chart:["天文学",80,["education"],"",3,730,""],
 banking:["银行业",66,["education","stirrups"],"",3,600,""],
 press:["印刷术",66,["machinery"],"",3,600,""],
 route:["制图学",66,["buttress"],"",3,600,""],
 ballistics:["弹道学",93,["metalCasting"],"",4,930,"境内堡垒 ×2（军事工程师）"],
 foundry:["工业化",93,["squareRigging","massProduction"],"",4,930,""],
 economics:["经济",107,["scientificTheory","metalCasting"],"",4,1070,""],
 militaryScience:["军事学",93,["siegeTactics","press"],"",4,930,"骑士击败单位 ×1"],
 scientificTheory:["科学理论",93,["chart","banking"],"",4,930,""],
 rifling:["膛线",107,["ballistics","militaryScience"],"",4,1070,"硝石矿 ×1"],
 sanitation:["卫生设备",107,["scientificTheory"],"",4,1070,"社区 ×2"],
 steamPower:["蒸汽动力",107,["foundry"],"",4,1070,""],
 electricity:["电力",130,["steamPower"],"",5,1370,"私掠船 ×2"],
 flight:["飞行",119,["foundry","scientificTheory"],"",5,1250,"建成工业时代或更晚的奇观"],
 steel:["钢铁",119,["rifling"],"",5,1250,"煤矿与装甲舰各一"],
 chemistry:["化学",130,["sanitation","replaceableParts"],"",5,1370,"完成一份研究协议"],
 refining:["精炼",119,["rifling"],"",5,1250,"燃煤发电厂 ×1"],
 replaceableParts:["零件规格化",119,["economics"],"",5,1250,"战列步兵 ×3"],
 combustion:["内燃机",130,["steel","refining"],"",5,1370,"出土文物 ×1"],
 radio:["无线电",130,["steamPower","flight"],"",5,1370,"国家公园 ×1"],
 computers:["电脑",149,["electricity","radio"],"",6,1660,""],
 advancedBallistics:["高级弹道学",133,["replaceableParts","steel"],"",6,1480,"发电厂 ×2"],
 nuclearFission:["核裂变",149,["advancedBallistics","combinedArms"],"",6,1660,"大科学家或间谍行动"],
 syntheticMaterials:["合成材料",149,["plastics"],"",6,1660,"航空港 ×2"],
 power:["火箭研究",133,["radio","chemistry"],"先建宇航中心，再在同城安排航天项目。",6,1480,"大科学家或间谍行动"],
 combinedArms:["联合作战",133,["steel","combustion"],"",6,1480,"军队或无敌舰队合计 3 支"],
 plastics:["塑料",133,["combustion"],"",6,1480,"油井 ×1"],
 advancedFlight:["现代航空",133,["radio"],"",6,1480,"双翼机 ×2"],
 composites:["复合材料",157,["syntheticMaterials"],"",7,1850,"坦克 ×3"],
 nuclearFusion:["核聚变",183,["lasers"],"",7,2155,"核电站 ×1"],
 robotics:["机器人技术",183,["computers","satellites","guidanceSystems","lasers"],"",7,2155,""],
 lasers:["激光",157,["nuclearFission"],"",7,1850,"无人机 ×2"],
 nanotech:["纳米技术",183,["composites"],"",7,2155,"铝矿 ×1"],
 satellites:["卫星",157,["advancedFlight","power"],"",7,1850,"广播中心 ×2"],
 stealthTechnology:["隐形技术",157,["syntheticMaterials"],"",7,1850,"大科学家或间谍行动"],
 telecommunications:["远程通信",157,["computers"],"",7,1850,"大科学家或间谍行动"],
 guidanceSystems:["制导系统",157,["power","advancedBallistics"],"",7,1850,"击落战斗机 ×1"],
 advancedPowerCells:["高级能量电池",176,[],"",8,2200,"间谍行动"],
 advancedAi:["高级人工智能",176,[],"",8,2200,"间谍行动"],
 seasteads:["海洋家园",176,[],"",8,2200,"间谍行动"],
 cybernetics:["控制论",176,[],"",8,2200,"间谍行动"],
 offworldMission:["外星任务",200,[],"",8,2500,"间谍行动"],
 futureTech:["未来科技",208,[],"",8,2600,""],
 predictiveSystems:["预报系统",176,[],"",8,2200,"间谍行动"],
 smartMaterials:["智能材料",176,[],"推进系外行星探索所需的科技。",8,2200,"间谍行动"],
};
const civic={
 empire:["帝国初期",16,["trade"],"",0,70,""],
 trade:["对外贸易",9,["law"],"允许训练商人，解锁贸易。",0,40,"发现另一块大陆"],
 law:["法典",5,[],"完成后，前往政策界面装配首批政策卡。",0,20,""],
 labor:["国家劳动力",16,["work"],"",0,70,""],
 work:["技艺",9,["law"],"",0,40,""],
 militaryTradition:["军事传统",12,["work"],"",0,50,"清除蛮族哨站 ×1"],
 mysticism:["神秘主义",12,["trade"],"",0,50,"创建万神殿"],
 defensiveTactics:["防御战术",26,["gamesRecreation","politics"],"",1,175,"遭到宣战"],
 militaryTraining:["军事训练",18,["militaryTradition","gamesRecreation"],"通过市政树推进军事制度。",1,120,""],
 recordedHistory:["历史记录",26,["politics","drama"],"",1,175,""],
 theology:["神学",18,["drama","mysticism"],"",1,120,"创立宗教"],
 drama:["戏剧和诗歌",16,["empire"],"剧院广场需要城市的特色区域名额。",1,110,""],
 gamesRecreation:["游戏和娱乐",16,["labor"],"",1,110,""],
 politics:["政治哲学",16,["labor","empire"],"可在政体界面选择早期政体，再按槽位配置政策。",1,110,"结识 3 个城邦"],
 feudalism:["封建主义",32,["defensiveTactics"],"",2,300,""],
 guilds:["公会",44,["feudalism","civilService"],"",2,420,""],
 mercenaries:["雇佣兵",36,["militaryTraining","feudalism"],"",2,340,""],
 navalTradition:["海军传统",23,["defensiveTactics"],"",2,220,"四段帆船击败单位 ×1"],
 divineRight:["王权神授",36,["civilService","theology"],"",2,340,"寺庙 ×2"],
 civilService:["行政部门",32,["defensiveTactics","recordedHistory"],"",2,300,""],
 medievalFaires:["中世纪集市",44,["feudalism"],"",2,420,""],
 reformedChurch:["归正会",37,["guilds","divineRight"],"",3,440,"六座城市信仰所创宗教"],
 enlightenment:["启蒙运动",61,["humanities","diplomaticService"],"",3,720,"招募伟人 ×3"],
 humanities:["人文主义",51,["medievalFaires","guilds"],"",3,600,"招募大艺术家 ×1"],
 exploration:["探索",37,["mercenaries","medievalFaires"],"",3,440,"轻快帆船 ×2"],
 diplomaticService:["外交部门",51,["guilds"],"",3,600,"与另一文明结盟"],
 mercantilism:["重商主义",61,["humanities"],"",3,720,"招募大商人 ×1"],
 urbanization:["城市化",91,["civilEngineering","nationalism"],"",4,1210,"单城 15 人口（本局人口上限 13）"],
 operaBallet:["歌剧和芭蕾",60,["enlightenment"],"",4,800,""],
 scorchedEarth:["焦土策略",91,["nationalism"],"",4,1210,"野战加农炮 ×2"],
 nationalism:["民族主义",76,["enlightenment"],"",4,1010,"使用战争借口"],
 civilEngineering:["土木工程",76,["mercantilism"],"",4,1010,""],
 colonialism:["殖民主义",60,["mercantilism"],"",4,800,""],
 naturalHistory:["自然历史",79,["colonialism"],"",4,1050,"考古博物馆 ×1"],
 conservation:["保护地球",108,["naturalHistory"],"",5,1540,"惊艳魅力社区 ×1"],
 massMedia:["大众媒体",108,["naturalHistory","urbanization"],"",5,1540,""],
 mobilization:["动员",108,["urbanization","scorchedEarth"],"",5,1540,"军团 ×3"],
 nuclearProgram:["核计划",120,["ideology"],"",5,1715,""],
 totalitarianism:["极权主义",115,["ideology"],"",5,1640,"军事院校 ×3"],
 classStruggle:["阶级斗争",115,["ideology"],"",5,1640,""],
 suffrage:["选举权",115,["ideology"],"",5,1640,"下水道 ×4"],
 ideology:["意识形态",115,["massMedia","mobilization"],"",5,1640,""],
 capitalism:["资本主义",111,["massMedia"],"",5,1580,""],
 rapidDeployment:["紧急部署",157,["coldWar"],"",6,2415,"在外洲修建航空港或飞机跑道"],
 coldWar:["冷战",142,["ideology"],"",6,2185,""],
 spaceRace:["太空竞赛",157,["coldWar"],"",6,2415,""],
 culturalHeritage:["文化遗产",127,["conservation"],"",6,1955,"拥有已主题化的建筑"],
 professionalSports:["职业体育",142,["ideology"],"",6,2185,"娱乐设施 ×2"],
 digitalDemocracy:["分散式主权",180,["exchange","socialMedia"],"",7,3000,"摇滚乐队 ×1"],
 environmentalism:["环境保护主义",173,["culturalHeritage","rapidDeployment"],"",7,2880,"太阳能农场 ×2"],
 nearFutureGovernance:["近未来治理",186,["environmentalism","exchange"],"",7,3100,""],
 exchange:["全球化",173,["rapidDeployment","spaceRace"],"",7,2880,"机场 ×2"],
 socialMedia:["社交媒体",173,["spaceRace","professionalSports"],"",7,2880,""],
 corporateLibertarianism:["政治冒险",180,["exchange","socialMedia"],"",7,3000,"铀矿 ×1"],
 syntheticTechnocracy:["最优化命令",180,["exchange","socialMedia"],"",7,3000,""],
 exodusImperative:["必要性远征",176,[],"",8,3200,""],
 smartPowerDoctrine:["巧实力主义",176,[],"",8,3200,""],
 globalWarmingMitigation:["全球变暖减缓学",176,[],"",8,3200,""],
 futureCivic:["未来市政",192,["exchange","socialMedia"],"",8,3500,""],
 culturalHegemony:["文化霸权",176,[],"",8,3200,""],
 informationWarfare:["信息战",176,[],"",8,3200,""],
};
const gates={
 upholy1:{tech:"astrology"},upholy2:{civic:"theology"},
 upentertainment1:{civic:"gamesRecreation"},upentertainment2:{civic:"naturalHistory"},
 upwaterpark1:{civic:"naturalHistory"},upwaterpark2:{civic:"naturalHistory"},
 uppreserve1:{civic:"mysticism"},uppreserve2:{civic:"conservation"},
 upaerodrome1:{tech:"flight"},upaerodrome2:{tech:"advancedFlight"},
 stable:{tech:"horsebackRiding"},artifactMuseum:{civic:"humanities"},
 broadcast:{tech:"radio",zone:"theatre",tier:2},militaryAcademy:{tech:"militaryScience",zone:"camp",tier:2},
 stadium:{civic:"professionalSports",zone:"entertainment",tier:2},aquaticsCenter:{civic:"professionalSports",zone:"waterpark",tier:2},
 foodMarket:{tech:"replaceableParts",zone:"neighborhood"},shoppingMall:{civic:"capitalism",zone:"neighborhood"},
 sewer:{tech:"sanitation"},seaport:{tech:"electricity",zone:"harbor",tier:2},
 hydroDam:{tech:"electricity",zone:"dam"}, coalPlant:{tech:"foundry",zone:"forge",tier:1},convertCoal:{tech:"foundry",zone:"forge",tier:1},
 oilPlant:{tech:"electricity",zone:"forge",tier:1},convertOil:{tech:"electricity",zone:"forge",tier:1},
 nuclearPlant:{tech:"nuclearFission",zone:"forge",tier:1},convertNuclear:{tech:"nuclearFission",zone:"forge",tier:1},
 water:{tech:"pottery"},commercial:{tech:"currency"},entertainment:{civic:"gamesRecreation"},
 upcommercial1:{tech:"banking",building:"market"},upcommercial2:{tech:"economics"},
 farm:{},shop:{tech:"apprenticeship",zone:"forge"},school:{tech:"lens",zone:"college"},
 market:{tech:"currency",zone:"commercial"},wall:{tech:"bastion"},observ:{tech:"wheel"},
 preserve:{civic:"mysticism"},neighborhood:{civic:"urbanization"},aerodrome:{tech:"flight"},
 holy:{tech:"astrology"},plaza:{civic:"labor"},waterpark:{civic:"naturalHistory"},
 college:{tech:"lens"},forge:{tech:"apprenticeship"},harbor:{tech:"celestialNavigation"},camp:{tech:"bronze"},orchard:{tech:"hydro"},dam:{tech:"buttress"},canal:{tech:"steamPower"},
 theatre:{civic:"drama"},bow:{tech:"archery"},spear:{tech:"bronze"},heavy:{tech:"iron"},horse:{tech:"horsebackRiding"},
 siege:{tech:"hydro"},galley:{tech:"sailing",terrain:"coast"},caravan:{civic:"trade"},
 upcollege1:{tech:"education",building:"school"},upcollege2:{tech:"chemistry"},upforge1:{tech:"foundry",building:"shop"},
 upharbor1:{tech:"celestialNavigation"},upharbor2:{tech:"massProduction"},uptheatre1:{civic:"drama"},uptheatre2:{civic:"humanities"},
 upcamp1:{tech:"bronze"},upcamp2:{tech:"militaryEngineering"},
 spaceport:{tech:"power"},satelliteLaunch:{tech:"power",zone:"spaceport"},moonLanding:{tech:"satellites",zone:"spaceport"},
 marsColony:{tech:"nanotech",zone:"spaceport"},exoplanet:{tech:"smartMaterials",zone:"spaceport"},
 wWeir:{tech:"fields"},wQuay:{tech:"celestialNavigation"},wOrbit:{tech:"scientificTheory"},wLyre:{tech:"bastion"}
};
const cards=Policy.gates,governments=Policy.governments;
for(const [k,v] of Object.entries(tech))TECH[k]=[v[0],v[1],v[2],v[3]];
for(const [q,meta] of Object.entries(gates)){
 if(Object.hasOwn(ITEMS,q))ITEMS[q][2]=meta.tech||null;
 if(typeof Wonders!=="undefined"&&Wonders.defs?.[q])Wonders.defs[q].tech=meta.tech||null;
}
const toKind=k=>k==="civic"?civic:k==="tech"?TECH:null;
const owns=(o,k)=>typeof k==="string"&&o&&Object.hasOwn(o,k);
const progress=(p,k)=>k==="tech"?p.tech:p.civic;
const targetKey=k=>k==="tech"?"target":"civicTarget";
const bankKey=k=>k==="tech"?"rp":"cp";
const learned=(f,k,t)=>!!G?.ps?.[f]&&!!progress(G.ps[f],k)?.includes(t);
const available=(f,k,t)=>owns(toKind(k),t)&&!!G?.ps?.[f]&&!learned(f,k,t)&&toKind(k)[t][2].every(pre=>learned(f,k,pre));
const gateData=q=>gates[q]||{tech:ITEMS[q]?.[2]};
const title=(k,t)=>toKind(k)?.[t]?.[0]||"";
const boostWord=k=>k==="tech"?"尤里卡":"鼓舞";
function init(s){
 for(const p of s.ps){
  p.tech=[];p.target="";p.rp=0;p.civic=[];p.civicTarget="";p.cp=0;
  p.plans={tech:"",civic:""};p.researchProgress={tech:{},civic:{}};p.inspired={tech:[],civic:[]};p.researchEvents={contact:0,delivery:0,victory:0};
  p.civicGovernment="council";p.govLock=0;p.pol=[];p.faith=0;
 }
 return s
}
const contactCount=p=>p.researchEvents.contact.toString(2).replaceAll("0","").length;
const districts=(f,k)=>towns(f).filter(c=>c.ds.some(d=>d.k===k)).length;
const buildings=(f,k)=>towns(f).filter(c=>done(c,k)).length;
const coast=i=>adj[i]?.some(j=>G.map[j].type==="sea");
// 未来时代按局取样；每层只从已排好的上一层或信息时代选前置。规则形状为本地实现，非官方随机算法。
function configureFuture(seed){
 const rand=rng((seed>>>0)^0xb1964107);
 const shuffled=a=>{for(let i=a.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const link=(data,t,parents)=>{data[t][2]=parents;if(data===tech)TECH[t][2]=parents};
 const ends=shuffled(["telecommunications","stealthTechnology","robotics","nanotech","nuclearFusion"]);
 const [a,b,c,d,e,h]=shuffled(["advancedPowerCells","advancedAi","seasteads","cybernetics","predictiveSystems","smartMaterials"]);
 link(tech,a,[ends[0],ends[1]]);link(tech,b,[ends[2]]);link(tech,c,[ends[3],ends[4]]);
 link(tech,d,[a]);link(tech,e,[a,b]);link(tech,h,[b,c]);
 link(tech,"offworldMission",[e,h]);link(tech,"futureTech",["offworldMission",d]);
 const [i,j,k,l,m]=shuffled(["exodusImperative","smartPowerDoctrine","globalWarmingMitigation","culturalHegemony","informationWarfare"]);
 link(civic,i,["nearFutureGovernance"]);link(civic,j,["exchange","socialMedia"]);link(civic,k,[i]);link(civic,l,[i,j]);link(civic,m,[j]);
 link(civic,"futureCivic",["exchange","socialMedia",k,l,m]);
}
function eraBand(f){
 const p=G?.ps?.[f];return p?Math.max(0,...p.tech.map(a=>tech[a]?.[4]||0),...(p.civic||[]).map(a=>civic[a]?.[4]||0)):0
}
const improveTech=Object.fromEntries(Object.keys(IMP).map(id=>[id,Resource14.impTech(id)]));
const improved14=(f,k)=>towns(f).some(c=>c.land.some(i=>Resource14.known(i,f)===k&&G.map[i].imp===Resource14.defs[k].imp));
const reveal14=t=>Resource14.ids("strategic").find(k=>Resource14.defs[k].tech===t);
function announceResource14(f,t){
 const k=reveal14(t);
 if(f||!k)return;
 const n=G.map.reduce((count,_,i)=>count+(Resource14.visible(i)===k),0);
 const name=GOODS[k];
 note("现可识别"+name+(n?" · 已探索范围有 "+n+" 处，点左下「资源与村庄」定位。":" · 已探索范围暂未发现。"));
}
const totalImp=(f,key)=>towns(f).flatMap(c=>c.land).filter(i=>G.map[i].imp===key).length;
const nDistrict=(f,key,n=1)=>towns(f).filter(c=>c.ds.some(d=>d.k===key&&d.tier>=n)).length;
const kinds=f=>new Set(towns(f).flatMap(c=>c.ds).filter(d=>specialty(d.k)).map(d=>d.k)).size;
const baseSlots=f=>governments[G.ps[f].civicGovernment]?.[2]||0;
const hasWonderSince=(f,stage)=>towns(f).some(c=>c.wonders?.some(w=>Wonders.defs[w.k].stage>=stage));
const boost={
 tech:{
  fields:["在小麦、大米或玉米地块修建农场",f=>["wheat","rice","maize"].some(k=>improved14(f,k))],
  horsebackRiding:["建成牧场",f=>totalImp(f,"pasture")>0],
  celestialNavigation:["在两处海洋资源上建造渔船",f=>totalImp(f,"fishery")>=2],
  rifling:["在硝石上建成矿山",f=>improved14(f,"niter")],
  plastics:["在石油上建成油井",f=>improved14(f,"oil")],
  nanotech:["在铝矿上建成矿山",f=>improved14(f,"aluminum")],
  sailing:["在海岸边建城",f=>towns(f).some(c=>coast(c.i))],
  lens:["首次遇见其他文明",(_,p)=>contactCount(p)>0],
  bastion:["建成一座采石场",f=>totalImp(f,"quarry")>0],
  wheel:["在资源地块建矿山",f=>towns(f).some(c=>c.land.some(i=>["mine","saltern"].includes(G.map[i].imp)&&Resource14.known(i,f)))],
  hydro:["建成远古城墙",f=>buildings(f,"wall")>0],
  currency:["开通一条贸易路线",f=>routeNum(f)>0],
  construction:["建造水磨",f=>buildings(f,"observ")>0],
  iron:["在铁矿上建成矿山",f=>towns(f).some(c=>c.land.some(i=>G.map[i].imp==="mine"&&Resource14.known(i,f)==="iron"))],
  mathematics:["建成三种不同的特色区域",f=>kinds(f)>=3],
  shipbuilding:["拥有两艘桨帆船",f=>army(f).filter(u=>u.type==="galley"&&!u.grade).length>=2],
  buttress:["建成古典时期或更晚的奇观",f=>hasWonderSince(f,1)],
  flight:["建成工业时代或更晚的奇观",f=>hasWonderSince(f,4)],
  gunpowder:["建成"+ITEMS.upcamp2[0],f=>nDistrict(f,"camp",2)>0],
  castles:["采用至少六个固定槽位的政体",f=>baseSlots(f)>=6],
  metalCasting:["拥有两名"+ARMY_GRADE.bow[0],f=>army(f).filter(u=>u.type==="bow"&&u.grade).length>=2],
  siegeTactics:["拥有两台"+ARMY_GRADE.siege[0],f=>army(f).filter(u=>u.type==="siege"&&u.grade).length>=2],
  militaryTactics:["用枪兵击败一支部队",()=>false], // 由战斗结算直接判定，不能从现存单位推断。
  machinery:["同时拥有三名弓箭手",f=>army(f).filter(u=>u.type==="bow"&&!u.grade).length>=3],
  militaryEngineering:["建成水渠",f=>districts(f,"orchard")>0],
  stirrups:["完成封建主义",f=>learned(f,"civic","feudalism")],
  apprenticeship:["建成三座矿山",f=>totalImp(f,"mine")+totalImp(f,"saltern")>=3],
  massProduction:["建成伐木场",f=>totalImp(f,"mill")>0],
  chart:["在邻接山脉的学院建成大学",f=>towns(f).some(c=>c.ds.some(d=>d.k==="college"&&d.tier>=1&&adj[d.i].some(i=>["crystal","mountain"].includes(G.map[i].type))))],
  banking:["完成公会",f=>learned(f,"civic","guilds")],
  press:["拥有两所大学",f=>nDistrict(f,"college")>=2],
  route:["建成两个港口",f=>districts(f,"harbor")>=2],
  foundry:["拥有两座工作坊",f=>buildings(f,"shop")>=2],
  economics:["拥有两家银行",f=>nDistrict(f,"commercial")>=2],
  scientificTheory:["完成启蒙运动",f=>learned(f,"civic","enlightenment")],
  steamPower:["建成两座造船厂",f=>nDistrict(f,"harbor",2)>=2],
  advancedBallistics:["建成两座工业区发电厂",f=>towns(f).filter(c=>Buildings12.currentPlant(c)).length>=2],
  nuclearFusion:["建成一座核电站",f=>buildings(f,"nuclearPlant")>0],
  refining:["建成一座燃煤发电厂",f=>buildings(f,"coalPlant")>0],
  satellites:["建成两座广播中心",f=>buildings(f,"broadcast")>=2],
  sanitation:["建成两个社区",f=>districts(f,"neighborhood")>=2],
  syntheticMaterials:["建成两座航空港",f=>districts(f,"aerodrome")>=2],
  computers:["采用至少八个固定槽位的政体",f=>baseSlots(f)>=8],
  robotics:["完成全球化",f=>learned(f,"civic","exchange")]
 },
 civic:{
  corporateLibertarianism:["在铀矿上建成矿山",f=>improved14(f,"uranium")],
  work:["完成三处地块改良",f=>towns(f).flatMap(c=>c.land).filter(i=>G.map[i].imp).length>=3],
  labor:["建成一个特色区域",f=>kinds(f)>0],
  empire:["各城总人口达到六",f=>towns(f).reduce((a,c)=>a+c.pop,0)>=6],
  drama:["完成一座奇观",f=>towns(f).some(c=>c.wonders?.length)],
  medievalFaires:["维持四条贸易路线",f=>routeNum(f)>=4],
  gamesRecreation:["掌握建造",f=>has(f,"construction")],
  operaBallet:["建成艺术博物馆",f=>towns(f).some(c=>Buildings12.hasBuilding(c,"uptheatre2"))],
  suffrage:["建成四座下水道",f=>buildings(f,"sewer")>=4],
  totalitarianism:["建成三座军事学院",f=>buildings(f,"militaryAcademy")>=3],
  exchange:["建成两座机场",f=>nDistrict(f,"aerodrome",2)>=2],
  militaryTraining:["建成军营",f=>districts(f,"camp")>0],
  recordedHistory:["建成两个学院",f=>districts(f,"college")>=2],
  exploration:["拥有两艘"+ARMY_GRADE.galley[0],f=>army(f).filter(u=>u.type==="galley"&&u.grade).length>=2],
  feudalism:["建成六座农场",f=>totalImp(f,"farm")>=6],
  guilds:["建成两座市场",f=>buildings(f,"market")>=2],
  mercenaries:["拥有八支陆地战斗单位",f=>army(f).filter(u=>u.type!=="galley"&&!civilian(u)).length>=8],
  civilService:["一座城市人口达到十",f=>towns(f).some(c=>c.pop>=10)],
  civilEngineering:["建成七种不同特色区域",f=>kinds(f)>=7],
  colonialism:["掌握天文学",f=>has(f,"chart")],
  massMedia:["掌握无线电",f=>has(f,"radio")],
  nuclearProgram:["建成研究实验室",f=>nDistrict(f,"college",2)>=1],
  classStruggle:["建成三座工厂",f=>nDistrict(f,"forge")>=3],
  capitalism:["建成两座证券交易所",f=>nDistrict(f,"commercial",2)>=2],
  coldWar:["掌握核裂变",f=>has(f,"nuclearFission")],
  spaceRace:["建成宇航中心",f=>districts(f,"spaceport")>0],
  nearFutureGovernance:["采用至少十个固定槽位的政体",f=>baseSlots(f)>=10],
  socialMedia:["掌握远程通信",f=>has(f,"telecommunications")],
  syntheticTechnocracy:["掌握机器人技术",f=>has(f,"robotics")]
 }
};

configureFuture(0);
const defect=(kind,key,text)=>({kind,key,text});
const researchGate=(f,k,t)=>t&&!learned(f,k,t)?defect(k,t,"需完成「"+title(k,t)+"」"):null;
function requirements(c,q,{current=false,preview=false}={}){
 if(!c||!owns(ITEMS,q)||!G?.ps?.[c.f])return [defect("invalid","","无效项目")];
 if(q==="trade")return [];
 if(G.end&&!preview)return [defect("end","","本局已结束")];
 const f=c.f,p=G.ps[f],m=gateData(q),up=upgrades[q],wd=Wonders.defs?.[q],out=[];
 for(const kind of ["tech","civic"]){const blocked=researchGate(f,kind,m[kind]);if(blocked)out.push(blocked)}
 const name=k=>CIV.name(f,k);
 if(m.zone&&!c.ds.some(d=>d.k===m.zone))out.push(defect("district",m.zone,"本城须先建「"+name(m.zone)+"」"));
 if(m.tier&&zoneTier(c.ds,m.zone)<m.tier){
   const needed="up"+m.zone+m.tier;
   out.push(defect("building",needed,"本城须先建「"+(q==="broadcast"?"艺术或考古博物馆":name(needed))+"」"))
 }
 const plant=Buildings12.currentPlant(c),to=Buildings12.conversions[q];
 if(to&&(!plant||to===plant))out.push(defect("building",to,"本城需有不同类型的发电厂"));
 for(const other of Buildings12.conflicts(q))if((!to&&Buildings12.hasBuilding(c,other))||c.queue?.includes(other))
   out.push(defect("city",other,"与「"+name(other)+"」互斥"));
 if(m.building&&!done(c,m.building))out.push(defect("building",m.building,"本城须先建「"+name(m.building)+"」"));
 if(up){
  const level=c.ds.find(d=>d.k===up.k)?.tier;
  const before=up.level===2?"up"+up.k+"1":up.k;
  if((level??-1)<up.level-1)out.push(defect(up.level===1?"district":"building",before,"本城须先建「"+(before==="upcamp1"?"兵营或马厩":name(before))+"」"));
  if((level??-1)>=up.level)out.push(defect("complete",q,"本城区划已完成这一级"));
 }
 if(zoned(q)){const why=zoneExclusion(G,c,q);if(why)out.push(defect("city","",why))}
 if(zoned(q)&&c.ds.some(d=>d.k===q)||!up&&!zoned(q)&&!ITEMS[q][4]&&done(c,q))out.push(defect("complete",q,"本城已建成"));
 if(!current&&zoned(q)&&specialty(q)&&typeof usedZones==="function"&&usedZones(c)>=capZ(c)&&c.q!==q&&!c.queue.includes(q)){
  const pop=nextZonePop(c);
  out.push(defect("population",String(pop),pop>13?"专业区名额已满":"需 "+pop+" 人口或取消已安排的专业区"));
 }
 if(wd){
  if(wd.stage&&era(f)<wd.stage)out.push(defect("era",String(wd.stage),"需进入"+ERAS[wd.stage][0]));
  if(c.pop<wd.pop)out.push(defect("population",String(wd.pop),"需 "+wd.pop+" 人口"));
 }
 if(m.terrain==="coast"&&!coast(c.i))out.push(defect("terrain","coast","本城市中心须邻海"));
 if(SpaceFlight.is(q)){const why=SpaceFlight.reason(c,q);if(why)out.push(why)}
 return out
}
const reason=(c,q,opts)=>requirements(c,q,opts)[0]||null;
const policyGate=(f,k)=>{
 if(!owns(cards,k))return defect("invalid",k,"未知政策");
 const p=G.ps[f],out=Policy.obsolete(p,k),req=Policy.entries[k][5];
 if(out)return defect("obsolete",out,"已被「"+title("civic",out)+"」淘汰");
 return researchGate(f,"civic",cards[k])||(req&&p.civicGovernment!==req?defect("government",req,"需要"+governments[req][0]):null)
};
const improvementReason=(f,k)=>researchGate(f,"tech",improveTech[k]);
const tradeUnlocked=f=>learned(f,"civic","trade");
const slots=f=>Policy.mask(f).length;
const govName=f=>governments[G.ps[f].civicGovernment]?.[0]||governments.council[0];
function setGovernment(f,k){
 const p=G.ps[f],g=governments[k];
 if(G.end||!p||!towns(f).length||!owns(governments,k)||p.civicGovernment===k||p.govLock>G.turn||g[1]&&!learned(f,"civic",g[1]))return false;
 const fee=Policy.cost(f);
 if(p.gold<fee)return false;
 p.gold-=fee;p.civicGovernment=k;p.govLock=G.turn+1;p.reform=G.turn;Policy.prune(f);survey(f);
 if(!f)note("改用"+g[0]+"。请检查政策槽。");
 return true
}
const govYields=Policy.govYields;
function basePrice(k,t,s=G){return k==="tech"?TECH[t][1]:Math.round(civic[t][1]*(s.speed==="epic"?1.9:1))}
const boostPct=f=>G.ps[f].civ==="china"?50:40;
const discount=(f,k,t)=>Math.max(1,Math.round(basePrice(k,t)*(100-boostPct(f))/100));
function cost(f,k,t){if(!owns(toKind(k),t))return 0;const b=basePrice(k,t);return G.ps[f]?.inspired?.[k].includes(t)?discount(f,k,t):b}
function creditRate(f,k,n){return k==="tech"?Math.max(1,Math.round(n*skill(f))):Math.max(0,Math.floor(n))}

// Boosts are recorded by the rules, not by the toast queue. The ledger reads the
// save's two ordered arrays; reopening the game must never award a boost twice.
function boostState(k,t){
 if(G.ps[0].inspired[k].includes(t))return "earned";
 if(!boost[k][t])return tableFor(k)[t][6]?"reference":"none";
 return learned(0,k,t)?"missed":"eligible"
}
const states={earned:"已触发",eligible:"可触发",missed:"已完成，未触发",reference:"仅供参考",none:"无提升条件"};
function reasonText(k,t){
 const key=({iron:"iron",rifling:"niter",steel:"coal",refining:"coal",plastics:"oil",nanotech:"aluminum",corporateLibertarianism:"uranium"})[t];
 if(key&&!learned(0,"tech",Resource14.defs[key].tech))return "需先研究「"+title("tech",Resource14.defs[key].tech)+"」，才能识别所需的战略资源。";
 return localText(boost[k][t]?.[0]||tableFor(k)[t][6]||"")
}
function boostValue(k,t){
 const was=basePrice(k,t),now=discount(0,k,t);
 return was+" → "+now+" "+poolText[k]+" · 节省 "+(was-now)
}
function boostDetail(k,t){
 const st=boostState(k,t),why=reasonText(k,t);
 const sub=st==="reference"?"本版尚未开放这个触发条件。":
  st==="none"?"此项研究没有可用的提升。":st==="missed"?"研究已经完成，不能追溯减免。":
  boostValue(k,t)+" · "+boostPct(0)+"% 取整，仅一次";
 return '<div class="rx-boost" data-boost-state="'+st+'" data-boost-id="'+t+'"><b>'+
   (st==="earned"?"✦ ":"")+boostWord(k)+' · '+states[st]+'</b>'+(why?'<div>'+safe(why)+'</div>':'')+
   '<small>'+sub+'</small></div>'
}
function boostLink(k,compact=false){
 const received=G.ps[0].inspired[k],recent=received.at(-1),focus=G.ps[0][targetKey(k)];
 const sample=focus&&boostState(k,focus)==="eligible"?focus:k==="tech"?
  ["sailing","lens","bastion","currency"].find(t=>boostState(k,t)==="eligible"):
  ["work","empire","labor","drama"].find(t=>boostState(k,t)==="eligible");
 const hint=recent?"最近："+title(k,recent):sample?reasonText(k,sample):"查看条件";
 const caption="✦ "+boostWord(k)+" "+received.length;
 return '<button type="button" data-act="boosts:'+k+'" class="rx-boost-link" title="'+
   safe(caption+" · "+hint+" · 查看触发条件与记录")+'"><b>'+caption+
   '</b>'+(compact?"":'<span>'+safe(hint)+'</span>')+' ›</button>'
}
function boostLedger(k,filter=""){
 watch?.disconnect();
 const p=G.ps[0],ids=Object.keys(tableFor(k)),earned=p.inspired[k].slice().reverse();
 const groups={earned,eligible:[],missed:[],reference:[],none:[]};
 for(const id of ids){
  const state=boostState(k,id);
  if(state!=="earned")groups[state].push(id);
 }
 const view=owns(groups,filter)&&groups[filter].length?filter:earned.length?"earned":"eligible";
 const list=groups[view]||[],kind=k==="tech"?"尤里卡":"鼓舞";
 const tabs=tabKinds.map(a=>button("boosts:"+a,boostWord(a)+" · "+p.inspired[a].length,k===a?"primary":"")).join("");
 const choices=Object.entries(groups).filter(([,v])=>v.length).map(([id,arr])=>button("boosts:"+k+":"+id,states[id]+" · "+arr.length,view===id?"primary":"")).join("");
 const body=list.map(t=>{
   const why=reasonText(k,t),state=boostState(k,t),label=state==="earned"&&learned(0,k,t)?"已触发 · 已完成":states[state];
   const value=state==="earned"||state==="eligible"?boostValue(k,t):state==="reference"?"本版不生效":state==="missed"?"不能追溯减免":"";
   return '<button type="button" class="rx-boost-entry" data-boost-id="'+t+'" data-boost-state="'+state+'" data-act="tree:'+k+':'+t+'"><span class="line"><strong>'+safe(title(k,t))+' ›</strong><small>'+label+'</small></span>'+
    (why?'<span>'+safe(why)+'</span>':'')+(value?'<b>'+value+'</b>':'')+'</button>'
 }).join("");
 show(kind+' · 触发条件与记录','<div class="rx-sheet rx-'+k+' rx-boosts"><nav>'+tabs+button("tree:"+k,tabText[k]+" ›")+'</nav>'+
  '<p>在研究完成前达成条件，即使尚未解锁也能提前获得 '+boostPct(0)+
  '% 的一次性费用减免，按整数结算。点击条目可定位到研究树。</p><nav>'+choices+'</nav>'+
  (view==="earned"?'<p>最新触发的排在前面，完成研究后仍保留记录。</p>':'')+
  '<div class="rx-boost-list">'+body+'</div></div>')
}
// A per-game transient queue avoids overwriting first-contact notices or
// successive boosts. A modal pauses the timer rather than consuming the event.
const boostQueue={owner:null,pending:[],timer:0,el:null};
function showNextBoost(){
 const q=boostQueue;
 if(q.timer||q.el||!q.pending.length)return;
 if(q.owner!==G||inLobby){q.pending=[];return}
 const dialog=document.querySelector("#modal");
 if(dialog?.open||document.hidden){
  q.timer=setTimeout(()=>{q.timer=0;showNextBoost()},350);return
 }
 const [k,t,message]=q.pending.shift(),box=document.createElement("aside");
 const ordinary=document.querySelector("#toast");
 if(ordinary?.textContent===message)ordinary.style.display="none";
 q.el=box;box.className="rx-eureka-toast rx-"+k;box.dataset.boostId=t;box.setAttribute("role","status");
 box.innerHTML='<div><b>✦ '+boostWord(k)+' · '+safe(title(k,t))+'</b><small>'+safe(reasonText(k,t))+
  '</small><strong>'+boostValue(k,t)+'</strong></div><div><button type="button" aria-label="收起" class="rx-eureka-close">×</button>'+
  button("tree:"+k+":"+t,"查看 ›","rx-eureka-view")+'</div>';
 const close=()=>{if(q.el!==box)return;clearTimeout(q.timer);q.timer=0;box.remove();q.el=null;showNextBoost()};
 box.querySelector(".rx-eureka-close").onclick=close;
 box.querySelector(".rx-eureka-view").onclick=()=>setTimeout(close,0);
 const tick=()=>{
  if(q.el!==box)return;
  if(q.owner!==G||inLobby){q.pending=[];close();return}
  if(!dialog?.open&&!document.hidden&&!box.matches(":hover,:focus-within"))remaining-=250;
  if(remaining<=0)close();else q.timer=setTimeout(tick,250)
 };
 let remaining=5500;
 document.querySelector("#chart").append(box);
 q.timer=setTimeout(tick,250)
}
function announceBoost(k,t){
 note(boostWord(k)+"："+title(k,t)+" · "+boostValue(k,t)+" · "+reasonText(k,t));
 if(typeof document==="undefined"||!document.querySelector?.("#chart")||typeof setTimeout!=="function")return;
 const q=boostQueue;
 if(q.owner!==G){q.el?.remove();clearTimeout(q.timer);q.owner=G;q.pending=[];q.timer=0;q.el=null}
 q.pending.push([k,t,G.log[0]?.msg]);
 if(!q.timer&&!q.el)q.timer=setTimeout(()=>{q.timer=0;showNextBoost()},0)
}

function applyBoost(f,k,t,announce=true){
 const p=G.ps[f],record=p.inspired[k];
 if(record.includes(t)||learned(f,k,t))return false;
 record.push(t);
 if(!f&&announce)announceBoost(k,t);
 return true
}
function villageOptions(f,k){
 if(!tabKinds.includes(k))return [];
 const p=G.ps[f];
 return Object.keys(toKind(k)).filter(id=>available(f,k,id)&&!p.inspired[k].includes(id)&&basePrice(k,id)>discount(f,k,id));
}
function villageBoost(f,k,id){
 // The acquisition journal and its own in-map card identify the village as
 // the actual source. Do not show the unrelated normal Eureka condition.
 if(!villageOptions(f,k).includes(id)||!applyBoost(f,k,id,false))return null;
 return {name:title(k,id),saved:basePrice(k,id)-discount(f,k,id)}
}
function markContact(f,other){
 const r=G.ps[f]?.researchEvents;
 if(!r||other!==Number(other)||!Number.isInteger(other)||other===f||other<0||other>=G.ps.length)return false;
 const bit=1<<other;if(r.contact&bit)return false;r.contact|=bit;return true
}
function contacts(f){
 const p=G.ps[f];
 // 玩家接触由 Intel 在真实视野内登记；AI 自身视距不能替玩家开图。
 if(f===0||contactCount(p)>=2)return;
 const t=towns(f),a=army(f),sight=0;
 for(let other=0;other<G.ps.length;other++){
  if(other===0||other===f||p.researchEvents.contact&(1<<other))continue;
  const revealed=[...towns(other),...army(other)].some(o=>t.some(c=>dist(c.i,o.i)<=3)||
   a.some(u=>dist(u.i,o.i)<=(u.type==="scout"?3:2)+sight+CIV.sight(u)));
  if(revealed){markContact(f,other);markContact(other,f)}
 }
}
function survey(f,meet=false){
 if(G.end||!G.ps[f]?.inspired)return;
 if(meet)contacts(f);
 for(const k of ["tech","civic"])for(const [id,[,condition]] of Object.entries(boost[k])){
  if(!learned(f,k,id)&&!G.ps[f].inspired[k].includes(id)&&condition(f,G.ps[f]))applyBoost(f,k,id)
 }
}
function event(f,type,key){
 if(G.end)return false;
 const r=G.ps[f]?.researchEvents;if(!r)return false;
 if(type==="contact"){if(!markContact(f,key))return false;markContact(key,f);survey(key)}
 else if(type==="delivery"||type==="caravan")r.delivery=Math.min(255,r.delivery+1);
 else if(type==="victory"||type==="kill"){
  r.victory=Math.min(255,r.victory+1);
  if(key==="spear")applyBoost(f,"tech","militaryTactics")
 }
 else if(!["improve","settle","build","trade","capture","wonder","attack"].includes(type))return false;
 else if(type==="attack"){contacts(f);return true}
 survey(f);return true
}
function pathOrder(f,k,t){
 const a=[],seen=new Set();
 const walk=id=>{if(!owns(toKind(k),id)||learned(f,k,id)||seen.has(id))return;seen.add(id);toKind(k)[id][2].forEach(walk);a.push(id)};
 walk(t);return a
}
function planTo(f,k,t){
 if(G.end||!owns(toKind(k),t)||beforeCapital(f)||learned(f,k,t))return false;
 const first=pathOrder(f,k,t)[0];
 if(!first||!available(f,k,first))return false;
 const p=G.ps[f];p.plans??={tech:"",civic:""};
 p.plans[k]=t;p[targetKey(k)]=first;
 if(!f)note("研究路线："+title(k,first)+(t!==first?" → "+title(k,t):"")+"。");
 return true
}
function resume(f,k){
 const p=G.ps[f],goal=p.plans?.[k];if(!goal)return;
 const next=pathOrder(f,k,goal)[0];
 if(!next){p.plans[k]="";return}
 p[targetKey(k)]=next
}
function grantRandom(f,n){
 const p=G.ps[f],out=[],rnd=rng(G.seed^(G.turn<<9)^f^0xbb4f23);
 for(let i=0;i<n;i++){
  const ids=Object.keys(tech).filter(id=>available(f,"tech",id));
  if(!ids.length)break;
  const id=ids[Math.floor(rnd()*ids.length)];
  p.tech.push(id);announceResource14(f,id);delete p.researchProgress.tech[id];out.push(tech[id][0]);
  if(p.target===id)p.target="";
  if(p.plans?.tech)resume(f,"tech");
  survey(f)
 }
 return out
}
function start(f,k,t){
 if(G.end||!available(f,k,t)||beforeCapital(f))return false;
 const p=G.ps[f],id=targetKey(k);if(p[id]===t)return false;
 if(p.plans)p.plans[k]="";p[id]=t;
 if(!f)note("开始"+(k==="tech"?"研究科技":"推行市政")+"："+title(k,t)+"。");
 return true
}
function step(f,sci,culture,settling=false){
 if(G.end)return;
 survey(f,true);
 const p=G.ps[f];
 for(const [k,n] of [["tech",sci],["civic",culture]]){
   const b=bankKey(k),tk=targetKey(k),t=p[tk],table=toKind(k);
   if(progress(p,k).length>=Object.keys(table).length)continue;
   const gain=creditRate(f,k,n);
   if(!t||!available(f,k,t)){p[b]+=gain;continue}
   const investment=p.researchProgress[k],paid=(investment[t]||0)+gain+p[b],price=cost(f,k,t);
   p[b]=0;
   if(paid<price){investment[t]=paid;continue}
   delete investment[t];p[b]=paid-price;progress(p,k).push(t);p[tk]="";resume(f,k);
   survey(f);
   if(k==="civic"){p.reform=G.turn+1;if(!settling)Policy.prune(f)}
   if(!f)note((k==="tech"?"掌握科技：":"完成市政：")+title(k,t)+"。");
   else if(Intel.met(f)&&(t==="power"||t==="exchange"))note(getname(f)+"已掌握「"+title(k,t)+"」。");
   if(k==="tech")announceResource14(f,t);
 }
}
const path=(k,t,found=new Set())=>{const row=toKind(k)?.[t];if(row&&!found.has(t)){found.add(t);row[2].forEach(a=>path(k,a,found))}return found};
function ordered(f,k){
 const style=FA[f].style;
 const primary=k==="tech"?
  style==="military"?["mining","bronze","animal","archery","wheel","iron","bastion","hydro","lens","route"]:
  style==="economy"?["pottery","mining","lens","currency","sailing","route","wheel","fields","chart"]:
  style==="expansion"?["mining","pottery","fields","sailing","route","lens","wheel","currency"]:
  ["pottery","lens","mining","wheel","fields","sailing","route","education","chart","press","currency","foundry","power"]:
  style==="culture"?["law","work","drama","labor","humanities","trade","empire","politics","guilds","exchange"]:
  style==="military"?["law","work","theology","trade","labor","empire","politics","mobilization"]:
  ["law","trade","work","labor","empire","politics","drama","guilds","humanities","exchange"];
 const expanded=new Set();
 const walk=t=>{if(!expanded.has(t)){toKind(k)[t][2].forEach(walk);expanded.add(t)}};
 [...primary,...Object.keys(toKind(k))].forEach(walk);
 return [...expanded].filter(t=>available(f,k,t))
}
function ai(f){
 const p=G.ps[f];
 for(const k of ["tech","civic"])if(!p[targetKey(k)]){const t=ordered(f,k)[0];if(t)start(f,k,t)}
 const top=Policy.aiGovernment(f);
 if(top)setGovernment(f,top)
}
function status(f,k){
 const p=G.ps[f],t=p[targetKey(k)],idle=p[bankKey(k)],have=p.researchProgress[k][t]||0,price=cost(f,k,t),sum=total(f);
 const rate=beforeCapital(f)?0:creditRate(f,k,k==="tech"?sum.sci:sum.culture);
 return {target:t,key:t,name:title(k,t),have,idle,cost:price,rate,turns:t&&(rate||have+idle>=price)?Math.max(1,Math.ceil((price-have-idle)/Math.max(1,rate))):null,done:progress(p,k).length,total:Object.keys(toKind(k)).length,options:ordered(f,k),government:govName(f)}
}


function valid(s){
 if(!s||s.version!==14||!Array.isArray(s.ps))return false;
 const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 for(let f=0;f<s.ps.length;f++){
  const p=s.ps[f];if(!p||!p.inspired||!p.researchEvents||!p.researchProgress)return false;
  const e=p.researchEvents;
  if(!int(e.delivery,0,255)||!int(e.victory,0,255)||!int(e.contact,0,(1<<s.ps.length)-1)||e.contact&(1<<f))return false;
  for(const k of ["tech","civic"]){
   const table=toKind(k),arr=progress(p,k),ins=p.inspired[k],t=p[targetKey(k)],map=p.researchProgress[k];
   if(!int(p[bankKey(k)],0,1e7)||!Array.isArray(arr)||arr.length>Object.keys(table).length||new Set(arr).size!==arr.length||
      !Array.isArray(ins)||ins.length>Object.keys(table).length||new Set(ins).size!==ins.length||ins.some(id=>!owns(table,id)))return false;
   if(arr.some((id,i)=>!owns(table,id)||!table[id][2].every(pre=>arr.indexOf(pre)>=0&&arr.indexOf(pre)<i)))return false;
   const pending=id=>owns(table,id)&&!arr.includes(id)&&table[id][2].every(pre=>arr.includes(pre));
   if(!(t===""||pending(t)))return false;
   if(p.plans!=null&&(typeof p.plans!=="object"||Array.isArray(p.plans)||typeof p.plans[k]!=="string"||p.plans[k]&&(!owns(table,p.plans[k])||arr.includes(p.plans[k])||!t||!path(k,p.plans[k]).has(t))))return false;
   if(!map||Array.isArray(map)||typeof map!=="object"||Object.entries(map).some(([node,n])=>!pending(node)||!int(n,0,basePrice(k,node,s)-1)))return false;
  }
  if(!owns(governments,p.civicGovernment)||!int(p.govLock,0,s.turn+5))return false;
  const gov=governments[p.civicGovernment];
  if(gov[1]&&!p.civic.includes(gov[1]))return false;
  if(!Policy.valid(f,s))return false;
  for(const c of s.cities||[])if(c.f===f){
   for(const q of [c.q,...(c.queue||[])]){
    if(q==="trade")continue;
    const g=gateData(q);
    if(g.tech&&!p.tech.includes(g.tech)||g.civic&&!p.civic.includes(g.civic))return false;
   }
  }
 }
 return true
}
// 规则切换后不接收不兼容的模拟状态。
const migrate=()=>null;
const tabText={tech:"科技树",civic:"市政树"};
const poolText={tech:"科技值",civic:"文化值"};
const tabKinds=["tech","civic"];
const tableFor=k=>k==="tech"?tech:civic;
const lineText={tech:"科技",civic:"市政"};
// 同时代内按依赖分列，两轮重心排序减少交叉；所有边都指向右侧。
function layout(k){
 const data=k==="tech"?tech:civic, cols=[],col={}, row={};
 for(const [i,name] of stageWords.entries()){
  const start=cols.length;
  const entries=Object.keys(data).filter(t=>data[t][4]===i);
  const place=t=>{
   if(Object.hasOwn(col,t))return col[t];
   const x=Math.max(start,...data[t][2].map(a=>place(a)+1));
   (cols[x]??={name,i,ids:[]}).ids.push(t);col[t]=x;return x
  };
  entries.forEach(place);
 }
 const levels=Math.max(...cols.map(v=>v.ids.length));
 const place=ids=>ids.forEach((id,n)=>row[id]=((levels/ids.length)*(n+.5)-.5));
 for(const {ids} of cols)place(ids);
 for(let r=0;r<5;r++){
  const reverse=r%2===0;
  for(const {ids} of (reverse?[...cols].reverse():cols)){
   const y=t=>{const values=reverse?following(k,t):data[t][2];return values.length?values.reduce((n,id)=>n+row[id],0)/values.length:row[t]};
   ids.sort((a,b)=>y(a)-y(b));place(ids)
  }
 }
 return {cols,row,levels}
}
const seals={
 pottery:"M7 3h10M8 3q4 5-1 7-6 4 1 11h8q7-7 1-11-5-2-1-7M5 14h14M6 17h12",
 mining:"M4 20 16 5M5 4q10-4 15 12L13 8 5 4M9 19l5-4 6 5H8",
 animal:"M5 21q0-6 4-8L4 6l2-3 5 2 6-2v5l4 5-2 3-5-2v7M13 8h.5M5 8l-2 7",
 sailing:"M12 2v14m0-13 7 10h-7M9 6l-6 7h6ZM2 16h20l-4 4H6Z",
 lens:"M4 20 19 5M5 19 7 9l5-5 8-1-1 8-4 4-5 1M14 20h7",
 fields:"M12 3Q-1 19 12 21 25 19 12 3ZM8 15q0 3 3 3M3 4h4M2 8h3",
 bronze:"M4 5h16l-3 11H7zM12 5V2M6 20h12M9 16v4m6-4v4M7 9h10",
 wheel:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M12 2v7m0 6v7M2 12h7m6 0h7M5 5l5 5m4 4 5 5M5 19l5-5m4-4 5-5",
 archery:"M4 4q16 1 16 16ZM3 21 20 4M14 4h6v6",
 route:"M3 6 9 3l6 3 6-3v15l-6 3-6-3-6 3ZM9 3v6m0 6v3m6-12v6m0 5v4M5 13q2-5 6-2t8-3",
 education:"M3 6q4-3 9 0 5-3 9 0v13q-4-3-9 0-4-3-9 0ZM12 6v13M6 9h3m6 0h3M6 12h3m6 0h3",
 currency:"M15 15a6 6 0 1 1-12 0 6 6 0 0 1 12 0M9 6a6 6 0 1 1 9 8M7 13h4v4H7Z",
 iron:"M5 21 18 8l2-5-5 2L2 18m1-8 10 10M3 17l4 4",
 bastion:"M3 21V4h4v4h3V4h4v4h3V4h4v17ZM10 21v-5a2 2 0 0 1 4 0v5",
 hydro:"M3 14V4h18v10M3 8h18M9 8v6m6-6v6M2 17q2-2 5 0t5 0 5 0 5 0M2 21q2-2 5 0t5 0 5 0 5 0",
 press:"M3 20h18m-16 0V6h14v14M8 13h8v3H8ZM12 13V3M8 3h8M8 10h8",
 chart:"M12 3l2 7 8 2-8 2-2 7-2-7-8-2 8-2ZM4 5h3M5.5 3.5v3M17 19h4m-2-2v4",
 foundry:"M3 21 5 7h3l1 6 6-4v4l6-4v12ZM6 5Q5 3 9 3m2 14h2m3 0h2",
 power:"M8 16Q7 7 12 2q5 5 4 14ZM8 11l-4 5v3l4-3m8-5 4 5v3l-4-3M12 8v2m-1 9 1 3 1-3",
 law:"M6 5h12M12 3v16m-5 2h10M6 5l-4 8h8Zm12 0-4 8h8ZM2 13q4 5 8 0m4-2q4 5 8 0",
 trade:"M3 7h18l-4-4M21 17H3l4 4M8 4 3 7l5 4M16 13l5 4-5 4",
 work:"M4 19 15 8l2 2L6 21ZM4 6l4-4 11 11-4 4ZM15 5l3-2 3 3-2 3",
 labor:"M3 21v-4a5 5 0 0 1 10 0v4M11 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M18 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M15 12q6 0 6 5v4",
 empire:"M5 21V3q4 4 8 1t7 1v10q-4-4-7-1t-8-1M2 21h6",
 drama:"M4 4q8 5 16 0v7q0 7-8 10-8-3-8-10ZM7 10l3 1m4 0 3-1M9 15q3 3 6 0",
 theology:"M12 3v9M8 6h8M3 19h18M6 17v-4l6-4 6 4v4m-9 0v-3m6 3v-3",
 politics:"M2 8h20L12 2ZM3 21h18M5 10v8m5-8v8m4-8v8m5-8v8",
 guilds:"M4 11v10h16V11M3 4h18v5q-2 4-5 0-4 4-8 0-3 4-5 0Zm5 5 1-5m7 5-1-5M9 21v-6h6v6",
 humanities:"M6 22v-5q-7-8 2-13t11 6l3 4h-3v4h-5v4M8 10h4m-2-2v4",
 mobilization:"M4 4q8 2 8-2 0 4 8 2v8q0 6-8 10-8-4-8-10ZM12 7v10m-4-5 4-5 4 5",
 exchange:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 2q-8 10 0 20 8-10 0-20M2 12h20M5 6q7 4 14 0M5 18q7-4 14 0"
};
const seal=t=>`<svg class="rx-seal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${seals[t]||seals.chart}"/></svg>`;
const ownName=q=>CIV.name(0,q);
const localText=text=>{
 const m=CIV.of(0),v=String(text||"").replaceAll("引水区","水渠");
 if(!m?.unique||!ITEMS[m.key])return v;
 return m.key==="college"?v.replace(/(?<!军事)学院/g,m.unique):v.replaceAll(ITEMS[m.key][0],m.unique)
};
const group=q=>Wonders.is(q)?"奇观":zoned(q)?"区划":upgrades[q]?"区划建筑":ITEMS[q][4]?"单位":(SpaceFlight.is(q)||q==="trade")?"工程":"建筑";
const following=(k,t)=>Object.keys(toKind(k)).filter(n=>toKind(k)[n][2].includes(t));
function unlocks(k,t){
 const list=Object.keys(ITEMS).filter(q=>gateData(q)[k]===t).sort((a,b)=>Number(zoned(b))-Number(zoned(a))).map(q=>({q,label:ownName(q),action:"atlas:guide:"+q,kind:group(q)}));
 if(k==="civic"){
   for(const [id,value] of Object.entries(cards))if(value===t)list.push({label:CARDS[id][0],action:"policyFocus:"+id,kind:"政策"});
   for(const [id,value] of Object.entries(governments))if(value[1]===t)list.push({label:value[0],action:"tree:gov",kind:"政体 · "+(value[2]+CIV.slotBonus(0))+" 槽"});
   if(t==="trade")list.push({label:"通商协定",kind:"外交",action:"book:accord"});

 }
 if(k==="tech"){
  const deposit=reveal14(t);
  if(deposit)list.unshift({label:learned(0,"tech",t)?GOODS[deposit]:"识别一种战略资源",kind:"地图",action:"mapGuide"});
  for(const [id,value] of Object.entries(improveTech))if(value===t)list.push({label:IMP[id],kind:"地块改良",action:"book:land"+id});
  for(const [id,[name,gate]] of Object.entries(ARMY_GRADE))if(gate===t)list.push({label:name,kind:"兵种升级",action:"book:grade"+id});
 }
 return list
}
function benefits(k,t,limit=2){
 const list=unlocks(k,t).map(a=>a.label),fallback=following(k,t).map(a=>title(k,a));
 const s=list.length?list:fallback;
 if(!s.length)return "终点";return (list.length?"":"通向 ")+s.slice(0,limit).join("、")+(s.length>limit?"等":"")
}
function eta(k,t,s){
 const need=cost(0,k,t)-(G.ps[0].researchProgress[k][t]||0)-s.idle;
 return !beforeCapital(0)&&(s.rate||need<=0)?Math.max(1,Math.ceil(need/Math.max(s.rate,1))):0
}
const forecast=(k,t,s)=>{const turns=eta(k,t,s);return turns?"约 "+turns+" 回合":"待产出"};
const mark=(k,t)=>learned(0,k,t)?"done":G.ps[0][targetKey(k)]===t?"active":available(0,k,t)?"ready":"lock";
const stateName=s=>({done:"已完成",active:"进行中",ready:beforeCapital(0)?"起点":G.end?"未完成":"可选",lock:"待前置"})[s];
const look=(k,t,caption,cls)=>button("tree:"+k+":"+t,caption||title(k,t),cls||"small");
// 主按钮查看全树；右侧直接选题，不离开地图。
function tracker(k,s){
 const pre=beforeCapital(0),t=s.target,done=s.done===s.total,hasList=!pre&&!G.end&&!done;
 const name=pre?tabText[k]+"预览":t?s.name:done?"已全部完成":"选择"+lineText[k];
 const last=progress(G.ps[0],k).at(-1);
 const detail=pre?"建都后开启":t?(s.have+"/"+s.cost+(s.idle?" · 储备 "+s.idle:"")):done?s.done+"/"+s.total+" 已完成":s.options.length+" 项可选"+(s.idle?" · 储备 "+s.idle:"");
 const hint=pre?(k==="tech"?"制陶术 · 采矿业 · 畜牧业等":"法典 → 对外贸易 / 技艺"):t?benefits(k,t):last?"已完成 "+title(k,last):s.options.slice(0,4).map(a=>title(k,a)).join("、")+(s.options.length>4?"等":"");
 const b=hasList?`<button class="rx-quick" data-act="quicklist:${k}" title="地图上选择${lineText[k]}" aria-label="快速选择${lineText[k]}" aria-expanded="false">快选<svg width="11" height="7" viewBox="0 0 11 7" aria-hidden="true"><path d="M1 1l4.5 4.5L10 1" stroke="currentColor" stroke-width="1.5" fill="none"/></svg></button>`:"";
 return `<section class="rx-meter rx-${k} ${pre?"rx-founding":""}">
  <button class="rx-primary h7Trend ${k==="civic"?"h7Magenta":""}" data-act="${k==="tech"?"research":"civics"}" title="打开${tabText[k]} · ${hint}">
   <span class="rx-tag">${seal(t||(k==="tech"?"chart":"politics"))}<b>${lineText[k]}</b> · ${poolText[k]} +${s.rate}<small> / 回合</small></span>
   <span class="rx-title"><strong>${name}</strong>${t?`<em>${forecast(k,t,s)}</em>`:""}</span>
   ${t?`<span class="rx-meter-line"><i style="width:${Math.min(100,s.have/s.cost*100)}%"></i></span>`:""}
   <span class="rx-sub"><b>${detail}</b> <span>${hint}</span></span>
  </button>${b}${boostLink(k)}
 </section>`
}
function quicklist(k){
 const tray=$("h7Tracker"),old=tray?.querySelector(".rx-pick"),active=old?.dataset.track;
 if(!tray)return;
 old?.remove();tray.querySelectorAll(".rx-quick").forEach(b=>b.setAttribute("aria-expanded","false"));
 if(active===k||!tabKinds.includes(k)||G.end||beforeCapital(0))return;
 const s=status(0,k);
 tray.querySelector(`[data-act="quicklist:${k}"]`)?.setAttribute("aria-expanded","true");
 tray.insertAdjacentHTML("beforeend",`<div class="rx-pick rx-${k}" data-track="${k}">
  <div class="line"><b>选择${lineText[k]}</b>${button("quicklist:off","收起","small")}</div>
  <small>点选即开始，已投入的进度保留。</small>
  ${s.options.map(t=>button("quick:"+k+":"+t,`<span class="line"><b>${title(k,t)}</b><small>${s.target===t?"进行中":forecast(k,t,s)}</small></span><span>${benefits(k,t,3)}</span>`,"rx-pick-row",s.target===t)).join("")}
  ${button("tree:"+k,"查看完整"+tabText[k]+" ›","rx-book-link")}</div>`)
}
if(typeof document!=="undefined"&&document.addEventListener){
 document.addEventListener("pointerdown",e=>{if(!e.target.closest?.("#h7Tracker")&&document.querySelector(".rx-pick"))quicklist("off")});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.querySelector(".rx-pick"))quicklist("off")})
}
function formGraph(k,selected,track,s){
 const table=k==="tech"?tech:civic;
 const grid=layout(k);
 const cols=grid.cols.map(({name:stage,ids:nodes,i},level)=>{
  return `<section class="rx-column" data-age="${i}"><div class="rx-era"><span>${String(level+1).padStart(2,"0")}</span> ${stage}</div><div class="rx-nodes">${nodes.map(t=>{
   const state=mark(k,t),boosted=G.ps[0].inspired[k].includes(t),etaOK=(state==="ready"||state==="active")&&!beforeCapital(0)&&!G.end;
   const pair=benefits(k,t,2),lines=pair.length<10?pair:benefits(k,t,1),size=cost(0,k,t),info=state==="done"?"":etaOK&&eta(k,t,s)?" · "+eta(k,t,s)+" 回合":" · "+size+" "+poolText[k];
   return `<button type="button" class="rx-node rx-${state}${track.has(t)?" rx-path":""}" style="--row:${grid.row[t]}" data-act="tree:${k}:${t}" data-rx-node="${t}" data-boost-state="${boostState(k,t)}" aria-pressed="${t===selected}" title="${title(k,t)} · ${size} ${poolText[k]}｜${benefits(k,t,9)}">
    <span class="rx-node-name">${seal(t)}${title(k,t)}${boosted?' <i aria-label="折扣已生效">✦</i>':""}</span>
    <small>${stateName(state)}${info}</small><span class="rx-mini">${lines}</span></button>`
  }).join("")}</div></section>`
 }).join("");
 return `<div class="rx-viewport" tabindex="0" aria-label="${tabText[k]}，可左右滚动"><div class="rx-graph" style="--cols:${grid.cols.length};--rows:${grid.levels}"><svg class="rx-edges" aria-hidden="true"></svg>${cols}</div></div>`
}
function draw(k,t){
 const graph=$("content").querySelector(".rx-graph");if(!graph)return;
 const svg=graph.querySelector(".rx-edges"),box=graph.getBoundingClientRect(),trace=path(k,t),table=toKind(k);
 if(!box.width||!box.height)return;
 svg.setAttribute("viewBox",`0 0 ${box.width} ${box.height}`);
 const bounds=n=>graph.querySelector(`[data-rx-node="${n}"]`)?.getBoundingClientRect();
 const edges=[];
 for(const a of Object.keys(table))for(const b of table[a][2]){
  const p=bounds(b),q=bounds(a);if(!p||!q)continue;
  const ax=p.right-box.left,ay=(p.top+p.bottom)/2-box.top,bx=q.left-box.left,by=(q.top+q.bottom)/2-box.top;
  const bump=Math.min((bx-ax)*.44,65),on=trace.has(a),done=learned(0,k,b);
  edges.push({on,svg:`<path data-edge="${b}:${a}" class="${on?"rx-lit":done?"rx-past":""}" d="M${ax} ${ay} C${ax+bump} ${ay} ${bx-bump} ${by} ${bx} ${by}"/><circle cx="${bx-2}" cy="${by}" r="2.2" class="${on?"rx-lit":""}"/>`})
 }
 svg.innerHTML=edges.sort((a,b)=>a.on-b.on).map(e=>e.svg).join("")
}

function governmentMarkup(){
 const p=G.ps[0],fee=Policy.cost(0);
 return `<div class="rx-government"><h3>政体</h3><div>当前 ${govName(0)} · ${p.pol.length}/${slots(0)} 政策槽</div><small>完成市政可免费重配政策；变更政体后需到下一回合才可再切换。${fee?"本次转换需 "+fee+" 金币。":""}</small>
 <div class="rx-gov-cards">${Object.entries(governments).map(([id,[label,gate,count,desc]])=>{
    const why=gate&&!learned(0,"civic",gate),active=p.civicGovernment===id;
    return `<article><b>${label} · ${count+CIV.slotBonus(0)} 槽</b><small>${Policy.seatNames(Policy.mask(0,G,id))}</small><div>${desc}</div>${why?look("civic",gate,"需 "+title("civic",gate)+" ›"):button("treeGov:"+id,active?"正在施行":p.govLock>G.turn?"下回合再切换":fee?"支付 "+fee+" 金币切换":"改用此政体","small",active||p.govLock>G.turn||p.gold<fee||!!G.end||beforeCapital(0))}</article>`
 }).join("")}</div>${button("atlas:council","查看并配置政策","primary")}</div>`
}
function needs(q,except=""){
 const gate=gateData(q),up=upgrades[q],w=Wonders.defs[q],out=[];
 for(const kind of tabKinds)if(kind!==except&&gate[kind])out.push(lineText[kind]+"「"+title(kind,gate[kind])+"」");
 const local=new Set([gate.zone,gate.building,up&&(up.level===1?up.k:"up"+up.k+"1")].filter(Boolean));
 for(const key of local)out.push("本城"+(key==="upcamp1"?"兵营或马厩":ownName(key)));
 if(gate.tier)out.push(q==="broadcast"?"艺术或考古博物馆":ownName("up"+gate.zone+gate.tier));
 for(const other of Buildings12.alternatives(q))out.push("与「"+ownName(other)+"」互斥");
 if(Buildings12.conversions[q])out.push("本城需有不同类型的发电厂");
 if(w)out.push((w.stage?ERAS[w.stage][0]+"、":"")+w.pop+" 人口",w.site);
 if(gate.terrain==="coast")out.push("沿海城市");
 if(SpaceFlight.sequence.indexOf(q)>0)out.push("先完成"+ownName(SpaceFlight.sequence[SpaceFlight.sequence.indexOf(q)-1]));
 if(zoned(q)&&specialty(q))out.push("专业区名额");
 return out
}
function sources(k,s){
 const key=k==="tech"?"sci":"culture",items=towns(0).map(c=>[c.name,income(c)[key]]);
 if(!items.length)return "";
 const delta=s.rate-items.reduce((sum,[,amt])=>sum+amt,0);
 if(delta>0)items.push([k==="tech"?"最低科技值保障":"政策与商路",delta]);
 return `<details class="rx-origin"><summary>${poolText[k]} +${s.rate} / 回合　·　查看来源</summary><div>${items.map(([n,x])=>`<span>${safe(n)} +${x}</span>`).join("")}</div></details>`
}
function render(k="tech",t=""){
 if(typeof document!=="undefined"&&document.querySelector(".rx-pick"))quicklist("off");
 const requested=!!t,tab=tabKinds.includes(k),p=G.ps[0],table=toKind(k),s=tab?status(0,k):null,pre=beforeCapital(0);
 if(tab&&!owns(table,t))t=s.target||s.options[0]||Object.keys(table).at(-1);
 const nav=tabKinds.map(kind=>button("tree:"+kind,tabText[kind],kind===k?"primary":"")).join("")+
  button("tree:gov","政体",k==="gov"?"primary":"")+button("help","查图鉴")+button("atlas:guide","建造")+button("atlas:goals","胜局");
 const old=$("content").querySelector(".rx-viewport"),prev=$("content").querySelector(".rx-sheet")?.dataset.kind;
 const oldScroll=[old?.scrollLeft||0,old?.scrollTop||0];watch?.disconnect();
 if(!tab){show("国家制度",`<div class="rx-sheet" data-kind="gov"><nav>${nav}</nav>${governmentMarkup()}</div>`);return}
 const track=path(k,t),known=learned(0,k,t),selectable=available(0,k,t),active=s.target===t,
   [label,,requires,description]=table[t],amount=p.researchProgress[k][t]||0,price=cost(0,k,t);
 const u=unlocks(k,t),steps=[...track].filter(a=>available(0,k,a)),next=following(k,t);
 const cross=k==="tech"?"civic":"tech",other=status(0,cross),currency=poolText[k];
 const plan=pathOrder(0,k,t),submitted=p.plans?.[k]===t;
 const open=G.end?"<small>本局已结束 · 仅供查阅</small>":pre?"<div class='rx-current'>预览中 · 建立首都后可选。</div>":known?"":active?`<div class="rx-current">已投入 ${amount}/${price} · ${forecast(k,t,s)}${bar(amount,price,k==="civic"?"#e0a1c3":"#7fdbd8")}</div>`:selectable?button("learn:"+k+":"+t,(s.target?"改为":k==="tech"?"研究":"推行")+"「"+label+"」· "+forecast(k,t,s),"hot")+(amount?"<small>此前已投入 "+amount+" "+currency+"</small>":""):steps.length?`<div class="rx-chain"><small>先从这里开始</small>${button("plan:"+k+":"+t,submitted?"已安排路线":"自动研究到此 · 共 "+plan.length+" 项","hot",submitted)}<div class="rx-links">${steps.map(a=>look(k,a,title(k,a)+" ›")).join("")}</div></div>`:"";
 const det=`<section class="rx-details" aria-live="polite">
  <div class="line"><h2>${seal(t)} ${label}</h2><b>${known?"已完成":price+" "+currency}</b></div>
  <div>${localText(description)}</div>${open}${p.plans?.[k]&&p.plans[k]!==s.target?`<div class="rx-current">目标：${title(k,p.plans[k])} · 剩 ${pathOrder(0,k,p.plans[k]).length} 项 ${button("unplan:"+k,"取消路线","small")}</div>`:""}
  ${boostDetail(k,t)}
  ${requires.length?`<div><small>前置 · 需全部完成</small><div class="rx-links">${requires.map(a=>look(k,a,(learned(0,k,a)?"✓ ":"")+title(k,a))).join("")}</div></div>`:""}
  ${u.length?`<div class="rx-unlocks"><b>${known?"关联项目":"完成后解锁"}</b>${u.map(a=>{
   const extra=a.q?needs(a.q,k):[];
   const route=a.action;
   return button(route,`<span>${a.label}${extra.length?"<small>还需 "+extra.join("、")+"</small>":""}</span><small>${a.kind} ›</small>`,"rx-pair")
  }).join("")}</div>`:""}
  ${next.length?`<div><small>后续研究</small><div class="rx-links">${next.map(a=>look(k,a)).join("")}</div></div>`:""}
  <div class="rx-note"><small>${stageWords[tableFor(k)[t][4]]} · 标准基准 ${tableFor(k)[t][5]} ${currency}</small>${u.length?"":"本版没有可直接解锁的项目。"}${tableFor(k)[t][4]===8?"本局的未来前置由地图种子决定。":""}</div>
 </section>`;
 show(tabText[k],`<div class="rx-sheet rx-${k}" data-kind="${k}"><nav>${nav}${boostLink(k,true)}<span>${s.done} / ${s.total} 已完成</span></nav>
  <div class="rx-header"><div class="rx-source-row">${sources(k,s)||currency+" +0 / 回合"}<span>储备 ${s.idle}${s.target?"　正在"+(k==="tech"?"研究":"推行")+"「"+s.name+"」":""}</span></div><small>${lineText[cross]}：${other.name||(other.done===other.total?"已完成":"未选择")} · ${poolText[cross]} +${other.rate} / 回合</small></div>
  <div class="rx-jumps"><span>时代</span>${stageWords.map((name,i)=>{const keys=Object.keys(tableFor(k)).filter(a=>tableFor(k)[a][4]===i);return look(k,keys.find(a=>available(0,k,a))||keys.find(a=>!learned(0,k,a))||keys[0],name,tableFor(k)[t][4]===i?"primary":"small")}).join("")}<input type="search" placeholder="查找${lineText[k]}" aria-label="定位研究" id="rx-locate" list="rx-search-tree"><datalist id="rx-search-tree">${Object.values(table).map(v=>'<option value="'+v[0]+'"></option>').join("")}</datalist></div>
  <div class="rx-body">${formGraph(k,t,track,s)}${det}</div>
  <div class="rx-footer">金线为前置，✦ 为已提升。点击远期项目可自动规划。改选保留投入；本局按节奏换算费用。${k==="civic"?"市政研究不扣除累计文化。":""}</div>
 </div>`);
 const viewport=$("content").querySelector(".rx-viewport"),node=$("content").querySelector(`[data-rx-node="${t}"]`);
 const graph=viewport.querySelector(".rx-graph");
 viewport.closest(".rx-body").style.setProperty("--rows",graph.style.getPropertyValue("--rows"));
 if(prev===k){viewport.scrollLeft=oldScroll[0];viewport.scrollTop=oldScroll[1]}
 if(node){
  const n=node.getBoundingClientRect(),v=viewport.getBoundingClientRect();
  if(n.right>v.right-5||n.left<v.left+5)viewport.scrollLeft+=n.left-v.left-(v.width-n.width)*.5;
  if(n.bottom>v.bottom-5||n.top<v.top+27)viewport.scrollTop+=n.top-v.top-(v.height-n.height)*.5;
 }
 const query=$("rx-locate");
 const jump=()=>{const str=query.value.trim();if(!str)return;const key=Object.keys(table).find(a=>title(k,a)===str)||Object.keys(table).find(a=>title(k,a).startsWith(str))||Object.keys(table).find(a=>title(k,a).includes(str));if(key){query.onchange=null;render(k,key)}else query.placeholder="没有匹配的项目"};
 query.onchange=()=>{if(Object.keys(table).some(a=>title(k,a).toLowerCase()===query.value.trim().toLowerCase()))setTimeout(()=>{if(query.isConnected)jump()},0)};
 query.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();e.stopPropagation();jump()}};
 viewport.addEventListener("wheel",e=>{if(!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&viewport.scrollHeight<=viewport.clientHeight+1){e.preventDefault();viewport.scrollLeft+=e.deltaY}},{passive:false});
 draw(k,t);
 if(typeof ResizeObserver==="function"){
  watch=new ResizeObserver(()=>draw(k,t));watch.observe($("content").querySelector(".rx-graph"))
 }
 if(requested&&innerWidth<950){
  const detail=$("content").querySelector(".rx-details");
  if(detail&&detail.getBoundingClientRect().top>modal.getBoundingClientRect().bottom-165)modal.scrollTop=detail.offsetTop-$("modalTitle").offsetHeight-68;
 }
}
let watch;
// 图鉴从玩家自己的规则数据构建，不访问本局对手、战报、城市归属或外交记录。
function handbook(key=""){
 watch?.disconnect();
 const entries=[],pre=beforeCapital(0),p=G.ps[0];
 const add=(id,cat,label,stat,body,action="",link="",tags="")=>entries.push({id,cat,label,stat,body,action,link,tags});
 add("first","入门","第一座城市",pre?"等待建都":"已建都","在无资源、无部落村庄的空白陆地建城，与其他城市至少相距三格。建都后可同时选择科技、市政和城市生产。按 Enter 处理下一项待办；Shift + Enter 可跳过待办并确认结束本回合。","manual","展开操作指南","操作 开拓者 移动 下一步 快捷键");
 add("scout","入门","视野与初遇","探索","先派部队探路。见到一支陌生队伍，不代表知道其首都在哪里。发现城市以后，离开视野时保留上次观察到的情报；要确认变化，就要再去侦察。","","","遇见 见闻 雾 发现 外交 文明");
 add("research","入门","科技与市政","并行推进","每轮科技值推动一项科技，文化推动一项市政。未指定目标的产出留作储备。改选时，此前投入的进度留在原项目。点击远期节点可自动按前置顺序推进。已开放的尤里卡或鼓舞通常减免 40% 费用，中国为 50%。未开放的提升只作规则参考。","tree:tech","查看科技树","科研 研究 前置 解锁 课文 科文 文化 科技 科技值 切换");
 add("adjacencies","入门","区域相邻加成","按 A 查看","市场是商业中心的建筑，不能另选地块。水利设施可给周围工业区增加生产力。查看每种区域的相邻来源与选址示例。","adjacency","相邻速查","规则 加成 商业中心 市场 选址 港口 学院 工业区 水渠 运河 堤坝");
 add("ring","入门","区划与扩地","三圈内","地块须属本城，在城心三格内，不能覆盖资源、改良或部落村庄。本城文化可逐格扩张，也能购买相连土地。人口 1、4、7、10、13 分别有 1 至 5 个专业区名额，施工及排队也占用名额；水渠、堤坝、运河、宇航中心和奇观不占。","atlas:guide:college","查看区划","区域 规划 选址 领土 建设 购地");
 add("city","入门","人口与住房","城市成长","每个市民工作一格，同时消耗一份粮食。缺粮会造成饥荒。住房只剩一间时，盈余粮转化为成长的效率降到一半；住房用尽时只剩四分之一。水渠和粮仓可改善住房。","empire","查看我的城市","城市 宜居 市民 生活 粮食");
 add("harvest","入门","库存与资源","资源与村庄","点左下角「资源与村庄」，选择图标，再点坐标定位。只有部落村庄能走过去领取奖励。资源地块需要市民工作才能提供地块产出；本城正确改良的奢侈品与战略资源会自动入库。战略资源要等对应科技完成后才能识别。","mapGuide","查看已探索的位置","改良 资源 市民 物资 供给 查询");
 add("accord","入门","通商与边境","外交","先接触邻邦，研究「对外贸易」后再到外交界面洽谈通商。通商不等于全面开放边境。市场或灯塔增加商路容量，同城不重复计算。","tree:civic:trade","查看对外贸易","贸易 交易 关系 金币 条约");
 add("walk","入门","行军与布防","地图指令","选中单位后，指向目标看路径，右键下令。进入敌方近战控制区会结束本轮移动，骑兵例外。战前可预览双方生命值；远程攻击不能直接夺城，须由近战单位攻占。","empire","定位我的部队","移动 路线 战斗 战争 围城 弓箭手 控制区");
 add("victory","入门","胜利条件","获胜方式","查看本局开放的胜利路线与达成条件。","victory","查看胜局条件","科技胜利 征服胜利 分数胜利");
 for(const k of tabKinds){
  const s=status(0,k);
  for(const [t,[name,,req,desc]] of Object.entries(k==="tech"?tech:civic)){
   const state=mark(k,t),price=cost(0,k,t);
   const info=stateName(state)+" · "+price+" "+poolText[k]+(!pre&&!G.end&&available(0,k,t)?" · "+forecast(k,t,s):"");
   const intro=localText(toKind(k)[t][3])+" "+(req.length?"前置："+req.map(x=>title(k,x)).join("、")+"。":"");
   add(k+t,lineText[k],name,info,intro+(unlocks(k,t).length?"关联：":"")+benefits(k,t,20)+"。"+(boost[k][t]?" "+boostWord(k)+"："+reasonText(k,t):""),"tree:"+k+":"+t,"定位"+tabText[k],"研究 "+poolText[k]);
  }
 }
 for(const q of Object.keys(ITEMS)){
  if(q==="trade")continue;
  const [base,price,,desc,mp,pow,hp]=ITEMS[q],metal=stockCost(q),gate=gateData(q),req=needs(q);
  const priceText=(price?price+" 产能":"持续执行")+(metal?" · "+metal+" "+(learned(0,"tech",Resource14.defs[stockKind(q)].tech)?GOODS[stockKind(q)]:"战略资源"):"");
  const baseInfo=mp?`基础移动 ${mp}、战力 ${pow}、生命值 ${hp}。`:zoned(q)&&ZONES[q][2]&&YIELDS[ZONES[q][1]]?`基础${YIELDS[ZONES[q][1]]} +${ZONES[q][2]}。`:"";
  const blocked=tabKinds.some(k=>gate[k]&&!learned(0,k,gate[k]));
  const descText=CIV.describe(0,q).replaceAll("引水区","水渠")+(q==="guard"?" 完成炼铁术后，在己方领土上消耗 32 金币和 2 铁可升级为"+ownName("heavy")+"。":"");
  add("item"+q,group(q),ownName(q),priceText,baseInfo+descText+(req.length?" "+(blocked?"研究未齐 · ":"")+"要求："+req.join("、")+"。":""),"atlas:guide:"+q,"查看详情",base);
 }
 const improvements={quarry:"石材地块本身 +1 产能；采石场另 +1，火药、火箭研究和预报系统各再 +1。每座采石场另给相邻工业区 +1 生产力。",farm:"无其他适用改良的陆地，粮食 +2。",mine:"丘陵和可采矿的资源，产能 +2。",mill:"树林，产能和粮食各 +1。",plantation:"种植园资源，金币 +2、粮食 +1。",saltern:"盐资源地，金币 +2、产能 +1。"};
 Object.assign(improvements,{pasture:"产能 +1。",camp:"金币 +2。",fishery:"食物 +1。",oilWell:"产能 +2。"});
 for(const [id,name] of Object.entries(IMP)){
  const gate=improveTech[id];
  add("land"+id,"改良",name,gate?"需"+title("tech",gate):"无需科技",improvements[id]+"需建造者施工。市民获取地块产出；匹配的奢侈品或战略资源会自动入库。",gate?"tree:tech:"+gate:"atlas:guide:builder",gate?"查看前置":"查看建造者")
 }
 for(const [id,[name,gate,gold,iron]] of Object.entries(ARMY_GRADE)){
  add("grade"+id,"升级",name,gold+" 金币"+(iron?" · "+iron+" 铁":""),ownName(id)+"的升级。研究「"+title("tech",gate)+"」后，在己方领土上保有移动力时升级，增加 1 战力、2 生命值上限。","tree:tech:"+gate,"查看前置","兵种 单位")
 }
 for(const [id,[name,,desc]] of Object.entries(CARDS)){
  const gate=cards[id];
  add("card"+id,"政策",name,p.pol.includes(id)?"施行中":policyGate(0,id)?.text||"已解锁",localText(desc)+(gate?" 需市政「"+title("civic",gate)+"」。":" 初始可用。"),gate?"tree:civic:"+gate:pre?"":"civ",gate?"查看对应市政":"配置政策")
 }
 for(const [id,[name,gate,slots,desc]] of Object.entries(governments)){
  add("gov"+id,"政体",name,(slots+CIV.slotBonus(0))+" 个政策槽",desc+(gate?" 需市政「"+title("civic",gate)+"」。":""),"tree:gov","查看政体")
 }
 const labels=["全部",...new Set(entries.map(x=>x.cat))];
 show("文明图鉴",`<div class="rx-book">
   <div class="rx-search">
    <input id="rx-query" aria-label="搜索图鉴" placeholder="搜索名称、前置或效果，例如：大学、扩地、科学胜利" type="search" autocomplete="off">
    ${button("manual","操作指南","small")}${button("atlas:guide","建造表","small")}</div>
   <div class="rx-filters">${labels.map((l,i)=>`<button type="button" data-cat="${i}" aria-pressed="${!i}">${l}</button>`).join("")}</div>
   <div class="rx-result-count" aria-live="polite"></div><div class="rx-results"></div>
  </div>`);
 const el=$("content").querySelector(".rx-book"),input=el.querySelector("input"),results=el.querySelector(".rx-results");
 let category=0;
 const refresh=()=>{
  const words=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list=entries.filter(o=>(!category||labels[category]===o.cat)&&words.every(w=>[o.label,o.cat,o.stat,o.body,o.tags].join(" ").toLowerCase().includes(w)));
  list.sort((a,b)=>Number(b.label===input.value)-Number(a.label===input.value)||Number(b.label.includes(input.value))-Number(a.label.includes(input.value)));
  el.querySelector(".rx-result-count").textContent=list.length+" 条 · 费用按本局计算，地形和本城限制以生产面板为准。";
  results.innerHTML=list.map(d=>`<article data-entry="${d.id}"><small>${d.cat}　/　${safe(d.stat)}</small><b>${safe(d.label)}</b><p>${safe(d.body)}</p>${d.action?button(d.action,d.link+" ›","rx-book-link"):""}</article>`).join("")||"<div>没有匹配项。试试更短的名称，或选择「全部」。</div>";
  results.scrollTop=0
 };
 input.addEventListener("input",refresh);
 for(const tab of el.querySelectorAll("button[data-cat]"))tab.addEventListener("click",()=>{
  category=Number(tab.dataset.cat);
  el.querySelectorAll("button[data-cat]").forEach(b=>b.setAttribute("aria-pressed",String(tab===b)));
  refresh()
 });
 input.value=entries.find(o=>o.id===key)?.label||"";
 refresh();
 if(innerWidth>800){input.focus({preventScroll:true});input.select()}
}
function act(action){
 const [a,k,t]=action.split(":");
 if(a==="boosts"&&tabKinds.includes(k)){quicklist("off");boostLedger(k,t);return true}
 if((a==="plan"||a==="unplan")&&tabKinds.includes(k)){
  const shown=t||$("content").querySelector(".rx-node[aria-pressed=true]")?.dataset.rxNode;
  if(a==="plan")planTo(0,k,t);else if(G.ps[0].plans)G.ps[0].plans[k]="";
  update();render(k,shown);return true
 }
 if(a==="help"||a==="book"){handbook(k);return true}
 if(a==="manual"){show("操作指南",guide());return true}
 if(a==="quicklist"){quicklist(k);return true}
 if(a==="quick"&&tabKinds.includes(k)){
  if(start(0,k,t)){update();toast(G.log[0].msg)}return true
 }
 if(a==="tree"&&(tabKinds.includes(k)||k==="gov")||a==="atlas"&&tabKinds.includes(k)){quicklist("off");render(k,t);return true}
 if((a==="learn"&&tabKinds.includes(k))||a==="tech"){
  const kind=a==="tech"?"tech":k,id=a==="tech"?k:t;
  if(start(0,kind,id)){update();render(kind,id)}
  return true
 }
 if(a==="treeGov"){
  if(!beforeCapital(0)&&setGovernment(0,k)){update();render("gov")}
  return true
 }
 return false
}

return {localText,configureFuture,grantRandom,villageOptions,villageBoost,eraBand,pathOrder,planTo,tracker,init,migrate,valid,step,available,cost,start,status,reason,requirements,policyGate,improvementReason,tradeUnlocked,slots,event,survey,open:render,act,ai,learned,govName,setGovernment,govYields,civic,tech,gates:gateData,cards,governments};
})();
