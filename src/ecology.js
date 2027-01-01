import {expedition28Objective} from './expedition28-objectives.js';
import {groups,neighbors,DIRECTIONS} from './terrain.js';
import {Island,key,isCell,TOOLS} from './rules.js';
const coords=k=>k.split(',').map(Number);
const touches=(objects,k,type)=>neighbors(objects,...coords(k),type).length>0;
const longest=gs=>gs.reduce((a,g)=>Math.max(a,g.length),0);
export const isCoastalCell=(x,z)=>Math.hypot(x/4.7,z/3.9)>.68;
export function ecology(objects){
 // Decorative builds do not form habitats or inflate ecological scores.
 if([...objects.values()].some(t=>!TOOLS.includes(t)))objects=new Map([...objects].filter(([,t])=>TOOLS.includes(t)));
 const trees=groups(objects,'tree'),flowers=groups(objects,'flower'),water=groups(objects,'water');
 const forest=trees.filter(g=>g.length>=3),meadow=flowers.filter(g=>g.length>=3),wetland=water.filter(g=>g.length>=2&&g.some(k=>touches(objects,k,'flower')));
 const coast=[...objects].filter(([k,t])=>t==='rock'&&isCoastalCell(...coords(k))).map(([k])=>k);
 const links=[...trees,...flowers,...water].reduce((a,g)=>a+g.reduce((n,k)=>n+DIRECTIONS.slice(0,1).concat(DIRECTIONS.slice(2,3)).filter(([dx,dz])=>{const [x,z]=coords(k);return g.includes(key(x+dx,z+dz))}).length,0),0);
 const animals=[...forest.map(g=>({kind:'bird',cell:g[0]})),...meadow.map(g=>({kind:'butterfly',cell:g[0]})),...wetland.map(g=>({kind:'frog',cell:g[0]}))];
 const base=objects.size*2,connection=links*3,habitat=forest.length*12+meadow.length*10+wetland.length*14+coast.length*3,visitors=animals.length*4;
 return{base,connection,habitat,visitors,score:base+connection+habitat+visitors,forest:forest.length,meadow:meadow.length,wetland:wetland.length,coast:coast.length,largestForest:longest(trees),largestMeadow:longest(flowers),largestLake:longest(water),animals,forestCells:forest.flat(),meadowCells:meadow.flat(),wetlandCells:wetland.flat(),lakeCells:water.sort((a,b)=>b.length-a.length).flat()};
}
// Fixed inventory is deliberate; tools and score preview make placement a tactical choice.
const level=(name,tip,starter,sequence,objective,target,solution)=>({name,tip,starter,sequence,objective,target,solution});
export const CHALLENGES=[
 level('林間新芽','把三棵樹連起來，迎接林鳥。',[],['tree','tree','tree'],['forest',1],28,[[0,0],[1,0],[2,0]]),
 level('花開小徑','相鄰三格野花形成草甸。',[],['flower','flower','flower'],['meadow',1],26,[[0,0],[1,0],[2,0]]),
 level('雨水之心','連通湖水，在湖畔種花。',[],['water','water','flower'],['wetland',1],27,[[0,0],[1,0],[0,1]]),
 level('海岸的守望','靠近海岸放岩石，保留林地。',[['-2,-1','tree'],['-1,-1','tree']],['rock','tree','rock'],['coast',2],38,[[-4,0],[0,-1],[4,0]]),
 level('翅膀之路','讓森林與草甸各自連通。',[['-2,0','tree'],['-1,0','tree'],['1,1','flower']],['tree','flower','flower'],['animals',2],54,[[0,0],[0,1],[2,1]]),
 level('水岸花園','湖岸野花同時形成草甸。',[['-1,0','water'],['0,1','flower']],['water','flower','flower'],['wetland',1],44,[[0,0],[1,1],[2,1]]),
 level('林泉相依','復育森林與濕地，吸引兩種訪客。',[['-2,-1','tree'],['-1,-1','tree'],['1,0','water']],['tree','water','flower'],['animals',2],55,[[0,-1],[2,0],[1,1]]),
 level('生命交會','打造森林、草甸與濕地三種棲地。',[['-2,-1','tree'],['-1,-1','tree'],['1,-1','water'],['0,1','flower']],['tree','water','flower','flower'],['animals',3],79,[[0,-1],[2,-1],[1,0],[1,1]])
];
export const objectiveLabels={forest:'森林',meadow:'草甸',wetland:'濕地',coast:'海岸岩石',animals:'動物訪客'};
export class Challenge extends Island{
 constructor(index=0){super();this.load(index)}
 load(index){if(!Number.isInteger(index)||!CHALLENGES[index])return false;this.special=null;this.index=index;this.level=CHALLENGES[index];this.reset();return true}
 loadRotating(config,kind){this.special={kind,id:config.id};this.index=config.index;this.level=config.level;this.reset();return true}
 reset(){this.objects=new Map(this.level.starter);this.history=[]}
 get nextTool(){return this.level.sequence[this.planted]||null}
 get finished(){return this.planted===this.level.sequence.length}
 get metrics(){return ecology(this.objects)}
 get objectiveValue(){const [kind]=this.level.objective;return kind==='animals'?this.metrics.animals.length:this.metrics[kind]}
 get expeditionObjective(){return this.special?.kind==='expedition'&&['maple','stardew','oasis'].includes(this.special.id)?expedition28Objective(this.special.id,this.objects):null}
 get complete(){return this.finished&&this.objectiveValue>=this.level.objective[1]&&(this.expeditionObjective?.complete??true)}
 get stars(){if(!this.finished)return 0;return this.complete?(this.metrics.score>=this.level.target?3:2):1}
 place(x,z,tool){return !this.finished&&tool===this.nextTool&&super.place(x,z,tool)}
 preview(x,z,tool){if(this.finished||!isCell(x,z)||tool!==this.nextTool||this.objects.has(key(x,z)))return null;const copy=new Map(this.objects);copy.set(key(x,z),tool);const next=ecology(copy),now=this.metrics;return{delta:next.score-now.score,next}}
}
