import {cells,key} from './rules.js';
import {neighbors} from './terrain.js';
import {isCoastalCell} from './ecology.js';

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
export function guideCells(objects,tool){return new Set(cells.filter(({x,z})=>helpfulCell(objects,x,z,tool)).map(({x,z})=>key(x,z)))}
export function newlyArrived(before,after){
 const counts=new Map();for(const a of before)counts.set(a.kind,(counts.get(a.kind)||0)+1);
 const oldCells=new Set(before.map(a=>a.kind+':'+a.cell));const arrivals=[];for(const a of after.filter(a=>oldCells.has(a.kind+':'+a.cell))){counts.set(a.kind,Math.max(0,(counts.get(a.kind)||0)-1))}for(const a of after.filter(a=>!oldCells.has(a.kind+':'+a.cell))){const n=counts.get(a.kind)||0;if(n)counts.set(a.kind,n-1);else arrivals.push(a)}return arrivals;
}
