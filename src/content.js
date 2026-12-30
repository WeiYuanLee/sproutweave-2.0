import {rangeCount,seasonStamps,KINDS} from './journey.js';
import {CHALLENGES} from './ecology.js';
export function period(kind,date=new Date()){
 if(!KINDS.includes(kind)||!Number.isFinite(date.getTime()))throw Error('Invalid period');
 const day=Math.floor(date.getTime()/86400000);
 const token=kind==='daily'?day:kind==='weekly'?Math.floor((day+3)/7):date.getUTCFullYear()*4+Math.floor(date.getUTCMonth()/3);
 return {id:kind+'-'+token,token}
}
export function nextReset(kind,date=new Date()){
 const {token}=period(kind,date);
 return kind==='daily'?new Date((token+1)*86400000):kind==='weekly'?new Date(((token+1)*7-3)*86400000):new Date(Date.UTC(Math.floor((token+1)/4),((token+1)%4)*3,1))
}
export const SEASON_STAMPS=['冬','春','夏','秋'];
const seasonal=(name,tip,biome,starter,sequence,objective,target,solution)=>({name,tip,biome,starter,sequence,objective,target,solution});
export const SEASONAL=[
 seasonal('冬潮守望','在雪地恢復森林與濕地，保護海岸岩石。','snow',[['-2,-1','tree'],['-1,-1','tree'],['1,0','water'],['4,0','rock']],['tree','water','flower'],['animals',2],55,[[0,-1],[2,0],[1,1]]),
 seasonal('春芽共生','春日連通森林與草甸，迎接兩種訪客。','forest',[['-3,0','tree'],['-2,0','tree'],['1,1','flower']],['tree','flower','flower'],['animals',2],54,[[-1,0],[2,1],[3,1]]),
 seasonal('夏雨雙泉','夏雨滋養兩片獨立濕地。','wetland',[['-2,-1','water'],['-2,0','flower'],['2,-1','water'],['2,0','flower']],['water','water'],['wetland',2],54,[[-3,-1],[3,-1]]),
 seasonal('秋蝶花徑','讓兩片獨立草甸成為秋蝶的家。','tropical',[['-3,0','flower'],['-2,0','flower'],['2,1','flower'],['3,1','flower']],['flower','flower'],['meadow',2],52,[[-1,0],[1,1]])
];
export function rotatingLevel(kind,date=new Date()){
 if(!KINDS.includes(kind))throw Error('Invalid rotating challenge');
 const {id,token}=period(kind,date);const hash=Math.abs(Math.imul(token,2654435761));const index=kind==='daily'?hash%8:kind==='weekly'?4+hash%4:token%4;
 const base=kind==='seasonal'?SEASONAL[index]:CHALLENGES[index],sx=hash&16?-1:1,sz=hash&32?-1:1;
 const transform=([x,z])=>[x*sx||0,z*sz||0];
 return {id,index,level:{...base,starter:base.starter.map(([k,t])=>[transform(k.split(',').map(Number)).join(','),t]),solution:base.solution.map(transform)}}
}
export const defaults=()=>({lang:'zh-Hant',sound:false,reducedMotion:false,quality:'high'});
export const ACHIEVEMENTS=[
 ['初次復育','領取任一復育挑戰獎勵',p=>Object.keys(p.challenges).length>=1],
 ['三星園丁','八關皆取得三星',p=>Object.values(p.challenges).filter(r=>r.stars===3).length>=8],
 ['島嶼拓荒者','主島完成兩次擴建',p=>p.home.stage>=2],
 ['生命收藏家','收集全部六種生物',p=>['fernfin','amberwing','dewleaf','mossfawn','lanternmoth','tideloom'].every(id=>p.collections.includes(id))],
 ['每日觀察者','完成一個每日挑戰',p=>rangeCount(p.journey,'daily')>=1],
 ['每週守護者','完成一個每週挑戰',p=>rangeCount(p.journey,'weekly')>=1],
 ['晨露旅人','完成 7 個不同每日挑戰',p=>rangeCount(p.journey,'daily')>=7,p=>rangeCount(p.journey,'daily')+'/7'],
 ['四週之約','完成 4 個不同每週挑戰',p=>rangeCount(p.journey,'weekly')>=4,p=>rangeCount(p.journey,'weekly')+'/4'],
 ['四季信使','集齊春夏秋冬活動印章',p=>seasonStamps(p.journey).length===4,p=>seasonStamps(p.journey).length+'/4'],
 ['群島守護者','完成全部五座探索島',p=>Object.keys(p.expeditions).length>=5,p=>Object.keys(p.expeditions).length+'/5'],
 ['生命觀察家','發現全部九種生物',p=>p.collections.length>=9,p=>p.collections.length+'/9'],
 ['夢想家園','完成主島第三次擴建',p=>p.home.stage>=3,p=>p.home.stage+'/3']
];
