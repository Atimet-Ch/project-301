import {map,tiles,cell,open,walkable,spawnPoints,pathfind} from './maps/mine-01.js';
import {Mining,config} from './systems/mining.js';
import {move,distance} from './systems/movement.js';
const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
const images={};
const paths={
 'player-idle':'characters/idle/idle_front.png', 'player-back':'characters/idle/idle_back.png',
 'rock':'rocks/rock_plain.png','rock-cracked':'rocks/rock_cracked.png',
 'cart-empty':'carts/cart_empty.png','cart-full':'carts/cart_blue.png',
 'spark':'effects/impact.png','lantern':'tools/lantern.png','bag':'items/bag.png',
 'logs':'items/logs_01.png','coal':'ores/coal.png','copper':'ores/copper.png','iron':'ores/silver.png','crystal':'ores/crystal_blue.png',
 ...Object.fromEntries(Array.from({length:5},(_,i)=>[`walk-${i}`,`characters/walk/walk_0${i+1}.png`])),
 ...Object.fromEntries(Array.from({length:6},(_,i)=>[`mine-${i}`,`characters/mine/mine_0${i+1}.png`]))
};
for(const [name,path] of Object.entries(paths)){const i=new Image();i.src=`./assets/${path}`;i.onerror=()=>console.error('Missing asset:',path);images[name]=i}
const cart={x:0,y:0};const mining=new Mining(),p={...map.spawn,face:1,walking:false,dir:"down"},cam={x:0,y:0},keys=new Set();let nodes=[],route=[],cartRoute=[],cartPlan=0,target=null,selected=null,collectPending=false,last=performance.now(),message='';
const types=[['Coal','coal'],['Copper','copper'],['Silver','iron'],['Crystal','crystal']];
function roll(n){const k=types[Math.floor(Math.random()*types.length)];n.name=k[0];n.asset=k[1];n.hp=config.nodeCapacity;}
function reset(){mining.reset();Object.assign(p,map.spawn,{face:1,walking:false,dir:'down'});const spots=spawnPoints();for(let i=spots.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[spots[i],spots[j]]=[spots[j],spots[i]];}nodes=[];for(const spot of spots){if(nodes.length>=18)break;if(nodes.some(n=>distance(n,spot)<150))continue;const n={...spot,id:nodes.length+1,respawn:0};roll(n);nodes.push(n)}cart.x=p.x-60;cart.y=p.y;target=selected=null;route=[];cartRoute=[];cartPlan=0;collectPending=false;keys.clear();message='เดินไปใกล้สายแร่บนผนังแล้วกด E';camera(true)}
function camera(snap=false){const x=Math.max(0,Math.min(map.width-W,p.x-W/2)),y=Math.max(0,Math.min(map.height-H,p.y-H/2));cam.x=snap?x:cam.x+(x-cam.x)*.15;cam.y=snap?y:cam.y+(y-cam.y)*.15}
function nearest(){return nodes.filter(n=>n.hp&&distance(p,n.stand)<55&&walkable((p.x+n.stand.x)/2,(p.y+n.stand.y)/2)).sort((a,b)=>distance(p,a.stand)-distance(p,b.stand))[0]}
function stop(){if(mining.active)mining.stop('ยกเลิกการขุดรอบปัจจุบัน — แร่ที่ได้แล้วไม่หาย');target=selected=null;route=[];collectPending=false}
function inCollect(point=p){const c=map.collect;return Math.hypot((point.x-c.x)/c.r,(point.y-c.y)/(c.r*.65))<=1}
function deliver(){stop();mining.notice='';const n=mining.collect();message=mining.notice;mining.notice='';return n}
function collect(){if(!mining.load){message='ไม่มีแร่ในรถเข็น';return}if(mining.stored>=config.warehouse){message='คลังเต็ม — แร่ยังอยู่ในรถเข็น';return}if(inCollect())return deliver();stop();message='กำลังเดินไปส่งแร่ที่คลัง';collectPending=true;target={x:map.collect.x,y:map.collect.y};route=pathfind(p,target);}
function interact(){if(inCollect()){collect();return}if(mining.active)return;const n=nearest();if(n){p.face=n.dx<0?-1:n.dx>0?1:p.face;target=selected=null;route=[];if(!mining.begin(n,performance.now()))message=mining.dur?'รถเข็นเต็ม — ไปจุด Collect':'อุปกรณ์หมดความทนทาน';}else message='เดินเข้าใกล้ก้อนแร่หรือจุด Collect ก่อน'}
function hit(){mining.hit(performance.now())}
function drawImage(name,x,y,h,flip=1,filter='none'){
 const i=images[name];if(!i?.complete||!i.naturalWidth)return;
 const pad=6, sw=i.naturalWidth-pad*2,sh=i.naturalHeight-pad*2;
 const actor=/^(player|walk|mine)-/.test(name); const scale=actor?h/155:h/sh;
 const w=sw*scale,hh=sh*scale;
 // Mining poses include a pickaxe and debris on the right: align the body, not the entire sprite.
 const anchors=[.39,.48,.59,.38,.38,.39];
 const anchor=name.startsWith('mine-')?anchors[Number(name.slice(5))]:.5;
 ctx.save();ctx.translate(x,y);ctx.scale(flip,1);ctx.filter=filter;
 ctx.drawImage(i,pad,pad,sw,sh,-w*anchor,-hh,w,hh);ctx.restore();
}
function shadow(x,y,rx,ry){ctx.fillStyle='#33271e38';ctx.beginPath();ctx.ellipse(x,y-3,rx*.65,Math.max(2,ry*.25),0,0,Math.PI*2);ctx.fill()}
function text(t,x,y,color='#ffe6b7',size=17){ctx.font=`600 ${size}px system-ui`;ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#201c24';ctx.strokeText(t,x,y);ctx.fillStyle=color;ctx.fillText(t,x,y)}
function polygon(points,fill,stroke){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke()}}
function wall(x,y,i){const h=125+(i*31%45);shadow(x,y,75,18);drawImage('rock',x,y,h,1,'brightness(.68) saturate(.75)');}
function rail(x,y1,y2){ctx.strokeStyle='#735940';ctx.lineWidth=8;for(let y=y1;y<y2;y+=32){ctx.beginPath();ctx.moveTo(x-28,y);ctx.lineTo(x+28,y);ctx.stroke()}for(const dx of [-19,19]){ctx.strokeStyle='#b1a59a';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+dx,y1);ctx.lineTo(x+dx,y2);ctx.stroke()}}
function lamp(x,y){const g=ctx.createRadialGradient(x,y-20,5,x,y-20,105);g.addColorStop(0,'#ffcb7840');g.addColorStop(1,'#ffcb7800');ctx.fillStyle=g;ctx.fillRect(x-105,y-125,210,210);shadow(x,y,16,6);drawImage('lantern',x,y,54)}
// Cached full-map floor, no repeating baked-in rocks or rails.
const ground=document.createElement('canvas');ground.width=map.width;ground.height=map.height;
const gc=ground.getContext('2d');let seed=713;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
gc.fillStyle='#8b735b';gc.fillRect(0,0,ground.width,ground.height);
for(let i=0;i<34000;i++){const x=rand()*ground.width,y=rand()*ground.height,r=1+rand()*12;gc.fillStyle=rand()<.5?'#c5a78318':'#3d30231a';gc.beginPath();gc.ellipse(x,y,r,r*.45,rand()*Math.PI,0,Math.PI*2);gc.fill()}
for(let i=0;i<65;i++){const x=rand()*ground.width,y=rand()*ground.height,r=100+rand()*230;const g=gc.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rand()<.5?'#d5b58c25':'#40352c24');g.addColorStop(1,'#0000');gc.fillStyle=g;gc.fillRect(x-r,y-r,r*2,r*2)}
// Solid rock and walkable floor share the same tile geometry.
const cave=document.createElement('canvas');cave.width=map.width;cave.height=map.height;const cc=cave.getContext('2d');cc.drawImage(ground,0,0);
for(let r=0;r<tiles.length;r++)for(let c=0;c<tiles[r].length;c++)if(!open(c,r)){
 const x=c*cell,y=r*cell;cc.fillStyle='#39343c';cc.fillRect(x,y,cell,cell);
 if([[-1,0],[1,0],[0,-1],[0,1]].some(([dx,dy])=>open(c+dx,r+dy))){
  const g=cc.createLinearGradient(x,y,x,y+cell);g.addColorStop(0,'#77706c');g.addColorStop(1,'#51464a');cc.fillStyle=g;cc.fillRect(x+2,y+2,cell-4,cell-4);
  for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])if(open(c+dx,r+dy)){
   const bx=x+(dx===1?cell:0),by=y+(dy===1?cell:0);cc.strokeStyle='#242128';cc.lineWidth=5;cc.beginPath();cc.moveTo(bx,by);cc.lineTo(bx+(dy?cell:0),by+(dx?cell:0));cc.stroke();
 }
 cc.strokeStyle='#302b31';cc.lineWidth=2;cc.beginPath();cc.moveTo(x+3,y+cell*.55);cc.lineTo(x+cell*.35,y+cell*.30);cc.lineTo(x+cell*.65,y+cell*.48);cc.lineTo(x+cell-3,y+cell*.22);cc.stroke();
 }
}
function draw(now){ctx.fillStyle='#22232d';ctx.fillRect(0,0,W,H);ctx.save();ctx.translate(-cam.x,-cam.y);ctx.drawImage(cave,0,0);
 const c=map.collect;ctx.fillStyle='#bda17444';ctx.strokeStyle='#e9c989';ctx.lineWidth=3;ctx.setLineDash([10,7]);ctx.beginPath();ctx.ellipse(c.x,c.y,c.r,c.r*.65,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([]);text('COLLECT / WAREHOUSE',c.x,c.y+62);drawImage('bag',c.x-125,c.y-35,58);drawImage('logs',c.x+125,c.y-35,50);
 for(const [x,y] of [[1640,1320],[2040,1320],[440,360],[1160,360],[2200,360],[360,920],[1000,760],[1560,840]])lamp(x,y);
 const objects=[];for(const n of nodes)if(n.hp)objects.push({y:n.stand.y-20,fn:()=>{const x=n.x+n.dx*12,y=n.y+n.dy*12+22;drawImage(n.asset,x,y,61);if(distance(p,n.stand)<55&&walkable((p.x+n.stand.x)/2,(p.y+n.stand.y)/2)&&!mining.active)text('[E] '+n.name+' · '+n.hp,x,y-78,'#ffe3a0',17)}});
 objects.push({y:cart.y,fn:()=>{shadow(cart.x,cart.y,33,9);drawImage(mining.load?'cart-full':'cart-empty',cart.x,cart.y,72)}});
 objects.push({y:p.y,fn:()=>{shadow(p.x,p.y,23,7);const name=mining.phase==='mining'?`mine-${Math.floor((now-mining.start)/135)%6}`:p.walking?`walk-${Math.floor(now/110)%5}`:p.dir==='up'?'player-back':'player-idle';drawImage(name,p.x,p.y,115,p.face)}});
 objects.sort((a,b)=>a.y-b.y).forEach(o=>o.fn());ctx.restore();
 // overview map
 ctx.save();ctx.translate(W-168,14);ctx.fillStyle='#211d20dd';ctx.fillRect(0,0,154,110);for(let r=0;r<20;r++)for(let c=0;c<30;c++)if(open(c,r)){ctx.fillStyle='#987e62';ctx.fillRect(5+c*4.8,5+r*4.8,4.8,4.8)}ctx.fillStyle='#e8ce80';ctx.fillRect(5+map.collect.x/80*4.8-2,5+map.collect.y/80*4.8-2,5,5);ctx.fillStyle='#a6edff';ctx.beginPath();ctx.arc(5+p.x/80*4.8,5+p.y/80*4.8,3,0,Math.PI*2);ctx.fill();ctx.restore();}
function render(){const active=mining.active;$('load').textContent=`${mining.load} / ${config.capacity}`;$('stored').textContent=`${mining.stored} / ${config.warehouse}`;$('dur').textContent=`${mining.dur}%`;$('bonus').textContent=`${Math.round(mining.bonus*100)}%`;$('minigame').hidden=!active;$('hit').disabled=mining.phase!=='timing';$('collect').disabled=false;$('action').textContent=inCollect()?'E — Collect':active?'กำลังขุด':'E — Interact';if(active){const m=$('minigame');m.style.left=`${Math.max(13,Math.min(87,(p.x-cam.x)/W*100))}%`;m.style.top=`${Math.max(25,(p.y-cam.y-135)/H*100)}%`;$('cursor').style.left=`${mining.position}%`;$('progress').style.width=`${mining.progress*100}%`;$('progressText').textContent=`${Math.floor(mining.progress*100)}%`;$('result').textContent=mining.result;$('result').style.color=mining.color}if(mining.notice){message=mining.notice;mining.notice=''}$('message').textContent=message;$('hint').textContent=active?(mining.phase==='timing'?'Space / Click — Timing':'กำลังขุด · ESC ยกเลิก'):inCollect()?'E — Collect':nearest()?'E — Mining':'WASD / Click — Move'}
function follow(actor,steps,dt,speed=260){while(steps.length&&distance(actor,steps[0])<3)steps.shift();if(!steps.length)return false;const t=steps[0],d=distance(actor,t),k=Math.min(d,speed*dt);const nx=actor.x+(t.x-actor.x)/d*k,ny=actor.y+(t.y-actor.y)/d*k;if(walkable(nx,ny)){actor.x=nx;actor.y=ny;return true}return move(actor,t.x-actor.x,t.y-actor.y,dt)}
function frame(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;if(!document.hidden){for(const n of nodes)if(!n.hp&&now>=n.respawn&&distance(p,n.stand)>100)roll(n);
 let dx=+(keys.has('d')||keys.has('arrowright'))-+(keys.has('a')||keys.has('arrowleft')),dy=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));
 const old={...p};if(dx||dy){stop();p.walking=move(p,dx*1000,dy*1000,dt)}else if(route.length){p.walking=follow(p,route,dt);if(!p.walking&&route.length){route=[];message='เดินไปตำแหน่งนั้นไม่ได้'}}else p.walking=false;
 dx=p.x-old.x;dy=p.y-old.y;if(dx)p.face=dx<0?-1:1;if(dx||dy)p.dir=Math.abs(dy)>Math.abs(dx)?(dy<0?'up':'down'):'side';
 if(collectPending&&inCollect())deliver();else if(collectPending&&!route.length){collectPending=false;message='เส้นทางไม่ถึงคลัง'}
 mining.update(now,dt);
 if(distance(p,cart)>75){if(!cartRoute.length||now>=cartPlan){cartRoute=pathfind(cart,{x:p.x,y:p.y});cartPlan=now+800}follow(cart,cartRoute,dt,300)}else cartRoute=[];
 camera();draw(now);render()}requestAnimationFrame(frame)}
canvas.addEventListener('click',e=>{canvas.focus();const b=canvas.getBoundingClientRect(),point={x:(e.clientX-b.left)*W/b.width+cam.x,y:(e.clientY-b.top)*H/b.height+cam.y};if(mining.phase==='timing'){hit();return}if(inCollect(point)){collect();return}stop();const n=nodes.find(n=>n.hp&&distance(point,n)<65);target=n?n.stand:point;if(!walkable(target.x,target.y)){message='เลือกพื้นที่เดินได้';return}route=pathfind(p,target);if(!route.length)message='ไม่พบเส้นทาง';else if(n)message='เดินเข้าหาสายแร่ — กด E เพื่อขุด';});
const codeMap={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ArrowUp:'arrowup',ArrowDown:'arrowdown',ArrowLeft:'arrowleft',ArrowRight:'arrowright'};
window.addEventListener('keydown',e=>{
 if(e.target instanceof HTMLElement && (e.target.matches('input,textarea,select')||e.target.isContentEditable))return;
 const k=codeMap[e.code];
 if(k){e.preventDefault();keys.add(k);return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)hit()}
 else if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact()}
 else if(e.code==='Escape'){e.preventDefault();stop()}
},true);
window.addEventListener('keyup',e=>{const k=codeMap[e.code];if(k)keys.delete(k)},true);
window.addEventListener('blur',()=>{keys.clear();stop()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();stop();message='หยุดขุดเมื่อออกจากแท็บ'}});
for(const b of document.querySelectorAll('[data-move]')){
 const k=b.dataset.move;
 b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k)});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.delete(k));
}
$('action').onclick=()=>{interact();canvas.focus()};$('hit').onclick=()=>{hit();canvas.focus()};$('track').onclick=hit;$('collect').onclick=()=>{collect();canvas.focus()};$('reset').onclick=()=>{reset();canvas.focus()};
reset();canvas.focus();requestAnimationFrame(frame);
