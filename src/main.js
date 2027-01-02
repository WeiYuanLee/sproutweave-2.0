import * as T from 'three';
import './style.css';
import {cloud,playablesBuild} from './platform.js';
import {defaultWorld,cycleWorld,plantLook,worldPalette,flowSegments,TIME_LABEL,WEATHER_LABEL} from './world.js';
import {BIOMES,EXPEDITIONS,expeditionById,expeditionConfig,expeditionArt} from './expeditions.js';
import {makeRoute,BEHAVIOR_LABEL} from './behavior.js';
import {visitorKey,winged,isFlutter,wildlifePose} from './wildlife-motion.js';
import {DECOR_TOOLS,DECOR_LABELS,DECOR_HINTS,extendedCells,EXPANDED_SCALE,MAX_HOME_STAGE} from './homestead.js';
import {renderRatio} from './performance.js';
import {sceneryPose,growthScale,coastPulse,WIND_TICK_HIGH,WIND_TICK_LOW,GROW_MS} from './living-art.js';
import {translate} from './i18n.js';
import {KINDS,hasPeriod,rangeCount,seasonStamps} from './journey.js';
import {rotatingLevel,nextReset,SEASON_STAMPS,ACHIEVEMENTS} from './content.js';
import {miniature} from './guide-art.js';
import {SEASONS,SPECIES,observe,discover} from './discoveries.js';
import {HomeIsland,benchmarkProfile,read,fresh,localSaveSession,SAVE_KEY,claim,expand,currency,unlocked,EXPANSION_COST} from './profile.js';
import {Challenge,CHALLENGES,ecology,objectiveLabels,isCoastalCell} from './ecology.js';
import {habitatLinks} from './connectivity.js';
import {observationModel} from './observation.js';
import {ANIMAL_NAMES,HABITAT_RULES,objectiveCount,guideCells,newlyArrived} from './guidance.js';
import {Island,cells,isCell,key} from './rules.js';
import {pendingReward as settlementPending,settlementFailed,nextExpedition as nextExpeditionFor,allExpeditionsSettled,nextChallengeIndex,rewardKey as settlementKey} from './settlement.js';
import {ground,coast,unitRandom,groups,neighbors,lakeLevels,waterOutline} from './terrain.js';
import {ENCOUNTER_ID,evaluateEncounter,meetEncounter,chooseObserve,observeProgress,completeObserve,chooseShelter,shelterProgress,completeShelter,encounterRoute,journalKeys} from './encounter.js';
import {ENCOUNTER_TEXT} from './encounter-content.js';
const $=s=>document.querySelector(s),view=$('#view'),query=new URLSearchParams(location.search),diagnostic=!playablesBuild&&!cloud.active&&query.has('bench')&&query.has('full'),sandbox=!diagnostic&&query.has('sandbox');
const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},loaded=diagnostic?{profile:benchmarkProfile(query.has('expanded')),error:null}:cloud.active?{profile:cloud.profile,error:cloud.error}:read(storage),profile=loaded.profile,challenge=new Challenge(),mainIsland=new HomeIsland(profile);let inHome=diagnostic||!sandbox&&query.has('home'),game=sandbox?new Island():inHome?mainIsland:challenge,saveMessage=diagnostic?'測試島 · 不儲存進度':loaded.error||'自動存檔已就緒',platformPaused=false;
const tr=s=>translate(s,profile.settings.lang);function tx(id,s){$(id).textContent=tr(s)}
const localSession=!diagnostic&&!cloud.active?localSaveSession(storage,loaded,fn=>navigator.locks?.request?navigator.locks.request(SAVE_KEY,fn):fn()):null;
let saveTail=Promise.resolve(),saveSeq=0,persistGen=0,dirtySave=false,criticalBusy=false,saveIssue=loaded.error?'protected':null;
const failureText={failed:'儲存失敗 · 進度未寫入，請重試',conflict:'另一分頁已更新存檔 · 請備份後重新載入',protected:loaded.error||'存檔受到保護'};
function saveStatus(message,issue=null){
 saveMessage=message;saveIssue=issue;tx('#saveProgress',message);$('#saveProgress').hidden=message!=='儲存中'||criticalBusy;tx('#saveStatus',message);tx('#saveNoticeText',message);tx('#saveRecoveryStatus',message);
 $('#saveNotice').hidden=!issue;$('#homeSaveManage').hidden=!issue;$('#saveRetry').hidden=!dirtySave||issue!=='failed';
 $('#saveReset').hidden=cloud.active||issue!=='protected'||localSession?.expected===undefined;
 $('#saveReload').hidden=cloud.active;
}
function writeSnapshot(snapshot,reset=false){
 const n=++saveSeq;saveStatus('儲存中');
 const job=saveTail.then(async()=>{
  if(cloud.active)return loaded.error?{ok:false,reason:'protected'}:await cloud.save(snapshot)?{ok:true}:{ok:false,reason:'failed'};
  return await localSession.save(snapshot,{reset});
 }).catch(()=>({ok:false,reason:'failed'}));
 saveTail=job;
 return job.then(result=>{if(n===saveSeq)saveStatus(result.ok?'已自動儲存':failureText[result.reason],result.ok?null:result.reason);return result});
}
function persist(){
 if(diagnostic)return Promise.resolve(true);if(criticalBusy)return Promise.resolve(false);
 dirtySave=true;const gen=++persistGen,snapshot=structuredClone(profile),job=writeSnapshot(snapshot);
 return job.then(r=>{if(r.ok&&gen===persistGen)dirtySave=false;return r.ok});
}
// Critical actions commit a detached candidate before exposing its effects.
// While the write is in flight neither a second action nor pause-autosave
// may overwrite the candidate with the old in-memory state.
async function critical(change,after){
 if(criticalBusy||diagnostic)return false;
 criticalBusy=true;const focused=document.activeElement,draft=structuredClone(profile),result=change(draft);
 $('#stage').inert=true;tx('#savePendingText','儲存中');$('#savePending').showModal();
 let saved;const slow=setTimeout(()=>tx('#savePendingText','仍在等待存檔確認 · 尚未完成'),10000);
 try{saved=await writeSnapshot(draft);if(saved.ok){Object.assign(profile,draft);dirtySave=false}}
 finally{clearTimeout(slow);$('#savePending').close();criticalBusy=false;$('#stage').inert=platformPaused;if(focused?.isConnected&&!platformPaused)focused.focus()}
 if(saved.ok){after(result);return true}notify(failureText[saved.reason]);return false;
}
function openSaveRecovery(){
 tx('#saveRecoveryStatus',saveMessage);$('#saveBackup').hidden=true;$('#saveBackup').value='';const src=$('#settings').open?$('#settings'):$('#homeTools').open?$('#homeTools'):null;openDlg($('#saveRecovery'),src);
}
$('#saveManage').onclick=$('#homeSaveManage').onclick=$('#saveNoticeOpen').onclick=openSaveRecovery;
$('#saveRecoveryClose').onclick=()=>closeDlg($('#saveRecovery'));
$('#saveExport').onclick=()=>{
 const original=cloud.active?cloud.raw:localSession?.original();
 if(original===null||original===undefined){tx('#saveRecoveryStatus','目前沒有可備份的原存檔');return}
 const backup=$('#saveBackup');backup.value=original;backup.hidden=false;backup.focus();backup.select();
 if(!cloud.active&&original!==null&&original!==undefined){const url=URL.createObjectURL(new Blob([original],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='sproutweave-original-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
};
$('#saveExportDraft').onclick=()=>{const backup=$('#saveBackup');backup.value=JSON.stringify(profile);backup.hidden=false;backup.focus();backup.select();if(!cloud.active){const url=URL.createObjectURL(new Blob([backup.value],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='sproutweave-session-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}};
$('#saveRetry').onclick=async()=>{if(!criticalBusy)await persist()};
$('#saveReload').onclick=()=>{if(confirm(tr('重新載入將捨棄未儲存的本次進度，確定？')))location.reload()};
$('#saveReset').onclick=async()=>{
 if(criticalBusy||cloud.active||!localSession.blocked||!confirm(tr('確定清除原存檔並建立新島？請先備份。')))return;
 criticalBusy=true;$('#saveReset').disabled=true;const result=await writeSnapshot(fresh(),true);$('#saveReset').disabled=false;criticalBusy=false;
 if(result.ok){dirtySave=false;location.reload()}else notify(failureText[result.reason]);
};
$('#savePending').addEventListener('cancel',e=>e.preventDefault());
window.addEventListener('storage',e=>{if(!localSession||e.key!==SAVE_KEY&&e.key!==null)return;if(localSession.original()!==localSession.expected)saveStatus(failureText.conflict,'conflict')});
window.addEventListener('beforeunload',e=>{if(!cloud.active&&(dirtySave||criticalBusy)){e.preventDefault();e.returnValue=''}});
// 2.6-dev.2 P2: nested dialogs return to their source panel and restore focus;
// leaving a completed-but-unsettled challenge is confirmed on every route.
// SW28-U01~U03: valid completion settles automatically through the critical
// transaction. The saved profile decides pending (never a claimed-key flag),
// a failure is latched to the exact result, and only an explicit retry or a
// genuinely improved result may write again.
let pendingLeaveAction=null,autoClaiming=false,autoClaimFailed=null;
const dialogStack=[],dialogSuppress=new Set();
function pendingReward(){return !inHome&&!sandbox&&!diagnostic&&settlementPending(profile,game)}
function failedReward(){return pendingReward()&&settlementFailed(autoClaimFailed,game)}
function settledReward(){return game.complete&&!pendingReward()&&!autoClaiming&&!criticalBusy&&!platformPaused}
function nextTarget(){
 if(game.special?.kind==='expedition'){const n=nextExpeditionFor(profile,EXPEDITIONS,game.special.id,game.stars);if(n)return{kind:'expedition',id:n.id};return allExpeditionsSettled(profile,EXPEDITIONS)?{kind:'home'}:null}
 if(game.special)return null;
 const i=nextChallengeIndex(profile,CHALLENGES.length,game.index);return i===null?{kind:'home'}:{kind:'challenge',index:i};
}
function openDlg(el,returnTo=null){if(!el||el.open)return;const opener=document.activeElement;dialogStack.push({el,returnTo,opener});el.showModal()}
function closeAllDialogs(){dialogStack.length=0;document.querySelectorAll('dialog[open]').forEach(el=>{if(el.id==='savePending')return;dialogSuppress.add(el);el.close()})}
function closeDlg(el){if(el?.open)el.close()}
document.querySelectorAll('dialog').forEach(el=>el.addEventListener('close',()=>{if(dialogSuppress.delete(el))return;const i=dialogStack.map(d=>d.el).lastIndexOf(el);if(i<0)return;const [entry]=dialogStack.splice(i,1);if(entry.opener?.isConnected&&entry.opener!==document.body)entry.opener.focus?.()}));
function guardLeave(action){if(autoClaiming||criticalBusy||platformPaused)return;if(!pendingReward()){action();return}pendingLeaveAction=action;openDlg($('#leaveConfirm'));$('#leaveCancel').focus()}
async function claimReward(after){
 if(autoClaiming||criticalBusy||platformPaused||diagnostic||!pendingReward())return false;
 const key=settlementKey(game),stars=game.stars,captured={complete:true,stars,special:game.special,index:game.index};
 autoClaiming=true;let ok=false;
 // critical() reports failure by returning false, not by throwing; the
 // finally is what always releases autoClaiming, and the latch below is
 // what stops render/update from retrying a failed write on its own.
 try{ok=await critical(p=>claim(p,captured),first=>{if(autoClaimFailed?.key===key)autoClaimFailed=null;try{after?.(first)}catch{}})}
 catch{ok=false}
 finally{autoClaiming=false}
 if(!ok)autoClaimFailed={key,stars};
 update();return ok;
}
function maybeAutoClaim(){
 if(autoClaiming||criticalBusy||platformPaused||failedReward()||!pendingReward())return;
 const journey=!!game.special&&game.special.kind!=='expedition';
 claimReward(first=>notify(journey?'已自動記錄成績':first?'已自動結算 · 獲得 1 顆種子':'已自動結算最佳星星'));
}
const scene=new T.Scene(),camera=new T.OrthographicCamera(-10,10,10,-10,.1,100);
const world=new T.Group(),props=new T.Group(),grid=new T.Group(),sea=new T.Group();const wildlife=new T.Group();scene.add(wildlife);const preview=new T.Group();scene.add(world,props,grid,sea,preview);
const skyLight=new T.HemisphereLight(0xfff8d8,0x588e82,1.18);scene.add(skyLight);
const sun=new T.DirectionalLight(0xffefd2,1.65);sun.position.set(-6,12,7);scene.add(sun);
const fill=new T.DirectionalLight(0xb7e9ff,.25);fill.position.set(4,4,-6);scene.add(fill);
const materials=new Map(),geometries=new Map();
const mat=(color,flat=false)=>{const k=color+':'+flat+':'+economical;if(!materials.has(k))materials.set(k,new T.MeshLambertMaterial({color,flatShading:flat}));return materials.get(k)};
const batchMaterials=new Map();
function batchKey(m){return m.geometry.uuid+':'+m.material.type+':'+m.material.flatShading+':'+m.material.side}
function instanceMaterial(m){const k=m.type+':'+m.flatShading+':'+m.side;if(!batchMaterials.has(k)){const c=m.clone();c.color.setHex(0xffffff);batchMaterials.set(k,c)}return batchMaterials.get(k)}
const geo=(k,fn)=>{if(!geometries.has(k))geometries.set(k,fn());return geometries.get(k)};
function mesh(g,c,x,y,z,sx=1,sy=1,sz=1,parent=world,flat=false){const m=new T.Mesh(g,mat(c,flat));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m}
let economical=profile.settings.quality==='low';const sphere=geo('sphere',()=>new T.SphereGeometry(1,12,8)),sphereLow=geo('sphereLow',()=>new T.SphereGeometry(1,8,5)),petal=geo('petal',()=>new T.SphereGeometry(1,6,3)),rockGeo=geo('rock',()=>new T.IcosahedronGeometry(1,0)),cyl=geo('trunk',()=>new T.CylinderGeometry(.12,.18,1,8)),disk=geo('disk',()=>new T.CircleGeometry(1,16));
const leafCrown=geo('leafCrown',()=>new T.IcosahedronGeometry(1,1));
const pine=geo('pine',()=>new T.ConeGeometry(1,1.8,9)),pineLow=geo('pineLow',()=>new T.ConeGeometry(1,1.8,6));
const waterways=new T.Group();scene.add(waterways);
const linkLayer=new T.Group();scene.add(linkLayer);let cachedLinks=[];
const flowMat=new T.LineBasicMaterial({color:0xc4eedc,transparent:true,opacity:.7});
const riverMat=new T.MeshBasicMaterial({color:0x9de5d7,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide});
function activeExpedition(){return !inHome&&!sandbox&&game.special?.kind==='expedition'?expeditionById(game.special.id):null}
function activeBiomeId(){return activeExpedition()?.biome||(!inHome&&!sandbox&&game.special?.kind==='seasonal'?game.level.biome:'home')}
function activeBiome(){return BIOMES[activeBiomeId()]}
function visualPlant(x,z,objects){const look=plantLook(x,z,objects,inHome?profile.season:'spring'),b=activeBiome();return b.canopy?{...look,shape:b===BIOMES.snow?1:b===BIOMES.maple?2:look.shape,canopy:b.canopy,petals:b.petals}:look}
function activeWorld(){if(inHome)return profile.world;return activeExpeditionId()==='stardew'?{...defaultWorld(),time:'night'}:defaultWorld()}
function activeExpeditionId(){return game?.special?.kind==='expedition'?game.special.id:null}
function applyWorld(){const p=worldPalette(activeWorld());skyLight.color.setHex(p.light);skyLight.intensity=1.18*p.intensity;sun.color.setHex(p.sun);sun.intensity=1.65*p.intensity;fill.color.setHex(p.fill);fill.intensity=.25*p.intensity;const stage=$('#stage');const b=activeBiome();stage.style.setProperty('--sky',activeBiomeId()!=='home'?b.sky:p.sky);stage.style.setProperty('--sea-edge',activeBiomeId()!=='home'?b.edge:p.edge);stage.dataset.biome=activeBiomeId();stage.dataset.weather=activeWorld().weather;stage.dataset.time=activeWorld().time}
function shorelineFlow(){
 const points=[];for(const {x,z,dx,dz} of flowSegments(game.objects)){
  const y=(waterLevels.get(key(x,z))??ground(x,z))+.012;
  for(let k=0;k<3;k++){const a=.20+k*.27;points.push({x:x+dx*a-dz*.1,z:z+dz*a+dx*.1,y},{x:x+dx*(a+.14)+dz*.1,z:z+dz*(a+.14)-dx*.1,y})}
 }
 return points;
}
function coastalStream(){
 const edge=[...game.objects].filter(([k,t])=>{if(t!=='water')return false;const [x,z]=k.split(',').map(Number);return (x/4.7)**2+(z/3.9)**2>.72});
 if(!edge.length)return [];
 const [k]=edge.sort(([a],[b])=>a.localeCompare(b))[0],[x,z]=k.split(',').map(Number),angle=Math.atan2(z/5.28,x/6.35),origin=new T.Vector3(x,waterLevels.get(k)??ground(x,z),z);
 return [origin,ringPoint(angle,.88,.14),ringPoint(angle,1.012,-.36),ringPoint(angle,1.02,-.78)];
}
function rebuildWaterways(){for(const m of waterways.children)m.geometry.dispose();waterways.clear();const stream=coastalStream();if(stream.length){const verts=[];for(let i=0;i<stream.length-1;i++){const a=stream[i],b=stream[i+1],d=new T.Vector3(b.z-a.z,0,a.x-b.x).normalize().multiplyScalar(.11);for(const v of [a.clone().sub(d),a.clone().add(d),b.clone().sub(d),b.clone().sub(d),a.clone().add(d),b.clone().add(d)])verts.push(v.x,v.y+.025,v.z)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));waterways.add(new T.Mesh(g,riverMat))}
 const pts=shorelineFlow();if(pts.length&&!economical){const g=new T.BufferGeometry().setFromPoints(pts.map(p=>new T.Vector3(p.x,p.y,p.z)));waterways.add(new T.LineSegments(g,flowMat))}
}
function flatDisc(color,x,y,z,sx,sz,parent=world){let m=mesh(disk,color,x,y,z,sx,sz,1,parent);m.rotation.x=-Math.PI/2;return m}
let islandScale=1;
function ringPoint(a,scale,y){let r=coast(a)*scale*islandScale;const x=Math.cos(a)*6.35*r,z=Math.sin(a)*5.28*r;return new T.Vector3(x,scale===.83&&y===.15?ground(x,z):y,z)}
// Shared contour bands; faceted cliffs below a continuous island surface.
const rings=[[.83,-1.18],[.98,-.74],[1.025,-.37],[1,0],[.92,.10],[.83,.15]];
const bandMeshes=[];const colors=[0x567d78,0x9caa84,0xdaca9c,0xe8d5a2,0x93b775];const N=72;
function band(a,b,color){let pos=[],tones=[];for(let i=0;i<N;i++){let p=ringPoint(i*2*Math.PI/N,...a),q=ringPoint((i+1)*2*Math.PI/N,...a),r=ringPoint(i*2*Math.PI/N,...b),s=ringPoint((i+1)*2*Math.PI/N,...b);for(let v of [p,r,q,q,r,s]){pos.push(v.x,v.y,v.z);const k=.84+.13*(.5+.5*Math.sin(v.x*1.23+v.z*.92));tones.push(k,k,k)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(tones,3));g.computeVertexNormals();const m=mesh(g,color,0,0,0);m.material=new T.MeshLambertMaterial({color,vertexColors:true,side:T.DoubleSide});bandMeshes.push(m)}
for(let i=0;i<rings.length-1;i++)band(rings[i],rings[i+1],colors[i]);
// A triangulated, gently undulating interior with vertex colours; outer band joins exactly.
const top=[],topColors=[],steps=7;
function terrainPoint(a,r){if(r===0)return new T.Vector3(0,ground(0,0),0);return ringPoint(a,r*.83,.15).setY(ground(Math.cos(a)*6.35*coast(a)*r*.83,Math.sin(a)*5.28*coast(a)*r*.83))}
function terrainTri(a,b,c){for(const p of [a,b,c]){top.push(p.x,p.y,p.z);const tint=new T.Color(0x78b45f).lerp(new T.Color(0xb6cb7d),T.MathUtils.clamp((p.y-.14)*2.8+(.5+.5*Math.sin(p.x*.8-p.z*.62))*.15,0,1));topColors.push(tint.r,tint.g,tint.b)}}
for(let ring=0;ring<steps;ring++)for(let i=0;i<N;i++){let a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,r=ring/steps,q=(ring+1)/steps,p=terrainPoint(a,r),m=terrainPoint(b,r),n=terrainPoint(a,q),o=terrainPoint(b,q);if(r===0)terrainTri(p,o,n);else{terrainTri(p,o,n);terrainTri(p,m,o)}}
const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(top,3));tg.setAttribute('color',new T.Float32BufferAttribute(topColors,3));tg.computeVertexNormals();const groundMesh=new T.Mesh(tg,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));world.add(groundMesh);const terrainHigh=groundMesh.material,terrainLow=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});if(economical)groundMesh.material=terrainLow;
const rimTufts=new T.InstancedMesh(petal,mat(0x6d9b54),48),sprig=new T.Object3D();
for(let i=0;i<48;i++){const a=i*2*Math.PI/48+.04,pt=ringPoint(a,.855,.11),r=unitRandom(i,3);sprig.position.set(pt.x,.12+r*.025,pt.z);sprig.rotation.set(.22*Math.sin(a),a,.28*Math.cos(a));sprig.scale.set(.055+r*.04,.12+r*.08,.07);sprig.updateMatrix();rimTufts.setMatrixAt(i,sprig.matrix)}world.add(rimTufts);
// Recolour the existing geometry only when the expedition changes.
const rimFeatures=new T.Group();world.add(rimFeatures);let renderedBiome=null;
function biomeTint(y,x,z,b=activeBiome()){return new T.Color(b.ground[0]).lerp(new T.Color(b.ground[1]),T.MathUtils.clamp((y-.14)*2.8+(.5+.5*Math.sin(x*.95-z*.72))*.32,0,1))}
function applyBiome(){const b=activeBiome();if(renderedBiome===b)return;renderedBiome=b;bandMeshes.forEach((m,i)=>{m.material.color.setHex(b.bands[i])});const arr=tg.attributes.color;for(let i=0;i<arr.count;i++){const c=biomeTint(top[i*3+1],top[i*3],top[i*3+2],b);arr.setXYZ(i,c.r,c.g,c.b)}arr.needsUpdate=true;rimTufts.material=mat(b.rim);rimFeatures.clear();
 if(!b.feature)return;for(let i=0;i<10;i++){const a=i*2*Math.PI/10+.26,pt=ringPoint(a,.943,.12),r=unitRandom(i,9),g=new T.Group();g.position.copy(pt);g.rotation.y=a;rimFeatures.add(g);
 if(b.feature==='maple-leaves'){for(let j=0;j<3;j++){const m=mesh(petal,b.accent,(j-1)*.12,.06+j*.015,0,.13,.04,.11,g);m.rotation.y=j*.9;}}else if(b.feature==='moon-buds'){for(let j=0;j<2;j++){mesh(cyl,0x72a0a3,(j-.5)*.15,.16,0,.06,.28,.06,g);mesh(sphereLow,b.accent,(j-.5)*.15,.34,0,.10,.09,.10,g);}}else if(b.feature==='sand-steps'){mesh(rockGeo,0xc99b63,0,.09,0,.27,.15,.18,g,true);mesh(rockGeo,0xe6bf88,.025,.22,0,.19,.12,.13,g,true);mesh(pineLow,b.accent,.25,.11,.03,.06,.21,.06,g);}else if(b.feature==='basalt'){mesh(rockGeo,b.accent,0,.17+r*.08,0,.15,.38+r*.19,.16,g,true);mesh(rockGeo,0x9c7466,.18,.1,.035,.1,.24,.12,g,true)}
 else if(b.feature==='snow'){mesh(sphereLow,b.accent,0,.07,0,.32,.12,.21,g);mesh(rockGeo,0x9fbbc1,.14,.13,.04,.12,.2,.12,g,true)}
 else if(b.feature==='coral'){for(let j=0;j<3;j++){const m=mesh(pineLow,b.accent,(j-1)*.09,.08+j*.035,0,.055,.15+j*.04,.055,g);m.rotation.z=(j-1)*.28}}
 else if(b.feature==='reed'){for(let j=0;j<4;j++)mesh(cyl,b.accent,(j-1.5)*.065,.14+j*.02,0,.19,.31+j*.04,.19,g)}
 else{for(let j=0;j<3;j++){const m=mesh(petal,b.accent,(j-1)*.1,.13,.04,.055,.25,.09,g);m.rotation.z=(j-1)*.6}}
 }}
const waveM=new T.MeshBasicMaterial({color:0xd4f3de,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
for(let j=0;j<3;j++){let pts=[];for(let i=0;i<=N;i++){let p=ringPoint(i*2*Math.PI/N,1.06+j*.07,-.78-j*.005);let q=ringPoint(i*2*Math.PI/N,1.071+j*.07,-.78-j*.005);pts.push(p,q)}let v=[];for(let i=0;i<N;i++){for(let p of [pts[i*2],pts[i*2+1],pts[i*2+2],pts[i*2+1],pts[i*2+3],pts[i*2+2]])v.push(p.x,p.y,p.z)}let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));const m=new T.Mesh(g,waveM.clone());m.userData.wave=j;sea.add(m)}
const shadow=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0x376c73,opacity:.16,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-1.2;shadow.scale.set(6.1,5.05,1);sea.add(shadow);
const originalTop=Float32Array.from(top),originalBands=bandMeshes.map(m=>m.geometry.attributes.position.array.slice());
function applyHomeTerrain(){
 const next=inHome&&profile.home.stage===MAX_HOME_STAGE?EXPANDED_SCALE:1;
 if(next===islandScale)return;const old=islandScale;islandScale=next;
 for(let i=0;i<top.length;i+=3){top[i]=originalTop[i]*next;top[i+2]=originalTop[i+2]*next;top[i+1]=ground(top[i],top[i+2])}
 tg.attributes.position.array.set(top);tg.attributes.position.needsUpdate=true;tg.computeVertexNormals();tg.computeBoundingBox();tg.computeBoundingSphere();
 bandMeshes.forEach((m,k)=>{const a=m.geometry.attributes.position,original=originalBands[k];for(let i=0;i<a.count;i++){const x=original[i*3]*next,z=original[i*3+2]*next,y=original[i*3+1];a.setXYZ(i,x,k===bandMeshes.length-1&&y>=.14?ground(x,z):y,z)}a.needsUpdate=true;m.geometry.computeVertexNormals();m.geometry.computeBoundingSphere()});
 rimTufts.scale.set(next,1,next);sea.scale.set(next,1,next);renderedBiome=null;base*=next/old;recamera()
}
const gridMaterial=new T.MeshBasicMaterial({color:0xf4f6d2,transparent:true,opacity:.11,depthWrite:false});
const square=geo('square',()=>new T.PlaneGeometry(.94,.94));
function cellHeight(x,z){return Math.max(...[-.48,0,.48].flatMap(dx=>[-.48,0,.48].map(dz=>ground(x+dx,z+dz))))+.018}
const gridBatch=new T.InstancedMesh(square,gridMaterial,extendedCells.length),tmp=new T.Object3D();tmp.rotation.x=-Math.PI/2;extendedCells.forEach(({x,z},i)=>{tmp.position.set(x,cellHeight(x,z),z);tmp.updateMatrix();gridBatch.setMatrixAt(i,tmp.matrix)});grid.add(gridBatch);
const goldGrid=new T.InstancedMesh(square,new T.MeshBasicMaterial({color:0xffde78,transparent:true,opacity:.55,depthWrite:false}),extendedCells.length);goldGrid.frustumCulled=false;goldGrid.visible=false;grid.add(goldGrid);let guided=new Set();
const border=new T.Shape([new T.Vector2(-.48,-.48),new T.Vector2(.48,-.48),new T.Vector2(.48,.48),new T.Vector2(-.48,.48)]);const hole=new T.Path([new T.Vector2(-.40,-.40),new T.Vector2(-.40,.40),new T.Vector2(.40,.40),new T.Vector2(.40,-.40)]);border.holes.push(hole);
const highlight=new T.Mesh(new T.ShapeGeometry(border),new T.MeshBasicMaterial({color:0xffef9f,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}));highlight.rotation.x=-Math.PI/2;highlight.position.y=.19;highlight.visible=false;scene.add(highlight);
let markedAnimal=null,animalTimer;
let waterLevels=lakeLevels(game.objects),bio=ecology(game.objects),activeVisitors=[],discoveryUntil=0;
let sceneryTemplates=[],growths=new Map(),sceneryClock=0,lastSceneryTick=-Infinity;
const sceneryMatrix=new T.Matrix4(),sceneryShift=new T.Matrix4(),sceneryPivot=new T.Matrix4(),sceneryRotation=new T.Matrix4(),sceneryScale=new T.Matrix4();
let animalRoutes=new Map(),visitorFrames=new Map(),wildlifeTemplates=[],animalWater=new Map(),lastAnimalTick=-Infinity,animalBirths=new Map(),animalScope='';
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');const reduced=()=>profile.settings.reducedMotion||motionPreference.matches;
const animalMatrix=new T.Matrix4(),animalTransform=new T.Matrix4(),animalYaw=new T.Matrix4(),animalFlap=new T.Matrix4(),animalOrigin=new T.Matrix4();
function tickWildlife(t,force=false){
 const interval=diagnostic?(economical?100:67):economical?83:renderer?48:67;
 if(!activeVisitors.length||(!force&&t-lastAnimalTick<interval))return;
 lastAnimalTick=t;
 for(const a of activeVisitors){
  const id=visitorKey(a),route=animalRoutes.get(id)||[a.cell];
  visitorFrames.set(id,wildlifePose(a,route,t/1000,(t-(animalBirths.get(id)??t))/1000,animalWater,{...activeWorld(),inHome},reduced()));
 }
 for(const {mesh:m,matrices,parts} of wildlifeTemplates){
  for(let i=0;i<matrices.length;i++){
   const part=parts[i],p=visitorFrames.get(part.id),v=part.pivot;
   animalMatrix.copy(matrices[i]);
   if(p){
    animalTransform.makeTranslation(v.x+p.x,v.y+p.y-(part.wing===2&&p.posture==='drink'?.22:0),v.z+p.z);
    animalYaw.makeRotationY(inHome&&part.kind==='deer'?p.heading-Math.PI/2:p.heading);animalFlap.makeRotationZ(part.wing*p.wing);
    animalOrigin.makeTranslation(-v.x,-v.y,-v.z);
    animalMatrix.premultiply(animalOrigin).premultiply(animalFlap).premultiply(animalYaw).premultiply(animalTransform);
   }
   m.setMatrixAt(i,animalMatrix);
  }
  m.instanceMatrix.needsUpdate=true;
 }
 if($('#guide').open)for(const e of document.querySelectorAll('[data-visitor]')){const p=visitorFrames.get(e.dataset.visitor);if(p){const label=tr(BEHAVIOR_LABEL[p.state]);if(e.textContent!==label)e.textContent=label}}
 dirty=true;
}

 
const ghostMat=new T.MeshBasicMaterial({color:0xffe6a0,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide});
function lakeGeometry(x,z,inset,objects=game.objects){
 const mask=neighbors(objects,x,z,'water').map(v=>v.join(',')).join('|');
 return geo('lake:'+mask+':'+inset,()=>{const pts=waterOutline(objects,x,z,inset).map(([a,b])=>new T.Vector2(a-x,-(b-z)));const shape=new T.Shape(pts);const g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);return g})
}
const boxGeo=geo('decorBox',()=>new T.BoxGeometry(1,1,1));
function makeDecor(g,t){
 const box=(c,x,y,z,sx,sy,sz)=>mesh(boxGeo,c,x,y,z,sx,sy,sz,g);
 if(t==='path'){for(let i=-1;i<=1;i++)box(0xb9b5a0,.19*i,.055,0,.17,.09,.64);box(0x9a9c89,0,.024,0,.72,.045,.70)}
 else if(t==='boardwalk'){for(let i=-2;i<=2;i++)box(i%2?0xc19c69:0xa97d4e,i*.16,.10,0,.145,.11,.77);for(const x of [-.37,.37])for(const z of [-.34,.34])box(0x876348,x,.18,z,.075,.35,.075);for(const x of [-.37,.37])box(0xb38a5b,x,.34,0,.065,.065,.8)}
 else if(t==='pavilion'){box(0xbca17a,0,.08,0,.79,.13,.79);for(const x of [-.32,.32])for(const z of [-.32,.32])box(0x89684c,x,.48,z,.07,.78,.07);const roof=mesh(pineLow,0x6d8d75,0,.96,0,.57,.34,.57,g);roof.rotation.y=Math.PI/4;box(0xd0b48a,0,.24,0,.4,.11,.27)}
 else{box(0x96aa75,0,.055,0,.78,.09,.78);for(const x of [-.35,.35])box(0xc4bdab,x,.08,0,.095,.14,.8);for(const z of [-.35,.35])box(0xc4bdab,0,.08,z,.64,.14,.095);flatDisc(0xe0ccb0,0,.105,0,.22,.22,g)}
}
function makeProp(x,z,tool,parent=props,objects=game.objects){
 const g=new T.Group(),h=ground(x,z),crown=economical?sphereLow:leafCrown;g.position.set(x,h,z);g.userData.cell={x,z};parent.add(g);
 if(DECOR_TOOLS.includes(tool)){makeDecor(g,tool);return g}
 if(tool==='water'){
   const y=(parent===preview?lakeLevels(objects):waterLevels).get(key(x,z))??cellHeight(x,z);
   g.position.y=y;mesh(lakeGeometry(x,z,.018,objects),0xd5ca96,0,-.012,0,1,1,1,g);
   mesh(lakeGeometry(x,z,.085,objects),0x368f9f,0,0,0,1,1,1,g);
   // Subtle highlights, shared shape/material for all cells.
   const streak=flatDisc(0xc6efdf,.10,.008,-.14,.17,.022,g);streak.userData.motion='water';
   if(!economical){const streak2=flatDisc(0x8fded6,-.12,.007,.18,.12,.018,g);streak2.userData.motion='water';
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(objects.get(key(x+dx,z+dz))!=='water'&&unitRandom(x+dx,z+dz,53)>.45){
    const reed=mesh(pineLow,0x6f9a52,dx*.44,.16,dz*.44,.05,.3,.05,g);reed.rotation.z=dx*.18;reed.rotation.x=-dz*.18}}
   return g;
 }
 flatDisc(0x57864f,0,.009,0,.39,.30,g);

 if(tool==='tree'){
   const v=unitRandom(x,z),look=visualPlant(x,z,objects);const growth=look.scale*(0.88+unitRandom(x,z,7)*0.3);g.scale.set(growth,growth*(0.9+unitRandom(x,z,11)*0.35),growth);g.position.x+=(unitRandom(x,z,13)-.5)*.13;g.position.z+=(unitRandom(x,z,17)-.5)*.13;
   g.rotation.y=v*6.28;
   mesh(cyl,0x95623e,0,.44,0,.88,.85,.88,g);
   const foliage=(shape,col,x,y,z,sx,sy,sz)=>{const m=mesh(shape,col,x,y,z,sx,sy,sz,g);m.userData.motion='tree';return m};
   if(look.shape===1){const cone=economical?pineLow:pine;foliage(cone,look.canopy[0],0,.96,0,.52,.55,.52);foliage(cone,look.canopy[1],0,1.30,0,.40,.48,.40);if(!economical)foliage(cone,look.canopy[2],0,1.57,0,.26,.35,.26);return g}
   if(look.shape===2){ // flat spreading canopy, wide low lobes
     foliage(crown,look.canopy[0],0,.98,0,.66,.34,.62);
     if(!economical)foliage(crown,look.canopy[1],-.42,1.06,.08,.36,.28,.34);
     foliage(crown,look.canopy[2],.30,1.12,-.10,.38,.30,.36);
     if(!economical)foliage(crown,look.canopy[1],.05,1.24,.18,.34,.26,.32);
   }else{ // layered stacked crown, narrowing upward
     foliage(crown,look.canopy[0],(unitRandom(x,z,19)-.5)*.1,.88,(unitRandom(x,z,23)-.5)*.1,.50,.42,.48);
     if(!economical)foliage(crown,look.canopy[1],-.16,1.18,.04,.38,.36,.36);
     foliage(crown,look.canopy[2],.08,1.44,-.05,.30,.36,.29);
     if(!economical)foliage(crown,look.canopy[1],.02,1.68,.02,.19,.26,.18);
   }
   for(const [dx,dz] of economical?[]:neighbors(objects,x,z,'tree')){ // a small understory joins adjacent trees, not new occupiers
     mesh(sphereLow,look.canopy[1],dx*.39,.15,dz*.39,.20,.17,.20,g);
   }
 }else if(tool==='flower'){
   const look=visualPlant(x,z,objects),flower=(shape,col,x,y,z,sx,sy,sz)=>{const m=mesh(shape,col,x,y,z,sx,sy,sz,g);m.userData.motion='flower';return m};const cluster=economical?2:2+Math.floor(unitRandom(x,z,89)*3),cx=(unitRandom(x,z,83)-.5)*.3,cz=(unitRandom(x,z,87)-.5)*.3;for(let i=0;i<cluster;i++){let a=i*2.4+unitRandom(x,z,91+i),r=.08+unitRandom(x,z,97+i)*.22;let px=cx+Math.cos(a)*r,pz=cz+Math.sin(a)*r,y=.15+unitRandom(x,z,101+i)*.22;flower(cyl,0x487b48,px,y/2,pz,.20,y,.20);const leaf=flower(petal,0x74af59,px+.055,y*.48,pz,.12,.028,.045);leaf.rotation.z=.35;for(let j=0;j<(economical?4:5);j++){const t=j*2*Math.PI/(economical?4:5),m=flower(petal,look.petals[(i+look.shape)%3],px+Math.cos(t)*.075,y,pz+Math.sin(t)*.075,.083,.033,.043);m.rotation.y=-t}flower(petal,0xf7d56c,px,y+.022,pz,.052,.039,.052)}
 }else{let r=mesh(rockGeo,0x9daea4,0,.22,0,.48,.35,.37,g,true);r.rotation.y=.4;mesh(rockGeo,0xc8c9af,.29,.12,.17,.21,.17,.19,g,true)}
 return g;
}
function refreshGrid(){extendedCells.forEach(({x,z},i)=>{tmp.position.set(x,cellHeight(x,z),z);tmp.scale.setScalar((game.objects.get(key(x,z))==='water'||!(inHome?game.allowed(x,z):isCell(x,z)))?0:1);tmp.updateMatrix();gridBatch.setMatrixAt(i,tmp.matrix)});gridBatch.instanceMatrix.needsUpdate=true}
function rebuild(){clearAnimalMarker();applyWorld();applyHomeTerrain();applyBiome();refreshGrid();bio=ecology(game.objects);activeVisitors=inHome?observe(game.objects,profile.season,profile.world):bio.animals;
 // SW28-H world response, derived from saved encounter history only:
 // quiet observation earns a companion bird; shelter lets the bird range
 // between forest and meadow. Rendering never writes encounter state.
 if(inHome&&!diagnostic){const ev=evaluateEncounter({bio,season:profile.season,visitors:activeVisitors,state:encounterState(),routeInfo:encounterRouteInfo()});const bird=activeVisitors.find(a=>a.id==='fernfin');if(ev.companion&&bird)activeVisitors=[...activeVisitors,{id:'fernfin:companion',kind:'bird',name:bird.name,cell:bio.forestCells[1]||bird.cell,encounter:true}]}
 const found=inHome?discover(profile,activeVisitors.filter(a=>!a.encounter)):[];if(found.length){persist();const banner=$('#newDiscovery');banner.hidden=false;banner.textContent=tr('新發現：'+found.map(a=>a.name).join('、'));banner.classList.remove('discovered');void banner.offsetWidth;banner.classList.add('discovered');layoutNotices();clearTimeout(banner._hideTimer);banner._hideTimer=setTimeout(()=>{banner.hidden=true;banner.style.bottom='';banner.style.top=''},3200);if(!profile.settings.reducedMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)discoveryUntil=performance.now()+800}for(const m of wildlife.children)if(m.isInstancedMesh)m.dispose();wildlife.clear();const wildlifeWater=lakeLevels(game.objects);animalWater=wildlifeWater;const scope=inHome?'home':sandbox?'sandbox':(game.special?.id||'challenge:'+game.index);if(scope!==animalScope){animalBirths.clear();growths.clear();animalScope=scope}const now=performance.now();animalBirths=new Map(activeVisitors.map(a=>[visitorKey(a),animalBirths.get(visitorKey(a))??now]));animalRoutes=new Map(activeVisitors.map(a=>[visitorKey(a),makeRoute(a,game.objects,{inHome,allowed:(x,z)=>game.allowed(x,z)})]));
 if(inHome&&!diagnostic){const routeInfo=encounterRouteInfo();const ev=evaluateEncounter({bio,season:profile.season,visitors:activeVisitors,state:encounterState(),routeInfo});if(ev.crossHabitat&&routeInfo)animalRoutes.set('fernfin',routeInfo.path)}visitorFrames.clear();wildlifeTemplates=[];for(const a of activeVisitors){
 const start=wildlife.children.length,[x,z]=a.cell.split(',').map(Number),h=ground(x,z),pivot=animalAnchor(a,wildlifeWater);
 const part=(color,dx,dy,dz,sx,sy,sz,wing=0,geo=petal)=>{const m=mesh(geo,color,pivot.x+dx,pivot.y+dy,pivot.z+dz,sx,sy,sz,wildlife);m.userData.wing=wing;return m};
 if(a.kind==='deer'){mesh(sphere,0xbe936b,x+.25,h+.41,z+.17,.26,.19,.15,wildlife);part(0xd5b28a,.17,.19,0,.13,.16,.11,2);part(0x6e9256,.17,.36,-.05,.07,.14,.045,2);part(0x6e9256,.17,.36,.07,.07,.14,.045,2);for(const dx of [.04,.30])for(const dz of [.07,.26])mesh(cyl,0x8c674e,x+dx,h+.18,z+dz,.32,.32,.32,wildlife)}
 else if(isFlutter(a)){
  const outer=a.kind==='moth'?0x657e52:0x874226,inner=a.id==='amberglow'?0xf6b34f:a.kind==='moth'?0xc6df96:0xffa42d;
  for(const side of [-1,1]){
   const w1=part(outer,side*.20,.015,.075,.235,.055,.205,side);w1.rotation.y=side*.28;
   const w2=part(outer,side*.15,.005,-.13,.18,.043,.155,side);w2.rotation.y=-side*.25;
   const c1=part(inner,side*.20,.049,.075,.193,.036,.16,side);c1.rotation.y=side*.28;
   part(a.kind==='moth'?0xf0e9a3:0xffdd6a,side*.15,.036,-.13,.132,.027,.115,side);
   part(0xfff3bc,side*.30,.072,.10,.045,.018,.050,side);
  }
  part(0x513a36,0,.025,0,.046,.062,.23);part(0x513a36,0,.05,.19,.062,.062,.065);
 }else if(winged(a)){
  const plumage=a.id==='moonheron'?0xbdb9e7:a.kind==='gull'?0xf3f1e5:0xeee0b3;
  part(plumage,0,0,0,.145,.14,.27);
  part(0x42675f,0,.055,.21,.115,.115,.11);part(0xe5b45c,0,.03,.325,.055,.043,.075);
  for(const side of [-1,1]){const wing=part(0x326f71,side*.23,.035,-.01,.27,.045,.16,side);wing.rotation.y=side*.28;part(0x9ac4b0,side*.31,.058,-.035,.14,.025,.085,side)}
  part(0x42675f,0,-.015,-.25,.10,.055,.16);
 }else{
  const shade=a.id==='rainnewt'?0x438f94:0x418343;
  part(shade,0,0,0,.20,.13,.19);part(0x83b65b,0,.025,.13,.15,.09,.12);
  for(const side of [-1,1]){part(shade,side*.17,-.035,-.08,.105,.06,.12);part(0xe8f3a8,side*.091,.11,.11,.065,.065,.06);part(0x244b36,side*.091,.13,.155,.032,.032,.025)}
 }
 for(let i=start;i<wildlife.children.length;i++){const m=wildlife.children[i];m.userData.kind=a.kind;m.userData.visitor=visitorKey(a);m.userData.pivot=pivot;if(!inHome&&!sandbox){const scale=isFlutter(a)?1.5:1.55;m.position.sub(pivot).multiplyScalar(scale).add(pivot);m.scale.multiplyScalar(scale)}}
}
 for(const m of props.children){if(m.isInstancedMesh)m.dispose()}
 const wb=new Map();for(const m of wildlife.children){m.updateMatrix();const id=batchKey(m);let a=wb.get(id);if(!a){a={geo:m.geometry,mat:instanceMaterial(m.material),ms:[],colors:[],parts:[]};wb.set(id,a)}a.ms.push(m.matrix.clone());a.colors.push(m.material.color);a.parts.push({id:m.userData.visitor,pivot:m.userData.pivot,wing:m.userData.wing||0,kind:m.userData.kind})}wildlife.clear();for(const a of wb.values()){const m=new T.InstancedMesh(a.geo,a.mat,a.ms.length);a.ms.forEach((mx,i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,a.colors[i])});m.computeBoundingSphere();m.frustumCulled=false;wildlife.add(m);wildlifeTemplates.push({mesh:m,matrices:a.ms,parts:a.parts})}tickWildlife(performance.now(),true);
 props.clear();sceneryTemplates=[];for(const k of growths.keys())if(!game.objects.has(k))growths.delete(k);waterLevels=lakeLevels(game.objects);rebuildWaterways();for(const [k,t] of game.objects){let [x,z]=k.split(',').map(Number);makeProp(x,z,t)}
 cachedLinks=inHome?habitatLinks(game.objects).slice(0,economical?24:96):[];
 for(const m of linkLayer.children)if(m.isInstancedMesh)m.dispose();linkLayer.clear();
 if(cachedLinks.length){const inst=new T.InstancedMesh(disk,mat(observing?0xffcf72:0xf2e3a1),cachedLinks.length);const dummy=new T.Object3D();
  cachedLinks.forEach(({a,b},i)=>{const [ax,az]=a.split(',').map(Number),[bx,bz]=b.split(',').map(Number);
   dummy.position.set((ax+bx)/2,Math.max(ground(ax,az),ground(bx,bz))+.035,(az+bz)/2);
   dummy.rotation.set(-Math.PI/2,0,Math.atan2(bz-az,bx-ax));dummy.scale.set(.52,observing?.28:.15,1);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix)});
  inst.computeBoundingSphere();inst.frustumCulled=false;linkLayer.add(inst)}
 if(observing&&inHome){const model=observationModel(game.objects,activeVisitors,animalRoutes);cachedObservation=model;
  const colors={tree:0x2e7d4f,flower:0xe58bb1,water:0x2f7fb8};
  const marks=observationMarks(model,economical);cachedMarks=marks;
  for(const kind of Object.keys(colors)){const list=marks.filter(m=>m.kind===kind);if(!list.length)continue;
   const inst=new T.InstancedMesh(disk,mat(colors[kind]),list.length);const dummy=new T.Object3D();
   list.forEach((m,i)=>{dummy.position.set(m.x,ground(m.x,m.z)+.07,m.z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(m.sx,m.sz,1);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix)});
   inst.computeBoundingSphere();inst.frustumCulled=false;linkLayer.add(inst)}
  if(model.activityCells.length){const inst=new T.InstancedMesh(disk,mat(0xffffff),Math.min(model.activityCells.length,economical?24:64));const dummy=new T.Object3D();
   model.activityCells.slice(0,economical?24:64).forEach((cell,i)=>{const [cx,cz]=cell.split(',').map(Number);
    dummy.position.set(cx,ground(cx,cz)+.09,cz);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(.12,.12,1);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix)});
   inst.computeBoundingSphere();inst.frustumCulled=false;linkLayer.add(inst)}
  const panel=$('#observePanel');panel.hidden=false;
  panel.innerHTML='';const sum=document.createElement('span');sum.className='observeSummary';sum.textContent=model.reasons[0]||'生態連結成立中。';const det=document.createElement('details');const sm=document.createElement('summary');sm.textContent='詳細';det.append(sm,document.createTextNode([...model.reasons,...model.hints].join(' ')));panel.append(sum,det);
 }else{$('#observePanel').hidden=true}
 props.updateMatrixWorld(true);
 const batches=new Map();
 for(const group of props.children){group.traverse(m=>{if(!m.isMesh)return;const id=batchKey(m);let b=batches.get(id);if(!b){b={geometry:m.geometry,material:instanceMaterial(m.material),matrices:[],colors:[],cellIds:[],parts:[]};batches.set(id,b)}b.matrices.push(m.matrixWorld.clone());b.colors.push(m.material.color);b.cellIds.push(group.userData.cell);b.parts.push({cell:group.userData.cell,kind:m.userData.motion||'',type:game.objects.get(key(group.userData.cell.x,group.userData.cell.z))})})}
 props.clear();
 for(const b of batches.values()){const m=new T.InstancedMesh(b.geometry,b.material,b.matrices.length);b.matrices.forEach((v,i)=>{m.setMatrixAt(i,v);m.setColorAt(i,b.colors[i])});m.userData.cellIds=b.cellIds;m.computeBoundingSphere();props.add(m);sceneryTemplates.push({mesh:m,matrices:b.matrices,parts:b.parts})}
 tickScenery(performance.now(),true);
}
// Renderer-independent input/state, and orthographic projection for the fallback.
let photoMode=false,placePointerId=null,userFramed=false,observing=false,cachedObservation=null,cachedMarks=[];
function observationMarks(model,low){const off={tree:[[-.34,-.34,.14,.035],[.34,.34,.035,.14]],flower:[[-.32,0,.045,.045],[.32,0,.045,.045]],water:[[0,-.35,.20,.04],[0,.35,.20,.04]]};
 return Object.entries(model.habitats).flatMap(([kind,cells])=>cells.slice(0,low?12:32).flatMap(cell=>{const [cx,cz]=cell.split(',').map(Number);
  return off[kind].map(([dx,dz,sx,sz])=>({kind,x:cx+dx,z:cz+dz,sx,sz}))}))}let renderer=null,ctx=null,canvas=null,mode='',quality=profile.settings.quality==='low'?'low':'high',tool='tree',selected=null,pending=null,zoom=1,yaw=.58,pitch=.76,panX=0,panY=0,W=1,H=1,base=12,dirty=true,frames=0,last=0,fps=0,raf=0;
rebuild();
const benchmark=query.has('bench'),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.15);
function fallback(reason){pointers.clear();lastPinch=null;if(renderer){renderer.dispose();renderer=null}view.replaceChildren();canvas=document.createElement('canvas');ctx=canvas.getContext('2d');view.append(canvas);mode='2.5D';$('#stage').dataset.mode='2d';tx('#mode','2.5D');tx('#quality','2.5D 模式');$('#quality').disabled=true;bind();resize();notify(reason)}
function init(){if(query.has('fallback')||profile.settings.quality==='2d')return fallback('2.5D 相容模式 · 建造功能不變');try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;canvas=renderer.domElement;view.append(canvas);mode='WebGL';$('#stage').dataset.mode='3d';tx('#mode','3D · WebGL');canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('3D 中斷，已切換至 2.5D')},{once:true});bind();resize()}catch(e){console.warn('WebGL unavailable:',e);fallback('裝置不支援 3D，已切換至 2.5D')}}
function recamera(){panX=T.MathUtils.clamp(panX,-W*.65,W*.65);panY=T.MathUtils.clamp(panY,-H*.65,H*.65);const aspect=W/H;let vertical=base/zoom;camera.left=-vertical*aspect/2;camera.right=vertical*aspect/2;camera.top=vertical/2;camera.bottom=-vertical/2;camera.position.set(Math.sin(yaw)*Math.cos(pitch)*20,Math.sin(pitch)*20,Math.cos(yaw)*Math.cos(pitch)*20);camera.lookAt(0,0,0);camera.updateMatrixWorld();const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);camera.position.addScaledVector(right,-panX*vertical/H).addScaledVector(up,panY*vertical/H);camera.updateMatrixWorld();camera.updateProjectionMatrix();dirty=true}
function resize(){W=view.clientWidth;H=view.clientHeight;base=Math.max(13.6,14.4*H/W);if(H<520&&W>H)base=12.9;base*=islandScale;const ratio=renderRatio(W,H,devicePixelRatio||1,quality,!!renderer);if(renderer){renderer.setPixelRatio(ratio);renderer.setSize(W,H,false)}else if(canvas){canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);ctx.setTransform(ratio,0,0,ratio,0,0)}markerHudRects=null;if(userFramed)recamera();else frameScene()}
function project(x,y,z){let v=new T.Vector3(x,y,z).project(camera);return [(v.x+1)*W/2,(1-v.y)*H/2,v.z]}
function poly(points,color){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill()}
function contour(scale,y){return Array.from({length:96},(_,i)=>{let p=ringPoint(i*2*Math.PI/96,scale,y);return project(p.x,p.y,p.z)})}
function ellipse(p,rx,ry,color){ctx.beginPath();ctx.ellipse(p[0],p[1],Math.max(1,rx),Math.max(1,ry),0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function drawDecor2d(x,z,t,s){const h=ground(x,z),quad=(a,b,c,d,y,fill)=>poly([[a,b],[c,b],[c,d],[a,d]].map(([dx,dz])=>project(x+dx,h+y,z+dz)),fill);if(t==='path'){quad(-.36,-.35,.36,.35,.04,'#9a9c89');for(let j=-1;j<=1;j++)quad(j*.19-.09,-.32,j*.19+.09,.32,.09,'#c4c0ae')}else if(t==='boardwalk'){for(let j=-2;j<=2;j++)quad(j*.16-.071,-.385,j*.16+.071,.385,.15,j%2?'#c19c69':'#a97d4e');for(const dx of [-.37,.37]){ctx.strokeStyle='#89684c';ctx.lineWidth=3;const a=project(x+dx,h+.34,z-.34),b=project(x+dx,h+.34,z+.34);ctx.beginPath();ctx.moveTo(...a.slice(0,2));ctx.lineTo(...b.slice(0,2));ctx.stroke()}}else if(t==='pavilion'){quad(-.4,-.4,.4,.4,.13,'#bca17a');for(const dx of [-.32,.32])for(const dz of [-.32,.32]){const a=project(x+dx,h+.13,z+dz),b=project(x+dx,h+.9,z+dz);ctx.strokeStyle='#89684c';ctx.lineWidth=Math.max(3,.07*s);ctx.beginPath();ctx.moveTo(...a.slice(0,2));ctx.lineTo(...b.slice(0,2));ctx.stroke()}const a=project(x,h+1.35,z);for(const [dx,dz,ex,ez,c] of [[-.5,-.5,.5,-.5,'#8aa18a'],[.5,-.5,.5,.5,'#5a7865'],[.5,.5,-.5,.5,'#6d8d75'],[-.5,.5,-.5,-.5,'#799a7d']])poly([a,project(x+dx,h+.76,z+dz),project(x+ex,h+.76,z+ez)],c)}else{quad(-.4,-.4,.4,.4,.12,'#c4bdab');quad(-.30,-.30,.30,.30,.14,'#96aa75');ellipse(project(x,h+.16,z),.22*s,.12*s,'#e0ccb0')}}
let cachedTerrain2d=null,cachedTerrainSignature='';
const hexColor=n=>'#'+n.toString(16).padStart(6,'0');
function render2d(){const b=activeBiome();ctx.clearRect(0,0,W,H);poly(contour(1.16*coastPulse(sceneryClock,2,reduced()).scale,-.78),'#a4d8d0');poly(contour(1.09*coastPulse(sceneryClock,1,reduced()).scale,-.73),'#c2e6da');const sig=[W,H,canvas.width,canvas.height,yaw,pitch,panX,panY,zoom,islandScale,activeBiomeId()].join('|');if(sig!==cachedTerrainSignature){cachedTerrainSignature=sig;cachedTerrain2d=document.createElement('canvas');cachedTerrain2d.width=canvas.width;cachedTerrain2d.height=canvas.height;const out=ctx;ctx=cachedTerrain2d.getContext('2d');ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);poly(contour(.96,-.92),hexColor(b.bands[0]));poly(contour(1.02,-.38),hexColor(b.bands[2]));poly(contour(1,0),hexColor(b.bands[3]));poly(contour(.92,.1),hexColor(b.bands[4]));poly(contour(.83,.15),hexColor(b.ground[1]));for(let i=0;i<top.length;i+=9){const pts=[];let avg=0;for(let j=0;j<9;j+=3){pts.push(project(top[i+j],top[i+j+1],top[i+j+2]));avg+=top[i+j+1]/3}const tint=Math.round(122+avg*95);poly(pts,b===BIOMES.home?'rgb('+tint+','+Math.round(170+avg*60)+','+Math.round(91+avg*45)+')':hexColor(biomeTint(avg,top[i],top[i+2],b).getHex()))}ctx=out}ctx.drawImage(cachedTerrain2d,0,0,W,H);if(b.feature){const s=H/(base/zoom);for(let i=0;i<10;i++){const v=ringPoint(i*2*Math.PI/10+.26,.943,.12),p=project(v.x,v.y,v.z);if(b.feature==='maple-leaves'){for(let j=0;j<3;j++)ellipse([p[0]+(j-1)*.13*s,p[1]-j*.025*s],.13*s,.045*s,hexColor(b.accent));continue;}if(b.feature==='moon-buds'){for(let j=0;j<2;j++){const x=p[0]+(j-.5)*.16*s,y=p[1]-.28*s;poly([[x-.018*s,p[1]],[x+.018*s,p[1]],[x+.015*s,y],[x-.015*s,y]],'#72a0a3');ellipse([x,y],.09*s,.075*s,hexColor(b.accent));}continue;}if(b.feature==='sand-steps'){poly([[p[0]-.27*s,p[1]],[p[0]-.20*s,p[1]-.13*s],[p[0]+.21*s,p[1]-.13*s],[p[0]+.27*s,p[1]]],'#c99b63');poly([[p[0]-.18*s,p[1]-.13*s],[p[0]-.12*s,p[1]-.25*s],[p[0]+.13*s,p[1]-.25*s],[p[0]+.2*s,p[1]-.13*s]],'#e6bf88');poly([[p[0]+.19*s,p[1]],[p[0]+.26*s,p[1]-.22*s],[p[0]+.32*s,p[1]]],hexColor(b.accent));continue;}ellipse(p,.25*s,.095*s,hexColor(b.accent));if(b.feature==='basalt'||b.feature==='fern'||b.feature==='reed'||b.feature==='coral'){const q=project(v.x,v.y+.35,v.z);poly([[p[0]-.12*s,p[1]],[q[0],q[1]],[p[0]+.12*s,p[1]]],hexColor(b.accent))}}}for(const [k,t] of game.objects){if(t!=='water')continue;const [x,z]=k.split(',').map(Number),y=waterLevels.get(k);poly(waterOutline(game.objects,x,z,.018).map(([a,b])=>project(a,y-.012,b)),'#d9d19e');poly(waterOutline(game.objects,x,z,.085).map(([a,b])=>project(a,y,b)),'#459eac');const q=sceneryPose(x,z,sceneryClock,'water',reduced()),w1=project(x-.10+q.water,y+.01,z-.14),w2=project(x+.20+q.water,y+.01,z-.14);ctx.strokeStyle='#c0efdf';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(w1[0],w1[1]);ctx.lineTo(w2[0],w2[1]);ctx.stroke()}const flow=shorelineFlow();ctx.strokeStyle='#c4eedc';ctx.lineWidth=1.4;for(let i=0;i<flow.length;i+=2){const a=flow[i],b=flow[i+1],p=project(a.x,a.y,a.z),q=project(b.x,b.y,b.z);ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke()}const stream=coastalStream();if(stream.length){ctx.strokeStyle='#8fd6d4';ctx.lineWidth=6;ctx.beginPath();stream.forEach((v,i)=>{const p=project(v.x,v.y,v.z);i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])});ctx.stroke()}if(tool!=='inspect')for(const {x,z} of extendedCells)if((inHome?game.allowed(x,z):isCell(x,z))&&game.objects.get(key(x,z))!=='water')poly([[-.46,-.46],[.46,-.46],[.46,.46],[-.46,.46]].map(([a,b])=>project(x+a,cellHeight(x,z),z+b)),guided.has(key(x,z))?'#ffde7899':'#f7f8d444');if(selected){let points=[[-.48,-.48],[.48,-.48],[.48,.48],[-.48,.48]].map(([a,b])=>project(selected.x+a,Math.max(cellHeight(selected.x,selected.z)+.025,waterLevels.get(key(selected.x,selected.z))??0),selected.z+b));ctx.beginPath();points.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.lineWidth=3;ctx.strokeStyle=game.objects.has(key(selected.x,selected.z))?'#f5c49b':'#ffe7a5';ctx.stroke()};if(inHome&&observing&&cachedMarks.length){const s=H/(base/zoom);for(const m of cachedMarks){const pp=project(m.x,ground(m.x,m.z)+.07,m.z);ctx.fillStyle={tree:'#2e7d4f',flower:'#e58bb1',water:'#2f7fb8'}[m.kind];ctx.beginPath();ctx.ellipse(pp[0],pp[1],Math.max(1,m.sx*s),Math.max(1,m.sz*s*.55),0,0,7);ctx.fill()}}if(inHome&&observing&&cachedObservation){ctx.fillStyle='#ffffff';for(const cell of cachedObservation.activityCells.slice(0,economical?24:64)){const [cx,cz]=cell.split(',').map(Number);const pp=project(cx,ground(cx,cz)+.09,cz);ctx.beginPath();ctx.arc(pp[0],pp[1],3,0,7);ctx.fill()}}if(inHome){ctx.strokeStyle=observing?'#ffb347':'#e8d98a';ctx.lineWidth=observing?6:3;ctx.lineCap='round';for(const {a:la,b:lb} of cachedLinks){const [ax,az]=la.split(',').map(Number),[bx,bz]=lb.split(',').map(Number);const pa=project(ax,ground(ax,az)+.04,az),pb=project(bx,ground(bx,bz)+.04,bz);ctx.beginPath();ctx.moveTo(pa[0],pa[1]);ctx.lineTo(pb[0],pb[1]);ctx.stroke()}}const s=H/(base/zoom),items=[...game.objects].filter(([,t])=>t!=='water').map(([k,t])=>{let [x,z]=k.split(',').map(Number);return{x,z,t,p:project(x,ground(x,z),z)}}).sort((a,b)=>b.p[2]-a.p[2]);for(const {x,z,t,p} of items){ellipse(p,.39*s,.20*s,'#7b9e59');if(DECOR_TOOLS.includes(t)){drawDecor2d(x,z,t,s)}else if(t==='tree'){const look=visualPlant(x,z,game.objects),hex=n=>'#'+n.toString(16).padStart(6,'0');const q=sceneryPose(x,z,sceneryClock,'tree',reduced()),grow=growths.has(key(x,z))?growthScale(sceneryClock-growths.get(key(x,z)),reduced()):1;let p1=project(x+q.sway,ground(x,z)+.85*grow,z);ctx.strokeStyle='#92714b';ctx.lineWidth=.16*s;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p1[0],p1[1]);ctx.stroke();if(look.shape===1){let a=project(x+q.sway*1.7,ground(x,z)+1.7*grow,z);poly([[a[0],a[1]],[p1[0]-.49*s,p1[1]+.15*s],[p1[0]+.49*s,p1[1]+.15*s]],hex(look.canopy[0]));poly([[a[0],a[1]],[p1[0]-.32*s,p1[1]-.10*s],[p1[0]+.32*s,p1[1]-.10*s]],hex(look.canopy[1]))}else{if(look.shape===2){ellipse(p1,.66*s,.30*s,hex(look.canopy[0]));ellipse(project(x-.34+q.sway*1.2,ground(x,z)+1.02*grow,z),.36*s,.24*s,hex(look.canopy[1]));ellipse(project(x+.30+q.sway*1.5,ground(x,z)+1.10*grow,z),.38*s,.26*s,hex(look.canopy[2]))}else{ellipse(p1,.50*s,.40*s,hex(look.canopy[0]));ellipse(project(x-.14+q.sway*1.2,ground(x,z)+1.18*grow,z),.38*s,.34*s,hex(look.canopy[1]));ellipse(project(x+.08+q.sway*1.5,ground(x,z)+1.46*grow,z),.28*s,.32*s,hex(look.canopy[2]))}}}else if(t==='rock'){ellipse(project(x,ground(x,z)+.19,z),.43*s,.30*s,'#95aaa0');ellipse(project(x-.1,ground(x,z)+.26,z),.27*s,.16*s,'#c0cbb7')}else{for(let i=0;i<3+Math.floor(unitRandom(x,z,89)*3);i++){let a=i*2.4+unitRandom(x,z,91+i);const q=sceneryPose(x,z,sceneryClock,'flower',reduced()),grow=growths.has(key(x,z))?growthScale(sceneryClock-growths.get(key(x,z)),reduced()):1;let f=project(x+(unitRandom(x,z,83)-.5)*.3+Math.cos(a)*(.1+unitRandom(x,z,97+i)*.18)+q.sway,ground(x,z)+(.16+unitRandom(x,z,101+i)*.2)*grow,z+(unitRandom(x,z,87)-.5)*.3+Math.sin(a)*.18);ellipse(f,.09*s,.09*s,'#'+visualPlant(x,z,game.objects).petals[i%3].toString(16).padStart(6,'0'))}}}}
function draw(){positionAnimalMarker();if(renderer)renderer.render(scene,camera);else{render2d();const s=H/(base/zoom);if(pending){ctx.globalAlpha=.65;const {x,z}=pending,p=project(x,ground(x,z)+.2,z);if(tool==='water'){const copy=new Map(game.objects);copy.set(key(x,z),'water');const y=lakeLevels(copy).get(key(x,z));poly(waterOutline(copy,x,z,.085).map(([a,b])=>project(a,y,b)),'#e5f4bd')}else if(tool==='tree'){ellipse(project(x,ground(x,z)+.85,z),.45*s,.46*s,'#f0dd9f')}else if(tool==='rock'){ellipse(p,.42*s,.25*s,'#f0dd9f')}else if(DECOR_TOOLS.includes(tool)){drawDecor2d(x,z,tool,s)}else{for(let i=0;i<3;i++)ellipse([p[0]+(i-1)*.17*s,p[1]],.10*s,.09*s,'#f0dd9f')}ctx.globalAlpha=1}for(const a of activeVisitors)drawWildlife2d(a,s)}}
function drawWildlife2d(a,s){
 const p=visitorScreen(a),v=visitorFrames.get(visitorKey(a)),size=s*(inHome||sandbox?1:1.35);
 if(isFlutter(a)){
  const spread=.25*Math.max(.38,Math.abs(Math.cos(v?.wing||0))),y=.10*Math.sin(v?.wing||0);
  for(const side of [-1,1]){
   ellipse([p[0]+side*spread*size,p[1]-y*size],.24*size,.17*size,'#874226');
   ellipse([p[0]+side*spread*size,p[1]-y*size],.19*size,.13*size,'#ffa42d');
   ellipse([p[0]+side*spread*.75*size,p[1]+.15*size-y*size],.14*size,.10*size,'#ffda6a');
  }
  ellipse(p,.05*size,.19*size,'#513a36');
 }else if(winged(a)){
  const spread=.26*Math.max(.45,Math.abs(Math.cos(v?.wing||0))),y=.15*Math.sin(v?.wing||0);
  for(const sign of [-1,1])ellipse([p[0]+sign*spread*size,p[1]-y*size],.27*size,.075*size,'#326f71');
  ellipse(p,.15*size,.11*size,'#eee0b3');ellipse([p[0],p[1]-.09*size],.09*size,.075*size,'#42675f');
 }else if(a.kind==='deer'){
  const a0=animalAnchor(a),x=a0.x+(v?.x||0),y=a0.y+(v?.y||0)+wildlife.position.y,z=a0.z+(v?.z||0),h=v?.heading||0,q=project(x+Math.sin(h),y,z+Math.cos(h)),dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1,hx=inHome?dx/l*.16*size:.13*size,hy=inHome?dy/l*.16*size:0;const dip=v?.posture==='drink'?.12*size:0;ellipse(p,.25*size,.16*size,'#bc9363');ellipse([p[0]+hx,p[1]+hy-.14*size+dip],.075*size,.09*size,'#d3b58d');ellipse([p[0]+hx,p[1]+hy-.25*size+dip],.035*size,.09*size,'#6e9256');
 }else{
  ellipse(p,.21*size,.14*size,'#418343');for(const side of [-1,1]){const q=[p[0]+side*.11*size,p[1]-.10*size];ellipse(q,.065*size,.065*size,'#e8f3a8');ellipse(q,.030*size,.030*size,'#244b36')}
 }
}

function tickScenery(t,force=false){
 const reduce=reduced(),interval=economical?WIND_TICK_LOW:WIND_TICK_HIGH;
 if(!force&&(reduce||t-lastSceneryTick<interval))return;
 lastSceneryTick=t;sceneryClock=reduce?0:t;
 for(const {mesh:m,matrices,parts} of sceneryTemplates){let changed=false;
  for(let i=0;i<parts.length;i++){const {cell:{x,z},kind,type}=parts[i],id=key(x,z),birth=growths.get(id);
   if(!kind&&birth===undefined)continue;
   const pose=sceneryPose(x,z,t,kind,reduce),g=type==='water'||birth===undefined?1:growthScale(t-birth,reduce),h=ground(x,z);
   sceneryMatrix.copy(matrices[i]);
   if(kind==='water'){sceneryShift.makeTranslation(pose.water,0,pose.offset*.2);sceneryMatrix.premultiply(sceneryShift)}
   else{sceneryPivot.makeTranslation(-x,-h,-z);sceneryRotation.makeRotationZ(pose.sway);sceneryScale.makeScale(1,g,1);sceneryShift.makeTranslation(x,h,z);sceneryMatrix.premultiply(sceneryPivot).premultiply(sceneryScale).premultiply(sceneryRotation).premultiply(sceneryShift)}
   m.setMatrixAt(i,sceneryMatrix);changed=true;
  }
  if(changed)m.instanceMatrix.needsUpdate=true;
 }
 for(const [id,birth] of growths)if(reduce||t-birth>=GROW_MS)growths.delete(id);
 for(const m of sea.children)if(m.userData.wave!==undefined){const p=coastPulse(t,m.userData.wave,reduce);m.scale.set(p.scale,1,p.scale);m.material.opacity=p.opacity}
 dirty=true;
}
function loop(t){raf=0;if(platformPaused||(!cloud.active&&document.hidden))return;if(!reduced()){tickScenery(t);if(activeVisitors.length)tickWildlife(t);}else if(sceneryClock!==0){
 discoveryUntil=0;wildlife.position.y=0;tickScenery(t,true);tickWildlife(t,true);
}if(discoveryUntil){if(t<discoveryUntil){wildlife.position.y=.07*Math.sin((discoveryUntil-t)/800*Math.PI);dirty=true}else{wildlife.position.y=0;discoveryUntil=0;dirty=true}}if(!last)last=t;frames++;if(t-last>=1000){fps=Math.round(frames*1000/(t-last));tx('#fps',benchmark?(fps+(renderer?' FPS':' RAF/s')):'按需渲染');frames=0;last=t}if(dirty||(renderer&&benchmark)){draw();dirty=false}raf=requestAnimationFrame(loop)}
let toastTimer;function layoutNotices(){const banner=$('#newDiscovery'),toast=$('#toast');if(!banner||banner.hidden)return;if(toast.classList.contains('visible')&&toast.textContent){const r=toast.getBoundingClientRect();banner.style.top='auto';banner.style.bottom=Math.max(8,innerHeight-r.top+8)+'px'}else{banner.style.bottom='';banner.style.top=''}}
function notify(s){tx('#toast',s);$('#toast').classList.add('visible');layoutNotices();clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('#toast').classList.remove('visible');layoutNotices()},3500)}
const labels={tree:'樹木',flower:'野花',rock:'岩石',water:'湖泊',...DECOR_LABELS};
// Hints are advisory only. They do not change placement legality or scoring.
function refreshGuidance(){
 guided=!inHome&&!sandbox&&tool!=='inspect'?guideCells(game.objects,tool,game.level.objective,game.level.sequence.slice(game.planted)):new Set();
 goldGrid.visible=guided.size>0;
 if(!goldGrid.visible)return;
 extendedCells.forEach(({x,z},i)=>{tmp.position.set(x,cellHeight(x,z)+.013,z);tmp.scale.setScalar(guided.has(key(x,z))?1:0);tmp.updateMatrix();goldGrid.setMatrixAt(i,tmp.matrix)});goldGrid.instanceMatrix.needsUpdate=true;
}
function guidanceHint(){
 if(inHome||sandbox)return pending?'再次點選或確認放置':tool==='inspect'?'點選物件探索':'點選空地預覽';
 if(tool==='inspect')return activeVisitors.length?'點選動物探索，或查看動物清單':'點選物件探索';
 if(pending){if(tool==='rock')return isCoastalCell(pending.x,pending.z)?'海岸岩石 · 再點選或確認放置':'非海岸格 · 不計入海岸岩石目標';return '再次點選或確認放置'}
 if(game.level.objective[1]>1&&['forest','wetland'].includes(game.level.objective[0]))return guided.size?'金色格可完成獨立棲地目標':'目前無可達成提示 · 可復原重試';
 if(tool==='rock')return '金色格為海岸 · 點選預覽';
 if(tool==='tree')return guided.size?'金色格接鄰樹木 · 3 棵相連吸引林鳥':'3 棵相連樹木吸引林鳥';
 if(tool==='flower')return guided.size?'金色格接鄰野花或湖泊 · 點選預覽':'3 格相連野花吸引蝴蝶';
 if(tool==='water')return guided.size?'金色格接鄰湖泊或野花 · 點選預覽':'2 格相連湖泊＋鄰花吸引青蛙';
 return '點選空地預覽';
}
function animalAnchor(a,water=waterLevels){
 const [x,z]=a.cell.split(',').map(Number),h=ground(x,z);
 if(a.kind==='bird'||a.kind==='gull')return new T.Vector3(x+.19,h+(a.kind==='gull'?.85:1.85),z);
 if(isFlutter(a))return new T.Vector3(x,h+.82,z);
 if(a.kind==='deer')return new T.Vector3(x+.25,h+.41,z+.17);
 return new T.Vector3(x+.29,(water.get(a.cell)??h)+.12,z);
}
function visitorScreen(a){const v=animalAnchor(a),p=visitorFrames.get(visitorKey(a));return project(v.x+(p?.x||0),v.y+(p?.y||0)+wildlife.position.y,v.z+(p?.z||0))}
function clearAnimalMarker(){markedAnimal=null;clearTimeout(animalTimer);$('#animalMarker').hidden=true;$('#animalRing').hidden=true}
let markerHudRects=null,markerLabelSize=null;
// HUD geometry changes outside resize too (failure notice expanding the
// mission card, reward buttons appearing): invalidate the cached rects
// whenever those boxes actually resize, never measure per frame.
if(window.ResizeObserver){const hudObserver=new ResizeObserver(()=>{markerHudRects=null});for(const sel of ['.mission','.worldNav','.bottom','.camera','#toast']){const el=document.querySelector(sel);if(el)hudObserver.observe(el)}}
function cacheMarkerLayout(){markerHudRects=['.mission','#rewardActions','.worldNav','.bottom','.camera','#toast'].map(sel=>document.querySelector(sel)?.getBoundingClientRect()).filter(r=>r&&r.width&&r.height);
 const m=$('#animalMarker');markerLabelSize={w:m.offsetWidth||120,h:m.offsetHeight||34}}
function positionAnimalMarker(){if(!markedAnimal)return;const [x,y]=visitorScreen(markedAnimal),m=$('#animalMarker'),ring=$('#animalRing');
 ring.hidden=false;ring.style.left=x+'px';ring.style.top=y+'px';
 const vis=x>=-20&&x<=W+20&&y>=-20&&y<=H+20;m.style.visibility=vis?'visible':'hidden';if(!vis){ring.style.visibility='hidden';return}
 if(!markerHudRects||!markerLabelSize)cacheMarkerLayout();
 // Ring anchored on the true visitor position: hide only the ring while
 // it would paint over HUD controls; it reappears once clear. Cached
 // rects only, no per-frame DOM measurement, visitorScreen unchanged.
 const ringRect={x:x-10,y:y-10,width:20,height:20};
 ring.style.visibility=markerHudRects.some(o=>ringRect.x<o.x+o.width&&o.x<ringRect.x+ringRect.width&&ringRect.y<o.y+o.height&&o.y<ringRect.y+ringRect.height)?'hidden':'visible';
 const {w,h}=markerLabelSize,gap=14;
 const candidates=[[x-w/2,y-h-gap],[x-w/2,y+gap],[x+gap,y-h/2],[x-w-gap,y-h/2]];
 const hit=r=>markerHudRects.some(o=>r.x<o.x+o.width&&o.x<r.x+r.width&&r.y<o.y+o.height&&o.y<r.y+r.height);
 const pick=candidates.map(([cx,cy])=>({x:Math.max(4,Math.min(W-w-4,cx)),y:Math.max(4,Math.min(H-h-4,cy))})).find(r=>!hit({x:r.x,y:r.y,width:w,height:h}));
 // No safe candidate: hide only the text label (ring stays) instead of
 // dropping it over the toolbar; it reappears when a candidate frees up.
 if(!pick){m.style.visibility='hidden';return}
 m.style.visibility='visible';m.style.left=pick.x+'px';m.style.top=pick.y+'px'}
function showAnimalMarker(a,arrival=false,label=null){clearAnimalMarker();markedAnimal=a;const m=$('#animalMarker');m.hidden=false;m.textContent=tr((arrival?'新到訪：':'')+(label||a.name||ANIMAL_NAMES[a.kind]));m.classList.toggle('arrival',arrival);markerHudRects=null;markerLabelSize=null;positionAnimalMarker();animalTimer=setTimeout(clearAnimalMarker,6500);dirty=true}
$('#wildlifeOpen').onclick=()=>{const list=$('#wildlifeList'),rules=$('#habitatRules');list.replaceChildren();rules.replaceChildren();tx('#wildlifeTitle','島上動物');tx('#wildlifeClose','關閉');tx('#habitatTitle','如何吸引動物？');tx('#wildlifeSummary',activeVisitors.length?'目前島上有 '+activeVisitors.length+' 位動物訪客':'目前尚無動物，建立棲地後就會到訪。');tx('#wildlifeGuideNote',inHome?'圖鑑只記錄主島觀察到的生物；挑戰、群島與旅程的訪客不會收藏。':'挑戰訪客不會記入圖鑑；回主島打造棲地即可收藏。');for(const a of activeVisitors){const row=document.createElement('div'),name=document.createElement('strong'),b=document.createElement('button');row.className='wildlife-row';name.textContent=tr(a.name||ANIMAL_NAMES[a.kind]);b.textContent=tr('定位');b.onclick=()=>{closeAllDialogs();home();showAnimalMarker(a,false,a.name)};row.append(name,b);list.append(row)}for(const rule of Object.values(HABITAT_RULES)){const li=document.createElement('li');li.textContent=tr(rule);rules.append(li)}openDlg($('#wildlifeDialog'))};
$('#wildlifeClose').onclick=()=>closeDlg($('#wildlifeDialog'));$('#homeAnimalOpen').onclick=()=>$('#wildlifeOpen').click();
// SW28-H01~H04 歸來的候鳥. Hoisted function declarations only: rebuild()
// runs at module top level before this block, so no const helpers here.
function encounterState(){return profile.encounters?.[ENCOUNTER_ID]||null}
function encounterText(){return ENCOUNTER_TEXT[profile.settings.lang]||ENCOUNTER_TEXT['zh-Hant']}
function encounterCounts(){let trees=0,flowers=0;for(const t of game.objects.values()){if(t==='tree')trees++;else if(t==='flower')flowers++}return{trees,flowers}}
function encounterRouteInfo(){const bird=activeVisitors.find(a=>a.id==='fernfin');if(!bird)return null;const path=encounterRoute(game.objects,bird.cell);if(!path||path.length<2)return null;const end=path[path.length-1];const meadow=groups(game.objects,'flower').find(g=>g.includes(end));return{path,meadowSize:meadow?meadow.length:0,meadowCells:meadow?[...meadow]:[]}}
function encounterEval(){return evaluateEncounter({bio,season:profile.season,visitors:activeVisitors,state:encounterState(),routeInfo:encounterRouteInfo()})}
function encounterClusterCells(){const bird=activeVisitors.find(a=>a.id==='fernfin');const treeGroups=groups(game.objects,'tree');const forest=treeGroups.find(g=>bird&&g.includes(bird.cell))||treeGroups.find(g=>g.length>=3)||[];const adjacent=new Set(forest.flatMap(k=>{const[x,z]=k.split(',').map(Number);return[key(x+1,z),key(x-1,z),key(x,z+1),key(x,z-1)]}));const meadow=groups(game.objects,'flower').filter(g=>g.some(k=>adjacent.has(k))).flat();return[...forest,...meadow]}
let encounterBusy=false,encounterFailedAction=null;
function refreshEncounterCard(){const card=$('#encounterCard');if(!inHome||diagnostic||sandbox){card.hidden=true;return}card.hidden=false;const t=encounterText(),keys={noForest:'cardClueNoForest',season:'cardClueSeason',away:'cardClueAway',restless:'cardClueRestless',feeding:'cardClueFeeding',met:'cardClueMet',waiting:'cardClueWaiting',sheltering:'cardClueSheltering',returnedObserve:'cardClueReturnedObserve',returnedShelter:'cardClueReturnedShelter'};$('#encounterClue').textContent=t[keys[encounterEval().clue]]||t.cardClueMet;$('#encounterOpen').textContent=t.openButton;const retry=$('#encounterRetry');retry.hidden=!encounterFailedAction;retry.textContent=t.retry}
function renderEncounterDialog(){const t=encounterText(),state=encounterState(),ev=encounterEval(),keys={noForest:'cardClueNoForest',season:'cardClueSeason',away:'cardClueAway',restless:'cardClueRestless',feeding:'cardClueFeeding',met:'cardClueMet',waiting:'cardClueWaiting',sheltering:'cardClueSheltering',returnedObserve:'cardClueReturnedObserve',returnedShelter:'cardClueReturnedShelter'};$('#encounterTitle').textContent=t.title;$('#encounterClose').textContent=t.close;$('#encounterJournalTitle').textContent=t.journalTitle;
 $('#encounterStory').textContent=ev.companion?t.journalReturnedObserve:ev.crossHabitat?t.journalReturnedShelter:state?.stage==='waiting'&&ev.clue==='waiting'?t.storyWaiting:state?.stage==='sheltering'&&ev.clue==='sheltering'?t.shelterHint:state?.stage==='met'&&ev.canChoose?(bio.meadow>=1?t.storyFeeding:t.storyRestless):t[keys[ev.clue]]||t.storyMet;
 $('#encounterObserve').hidden=!ev.canChoose;$('#encounterShelter').hidden=!ev.canChoose;$('#encounterObserve').textContent=t.observe;$('#encounterShelter').textContent=t.shelter;$('#encounterLeave').textContent=t.leave;
 const retry=$('#encounterDialogRetry');retry.hidden=!encounterFailedAction;retry.textContent=t.retry;
 const list=$('#encounterJournal');list.replaceChildren();const journal=journalKeys(state),label={met:'journalMet',observe:'journalObserve',waiting:'journalWaiting',shelter:'journalShelter',returnedObserve:'journalReturnedObserve',returnedShelter:'journalReturnedShelter'};
 if(!journal.length){const li=document.createElement('li');li.textContent=t.journalEmpty;list.append(li)}
 for(const k of journal){const li=document.createElement('li');li.textContent=t[label[k]]||k;list.append(li)}
 if(state?.stage==='returned'&&state.choice==='shelter'){const li=document.createElement('li');li.textContent=t.keepsake;list.append(li)}}
async function encounterTransition(action,change,after){if(encounterBusy||criticalBusy||platformPaused||diagnostic)return false;encounterBusy=true;let ok=false;try{ok=await critical(draft=>{draft.encounters=draft.encounters||{};const next=change(draft.encounters[ENCOUNTER_ID]||null);if(next)draft.encounters[ENCOUNTER_ID]=next;return next},after)}finally{encounterBusy=false}
 encounterFailedAction=ok?null:action;refreshEncounterCard();if($('#encounterDialog').open)renderEncounterDialog();return ok}
function encounterAfterReturn(textKey){closeAllDialogs();rebuild();update();notify(encounterText()[textKey]);const bird=activeVisitors.find(a=>a.id==='fernfin:companion')||activeVisitors.find(a=>a.id==='fernfin');if(bird)showAnimalMarker(bird,false,encounterText().title)}
function clearStaleEncounterRetry(action){if(encounterFailedAction!==action)return false;encounterFailedAction=null;refreshEncounterCard();if($('#encounterDialog').open)renderEncounterDialog();const t=encounterText(),keys={noForest:'cardClueNoForest',season:'cardClueSeason',away:'cardClueAway',restless:'cardClueRestless',feeding:'cardClueFeeding',met:'cardClueMet',waiting:'cardClueWaiting',sheltering:'cardClueSheltering',returnedObserve:'cardClueReturnedObserve',returnedShelter:'cardClueReturnedShelter'};notify(t[keys[encounterEval().clue]]||t.cardClueMet);return false}
async function runEncounterAction(action){if(!inHome||encounterBusy||criticalBusy||platformPaused)return false;const ev=encounterEval(),state=encounterState();
 if(action==='meet'){if(!ev.canMeet||state)return clearStaleEncounterRetry(action);return encounterTransition(action,s=>meetEncounter(s,profile.season),()=>{})}
 if(action==='observe'){if(!ev.canChoose)return clearStaleEncounterRetry(action);return encounterTransition(action,s=>chooseObserve(s,{season:profile.season,time:profile.world.time}),()=>{renderEncounterDialog();update();notify(encounterText().observeWaiting)})}
 if(action==='shelter'){if(!ev.canChoose)return clearStaleEncounterRetry(action);const baseline={...encounterCounts(),cells:encounterClusterCells()};return encounterTransition(action,s=>chooseShelter(s,baseline),()=>{renderEncounterDialog();update();notify(encounterText().shelterHint)})}
 if(action==='completeObserve'){if(state?.stage!=='waiting'||!observeProgress(state,{season:profile.season,time:profile.world.time,birdPresent:ev.birdPresent,observing}))return clearStaleEncounterRetry(action);return encounterTransition(action,s=>completeObserve(s),()=>encounterAfterReturn('observeDone'))}
 if(action==='completeShelter'){const validSeason=['spring','autumn'].includes(profile.season);if(state?.stage!=='sheltering'||!validSeason||bio.forest<1||!ev.birdPresent)return clearStaleEncounterRetry(action);const routeInfo=encounterRouteInfo();if(!routeInfo||!shelterProgress(state,{birdPresent:ev.birdPresent,clusterCells:encounterClusterCells(),meadowCells:routeInfo.meadowCells}))return clearStaleEncounterRetry(action);return encounterTransition(action,s=>completeShelter(s),()=>encounterAfterReturn('shelterDone'))}
 return false}
function checkEncounterProgress(){if(!inHome||diagnostic||sandbox||encounterBusy||criticalBusy||platformPaused||encounterFailedAction)return;const state=encounterState();if(state?.stage==='waiting')runEncounterAction('completeObserve');else if(state?.stage==='sheltering')runEncounterAction('completeShelter')}
$('#encounterOpen').onclick=async()=>{if(!inHome||criticalBusy||platformPaused)return;if(encounterEval().canMeet&&!encounterState()){const ok=await runEncounterAction('meet');if(!ok)return}renderEncounterDialog();openDlg($('#encounterDialog'))};
$('#encounterClose').onclick=()=>closeDlg($('#encounterDialog'));$('#encounterLeave').onclick=()=>closeDlg($('#encounterDialog'));
$('#encounterObserve').onclick=()=>runEncounterAction('observe');
$('#encounterShelter').onclick=()=>runEncounterAction('shelter');
$('#encounterRetry').onclick=()=>{if(encounterFailedAction)runEncounterAction(encounterFailedAction)};
$('#encounterDialogRetry').onclick=()=>{if(encounterFailedAction)runEncounterAction(encounterFailedAction)};
function update(){let n=game.planted,limit=inHome?game.capacity:sandbox?5:game.level.sequence.length;tx('#count',inHome?game.objects.size+' / '+limit+' 格':n+' / '+limit+' 次建造');$('#bar').style.width=Math.min(100,(inHome?game.objects.size:n)/limit*100)+'%';tx('#goal',inHome?'自由建造':sandbox?(game.complete?'復育完成':'復育試玩'):(game.finished?'★'.repeat(game.stars)+'☆'.repeat(3-game.stars):'復育中'));$('#undo').disabled=n===0;grid.visible=tool!=='inspect';highlight.visible=!!selected;$('#place').hidden=!pending;$('#placementGuide').hidden=tool==='inspect'||photoMode;$('#placeStep1').classList.toggle('active',!pending);$('#placeStep2').classList.toggle('active',!!pending);tx('#placeStep1','① 點空白格預覽'+(tool==='inspect'?'':labels[tool]));tx('#placeStep2','② 再點同格或按「確認放置」');tx('#place',pending?'確認放置'+labels[tool]:'確認放置');
 const stage=$('#stage');const route=inHome?'home':game.special?.kind==='expedition'?'expedition':game.special?'journey':'challenge';stage.dataset.route=route;const activeNav=route==='expedition'?'expeditionOpen':route==='journey'?'journeyOpenChallenge':'currentNav';for(const b of document.querySelectorAll('.worldNav button')){if(!sandbox&&!diagnostic&&b.id===activeNav)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}stage.dataset.playMode=diagnostic?'diagnostic':sandbox?'sandbox':inHome?'home':'challenge';stage.classList.toggle('diagnosticUI',benchmark);
 $('#challengeInfo').hidden=sandbox||inHome;$('#homeInfo').hidden=!inHome;$('#objective').hidden=sandbox||inHome;$('#objectiveMeta').hidden=sandbox||inHome;$('#remainingTools').hidden=sandbox||inHome;$('#homeQuickActions').hidden=!inHome||diagnostic;$('#homeScore').hidden=!inHome;$('#collapseMission').hidden=sandbox||inHome;$('#homeManage').hidden=!inHome;$('#observeToggle').hidden=!inHome||diagnostic;$('#currentNav').hidden=sandbox||diagnostic;$('#expeditionOpen').hidden=sandbox||inHome||diagnostic;$('#journeyOpenChallenge').hidden=sandbox||inHome||diagnostic;$('#remove').hidden=!inHome||!(selected&&game.objects.has(key(selected.x,selected.z)));if(inHome||sandbox){$('#claim').hidden=true;$('#nextChallenge').hidden=true;$('#returnHome').hidden=true}$('#shareIsland').hidden=diagnostic||!inHome||playablesBuild||cloud.active;$('#switchMode').hidden=sandbox||diagnostic;$('#homeExpeditionOpen').hidden=diagnostic||!inHome;$('#journeyOpen').hidden=diagnostic||!inHome;$('#journeySettings').hidden=diagnostic||sandbox;$('#photoMode').hidden=diagnostic||playablesBuild||cloud.active;tx('#decorOpen',DECOR_TOOLS.includes(tool)?DECOR_LABELS[tool]:'景觀布置');tx('#switchMode',inHome?'挑戰':'主島');tx('#currentNav',inHome?'主島':'挑戰');
 if(inHome){tx('#chapter',diagnostic?'效能測試島 · 不儲存':'永久主島 · '+(profile.home.stage+1)+'/4');tx('#missionTitle','綠芽灣');tx('#homeScore','生態 '+bio.score+' 分 · 動物訪客 '+activeVisitors.length);$('#season').value=profile.season;tx('#timeToggle',TIME_LABEL[profile.world.time]);tx('#weatherToggle',WEATHER_LABEL[profile.world.weather]);tx('#guideOpen','圖鑑 '+profile.collections.length+'/'+SPECIES.length);tx('#homeGuideOpen','圖鑑 '+profile.collections.length+'/'+SPECIES.length);tx('#homeAnimalOpen','動物 '+activeVisitors.length);$('#homeAnimalOpen').setAttribute('aria-label',tr('查看主島動物')+' '+activeVisitors.length);const balance=currency(profile),stage=profile.home.stage,fullyExpanded=stage===MAX_HOME_STAGE,cost=fullyExpanded?0:EXPANSION_COST[stage],missing=Math.max(0,cost-balance);
 tx('#homeStage','階段 '+(stage+1)+'/4');tx('#homeStock','復育種子 '+balance+(fullyExpanded?'':' / '+cost));tx('#homeUnlocked','已解鎖：'+unlocked(profile).filter(t=>!DECOR_TOOLS.includes(t)).map(t=>labels[t]).join('、'));tx('#saveStatus',saveMessage);
 $('#homeSeedProgress').hidden=fullyExpanded;$('#homeSeedProgress').max=cost||1;$('#homeSeedProgress').value=Math.min(balance,cost);$('#homeSeedProgress').setAttribute('aria-label',tr('擴建種子進度'));
 tx('#homeExpansionHint',fullyExpanded?'島嶼已達最大範圍。':missing?'尚差 '+missing+' 顆種子。首次完成一般挑戰或群島，即可自動獲得種子。':'種子足夠，可以擴大可建造區域。');
 $('#expand').disabled=fullyExpanded||missing>0;tx('#expand',fullyExpanded?'已完全擴建':'擴建 · '+cost+' 種子');$('#earnSeeds').hidden=fullyExpanded||missing===0||diagnostic;tx('#earnSeeds',Object.keys(profile.challenges).length===CHALLENGES.length?'前往群島':'前往挑戰');$('#remove').hidden=!(selected&&game.objects.has(key(selected.x,selected.z)));document.querySelectorAll('[data-tool]').forEach(b=>b.disabled=b.dataset.tool!=='inspect'&&!unlocked(profile).includes(b.dataset.tool))}
 else if(!sandbox){maybeAutoClaim();const rewardPending=pendingReward(),rewardFailed=failedReward(),rewardTarget=settledReward()?nextTarget():null;$('#challengeInfo').hidden=false;tx('#chapter',game.special?(game.special.kind==='expedition'?'群島探索':game.special.kind==='daily'?'每日挑戰':game.special.kind==='weekly'?'每週挑戰':'季節活動'):'挑戰 '+(game.index+1)+' / '+CHALLENGES.length);tx('#missionTitle',game.level.name);const forecast=pending?game.preview(pending.x,pending.z,tool):null,shown=forecast?.next||bio,kind=game.level.objective[0],nextObjective=objectiveCount(shown,kind);tx('#objective',game.expeditionObjective?('目標：'+game.expeditionObjective.detail):('目標：'+objectiveLabels[kind]+' '+game.objectiveValue+(forecast?' → '+nextObjective:'')+'/'+game.level.objective[1]));tx('#objectiveStatus',game.complete?(rewardFailed?'✓ 目標達成 · 結算失敗，請重試':rewardPending?'✓ 目標達成 · 自動結算中':'✓ 目標達成 · 已自動結算'):game.finished?'目標未達成 · 可復原重試':'達成目標即可自動結算');tx('#score','生態分 '+bio.score+(forecast?' → '+shown.score:'')+' · 三星門檻 '+game.level.target+' 分');tx('#breakdown','基礎 '+shown.base+' · 連通 '+shown.connection+' · 棲地 '+shown.habitat+' · 訪客 '+shown.visitors);tx('#remainingTools',game.finished?(game.complete?(rewardFailed?'復育成功！結算失敗，請按「重試結算」；仍可復原':rewardPending?'復育成功！正在自動結算，請稍候':rewardTarget?.kind==='home'?'全部完成！已自動結算，可留島復原，或回主島':'復育成功！已自動結算，可留島復原、繼續探索或回主島'):'未達棲地目標，可復原重試'):'剩餘工具：'+game.level.sequence.slice(n).map(t=>labels[t]).join(' › '));tx('#best','最佳星數 '+(game.special?(game.special.kind==='expedition'?profile.expeditions[game.special.id]||0:profile.records[game.special.id]||0):profile.challenges[game.index]?.stars||0)+'/3');$('#nextChallenge').hidden=!rewardTarget||rewardTarget.kind==='home';tx('#nextChallenge',rewardTarget?.kind==='expedition'?'下一座島':'下一關');$('#claim').hidden=!rewardFailed;tx('#claim','重試結算');$('#returnHome').hidden=!settledReward();document.querySelectorAll('[data-tool]').forEach(b=>b.disabled=b.dataset.tool!=='inspect'&&b.dataset.tool!==game.nextTool)}
 document.querySelectorAll('[data-tool]').forEach(b=>{b.hidden=!inHome&&!sandbox&&b.dataset.tool!=='inspect'&&b.dataset.tool!==game.nextTool});refreshGuidance();$('#wildlifeOpen').hidden=inHome||sandbox||diagnostic;tx('#wildlifeOpen','動物 '+activeVisitors.length);$('#wildlifeOpen').setAttribute('aria-label',tr('查看動物訪客')+' '+activeVisitors.length);tx('#hint',guidanceHint());refreshEncounterCard();markerHudRects=null;
 dirty=true}
function choose(t){placePointerId=null;if(t!=='inspect'&&(inHome?!unlocked(profile).includes(t):!sandbox&&t!==game.nextTool))return;tool=t;selected=null;pending=null;preview.clear();document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)));notify(t==='inspect'?'點選島嶼或物件探索':'點選空白建造格預覽'+labels[t]);update()}
function pick(x,y){
 const r=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1),camera);
 // 3D frontmost visible prop always wins over ground; fallback uses same projected object bounds.
 if(renderer){scene.updateMatrixWorld(true);const hit=ray.intersectObjects(props.children,true)[0];if(hit&&hit.instanceId!==undefined)return hit.object.userData.cellIds[hit.instanceId];
  // During the short visual growth animation preserve the mature hit area.
  // Only use it if no visible model was hit; never steal a hit from another object.
  if(growths.size){const proxy=new T.Mesh();proxy.matrixAutoUpdate=false;let best=null;
   for(const {mesh:m,matrices,parts} of sceneryTemplates){proxy.geometry=m.geometry;proxy.material=m.material;
    for(let i=0;i<parts.length;i++){const cell=parts[i].cell;if(!growths.has(key(cell.x,cell.z)))continue;
     proxy.matrixWorld.copy(matrices[i]);const h=ray.intersectObject(proxy,false)[0];if(h&&(!best||h.distance<best.distance))best={distance:h.distance,cell}
    }
   }if(best)return best.cell
  }
 }
 else{const s=H/(base/zoom),hits=[...game.objects].filter(([,t])=>t!=='water').map(([k,t])=>{let [x,z]=k.split(',').map(Number),p=project(x,ground(x,z)+(t==='tree'||t==='pavilion'?.9:.15),z);return{x,z,p,t}}).filter(o=>Math.hypot(x-r.left-o.p[0],y-r.top-o.p[1])<s*(o.t==='tree'||o.t==='pavilion'?.52:.36)).sort((a,b)=>a.p[2]-b.p[2]);if(hits.length)return hits[0]}
 scene.updateMatrixWorld(true);const hit=ray.intersectObject(groundMesh)[0];if(!hit)return null;let a=Math.round(hit.point.x),b=Math.round(hit.point.z);return (isCell(a,b)||inHome&&game.allowed(a,b))?{x:a,z:b}:null
}
function select(p){selected=p;pending=null;preview.clear();if(p){highlight.position.set(p.x,Math.max(cellHeight(p.x,p.z)+.02,(waterLevels.get(key(p.x,p.z))??0)+.015),p.z);highlight.material.color.set(game.objects.has(key(p.x,p.z))?0xffb294:0xffed99)}update()}
function confirmPlacement(){if(!pending)return;const p=pending,before=activeVisitors.slice();if(!game.place(p.x,p.z,tool)){select(p);notify('無法建造');return}const built=tool;if(!reduced())growths.set(key(p.x,p.z),performance.now());playFeedback();if(inHome)persist();rebuild();select(p);if(inHome){notify('已放置'+labels[built]+' · '+saveMessage);checkEncounterProgress()}else if(!sandbox){choose(game.nextTool||'inspect');notify(game.finished?(game.complete?'復育成功！'+game.stars+' 星':'可復原上一步，改善棲地'):'已放置'+labels[built]+' · '+game.level.tip)}else notify(game.complete?'復育目標完成！繼續打造你的島嶼':'已放置'+labels[tool]);if(!inHome&&!sandbox){const arrivals=newlyArrived(before,activeVisitors);if(arrivals.length){showAnimalMarker(arrivals[0],true);notify('新動物到訪：'+arrivals.map(a=>ANIMAL_NAMES[a.kind]).join('、')+' · +'+arrivals.length*4+' 分')}}}
function tap(x,y){if(photoMode)return;if(!sandbox&&tool==='inspect'){const r=canvas.getBoundingClientRect(),hit=activeVisitors.map(a=>({a,p:visitorScreen(a)})).find(({p})=>Math.hypot(x-r.left-p[0],y-r.top-p[1])<22);if(hit){showAnimalMarker(hit.a);notify(hit.a.name?hit.a.name+' · 主島收藏生物':HABITAT_RULES[hit.a.kind]);return}}handleCell(pick(x,y))}
function handleCell(p){if(p&&pending&&p.x===pending.x&&p.z===pending.z){confirmPlacement();return}select(p);if(!p){notify('請點選島上的建造區');return}const present=game.objects.get(key(p.x,p.z));if(tool==='inspect'){notify(present?({tree:'樹木 · 森林群落',flower:'野花 · 花草棲地',rock:'岩石 · 島嶼地景',water:'湖泊 · 濕地棲地',path:'石板小徑',boardwalk:'木棧道',pavilion:'觀景亭',terrace:'花園地坪'}[present]):'空地 · 可進行建造');return}if(present){notify('這一格已有物件，請選擇空地');return}if(inHome&&!game.allowed(p.x,p.z)){notify('此區尚未擴建');return}
 pending=p;const objects=new Map(game.objects);objects.set(key(p.x,p.z),tool);const g=makeProp(p.x,p.z,tool,preview,objects);g.traverse(m=>{if(m.isMesh)m.material=ghostMat});const projected=sandbox||inHome?null:game.preview(p.x,p.z,tool);notify('預覽'+labels[tool]+(projected?' · +'+projected.delta+' 分':'')+' · 再點同格或按確認');update();
}
$('#place').addEventListener('pointerdown',e=>placePointerId=e.pointerId);
addEventListener('pointerup',e=>{if(e.pointerId===placePointerId&&e.target!==$('#place'))placePointerId=null});
addEventListener('pointercancel',e=>{if(e.pointerId===placePointerId)placePointerId=null});
$('#place').addEventListener('blur',()=>placePointerId=null);
$('#place').onclick=e=>{const own=placePointerId!==null||e.detail===0;placePointerId=null;if(own)confirmPlacement()};
let pointers=new Map(),gesture=false,lastPinch=null;
function setZoom(v){userFramed=true;zoom=T.MathUtils.clamp(v,.65,1.9);recamera()}
function bind(){canvas.setAttribute('aria-label',tr('可旋轉的生態島嶼'));canvas.tabIndex=0;canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.button!==2)return;canvas.setPointerCapture(e.pointerId);if(!pointers.size){gesture=false;lastPinch=null}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,pan:e.shiftKey||e.button===2});if(pointers.size>1)gesture=true});canvas.addEventListener('pointermove',e=>{let p=pointers.get(e.pointerId);if(!p)return;let dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(pointers.size>1){let [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;if(lastPinch){panX+=mx-lastPinch.mx;panY+=my-lastPinch.my;if(lastPinch.d>4)setZoom(zoom*d/lastPinch.d)}lastPinch={d,mx,my};recamera();return}if(Math.hypot(p.x-p.sx,p.y-p.sy)>7){gesture=true;userFramed=true}if(gesture){if(p.pan){panX+=dx;panY+=dy}else{yaw-=dx*.009;pitch=T.MathUtils.clamp(pitch+dy*.004,.52,1.28)}recamera()}});function up(e){let p=pointers.get(e.pointerId);if(p&&!gesture&&pointers.size===1&&e.type==='pointerup'&&e.button===0)tap(e.clientX,e.clientY);pointers.delete(e.pointerId);lastPinch=null}canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.001))},{passive:false})}
function changeQuality(q,save=true){profile.settings.quality=q;if(q==='2d'){if(mode!=='2.5D')fallback('2.5D 相容模式 · 建造功能不變')}else{quality=q;economical=q==='low';rimTufts.visible=!economical;groundMesh.material=economical?terrainLow:terrainHigh;rebuild();select(null);if(mode==='2.5D'&&!query.has('fallback')){view.replaceChildren();canvas=null;ctx=null;$('#quality').disabled=false;init()}tx('#quality',quality==='high'?'高畫質':'低畫質');resize()}if(save)persist();update()}
function frameScene(){const m=document.querySelector('.mission')?.getBoundingClientRect(),b=document.querySelector('.bottom')?.getBoundingClientRect();
 const top=m&&m.height?m.bottom:0,bottom=b&&b.height?b.top:H;
 const tx=W/2,ty=Math.max(top+40,Math.min(bottom-40,(top+bottom)/2));
 panX=Math.max(-W*.12,Math.min(W*.12,tx-W/2));panY=Math.max(-H*.12,Math.min(H*.16,ty-H/2));recamera()}
function home(){yaw=.58;pitch=.76;zoom=1;userFramed=false;frameScene()}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>choose(b.dataset.tool));$('#cameraToggle').onclick=()=>{const open=$('.camera').classList.toggle('expanded');$('#cameraToggle').setAttribute('aria-expanded',String(open))};$('#zoomIn').onclick=()=>setZoom(zoom*1.16);$('#zoomOut').onclick=()=>setZoom(zoom/1.16);$('#home').onclick=home;$('#undo').onclick=()=>{if(game.undo()){if(inHome)persist();rebuild();select(null);if(!sandbox&&!inHome)choose(game.nextTool);notify('已復原上一步');if(inHome){update();checkEncounterProgress()}}};$('#quality').onclick=()=>changeQuality(quality==='high'?'low':'high');const dialog=$('#confirm');$('#reset').onclick=()=>{tx('#resetDescription',inHome?'主島的建造將重設，但保留擴建及獎勵。':pendingReward()?'本次挑戰的建造將被清除，未結算的成績也會捨棄。':'本次挑戰的建造將被清除。');openDlg(dialog,$('#settings'));$('#cancelReset').focus()};$('#cancelReset').onclick=()=>closeDlg(dialog);$('#doReset').onclick=()=>{autoClaimFailed=null;game.reset();if(inHome)persist();rebuild();select(null);if(!sandbox&&!inHome)choose(game.nextTool);home();closeAllDialogs();notify('島嶼已重開')};
document.addEventListener('keydown',e=>{if(platformPaused||criticalBusy)return;if(photoMode){if(e.key==='Escape')exitPhoto();return}if(e.key==='Escape'){if(observing&&!document.querySelector('dialog[open]')){setObserving(false);return}if(document.querySelector('dialog[open]'))return;choose('inspect');return}if(e.target===canvas&&['w','a','s','d','W','A','S','D'].includes(e.key)){const [dx,dz]=({w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]})[e.key.toLowerCase()];const next={x:(selected?.x||0)+dx,z:(selected?.z||0)+dz};if(inHome?game.allowed(next.x,next.z):isCell(next.x,next.z))select(next);return}if(e.target===canvas&&(e.key==='Enter'||e.key===' ')){e.preventDefault();handleCell(selected||{x:0,z:0});return}if(dialog.open&&(e.key===' '||e.key==='Enter')){e.preventDefault();return}if(e.target instanceof HTMLButtonElement)return;if(e.key==='ArrowLeft'){yaw+=.12;recamera()}if(e.key==='ArrowRight'){yaw-=.12;recamera()}if(e.key==='+'||e.key==='=')setZoom(zoom*1.12);if(e.key==='-')setZoom(zoom/1.12)});
motionPreference.addEventListener('change',()=>{if(reduced()){discoveryUntil=0;wildlife.position.y=0}tickWildlife(performance.now(),true);tickScenery(performance.now(),true);dirty=true});
window.addEventListener('resize',()=>{if(!platformPaused)resize()});if(!cloud.active)document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0;frames=0}else if(!raf){dirty=true;raf=requestAnimationFrame(loop)}});
if(!sandbox){const load=i=>{autoClaimFailed=null;closeAllDialogs();if(i.startsWith('exp:'))game.loadRotating(expeditionConfig(i.slice(4)),'expedition');else if(KINDS.includes(i))game.loadRotating(rotatingLevel(i),i);else game.load(Number(i));rebuild();select(null);choose(game.nextTool);home();notify(game.level.tip)};const levelsDialog=$('#levelsDialog'),homeTools=$('#homeTools');const openLevels=()=>{if(diagnostic)return;const list=$('#levelList');list.replaceChildren();CHALLENGES.forEach((l,i)=>{const b=document.createElement('button'),n=document.createElement('strong'),stars=document.createElement('span');b.dataset.level=String(i);b.className='level-card';n.textContent=(i+1)+'. '+tr(l.name);stars.textContent='★'.repeat(profile.challenges[i]?.stars||0)+'☆'.repeat(3-(profile.challenges[i]?.stars||0));b.append(n,stars);b.onclick=()=>guardLeave(()=>{closeAllDialogs();if(inHome)setMode(false);load(String(i))});list.append(b)});openDlg(levelsDialog)};
 $('#levelsClose').onclick=()=>closeDlg(levelsDialog);
 window.setObserving=on=>{observing=!!on;$('#observeToggle').setAttribute('aria-pressed',String(observing));if(!observing){$('#observePanel').hidden=true;cachedObservation=null}rebuild();update();if(observing)checkEncounterProgress()};$('#observeToggle').onclick=()=>setObserving(!observing);$('#currentNav').onclick=()=>inHome?openDlg(homeTools):openLevels();$('#homeManage').onclick=()=>openDlg(homeTools);$('#homeToolsClose').onclick=()=>closeDlg(homeTools);$('#earnSeeds').onclick=()=>{closeDlg(homeTools);if(Object.keys(profile.challenges).length===CHALLENGES.length){$('#homeExpeditionOpen').click();return}if(inHome)setMode(false);openLevels()};
 // Season/time/weather and nested dialogs keep the manager underneath (P2 return path);
 // only photo mode needs the scene, so it closes the manager first.
 $('#photoMode').addEventListener('click',()=>closeDlg(homeTools));$('#shareIsland').addEventListener('click',()=>closeDlg(homeTools));

const expeditionDialog=$('#expeditionMap');
const openMap=()=>{const list=$('#expeditionList');list.replaceChildren();tx('#expeditionSummary','已復育 '+Object.keys(profile.expeditions).length+' / '+EXPEDITIONS.length+' 座島嶼');for(const e of EXPEDITIONS){const button=document.createElement('button'),swatch=(()=>{const art={maple:'art/expeditions/autumn-isle.webp',stardew:'art/expeditions/starlit-isle.webp',oasis:'art/expeditions/oasis-isle.webp'}[e.id];if(!art)return expeditionArt(e);const img=document.createElement('img');img.className='biome-swatch';img.alt='';img.width=480;img.height=240;img.src=art;img.onerror=()=>img.replaceWith(expeditionArt(e));return img})(),name=document.createElement('strong'),desc=document.createElement('small'),reward=document.createElement('span');button.className='expedition-card';button.dataset.expeditionId=e.id;name.textContent=tr(e.name);desc.textContent=tr(e.tip);reward.className='expedition-reward';reward.textContent=profile.expeditions[e.id]?'★'.repeat(profile.expeditions[e.id])+'☆'.repeat(3-profile.expeditions[e.id]):tr('獎勵 · 1 種子');button.append(swatch,name,desc,reward);button.onclick=()=>guardLeave(()=>{closeAllDialogs();if(inHome)setMode(false);load('exp:'+e.id)});list.append(button)}openDlg(expeditionDialog)};
const journeyDialog=$('#journeyDialog'),journeyLabels={daily:'每日挑戰',weekly:'每週挑戰',seasonal:'季節活動'};
const openJourney=()=>{
 if(diagnostic)return;
 const now=new Date(),list=$('#journeyList');list.replaceChildren();tx('#journeySummary','累計完成 · 不重複計算；UTC 時間更新。旅程不給種子，累計印章與成就。');
 for(const kind of KINDS){
  const r=rotatingLevel(kind,now),t=Number(r.id.split('-')[1]),b=document.createElement('button'),head=document.createElement('strong'),name=document.createElement('span'),meta=document.createElement('small'),status=document.createElement('span');
  b.className='journey-card';b.dataset.kind=kind;head.textContent=tr(journeyLabels[kind])+' · '+rangeCount(profile.journey,kind);name.textContent=tr(r.level.name);meta.textContent=tr('下次更新：')+nextReset(kind,now).toISOString().slice(0,10)+' 00:00 UTC';
  const best=profile.records[r.id];status.textContent=best?'★'.repeat(best)+'☆'.repeat(3-best):hasPeriod(profile.journey,kind,t)?tr('已完成（舊紀錄）'):tr('開始挑戰');status.className='journey-status';b.append(head,name,meta,status);
  b.onclick=()=>guardLeave(()=>{closeAllDialogs();if(inHome)setMode(false);load(kind)});list.append(b)
 }
 const stamps=$('#seasonStamps');stamps.replaceChildren();const earned=seasonStamps(profile.journey);for(const [i,label] of SEASON_STAMPS.entries()){const span=document.createElement('span');span.className=earned.includes(i)?'stamp known':'stamp';span.textContent=(earned.includes(i)?'✓ ':'○ ')+tr(label+'季');stamps.append(span)}
 openDlg(journeyDialog,$('#settings').open?$('#settings'):null)
};
$('#journeyOpen').onclick=openJourney;$('#journeyOpenChallenge').onclick=openJourney;$('#journeySettings').onclick=()=>openJourney();$('#journeyClose').onclick=()=>closeDlg(journeyDialog);$('#journeyAchievements').onclick=()=>$('#achievementsOpen').click();
$('#expeditionOpen').onclick=openMap;$('#homeExpeditionOpen').onclick=openMap;$('#expeditionClose').onclick=()=>closeDlg(expeditionDialog);
function setMode(homeWanted){if(diagnostic||inHome===homeWanted)return;if(!homeWanted&&observing)setObserving(false);$('#newDiscovery').hidden=true;inHome=homeWanted;$('.mission').classList.add('collapsed');$('#collapseMission').textContent='⌄';$('#collapseMission').setAttribute('aria-expanded','false');$('#collapseMission').setAttribute('aria-label',tr('展開資訊'));const u=new URL(location.href);if(inHome)u.searchParams.set('home','1');else u.searchParams.delete('home');history.replaceState(null,'',u);game=inHome?mainIsland:challenge;rebuild();select(null);choose(inHome?'tree':game.nextTool||'inspect');home();notify(inHome?'這是你的永久主島 · 使用種子擴建':game.level.tip);if(inHome)checkEncounterProgress()}
$('#nextChallenge').onclick=()=>{if(!settledReward()||$('#nextChallenge').hidden)return;const target=nextTarget();if(!target||target.kind==='home')return;if(target.kind==='expedition')load('exp:'+target.id);else load(String(target.index))};$('#claim').onclick=()=>{if(!failedReward())return;const journeyReward=!!game.special&&game.special.kind!=='expedition';claimReward(first=>notify(journeyReward?'已自動記錄成績':first?'已自動結算 · 獲得 1 顆種子':'已自動結算最佳星星'))};$('#returnHome').onclick=()=>{if(!settledReward())return;setMode(true);$('#homeManage').focus()};$('#switchMode').onclick=()=>guardLeave(()=>setMode(!inHome));
$('#leaveCancel').onclick=()=>{pendingLeaveAction=null;closeDlg($('#leaveConfirm'))};$('#leaveDiscard').onclick=()=>{const action=pendingLeaveAction;pendingLeaveAction=null;autoClaimFailed=null;game.reset();closeAllDialogs();action?.();rebuild();update()};$('#leaveClaim').onclick=async()=>{const action=pendingLeaveAction;if(!pendingReward()){pendingLeaveAction=null;closeAllDialogs();action?.();return}if(await claimReward(()=>{pendingLeaveAction=null;closeAllDialogs();action?.()}))return;update()};
$('#season').onchange=e=>{profile.season=e.target.value;persist();rebuild();update();checkEncounterProgress();notify(SEASONS[profile.season]+'季觀察 · 訪客依棲地與季節遷移')};const openGuide=returnTo=>{const list=$('#speciesList');list.replaceChildren();tx('#guideSummary','已發現 '+profile.collections.length+' / '+SPECIES.length+' 種 · 圖鑑只記錄主島觀察到的生物；挑戰、群島與旅程的訪客不會收藏。切換季節即可觀察，不需等待');for(const sp of SPECIES){const entry=document.createElement('article'),known=profile.collections.includes(sp.id),visiting=activeVisitors.some(a=>a.id===sp.id);entry.className=known?'species known':'species';const title=document.createElement('h3');title.textContent=tr(known?sp.name:'未發現生物');const meta=document.createElement('span');meta.textContent=tr(sp.rarity+' · '+(visiting?'正在主島':known?'已收藏':'未發現'));const hint=document.createElement('p');hint.textContent=tr(sp.hint);entry.append(miniature(sp.kind,known,sp.id),title,meta,hint);if(visiting){const state=document.createElement('span');state.className='behavior';state.dataset.visitor=sp.id;state.textContent=tr(BEHAVIOR_LABEL[visitorFrames.get(sp.id)?.state||'rest']);const locate=document.createElement('button');locate.className='speciesLocate';locate.textContent=tr('定位');locate.onclick=()=>{const a=activeVisitors.find(v=>v.id===sp.id);closeAllDialogs();home();if(a)showAnimalMarker(a,false,sp.name)};entry.append(state,locate)}const first=profile.journal[sp.id];if(known&&first){const journal=document.createElement('p');journal.className='journal';journal.textContent=tr('首次觀察：'+SEASONS[first.season]+'季 · '+TIME_LABEL[first.time]+' · '+WEATHER_LABEL[first.weather]);entry.append(journal)}list.append(entry)}openDlg($('#guide'),returnTo)};$('#guideOpen').onclick=()=>openGuide($('#homeTools'));$('#wildlifeGuideOpen').onclick=()=>openGuide($('#wildlifeDialog'));$('#homeGuideOpen').onclick=()=>openGuide();$('#guideClose').onclick=()=>closeDlg($('#guide'));$('#expand').onclick=()=>{if(inHome&&!$('#expand').disabled)critical(p=>expand(p),ok=>{if(ok){closeAllDialogs();rebuild();update();notify('主島擴建成功！')}})};$('#remove').onclick=()=>{if(inHome&&selected&&game.remove(selected.x,selected.z)){persist();rebuild();select(null);update();notify('已移除 · 可復原');checkEncounterProgress()}}}
const decorDialog=$('#decorDialog');$('#decorOpen').onclick=()=>{const list=$('#decorList');list.replaceChildren();tx('#decorSummary',profile.home.stage>=1?'選擇景觀物件；不影響生態分數。':'完成第一次主島擴建後解鎖景觀。');for(const t of DECOR_TOOLS){const b=document.createElement('button'),title=document.createElement('strong'),hint=document.createElement('small');b.className='decor-card';b.disabled=!unlocked(profile).includes(t);title.textContent=tr(DECOR_LABELS[t]);hint.textContent=tr(DECOR_HINTS[t]);b.append(title,hint);b.onclick=()=>{closeAllDialogs();choose(t)};list.append(b)}openDlg(decorDialog,$('#homeTools').open?$('#homeTools'):null)};$('#decorClose').onclick=()=>closeDlg(decorDialog);
$('#timeToggle').onclick=()=>{if(!inHome)return;profile.world=cycleWorld(profile.world,'time');persist();rebuild();update();notify(TIME_LABEL[profile.world.time]);checkEncounterProgress()};
$('#weatherToggle').onclick=()=>{if(!inHome)return;profile.world=cycleWorld(profile.world,'weather');persist();rebuild();update();notify(WEATHER_LABEL[profile.world.weather]);checkEncounterProgress()};
const staticLabels={
 '#homeIntro':'打造自己的永久島嶼，自由建造並收集動物。','#homeExpansionTitle':'島嶼擴建','#homeObserveTitle':'生態觀察','#homeObserveHint':'切換環境，吸引不同動物並收集圖鑑。','#homeSeasonLabel':'季節','#homeTimeLabel':'時段','#homeWeatherLabel':'天氣','#homeGuideLabel':'已發現生物','#homeDecorTitle':'景觀與紀錄','#homeDecorHint':'布置景觀，或拍下自己的島嶼。','#earnSeeds':'前往挑戰',
 '#homeManage':'主島管理','#homeToolsTitle':'主島管理','#homeToolsClose':'關閉','#levelsTitle':'選擇挑戰','#levelsClose':'關閉','#reset':'重新開始',
 '#saveManage':'存檔管理','#homeSaveManage':'存檔管理','#saveNoticeOpen':'存檔管理','#saveRecoveryTitle':'存檔管理','#saveRecoveryClose':'關閉','#saveExport':'備份原存檔','#saveExportDraft':'備份本次進度','#saveReload':'重新載入','#saveReset':'確認重置存檔','#saveRetry':'重試自動存檔',
 '#returnHome':'回主島','#leaveTitle':'尚未結算成績','#leaveText':'這次復育已完成，但成績尚未保存。離開後本次成績不會保存。','#leaveClaim':'重試結算後離開','#leaveDiscard':'不結算離開','#leaveCancel':'留下來','#wildlifeGuideOpen':'生息圖鑑','#journeyOpen':'旅程','#journeyOpenChallenge':'旅程','#journeySettings':'長期旅程','#journeyTitle':'長期旅程','#journeyClose':'關閉','#journeyAchievements':'成就','#stampsTitle':'四季印章','#decorOpen':'景觀布置','#decorTitle':'景觀布置','#decorClose':'關閉','#photoMode':'攝影模式','#photoExit':'返回建造','#photoCapture':'拍攝照片','#expeditionOpen':'群島探索','#homeExpeditionOpen':'群島','#expeditionTitle':'群島探索','#expeditionClose':'關閉','.brand h1 span':'生息世界','#cancelReset':'取消','#doReset':'重新開始','#confirm h2':'重新開始這座島？','#guide h2':'生息圖鑑','#guideClose':'關閉','#remove':'移除選取','#settingsTitle':'設定','#settingsClose':'關閉','#languageLabel':'語言','#soundLabel':'音效','#motionLabel':'減少動態','#qualityLabel':'畫面模式','#tutorialOpen':'操作教學','#achievementsOpen':'成就','#tutorialTitle':'操作教學','#tutorialClose':'關閉','#achievementsTitle':'成就','#achievementsClose':'關閉','#shareIsland':'分享島嶼','#credits':'貢獻與授權 · 原創遊戲與程序化美術：Sproutweave。Three.js：MIT。','#tip1':'選擇工具，放置相鄰物件形成棲地。點選空格預覽，確認後才建造。','#tip2':'挑戰完成會自動結算種子，返回主島擴建與收集生物。','#tip3':'拖曳旋轉、雙指縮放與平移；Esc 取消，復原可重來。 WASD 選格，Enter 預覽及確認。','#nextChallenge':'下一關'
};
function localize(){document.documentElement.lang=profile.settings.lang;$('#collapseMission').setAttribute('aria-label',tr($('.mission').classList.contains('collapsed')?'展開資訊':'收合資訊'));for(const [sel,s] of Object.entries(staticLabels))tx(sel,s);for(const [sel,s] of Object.entries({'#settingsOpen':'設定','#quality':'畫質','#reset':'重開島嶼','#cameraToggle':'鏡頭控制','#zoomIn':'放大','#zoomOut':'縮小','#home':'重置鏡頭','#season':'觀察季節','#timeToggle':'切換時段','#weatherToggle':'切換天氣','#guideClose':'關閉圖鑑','#stage':'島嶼遊戲場景','.toolbar':'建造工具'}))$(sel).setAttribute('aria-label',tr(s));for(const b of document.querySelectorAll('[data-tool]'))b.lastElementChild.textContent=tr(b.dataset.tool==='inspect'?'探索':labels[b.dataset.tool]);$('#undo').lastElementChild.textContent=tr('復原');for(const o of $('#season').options)o.textContent=tr(SEASONS[o.value]+'季');for(const o of $('#displayQuality').options)o.textContent=o.value==='2d'?'2.5D':tr(o.value==='high'?'高畫質':'低畫質');if(canvas)canvas.setAttribute('aria-label',tr('可旋轉的生態島嶼'));if(mode)tx('#quality',mode==='2.5D'?'2.5D 模式':quality==='high'?'高畫質':'低畫質');document.body.classList.toggle('reduced',profile.settings.reducedMotion);update()}
let soundContext;function playFeedback(){if(!profile.settings.sound||platformPaused||!cloud.audio)return;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;soundContext ||=new A();soundContext.resume().catch(()=>{});const now=soundContext.currentTime,buffer=soundContext.createBuffer(1,Math.floor(soundContext.sampleRate*.085),soundContext.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/(data.length*.18));const source=soundContext.createBufferSource(),filter=soundContext.createBiquadFilter(),gain=soundContext.createGain();source.buffer=buffer;filter.type='lowpass';filter.frequency.value=850;gain.gain.value=.12;source.connect(filter).connect(gain).connect(soundContext.destination);source.start(now)}catch{}}
$('#collapseMission').onclick=()=>{const panel=$('.mission'),closed=panel.classList.toggle('collapsed');$('#collapseMission').textContent=closed?'⌄':'⌃';$('#collapseMission').setAttribute('aria-expanded',String(!closed));$('#collapseMission').setAttribute('aria-label',tr(closed?'展開資訊':'收合資訊'));markerHudRects=null};
const settingsDialog=$('#settings');$('#settingsOpen').onclick=()=>{$('#language').value=profile.settings.lang;$('#soundToggle').checked=profile.settings.sound;$('#motionToggle').checked=profile.settings.reducedMotion;$('#displayQuality').value=profile.settings.quality;openDlg(settingsDialog)};$('#settingsClose').onclick=()=>closeDlg(settingsDialog);$('#language').onchange=e=>{if(cloud.active)return;profile.settings.lang=e.target.value;persist().then(ok=>{if(ok)notify('設定已儲存')});localize()};$('#soundToggle').onchange=e=>{profile.settings.sound=e.target.checked;persist();playFeedback();notify(profile.settings.sound?'音效開啟':'靜音')};$('#motionToggle').onchange=e=>{profile.settings.reducedMotion=e.target.checked;persist();document.body.classList.toggle('reduced',profile.settings.reducedMotion);if(profile.settings.reducedMotion){discoveryUntil=0;wildlife.position.y=0;tickWildlife(performance.now(),true);tickScenery(performance.now(),true);dirty=true}};$('#displayQuality').onchange=e=>changeQuality(e.target.value);
$('#tutorialOpen').onclick=()=>openDlg($('#tutorial'),settingsDialog);$('#tutorialClose').onclick=()=>closeDlg($('#tutorial'));$('#achievementsOpen').onclick=()=>{const list=$('#achievementList');list.replaceChildren();let count=0;for(const [name,hint,earned,progress] of ACHIEVEMENTS){const done=earned(profile);if(done)count++;const a=document.createElement('article');a.className=done?'species known':'species';const h=document.createElement('h3');h.textContent=(done?'✓ ':'○ ')+tr(name);const p=document.createElement('p');p.textContent=tr(hint)+(progress?' · '+progress(profile):'');a.append(h,p);list.append(a)}tx('#achievementSummary','已解鎖成就 '+count+'/'+ACHIEVEMENTS.length+' · 每日、每週一及季度首日 UTC 00:00 更新。');openDlg($('#achievements'),$('#journeyDialog').open?$('#journeyDialog'):settingsDialog.open?settingsDialog:null)};$('#achievementsClose').onclick=()=>closeDlg($('#achievements'));
function captureIsland(){if(diagnostic||!inHome||playablesBuild||cloud.active)return;try{const oldTool=tool,oldSelected=selected,oldPending=pending,gridVisible=grid.visible,hi=highlight.visible,previewVisible=preview.visible;tool='inspect';selected=null;pending=null;grid.visible=false;highlight.visible=false;preview.visible=false;const pic=document.createElement('canvas');pic.width=1200;pic.height=800;const g=pic.getContext('2d');try{draw();const worldStyle=getComputedStyle($('#stage')),grad=g.createLinearGradient(0,0,1200,800);grad.addColorStop(0,worldStyle.getPropertyValue('--sky').trim()||'#b5dfd4');grad.addColorStop(1,worldStyle.getPropertyValue('--sea-edge').trim()||'#4ba6af');g.fillStyle=grad;g.fillRect(0,0,1200,800);const scale=Math.min(1200/canvas.width,680/canvas.height),w=canvas.width*scale,h=canvas.height*scale;g.drawImage(canvas,(1200-w)/2,70+(680-h)/2,w,h);g.fillStyle=profile.world.time==='night'?'#e5f1df':'#143e3c';g.font='bold 35px system-ui';g.fillText('Sproutweave · '+tr('綠芽灣'),42,56);g.font='23px system-ui';g.fillText(tr('生態 '+bio.score+' 分 · 已發現 '+profile.collections.length+'/'+SPECIES.length),42,760)}finally{tool=oldTool;selected=oldSelected;pending=oldPending;grid.visible=gridVisible;highlight.visible=hi;preview.visible=previewVisible;dirty=true}const dl=document.createElement('a');dl.href=pic.toDataURL('image/png');dl.download='sproutweave-island.png';dl.click();notify('島嶼圖片已準備')}catch{notify('無法產生圖片')}}
function exitPhoto(){photoMode=false;$('#stage').classList.remove('photoMode');$('#photoControls').hidden=true;choose('inspect')}
$('#shareIsland').onclick=captureIsland;
$('#photoMode').onclick=()=>{if(diagnostic||!inHome||playablesBuild||cloud.active)return;if(observing)setObserving(false);choose('inspect');photoMode=true;$('#stage').classList.add('photoMode');$('#photoControls').hidden=false};
$('#photoExit').onclick=exitPhoto;$('#photoCapture').onclick=captureIsland;

if(playablesBuild||cloud.active)document.body.classList.add('playables');if(cloud.active)$('#language').closest('label').hidden=true;
localize();
saveStatus(saveMessage,saveIssue);init();if(profile.settings.quality==='low'&&!query.has('fallback')){rimTufts.visible=false;tx('#quality','低畫質')}choose(sandbox||inHome?'tree':game.nextTool);if(!sandbox&&!inHome)notify(game.level.tip);if(inHome)notify(saveMessage);draw();$('#loadingScreen').remove();cloud.ready();raf=requestAnimationFrame(loop);if(inHome)checkEncounterProgress();
cloud.bind({pause:()=>{persist();platformPaused=true;cancelAnimationFrame(raf);raf=0;last=0;frames=0;pointers.clear();lastPinch=null;$('#stage').inert=true;document.body.classList.add('paused');soundContext?.suspend().catch(()=>{})},resume:()=>{platformPaused=false;$('#stage').inert=criticalBusy;document.body.classList.remove('paused');resize();update();if(!raf)raf=requestAnimationFrame(loop)},audioChanged:enabled=>{if(!enabled)soundContext?.suspend().catch(()=>{})}});
// Small read-only testing surface: no mutation of game state.
window.sproutDebug={snapshot:()=>({save:{pending:saveMessage==='儲存中',dirty:dirtySave,busy:criticalBusy,issue:saveIssue},settlement:{pending:pendingReward(),failed:failedReward(),claiming:autoClaiming},encounter:(()=>{const ev=encounterEval();return{clue:ev.clue,canMeet:ev.canMeet,canChoose:ev.canChoose,waiting:ev.waiting,birdPresent:ev.birdPresent,companion:ev.companion,crossHabitat:ev.crossHabitat,failed:encounterFailedAction,state:encounterState()}})(),mode,quality,diagnostic,world:activeWorld(),biome:activeBiomeId(),capacity:inHome?game.capacity:cells.length,islandScale,photoMode,renderPixels:canvas?canvas.width*canvas.height:0,art:{clock:sceneryClock,growing:growths.size,reduced:reduced(),wind:sceneryPose(0,0,sceneryClock,'tree',reduced()),water:sceneryPose(0,0,sceneryClock,'water',reduced())},platformPaused,tool,selected,pending,waterGroups:groups(game.objects,'water'),forestGroups:groups(game.objects,'tree'),planted:game.planted,inHome,visitors:activeVisitors,behavior:[...visitorFrames.entries()].map(([id,pose])=>({id,kind:activeVisitors.find(a=>visitorKey(a)===id)?.kind,...pose})),links:cachedLinks.length,observing,observation:cachedObservation?{links:cachedObservation.links.length,activityCells:cachedObservation.activityCells,reasons:cachedObservation.reasons}:null,visitorScreens:activeVisitors.map(a=>({id:visitorKey(a),kind:a.kind,point:visitorScreen(a).slice(0,2)})),profile:JSON.parse(JSON.stringify(profile)),challenge:sandbox||inHome?null:{special:game.special,index:game.index,stars:game.stars,nextTool:game.nextTool,complete:game.complete,objective:game.objectiveValue},ecology:bio,guided:[...guided],objects:[...game.objects],fps,zoom,yaw,pitch,panX,panY,drawCalls:renderer?.info.render.calls??null,triangles:renderer?.info.render.triangles??null}),propScreen:(x,z,y)=>project(x,ground(x,z)+y,z).slice(0,2),cellScreen:(x,z)=>project(x,ground(x,z),z).slice(0,2)};
