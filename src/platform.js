import {fresh,validate} from './profile.js';

export function createCloudAdapter(api){
 let loaded=false,tail=Promise.resolve(),last=null,language='en',langTag='en',audio=true;
 const active=Boolean(api?.IN_PLAYABLES_ENV);
 const state={active,profile:null,error:null,raw:undefined,get audio(){return audio},get language(){return language},get loaded(){return loaded}};
 state.prepare=async()=>{
  if(!active)return state;
  api.game.firstFrameReady();
  try{langTag=await api.system.getLanguage();language=/^zh(?:-Hant|-TW|-HK|-MO)/i.test(langTag)?'zh-Hant':'en'}catch{language='en'}
  try{audio=api.system.isAudioEnabled()!==false}catch{audio=false}
  try{
   const raw=await api.game.loadData();state.raw=raw;const p=raw?JSON.parse(raw):fresh();if(p.version>=3)p.settings={...p.settings,lang:language};state.profile=validate(p);state.profile.settings.lang=language;loaded=true;
  }catch{state.profile=fresh();state.profile.settings.lang=language;state.error='雲端存檔無法讀取 · 本次進度僅保留在記憶體'}
  return state;
 };
 state.save=p=>{
  if(!active||!loaded)return Promise.resolve(false);
  let payload;
  try{const data=validate(p);delete data.settings.lang;payload=JSON.stringify(data);if(new TextEncoder().encode(payload).length>65536)return Promise.resolve(false)}catch{return Promise.resolve(false)}
  // Serial writes preserve order. A failure does not poison later writes.
  if(payload===last)return tail.then(()=>true,()=>false);
  last=payload;const job=tail.catch(()=>{}).then(()=>api.game.saveData(payload));tail=job;return job.then(()=>{state.raw=payload;return true},()=>{if(last===payload)last=null;return false});
 };
 state.ready=()=>{if(active)api.game.gameReady()};
 state.bind=({pause,resume,audioChanged})=>{if(!active)return;api.system.onPause(pause);api.system.onResume(resume);api.system.onAudioEnabledChange(value=>{audio=!!value;audioChanged(audio)})};
 return state;
}
export const cloud=createCloudAdapter(globalThis.ytgame);
export const playablesBuild=import.meta.env?.MODE==='playables';
