// Cap backing-buffer pixels independently from CSS/touch geometry.
// High keeps more detail, but avoids expensive retina-size software / mobile fill.
export const LOW_PIXEL_BUDGET=240000,HIGH_PIXEL_BUDGET=620000;
export function renderRatio(width,height,dpr,quality,webgl=true){
 const ratio=Math.min(dpr,quality==='high'?1.5:.85);
 if(!webgl)return ratio;
 return Math.min(ratio,Math.sqrt((quality==='high'?HIGH_PIXEL_BUDGET:LOW_PIXEL_BUDGET)/Math.max(1,width*height)));
}
