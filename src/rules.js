export const TOOLS = ['tree','flower','rock','water'];
export const key = (x,z) => x+','+z;
export const isCell = (x,z) => Number.isInteger(x)&&Number.isInteger(z)&&((x/4.7)**2+(z/3.9)**2<=1);
export const cells = Array.from({length:99},(_,i)=>({x:i%11-5,z:Math.floor(i/11)-4})).filter(({x,z})=>isCell(x,z));
export const initial = () => new Map([['-3,-1','tree'],['-2,-2','tree'],['-1,-3','tree'],['-2,-1','tree'],['3,-1','rock'],['2,2','flower'],['-3,1','water'],['-3,2','water'],['-2,2','water']]);
export class Island {
  constructor(){this.objects=initial();this.history=[]}
  place(x,z,tool){if(!isCell(x,z)||!TOOLS.includes(tool)||this.objects.has(key(x,z)))return false;const k=key(x,z);this.objects.set(k,tool);this.history.push(k);return true}
  undo(){const k=this.history.pop();return k===undefined?false:this.objects.delete(k)}
  reset(){this.objects=initial();this.history=[]}
  get planted(){return this.history.length}
  get complete(){return this.planted>=5}
}
