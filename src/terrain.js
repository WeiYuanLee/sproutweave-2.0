import {key} from './rules.js';
export const DIRECTIONS=[[1,0],[-1,0],[0,1],[0,-1]];
export const ground=(x,z)=> .15+.095*(Math.sin(x*.63+z*.31)+1)*.5+.07*(Math.cos(z*.82-x*.2)+1)*.5 + .12*Math.exp(-((x+3.1)**2+(z+2)**2)/3.8);
export const coast=a=>1+.085*Math.sin(3*a+.5)+.047*Math.cos(5*a-1)+.025*Math.sin(9*a)+.028*Math.cos(2*a+.8);
export const unitRandom=(x,z,s=0)=>{let n=Math.sin(x*127.1+z*311.7+s*74.7)*43758.5453;return n-Math.floor(n)};
export function neighbors(objects,x,z,type){return DIRECTIONS.filter(([dx,dz])=>objects.get(key(x+dx,z+dz))===type)}
export function groups(objects,type){
 const remaining=new Set([...objects].filter(([,t])=>t===type).map(([k])=>k)),out=[];
 while(remaining.size){const first=remaining.values().next().value;remaining.delete(first);const group=[first];for(let i=0;i<group.length;i++){const [x,z]=group[i].split(',').map(Number);for(const [dx,dz] of DIRECTIONS){const k=key(x+dx,z+dz);if(remaining.delete(k))group.push(k)}}out.push(group)}
 return out;
}
export function lakeLevels(objects){const levels=new Map();for(const g of groups(objects,'water')){const y=Math.max(...g.map(k=>{const [x,z]=k.split(',').map(Number);return Math.max(...[-.5,0,.5].flatMap(dx=>[-.5,0,.5].map(dz=>ground(x+dx,z+dz))))}))+.035;for(const k of g)levels.set(k,y)}return levels}
// Each shared edge meets exactly, only exposed outer corners round off.
export function waterOutline(objects,x,z,inset=.055){
 const has=(dx,dz)=>objects.get(key(x+dx,z+dz))==='water';
 let l=has(-1,0)?-.5:-.5+inset,r=has(1,0)?.5:.5-inset,b=has(0,-1)?-.5:-.5+inset,t=has(0,1)?.5:.5-inset;
 const c=.15;return [[l+(has(-1,0)||has(0,-1)?0:c),b],[r-(has(1,0)||has(0,-1)?0:c),b],[r,b+(has(1,0)||has(0,-1)?0:c)],[r,t-(has(1,0)||has(0,1)?0:c)],[r-(has(1,0)||has(0,1)?0:c),t],[l+(has(-1,0)||has(0,1)?0:c),t],[l,t-(has(-1,0)||has(0,1)?0:c)],[l,b+(has(-1,0)||has(0,-1)?0:c)]].map(([dx,dz])=>[x+dx,z+dz]);
}
