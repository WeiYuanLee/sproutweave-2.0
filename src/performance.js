// Cap GPU render pixels independently from CSS/touch coordinates.
// High keeps the existing visual resolution; low is intentionally economical on big screens.
export const LOW_PIXEL_BUDGET=240000;
export function renderRatio(width,height,dpr,quality,webgl=true){
 const ratio=Math.min(dpr,quality==='high'?1.5:.85);
 if(quality!=='low'||!webgl)return ratio;
 return Math.min(ratio,Math.sqrt(LOW_PIXEL_BUDGET/Math.max(1,width*height)));
}
