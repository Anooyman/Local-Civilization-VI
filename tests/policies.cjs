// Offline policy fixtures: cross-check civic dependencies, seats, upgrades, production and load validation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const files=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script[^>]+src="([^"]+)"/g)].map(x=>x[1]);
const source=files.slice(0,files.indexOf("game/progression.js")+1).map(n=>fs.readFileSync(path.join(root,n),'utf8')).join('\n');
function test(){
 const setup=(civ='rome')=>newMap({seed:1,civ,mode:0,size:'small',ai:2,speed:'quick',type:'heartland',startStyle:'developed'});
 const grant=t=>{const p=G.ps[0];if(!t||p.civic.includes(t))return;RESEARCH.civic[t][2].forEach(grant);p.civic.push(t)};
 setup();
 const p=G.ps[0],c=towns(0)[0];
 assert(valid(G));assert(!choosePolicy(0,['urban']));
 grant('law');assert.equal(Policy.mask(0),'me');
 assert(choosePolicy(0,['urban']));assert(!choosePolicy(0,['urban','godKing']));
 assert.equal(total(0).prod,total(0,[]).prod+1);
 assert.equal(total(0).gold,total(0,[]).gold);
 assert.equal(total(0,['godKing']).faith,1);
 assert.equal(total(0,['godKing']).gold,total(0,[]).gold+1);
 assert.equal(Policy.cost(0),10);
 p.reform=G.turn;
 assert(!RESEARCH.setGovernment(0,'commons'));grant('politics');
 assert(RESEARCH.setGovernment(0,'commons'));assert.equal(Policy.mask(0),'eedw');
 assert(choosePolicy(0,['urban','godKing','discipline','league']));assert(valid(G));
 assert.equal(Policy.seats(0,p.pol).places[3].key,'discipline');
 assert(!choosePolicy(0,['discipline','survey']));
 grant('enlightenment'); assert(!valid(G));Policy.prune(0);assert(!p.pol.includes('urban'));assert(valid(G));
 const kinds={agoge:['guard',50],feudalContract:['bow',50],grande:['heavy',50],militaryFirst:['spear',50],maritime:['galley',100],chivalry:['horse',50],veterancy:['upcamp2',30],limes:['wall',100],colonization:['settler',50],publicWorks:['builder',30],corvee:['wWeir',15],skyscrapers:['wOrbit',15]};
 for(const [id,[q,n]] of Object.entries(kinds))assert.equal(extraProd(q,[id],100,c),n,id);
 assert.equal(extraProd('wOrbit',['corvee'],100,c),0);
 assert.equal(extraProd('horse',['agoge'],100,c),0);
 assert.equal(unitMaintenance({type:'heavy'},['conscription']),1);
 assert.equal(unitMaintenance({type:'heavy'},['levee']),0);
 assert.equal(unitMaintenance({type:'scout'},['levee']),0);
 const atIndex=near(c.i,3).find(i=>dist(c.i,i)===2),price=landPrice(c,atIndex);
 p.pol=['landSurvey'];assert.equal(landPrice(c,atIndex),Math.round(price*.8));
 p.pol=['modernization'];const cost=upgradeTerms({type:'guard',f:0});assert.equal(cost.gold,16);assert.equal(cost.iron,1);
 assert.equal(Policy.kList.length,49);
 for(const [id,entry] of Object.entries(Policy.entries)){
  for(const key of [entry[2],entry[4]].flat().filter(Boolean))assert.ok(RESEARCH.civic[key],key);
  if(entry[5])assert.ok(Policy.governments[entry[5]]);
 }
 for(const [id,[name,req,n]] of Object.entries(Policy.governments)){
  if(req)assert(RESEARCH.civic[req],name);
  assert.equal(Policy.mask(0,G,id).length,n);
 }
 setup('greece');grant('law');assert.equal(Policy.mask(0),'mew');assert(choosePolicy(0,['urban','godKing','survey']));assert(valid(G));
 setup('china');grant('feudalism');
 assert(choosePolicy(0,['serfdom']));const builder=unit(0,towns(0)[0].i,'builder');assert.equal(builder.uses,6);assert(valid(G));
 // This turn's planned production must remain intact on the turn its card expires.
 setup();grant('work');const a=G.ps[0],city=towns(0)[0];
 assert(choosePolicy(0,['agoge']));RESEARCH.civic.feudalism[2].forEach(grant);
 assert(RESEARCH.start(0,'civic','feudalism'));a.cp=RESEARCH.cost(0,'civic','feudalism');
 const expected=projectRate(city);assert(expected>income(city).prod);economy(0);
 assert.equal(city.work,expected);assert(!a.pol.includes('agoge'));assert(valid(G));
 console.log("Policies: 49 civic keys, 13 seat layouts, swaps, obsolescence, Greek wildcard, charges, prices, production and saves OK.");
}
vm.runInNewContext(source+"\n;("+test.toString()+")();",{assert,console},{timeout:30000});
