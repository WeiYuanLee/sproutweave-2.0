import {DECOR_TOOLS,extendedCell,extendedCells,homeCapacity,MAX_HOME_STAGE} from './homestead.js';
import {defaultWorld,validateWorld} from './world.js';
import {expeditionById} from './expeditions.js';
import {emptyJourney,validateJourney,parsePeriodId,hasPeriod,addPeriod,KINDS} from './journey.js';
import {defaults} from './content.js';
import {Island,TOOLS,cells,key,isCell} from './rules.js';
import {SEASONS,SPECIES} from './discoveries.js';
import {CHALLENGES} from './ecology.js';
import {ENCOUNTER_ID,validateEncounter} from './encounter.js';
export const SAVE_KEY='sproutweave.2.profile.v1';
export const EXPANSION_COST=[2,3,4];
const starter=()=>[['0,0','tree'],['0,1','flower']];
export const fresh=()=>({version:8,journey:emptyJourney(),journal:{},expeditions:{},season:'spring',world:defaultWorld(),settings:defaults(),records:{},home:{stage:0,objects:starter()},challenges:{},collections:[],encounters:{}});
// Reproducible, isolated maximum-occupancy scene for device QA.
export function benchmarkProfile(expanded=false){
 const p=fresh();p.home.stage=expanded?3:2;p.home.objects=(expanded?extendedCells:cells).map(({x,z})=>[key(x,z),expanded&&!isCell(x,z)?DECOR_TOOLS[(x+z+20)%4]:x< -1?'tree':z>0?'flower':x>1?'water':'rock']);
 p.challenges=Object.fromEntries(Array.from({length:expanded?8:5},(_,i)=>[String(i),{stars:3,claimed:true}]));
 if(expanded)p.expeditions.sunreef=3;return validate(p);
}
export function homeCell(stage,x,z){return stage===3?extendedCell(x,z):isCell(x,z)&&(stage===2||Math.abs(x)<=2+stage&&Math.abs(z)<=1+stage)}
const claimKeys=p=>Object.keys(p.challenges).filter(k=>p.challenges[k].claimed);
export function currency(p){return claimKeys(p).length+Object.keys(p.expeditions||{}).length-EXPANSION_COST.slice(0,p.home.stage).reduce((a,b)=>a+b,0)}
export function unlocked(p){const keys=claimKeys(p);return ['tree','flower',...(keys.includes('0')?['rock']:[]),...(keys.includes('2')?['water']:[]),...(p.home.stage>=1?DECOR_TOOLS:[])]}
export function validate(raw){
 if(!raw||![1,2,3,4,5,6,7,8].includes(raw.version)||!raw.home||!Number.isInteger(raw.home.stage)||raw.home.stage<0||raw.home.stage>(raw.version>=7?MAX_HOME_STAGE:2)||!Array.isArray(raw.home.objects)||!raw.challenges||typeof raw.challenges!=='object'||Array.isArray(raw.challenges)||!Array.isArray(raw.collections))throw Error('Invalid save schema');
 const p=fresh();if(raw.version>=2){if(!Object.hasOwn(SEASONS,raw.season))throw Error('Invalid season');p.season=raw.season}if(raw.version>=3){const s=raw.settings;if(!s||!['zh-Hant','en'].includes(s.lang)||typeof s.sound!=='boolean'||typeof s.reducedMotion!=='boolean'||!['high','low','2d'].includes(s.quality)||!raw.records||typeof raw.records!=='object'||Array.isArray(raw.records))throw Error('Invalid settings');p.settings={lang:s.lang,sound:s.sound,reducedMotion:s.reducedMotion,quality:s.quality};for(const [k,v] of Object.entries(raw.records)){if(!parsePeriodId(k)||(raw.version<8&&k.startsWith('seasonal-'))||!Number.isInteger(v)||v<2||v>3)throw Error('Invalid rotating record');p.records[k]=v}}if(raw.version>=8)p.journey=validateJourney(raw.journey);for(const k of Object.keys(p.records)){const {kind,token}=parsePeriodId(k);if(raw.version<8)addPeriod(p.journey,kind,token);else if(!hasPeriod(p.journey,kind,token))throw Error('Record missing from journey')}if(raw.version>=4)p.world=validateWorld(raw.world);p.home.stage=raw.home.stage;p.home.objects=[];
 for(const [k,r] of Object.entries(raw.challenges)){if(!/^\d+$/.test(k)||String(Number(k))!==k||!CHALLENGES[Number(k)]||!r||!Number.isInteger(r.stars)||r.stars<2||r.stars>3||r.claimed!==true)throw Error('Invalid challenge reward');p.challenges[k]={stars:r.stars,claimed:true}}
 if(raw.version>=5){if(!raw.expeditions||typeof raw.expeditions!=='object'||Array.isArray(raw.expeditions))throw Error('Invalid expeditions');for(const [id,stars] of Object.entries(raw.expeditions)){if(!expeditionById(id)||!Number.isInteger(stars)||stars<2||stars>3)throw Error('Invalid expedition reward');p.expeditions[id]=stars}}
 if(currency(p)<0)throw Error('Invalid expansion balance');
 const seen=new Set(),types=unlocked(p);
 for(const entry of raw.home.objects){if(!Array.isArray(entry)||entry.length!==2)throw Error('Invalid object');const [k,t]=entry;if(typeof k!=='string'||!/^[-]?\d+,[-]?\d+$/.test(k)||seen.has(k)||!types.includes(t)||(raw.version<7&&DECOR_TOOLS.includes(t)))throw Error('Invalid object');const [x,z]=k.split(',').map(Number);if(key(x,z)!==k||!homeCell(p.home.stage,x,z))throw Error('Object outside island');seen.add(k);p.home.objects.push([k,t])}
 // Collection identifiers are isolated from challenge placement or reward records.
 if(raw.collections.some(k=>typeof k!=='string'||!SPECIES.some(s=>s.id===k)))throw Error('Invalid collection');p.collections=[...new Set(raw.collections)];if(raw.version>=6){if(!raw.journal||typeof raw.journal!=='object'||Array.isArray(raw.journal))throw Error('Invalid journal');for(const [id,entry] of Object.entries(raw.journal)){if(!p.collections.includes(id)||!entry||!Object.hasOwn(SEASONS,entry.season))throw Error('Invalid observation');p.journal[id]={season:entry.season,...validateWorld(entry)}}}
 // SW28-H: bounded encounter history inside v8. Old saves have no field
 // and default to empty; unknown ids or malformed state are rejected.
 if(raw.encounters!==undefined){if(!raw.encounters||typeof raw.encounters!=='object'||Array.isArray(raw.encounters))throw Error('Invalid encounters');for(const [id,entry] of Object.entries(raw.encounters)){if(id!==ENCOUNTER_ID)throw Error('Invalid encounter id');const state=validateEncounter(entry);if(state)p.encounters[id]=state}}return p
}
export function read(storage){let raw;try{raw=storage.getItem(SAVE_KEY)??null;return {profile:raw===null?fresh():validate(JSON.parse(raw)),error:null,raw}}catch{return{profile:fresh(),raw,error:'存檔無法讀取，暫時以新島遊玩；原存檔不會被覆寫。'}}}
export function write(storage,p,expected){try{if(arguments.length>=3&&(storage.getItem(SAVE_KEY)??null)!==expected)return false;storage.setItem(SAVE_KEY,JSON.stringify(validate(p)));return true}catch{return false}}
// A session owns the exact raw bytes it read or last committed. Never adopt
// another tab's revision automatically; Web Locks serializes cooperating tabs.
export function localSaveSession(storage,loaded,lock=fn=>fn()){
 let expected=loaded.raw,blocked=Boolean(loaded.error);
 return {get expected(){return expected},get blocked(){return blocked},
  save(p,{reset=false}={}){return lock(()=>{
   if(expected===undefined||blocked&&!reset)return {ok:false,reason:'protected'};
   try{
    if((storage.getItem(SAVE_KEY)??null)!==expected)return {ok:false,reason:'conflict'};
    const raw=JSON.stringify(validate(p));storage.setItem(SAVE_KEY,raw);expected=raw;blocked=false;return {ok:true};
   }catch{return {ok:false,reason:'failed'}}
  })},
  original(){try{return storage.getItem(SAVE_KEY)??null}catch{return null}}
 };
}
export function claim(p,challenge){if(!challenge.complete||challenge.stars<2)return false;if(challenge.special?.kind==='expedition'){const k=challenge.special.id;if(!expeditionById(k))return false;const old=p.expeditions[k];p.expeditions[k]=Math.max(old||0,challenge.stars);return !old}if(challenge.special){const k=challenge.special.id,parsed=parsePeriodId(k);if(!parsed||parsed.kind!==challenge.special.kind)return false;const first=addPeriod(p.journey,parsed.kind,parsed.token),old=p.records[k];p.records[k]=Math.max(old||0,challenge.stars);for(const kind of KINDS.map(k=>k+'-')){const keys=Object.keys(p.records).filter(k=>k.startsWith(kind)).sort((a,b)=>Number(a.split('-')[1])-Number(b.split('-')[1]));for(const drop of keys.slice(0,Math.max(0,keys.length-60)))delete p.records[drop]}return first}const k=String(challenge.index),old=p.challenges[k];p.challenges[k]={stars:Math.max(old?.stars||0,challenge.stars),claimed:true};return !old}
export function expand(p){const next=p.home.stage;if(next>=MAX_HOME_STAGE||currency(p)<EXPANSION_COST[next])return false;p.home.stage++;return true}
export class HomeIsland extends Island{
 constructor(profile){super();this.profile=profile;this.objects=new Map(profile.home.objects);this.history=[]}
 allowed(x,z){return homeCell(this.profile.home.stage,x,z)}
 get capacity(){return homeCapacity(this.profile.home.stage)}
 get complete(){return false}
 sync(){this.profile.home.objects=[...this.objects]}
 place(x,z,t){if(!this.allowed(x,z)||!unlocked(this.profile).includes(t)||this.objects.has(key(x,z)))return false;const k=key(x,z);this.objects.set(k,t);this.history.push({k,old:null});this.sync();return true}
 remove(x,z){const k=key(x,z),old=this.objects.get(k);if(!old)return false;this.objects.delete(k);this.history.push({k,old});this.sync();return true}
 undo(){const action=this.history.pop();if(!action)return false;if(action.old)this.objects.set(action.k,action.old);else this.objects.delete(action.k);this.sync();return true}
 reset(){this.objects=new Map(starter());this.history=[];this.sync()}
}
