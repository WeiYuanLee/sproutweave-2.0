import test from 'node:test';import assert from 'node:assert/strict';import{Island,cells,isCell}from '../src/rules.js';
test('valid terrain cells and initial object positions',()=>{const a=new Island;assert.ok(cells.length>40);for(const k of a.objects.keys())assert.ok(isCell(...k.split(',').map(Number)))});
test('placement atomic; rejects occupied/invalid positions and tools',()=>{const a=new Island;assert.equal(a.place(0,0,'tree'),true);assert.equal(a.place(0,0,'rock'),false);assert.equal(a.place(9,9,'tree'),false);assert.equal(a.place(1,0,'bad'),false);assert.equal(a.planted,1)});
test('goal and undo/reset restore state',()=>{const a=new Island;for(let x=-2;x<=2;x++)assert.ok(a.place(x,0,'flower'));assert.ok(a.complete);assert.ok(a.undo());assert.equal(a.complete,false);assert.equal(a.objects.has('2,0'),false);a.reset();assert.equal(a.planted,0);assert.equal(a.objects.size,9);assert.equal(a.undo(),false)});
import {groups,lakeLevels,waterOutline,ground} from '../src/terrain.js';
test('adjacent lakes share level/edge, undo separates; diagonal not connected',()=>{
 const a=new Island;a.objects=new Map();assert.ok(a.place(0,0,'water'));assert.ok(a.place(1,0,'water'));assert.ok(a.place(2,1,'water'));
 assert.deepEqual(groups(a.objects,'water').map(g=>g.length).sort(),[1,2]);const levels=lakeLevels(a.objects);assert.equal(levels.get('0,0'),levels.get('1,0'));
 assert.ok(waterOutline(a.objects,0,0).some(([x])=>x===.5));assert.ok(waterOutline(a.objects,1,0).some(([x])=>x===.5));
 a.undo();a.undo();assert.deepEqual(groups(a.objects,'water').map(g=>g.length),[1]);
});
test('terrain height deterministic and bounded',()=>{for(const {x,z} of cells){const h=ground(x,z);assert.equal(h,ground(x,z));assert.ok(h>=.15&&h<.5)}});
import {Challenge,CHALLENGES,ecology} from '../src/ecology.js';
test('every tutorial challenge has a valid three-star solution and deterministic complete undo',()=>{
 for(let i=0;i<CHALLENGES.length;i++){const g=new Challenge(i),before=[...g.objects];for(const [x,z] of CHALLENGES[i].solution){const p=g.preview(x,z,g.nextTool),score=g.metrics.score;assert.ok(g.place(x,z,g.nextTool));assert.equal(p.delta,g.metrics.score-score)}assert.equal(g.stars,3,i);assert.ok(g.complete);assert.equal(g.place(0,3,'rock'),false);while(g.undo()){}assert.deepEqual([...g.objects],before);assert.equal(g.stars,0)}
});
test('disconnected trees, flowers and water are not habitats; visitors follow actual habitat',()=>{
 const o=new Map([['0,0','tree'],['1,1','tree'],['2,2','tree'],['-1,0','water'],['-2,0','water']]);assert.equal(ecology(o).forest,0);assert.equal(ecology(o).wetland,0);o.set('-1,1','flower');assert.equal(ecology(o).wetland,1);assert.equal(ecology(o).animals[0].kind,'frog')
});
test('challenge inventory, preview and invalid placement are atomic',()=>{
 const g=new Challenge();assert.equal(g.place(0,0,'rock'),false);const p=g.preview(0,0,'tree');assert.equal(g.objects.size,0);assert.equal(p.delta,2);assert.ok(g.place(0,0,'tree'));assert.equal(g.place(0,0,'tree'),false);assert.equal(g.history.length,1);g.undo();assert.equal(g.nextTool,'tree')
});
import {fresh,HomeIsland,validate,currency,claim,expand,unlocked,read,write,SAVE_KEY,benchmarkProfile} from '../src/profile.js';
const solved=i=>{let g=new Challenge(i);for(const [x,z] of g.level.solution)g.place(x,z,g.nextTool);return g};
test('reward once, best star persists, home and challenge stay independent',()=>{
 const p=fresh(),h=new HomeIsland(p);assert.ok(!h.place(-1,0,'rock'));assert.ok(claim(p,solved(0)));assert.equal(claim(p,solved(0)),false);assert.equal(currency(p),1);assert.ok(h.place(-1,0,'rock'));assert.equal(p.home.objects.length,3);assert.ok(!solved(0).objects.has('-1,0'));assert.ok(!claim(p,new Challenge(1)));assert.equal(currency(p),1);assert.ok(h.remove(-1,0));assert.ok(h.undo());assert.equal(h.objects.get('-1,0'),'rock')
});
test('expansion consumes rewards, unlocks cells; save is schema validated and isolated',()=>{
 const p=fresh(),h=new HomeIsland(p);assert.ok(!h.place(3,0,'tree'));assert.ok(!expand(p));claim(p,solved(0));claim(p,solved(2));assert.ok(expand(p));assert.equal(currency(p),0);assert.ok(h.place(3,0,'water'));const q=validate(JSON.parse(JSON.stringify(p)));assert.deepEqual(q,p);assert.ok(unlocked(q).includes('water'));assert.throws(()=>validate({...q,version:99}));assert.throws(()=>validate({...q,home:{stage:2,objects:[]}}));assert.throws(()=>validate({...q,home:{stage:1,objects:[['99,99','tree']]}}))
});
test('localStorage errors and malformed saves are recoverable without overwrite',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};const p=fresh();assert.ok(write(store,p));assert.deepEqual(read(store).profile,p);m.set(SAVE_KEY,'bad');assert.ok(read(store).error);assert.equal(m.get(SAVE_KEY),'bad');assert.equal(write({setItem(){throw Error('quota')}},p),false)
});
import {observe,discover,SPECIES} from '../src/discoveries.js';
const habitatObjects=new Map([['-2,-2','tree'],['-2,-1','tree'],['-1,-1','tree'],['0,0','flower'],['1,0','flower'],['2,0','flower'],['0,2','flower'],['1,2','flower'],['2,2','flower'],['1,-1','water'],['2,-1','water'],['3,-1','water'],['4,0','rock']]);
test('seasonal visitors, stable collection, six deterministic discoveries',()=>{
 let p=fresh();let spring=observe(habitatObjects,'spring');assert.equal(spring.length,4);assert.ok(spring.some(a=>a.id==='mossfawn'));assert.equal(discover(p,spring).length,4);assert.equal(discover(p,spring).length,0);let autumn=observe(habitatObjects,'autumn');assert.ok(!autumn.some(a=>a.id==='mossfawn'));assert.equal(discover(p,autumn).length,1);let winter=observe(habitatObjects,'winter');assert.equal(discover(p,winter).length,1);assert.equal(p.collections.length,6);assert.equal(SPECIES.length,9);assert.equal(observe(new Map(),'winter').length,0);assert.equal(p.collections.length,6)
});
test('v1 save migrates to v8 without losing home or rewards; invalid season is rejected',()=>{
 const p=fresh();claim(p,solved(0));const old={...p,version:1};delete old.season;const migrated=validate(old);assert.equal(migrated.version,8);assert.deepEqual(migrated.home,p.home);assert.deepEqual(migrated.challenges,p.challenges);assert.equal(migrated.season,'spring');assert.throws(()=>validate({...p,season:'nonsense'}))
});
import {rotatingLevel,period,ACHIEVEMENTS} from '../src/content.js';
import {translate} from '../src/i18n.js';
test('daily and weekly deterministic and solvable over a full year, no seed farming',()=>{
 const p=fresh();for(let i=0;i<366;i++){const date=new Date(Date.UTC(2027,0,1+i));for(const kind of ['daily','weekly']){const r=rotatingLevel(kind,date);assert.deepEqual(r,rotatingLevel(kind,date));const g=new Challenge();g.loadRotating(r,kind);for(const [x,z] of r.level.solution)assert.ok(g.place(x,z,g.nextTool));assert.equal(g.stars,3);claim(p,g);claim(p,g);assert.equal(currency(p),0)}}assert.ok(Object.keys(p.records).length<=120);assert.ok(ACHIEVEMENTS[4][2](p));assert.ok(ACHIEVEMENTS[5][2](p));assert.notEqual(period('daily',new Date('2027-01-01')).id,period('daily',new Date('2027-01-02')).id)
});
test('v2 migration preserves collections; settings and translated strings',()=>{const p=fresh();p.collections=['fernfin'];const old={...p,version:2};delete old.settings;delete old.records;const migrated=validate(old);assert.deepEqual(migrated.collections,['fernfin']);assert.equal(migrated.settings.sound,false);assert.equal(translate('永久主島','en'),'Home Island');assert.equal(translate('森林','zh-Hant'),'森林');assert.throws(()=>validate({...p,settings:{...p.settings,quality:'bad'}}))});
import {createCloudAdapter} from '../src/platform.js';
test('cloud adapter awaits load, serializes without locale, deduplicates writes and blocks invalid loads',async()=>{
 const calls=[],api={IN_PLAYABLES_ENV:true,game:{firstFrameReady:()=>calls.push('first'),gameReady:()=>calls.push('ready'),loadData:async()=>{calls.push('load');return JSON.stringify({...fresh(),version:2})},saveData:async s=>{calls.push(JSON.parse(s))}},system:{getLanguage:async()=> 'en-US',isAudioEnabled:()=>false}};
 const cloud=createCloudAdapter(api);assert.equal(await cloud.save(fresh()),false);await cloud.prepare();assert.deepEqual(calls,['first','load']);assert.equal(cloud.profile.settings.lang,'en');assert.equal(cloud.audio,false);cloud.ready();assert.equal(await cloud.save(cloud.profile),true);assert.equal(await cloud.save(cloud.profile),true);assert.equal(calls.length,4);assert.ok(!('lang' in calls[3].settings));
 api.game.loadData=async()=>{throw Error('failed')};const bad=createCloudAdapter(api);await bad.prepare();assert.ok(bad.error);assert.equal(await bad.save(fresh()),false)
});

test('low 3D caps backing-buffer pixels without altering input/CSS geometry',async()=>{
 const {renderRatio,LOW_PIXEL_BUDGET,HIGH_PIXEL_BUDGET}=await import('../src/performance.js');
 for(const [w,h,dpr] of [[1280,800,1],[390,844,2],[844,390,2],[2160,1440,3]]){
  const r=renderRatio(w,h,dpr,'low');
  assert.ok(w*h*r*r<=LOW_PIXEL_BUDGET+.01);
  assert.ok(r<=.85);
  assert.ok(w*h*renderRatio(w,h,dpr,'high')**2<=HIGH_PIXEL_BUDGET+.01);
  assert.ok(renderRatio(w,h,dpr,'high')>=r);
  assert.equal(renderRatio(w,h,dpr,'low',false),Math.min(dpr,.85));
 }
});

test('full benchmark profile is valid, complete, distinct and has the maximum legal cells',async()=>{
 const {benchmarkProfile,validate,HomeIsland}=await import('../src/profile.js');
 const a=benchmarkProfile(),b=benchmarkProfile();
 assert.deepEqual(validate(a),a);
 const home=new HomeIsland(a);
 assert.equal(home.objects.size,59);assert.equal(home.capacity,59);
 assert.ok(home.remove(0,0));assert.equal(b.home.objects.length,59);
});


test('world metadata migrates v3 without loss; environment cycles independently',async()=>{
 const {cycleWorld,defaultWorld,plantLook,flowSegments,worldPalette}=await import('../src/world.js');const p=fresh(),old={...p,version:3};delete old.world;const q=validate(old);assert.deepEqual(q.world,defaultWorld());assert.deepEqual(q.home,p.home);
 q.world=cycleWorld(q.world,'time');q.world=cycleWorld(q.world,'weather');assert.deepEqual(q.world,{time:'dusk',weather:'rain'});assert.deepEqual(validate(q),q);assert.throws(()=>validate({...q,world:{time:'bad',weather:'rain'}}));assert.notEqual(worldPalette(q.world).sky,worldPalette(defaultWorld()).sky);
 const o=new Map([['0,0','tree'],['1,0','tree'],['0,1','tree'],['-1,0','water'],['-1,1','water']]);assert.equal(plantLook(0,0,o).growth,'mature');assert.notDeepEqual(plantLook(0,0,o,'spring').canopy,plantLook(0,0,o,'autumn').canopy);assert.equal(flowSegments(o).length,1);
});

import {EXPEDITIONS,expeditionConfig,BIOMES} from '../src/expeditions.js';
test('eight distinct expedition missions solve, undo, reward exactly once, and preserve original records',()=>{
 const p=fresh(),before=[...p.home.objects];assert.equal(EXPEDITIONS.length,8);assert.equal(new Set(EXPEDITIONS.map(e=>e.biome)).size,8);
 for(const e of EXPEDITIONS){const g=new Challenge();g.loadRotating(expeditionConfig(e.id),'expedition');assert.equal(g.special.id,e.id);assert.ok(BIOMES[e.biome]);assert.equal(claim(p,g),false);for(const [x,z] of e.solution){const n=g.metrics.score;const forecast=g.preview(x,z,g.nextTool);assert.ok(g.place(x,z,g.nextTool));assert.equal(forecast.delta,g.metrics.score-n)}assert.equal(g.stars,3,e.id);assert.ok(claim(p,g));assert.equal(claim(p,g),false);assert.ok(g.undo());assert.equal(g.complete,false);assert.equal(claim(p,g),false);assert.deepEqual(p.home.objects,before)}
 assert.equal(currency(p),8);assert.equal(Object.keys(p.records).length,0);assert.equal(Object.keys(p.challenges).length,0);assert.ok(expand(p));assert.ok(expand(p));assert.equal(currency(p),3);assert.deepEqual(validate(p),p);assert.throws(()=>validate({...p,expeditions:{bad:3}}));assert.throws(()=>validate({...p,expeditions:{sunreef:1}}));
 const old={...fresh(),version:4};delete old.expeditions;assert.deepEqual(validate(old).expeditions,{});assert.throws(()=>expeditionConfig('bad'));
});

import {makeRoute,visitorPose} from '../src/behavior.js';
test('weather and time unlock three rare observations, legacy collections remain valid, routes stay in habitat',()=>{
 const p=fresh();p.home.stage=2;p.challenges=Object.fromEntries(Array.from({length:5},(_,i)=>[String(i),{stars:3,claimed:true}]));
 const o=new Map([['-2,-2','tree'],['-2,-1','tree'],['-1,-1','tree'],['0,0','flower'],['1,0','flower'],['2,0','flower'],['0,2','flower'],['1,2','flower'],['2,2','flower'],['1,-1','water'],['2,-1','water'],['3,-1','water'],['4,0','rock']]);p.home.objects=[...o];
 assert.equal(observe(o,'spring').length,4);p.world={time:'day',weather:'rain'};let a=observe(o,'spring',p.world);assert.ok(a.some(v=>v.id==='rainnewt'));discover(p,a);assert.equal(p.journal.rainnewt.weather,'rain');
 p.season='autumn';p.world={time:'dusk',weather:'clear'};a=observe(o,p.season,p.world);assert.ok(a.some(v=>v.id==='amberglow'));discover(p,a);p.season='winter';p.world={time:'night',weather:'clear'};a=observe(o,p.season,p.world);assert.ok(a.some(v=>v.id==='moonheron'));discover(p,a);assert.equal(p.collections.length,9);assert.equal(p.journal.moonheron.time,'night');assert.deepEqual(validate(p),p);
 const water=lakeLevels(o);for(const v of a){const route=makeRoute(v,o);assert.ok(route.length>=1&&route.length<=2);if(route.length===2){const [x,z]=route[0].split(',').map(Number),[nx,nz]=route[1].split(',').map(Number);assert.equal(Math.abs(x-nx)+Math.abs(z-nz),1);assert.equal(o.get(route[0]),o.get(route[1]))}const states=new Set();for(let n=0;n<120;n++){const pose=visitorPose(v,route,n/10,water,{time:'day',weather:'clear'});states.add(pose.state);assert.ok(Math.abs(pose.x)<=1&&Math.abs(pose.z)<=1&&Number.isFinite(pose.y));assert.ok(route.includes(pose.cell))}assert.equal(states.size,3);if(v.kind==='bird'||v.kind==='gull')assert.equal(visitorPose(v,route,4,water,p.world).state,'rest')}
 const old={...p,version:5};delete old.journal;assert.deepEqual(validate(old).journal,{});assert.throws(()=>validate({...p,journal:{bad:{season:'winter',time:'night',weather:'clear'}}}));
});

import {DECOR_TOOLS,extendedCell,extendedCells,homeCapacity} from '../src/homestead.js';
test('fourth home stage adds 20 legal cells, four decor tools keep ecology unchanged and preserve save',()=>{
 const p=fresh(),h=new HomeIsland(p);assert.equal(h.capacity,15);assert.equal(h.place(1,0,'path'),false);assert.equal(homeCapacity(2),59);assert.equal(homeCapacity(3),79);assert.equal(extendedCells.length,79);assert.ok(extendedCell(5,0)&&!isCell(5,0));
 for(let i=0;i<8;i++)claim(p,solved(i));const g=new Challenge();g.loadRotating(expeditionConfig('sunreef'),'expedition');for(const [x,z] of g.level.solution)g.place(x,z,g.nextTool);claim(p,g);
 assert.equal(currency(p),9);assert.ok(expand(p));assert.ok(expand(p));assert.equal(h.capacity,59);assert.equal(h.place(5,0,'path'),false);assert.ok(expand(p));assert.equal(h.capacity,79);assert.equal(currency(p),0);assert.equal(expand(p),false);
 const score=ecology(h.objects);for(let i=0;i<4;i++){const [x,z]=[[-5,0],[5,0],[0,4],[0,-4]][i];assert.ok(h.place(x,z,DECOR_TOOLS[i]))}assert.deepEqual(ecology(h.objects),score);assert.equal(h.place(5,0,'tree'),false);assert.ok(h.remove(5,0));assert.ok(h.undo());assert.equal(h.objects.get('5,0'),'boardwalk');assert.ok(h.undo());assert.equal(h.objects.has('0,-4'),false);assert.deepEqual(validate(p),p);assert.throws(()=>validate({...p,version:6}));assert.throws(()=>validate({...p,home:{stage:3,objects:[['6,0','path']]}}));const full=benchmarkProfile(true);assert.equal(full.home.stage,3);assert.equal(full.home.objects.length,79);assert.equal(currency(full),0)
});

import {emptyJourney,addPeriod,hasPeriod,rangeCount,seasonStamps,validateJourney,parsePeriodId} from '../src/journey.js';
import {nextReset,SEASONAL} from '../src/content.js';
test('seasonal quarter UTC boundaries, four original missions and deterministic mirror solutions',()=>{
 assert.equal(SEASONAL.length,4);const names=new Set();const p=fresh();
 for(let y=2024;y<2030;y++)for(let m=0;m<12;m+=3){
  const d=new Date(Date.UTC(y,m,1)),r=rotatingLevel('seasonal',d),g=new Challenge();names.add(r.level.name);
  assert.equal(nextReset('seasonal',d).toISOString(),new Date(Date.UTC(y,m+3,1)).toISOString());
  assert.notEqual(period('seasonal',new Date(d-1)).id,r.id);
  assert.deepEqual(r,rotatingLevel('seasonal',new Date(Date.UTC(y,m+1,15))));
  g.loadRotating(r,'seasonal');for(const [x,z] of r.level.solution)assert.ok(g.place(x,z,g.nextTool));assert.equal(g.stars,3,r.level.name);assert.ok(claim(p,g));assert.equal(claim(p,g),false)
 }
 assert.equal(names.size,4);assert.equal(rangeCount(p.journey,'seasonal'),24);assert.deepEqual(seasonStamps(p.journey),[0,1,2,3]);assert.equal(currency(p),0);assert.ok(ACHIEVEMENTS[8][2](p));assert.deepEqual(validate(p),p);
 assert.equal(nextReset('daily',new Date('2027-01-03T23:59:59Z')).toISOString(),'2027-01-04T00:00:00.000Z');
 assert.equal(nextReset('weekly',new Date('2027-01-03T23:59:59Z')).toISOString(),'2027-01-04T00:00:00.000Z');
 assert.notEqual(period('weekly',new Date('2027-01-03T23:59:59Z')).id,period('weekly',new Date('2027-01-04T00:00:00Z')).id)
});
test('journey exact compact counts survive record pruning, deduplication and v7 migration',()=>{
 const j=emptyJourney();for(const t of [4,2,3,8,6,7,5,10,0,1,9])assert.ok(addPeriod(j,'daily',t));assert.equal(addPeriod(j,'daily',5),false);assert.deepEqual(j.daily,[[0,10]]);assert.equal(rangeCount(j,'daily'),11);assert.ok(hasPeriod(j,'daily',0));assert.deepEqual(validateJourney(j),j);assert.throws(()=>validateJourney({...j,daily:[[0,1],[2,4]]}));assert.equal(parsePeriodId('daily-01'),null);assert.equal(parsePeriodId('daily-999999999999999999'),null);
 const old={...fresh(),version:7,records:{'daily-20000':3,'weekly-2800':2}};delete old.journey;const q=validate(old);assert.deepEqual(q.journey,{daily:[[20000,20000]],weekly:[[2800,2800]],seasonal:[]});assert.deepEqual(q.records,old.records);
 const p=fresh();for(let i=0;i<100;i++){assert.ok(claim(p,{complete:true,stars:3,special:{kind:'daily',id:'daily-'+(20000+i)}}))}
 assert.equal(Object.keys(p.records).length,60);assert.equal(rangeCount(p.journey,'daily'),100);assert.equal(claim(p,{complete:true,stars:3,special:{kind:'daily',id:'daily-20000'}}),false);assert.equal(rangeCount(p.journey,'daily'),100);assert.equal(currency(p),0);assert.equal(claim(p,{complete:true,stars:3,special:{kind:'weekly',id:'daily-999'}}),false);assert.deepEqual(validate(p),p);assert.throws(()=>validate({...p,journey:emptyJourney()}))
});
import {isCoastalCell} from '../src/ecology.js';
import {guideCells,objectiveCount,newlyArrived} from '../src/guidance.js';
test('coastal guide agrees exactly with scoring, and previews are non-mutating',()=>{
 const g=new Challenge(3),guides=guideCells(g.objects,'rock');
 for(const {x,z} of cells){if(g.objects.has(x+','+z))continue;const p=g.preview(x,z,'rock');assert.equal(guides.has(x+','+z),isCoastalCell(x,z));assert.equal(objectiveCount(p.next,'coast'),Number(guides.has(x+','+z)))}assert.equal(g.planted,0);assert.equal(guides.has('0,0'),false);assert.equal(guides.has('-4,0'),true);
});
test('guidance highlights orthogonal neighbors and actual wildlife arrival counts',()=>{
 const g=new Challenge(6);assert.ok(guideCells(g.objects,'tree').has('0,-1'));assert.ok(!guideCells(g.objects,'tree').has('0,0'));let before=g.metrics.animals;
 assert.ok(g.place(0,-1,'tree'));assert.deepEqual(newlyArrived(before,g.metrics.animals).map(a=>a.kind),['bird']);before=g.metrics.animals;
 assert.ok(guideCells(g.objects,'water').has('2,0'));assert.ok(g.place(2,0,'water'));assert.equal(newlyArrived(before,g.metrics.animals).length,0);
 assert.ok(guideCells(g.objects,'flower').has('1,1'));assert.ok(g.place(1,1,'flower'));assert.deepEqual(newlyArrived(before,g.metrics.animals).map(a=>a.kind),['frog']);assert.equal(g.stars,3);assert.equal(newlyArrived(g.metrics.animals,g.metrics.animals).length,0);
});
import {wildlifePose,visitorKey} from '../src/wildlife-motion.js';
test('butterflies visibly circle, flap, descend on arrival, remain independent and obey reduced motion',()=>{
 const a={kind:'butterfly',cell:'0,0'},b={kind:'butterfly',cell:'3,0'},route=['0,0','1,0'],day={time:'day',weather:'clear'},water=new Map();
 assert.notEqual(visitorKey(a),visitorKey(b));
 const poses=Array.from({length:60},(_,i)=>wildlifePose(a,route,i/20,4,water,day));
 assert.ok(Math.max(...poses.map(p=>p.x))-Math.min(...poses.map(p=>p.x))>.8);
 assert.ok(Math.max(...poses.map(p=>p.wing))>.8&&Math.min(...poses.map(p=>p.wing))<-.8);
 assert.ok(wildlifePose(a,route,0,0,water,day).y>wildlifePose(a,route,0,2,water,day).y+.9);
 assert.deepEqual(wildlifePose(a,route,1,1,water,day,true),wildlifePose(a,route,9,9,water,day,true));
 assert.equal(wildlifePose(a,route,1,1,water,{time:'night'},false).state,'rest');
});
test('birds fly, frog hops stay over connected water, and visual poses never alter ecology',()=>{
 const g=new Challenge(6);for(const [x,z] of g.level.solution)g.place(x,z,g.nextTool);
 const before=g.metrics.score,water=lakeLevels(g.objects),day={time:'day',weather:'clear'};
 for(const a of g.metrics.animals){const route=makeRoute(a,g.objects),poses=Array.from({length:100},(_,i)=>wildlifePose(a,route,i/20,5,water,day));assert.ok(poses.every(p=>Number.isFinite(p.y)&&route.includes(p.cell)));assert.ok(Math.max(...poses.map(p=>p.y))>.39);if(a.kind==='frog')assert.ok(poses.every(p=>Math.abs(p.x)<=1&&Math.abs(p.z)<=1));else assert.ok(poses.some(p=>Math.abs(p.wing)>.5))}
 assert.equal(g.metrics.score,before);assert.equal(g.stars,3);
});

test('art poses are bounded, deterministic and stop under reduced motion',async()=>{
 const {growthScale,sceneryPose,coastPulse,GROW_MS}=await import('../src/living-art.js');
 assert.equal(growthScale(0),.6);assert.equal(growthScale(GROW_MS),1);assert.equal(growthScale(0,true),1);
 for(const t of [0,100,250,650,10000]){const p=sceneryPose(2,3,t,'tree');assert.ok(Math.abs(p.sway)<=.035);assert.ok(Math.abs(p.water)<=.11);assert.deepEqual(p,sceneryPose(2,3,t,'tree'));assert.deepEqual(sceneryPose(2,3,t,'tree',true),{sway:0,water:0,offset:0});assert.ok(coastPulse(t,0).scale>=.988);}
 assert.notDeepEqual(sceneryPose(2,3,100,'tree'),sceneryPose(2,3,500,'tree'));
});
