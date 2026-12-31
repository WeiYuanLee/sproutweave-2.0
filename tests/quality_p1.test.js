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
