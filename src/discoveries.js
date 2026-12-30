import {ecology} from './ecology.js';
import {defaultWorld} from './world.js';
export const SEASONS={spring:'春',summer:'夏',autumn:'秋',winter:'冬'};
const species=(id,name,kind,rarity,season,hint,condition,cell)=>({id,name,kind,rarity,season,hint,condition,cell});
export const SPECIES=[
 species('fernfin','蕨羽雀','bird','常見',null,'3 棵相連的樹形成森林',b=>b.forest>=1,b=>b.forestCells[0]),
 species('amberwing','蜜琥蝶','butterfly','常見',null,'3 格相連的野花形成草甸',b=>b.meadow>=1,b=>b.meadowCells[0]),
 species('dewleaf','露葉蛙','frog','常見',null,'2 格相連的湖水，鄰接至少 1 格野花',b=>b.wetland>=1,b=>b.wetlandCells[0]),
 species('mossfawn','苔冠鹿','deer','罕見','spring','春季：森林及濕地各至少 1 群',b=>b.forest>=1&&b.wetland>=1,b=>b.forestCells[1]),
 species('lanternmoth','暮燈蛾','moth','罕見','autumn','秋季：至少 2 群獨立草甸',b=>b.meadow>=2,b=>b.meadowCells.at(-1)),
 species('tideloom','潮紋鷗','gull','罕見','winter','冬季：連通湖泊至少 3 格，至少 1 塊海岸岩石',b=>b.largestLake>=3&&b.coast>=1,b=>b.lakeCells[0]),
 species('rainnewt','雨珠螈','frog','珍稀',null,'細雨：連通湖泊至少 3 格並有濕地',b=>b.largestLake>=3&&b.wetland>=1,b=>b.wetlandCells[0]),
 species('amberglow','琥光夜蛾','moth','珍稀','autumn','秋季黃昏：兩群獨立草甸',b=>b.meadow>=2,b=>b.meadowCells.at(-1)),
 species('moonheron','月紋鷺','gull','珍稀','winter','冬季夜晚：至少 3 格連通湖泊及海岸岩石',b=>b.largestLake>=3&&b.coast>=1,b=>b.lakeCells[0]),
];
const weatherGate={rainnewt:w=>w.weather==='rain',amberglow:w=>w.time==='dusk',moonheron:w=>w.time==='night'};
export function observe(objects,season,world=defaultWorld()){const bio=ecology(objects);return SPECIES.filter(s=>(!s.season||s.season===season)&&s.condition(bio)&&(!weatherGate[s.id]||weatherGate[s.id](world))).map(s=>({id:s.id,kind:s.kind,name:s.name,cell:s.cell(bio)}))}
export function discover(profile,visitors){const newIds=visitors.filter(a=>!profile.collections.includes(a.id));profile.collections.push(...newIds.map(a=>a.id));if(profile.journal)for(const a of newIds)profile.journal[a.id]={season:profile.season,...(profile.world||defaultWorld())};return newIds}
