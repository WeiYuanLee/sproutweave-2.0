// Original island missions. Fixed layouts, clear objectives, one-time rewards.
const mission=(id,name,tip,biome,starter,sequence,objective,target,solution)=>({id,name,tip,biome,reward:1,starter,sequence,objective,target,solution});
import {EXPEDITION28} from './expedition28-data.js';
export const EXPEDITIONS=[
 mission('sunreef','日珊環礁','連通海岸森林與花叢，讓兩種訪客回來。','tropical',[['-3,-1','tree'],['-2,-1','tree'],['1,1','flower']],['tree','flower','flower'],['animals',2],54,[[-1,-1],[2,1],[3,1]]),
 mission('fernveil','霧蕨古林','復育兩片獨立森林，植樹不可全部連成一片。','forest',[['-3,-1','tree'],['-2,-1','tree'],['2,1','tree'],['3,1','tree']],['tree','tree'],['forest',2],56,[[-1,-1],[1,1]]),
 mission('reedmirror','蘆鏡濕地','復育兩片獨立濕地，讓湖水與野花相依。','wetland',[['-2,0','water'],['-2,1','flower'],['2,0','water'],['2,1','flower']],['water','water'],['wetland',2],54,[[-3,0],[3,0]]),
 mission('frostbloom','雪苔高地','在寒地連成草甸，並保護兩處海岸岩石。','snow',[['-4,0','rock'],['4,0','rock'],['0,-1','flower']],['flower','flower','rock'],['meadow',1],41,[[0,0],[0,1],[0,3]]),
 mission('emberreach','赤曜火山島','由裸岩恢復森林、湖泊與草甸三種棲地。','volcanic',[['-2,-1','tree'],['-1,-1','tree'],['1,-1','water'],['0,1','flower'],['-4,0','rock']],['tree','water','flower','flower'],['animals',3],80,[[0,-1],[2,-1],[1,0],[1,1]])
,...EXPEDITION28];
export const expeditionById=id=>EXPEDITIONS.find(e=>e.id===id);
export function expeditionConfig(id){const e=expeditionById(id);if(!e)throw Error('Unknown expedition');return {id:e.id,index:EXPEDITIONS.indexOf(e),level:e}}
export const BIOMES={
 home:{sky:'#b5dfd4',edge:'#4ba6af',bands:[0x567d78,0x9caa84,0xdaca9c,0xe8d5a2,0x93b775],ground:[0x78b45f,0xb6cb7d],rim:0x6d9b54,feature:null},
 tropical:{sky:'#b0ecda',edge:'#22aab9',bands:[0x477f88,0x79b4a6,0xf1dca6,0xffedc4,0x91c6a0],ground:[0x5eac84,0xb6dca2],rim:0x398f79,feature:'coral',accent:0xeaa78e,canopy:[0x167e5d,0x4daf78,0x9bdca0],petals:[0xff947f,0xffcb6a,0xed8da6]},
 forest:{sky:'#c4d6bd',edge:'#527c71',bands:[0x4c6053,0x68877b,0xa6af8a,0xb5c49b,0x61916a],ground:[0x3d795a,0x91b67a],rim:0x3c7157,feature:'fern',accent:0x568a65,canopy:[0x245c45,0x417f55,0x80a470],petals:[0xa9d9c2,0xe7da9e,0xeab0af]},
 wetland:{sky:'#d7e4c2',edge:'#6d9993',bands:[0x596f63,0x819980,0xadb692,0xc5cc9c,0x8fb685],ground:[0x7d9e67,0xbdce94],rim:0x849b51,feature:'reed',accent:0xa2ac58,canopy:[0x568d59,0x83b06f,0xb7ce8a],petals:[0xd9c599,0xe8b9d6,0xe9e7bb]},
 snow:{sky:'#e0edf4',edge:'#9abaca',bands:[0x778eac,0x97acbf,0xb9cbd6,0xe7f0ed,0xc9e0df],ground:[0xb7d4d4,0xe4eeeb],rim:0x94b5b6,feature:'snow',accent:0xe8f2f3,canopy:[0x487b7b,0x81a9a3,0xd3e5dd],petals:[0xd4bcdf,0xf4e6bf,0xa4cadb]},
 volcanic:{sky:'#e8c5ae',edge:'#92726a',bands:[0x463a43,0x5c4c54,0x87685c,0xa48774,0x9f8774],ground:[0x695d5c,0xc4a484],rim:0x726762,feature:'basalt',accent:0x746068,canopy:[0x4d794e,0x85a36d,0xb9bc75],petals:[0xee9061,0xeabb65,0xd3baa3]},
 maple:{sky:'#f2c9a0',edge:'#c97b4a',bands:[0x8a5a3c,0xb57a4a,0xe0b078,0xf2d5a0,0xc98a5a],ground:[0xa86a3c,0xd9a86a],rim:0x8a5a3c,feature:'maple-leaves',accent:0xd94f30,canopy:[0xc23b22,0xe06a2e,0xf2a03c],petals:[0xffd27a,0xff9a5c,0xfff0c0]},
 stardew:{sky:'#1c2a4a',edge:'#2a3a6a',bands:[0x1a2440,0x243258,0x324478,0x42548c,0x2a3a66],ground:[0x2c4460,0x3c5a78],rim:0x22365a,feature:'moon-buds',accent:0x9ad8ff,canopy:[0x1e3a5c,0x2c5480,0x4a7ab0],petals:[0xcfe8ff,0x9ad8ff,0xffffff]},
 oasis:{sky:'#f7e3b0',edge:'#d9b878',bands:[0xb08a4c,0xd0aa66,0xecc98c,0xf7e3b0,0xd9c078],ground:[0xd9b878,0xecc98c],rim:0xb08a4c,feature:'sand-steps',accent:0x3a9a7a,canopy:[0x2e7d5c,0x4a9a72,0x7ab88a],petals:[0xffe8a0,0xffc97a,0xffffff]}
};
export function expeditionArt(e){
 const b=BIOMES[e.biome],c=document.createElement('canvas');c.width=240;c.height=120;c.className='biome-swatch';c.setAttribute('aria-hidden','true');const g=c.getContext('2d'),hex=n=>'#'+n.toString(16).padStart(6,'0');
 const p=(x,z,y=0)=>[120+x*15+z*4,62+z*8-x*3-y*13];
 const path=(scale,y,fill)=>{g.beginPath();for(let i=0;i<60;i++){const a=i*Math.PI*2/60,r=scale*(1+.06*Math.sin(3*a+.5)+.04*Math.cos(5*a));const [x,z]=p(Math.cos(a)*6*r,Math.sin(a)*4.8*r,y);i?g.lineTo(x,z):g.moveTo(x,z)}g.closePath();g.fillStyle=fill;g.fill()};
 const dot=(x,y,rx,ry,fill)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=fill;g.fill()};
 const grad=g.createLinearGradient(0,0,240,120);grad.addColorStop(0,b.sky);grad.addColorStop(1,b.edge);g.fillStyle=grad;g.fillRect(0,0,240,120);
 path(1.06,-.5,'#1b3e4438');path(1,-.55,hex(b.bands[1]));path(1,-.12,hex(b.bands[3]));path(.88,.04,hex(b.ground[1]));path(.78,.07,hex(b.ground[0]));
 for(let i=0;i<10;i++){const a=i*Math.PI*2/10+.26,[x,y]=p(Math.cos(a)*5.5,Math.sin(a)*4.4,.14);dot(x,y,4,2,hex(b.accent));if(e.biome==='volcanic'||e.biome==='forest'||e.biome==='wetland'){g.beginPath();g.moveTo(x-4,y);g.lineTo(x,y-10);g.lineTo(x+4,y);g.fillStyle=hex(b.accent);g.fill()}}
 for(const [k,t] of [...e.starter].sort((a,b)=>p(...a[0].split(',').map(Number))[1]-p(...b[0].split(',').map(Number))[1])){const [x,z]=k.split(',').map(Number),[sx,sy]=p(x,z,.15);if(t==='water'){dot(sx,sy,9,5,'#b9ded2');dot(sx,sy,7,3,'#509da7')}if(t==='rock'){dot(sx,sy,7,4,'#aba9a3');dot(sx-1,sy-3,4,4,'#c5bcb0')}if(t==='tree'){g.fillStyle='#a47c51';g.fillRect(sx-2,sy-10,4,11);dot(sx,sy-10,8,8,hex(b.canopy[0]));dot(sx-2,sy-14,5,6,hex(b.canopy[1]))}if(t==='flower'){for(let j=0;j<3;j++)dot(sx-5+j*5,sy-(j%2)*3,3,3,hex(b.petals[j]))}}
 return c
}
