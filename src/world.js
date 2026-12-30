import {unitRandom,neighbors} from './terrain.js';
import {key} from './rules.js';
export const TIMES=['day','dusk','night'];
export const WEATHERS=['clear','rain','mist'];
export const TIME_LABEL={day:'日間',dusk:'黃昏',night:'夜晚'};
export const WEATHER_LABEL={clear:'晴天',rain:'細雨',mist:'薄霧'};
export const defaultWorld=()=>({time:'day',weather:'clear'});
export function validateWorld(raw){
 if(!raw||!TIMES.includes(raw.time)||!WEATHERS.includes(raw.weather))throw Error('Invalid world settings');
 return {time:raw.time,weather:raw.weather};
}
export function cycleWorld(world,field){
 const choices=field==='time'?TIMES:field==='weather'?WEATHERS:null;
 if(!choices||!choices.includes(world[field]))throw Error('Invalid world setting');
 return {...world,[field]:choices[(choices.indexOf(world[field])+1)%choices.length]};
}
const canopy={
 spring:[0x50905e,0x77ad68,0xa4cb76],summer:[0x367f54,0x5ea55b,0x9dc36b],
 autumn:[0xa85f43,0xe3a15b,0xf1c16a],winter:[0x668f79,0x99b9a1,0xd4e3cb]
};
const petals={spring:[0xf3a2b0,0xffcf7c,0xf4e5e0],summer:[0xf9d46a,0x9aaadf,0xf3a694],autumn:[0xdd9c6a,0xf5cd79,0xd6a3ae],winter:[0xe8eee0,0xacc5d7,0xd7cce4]};
export function plantLook(x,z,objects,season='spring'){
 const connected=neighbors(objects,x,z,'tree').length,wet=neighbors(objects,x,z,'water').length;
 const growth=connected>=2?'mature':connected||wet?'growing':'young';
 const shape=Math.min(2,Math.floor(unitRandom(x,z,21)*3)); 
 return {shape,growth,scale:(growth==='mature'?1.05:growth==='growing'?.96:.83)+unitRandom(x,z,22)*.13,canopy:canopy[season]||canopy.spring,petals:petals[season]||petals.spring};
}
export function worldPalette(world){
 const t=world.time==='night'?{sky:'#264c65',edge:'#17344c',light:0x97c7ee,sun:0x94b8e3,fill:0x709ace,intensity:.72}:{...world.time==='dusk'?{sky:'#f1c5a0',edge:'#71779d',light:0xffe3ba,sun:0xffba7c,fill:0x91b8d7,intensity:1.14}:{sky:'#b5dfd4',edge:'#4ba6af',light:0xfff8d8,sun:0xffefd2,fill:0xb7e9ff,intensity:1}};
 if(world.weather==='mist')return {...t,sky:world.time==='night'?'#476475':'#b8c9ca',edge:world.time==='night'?'#223e55':'#72959e',intensity:t.intensity*.85};
 if(world.weather==='rain')return {...t,sky:world.time==='night'?'#354d63':'#9cbfc5',edge:world.time==='night'?'#172d46':'#456c86',intensity:t.intensity*.88};
 return t;
}
// Natural water flow is decorative; connected water cells keep original ecology and placement.
export function flowSegments(objects){
 const out=[];
 for(const [k,t] of objects){if(t!=='water')continue;const [x,z]=k.split(',').map(Number);for(const [dx,dz] of [[1,0],[0,1]])if(objects.get(key(x+dx,z+dz))==='water')out.push({x,z,dx,dz})}
 return out;
}
