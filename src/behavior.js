import {groups,neighbors,ground} from './terrain.js';
import {key} from './rules.js';
export const BEHAVIOR_LABEL={roam:'移動',feed:'覓食',rest:'休息'};
const kindType={bird:'tree',deer:'tree',butterfly:'flower',moth:'flower',frog:'water',gull:'water'};
const hash=s=>[...String(s)].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,0);
const coords=k=>k.split(',').map(Number);
export function makeRoute(a,objects,opts={}){
 const type=kindType[a.kind],group=groups(objects,type).find(g=>g.includes(a.cell));
 if((!group||group.length<2)&&!(a.kind==='deer'&&opts.inHome))return [a.cell];
 // Deterministic connected walk: no diagonal jumps or crossing dry land.
 const [x,z]=coords(a.cell),next=neighbors(objects,x,z,type).map(([dx,dz])=>key(x+dx,z+dz)).sort();
 if(a.kind==='deer'&&opts.inHome){ // BFS dry path to a shore cell (adjacent water), never cross water/rock
  const dry=k=>{const [cx,cz]=coords(k);return Math.abs(cx)<=8&&Math.abs(cz)<=8&&objects.get(k)!=='water'&&objects.get(k)!=='rock'&&(!opts.allowed||opts.allowed(cx,cz))};
  const shoreDir=k=>{const [cx,cz]=coords(k);const d=[[1,0],[-1,0],[0,1],[0,-1]].find(([dx,dz])=>objects.get(key(cx+dx,cz+dz))==='water');return d||null};const shore=k=>!!shoreDir(k);
  if(shore(a.cell)){const r=[a.cell];r.shore=true;r.shoreDir=shoreDir(a.cell);return r}
  const seen=new Map([[a.cell,null]]),queue=[a.cell];
  while(queue.length){const cur=queue.shift(),[cx,cz]=coords(cur);
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nk=key(cx+dx,cz+dz);
    if(seen.has(nk)||!dry(nk))continue;seen.set(nk,cur);
    if(shore(nk)){const path=[nk];let c=cur;while(c){path.unshift(c);c=seen.get(c)}
     path.shore=true;path.shoreDir=shoreDir(nk);return path}
    queue.push(nk)}}
  return next.length?[a.cell,next[hash(a.id||a.kind)%next.length]]:[a.cell]}
 return next.length?[a.cell,next[hash(a.id||a.kind)%next.length]]:[a.cell];
}
export function visitorPose(a,route,seconds,waterLevels,world={time:'day',weather:'clear'}){
 const [x,z]=coords(route[0]),[nx,nz]=coords(route[1]||route[0]),phase=((seconds+hash(a.id||a.kind)%7)%12+12)%12;
 const nocturnal=['moth','frog'].includes(a.kind),resting=world.time==='night'&&!nocturnal;
 const state=resting?'rest':phase<4||phase>=9?'roam':phase<7?'feed':'rest';
 const t=resting?0:phase<4?phase/4:phase<9?1:(12-phase)/3;
 const legs=Math.max(1,route.length-1),prog=t*legs,leg=Math.min(legs-1,Math.floor(prog)),lt=prog-leg;
 const [lx,lz]=coords(route[leg]),[mx,mz]=coords(route[leg+1]||route[leg]);
 const dx=(lx-x)+(mx-lx)*lt,dz=(lz-z)+(mz-lz)*lt;
 const aquatic=a.kind==='frog',alt0=ground(x,z),altLeg=ground(lx,lz)+(ground(mx,mz)-ground(lx,lz))*lt;
 const hover=state==='roam'?(a.kind==='bird'||a.kind==='gull'||a.kind==='moth'||a.kind==='butterfly'?.06*Math.sin(phase*3):.025*Math.sin(phase*5)):state==='feed'?-0.04:0;
 const posture=resting?'rest':state==='feed'?(a.kind==='deer'?(route.shore?'drink':'graze'):a.kind==='bird'||a.kind==='gull'?'perch':a.kind==='butterfly'||a.kind==='moth'?'nectar':'feed'):state==='roam'?(a.kind==='frog'?'hop':'roam'):'rest';
 const heading=posture==='drink'&&route.shoreDir?Math.atan2(route.shoreDir[0],route.shoreDir[1]):Math.atan2(mx-lx,mz-lz);
 return {state,posture,heading,x:dx,z:dz,y:(altLeg-alt0)+hover,cell:route[Math.round(prog)]||route[0]};
}
