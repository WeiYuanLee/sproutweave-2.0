import test from 'node:test';
import assert from 'node:assert/strict';
import { habitatLinks } from '../src/connectivity.js';

const map = entries => new Map(entries);

test('empty map has no links', () => {
  assert.deepEqual(habitatLinks(map([])), []);
});

test('no link when habitats are apart', () => {
  assert.deepEqual(habitatLinks(map([['0,0', 'tree'], ['2,0', 'flower']])), []);
});

test('two kinds adjacent form one link', () => {
  assert.deepEqual(
    habitatLinks(map([['0,0', 'tree'], ['1,0', 'flower']])),
    [{ a: '0,0', b: '1,0', kinds: ['tree', 'flower'] }]);
});

test('three kinds mutually adjacent form all edges', () => {
  const links = habitatLinks(map([['0,0', 'tree'], ['1,0', 'flower'], ['0,1', 'water'], ['1,1', 'tree']]));
  assert.deepEqual(links, [
    { a: '0,0', b: '0,1', kinds: ['tree', 'water'] },
    { a: '0,0', b: '1,0', kinds: ['tree', 'flower'] },
    { a: '0,1', b: '1,1', kinds: ['water', 'tree'] },
    { a: '1,0', b: '1,1', kinds: ['flower', 'tree'] },
  ]);
});

test('same kind adjacency does not link', () => {
  assert.deepEqual(habitatLinks(map([['0,0', 'tree'], ['1,0', 'tree'], ['0,1', 'tree']])), []);
});

test('diagonal adjacency does not link', () => {
  assert.deepEqual(habitatLinks(map([['0,0', 'tree'], ['1,1', 'flower']])), []);
});

test('non-habitat tools are ignored', () => {
  assert.deepEqual(habitatLinks(map([['0,0', 'rock'], ['1,0', 'flower']])), []);
});

test('removing a cell removes its links', () => {
  const objects = map([['0,0', 'tree'], ['1,0', 'flower'], ['2,0', 'water']]);
  assert.equal(habitatLinks(objects).length, 2);
  objects.delete('1,0');
  assert.deepEqual(habitatLinks(objects), []);
});

test('no duplicate edges and stable sort regardless of insertion order', () => {
  const a = habitatLinks(map([['1,0', 'water'], ['0,0', 'tree'], ['0,1', 'flower'], ['1,1', 'tree']]));
  const b = habitatLinks(map([['0,1', 'flower'], ['1,1', 'tree'], ['0,0', 'tree'], ['1,0', 'water']]));
  assert.deepEqual(a, b);
  const keys = a.map(l => `${l.a}|${l.b}`);
  assert.equal(new Set(keys).size, keys.length);
  for (const l of a) assert.ok(l.a < l.b);
});

test('negative coordinates and kinds follow a,b order', () => {
  assert.deepEqual(
    habitatLinks(map([['0,-1', 'water'], ['0,0', 'tree']])),
    [{ a: '0,-1', b: '0,0', kinds: ['water', 'tree'] }]);
});

import {readFileSync} from 'node:fs';
test('B fixture scenes match expectedLinks',()=>{
 const scenes=JSON.parse(readFileSync(new URL('./fixtures/connectivity-scenes.json',import.meta.url)));
 for(const sc of scenes){const objects=new Map(sc.objects.map(([x,z,t])=>[x+','+z,t]));
  assert.equal(habitatLinks(objects).length,sc.expectedLinks,sc.name)}});
