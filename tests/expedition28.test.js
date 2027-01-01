import test from 'node:test';
import assert from 'node:assert/strict';
import { expedition28Objective } from '../src/expedition28-objectives.js';
const map = entries => new Map(entries);
test('maple needs two forests and adjacent food', () => {
  const ok = map([['0,0','tree'],['1,0','tree'],['3,0','tree'],['4,0','tree'],['1,1','flower']]);
  assert.equal(expedition28Objective('maple', ok).complete, true);
  const one = map([['0,0','tree'],['1,0','tree'],['1,1','flower']]);
  assert.equal(expedition28Objective('maple', one).complete, false);
});
test('stardew needs connected wetland and shore', () => {
  const ok = map([['0,0','water'],['1,0','water'],['2,0','water'],['1,1','flower']]);
  assert.equal(expedition28Objective('stardew', ok).complete, true);
  const split = map([['0,0','water'],['2,0','water'],['4,0','water'],['1,1','flower']]);
  assert.equal(expedition28Objective('stardew', split).complete, false);
});
test('oasis needs limited water and green belt', () => {
  const ok = map([['0,0','water'],['1,0','water'],['0,1','tree'],['1,1','flower']]);
  assert.equal(expedition28Objective('oasis', ok).complete, true);
  const tooMuch = map([['0,0','water'],['1,0','water'],['2,0','water'],['3,0','water'],['4,0','water'],['0,1','tree'],['1,1','flower']]);
  assert.equal(expedition28Objective('oasis', tooMuch).complete, false);
});
test('unknown island and empty objects never complete', () => {
  assert.equal(expedition28Objective('nope', new Map()).complete, false);
  assert.equal(expedition28Objective('maple', new Map()).complete, false);
});

import {Challenge} from '../src/ecology.js';
import {expeditionConfig} from '../src/expeditions.js';
import {readFileSync} from 'node:fs';
test('actual Challenge near-miss fixture loop',()=>{
 const scenes=JSON.parse(readFileSync(new URL('./fixtures/expedition28-scenes.json',import.meta.url)));
 for(const sc of scenes){const g=new Challenge();g.loadRotating(expeditionConfig(sc.id),'expedition');
  for(const [x,z] of sc.prefix)assert.ok(g.place(x,z,g.nextTool),sc.id);
  assert.ok(g.place(sc.bad[0],sc.bad[1],g.nextTool));assert.equal(g.finished,true);assert.equal(g.complete,false,sc.id);assert.equal(g.stars,1,sc.id);
  assert.ok(g.undo());assert.ok(g.place(sc.good[0],sc.good[1],g.nextTool));assert.equal(g.complete,true,sc.id);assert.equal(g.stars,3,sc.id)}});
