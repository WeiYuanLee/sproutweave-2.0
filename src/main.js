import * as T from 'three';
import './style.css';
import {Challenge,CHALLENGES,ecology,objectiveLabels} from './ecology.js';
import {Island,cells,isCell,key} from './rules.js';
import {ground,coast,unitRandom,groups,neighbors,lakeLevels,waterOutline} from './terrain.js';
const $=s=>document.querySelector(s),view=$('#view'),sandbox=new URLSearchParams(location.search).has('sandbox'),game=sandbox?new Island():new Challenge();
const scene=new T.Scene(),camera=new T.OrthographicCamera(-10,10,10,-10,.1,100);
const world=new T.Group(),props=new T.Group(),grid=new T.Group(),sea=new T.Group();const wildlife=new T.Group();scene.add(wildlife);const preview=new T.Group();scene.add(world,props,grid,sea,preview);
scene.add(new T.HemisphereLight(0xfff8d8,0x588e82,1.75));
const sun=new T.DirectionalLight(0xffefd2,2.0);sun.position.set(-6,12,7);scene.add(sun);
const fill=new T.DirectionalLight(0xb7e9ff,.4);fill.position.set(4,4,-6);scene.add(fill);
const materials=new Map(),geometries=new Map();
const mat=(color,flat=false)=>{const k=color+':'+flat;if(!materials.has(k))materials.set(k,new T.MeshStandardMaterial({color,roughness:.93,flatShading:flat}));return materials.get(k)};
const geo=(k,fn)=>{if(!geometries.has(k))geometries.set(k,fn());return geometries.get(k)};
function mesh(g,c,x,y,z,sx=1,sy=1,sz=1,parent=world,flat=false){const m=new T.Mesh(g,mat(c,flat));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m}
const sphere=geo('sphere',()=>new T.SphereGeometry(1,12,8)),petal=geo('petal',()=>new T.SphereGeometry(1,6,3)),rockGeo=geo('rock',()=>new T.IcosahedronGeometry(1,0)),cyl=geo('trunk',()=>new T.CylinderGeometry(.12,.18,1,8)),disk=geo('disk',()=>new T.CircleGeometry(1,32));
function flatDisc(color,x,y,z,sx,sz,parent=world){let m=mesh(disk,color,x,y,z,sx,sz,1,parent);m.rotation.x=-Math.PI/2;return m}
function ringPoint(a,scale,y){let r=coast(a)*scale;const x=Math.cos(a)*6.35*r,z=Math.sin(a)*5.28*r;return new T.Vector3(x,scale===.83&&y===.15?ground(x,z):y,z)}
// Shared contour bands; faceted cliffs below a continuous island surface.
const rings=[[.83,-1.18],[.98,-.74],[1.025,-.37],[1,0],[.92,.10],[.83,.15]];
const colors=[0x567d78,0x9caa84,0xdaca9c,0xe8d5a2,0x93b775];const N=72;
function band(a,b,color){let pos=[];for(let i=0;i<N;i++){let p=ringPoint(i*2*Math.PI/N,...a),q=ringPoint((i+1)*2*Math.PI/N,...a),r=ringPoint(i*2*Math.PI/N,...b),s=ringPoint((i+1)*2*Math.PI/N,...b);for(let v of [p,r,q,q,r,s])pos.push(v.x,v.y,v.z)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();const m=mesh(g,color,0,0,0);m.material.side=T.DoubleSide}
for(let i=0;i<rings.length-1;i++)band(rings[i],rings[i+1],colors[i]);
// A triangulated, gently undulating interior with vertex colours; outer band joins exactly.
const top=[],topColors=[],steps=9;
function terrainPoint(a,r){if(r===0)return new T.Vector3(0,ground(0,0),0);return ringPoint(a,r*.83,.15).setY(ground(Math.cos(a)*6.35*coast(a)*r*.83,Math.sin(a)*5.28*coast(a)*r*.83))}
function terrainTri(a,b,c){for(const p of [a,b,c]){top.push(p.x,p.y,p.z);const tint=new T.Color(0x78b45f).lerp(new T.Color(0xb6cb7d),T.MathUtils.clamp((p.y-.14)*2.8+(.5+.5*Math.sin(p.x*.8-p.z*.62))*.15,0,1));topColors.push(tint.r,tint.g,tint.b)}}
for(let ring=0;ring<steps;ring++)for(let i=0;i<N;i++){let a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,r=ring/steps,q=(ring+1)/steps,p=terrainPoint(a,r),m=terrainPoint(b,r),n=terrainPoint(a,q),o=terrainPoint(b,q);if(r===0)terrainTri(p,o,n);else{terrainTri(p,o,n);terrainTri(p,m,o)}}
const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(top,3));tg.setAttribute('color',new T.Float32BufferAttribute(topColors,3));tg.computeVertexNormals();const groundMesh=new T.Mesh(tg,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));world.add(groundMesh);
const rimTufts=new T.InstancedMesh(petal,mat(0x6d9b54),48),sprig=new T.Object3D();
for(let i=0;i<48;i++){const a=i*2*Math.PI/48+.04,pt=ringPoint(a,.855,.11),r=unitRandom(i,3);sprig.position.set(pt.x,.12+r*.025,pt.z);sprig.rotation.set(.22*Math.sin(a),a,.28*Math.cos(a));sprig.scale.set(.055+r*.04,.12+r*.08,.07);sprig.updateMatrix();rimTufts.setMatrixAt(i,sprig.matrix)}world.add(rimTufts);
const waveM=new T.MeshBasicMaterial({color:0xd4f3de,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
for(let j=0;j<3;j++){let pts=[];for(let i=0;i<=N;i++){let p=ringPoint(i*2*Math.PI/N,1.06+j*.07,-.78-j*.005);let q=ringPoint(i*2*Math.PI/N,1.071+j*.07,-.78-j*.005);pts.push(p,q)}let v=[];for(let i=0;i<N;i++){for(let p of [pts[i*2],pts[i*2+1],pts[i*2+2],pts[i*2+1],pts[i*2+3],pts[i*2+2]])v.push(p.x,p.y,p.z)}let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));sea.add(new T.Mesh(g,waveM))}
const shadow=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0x376c73,opacity:.16,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-1.2;shadow.scale.set(6.1,5.05,1);sea.add(shadow);
const gridMaterial=new T.MeshBasicMaterial({color:0xf4f6d2,transparent:true,opacity:.11,depthWrite:false});
const square=geo('square',()=>new T.PlaneGeometry(.94,.94));
function cellHeight(x,z){return Math.max(...[-.48,0,.48].flatMap(dx=>[-.48,0,.48].map(dz=>ground(x+dx,z+dz))))+.018}
const gridBatch=new T.InstancedMesh(square,gridMaterial,cells.length),tmp=new T.Object3D();tmp.rotation.x=-Math.PI/2;cells.forEach(({x,z},i)=>{tmp.position.set(x,cellHeight(x,z),z);tmp.updateMatrix();gridBatch.setMatrixAt(i,tmp.matrix)});grid.add(gridBatch);
const border=new T.Shape([new T.Vector2(-.48,-.48),new T.Vector2(.48,-.48),new T.Vector2(.48,.48),new T.Vector2(-.48,.48)]);const hole=new T.Path([new T.Vector2(-.40,-.40),new T.Vector2(-.40,.40),new T.Vector2(.40,.40),new T.Vector2(.40,-.40)]);border.holes.push(hole);
const highlight=new T.Mesh(new T.ShapeGeometry(border),new T.MeshBasicMaterial({color:0xffef9f,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}));highlight.rotation.x=-Math.PI/2;highlight.position.y=.19;highlight.visible=false;scene.add(highlight);
let waterLevels=lakeLevels(game.objects),bio=ecology(game.objects);
const ghostMat=new T.MeshBasicMaterial({color:0xffe6a0,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide});
function lakeGeometry(x,z,inset,objects=game.objects){
 const mask=neighbors(objects,x,z,'water').map(v=>v.join(',')).join('|');
 return geo('lake:'+mask+':'+inset,()=>{const pts=waterOutline(objects,x,z,inset).map(([a,b])=>new T.Vector2(a-x,-(b-z)));const shape=new T.Shape(pts);const g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);return g})
}
function makeProp(x,z,tool,parent=props,objects=game.objects){
 const g=new T.Group(),h=ground(x,z);g.position.set(x,h,z);g.userData.cell={x,z};parent.add(g);
 if(tool==='water'){
   const y=(parent===preview?lakeLevels(objects):waterLevels).get(key(x,z))??cellHeight(x,z);
   g.position.y=y;mesh(lakeGeometry(x,z,.018,objects),0xd5ca96,0,-.012,0,1,1,1,g);
   mesh(lakeGeometry(x,z,.085,objects),0x58b5be,0,0,0,1,1,1,g);
   // Subtle highlights, shared shape/material for all cells.
   flatDisc(0xb0e9d4,0.13,.006,-.16,.18,.036,g);
   return g;
 }
 flatDisc(0x67954c,0,.009,0,.35,.29,g);

 if(tool==='tree'){
   const v=unitRandom(x,z),growth=.78+v*.24+(bio.forestCells.includes(key(x,z))?.20:0);g.scale.setScalar(growth);
   g.rotation.y=v*6.28;
   mesh(cyl,0x9b7047,0,.44,0,1,.85,1,g);
   mesh(sphere,0x508e57,0,1.02,0,.48,.55,.46,g);
   mesh(sphere,0x74a960,-.23,1.20,.06,.35,.38,.36,g);
   mesh(sphere,0x92bd69,.2,1.42,-.08,.32,.4,.31,g);
   mesh(sphere,0x649d5b,.24,1.08,.15,.31,.31,.32,g);
   for(const [dx,dz] of neighbors(objects,x,z,'tree')){ // a small understory joins adjacent trees, not new occupiers
     mesh(sphere,0x74a960,dx*.39,.15,dz*.39,.21,.20,.21,g);
   }
 }else if(tool==='flower'){
   for(let i=0;i<5;i++){let a=i*2.4,r=.22;let px=Math.cos(a)*r,pz=Math.sin(a)*r,y=.18+(i%3)*.07;mesh(cyl,0x608e51,px,y/2,pz,.24,y,.24,g);for(let j=0;j<5;j++){const t=j*2*Math.PI/5;mesh(petal,i%2?0xffc878:0xf5a0a2,px+Math.cos(t)*.064,y,pz+Math.sin(t)*.064,.062,.042,.062,g)}mesh(petal,0xffe38b,px,y+.023,pz,.049,.035,.049,g)}
 }else{let r=mesh(rockGeo,0x9daea4,0,.22,0,.48,.35,.37,g,true);r.rotation.y=.4;mesh(rockGeo,0xc8c9af,.29,.12,.17,.21,.17,.19,g,true)}
 return g;
}
function refreshGrid(){cells.forEach(({x,z},i)=>{tmp.position.set(x,cellHeight(x,z),z);tmp.scale.setScalar(game.objects.get(key(x,z))==='water'?0:1);tmp.updateMatrix();gridBatch.setMatrixAt(i,tmp.matrix)});gridBatch.instanceMatrix.needsUpdate=true}
function rebuild(){refreshGrid();bio=ecology(game.objects);wildlife.clear();const wildlifeWater=lakeLevels(game.objects);for(const a of bio.animals){const [x,z]=a.cell.split(',').map(Number),h=ground(x,z);if(a.kind==='bird'){mesh(petal,0xf3e0bb,x+.19,h+1.85,z,.16,.12,.12,wildlife);mesh(petal,0x396c6c,x+.08,h+1.9,z,.19,.05,.10,wildlife);mesh(petal,0x396c6c,x+.32,h+1.9,z,.19,.05,.10,wildlife)}else if(a.kind==='butterfly'){mesh(petal,0xffdb7f,x-.12,h+.65,z,.12,.08,.045,wildlife);mesh(petal,0xffa36c,x+.12,h+.65,z,.12,.08,.045,wildlife)}else{const y=wildlifeWater.get(a.cell)??h;mesh(petal,0x548e42,x+.29,y+.08,z,.14,.10,.10,wildlife);mesh(petal,0xe8f3a8,x+.26,y+.16,z,.045,.045,.04,wildlife);mesh(petal,0xe8f3a8,x+.36,y+.16,z,.045,.045,.04,wildlife)}}
 for(const m of props.children){if(m.isInstancedMesh)m.dispose()}
 props.clear();waterLevels=lakeLevels(game.objects);for(const [k,t] of game.objects){let [x,z]=k.split(',').map(Number);makeProp(x,z,t)}
 props.updateMatrixWorld(true);
 const batches=new Map();
 for(const group of props.children){group.traverse(m=>{if(!m.isMesh)return;const id=m.geometry.uuid+m.material.uuid;let b=batches.get(id);if(!b){b={geometry:m.geometry,material:m.material,matrices:[],cellIds:[]};batches.set(id,b)}b.matrices.push(m.matrixWorld.clone());b.cellIds.push(group.userData.cell)})}
 props.clear();
 for(const b of batches.values()){const m=new T.InstancedMesh(b.geometry,b.material,b.matrices.length);b.matrices.forEach((v,i)=>m.setMatrixAt(i,v));m.userData.cellIds=b.cellIds;m.computeBoundingSphere();props.add(m)}
}
rebuild();
// Renderer-independent input/state, and orthographic projection for the fallback.
let renderer=null,ctx=null,canvas=null,mode='',quality='high',tool='tree',selected=null,pending=null,zoom=1,yaw=.58,pitch=.76,panX=0,panY=0,W=1,H=1,base=12,dirty=true,frames=0,last=0,fps=0,raf=0;
const query=new URLSearchParams(location.search),benchmark=query.has('bench'),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.15);
function fallback(reason){pointers.clear();lastPinch=null;if(renderer){renderer.dispose();renderer=null}view.replaceChildren();canvas=document.createElement('canvas');ctx=canvas.getContext('2d');view.append(canvas);mode='2.5D';$('#mode').textContent='2.5D';$('#quality').textContent='2.5D 模式';$('#quality').disabled=true;bind();resize();notify(reason)}
function init(){if(query.has('fallback'))return fallback('2.5D 相容模式 · 建造功能不變');try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;canvas=renderer.domElement;view.append(canvas);mode='WebGL';$('#mode').textContent='3D · WebGL';canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('3D 中斷，已切換至 2.5D')},{once:true});bind();resize()}catch(e){console.warn('WebGL unavailable:',e);fallback('裝置不支援 3D，已切換至 2.5D')}}
function recamera(){panX=T.MathUtils.clamp(panX,-W*.65,W*.65);panY=T.MathUtils.clamp(panY,-H*.65,H*.65);const aspect=W/H;let vertical=base/zoom;camera.left=-vertical*aspect/2;camera.right=vertical*aspect/2;camera.top=vertical/2;camera.bottom=-vertical/2;camera.position.set(Math.sin(yaw)*Math.cos(pitch)*20,Math.sin(pitch)*20,Math.cos(yaw)*Math.cos(pitch)*20);camera.lookAt(0,0,0);camera.updateMatrixWorld();const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);camera.position.addScaledVector(right,-panX*vertical/H).addScaledVector(up,panY*vertical/H);camera.updateMatrixWorld();camera.updateProjectionMatrix();dirty=true}
function resize(){W=view.clientWidth;H=view.clientHeight;base=Math.max(13.6,14.4*H/W);if(H<520&&W>H)base=12.9;const ratio=Math.min(devicePixelRatio||1,quality==='high'?1.5:.85);if(renderer){renderer.setPixelRatio(ratio);renderer.setSize(W,H,false)}else if(canvas){canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);ctx.setTransform(ratio,0,0,ratio,0,0)}recamera()}
function project(x,y,z){let v=new T.Vector3(x,y,z).project(camera);return [(v.x+1)*W/2,(1-v.y)*H/2,v.z]}
function poly(points,color){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill()}
function contour(scale,y){return Array.from({length:96},(_,i)=>{let p=ringPoint(i*2*Math.PI/96,scale,y);return project(p.x,p.y,p.z)})}
function ellipse(p,rx,ry,color){ctx.beginPath();ctx.ellipse(p[0],p[1],Math.max(1,rx),Math.max(1,ry),0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function render2d(){ctx.clearRect(0,0,W,H);poly(contour(1.16,-.78),'#a4d8d0');poly(contour(1.09,-.73),'#c2e6da');poly(contour(.96,-.92),'#819f8f');poly(contour(1.02,-.38),'#d4c79e');poly(contour(1,0),'#f0dfb3');poly(contour(.92,.1),'#a3bd75');poly(contour(.83,.15),'#9dbe77');for(let i=0;i<top.length;i+=9){const pts=[];let avg=0;for(let j=0;j<9;j+=3){pts.push(project(top[i+j],top[i+j+1],top[i+j+2]));avg+=top[i+j+1]/3}const tint=Math.round(122+avg*95);poly(pts,'rgb('+tint+','+(Math.round(170+avg*60))+','+Math.round(91+avg*45)+')')}for(const [k,t] of game.objects){if(t!=='water')continue;const [x,z]=k.split(',').map(Number),y=waterLevels.get(k);poly(waterOutline(game.objects,x,z,.018).map(([a,b])=>project(a,y-.012,b)),'#d9d19e');poly(waterOutline(game.objects,x,z,.085).map(([a,b])=>project(a,y,b)),'#67b9bf')}if(tool!=='inspect')for(const {x,z} of cells)if(game.objects.get(key(x,z))!=='water')poly([[-.46,-.46],[.46,-.46],[.46,.46],[-.46,.46]].map(([a,b])=>project(x+a,cellHeight(x,z),z+b)),'#f7f8d444');if(selected){let points=[[-.48,-.48],[.48,-.48],[.48,.48],[-.48,.48]].map(([a,b])=>project(selected.x+a,Math.max(cellHeight(selected.x,selected.z)+.025,waterLevels.get(key(selected.x,selected.z))??0),selected.z+b));ctx.beginPath();points.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.lineWidth=3;ctx.strokeStyle=game.objects.has(key(selected.x,selected.z))?'#f5c49b':'#ffe7a5';ctx.stroke()};const s=H/(base/zoom),items=[...game.objects].filter(([,t])=>t!=='water').map(([k,t])=>{let [x,z]=k.split(',').map(Number);return{x,z,t,p:project(x,ground(x,z),z)}}).sort((a,b)=>b.p[2]-a.p[2]);for(const {x,z,t,p} of items){ellipse(p,.39*s,.20*s,'#7b9e59');if(t==='tree'){let p1=project(x,ground(x,z)+.85,z);ctx.strokeStyle='#92714b';ctx.lineWidth=.16*s;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p1[0],p1[1]);ctx.stroke();ellipse(p1,.48*s,.46*s,'#58965c');ellipse(project(x-.17,ground(x,z)+1.15,z),.35*s,.34*s,'#79ac65');ellipse(project(x+.17,ground(x,z)+1.32,z),.30*s,.33*s,'#a0c87b')}else if(t==='rock'){ellipse(project(x,ground(x,z)+.19,z),.43*s,.30*s,'#95aaa0');ellipse(project(x-.1,ground(x,z)+.26,z),.27*s,.16*s,'#c0cbb7')}else{for(let i=0;i<5;i++){let a=i*2.4;let f=project(x+Math.cos(a)*.22,ground(x,z)+.2,z+Math.sin(a)*.22);ellipse(f,.09*s,.09*s,i%2?'#ffd18d':'#f6a1ad')}}}}
function draw(){if(renderer)renderer.render(scene,camera);else{render2d();const s=H/(base/zoom);for(const a of bio.animals){const [x,z]=a.cell.split(',').map(Number),p=project(x,ground(x,z)+(a.kind==='bird'?1.85:a.kind==='butterfly'?.65:.25),z);ellipse(p,.14*s,.08*s,a.kind==='bird'?'#ede1bd':a.kind==='frog'?'#477c45':'#ffb36f');if(a.kind!=='frog'){ellipse([p[0]-.12*s,p[1]-.02*s],.10*s,.055*s,a.kind==='bird'?'#356b67':'#f7cf73');ellipse([p[0]+.12*s,p[1]-.02*s],.10*s,.055*s,a.kind==='bird'?'#356b67':'#f7cf73')}}}}
function loop(t){raf=0;if(document.hidden)return;if(!last)last=t;frames++;if(t-last>=1000){fps=Math.round(frames*1000/(t-last));$('#fps').textContent=benchmark?(fps+(renderer?' FPS':' RAF/s')):'按需渲染';frames=0;last=t}if(dirty||(renderer&&benchmark)){draw();dirty=false}raf=requestAnimationFrame(loop)}
function notify(s){$('#toast').textContent=s}
const labels={tree:'樹木',flower:'野花',rock:'岩石',water:'湖泊'};
function update(){let n=game.planted,limit=sandbox?5:game.level.sequence.length;$('#count').textContent=n+' / '+limit+' 次建造';$('#bar').style.width=Math.min(100,n/limit*100)+'%';$('#goal').textContent=sandbox?(game.complete?'復育完成':'復育試玩'):(game.finished?'★'.repeat(game.stars)+'☆'.repeat(3-game.stars):'復育中');$('#undo').disabled=n===0;grid.visible=tool!=='inspect';highlight.visible=!!selected;$('#place').hidden=!pending;$('#place').textContent=pending?'確認放置'+labels[tool]:'確認放置';
 if(!sandbox){$('#challengeInfo').hidden=false;$('#chapter').textContent='挑戰 '+(game.index+1)+' / '+CHALLENGES.length;$('#missionTitle').textContent=game.level.name;$('#objective').textContent=objectiveLabels[game.level.objective[0]]+' '+game.objectiveValue+'/'+game.level.objective[1];const forecast=pending?game.preview(pending.x,pending.z,tool):null,shown=forecast?.next||bio;$('#score').textContent='生態 '+bio.score+(forecast?' → '+shown.score:'')+' / '+game.level.target+' 分';$('#breakdown').textContent='基礎 '+shown.base+' · 連通 '+shown.connection+' · 棲地 '+shown.habitat+' · 訪客 '+shown.visitors;$('#queue').textContent=game.finished?(game.complete?'復育成功！仍可復原':'未達棲地目標，可復原重試'):'剩餘：'+game.level.sequence.slice(n).map(t=>labels[t]).join(' › ');$('#levelSelect').value=String(game.index);$('#nextChallenge').hidden=!(game.complete&&game.index<CHALLENGES.length-1);document.querySelectorAll('[data-tool]').forEach(b=>b.disabled=b.dataset.tool!=='inspect'&&b.dataset.tool!==game.nextTool)}
 dirty=true}
function choose(t){if(!sandbox&&t!=='inspect'&&t!==game.nextTool)return;tool=t;selected=null;pending=null;preview.clear();document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)));notify(t==='inspect'?'點選島嶼或物件探索':'點選空白建造格預覽'+labels[t]);update()}
function pick(x,y){
 const r=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1),camera);
 // 3D frontmost visible prop always wins over ground; fallback uses same projected object bounds.
 if(renderer){scene.updateMatrixWorld(true);const hit=ray.intersectObjects(props.children,true)[0];if(hit&&hit.instanceId!==undefined)return hit.object.userData.cellIds[hit.instanceId]}
 else{const s=H/(base/zoom),hits=[...game.objects].filter(([,t])=>t!=='water').map(([k,t])=>{let [x,z]=k.split(',').map(Number),p=project(x,ground(x,z)+(t==='tree'?.9:.15),z);return{x,z,p,t}}).filter(o=>Math.hypot(x-r.left-o.p[0],y-r.top-o.p[1])<s*(o.t==='tree'?.52:.36)).sort((a,b)=>a.p[2]-b.p[2]);if(hits.length)return hits[0]}
 scene.updateMatrixWorld(true);const hit=ray.intersectObject(groundMesh)[0];if(!hit)return null;let a=Math.round(hit.point.x),b=Math.round(hit.point.z);return isCell(a,b)?{x:a,z:b}:null
}
function select(p){selected=p;pending=null;preview.clear();if(p){highlight.position.set(p.x,Math.max(cellHeight(p.x,p.z)+.02,(waterLevels.get(key(p.x,p.z))??0)+.015),p.z);highlight.material.color.set(game.objects.has(key(p.x,p.z))?0xffb294:0xffed99)}update()}
function confirmPlacement(){if(!pending)return;const p=pending;if(!game.place(p.x,p.z,tool)){select(p);notify('無法建造');return}const built=tool;rebuild();select(p);if(!sandbox){choose(game.nextTool||'inspect');notify(game.finished?(game.complete?'復育成功！'+game.stars+' 星':'可復原上一步，改善棲地'):'已放置'+labels[built]+' · '+game.level.tip)}else notify(game.complete?'復育目標完成！繼續打造你的島嶼':'已放置'+labels[tool])}
function tap(x,y){const p=pick(x,y);if(p&&pending&&p.x===pending.x&&p.z===pending.z){confirmPlacement();return}select(p);if(!p){notify('請點選島上的建造區');return}const present=game.objects.get(key(p.x,p.z));if(tool==='inspect'){notify(present?({tree:'樹木 · 森林群落',flower:'野花 · 花草棲地',rock:'岩石 · 島嶼地景',water:'湖泊 · 濕地棲地'}[present]):'空地 · 可進行建造');return}if(present){notify('這一格已有物件，請選擇空地');return}
 pending=p;const objects=new Map(game.objects);objects.set(key(p.x,p.z),tool);const g=makeProp(p.x,p.z,tool,preview,objects);g.traverse(m=>{if(m.isMesh)m.material=ghostMat});const projected=sandbox?null:game.preview(p.x,p.z,tool);notify('預覽'+labels[tool]+(projected?' · +'+projected.delta+' 分':'')+' · 再點同格或按確認');update();
}
$('#place').onclick=confirmPlacement;
let pointers=new Map(),gesture=false,lastPinch=null;
function setZoom(v){zoom=T.MathUtils.clamp(v,.65,1.9);recamera()}
function bind(){canvas.setAttribute('aria-label','可旋轉的生態島嶼');canvas.tabIndex=0;canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.button!==2)return;canvas.setPointerCapture(e.pointerId);if(!pointers.size){gesture=false;lastPinch=null}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,pan:e.shiftKey||e.button===2});if(pointers.size>1)gesture=true});canvas.addEventListener('pointermove',e=>{let p=pointers.get(e.pointerId);if(!p)return;let dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(pointers.size>1){let [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;if(lastPinch){panX+=mx-lastPinch.mx;panY+=my-lastPinch.my;if(lastPinch.d>4)setZoom(zoom*d/lastPinch.d)}lastPinch={d,mx,my};recamera();return}if(Math.hypot(p.x-p.sx,p.y-p.sy)>7)gesture=true;if(gesture){if(p.pan){panX+=dx;panY+=dy}else{yaw-=dx*.009;pitch=T.MathUtils.clamp(pitch+dy*.004,.52,1.28)}recamera()}});function up(e){let p=pointers.get(e.pointerId);if(p&&!gesture&&pointers.size===1&&e.type==='pointerup'&&e.button===0)tap(e.clientX,e.clientY);pointers.delete(e.pointerId);lastPinch=null}canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.001))},{passive:false})}
function home(){yaw=.58;pitch=.76;zoom=1;panX=panY=0;recamera()}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>choose(b.dataset.tool));$('#zoomIn').onclick=()=>setZoom(zoom*1.16);$('#zoomOut').onclick=()=>setZoom(zoom/1.16);$('#home').onclick=home;$('#undo').onclick=()=>{if(game.undo()){rebuild();select(null);if(!sandbox)choose(game.nextTool);notify('已復原上一步')}};$('#quality').onclick=()=>{quality=quality==='high'?'low':'high';$('#quality').textContent=quality==='high'?'高畫質':'低畫質';resize()};const dialog=$('#confirm');$('#reset').onclick=()=>{dialog.showModal();$('#cancelReset').focus()};$('#cancelReset').onclick=()=>dialog.close();$('#doReset').onclick=()=>{game.reset();rebuild();select(null);if(!sandbox)choose(game.nextTool);home();dialog.close();notify('島嶼已重開')};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){choose('inspect');return}if(dialog.open&&(e.key===' '||e.key==='Enter')){e.preventDefault();return}if(e.target instanceof HTMLButtonElement)return;if(e.key==='ArrowLeft'){yaw+=.12;recamera()}if(e.key==='ArrowRight'){yaw-=.12;recamera()}if(e.key==='+'||e.key==='=')setZoom(zoom*1.12);if(e.key==='-')setZoom(zoom/1.12)});
window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0;frames=0}else if(!raf){dirty=true;raf=requestAnimationFrame(loop)}});
if(!sandbox){CHALLENGES.forEach((l,i)=>$('#levelSelect').add(new Option((i+1)+'. '+l.name,String(i))));const load=i=>{game.load(i);rebuild();select(null);choose(game.nextTool);home();notify(game.level.tip)};$('#levelSelect').onchange=e=>load(Number(e.target.value));$('#nextChallenge').onclick=()=>load(game.index+1)}
init();choose(sandbox?'tree':game.nextTool);if(!sandbox)notify(game.level.tip);raf=requestAnimationFrame(loop);
// Small read-only testing surface: no mutation of game state.
window.sproutDebug={snapshot:()=>({mode,quality,tool,selected,pending,waterGroups:groups(game.objects,'water'),forestGroups:groups(game.objects,'tree'),planted:game.planted,challenge:sandbox?null:{index:game.index,stars:game.stars,nextTool:game.nextTool,complete:game.complete,objective:game.objectiveValue},ecology:bio,objects:[...game.objects],fps,zoom,yaw,pitch,panX,panY,drawCalls:renderer?.info.render.calls??null,triangles:renderer?.info.render.triangles??null}),cellScreen:(x,z)=>project(x,ground(x,z),z).slice(0,2)};
