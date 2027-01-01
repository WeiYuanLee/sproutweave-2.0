// SW28-01 A content: three new expedition missions, same shape as expeditions.js.
const mission=(id,name,tip,biome,starter,sequence,objective,target,solution)=>({id,name,tip,biome,reward:1,starter,sequence,objective,target,solution});
export const EXPEDITION28=[
 mission('maple','楓霞之境','打造兩片獨立秋林與食源花叢，迎接候鳥棲息。','maple',[['-3,-1','tree'],['-2,-1','tree'],['2,1','tree'],['3,1','tree'],['0,2','flower']],['tree','tree','flower','flower'],['forest',2],40,[[-1,-1],[1,1],[1,2],[2,2]]),
 mission('stardew','星露夜島','夜幕下連通濕地與草甸，讓夜行蛙鳴響起。','stardew',[['-2,0','water'],['-1,0','water'],['1,1','flower']],['water','flower','flower'],['wetland',1],35,[[0,0],[1,0],[2,1]]),
 mission('oasis','流砂綠洲','以有限水源連通綠帶，植被沿水而生。','oasis',[['0,0','water'],['-1,0','water'],['-2,-1','tree'],['-3,-1','tree'],['-2,0','tree'],['2,1','flower'],['3,1','flower']],['tree','flower'],['animals',2],35,[[-4,-2],[-1,-1]])
];
