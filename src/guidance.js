import {cells,key} from './rules.js';
import {neighbors} from './terrain.js';
import {isCoastalCell,ecology} from './ecology.js';

export const ANIMAL_NAMES={bird:'林鳥',butterfly:'蝴蝶',frog:'青蛙'};
export const HABITAT_RULES={bird:'3 棵上下左右相連的樹木 → 林鳥',butterfly:'3 格上下左右相連的野花 → 蝴蝶',frog:'2 格相連湖泊，並鄰接野花 → 青蛙'};
export function objectiveCount(bio,kind){return kind==='animals'?bio.animals.length:bio[kind]}
export function helpfulCell(objects,x,z,tool){
 if(objects.has(key(x,z)))return false;
 if(tool==='rock')return isCoastalCell(x,z);
 if(tool==='tree')return neighbors(objects,x,z,'tree').length>0;
 if(tool==='flower')return neighbors(objects,x,z,'flower').length>0||neighbors(objects,x,z,'water').length>0;
 if(tool==='water')return neighbors(objects,x,z,'water').length>0||neighbors(objects,x,z,'flower').length>0;
 return false;
}
export function guideCells(objects,tool,objective,remaining){
 const candidates=cells.filter(({x,z})=>helpfulCell(objects,x,z,tool));
 // Independent habitats: every highlighted move must have a reachable
 // objective with the remaining inventory, not just touch an existing group.
 if(objective&&remaining?.length&&remaining.length<=2&&['forest','wetland'].includes(objective[0])&&objective[1]>1){
  const [kind,target]=objective;
  const reaches=(map,steps)=>{
   if(!steps.length)return objectiveCount(ecology(map),kind)>=target;
   for(const {x,z} of cells){const k=key(x,z);if(map.has(k))continue;map.set(k,steps[0]);const ok=reaches(map,steps.slice(1));map.delete(k);if(ok)return true}
   return false;
  };
  return new Set(candidates.filter(({x,z})=>{const copy=new Map(objects);copy.set(key(x,z),tool);return reaches(copy,remaining.slice(1))}).map(({x,z})=>key(x,z)));
 }
 return new Set(candidates.map(({x,z})=>key(x,z)));
}
export function newlyArrived(before,after){
 const counts=new Map();for(const a of before)counts.set(a.kind,(counts.get(a.kind)||0)+1);
 const oldCells=new Set(before.map(a=>a.kind+':'+a.cell));const arrivals=[];for(const a of after.filter(a=>oldCells.has(a.kind+':'+a.cell))){counts.set(a.kind,Math.max(0,(counts.get(a.kind)||0)-1))}for(const a of after.filter(a=>!oldCells.has(a.kind+':'+a.cell))){const n=counts.get(a.kind)||0;if(n)counts.set(a.kind,n-1);else arrivals.push(a)}return arrivals;
}
