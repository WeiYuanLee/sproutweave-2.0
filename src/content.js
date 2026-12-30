import {CHALLENGES} from './ecology.js';
export function period(kind,date=new Date()){
 const day=Math.floor(date.getTime()/86400000);
 const token=kind==='daily'?day:Math.floor((day+3)/7);
 return {id:kind+'-'+token,token}
}
export function rotatingLevel(kind,date=new Date()){
 if(!['daily','weekly'].includes(kind))throw Error('Invalid rotating challenge');
 const {id,token}=period(kind,date);const hash=Math.abs(Math.imul(token,2654435761));const index=kind==='daily'?hash%8:4+hash%4;
 const base=CHALLENGES[index],sx=hash&16?-1:1,sz=hash&32?-1:1;
 const transform=([x,z])=>[x*sx||0,z*sz||0];
 return {id,index,level:{...base,starter:base.starter.map(([k,t])=>[transform(k.split(',').map(Number)).join(','),t]),solution:base.solution.map(transform)}}
}
export const defaults=()=>({lang:'zh-Hant',sound:false,reducedMotion:false,quality:'high'});
export const ACHIEVEMENTS=[
 ['初次復育','領取任一復育挑戰獎勵',p=>Object.keys(p.challenges).length>=1],
 ['三星園丁','八關皆取得三星',p=>Object.values(p.challenges).filter(r=>r.stars===3).length>=8],
 ['島嶼拓荒者','主島完成兩次擴建',p=>p.home.stage===2],
 ['生命收藏家','收集全部六種生物',p=>['fernfin','amberwing','dewleaf','mossfawn','lanternmoth','tideloom'].every(id=>p.collections.includes(id))],
 ['每日觀察者','完成一個每日挑戰',p=>Object.keys(p.records).some(k=>k.startsWith('daily-'))],
 ['每週守護者','完成一個每週挑戰',p=>Object.keys(p.records).some(k=>k.startsWith('weekly-'))]
];
