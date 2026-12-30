import test from 'node:test';import assert from 'node:assert/strict';import{Island,cells,isCell}from '../src/rules.js';
test('valid terrain cells and initial object positions',()=>{const a=new Island;assert.ok(cells.length>40);for(const k of a.objects.keys())assert.ok(isCell(...k.split(',').map(Number)))});
test('placement atomic; rejects occupied/invalid positions and tools',()=>{const a=new Island;assert.equal(a.place(0,0,'tree'),true);assert.equal(a.place(0,0,'rock'),false);assert.equal(a.place(9,9,'tree'),false);assert.equal(a.place(1,0,'bad'),false);assert.equal(a.planted,1)});
test('goal and undo/reset restore state',()=>{const a=new Island;for(let x=-2;x<=2;x++)assert.ok(a.place(x,0,'flower'));assert.ok(a.complete);assert.ok(a.undo());assert.equal(a.complete,false);assert.equal(a.objects.has('2,0'),false);a.reset();assert.equal(a.planted,0);assert.equal(a.objects.size,9);assert.equal(a.undo(),false)});
import {groups,lakeLevels,waterOutline,ground} from '../src/terrain.js';
test('adjacent lakes share level/edge, undo separates; diagonal not connected',()=>{
 const a=new Island;a.objects=new Map();assert.ok(a.place(0,0,'water'));assert.ok(a.place(1,0,'water'));assert.ok(a.place(2,1,'water'));
 assert.deepEqual(groups(a.objects,'water').map(g=>g.length).sort(),[1,2]);const levels=lakeLevels(a.objects);assert.equal(levels.get('0,0'),levels.get('1,0'));
 assert.ok(waterOutline(a.objects,0,0).some(([x])=>x===.5));assert.ok(waterOutline(a.objects,1,0).some(([x])=>x===.5));
 a.undo();a.undo();assert.deepEqual(groups(a.objects,'water').map(g=>g.length),[1]);
});
test('terrain height deterministic and bounded',()=>{for(const {x,z} of cells){const h=ground(x,z);assert.equal(h,ground(x,z));assert.ok(h>=.15&&h<.5)}});
import {Challenge,CHALLENGES,ecology} from '../src/ecology.js';
test('every tutorial challenge has a valid three-star solution and deterministic complete undo',()=>{
 for(let i=0;i<CHALLENGES.length;i++){const g=new Challenge(i),before=[...g.objects];for(const [x,z] of CHALLENGES[i].solution){const p=g.preview(x,z,g.nextTool),score=g.metrics.score;assert.ok(g.place(x,z,g.nextTool));assert.equal(p.delta,g.metrics.score-score)}assert.equal(g.stars,3,i);assert.ok(g.complete);assert.equal(g.place(0,3,'rock'),false);while(g.undo()){}assert.deepEqual([...g.objects],before);assert.equal(g.stars,0)}
});
test('disconnected trees, flowers and water are not habitats; visitors follow actual habitat',()=>{
 const o=new Map([['0,0','tree'],['1,1','tree'],['2,2','tree'],['-1,0','water'],['-2,0','water']]);assert.equal(ecology(o).forest,0);assert.equal(ecology(o).wetland,0);o.set('-1,1','flower');assert.equal(ecology(o).wetland,1);assert.equal(ecology(o).animals[0].kind,'frog')
});
test('challenge inventory, preview and invalid placement are atomic',()=>{
 const g=new Challenge();assert.equal(g.place(0,0,'rock'),false);const p=g.preview(0,0,'tree');assert.equal(g.objects.size,0);assert.equal(p.delta,2);assert.ok(g.place(0,0,'tree'));assert.equal(g.place(0,0,'tree'),false);assert.equal(g.history.length,1);g.undo();assert.equal(g.nextTool,'tree')
});
