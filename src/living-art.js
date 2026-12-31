// Original visual-only animation; never modifies rules, score or saved state.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const WIND_TICK_HIGH=80,WIND_TICK_LOW=120;
export const GROW_MS=650;
export function growthScale(age,reduce=false){
 if(reduce||age>=GROW_MS)return 1;
 const u=clamp(age/GROW_MS,0,1);
 return .60+.40*(1-(1-u)**3);
}
export function sceneryPose(x,z,ms,kind,reduce=false){
 if(reduce)return {sway:0,water:0,offset:0};
 const phase=x*.91+z*.67,t=ms/1000;
 const sway=(kind==='tree'?.035:kind==='flower'?.055:0)*Math.sin(t*1.8+phase);
 return {sway,water:Math.sin(t*1.15+phase)*.11,offset:Math.sin(t*1.45+phase)*.075};
}
export function coastPulse(ms,index,reduce=false){
 return reduce?{scale:1,opacity:.28}:{scale:1+.012*Math.sin(ms/1300+index*1.5),opacity:.24+.09*Math.sin(ms/1600+index*1.8)};
}
