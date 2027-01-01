// Visual-only movement. Habitat scores/visitor counts never depend on animation.
import {visitorPose} from './behavior.js';
const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),smooth=t=>t*t*(3-2*t);
export const visitorKey=a=>a.id||a.kind+':'+a.cell;
export const winged=a=>['bird','gull','butterfly','moth'].includes(a.kind);
export const isFlutter=a=>a.kind==='butterfly'||a.kind==='moth';
const seed=s=>[...s].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,0);
const coords=k=>k.split(',').map(Number);
export function wildlifePose(a,route,seconds,age,water,world,reduced=false){
 const rest={state:'rest',posture:'rest',x:0,y:0,z:0,cell:a.cell,heading:0,wing:.22,entry:0};
 if(reduced)return rest;
 const base=visitorPose(a,route,seconds,water,world);
 if(winged(a)){
  if(world.time==='night'&&!['moth'].includes(a.kind))return rest;
  const flutter=isFlutter(a),[x,z]=coords(route[0]),[nx,nz]=coords(route[1]||route[0]),phase=seconds*TAU/(flutter?5.6:8.2)+(seed(visitorKey(a))%997)/997*TAU;
  const radius=flutter?.52:.70,dx=(nx-x)*.50+Math.cos(phase)*radius,dz=(nz-z)*.50+Math.sin(phase)*radius*.66;
  // The orbit naturally passes the flower patch; briefly descend to visibly feed.
  const feed=world.inHome?(base.state==='feed'?1:0):(flutter?smooth(clamp((Math.cos(phase-1.2)-.70)/.30,0,1)):(base.state==='feed'?1:0));
  const entering=1-smooth(clamp(age/1.8,0,1));
  // Perch/nectar: blend to a stable point on the real tree/flower cell, wings folded.
  const perchX=0,perchZ=0,perchY=flutter?-.48:-.62;
  const orbitY=(flutter?.18:.34)+(flutter?.18:.25)*(1+Math.sin(phase*2))*.5;
  const xPos=(dx*(1-feed)+perchX*feed)-entering*.80*Math.cos(phase);
  const zPos=(dz*(1-feed)+perchZ*feed)-entering*.80*Math.sin(phase);
  const height=orbitY*(1-feed)+perchY*feed;
  return {state:feed>.65&&age>1.8?'feed':'roam',posture:feed>.65&&age>1.8?(flutter?'nectar':'perch'):'roam',x:xPos,y:height+entering*(flutter?1.05:1.75),z:zPos,cell:base.cell,heading:Math.atan2(-Math.sin(phase),Math.cos(phase)*.66),wing:feed>.65?1.25:(flutter?.96:.64)*Math.sin(seconds*TAU*(flutter?3.4:2.6)),entry:entering};
 }
 if(a.kind==='frog'){
  const [x,z]=coords(route[0]),[nx,nz]=coords(route[1]||route[0]),phase=((seconds+seed(visitorKey(a))%5)%5+5)%5,forward=phase<1,back=phase>=3&&phase<4,progress=forward?smooth(phase):phase<3?1:back?1-smooth(phase-3):0;
  const hop=forward?Math.sin(Math.PI*phase):back?Math.sin(Math.PI*(phase-3)):0;
  return {state:forward||back?'roam':'rest',posture:forward||back?'hop':'rest',x:(nx-x)*progress,z:(nz-z)*progress,y:hop*.42+(water.get(route[1]||route[0])-(water.get(route[0])??0)||0)*progress,cell:progress>.5?(route[1]||route[0]):route[0],heading:Math.atan2(nx-x,nz-z)+(back?Math.PI:0),wing:0,entry:0};
 }
 return {...base,posture:base.posture||base.state,heading:world.inHome?(base.heading||0):0,wing:0,entry:0};
}
