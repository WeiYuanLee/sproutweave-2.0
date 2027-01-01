import test from 'node:test';import assert from 'node:assert/strict';
import {makeRoute,visitorPose} from '../src/behavior.js';
import {wildlifePose} from '../src/wildlife-motion.js';
const objs=list=>new Map(list.map(([x,z,t])=>[x+','+z,t]));
const water=new Map(),day={time:'day',weather:'clear'},night={time:'night',weather:'clear'};
test('bird route between connected trees, perch posture in feed segment',()=>{
 const o=objs([[0,0,'tree'],[1,0,'tree'],[2,0,'tree']]);
 const r=makeRoute({kind:'bird',cell:'0,0',id:'b'},o);assert.equal(r[0],'0,0');assert.ok(r.length===2);
 const states=new Set();for(let s=0;s<12;s+=.5)states.add(visitorPose({kind:'bird',id:'b'},r,s,water,day).posture);
 assert.ok(states.has('perch')&&states.has('roam'))});
test('butterfly route in flowers, nectar posture',()=>{
 const o=objs([[0,0,'flower'],[1,0,'flower']]);
 const r=makeRoute({kind:'butterfly',cell:'0,0',id:'f'},o);assert.equal(r[1],'1,0');
 const p=wildlifePose({kind:'butterfly',cell:'0,0',id:'f'},r,2,5,water,day);
 assert.ok(['nectar','roam'].includes(p.posture))});
test('frog route water-shore, hop/rest cycle',()=>{
 const o=objs([[0,0,'water'],[1,0,'flower'],[0,1,'water']]);
 const r=makeRoute({kind:'frog',cell:'0,0',id:'g'},o);assert.ok(r.length===2);
 const postures=new Set();for(let s=0;s<5;s+=.25)postures.add(wildlifePose({kind:'frog',cell:'0,0',id:'g'},r,s,5,water,day).posture);
 assert.ok(postures.has('hop')&&postures.has('rest'))});
test('deer drinks only with reachable shore',()=>{
 const shore=objs([[0,0,'tree'],[1,0,'tree'],[2,0,'water']]);
 const r=makeRoute({kind:'deer',cell:'0,0',id:'d'},shore);assert.equal(r[1],'1,0');
 const dry=objs([[0,0,'tree'],[1,0,'tree']]);
 const r2=makeRoute({kind:'deer',cell:'0,0',id:'d'},dry);
 assert.ok(r2.every(c=>dry.get(c)==='tree'))});
test('night rest and reduced static',()=>{
 const r=['0,0','1,0'];
 assert.equal(visitorPose({kind:'bird',id:'b'},r,5,water,night).state,'rest');
 const p=wildlifePose({kind:'bird',cell:'0,0',id:'b'},r,5,5,water,day,true);
 assert.equal(p.state,'rest');assert.equal(p.x,0)});

test('deer anchor shore, multi-leg path, blocked shore',async()=>{
 const {makeRoute,visitorPose}=await import('../src/behavior.js');
 const shore=new Map([['0,0','tree'],['1,0','water']]);
 const r1=makeRoute({kind:'deer',cell:'0,0'},shore,{inHome:true,allowed:()=>true});
 assert.equal(r1.shore,true);
 const far=new Map([['0,0','tree'],['3,0','water']]);
 const r2=makeRoute({kind:'deer',cell:'0,0'},far,{inHome:true,allowed:(x,z)=>Math.abs(x)<=4&&Math.abs(z)<=2});
 assert.ok(r2.length>=3&&r2.shore);
 const blocked=makeRoute({kind:'deer',cell:'0,0'},far,{inHome:true,allowed:(x,z)=>x<=0&&z===0});
 assert.ok(!blocked.shore);
 const pose=visitorPose({kind:'deer',id:'d'},r2,5,new Map(),{time:'day',weather:'clear'});
 assert.ok(Number.isFinite(pose.y)&&Number.isFinite(pose.heading));});
