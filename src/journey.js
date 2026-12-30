// Compact, exact completion ledger. Ranges are inclusive, ordered and non-adjacent.
export const KINDS=['daily','weekly','seasonal'];
export const emptyJourney=()=>Object.fromEntries(KINDS.map(k=>[k,[]]));
const validToken=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
export function parsePeriodId(id){if(typeof id!=='string')return null;const m=/^(daily|weekly|seasonal)-(0|[1-9]\d*)$/.exec(id);if(!m)return null;const token=Number(m[2]);return validToken(token)?{kind:m[1],token}:null}
export function validateJourney(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==KINDS.length)throw Error('Invalid journey');
 const out=emptyJourney();for(const k of KINDS){if(!Array.isArray(raw[k]))throw Error('Invalid journey ranges');let end=-2;for(const r of raw[k]){if(!Array.isArray(r)||r.length!==2||!r.every(validToken)||r[0]>r[1]||r[0]<=end+1)throw Error('Invalid journey range');out[k].push([...r]);end=r[1]}}return out
}
export const hasPeriod=(j,k,t)=>j[k].some(([a,b])=>a<=t&&t<=b);
export function addPeriod(j,k,t){
 if(!KINDS.includes(k)||!validToken(t)||hasPeriod(j,k,t))return false;
 let a=t,b=t;const out=[];for(const r of j[k]){if(r[1]+1<a)out.push(r);else if(b+1<r[0]){out.push([a,b]);a=r[0];b=r[1]}else{a=Math.min(a,r[0]);b=Math.max(b,r[1])}}
 out.push([a,b]);j[k]=out;return true
}
export const rangeCount=(j,k)=>j[k].reduce((n,[a,b])=>n+b-a+1,0);
export function seasonStamps(j){const stamps=new Set();for(const [a,b] of j.seasonal){if(b-a>=3)return [0,1,2,3];for(let t=a;t<=b;t++)stamps.add(t%4)}return [...stamps].sort()}
