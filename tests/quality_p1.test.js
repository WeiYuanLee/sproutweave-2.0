import test from 'node:test';
import assert from 'node:assert/strict';
import {Challenge} from '../src/ecology.js';
import {expeditionConfig} from '../src/expeditions.js';
import {guideCells} from '../src/guidance.js';
import {fresh,read,write,SAVE_KEY} from '../src/profile.js';
for(const [id,first,bad,good] of [['fernveil',[-1,-1],'0,-1','1,1'],['reedmirror',[-3,0],'-1,0','3,0']]){
 test(id+' guidance avoids wrong second habitat',()=>{
  const g=new Challenge();g.loadRotating(expeditionConfig(id),'expedition');g.place(...first,g.nextTool);
  const hints=guideCells(g.objects,g.nextTool,g.level.objective,g.level.sequence.slice(g.planted));
  assert.ok(!hints.has(bad));assert.ok(hints.has(good));
 });
}
test('stale tab must not overwrite newer raw save',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const a=read(storage),b=read(storage);a.profile.season='winter';b.profile.season='summer';
 assert.equal(write(storage,a.profile,a.raw),true);
 assert.equal(write(storage,b.profile,b.raw),false);
 assert.equal(JSON.parse(data.get(SAVE_KEY)).season,'winter');
});
import {localSaveSession} from '../src/profile.js';
test('local session failure is retryable, stale tabs are rejected, raw original unchanged',async()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem(k,v){if(this.fail)throw Error('quota');data.set(k,v)}};
 const a=read(storage),b=read(storage),sa=localSaveSession(storage,a),sb=localSaveSession(storage,b);
 a.profile.season='winter';storage.fail=true;assert.deepEqual(await sa.save(a.profile),{ok:false,reason:'failed'});assert.equal(sa.expected,null);
 storage.fail=false;assert.deepEqual(await sa.save(a.profile),{ok:true});assert.equal(JSON.parse(sa.original()).season,'winter');
 b.profile.season='summer';assert.deepEqual(await sb.save(b.profile),{ok:false,reason:'conflict'});assert.equal(JSON.parse(sa.original()).season,'winter');
});
for(const raw of ['broken JSON','',JSON.stringify({...fresh(),version:99})]){
 test('protected save: explicit reset only '+raw.slice(0,12),async()=>{
  let stored=raw,fail=false;const storage={getItem:()=>stored,setItem(k,v){if(fail)throw Error('quota');stored=v}};
  const data=read(storage),session=localSaveSession(storage,data);assert.ok(data.error);assert.equal(session.original(),raw);
  assert.deepEqual(await session.save(fresh()),{ok:false,reason:'protected'});assert.equal(stored,raw);
  fail=true;assert.deepEqual(await session.save(fresh(),{reset:true}),{ok:false,reason:'failed'});assert.equal(stored,raw);
  fail=false;assert.deepEqual(await session.save(fresh(),{reset:true}),{ok:true});assert.equal(JSON.parse(stored).version,8);
 });
}
test('all highlighted first and second moves on independent habitat missions have a solution',()=>{
 for(const id of ['fernveil','reedmirror']){
  const g=new Challenge();g.loadRotating(expeditionConfig(id),'expedition');
  const hints=()=>guideCells(g.objects,g.nextTool,g.level.objective,g.level.sequence.slice(g.planted));
  const first=[...hints()];assert.ok(first.length);
  for(const k of first){g.place(...k.split(',').map(Number),g.nextTool);const second=[...hints()];assert.ok(second.length,k);
   for(const h of second){g.place(...h.split(',').map(Number),g.nextTool);assert.ok(g.complete, id+': '+k+' '+h);g.undo()}g.undo()}
 }
});
