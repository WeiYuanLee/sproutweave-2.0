// Original field-guide miniatures, drawn from simple curves; no external assets.
export function miniature(kind,known,id=''){
 const c=document.createElement('canvas');c.width=128;c.height=92;c.className='speciesArt';c.setAttribute('aria-hidden','true');
 const g=c.getContext('2d'),color=v=>known?(id==='rainnewt'&&['#73995a','#7ea95d','#90b56d'].includes(v)?'#559e9c':id==='amberglow'&&['#8cb899','#e6e5a7'].includes(v)?'#e7a95f':id==='moonheron'&&['#edf3e7','#eaf4eb','#84a3ad'].includes(v)?'#b3b1d9':v):'#758f87';g.translate(64,47);
 function oval(x,y,rx,ry,fill,rot=0){g.beginPath();g.ellipse(x,y,rx,ry,rot,0,2*Math.PI);g.fillStyle=color(fill);g.fill()}
 function line(points,fill,w){g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=color(fill);g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.stroke()}
 function eye(x,y){if(known)oval(x,y,2,2,'#23433e')}
 if(kind==='bird'||kind==='gull'){
  const gull=kind==='gull';oval(0,26,30,6,'#abc4a3');oval(-3,5,25,18,gull?'#edf3e7':'#dbcda2',-.12);oval(-21,8,17,7,gull?'#6b9da6':'#518b83',-.4);oval(11,-10,15,15,gull?'#eaf4eb':'#54967f');oval(23,-8,9,4,'#d0ad6c');oval(-4,5,17,10,gull?'#84a3ad':'#719f86',-.35);eye(16,-14);line([[-6,18],[-6,25]],'#9b7952',3);line([[7,18],[7,25]],'#9b7952',3)
 }else if(kind==='butterfly'||kind==='moth'){
  const moth=kind==='moth';for(const side of [-1,1]){oval(side*19,-8,19,21,moth?'#8cb899':'#e9b471',side*.4);oval(side*18,15,16,12,moth?'#e6e5a7':'#e69a83',-side*.35);if(known){oval(side*20,-10,5,7,moth?'#f1eec3':'#f4dc9b',side*.4);oval(side*18,16,4,4,'#a8775f')}}oval(0,0,4,27,'#496f55');line([[0,-23],[-9,-31]],'#496f55',2);line([[0,-23],[9,-31]],'#496f55',2)
 }else if(kind==='frog'){
  oval(0,27,34,6,'#abc4a3');oval(-22,16,14,10,'#73995a');oval(22,16,14,10,'#73995a');oval(0,9,28,22,'#7ea95d');oval(0,18,19,9,'#c7d79a');oval(-14,-12,12,12,'#90b56d');oval(14,-12,12,12,'#90b56d');eye(-14,-13);eye(14,-13)
 }else{
  oval(0,29,34,5,'#abc4a3');oval(-7,8,27,15,'#b58e69');for(const x of [-22,-2,12])line([[x,14],[x,29]],'#87694d',5);oval(17,-6,14,19,'#c6a47c',-.3);oval(9,-25,6,13,'#8ea66b',-.5);oval(24,-25,6,13,'#8ea66b',.4);oval(25,-3,8,6,'#e1c6a0');eye(21,-11)
 }
 return c
}
