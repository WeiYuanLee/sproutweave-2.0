import * as T from 'three';
import './style.css';
import {Island,cells,isCell,key} from './rules.js';
const $=s=>document.querySelector(s),view=$('#view'),game=new Island();
const scene=new T.Scene(),camera=new T.OrthographicCamera(-10,10,10,-10,.1,100);
const world=new T.Group(),props=new T.Group(),grid=new T.Group(),sea=new T.Group();scene.add(world,props,grid,sea);
scene.add(new T.HemisphereLight(0xfff8d8,0x588e82,1.75));
const sun=new T.DirectionalLight(0xffefd2,2.0);sun.position.set(-6,12,7);scene.add(sun);
const fill=new T.DirectionalLight(0xb7e9ff,.4);fill.position.set(4,4,-6);scene.add(fill);
const materials=new Map(),geometries=new Map();
const mat=(color,flat=false)=>{const k=color+':'+flat;if(!materials.has(k))materials.set(k,new T.MeshStandardMaterial({color,roughness:.93,flatShading:flat}));return materials.get(k)};
const geo=(k,fn)=>{if(!geometries.has(k))geometries.set(k,fn());return geometries.get(k)};
function mesh(g,c,x,y,z,sx=1,sy=1,sz=1,parent=world,flat=false){const m=new T.Mesh(g,mat(c,flat));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m}
const sphere=geo('sphere',()=>new T.SphereGeometry(1,12,8)),petal=geo('petal',()=>new T.SphereGeometry(1,8,4)),rockGeo=geo('rock',()=>new T.IcosahedronGeometry(1,0)),cyl=geo('trunk',()=>new T.CylinderGeometry(.12,.18,1,8)),disk=geo('disk',()=>new T.CircleGeometry(1,32));
function flatDisc(color,x,y,z,sx,sz,parent=world){let m=mesh(disk,color,x,y,z,sx,sz,1,parent);m.rotation.x=-Math.PI/2;return m}
function coast(a){return 1+.045*Math.sin(3*a+.5)+.035*Math.cos(5*a-1)+.018*Math.sin(9*a)}
function ringPoint(a,scale,y){let r=coast(a)*scale;return new T.Vector3(Math.cos(a)*6.15*r,y,Math.sin(a)*5.15*r)}
// Shared contour bands; faceted cliffs below a continuous island surface.
const rings=[[.83,-1.18],[.98,-.74],[1.025,-.37],[1,0],[.92,.10],[.83,.15]];
const colors=[0x688d86,0x9ca58c,0xe2cfa2,0xf1dda8,0x9fc36a];const N=96;
function band(a,b,color){let pos=[];for(let i=0;i<N;i++){let p=ringPoint(i*2*Math.PI/N,...a),q=ringPoint((i+1)*2*Math.PI/N,...a),r=ringPoint(i*2*Math.PI/N,...b),s=ringPoint((i+1)*2*Math.PI/N,...b);for(let v of [p,r,q,q,r,s])pos.push(v.x,v.y,v.z)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();const m=mesh(g,color,0,0,0);m.material.side=T.DoubleSide}
for(let i=0;i<rings.length-1;i++)band(rings[i],rings[i+1],colors[i]);
let top=[];for(let i=0;i<N;i++){let a=ringPoint(i*2*Math.PI/N,.83,.15),b=ringPoint((i+1)*2*Math.PI/N,.83,.15);top.push(0,.15,0,b.x,b.y,b.z,a.x,a.y,a.z)}let tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(top,3));tg.computeVertexNormals();mesh(tg,0x84bc63,0,0,0);
const waveM=new T.MeshBasicMaterial({color:0xd4f3de,transparent:true,opacity:.4,depthWrite:false,side:T.DoubleSide});
for(let j=0;j<3;j++){let pts=[];for(let i=0;i<=N;i++){let p=ringPoint(i*2*Math.PI/N,1.06+j*.07,-.78-j*.005);let q=ringPoint(i*2*Math.PI/N,1.074+j*.07,-.78-j*.005);pts.push(p,q)}let v=[];for(let i=0;i<N;i++){for(let p of [pts[i*2],pts[i*2+1],pts[i*2+2],pts[i*2+1],pts[i*2+3],pts[i*2+2]])v.push(p.x,p.y,p.z)}let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));sea.add(new T.Mesh(g,waveM))}
const shadow=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0x376c73,opacity:.16,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-1.2;shadow.scale.set(6.1,5.05,1);sea.add(shadow);
const gridMaterial=new T.MeshBasicMaterial({color:0xf4f6d2,transparent:true,opacity:.13,depthWrite:false});
const square=geo('square',()=>new T.PlaneGeometry(.94,.94));
const gridBatch=new T.InstancedMesh(square,gridMaterial,cells.length),tmp=new T.Object3D();tmp.rotation.x=-Math.PI/2;cells.forEach(({x,z},i)=>{tmp.position.set(x,.163,z);tmp.updateMatrix();gridBatch.setMatrixAt(i,tmp.matrix)});grid.add(gridBatch);
const highlight=new T.Mesh(new T.PlaneGeometry(.96,.96),new T.MeshBasicMaterial({color:0xffef9f,transparent:true,opacity:.78,depthWrite:false}));highlight.rotation.x=-Math.PI/2;highlight.position.y=.19;highlight.visible=false;scene.add(highlight);
function makeProp(x,z,tool){
 const g=new T.Group();g.position.set(x,.15,z);g.userData.cell={x,z};props.add(g);
 flatDisc(0x719853,0,.007,0,.37,.33,g);
 if(tool==='tree'){
   mesh(cyl,0x9b7047,0,.44,0,1,.85,1,g);
   mesh(sphere,0x508e57,0,1.02,0,.48,.55,.46,g);
   mesh(sphere,0x74a960,-.23,1.20,.06,.35,.38,.36,g);
   mesh(sphere,0x92bd69,.2,1.42,-.08,.32,.4,.31,g);
   mesh(sphere,0x649d5b,.24,1.08,.15,.31,.31,.32,g);
 }else if(tool==='flower'){
   for(let i=0;i<5;i++){let a=i*2.4,r=.22;let px=Math.cos(a)*r,pz=Math.sin(a)*r,y=.18+(i%3)*.07;mesh(cyl,0x608e51,px,y/2,pz,.24,y,.24,g);for(let j=0;j<5;j++){const t=j*2*Math.PI/5;mesh(petal,i%2?0xffc878:0xf5a0a2,px+Math.cos(t)*.064,y,pz+Math.sin(t)*.064,.062,.042,.062,g)}mesh(petal,0xffe38b,px,y+.023,pz,.049,.035,.049,g)}
 }else{let r=mesh(rockGeo,0x9daea4,0,.22,0,.48,.35,.37,g,true);r.rotation.y=.4;mesh(rockGeo,0xc8c9af,.29,.12,.17,.21,.17,.19,g,true)}
}
function rebuild(){
 for(const m of props.children){if(m.isInstancedMesh)m.dispose()}
 props.clear();for(const [k,t] of game.objects){let [x,z]=k.split(',').map(Number);makeProp(x,z,t)}
 props.updateMatrixWorld(true);
 const batches=new Map();
 for(const group of props.children){group.traverse(m=>{if(!m.isMesh)return;const id=m.geometry.uuid+m.material.uuid;let b=batches.get(id);if(!b){b={geometry:m.geometry,material:m.material,matrices:[],cellIds:[]};batches.set(id,b)}b.matrices.push(m.matrixWorld.clone());b.cellIds.push(group.userData.cell)})}
 props.clear();
 for(const b of batches.values()){const m=new T.InstancedMesh(b.geometry,b.material,b.matrices.length);b.matrices.forEach((v,i)=>m.setMatrixAt(i,v));m.userData.cellIds=b.cellIds;m.computeBoundingSphere();props.add(m)}
}
rebuild();
// Renderer-independent input/state, and orthographic projection for the fallback.
let renderer=null,ctx=null,canvas=null,mode='',quality='high',tool='tree',selected=null,zoom=1,yaw=.58,pitch=.76,panX=0,panY=0,W=1,H=1,base=12,dirty=true,frames=0,last=0,fps=0,raf=0;
const query=new URLSearchParams(location.search),benchmark=query.has('bench'),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.15);
function fallback(reason){pointers.clear();lastPinch=null;if(renderer){renderer.dispose();renderer=null}view.replaceChildren();canvas=document.createElement('canvas');ctx=canvas.getContext('2d');view.append(canvas);mode='2.5D';$('#mode').textContent='2.5D';$('#quality').textContent='2.5D 模式';$('#quality').disabled=true;bind();resize();notify(reason)}
function init(){if(query.has('fallback'))return fallback('2.5D 相容模式 · 建造功能不變');try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;canvas=renderer.domElement;view.append(canvas);mode='WebGL';$('#mode').textContent='3D · WebGL';canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('3D 中斷，已切換至 2.5D')},{once:true});bind();resize()}catch(e){console.warn('WebGL unavailable:',e);fallback('裝置不支援 3D，已切換至 2.5D')}}
function recamera(){panX=T.MathUtils.clamp(panX,-W*.65,W*.65);panY=T.MathUtils.clamp(panY,-H*.65,H*.65);const aspect=W/H;let vertical=base/zoom;camera.left=-vertical*aspect/2;camera.right=vertical*aspect/2;camera.top=vertical/2;camera.bottom=-vertical/2;camera.position.set(Math.sin(yaw)*Math.cos(pitch)*20,Math.sin(pitch)*20,Math.cos(yaw)*Math.cos(pitch)*20);camera.lookAt(0,0,0);camera.updateMatrixWorld();const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);camera.position.addScaledVector(right,-panX*vertical/H).addScaledVector(up,panY*vertical/H);camera.updateMatrixWorld();camera.updateProjectionMatrix();dirty=true}
function resize(){W=view.clientWidth;H=view.clientHeight;base=Math.max(13.6,14.4*H/W);if(H<520&&W>H)base=12.9;const ratio=Math.min(devicePixelRatio||1,quality==='high'?1.5:.85);if(renderer){renderer.setPixelRatio(ratio);renderer.setSize(W,H,false)}else if(canvas){canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);ctx.setTransform(ratio,0,0,ratio,0,0)}recamera()}
function project(x,y,z){let v=new T.Vector3(x,y,z).project(camera);return [(v.x+1)*W/2,(1-v.y)*H/2,v.z]}
function poly(points,color){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill()}
function contour(scale,y){return Array.from({length:96},(_,i)=>{let p=ringPoint(i*2*Math.PI/96,scale,y);return project(p.x,p.y,p.z)})}
function ellipse(p,rx,ry,color){ctx.beginPath();ctx.ellipse(p[0],p[1],Math.max(1,rx),Math.max(1,ry),0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function render2d(){ctx.clearRect(0,0,W,H);poly(contour(1.16,-.78),'#a4d8d0');poly(contour(1.09,-.73),'#c2e6da');poly(contour(.96,-.92),'#819f8f');poly(contour(1.02,-.38),'#d4c79e');poly(contour(1,0),'#f0dfb3');poly(contour(.92,.1),'#a3bd75');poly(contour(.83,.15),'#b1ce80');if(tool!=='inspect')for(const {x,z} of cells)poly([[-.46,-.46],[.46,-.46],[.46,.46],[-.46,.46]].map(([a,b])=>project(x+a,.17,z+b)),'#f7f8d444');if(selected)poly([[-.48,-.48],[.48,-.48],[.48,.48],[-.48,.48]].map(([a,b])=>project(selected.x+a,.19,selected.z+b)),game.objects.has(key(selected.x,selected.z))?'#e9a18c':'#ffe7a5');const s=H/(base/zoom),items=[...game.objects].map(([k,t])=>{let [x,z]=k.split(',').map(Number);return{x,z,t,p:project(x,.15,z)}}).sort((a,b)=>b.p[2]-a.p[2]);for(const {x,z,t,p} of items){ellipse(p,.39*s,.20*s,'#7b9e59');if(t==='tree'){let p1=project(x,1,z);ctx.strokeStyle='#92714b';ctx.lineWidth=.16*s;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p1[0],p1[1]);ctx.stroke();ellipse(p1,.48*s,.46*s,'#58965c');ellipse(project(x-.17,1.3,z),.35*s,.34*s,'#79ac65');ellipse(project(x+.17,1.47,z),.30*s,.33*s,'#a0c87b')}else if(t==='rock'){ellipse(project(x,.34,z),.43*s,.30*s,'#95aaa0');ellipse(project(x-.1,.41,z),.27*s,.16*s,'#c0cbb7')}else{for(let i=0;i<5;i++){let a=i*2.4;let f=project(x+Math.cos(a)*.22,.35,z+Math.sin(a)*.22);ellipse(f,.09*s,.09*s,i%2?'#ffd18d':'#f6a1ad')}}}}
function draw(){if(renderer)renderer.render(scene,camera);else render2d()}
function loop(t){raf=0;if(document.hidden)return;if(!last)last=t;frames++;if(t-last>=1000){fps=Math.round(frames*1000/(t-last));$('#fps').textContent=benchmark?(fps+(renderer?' FPS':' RAF/s')):'按需渲染';frames=0;last=t}if(dirty||(renderer&&benchmark)){draw();dirty=false}raf=requestAnimationFrame(loop)}
function notify(s){$('#toast').textContent=s}
function update(){let n=game.planted;$('#count').textContent=n+' / 5 次建造';$('#bar').style.width=Math.min(100,n/5*100)+'%';$('#goal').textContent=game.complete?'復育完成':'復育試玩';$('#undo').disabled=n===0;grid.visible=tool!=='inspect';highlight.visible=!!selected;dirty=true}
function choose(t){tool=t;selected=null;document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)));notify(t==='inspect'?'點選島嶼或物件探索':'點選空白建造格放置'+({tree:'樹木',flower:'野花',rock:'岩石'}[t]));update()}
function pick(x,y){
 const r=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1),camera);
 // 3D frontmost visible prop always wins over ground; fallback uses same projected object bounds.
 if(renderer){scene.updateMatrixWorld(true);const hit=ray.intersectObjects(props.children,true)[0];if(hit&&hit.instanceId!==undefined)return hit.object.userData.cellIds[hit.instanceId]}
 else{const s=H/(base/zoom),hits=[...game.objects].map(([k,t])=>{let [x,z]=k.split(',').map(Number),p=project(x,t==='tree'?1.05:.3,z);return{x,z,p,t}}).filter(o=>Math.hypot(x-r.left-o.p[0],y-r.top-o.p[1])<s*(o.t==='tree'?.52:.36)).sort((a,b)=>a.p[2]-b.p[2]);if(hits.length)return hits[0]}
 let p=new T.Vector3();if(!ray.ray.intersectPlane(plane,p))return null;let a=Math.round(p.x),b=Math.round(p.z);return isCell(a,b)?{x:a,z:b}:null
}
function select(p){selected=p;if(p){highlight.position.set(p.x,.19,p.z);highlight.material.color.set(game.objects.has(key(p.x,p.z))?0xffb294:0xffed99)}update()}
function tap(x,y){const p=pick(x,y);select(p);if(!p){notify('請點選島上的建造區');return}const present=game.objects.get(key(p.x,p.z));if(tool==='inspect'){notify(present?({tree:'樹木 · 初生森林',flower:'野花 · 花草棲地',rock:'岩石 · 島嶼地景'}[present]):'空地 · 可進行建造');return}if(!game.place(p.x,p.z,tool)){notify('這一格已有物件，請選擇空地');return}rebuild();select(p);notify(game.complete?'復育目標完成！繼續打造你的島嶼':'已放置'+({tree:'樹木',flower:'野花',rock:'岩石'}[tool]));}
let pointers=new Map(),gesture=false,lastPinch=null;
function setZoom(v){zoom=T.MathUtils.clamp(v,.65,1.9);recamera()}
function bind(){canvas.setAttribute('aria-label','可旋轉的生態島嶼');canvas.tabIndex=0;canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.button!==2)return;canvas.setPointerCapture(e.pointerId);if(!pointers.size){gesture=false;lastPinch=null}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,pan:e.shiftKey||e.button===2});if(pointers.size>1)gesture=true});canvas.addEventListener('pointermove',e=>{let p=pointers.get(e.pointerId);if(!p)return;let dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(pointers.size>1){let [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;if(lastPinch){panX+=mx-lastPinch.mx;panY+=my-lastPinch.my;if(lastPinch.d>4)setZoom(zoom*d/lastPinch.d)}lastPinch={d,mx,my};recamera();return}if(Math.hypot(p.x-p.sx,p.y-p.sy)>7)gesture=true;if(gesture){if(p.pan){panX+=dx;panY+=dy}else{yaw-=dx*.009;pitch=T.MathUtils.clamp(pitch+dy*.004,.52,1.28)}recamera()}});function up(e){let p=pointers.get(e.pointerId);if(p&&!gesture&&pointers.size===1&&e.type==='pointerup'&&e.button===0)tap(e.clientX,e.clientY);pointers.delete(e.pointerId);lastPinch=null}canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.001))},{passive:false})}
function home(){yaw=.58;pitch=.76;zoom=1;panX=panY=0;recamera()}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>choose(b.dataset.tool));$('#zoomIn').onclick=()=>setZoom(zoom*1.16);$('#zoomOut').onclick=()=>setZoom(zoom/1.16);$('#home').onclick=home;$('#undo').onclick=()=>{if(game.undo()){rebuild();select(null);notify('已復原上一步')}};$('#quality').onclick=()=>{quality=quality==='high'?'low':'high';$('#quality').textContent=quality==='high'?'高畫質':'低畫質';resize()};const dialog=$('#confirm');$('#reset').onclick=()=>{dialog.showModal();$('#cancelReset').focus()};$('#cancelReset').onclick=()=>dialog.close();$('#doReset').onclick=()=>{game.reset();rebuild();select(null);home();dialog.close();notify('島嶼已重開')};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){choose('inspect');return}if(dialog.open&&(e.key===' '||e.key==='Enter')){e.preventDefault();return}if(e.target instanceof HTMLButtonElement)return;if(e.key==='ArrowLeft'){yaw+=.12;recamera()}if(e.key==='ArrowRight'){yaw-=.12;recamera()}if(e.key==='+'||e.key==='=')setZoom(zoom*1.12);if(e.key==='-')setZoom(zoom/1.12)});
window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0;frames=0}else if(!raf){dirty=true;raf=requestAnimationFrame(loop)}});
init();choose('tree');raf=requestAnimationFrame(loop);
// Small read-only testing surface: no mutation of game state.
window.sproutDebug={snapshot:()=>({mode,quality,tool,selected,planted:game.planted,objects:[...game.objects],fps,zoom,yaw,pitch,panX,panY,drawCalls:renderer?.info.render.calls??null,triangles:renderer?.info.render.triangles??null}),cellScreen:(x,z)=>project(x,.15,z).slice(0,2)};
