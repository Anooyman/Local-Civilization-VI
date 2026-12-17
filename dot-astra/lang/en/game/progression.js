"use strict";
;const RESEARCH=(()=>{

// GS 规则事实：名称、标准成本、固定前置。场景费用按回合长度和本地经济换算。
// 来源与本地差异见 docs/研究树.md。每行：名称、本地基价、前置、说明、时代、标准价、参考提升。
const stageWords=['Ancient','Classical','Medieval','Renaissance','Industrial','Modern','Atomic','Information','Future'];
const tech={
 mining:["Mining",6,[],"",0,25,""],
 fields:["Irrigation",12,["pottery"],"",0,50,"Farm a resource"],
 sailing:["Sailing",12,[],"",0,50,""],
 archery:["Archery",12,["animal"],"",0,50,"Defeat a unit with a Slinger"],
 wheel:["Wheel",18,["mining"],"",0,80,""],
 bastion:["Masonry",18,["mining"],"",0,80,"Build a Quarry"],
 lens:["Writing",12,["pottery"],"Build a Campus before placing a Library in the same city.",0,50,""],
 animal:["Animal Husbandry",6,[],"",0,25,""],
 astrology:["Astrology",12,[],"",0,50,"Discover a natural wonder"],
 pottery:["Pottery",6,[],"",0,25,""],
 bronze:["Bronze Working",18,["mining"],"",0,80,"Defeat 3 barbarian units"],
 hydro:["Engineering",33,["wheel"],"",1,200,""],
 currency:["Currency",20,["lens"],"Build the Commercial Hub and its Market separately.",1,120,""],
 construction:["Construction",33,["bastion","horsebackRiding"],"",1,200,""],
 iron:["Iron Working",20,["bronze"],"",1,120,""],
 horsebackRiding:["Horseback Riding",20,["archery"],"",1,120,"Build a Pasture"],
 mathematics:["Mathematics",33,["currency"],"",1,200,""],
 celestialNavigation:["Celestial Navigation",20,["sailing","astrology"],"",1,120,"Improve 2 sea resources"],
 shipbuilding:["Shipbuilding",33,["sailing"],"",1,200,""],
 castles:["Castles",51,["construction"],"",2,390,""],
 buttress:["Buttress",39,["shipbuilding","mathematics"],"",2,300,"Build a Classical or later wonder"],
 machinery:["Machinery",39,["iron","hydro"],"",2,300,""],
 education:["Education",51,["mathematics","apprenticeship"],"Universities require a Campus and Library in the same city.",2,390,"Recruit a Great Scientist"],
 militaryEngineering:["Military Engineering",51,["construction"],"",2,390,""],
 stirrups:["Stirrups",51,["horsebackRiding","apprenticeship"],"",2,390,""],
 apprenticeship:["Apprenticeship",39,["currency","horsebackRiding"],"",2,300,""],
 militaryTactics:["Military Tactics",39,["mathematics"],"",2,300,"Defeat a unit with a Spearman"],
 siegeTactics:["Siege Tactics",80,["castles"],"",3,730,"Own 2 Trebuchets"],
 squareRigging:["Square Rigging",80,["route"],"",3,730,"Defeat a unit with a Musketman"],
 gunpowder:["Gunpowder",66,["apprenticeship","stirrups","militaryEngineering"],"",3,600,"Build an Armory"],
 metalCasting:["Metal Casting",80,["gunpowder"],"",3,730,"Own 2 Crossbowmen"],
 massProduction:["Mass Production",66,["education","buttress","militaryTactics"],"",3,600,""],
 chart:["Astronomy",80,["education"],"",3,730,""],
 banking:["Banking",66,["education","stirrups"],"",3,600,""],
 press:["Printing",66,["machinery"],"",3,600,""],
 route:["Cartography",66,["buttress"],"",3,600,""],
 ballistics:["Ballistics",93,["metalCasting"],"",4,930,"Use a Military Engineer to build 2 Forts in your territory"],
 foundry:["Industrialization",93,["squareRigging","massProduction"],"",4,930,""],
 economics:["Economics",107,["scientificTheory","metalCasting"],"",4,1070,""],
 militaryScience:["Military Science",93,["siegeTactics","press"],"",4,930,"Defeat a unit with a Knight"],
 scientificTheory:["Scientific Theory",93,["chart","banking"],"",4,930,""],
 rifling:["Rifling",107,["ballistics","militaryScience"],"",4,1070,"Mine Niter"],
 sanitation:["Sanitation",107,["scientificTheory"],"",4,1070,"Build 2 Neighborhoods"],
 steamPower:["Steam Power",107,["foundry"],"",4,1070,""],
 electricity:["Electricity",130,["steamPower"],"",5,1370,"Own 2 Privateers"],
 flight:["Flight",119,["foundry","scientificTheory"],"",5,1250,"Build an Industrial or later wonder"],
 steel:["Steel",119,["rifling"],"",5,1250,"Mine Coal and own an Ironclad"],
 chemistry:["Chemistry",130,["sanitation","replaceableParts"],"",5,1370,"Complete a research agreement"],
 refining:["Refining",119,["rifling"],"",5,1250,"Build a Coal Power Plant"],
 replaceableParts:["Replaceable Parts",119,["economics"],"",5,1250,"Own 3 Line Infantry units"],
 combustion:["Combustion",130,["steel","refining"],"",5,1370,"Excavate an artifact"],
 radio:["Radio",130,["steamPower","flight"],"",5,1370,"Establish a National Park"],
 computers:["Computers",149,["electricity","radio"],"",6,1660,""],
 advancedBallistics:["Advanced Ballistics",133,["replaceableParts","steel"],"",6,1480,"Build 2 Power Plants"],
 nuclearFission:["Nuclear Fission",149,["advancedBallistics","combinedArms"],"",6,1660,"Requires a Great Scientist or spy mission"],
 syntheticMaterials:["Synthetic Materials",149,["plastics"],"",6,1660,"Build 2 Aerodromes"],
 power:["Rocketry",133,["radio","chemistry"],"Build a Spaceport to begin space projects in that city.",6,1480,"Requires a Great Scientist or spy mission"],
 combinedArms:["Combined Arms",133,["steel","combustion"],"",6,1480,"Own a total of 3 Armies or Armadas"],
 plastics:["Plastics",133,["combustion"],"",6,1480,"Build an Oil Well"],
 advancedFlight:["Advanced Flight",133,["radio"],"",6,1480,"Own 2 Biplanes"],
 composites:["Composites",157,["syntheticMaterials"],"",7,1850,"Own 3 Tanks"],
 nuclearFusion:["Nuclear Fusion",183,["lasers"],"",7,2155,"Build a Nuclear Power Plant"],
 robotics:["Robotics",183,["computers","satellites","guidanceSystems","lasers"],"",7,2155,""],
 lasers:["Lasers",157,["nuclearFission"],"",7,1850,"Own 2 Drones"],
 nanotech:["Nanotechnology",183,["composites"],"",7,2155,"Mine Aluminum"],
 satellites:["Satellites",157,["advancedFlight","power"],"",7,1850,"Build 2 Broadcast Centers"],
 stealthTechnology:["Stealth Technology",157,["syntheticMaterials"],"",7,1850,"Requires a Great Scientist or spy mission"],
 telecommunications:["Telecommunications",157,["computers"],"",7,1850,"Requires a Great Scientist or spy mission"],
 guidanceSystems:["Guidance Systems",157,["power","advancedBallistics"],"",7,1850,"Shoot down a Fighter"],
 advancedPowerCells:["Advanced Power Cells",176,[],"",8,2200,"Requires a spy mission"],
 advancedAi:["Advanced AI",176,[],"",8,2200,"Requires a spy mission"],
 seasteads:["Seasteads",176,[],"",8,2200,"Requires a spy mission"],
 cybernetics:["Cybernetics",176,[],"",8,2200,"Requires a spy mission"],
 offworldMission:["Offworld Mission",200,[],"",8,2500,"Requires a spy mission"],
 futureTech:["Future Tech",208,[],"",8,2600,""],
 predictiveSystems:["Predictive Systems",176,[],"",8,2200,"Requires a spy mission"],
 smartMaterials:["Smart Materials",176,[],"Required for the Exoplanet Expedition.",8,2200,"Requires a spy mission"],
};
const civic={
 empire:["Early Empire",16,["trade"],"",0,70,""],
 trade:["Foreign Trade",9,["law"],"Enables trade and lets cities train Traders.",0,40,"Discover another continent"],
 law:["Code of Laws",5,[],"After completion, open Policies to slot your first cards.",0,20,""],
 labor:["State Workforce",16,["work"],"",0,70,""],
 work:["Craftsmanship",9,["law"],"",0,40,""],
 militaryTradition:["Military Tradition",12,["work"],"",0,50,"Clear a barbarian outpost"],
 mysticism:["Mysticism",12,["trade"],"",0,50,"Found a pantheon"],
 defensiveTactics:["Defensive Tactics",26,["gamesRecreation","politics"],"",1,175,"Have another civilization declare war on you"],
 militaryTraining:["Military Training",18,["militaryTradition","gamesRecreation"],"Advance military institutions through the Civics Tree.",1,120,""],
 recordedHistory:["Recorded History",26,["politics","drama"],"",1,175,""],
 theology:["Theology",18,["drama","mysticism"],"",1,120,"Found a religion"],
 drama:["Drama and Poetry",16,["empire"],"A Theater Square uses a specialty district slot.",1,110,""],
 gamesRecreation:["Games and Recreation",16,["labor"],"",1,110,""],
 politics:["Political Philosophy",16,["labor","empire"],"Choose an early government and fill its policy slots.",1,110,"Meet 3 city-states"],
 feudalism:["Feudalism",32,["defensiveTactics"],"",2,300,""],
 guilds:["Guilds",44,["feudalism","civilService"],"",2,420,""],
 mercenaries:["Mercenaries",36,["militaryTraining","feudalism"],"",2,340,""],
 navalTradition:["Naval Tradition",23,["defensiveTactics"],"",2,220,"Defeat a unit with a Quadrireme"],
 divineRight:["Divine Right",36,["civilService","theology"],"",2,340,"Build 2 Temples"],
 civilService:["Civil Service",32,["defensiveTactics","recordedHistory"],"",2,300,""],
 medievalFaires:["Medieval Faires",44,["feudalism"],"",2,420,""],
 reformedChurch:["Reformed Church",37,["guilds","divineRight"],"",3,440,"Have 6 cities follow your religion"],
 enlightenment:["The Enlightenment",61,["humanities","diplomaticService"],"",3,720,"Recruit 3 Great People"],
 humanities:["Humanism",51,["medievalFaires","guilds"],"",3,600,"Recruit a Great Artist"],
 exploration:["Exploration",37,["mercenaries","medievalFaires"],"",3,440,"Own 2 Caravels"],
 diplomaticService:["Diplomatic Service",51,["guilds"],"",3,600,"Form an alliance"],
 mercantilism:["Mercantilism",61,["humanities"],"",3,720,"Recruit a Great Merchant"],
 urbanization:["Urbanization",91,["civilEngineering","nationalism"],"",4,1210,"Reach 15 Population in a city (capped at 13 here)"],
 operaBallet:["Opera and Ballet",60,["enlightenment"],"",4,800,""],
 scorchedEarth:["Scorched Earth",91,["nationalism"],"",4,1210,"Own 2 Field Cannons"],
 nationalism:["Nationalism",76,["enlightenment"],"",4,1010,"Use a casus belli"],
 civilEngineering:["Civil Engineering",76,["mercantilism"],"",4,1010,""],
 colonialism:["Colonialism",60,["mercantilism"],"",4,800,""],
 naturalHistory:["Natural History",79,["colonialism"],"",4,1050,"Build an Archaeological Museum"],
 conservation:["Conservation",108,["naturalHistory"],"",5,1540,"Build a Neighborhood on a tile with Breathtaking Appeal"],
 massMedia:["Mass Media",108,["naturalHistory","urbanization"],"",5,1540,""],
 mobilization:["Mobilization",108,["urbanization","scorchedEarth"],"",5,1540,"Own 3 Corps"],
 nuclearProgram:["Nuclear Program",120,["ideology"],"",5,1715,""],
 totalitarianism:["Totalitarianism",115,["ideology"],"",5,1640,"Build 3 Military Academies"],
 classStruggle:["Class Struggle",115,["ideology"],"",5,1640,""],
 suffrage:["Suffrage",115,["ideology"],"",5,1640,"Build 4 Sewers"],
 ideology:["Ideology",115,["massMedia","mobilization"],"",5,1640,""],
 capitalism:["Capitalism",111,["massMedia"],"",5,1580,""],
 rapidDeployment:["Rapid Deployment",157,["coldWar"],"",6,2415,"Build an Aerodrome or Airstrip on another continent"],
 coldWar:["Cold War",142,["ideology"],"",6,2185,""],
 spaceRace:["Space Race",157,["coldWar"],"",6,2415,""],
 culturalHeritage:["Cultural Heritage",127,["conservation"],"",6,1955,"Own a themed building"],
 professionalSports:["Professional Sports",142,["ideology"],"",6,2185,"Build 2 Entertainment Complexes"],
 digitalDemocracy:["Distributed Sovereignty",180,["exchange","socialMedia"],"",7,3000,"Own a Rock Band"],
 environmentalism:["Environmentalism",173,["culturalHeritage","rapidDeployment"],"",7,2880,"Build 2 Solar Farms"],
 nearFutureGovernance:["Near Future Governance",186,["environmentalism","exchange"],"",7,3100,""],
 exchange:["Globalization",173,["rapidDeployment","spaceRace"],"",7,2880,"Build 2 Airports"],
 socialMedia:["Social Media",173,["spaceRace","professionalSports"],"",7,2880,""],
 corporateLibertarianism:["Venture Politics",180,["exchange","socialMedia"],"",7,3000,"Mine Uranium"],
 syntheticTechnocracy:["Optimization Imperative",180,["exchange","socialMedia"],"",7,3000,""],
 exodusImperative:["Exodus Imperative",176,[],"",8,3200,""],
 smartPowerDoctrine:["Smart Power Doctrine",176,[],"",8,3200,""],
 globalWarmingMitigation:["Global Warming Mitigation",176,[],"",8,3200,""],
 futureCivic:["Future Civic",192,["exchange","socialMedia"],"",8,3500,""],
 culturalHegemony:["Cultural Hegemony",176,[],"",8,3200,""],
 informationWarfare:["Information Warfare",176,[],"",8,3200,""],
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
const boostWord=k=>k==="tech"?"Eureka":"Inspiration";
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
 note(name+" revealed. "+(n?"Explored sites: "+n+". Open Resources & villages to locate them.":"No known sites yet."));
}
const totalImp=(f,key)=>towns(f).flatMap(c=>c.land).filter(i=>G.map[i].imp===key).length;
const nDistrict=(f,key,n=1)=>towns(f).filter(c=>c.ds.some(d=>d.k===key&&d.tier>=n)).length;
const kinds=f=>new Set(towns(f).flatMap(c=>c.ds).filter(d=>specialty(d.k)).map(d=>d.k)).size;
const baseSlots=f=>governments[G.ps[f].civicGovernment]?.[2]||0;
const hasWonderSince=(f,stage)=>towns(f).some(c=>c.wonders?.some(w=>Wonders.defs[w.k].stage>=stage));
const boost={
 tech:{
  fields:["Build a Farm on Wheat, Rice or Maize",f=>["wheat","rice","maize"].some(k=>improved14(f,k))],
  horsebackRiding:["Build a Pasture",f=>totalImp(f,"pasture")>0],
  celestialNavigation:["Improve two sea resources with Fishing Boats",f=>totalImp(f,"fishery")>=2],
  rifling:["Mine Niter",f=>improved14(f,"niter")],
  plastics:["Build an Oil Well",f=>improved14(f,"oil")],
  nanotech:["Mine Aluminum",f=>improved14(f,"aluminum")],
  sailing:["Found a city on the coast",f=>towns(f).some(c=>coast(c.i))],
  lens:["Meet another civilization",(_,p)=>contactCount(p)>0],
  bastion:["Build a Quarry",f=>totalImp(f,"quarry")>0],
  wheel:["Build a Mine on a resource",f=>towns(f).some(c=>c.land.some(i=>["mine","saltern"].includes(G.map[i].imp)&&Resource14.known(i,f)))],
  hydro:["Build Ancient Walls",f=>buildings(f,"wall")>0],
  currency:["Establish a trade route",f=>routeNum(f)>0],
  construction:["Build a Water Mill",f=>buildings(f,"observ")>0],
  iron:["Build a Mine on Iron",f=>towns(f).some(c=>c.land.some(i=>G.map[i].imp==="mine"&&Resource14.known(i,f)==="iron"))],
  mathematics:["Build 3 different specialty districts",f=>kinds(f)>=3],
  shipbuilding:["Own 2 Galleys",f=>army(f).filter(u=>u.type==="galley"&&!u.grade).length>=2],
  buttress:["Build a Classical or later wonder",f=>hasWonderSince(f,1)],
  flight:["Build an Industrial or later wonder",f=>hasWonderSince(f,4)],
  gunpowder:["Build an "+ITEMS.upcamp2[0],f=>nDistrict(f,"camp",2)>0],
  castles:["Adopt a government with at least 6 base slots",f=>baseSlots(f)>=6],
  metalCasting:["Own 2 × "+ARMY_GRADE.bow[0],f=>army(f).filter(u=>u.type==="bow"&&u.grade).length>=2],
  siegeTactics:["Own 2 × "+ARMY_GRADE.siege[0],f=>army(f).filter(u=>u.type==="siege"&&u.grade).length>=2],
  militaryTactics:["Defeat a unit with a Spearman",()=>false], // 由战斗结算直接判定，不能从现存单位推断。
  machinery:["Own 3 Archers at once",f=>army(f).filter(u=>u.type==="bow"&&!u.grade).length>=3],
  militaryEngineering:["Build an Aqueduct",f=>districts(f,"orchard")>0],
  stirrups:["Complete Feudalism",f=>learned(f,"civic","feudalism")],
  apprenticeship:["Build 3 Mines",f=>totalImp(f,"mine")+totalImp(f,"saltern")>=3],
  massProduction:["Build a Lumber Mill",f=>totalImp(f,"mill")>0],
  chart:["Build a University in a Campus next to a mountain",f=>towns(f).some(c=>c.ds.some(d=>d.k==="college"&&d.tier>=1&&adj[d.i].some(i=>["crystal","mountain"].includes(G.map[i].type))))],
  banking:["Complete Guilds",f=>learned(f,"civic","guilds")],
  press:["Own 2 Universities",f=>nDistrict(f,"college")>=2],
  route:["Build 2 Harbors",f=>districts(f,"harbor")>=2],
  foundry:["Own 2 Workshops",f=>buildings(f,"shop")>=2],
  economics:["Own 2 Banks",f=>nDistrict(f,"commercial")>=2],
  scientificTheory:["Complete The Enlightenment",f=>learned(f,"civic","enlightenment")],
  steamPower:["Build 2 Shipyards",f=>nDistrict(f,"harbor",2)>=2],
  advancedBallistics:["Build two Industrial Zone power plants",f=>towns(f).filter(c=>Buildings12.currentPlant(c)).length>=2],
  nuclearFusion:["Build a Nuclear Power Plant",f=>buildings(f,"nuclearPlant")>0],
  refining:["Build a Coal Power Plant",f=>buildings(f,"coalPlant")>0],
  satellites:["Build 2 Broadcast Centers",f=>buildings(f,"broadcast")>=2],
  sanitation:["Build 2 Neighborhoods",f=>districts(f,"neighborhood")>=2],
  syntheticMaterials:["Build 2 Aerodromes",f=>districts(f,"aerodrome")>=2],
  computers:["Adopt a government with at least 8 base slots",f=>baseSlots(f)>=8],
  robotics:["Complete Globalization",f=>learned(f,"civic","exchange")]
 },
 civic:{
  corporateLibertarianism:["Mine Uranium",f=>improved14(f,"uranium")],
  work:["Make 3 tile improvements",f=>towns(f).flatMap(c=>c.land).filter(i=>G.map[i].imp).length>=3],
  labor:["Build a specialty district",f=>kinds(f)>0],
  empire:["Reach 6 total Population across all cities",f=>towns(f).reduce((a,c)=>a+c.pop,0)>=6],
  drama:["Complete a wonder",f=>towns(f).some(c=>c.wonders?.length)],
  medievalFaires:["Maintain 4 trade routes",f=>routeNum(f)>=4],
  gamesRecreation:["Research Construction",f=>has(f,"construction")],
  operaBallet:["Build an Art Museum",f=>towns(f).some(c=>Buildings12.hasBuilding(c,"uptheatre2"))],
  suffrage:["Build 4 Sewers",f=>buildings(f,"sewer")>=4],
  totalitarianism:["Build 3 Military Academies",f=>buildings(f,"militaryAcademy")>=3],
  exchange:["Build 2 Airports",f=>nDistrict(f,"aerodrome",2)>=2],
  militaryTraining:["Build an Encampment",f=>districts(f,"camp")>0],
  recordedHistory:["Build 2 Campuses",f=>districts(f,"college")>=2],
  exploration:["Own 2 × "+ARMY_GRADE.galley[0],f=>army(f).filter(u=>u.type==="galley"&&u.grade).length>=2],
  feudalism:["Build 6 Farms",f=>totalImp(f,"farm")>=6],
  guilds:["Build 2 Markets",f=>buildings(f,"market")>=2],
  mercenaries:["Own 8 land combat units",f=>army(f).filter(u=>u.type!=="galley"&&!civilian(u)).length>=8],
  civilService:["Reach 10 Population in one city",f=>towns(f).some(c=>c.pop>=10)],
  civilEngineering:["Build 7 different specialty districts",f=>kinds(f)>=7],
  colonialism:["Research Astronomy",f=>has(f,"chart")],
  massMedia:["Research Radio",f=>has(f,"radio")],
  nuclearProgram:["Build a Research Lab",f=>nDistrict(f,"college",2)>=1],
  classStruggle:["Build 3 Factories",f=>nDistrict(f,"forge")>=3],
  capitalism:["Build 2 Stock Exchanges",f=>nDistrict(f,"commercial",2)>=2],
  coldWar:["Research Nuclear Fission",f=>has(f,"nuclearFission")],
  spaceRace:["Build a Spaceport",f=>districts(f,"spaceport")>0],
  nearFutureGovernance:["Adopt a government with at least 10 base slots",f=>baseSlots(f)>=10],
  socialMedia:["Research Telecommunications",f=>has(f,"telecommunications")],
  syntheticTechnocracy:["Research Robotics",f=>has(f,"robotics")]
 }
};

configureFuture(0);
const defect=(kind,key,text)=>({kind,key,text});
const researchGate=(f,k,t)=>t&&!learned(f,k,t)?defect(k,t,"Requires "+title(k,t)+""):null;
function requirements(c,q,{current=false,preview=false}={}){
 if(!c||!owns(ITEMS,q)||!G?.ps?.[c.f])return [defect("invalid","","Invalid project")];
 if(q==="trade")return [];
 if(G.end&&!preview)return [defect("end","","Game over")];
 const f=c.f,p=G.ps[f],m=gateData(q),up=upgrades[q],wd=Wonders.defs?.[q],out=[];
 for(const kind of ["tech","civic"]){const blocked=researchGate(f,kind,m[kind]);if(blocked)out.push(blocked)}
 const name=k=>CIV.name(f,k);
 if(m.zone&&!c.ds.some(d=>d.k===m.zone))out.push(defect("district",m.zone,"Build here first: "+name(m.zone)+""));
 if(m.tier&&zoneTier(c.ds,m.zone)<m.tier){
   const needed="up"+m.zone+m.tier;
   out.push(defect("building",needed,"Build here first: "+(q==="broadcast"?"Art or Archaeological Museum":name(needed))+""))
 }
 const plant=Buildings12.currentPlant(c),to=Buildings12.conversions[q];
 if(to&&(!plant||to===plant))out.push(defect("building",to,"Requires a different power plant here"));
 for(const other of Buildings12.conflicts(q))if((!to&&Buildings12.hasBuilding(c,other))||c.queue?.includes(other))
   out.push(defect("city",other,"Incompatible with "+name(other)+""));
 if(m.building&&!done(c,m.building))out.push(defect("building",m.building,"Build here first: "+name(m.building)+""));
 if(up){
  const level=c.ds.find(d=>d.k===up.k)?.tier;
  const before=up.level===2?"up"+up.k+"1":up.k;
  if((level??-1)<up.level-1)out.push(defect(up.level===1?"district":"building",before,"Build here first: "+(before==="upcamp1"?"Barracks or Stable":name(before))+""));
  if((level??-1)>=up.level)out.push(defect("complete",q,"This district already has this upgrade"));
 }
 if(zoned(q)){const why=zoneExclusion(G,c,q);if(why)out.push(defect("city","",why))}
 if(zoned(q)&&c.ds.some(d=>d.k===q)||!up&&!zoned(q)&&!ITEMS[q][4]&&done(c,q))out.push(defect("complete",q,"Already built here"));
 if(!current&&zoned(q)&&specialty(q)&&typeof usedZones==="function"&&usedZones(c)>=capZ(c)&&c.q!==q&&!c.queue.includes(q)){
  const pop=nextZonePop(c);
  out.push(defect("population",String(pop),pop>13?"No specialty slots left":"Requires "+pop+" Population or cancel a planned specialty district"));
 }
 if(wd){
  if(wd.stage&&era(f)<wd.stage)out.push(defect("era",String(wd.stage),"Requires "+ERAS[wd.stage][0]));
  if(c.pop<wd.pop)out.push(defect("population",String(wd.pop),"Requires "+wd.pop+" Population"));
 }
 if(m.terrain==="coast"&&!coast(c.i))out.push(defect("terrain","coast","The City Center must be on the coast"));
 if(SpaceFlight.is(q)){const why=SpaceFlight.reason(c,q);if(why)out.push(why)}
 return out
}
const reason=(c,q,opts)=>requirements(c,q,opts)[0]||null;
const policyGate=(f,k)=>{
 if(!owns(cards,k))return defect("invalid",k,"Unknown policy");
 const p=G.ps[f],out=Policy.obsolete(p,k),req=Policy.entries[k][5];
 if(out)return defect("obsolete",out,"Obsolete after "+title("civic",out)+"");
 return researchGate(f,"civic",cards[k])||(req&&p.civicGovernment!==req?defect("government",req,"Requires "+governments[req][0]):null)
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
 if(!f)note("Adopted "+g[0]+". Check your policy slots.");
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
const states={earned:"Triggered",eligible:"Available",missed:"Completed without a boost",reference:"Reference only",none:"No boost"};
function reasonText(k,t){
 const key=({iron:"iron",rifling:"niter",steel:"coal",refining:"coal",plastics:"oil",nanotech:"aluminum",corporateLibertarianism:"uranium"})[t];
 if(key&&!learned(0,"tech",Resource14.defs[key].tech))return "Research "+title("tech",Resource14.defs[key].tech)+" to identify the required strategic resource.";
 return localText(boost[k][t]?.[0]||tableFor(k)[t][6]||"")
}
function boostValue(k,t){
 const was=basePrice(k,t),now=discount(0,k,t);
 return was+" → "+now+" "+poolText[k]+" · save "+(was-now)
}
function boostDetail(k,t){
 const st=boostState(k,t),why=reasonText(k,t);
 const sub=st==="reference"?"This condition is not active in this version.":
  st==="none"?"No discount applies to this research.":st==="missed"?"Already completed. No retroactive discount.":
  boostValue(k,t)+" · "+boostPct(0)+"% rounded, once only";
 return '<div class="rx-boost" data-boost-state="'+st+'" data-boost-id="'+t+'"><b>'+
   (st==="earned"?"✦ ":"")+boostWord(k)+' · '+states[st]+'</b>'+(why?'<div>'+safe(why)+'</div>':'')+
   '<small>'+sub+'</small></div>'
}
function boostLink(k,compact=false){
 const received=G.ps[0].inspired[k],recent=received.at(-1),focus=G.ps[0][targetKey(k)];
 const sample=focus&&boostState(k,focus)==="eligible"?focus:k==="tech"?
  ["sailing","lens","bastion","currency"].find(t=>boostState(k,t)==="eligible"):
  ["work","empire","labor","drama"].find(t=>boostState(k,t)==="eligible");
 const hint=recent?"Latest: "+title(k,recent):sample?reasonText(k,sample):"See conditions";
 const caption="✦ "+boostWord(k)+" "+received.length;
 return '<button type="button" data-act="boosts:'+k+'" class="rx-boost-link" title="'+
   safe(caption+" · "+hint+" · See conditions & history")+'"><b>'+caption+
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
 const list=groups[view]||[],kind=k==="tech"?"Eurekas":"Inspirations";
 const tabs=tabKinds.map(a=>button("boosts:"+a,boostWord(a)+" · "+p.inspired[a].length,k===a?"primary":"")).join("");
 const choices=Object.entries(groups).filter(([,v])=>v.length).map(([id,arr])=>button("boosts:"+k+":"+id,states[id]+" · "+arr.length,view===id?"primary":"")).join("");
 const body=list.map(t=>{
   const why=reasonText(k,t),state=boostState(k,t),label=state==="earned"&&learned(0,k,t)?"Triggered · complete":states[state];
   const value=state==="earned"||state==="eligible"?boostValue(k,t):state==="reference"?"Not active in this version":state==="missed"?"No retroactive discount":"";
   return '<button type="button" class="rx-boost-entry" data-boost-id="'+t+'" data-boost-state="'+state+'" data-act="tree:'+k+':'+t+'"><span class="line"><strong>'+safe(title(k,t))+' ›</strong><small>'+label+'</small></span>'+
    (why?'<span>'+safe(why)+'</span>':'')+(value?'<b>'+value+'</b>':'')+'</button>'
 }).join("");
 show(kind+' · Conditions and history','<div class="rx-sheet rx-'+k+' rx-boosts"><nav>'+tabs+button("tree:"+k,tabText[k]+" ›")+'</nav>'+
  '<p>Meet a condition before finishing the research, even before unlocking it, to reduce its cost by '+boostPct(0)+
  '% once. Costs are rounded. Open a card to see its place in the tree.</p><nav>'+choices+'</nav>'+
  (view==="earned"?'<p>Most recent first. Completed research keeps its record.</p>':'')+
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
  '</small><strong>'+boostValue(k,t)+'</strong></div><div><button type="button" aria-label="Dismiss" class="rx-eureka-close">×</button>'+
  button("tree:"+k+":"+t,"View ›","rx-eureka-view")+'</div>';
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
 note(boostWord(k)+": "+title(k,t)+" · "+boostValue(k,t)+" · "+reasonText(k,t));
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
 if(!f)note("Research path: "+title(k,first)+(t!==first?" → "+title(k,t):"")+".");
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
 if(!f)note("Started "+(k==="tech"?"technology research":"civic research")+": "+title(k,t)+".");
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
   if(!f)note((k==="tech"?"Technology completed: ":"Civic completed: ")+title(k,t)+".");
   else if(Intel.met(f)&&(t==="power"||t==="exchange"))note(getname(f)+" completed "+title(k,t)+".");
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
const tabText={tech:"Tech Tree",civic:"Civics Tree"};
const poolText={tech:"Science",civic:"Culture"};
const tabKinds=["tech","civic"];
const tableFor=k=>k==="tech"?tech:civic;
const lineText={tech:"Tech",civic:"Civics"};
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
 const m=CIV.of(0),v=String(text||"");
 if(!m?.unique||!ITEMS[m.key])return v;
 if(m.key==="college")return v.replace(/\bCampuses\b/g,"Observatories").replace(/\bCampus\b/g,"Observatory").replace(/\b([Aa]) Observatory\b/g,"$1n Observatory");
 if(m.key==="orchard")return v.replace(/\bAqueduct(s?)\b/g,"Bath$1").replace(/\b([Aa])n Bath\b/g,"$1 Bath");
 if(m.key==="theatre")return v.replace(/\bTheater Squares\b/g,"Acropolises").replace(/\bTheater Square\b/g,"Acropolis").replace(/\b([Aa]) Acropolis\b/g,"$1n Acropolis");
 return v.replaceAll(ITEMS[m.key][0],m.unique)
};
const group=q=>Wonders.is(q)?"Wonder":zoned(q)?"District":upgrades[q]?"District Building":ITEMS[q][4]?"Unit":(SpaceFlight.is(q)||q==="trade")?"Project":"Building";
const following=(k,t)=>Object.keys(toKind(k)).filter(n=>toKind(k)[n][2].includes(t));
function unlocks(k,t){
 const list=Object.keys(ITEMS).filter(q=>gateData(q)[k]===t).sort((a,b)=>Number(zoned(b))-Number(zoned(a))).map(q=>({q,label:ownName(q),action:"atlas:guide:"+q,kind:group(q)}));
 if(k==="civic"){
   for(const [id,value] of Object.entries(cards))if(value===t)list.push({label:CARDS[id][0],action:"policyFocus:"+id,kind:"Policy"});
   for(const [id,value] of Object.entries(governments))if(value[1]===t)list.push({label:value[0],action:"tree:gov",kind:"Government · "+(value[2]+CIV.slotBonus(0))+" slots"});
   if(t==="trade")list.push({label:"Trade Agreement",kind:"Diplomacy",action:"book:accord"});

 }
 if(k==="tech"){
  const deposit=reveal14(t);
  if(deposit)list.unshift({label:learned(0,"tech",t)?GOODS[deposit]:"Reveal a strategic resource",kind:"Map",action:"mapGuide"});
  for(const [id,value] of Object.entries(improveTech))if(value===t)list.push({label:IMP[id],kind:"Improvement",action:"book:land"+id});
  for(const [id,[name,gate]] of Object.entries(ARMY_GRADE))if(gate===t)list.push({label:name,kind:"Unit upgrade",action:"book:grade"+id});
 }
 return list
}
function benefits(k,t,limit=2){
 const list=unlocks(k,t).map(a=>a.label),fallback=following(k,t).map(a=>title(k,a));
 const s=list.length?list:fallback;
 if(!s.length)return "End of branch";return (list.length?"":"Leads to ")+s.slice(0,limit).join(", ")+(s.length>limit?"…":"")
}
function eta(k,t,s){
 const need=cost(0,k,t)-(G.ps[0].researchProgress[k][t]||0)-s.idle;
 return !beforeCapital(0)&&(s.rate||need<=0)?Math.max(1,Math.ceil(need/Math.max(s.rate,1))):0
}
const forecast=(k,t,s)=>{const turns=eta(k,t,s);return turns?turns+" turn"+(turns===1?"":"s"):"No yield yet"};
const mark=(k,t)=>learned(0,k,t)?"done":G.ps[0][targetKey(k)]===t?"active":available(0,k,t)?"ready":"lock";
const stateName=s=>({done:"Complete",active:"Active",ready:beforeCapital(0)?"Start":G.end?"Unfinished":"Ready",lock:"Locked"})[s];
const look=(k,t,caption,cls)=>button("tree:"+k+":"+t,caption||title(k,t),cls||"small");
// 主按钮查看全树；右侧直接选题，不离开地图。
function tracker(k,s){
 const pre=beforeCapital(0),t=s.target,done=s.done===s.total,hasList=!pre&&!G.end&&!done;
 const name=pre?tabText[k]+" preview":t?s.name:done?"All complete":"Choose "+lineText[k];
 const last=progress(G.ps[0],k).at(-1);
 const detail=pre?"Found your capital first":t?(s.have+"/"+s.cost+(s.idle?" · Banked "+s.idle:"")):done?s.done+"/"+s.total+" complete":s.options.length+" available"+(s.idle?" · Banked "+s.idle:"");
 const hint=pre?(k==="tech"?"Pottery · Mining · Animal Husbandry":"Code of Laws → Foreign Trade / Craftsmanship"):t?benefits(k,t):last?"Completed: "+title(k,last):s.options.slice(0,4).map(a=>title(k,a)).join(", ")+(s.options.length>4?"…":"");
 const b=hasList?`<button class="rx-quick" data-act="quicklist:${k}" title="Choose ${lineText[k]}" aria-label="Quick pick: ${lineText[k]}" aria-expanded="false">Pick<svg width="11" height="7" viewBox="0 0 11 7" aria-hidden="true"><path d="M1 1l4.5 4.5L10 1" stroke="currentColor" stroke-width="1.5" fill="none"/></svg></button>`:"";
 return `<section class="rx-meter rx-${k} ${pre?"rx-founding":""}">
  <button class="rx-primary h7Trend ${k==="civic"?"h7Magenta":""}" data-act="${k==="tech"?"research":"civics"}" title="Open ${tabText[k]} · ${hint}">
   <span class="rx-tag">${seal(t||(k==="tech"?"chart":"politics"))}<b>${lineText[k]}</b> · ${poolText[k]} +${s.rate}<small> / turn</small></span>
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
  <div class="line"><b>Choose ${lineText[k]}</b>${button("quicklist:off","Close","small")}</div>
  <small>Select to start. Previous progress is kept.</small>
  ${s.options.map(t=>button("quick:"+k+":"+t,`<span class="line"><b>${title(k,t)}</b><small>${s.target===t?"Active":forecast(k,t,s)}</small></span><span>${benefits(k,t,3)}</span>`,"rx-pick-row",s.target===t)).join("")}
  ${button("tree:"+k,"Open full "+tabText[k]+" ›","rx-book-link")}</div>`)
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
   const pair=benefits(k,t,2),lines=pair.length<10?pair:benefits(k,t,1),size=cost(0,k,t),info=state==="done"?"":etaOK&&eta(k,t,s)?" · "+eta(k,t,s)+" turn"+(eta(k,t,s)===1?"":"s"):" · "+size+" "+poolText[k];
   return `<button type="button" class="rx-node rx-${state}${track.has(t)?" rx-path":""}" style="--row:${grid.row[t]}" data-act="tree:${k}:${t}" data-rx-node="${t}" data-boost-state="${boostState(k,t)}" aria-pressed="${t===selected}" title="${title(k,t)} · ${size} ${poolText[k]} · ${benefits(k,t,9)}">
    <span class="rx-node-name">${seal(t)}${title(k,t)}${boosted?' <i aria-label="Boost applied">✦</i>':""}</span>
    <small>${stateName(state)}${info}</small><span class="rx-mini">${lines}</span></button>`
  }).join("")}</div></section>`
 }).join("");
 return `<div class="rx-viewport" tabindex="0" aria-label="${tabText[k]}. Scroll horizontally to explore."><div class="rx-graph" style="--cols:${grid.cols.length};--rows:${grid.levels}"><svg class="rx-edges" aria-hidden="true"></svg>${cols}</div></div>`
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
 return `<div class="rx-government"><h3>Government</h3><div>Current: ${govName(0)} · ${p.pol.length}/${slots(0)} policy slots</div><small>Completing a civic lets you change policies for free. You may switch governments once per turn. ${fee?"Switching now costs "+fee+" Gold.":""}</small>
 <div class="rx-gov-cards">${Object.entries(governments).map(([id,[label,gate,count,desc]])=>{
    const why=gate&&!learned(0,"civic",gate),active=p.civicGovernment===id;
    return `<article><b>${label} · ${count+CIV.slotBonus(0)} slots</b><small>${Policy.seatNames(Policy.mask(0,G,id))}</small><div>${desc}</div>${why?look("civic",gate,"Requires "+title("civic",gate)+" ›"):button("treeGov:"+id,active?"Current":p.govLock>G.turn?"Wait until next turn":fee?"Pay "+fee+" Gold to switch":"Adopt government","small",active||p.govLock>G.turn||p.gold<fee||!!G.end||beforeCapital(0))}</article>`
 }).join("")}</div>${button("atlas:council","Manage policies","primary")}</div>`
}
function needs(q,except=""){
 const gate=gateData(q),up=upgrades[q],w=Wonders.defs[q],out=[];
 for(const kind of tabKinds)if(kind!==except&&gate[kind])out.push(lineText[kind]+": "+title(kind,gate[kind])+"");
 const local=new Set([gate.zone,gate.building,up&&(up.level===1?up.k:"up"+up.k+"1")].filter(Boolean));
 for(const key of local)out.push("In this city: "+(key==="upcamp1"?"Barracks or Stable":ownName(key)));
 if(gate.tier)out.push(q==="broadcast"?"Art or Archaeological Museum":ownName("up"+gate.zone+gate.tier));
 for(const other of Buildings12.alternatives(q))out.push("Incompatible with "+ownName(other)+"");
 if(Buildings12.conversions[q])out.push("Requires a different power plant here");
 if(w)out.push((w.stage?ERAS[w.stage][0]+", ":"")+w.pop+" Population",w.site);
 if(gate.terrain==="coast")out.push("Coastal city");
 if(SpaceFlight.sequence.indexOf(q)>0)out.push("Finish first: "+ownName(SpaceFlight.sequence[SpaceFlight.sequence.indexOf(q)-1]));
 if(zoned(q)&&specialty(q))out.push("Specialty district slot");
 return out
}
function sources(k,s){
 const key=k==="tech"?"sci":"culture",items=towns(0).map(c=>[HexNames.city(c.name),income(c)[key]]);
 if(!items.length)return "";
 const delta=s.rate-items.reduce((sum,[,amt])=>sum+amt,0);
 if(delta>0)items.push([k==="tech"?"Minimum Science":"Policies and trade",delta]);
 return `<details class="rx-origin"><summary>${poolText[k]} +${s.rate} / turn · Sources</summary><div>${items.map(([n,x])=>`<span>${safe(n)} +${x}</span>`).join("")}</div></details>`
}
function render(k="tech",t=""){
 if(typeof document!=="undefined"&&document.querySelector(".rx-pick"))quicklist("off");
 const requested=!!t,tab=tabKinds.includes(k),p=G.ps[0],table=toKind(k),s=tab?status(0,k):null,pre=beforeCapital(0);
 if(tab&&!owns(table,t))t=s.target||s.options[0]||Object.keys(table).at(-1);
 const nav=tabKinds.map(kind=>button("tree:"+kind,tabText[kind],kind===k?"primary":"")).join("")+
  button("tree:gov","Government",k==="gov"?"primary":"")+button("help","Guide")+button("atlas:guide","Build")+button("atlas:goals","Victory");
 const old=$("content").querySelector(".rx-viewport"),prev=$("content").querySelector(".rx-sheet")?.dataset.kind;
 const oldScroll=[old?.scrollLeft||0,old?.scrollTop||0];watch?.disconnect();
 if(!tab){show("Government",`<div class="rx-sheet" data-kind="gov"><nav>${nav}</nav>${governmentMarkup()}</div>`);return}
 const track=path(k,t),known=learned(0,k,t),selectable=available(0,k,t),active=s.target===t,
   [label,,requires,description]=table[t],amount=p.researchProgress[k][t]||0,price=cost(0,k,t);
 const u=unlocks(k,t),steps=[...track].filter(a=>available(0,k,a)),next=following(k,t);
 const cross=k==="tech"?"civic":"tech",other=status(0,cross),currency=poolText[k];
 const plan=pathOrder(0,k,t),submitted=p.plans?.[k]===t;
 const open=G.end?"<small>Game over · reference only</small>":pre?"<div class='rx-current'>Preview · Found your capital to start research.</div>":known?"":active?`<div class="rx-current">Progress ${amount}/${price} · ${forecast(k,t,s)}${bar(amount,price,k==="civic"?"#e0a1c3":"#7fdbd8")}</div>`:selectable?button("learn:"+k+":"+t,(s.target?"Switch to ":k==="tech"?"Research ":"Study ")+""+label+" · "+forecast(k,t,s),"hot")+(amount?"<small>Previous progress: "+amount+" "+currency+"</small>":""):steps.length?`<div class="rx-chain"><small>First steps</small>${button("plan:"+k+":"+t,submitted?"Path queued":"Plan this path · "+plan.length+" steps","hot",submitted)}<div class="rx-links">${steps.map(a=>look(k,a,title(k,a)+" ›")).join("")}</div></div>`:"";
 const det=`<section class="rx-details" aria-live="polite">
  <div class="line"><h2>${seal(t)} ${label}</h2><b>${known?"Complete":price+" "+currency}</b></div>
  <div>${localText(description)}</div>${open}${p.plans?.[k]&&p.plans[k]!==s.target?`<div class="rx-current">Goal: ${title(k,p.plans[k])} · Remaining: ${pathOrder(0,k,p.plans[k]).length}  ${button("unplan:"+k,"Cancel path","small")}</div>`:""}
  ${boostDetail(k,t)}
  ${requires.length?`<div><small>Prerequisites · all required</small><div class="rx-links">${requires.map(a=>look(k,a,(learned(0,k,a)?"✓ ":"")+title(k,a))).join("")}</div></div>`:""}
  ${u.length?`<div class="rx-unlocks"><b>${known?"Related":"Unlocks"}</b>${u.map(a=>{
   const extra=a.q?needs(a.q,k):[];
   const route=a.action;
   return button(route,`<span>${a.label}${extra.length?"<small>Also needs "+extra.join(", ")+"</small>":""}</span><small>${a.kind} ›</small>`,"rx-pair")
  }).join("")}</div>`:""}
  ${next.length?`<div><small>Leads to</small><div class="rx-links">${next.map(a=>look(k,a)).join("")}</div></div>`:""}
  <div class="rx-note"><small>${stageWords[tableFor(k)[t][4]]} · Standard base cost ${tableFor(k)[t][5]} ${currency}</small>${u.length?"":"No direct unlocks in this version. "}${tableFor(k)[t][4]===8?"Future prerequisites depend on the map seed.":""}</div>
 </section>`;
 show(tabText[k],`<div class="rx-sheet rx-${k}" data-kind="${k}"><nav>${nav}${boostLink(k,true)}<span>${s.done} / ${s.total} complete</span></nav>
  <div class="rx-header"><div class="rx-source-row">${sources(k,s)||currency+" +0 / turn"}<span>Banked ${s.idle}${s.target?" · In progress"+(k==="tech"?": ":": ")+""+s.name+"":""}</span></div><small>${lineText[cross]}: ${other.name||(other.done===other.total?"Complete":"None selected")} · ${poolText[cross]} +${other.rate} / turn</small></div>
  <div class="rx-jumps"><span>Era</span>${stageWords.map((name,i)=>{const keys=Object.keys(tableFor(k)).filter(a=>tableFor(k)[a][4]===i);return look(k,keys.find(a=>available(0,k,a))||keys.find(a=>!learned(0,k,a))||keys[0],name,tableFor(k)[t][4]===i?"primary":"small")}).join("")}<input type="search" placeholder="Find ${lineText[k]}" aria-label="Find research" id="rx-locate" list="rx-search-tree"><datalist id="rx-search-tree">${Object.values(table).map(v=>'<option value="'+v[0]+'"></option>').join("")}</datalist></div>
  <div class="rx-body">${formGraph(k,t,track,s)}${det}</div>
  <div class="rx-footer">Gold lines show prerequisites. ✦ marks a boost. Select a later node to plan a path. Switching preserves progress. Costs scale with game speed. ${k==="civic"?"Studying civics does not spend accumulated Culture.":""}</div>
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
 const zhNames={"Mining":"采矿业","Irrigation":"灌溉","Sailing":"航海术","Archery":"箭术","Wheel":"轮子","Masonry":"砌砖","Writing":"写作","Animal Husbandry":"畜牧业","Astrology":"占星术","Pottery":"制陶术","Bronze Working":"铸铜术","Engineering":"工程","Currency":"货币","Construction":"建造","Iron Working":"炼铁术","Horseback Riding":"骑马","Mathematics":"数学","Celestial Navigation":"天文导航","Shipbuilding":"造船术","Castles":"城堡","Buttress":"扶壁","Machinery":"机械","Education":"教育","Military Engineering":"军事工程学","Stirrups":"马镫","Apprenticeship":"学徒","Military Tactics":"战术","Siege Tactics":"攻城术","Square Rigging":"横帆装置","Gunpowder":"火药","Metal Casting":"金属铸造","Mass Production":"批量生产","Astronomy":"天文学","Banking":"银行业","Printing":"印刷术","Cartography":"制图学","Ballistics":"弹道学","Industrialization":"工业化","Economics":"经济","Military Science":"军事学","Scientific Theory":"科学理论","Rifling":"膛线","Sanitation":"卫生设备","Steam Power":"蒸汽动力","Electricity":"电力","Flight":"飞行","Steel":"钢铁","Chemistry":"化学","Refining":"精炼","Replaceable Parts":"零件规格化","Combustion":"内燃机","Radio":"无线电","Computers":"电脑","Advanced Ballistics":"高级弹道学","Nuclear Fission":"核裂变","Synthetic Materials":"合成材料","Rocketry":"火箭研究","Combined Arms":"联合作战","Plastics":"塑料","Advanced Flight":"现代航空","Composites":"复合材料","Nuclear Fusion":"核聚变","Robotics":"机器人技术","Lasers":"激光","Nanotechnology":"纳米技术","Satellites":"卫星","Stealth Technology":"隐形技术","Telecommunications":"远程通信","Guidance Systems":"制导系统","Advanced Power Cells":"高级能量电池","Advanced AI":"高级人工智能","Seasteads":"海洋家园","Cybernetics":"控制论","Offworld Mission":"外星任务","Future Tech":"未来科技","Predictive Systems":"预报系统","Smart Materials":"智能材料","Early Empire":"帝国初期","Foreign Trade":"对外贸易","Code of Laws":"法典","State Workforce":"国家劳动力","Craftsmanship":"技艺","Military Tradition":"军事传统","Mysticism":"神秘主义","Defensive Tactics":"防御战术","Military Training":"军事训练","Recorded History":"历史记录","Theology":"神学","Drama and Poetry":"戏剧和诗歌","Games and Recreation":"游戏和娱乐","Political Philosophy":"政治哲学","Feudalism":"封建主义","Guilds":"公会","Mercenaries":"雇佣兵","Naval Tradition":"海军传统","Divine Right":"王权神授","Civil Service":"行政部门","Medieval Faires":"中世纪集市","Reformed Church":"归正会","The Enlightenment":"启蒙运动","Humanism":"人文主义","Exploration":"探索","Diplomatic Service":"外交部门","Mercantilism":"重商主义","Urbanization":"城市化","Opera and Ballet":"歌剧和芭蕾","Scorched Earth":"焦土策略","Nationalism":"民族主义","Civil Engineering":"土木工程","Colonialism":"殖民主义","Natural History":"自然历史","Conservation":"保护地球","Mass Media":"大众媒体","Mobilization":"动员","Nuclear Program":"核计划","Totalitarianism":"极权主义","Class Struggle":"阶级斗争","Suffrage":"选举权","Ideology":"意识形态","Capitalism":"资本主义","Rapid Deployment":"紧急部署","Cold War":"冷战","Space Race":"太空竞赛","Cultural Heritage":"文化遗产","Professional Sports":"职业体育","Distributed Sovereignty":"分散式主权","Environmentalism":"环境保护主义","Near Future Governance":"近未来治理","Globalization":"全球化","Social Media":"社交媒体","Venture Politics":"政治冒险","Optimization Imperative":"最优化命令","Exodus Imperative":"必要性远征","Smart Power Doctrine":"巧实力主义","Global Warming Mitigation":"全球变暖减缓学","Future Civic":"未来市政","Cultural Hegemony":"文化霸权","Information Warfare":"信息战"};
 const jump=()=>{const str=query.value.trim().toLowerCase();if(!str)return;const key=Object.keys(table).find(a=>title(k,a).toLowerCase()===str||zhNames[title(k,a)]===str)||Object.keys(table).find(a=>title(k,a).toLowerCase().startsWith(str))||Object.keys(table).find(a=>title(k,a).toLowerCase().includes(str));if(key){query.onchange=null;render(k,key)}else query.placeholder="No match"};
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
 add("first","Basics","Your first city",pre?"Awaiting capital":"Capital founded","Settle on clear land without a resource or tribal village, at least three tiles from any other city. Then pick a technology, a civic and a city project. Enter handles the next task. Shift + Enter lets you confirm the end of the turn with tasks outstanding.","manual","Open controls","settler movement next task shortcuts");
 add("scout","Basics","Vision and first contact","Exploration","Send units to explore. Meeting a unit reveals its civilization, not its capital. Cities outside your sight show the last information you saw. Scout again for an update.","","","contact fog discovery diplomacy civilization");
 add("research","Basics","Technology and civics","Parallel research","Science advances one technology while Culture advances one civic. Unassigned yields are banked. Switching keeps progress on the previous choice. Choose a later node to queue prerequisites. Active Eurekas and Inspirations usually cut costs by 40%, or 50% for China. Unsupported boosts are for reference only.","tree:tech","Open Tech Tree","research unlock prerequisite culture science switch");
 add("adjacencies","Basics","District adjacency","Press A","A Market goes inside a Commercial Hub, not on another tile. Water infrastructure raises Production in nearby Industrial Zones. The guide shows placement examples and sources of adjacency.","adjacency","Adjacency guide","bonus placement Market Harbor Campus Industrial Zone Aqueduct Canal Dam");
 add("ring","Basics","Districts and borders","Three rings","Build on land or water owned by this city within three tiles of its center. Avoid resources, improvements and tribal villages. Culture expands your borders, or you can buy adjacent tiles. Each city gets one specialty slot at Population 1, then one more at 4, 7, 10 and 13. Queued projects count. Aqueducts, Dams, Canals, Neighborhoods, Spaceports and wonders do not.","atlas:guide:college","View districts","district planning placement territory tile expansion purchase");
 add("city","Basics","Population and Housing","City growth","Each citizen works one tile and consumes one Food. Shortages cause starvation. With just one spare Housing, only half the Food surplus goes toward growth. At capacity, only a quarter does. Build Aqueducts and Granaries for more Housing.","empire","View my cities","city amenities citizens population food");
 add("harvest","Basics","Stockpiles and resources","Resources & villages","Click Resources & villages above the minimap. Pick a symbol, then click a known location. Only villages give rewards on arrival. Citizens collect tile yields; matching improvements in your territory automatically supply luxuries and strategic resources. Research reveals strategic resources.","mapGuide","See explored locations","improvements resources citizens supplies");
 add("accord","Basics","Trade and borders","Diplomacy","Meet a neighbor and complete Foreign Trade. Then negotiate a deal in Diplomacy. Trade does not fully open borders. A Market or Lighthouse adds trade capacity once per city.","tree:civic:trade","View Foreign Trade","trade deals relations gold treaties");
 add("walk","Basics","Movement and defense","Map orders","Select a unit, point at a destination to preview the route, then right-click to give the order. Entering hostile melee control ends movement for the turn, except for cavalry. Preview unit health and city defenses before battle. Ranged attacks alone cannot capture a city. Send in a melee unit.","empire","Find my units","move route combat war siege archer zone of control");
 add("victory","Basics","Victory conditions","How to win","Check which victories are active and how to achieve each one.","victory","View victories","science domination conquest score victory");
 for(const k of tabKinds){
  const s=status(0,k);
  for(const [t,[name,,req,desc]] of Object.entries(k==="tech"?tech:civic)){
   const state=mark(k,t),price=cost(0,k,t);
   const info=stateName(state)+" · "+price+" "+poolText[k]+(!pre&&!G.end&&available(0,k,t)?" · "+forecast(k,t,s):"");
   const intro=localText(toKind(k)[t][3])+" "+(req.length?"Requires: "+req.map(x=>title(k,x)).join(", ")+". ":"");
   add(k+t,lineText[k],name,info,intro+(unlocks(k,t).length?"Related: ":"")+benefits(k,t,20)+"."+(boost[k][t]?" "+boostWord(k)+": "+reasonText(k,t):""),"tree:"+k+":"+t,"Find in "+tabText[k],"Research "+poolText[k]);
  }
 }
 for(const q of Object.keys(ITEMS)){
  if(q==="trade")continue;
  const [base,price,,desc,mp,pow,hp]=ITEMS[q],metal=stockCost(q),gate=gateData(q),req=needs(q);
  const priceText=(price?price+" Production":"Continuous")+(metal?" · "+metal+" "+(learned(0,"tech",Resource14.defs[stockKind(q)].tech)?GOODS[stockKind(q)]:"strategic resources"):"");
  const baseInfo=mp?`Movement ${mp}, Strength ${pow}, Health ${hp}. `:zoned(q)&&ZONES[q][2]&&YIELDS[ZONES[q][1]]?`Base ${YIELDS[ZONES[q][1]]} +${ZONES[q][2]}. `:"";
  const blocked=tabKinds.some(k=>gate[k]&&!learned(0,k,gate[k]));
  const descText=CIV.describe(0,q).replaceAll("Water District","Aqueduct")+(q==="guard"?" After Iron Working, spend 32 Gold and 2 Iron in friendly territory to upgrade to "+ownName("heavy")+".":"");
  add("item"+q,group(q),ownName(q),priceText,baseInfo+descText+(req.length?" "+(blocked?"Research missing · ":"")+"Requires: "+req.join(", ")+".":""),"atlas:guide:"+q,"Details",base);
 }
 const improvements={quarry:"Stone grants +1 Production. A Quarry adds +1, then another +1 each for Gunpowder, Rocketry and Predictive Systems. Each Quarry adds +1 Production to adjacent Industrial Zones.",farm:"+2 Food on land without another suitable improvement.",mine:"+2 Production on hills or a mineable resource.",mill:"+1 Production and +1 Food on woods.",plantation:"+2 Gold and +1 Food on suitable resources.",saltern:"+2 Gold and +1 Production on Salt."};
 Object.assign(improvements,{pasture:"+1 Production.",camp:"+2 Gold.",fishery:"+1 Food.",oilWell:"+2 Production."});
 for(const [id,name] of Object.entries(IMP)){
  const gate=improveTech[id];
  add("land"+id,"Improvement",name,gate?"Requires "+title("tech",gate):"No tech required",improvements[id]+" A Builder improves the tile. Citizens collect yields; matching luxury or strategic resources enter the stockpile automatically.",gate?"tree:tech:"+gate:"atlas:guide:builder",gate?"Prerequisite":"View Builder")
 }
 for(const [id,[name,gate,gold,iron]] of Object.entries(ARMY_GRADE)){
  add("grade"+id,"Upgrade",name,gold+" Gold"+(iron?" · "+iron+" Iron":""),ownName(id)+" upgrade. After "+title("tech",gate)+", upgrade in friendly territory with movement remaining. Grants +1 Strength and +2 maximum Health.","tree:tech:"+gate,"Prerequisite","army unit")
 }
 for(const [id,[name,,desc]] of Object.entries(CARDS)){
  const gate=cards[id];
  add("card"+id,"Policy",name,p.pol.includes(id)?"Active":policyGate(0,id)?.text||"Unlocked",localText(desc)+(gate?" Requires civic: "+title("civic",gate)+".":" Available from the start."),gate?"tree:civic:"+gate:pre?"":"civ",gate?"View civic":"Manage policies")
 }
 for(const [id,[name,gate,slots,desc]] of Object.entries(governments)){
  add("gov"+id,"Government",name,(slots+CIV.slotBonus(0))+" policy slots",desc+(gate?" Requires civic: "+title("civic",gate)+".":""),"tree:gov","Governments")
 }
 const labels=["All",...new Set(entries.map(x=>x.cat))];
 show("Encyclopedia",`<div class="rx-book">
   <div class="rx-search">
    <input id="rx-query" aria-label="Search encyclopedia" placeholder="Search names, prerequisites or effects" type="search" autocomplete="off">
    ${button("manual","Controls","small")}${button("atlas:guide","Build Guide","small")}</div>
   <div class="rx-filters">${labels.map((l,i)=>`<button type="button" data-cat="${i}" aria-pressed="${!i}">${l}</button>`).join("")}</div>
   <div class="rx-result-count" aria-live="polite"></div><div class="rx-results"></div>
  </div>`);
 const el=$("content").querySelector(".rx-book"),input=el.querySelector("input"),results=el.querySelector(".rx-results");
 let category=0;
 const refresh=()=>{
  const words=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list=entries.filter(o=>(!category||labels[category]===o.cat)&&words.every(w=>[o.label,o.cat,o.stat,o.body,o.tags].join(" ").toLowerCase().includes(w)));
  list.sort((a,b)=>Number(b.label.toLowerCase()===input.value.toLowerCase())-Number(a.label.toLowerCase()===input.value.toLowerCase())||Number(b.label.toLowerCase().includes(input.value.toLowerCase()))-Number(a.label.toLowerCase().includes(input.value.toLowerCase())));
  el.querySelector(".rx-result-count").textContent=list.length+" results · Costs reflect this game. Check city production for terrain and local requirements.";
  results.innerHTML=list.map(d=>`<article data-entry="${d.id}"><small>${d.cat} / ${safe(d.stat)}</small><b>${safe(d.label)}</b><p>${safe(d.body)}</p>${d.action?button(d.action,d.link+" ›","rx-book-link"):""}</article>`).join("")||"<div>No results. Try a shorter term or select All.</div>";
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
 if(a==="manual"){show("Controls",guide());return true}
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
