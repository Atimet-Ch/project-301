import {drawGrid} from './systems/world-grid.js';
let gridMode=0;
import {terrain,scenery,waterMotion,buildingLabel} from './systems/outdoor-render.js';
import {placeSurfaceExit,surfaceMap,townMap} from './systems/surface.js';
import {Combat,combatConfig} from './systems/combat.js';
import {describeLoot,monsterLoot} from './systems/monsters/catalog.js';
import {Floors} from './systems/floors.js';
import {cartAssets,MineShaft} from './systems/shaft.js';
import {updateRespawns} from './systems/mining/ores.js';
import {SIGHT,tileVisible,sightContains} from './systems/vision.js';
import {map,tiles,cell,open,walkable,spawnPoints,pathfind,miningStand,generateMap,placeCollect} from './maps/mine-01.js';
import {Mining,config,speedFactor,items} from './systems/mining.js';
import {move,distance} from './systems/movement.js';
import {formatMiningTime,mountMiningClock,mountPickaxePicker,mountTimingTrack} from './ui/mining-controls.js';
import {mountBiomePicker,mountRideStatus,mountShaftPanel} from './ui/shaft-controls.js';
import {drawMonster} from './ui/monster-art.js';
const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
const images={};
const paths={
 ...Object.fromEntries(['mine','inn','smith','gate','auction','bar','tree1','tree2','tree3','tree4','bush1','bush2','flowers','rock','bridge','sign','lamp','fence','grass','dirt','stone','water','wall','fountain','bench','planter','market','reeds','bank','house','house2','house3','house4','house5','supplies','cart','crates'].map(n=>['env-'+n,'outdoor/'+n+'.webp'])),
 'outdoor-mine':'scenes/mine-entrance.webp','outdoor-crystal':'scenes/crystal-decoration.webp',
 'player-idle':'characters/idle/idle_front.png', 'player-back':'characters/idle/idle_back.png',
 'rock':'rocks/rock_plain.png','rock-cracked':'rocks/rock_cracked.png',
 ...Object.fromEntries(cartAssets.map(asset=>[`shaft-${asset}`,`carts/${asset}`])),
 ...Object.fromEntries(Object.values(monsterLoot).map(({itemId,asset})=>[`ore-${itemId}`,asset])),
 'ore-stone':'ores/stone.png','ore-coal':'ores/coal.png','ore-copper':'ores/copper.png','ore-iron':'wall/iron.png','ore-silver':'ores/silver.png','ore-crystal':'ores/crystal_blue.png','spark':'effects/impact.png', 'coal':'wall/coal.png','copper':'wall/copper.png','iron':'wall/iron.png','silver':'wall/silver.png','crystal':'wall/crystal.png', 'lamp-1':'wall/lamp-1.png','lamp-2':'wall/lamp-2.png','lamp-3':'wall/lamp-3.png',
 ...Object.fromEntries(Array.from({length:5},(_,i)=>[`walk-${i}`,`characters/walk/walk_0${i+1}.png`])),
 ...Object.fromEntries(Array.from({length:6},(_,i)=>[`mine-${i}`,`characters/mine/mine_0${i+1}.png`]))
};
for(const [name,path] of Object.entries(paths)){const i=new Image();i.src=`./assets/${path}`;i.onerror=()=>console.error('Missing asset:',path);images[name]=i}
const cart={x:0,y:0};let delivery=null;const p={...map.spawn,face:1,walking:false,dir:"down"},cam={x:0,y:0},keys=new Set();let nodes=[],route=[],target=null,selected=null,collectPending=false,last=performance.now(),message='';
const mining = new Mining({
  getNode: id => nodes.find(node => node.id === id),
  canReach: node => Boolean(miningStand(p, node)),
});
const refreshPickaxes = mountPickaxePicker($('pickaxePicker'), mining, './assets/tools/pickaxe.png');
const renderTimingTrack = mountTimingTrack($('track'), $('cursor'), $('result'), hit);
mountMiningClock(mining);
let miningWasActive = false;
const character = {level: 1, hp: combatConfig.maxHP, maxHp: combatConfig.maxHP};
const combat = new Combat({player: p, character, supplies: mining.supplies});
const floors=new Floors();
const shaft = new MineShaft(floors, mining.supplies);
const renderShaft = mountShaftPanel($('shaftControls'), shaft, {
  assetBase: './assets',
  onUpgrade: upgradeCart,
  onRide: delta => { if (inCollect()) startCartRide(delta); },
  onSurface: () => { if (inCollect()) startSurfaceRide(); },
  onLoad: deliver,
  onUnload: unloadCart,
});
const renderRide = mountRideStatus($('rideStatus'), './assets');
const showBiomePicker = mountBiomePicker($('biomePicker'), shaft, chooseBiome);
let stairs,up,surfaceExit;let outside=false;const surface=surfaceMap(),town=townMap();let outdoor=surface;
const layouts=new Map();
let attackUntil=0;
function exits() {
  return [shaft.route(1) ? stairs : null, shaft.route(-1) ? up : surfaceExit].filter(Boolean);
}
function stairNear(){if(outside)return null;return exits().find(e=>distance(p,e.stand)<60);}
function stairLabel(exit) {
  if (exit.surface) return 'ออกจากเหมือง';
  const route = shaft.route(exit.delta);
  if (!route) return 'สุดทาง';
  const detail = `${Math.ceil(route.durationMs / 100) / 10} s`;
  return `Cart · ${route.depth} m · ${detail}`;
}
const explored=new Set(); const visible=new Set();
let visionX=NaN,visionY=NaN;
function reveal(force=false){if(!force&&p.x===visionX&&p.y===visionY)return;visionX=p.x;visionY=p.y;visible.clear();const loX=Math.max(0,Math.floor((p.x-SIGHT)/cell)),hiX=Math.min(tiles[0].length-1,Math.floor((p.x+SIGHT)/cell)),loY=Math.max(0,Math.floor((p.y-SIGHT)/cell)),hiY=Math.min(tiles.length-1,Math.floor((p.y+SIGHT)/cell));for(let r=loY;r<=hiY;r++)for(let c=loX;c<=hiX;c++)if(tileVisible(p,c,r,open,cell)){visible.add(r*tiles[0].length+c);explored.add(r*tiles[0].length+c)}}
function enterFloor() {
  outside = false;
  const floor = floors.floor;
  const saved = layouts.get(floor);
  if (saved) {
    tiles.splice(0, tiles.length, ...saved.tiles);
    Object.assign(map, structuredClone(saved.map));
  } else {
    generateMap();
    placeCollect(floor);
    map.surfaceExit = floors.level.localFloor === 1 ? placeSurfaceExit() : null;
    if (map.surfaceExit) map.stairs.push(map.surfaceExit);
    layouts.set(floor, {tiles: tiles.slice(), map: structuredClone(map)});
  }
  [stairs, up] = map.stairs;
  surfaceExit = map.surfaceExit;
  const spawn = map.collect;
  buildCave();
  delivery = null;
  mining.cancel('');
  Object.assign(p, {x: spawn.x, y: spawn.y, face: 1, walking: false, dir: 'down'});
  nodes = floors.enter();
  combat.spawnMonsters(floor, {biomeIndex: floors.level.biomeIndex});
  cart.x = map.collect.x + 45;
  cart.y = map.collect.y - 12;
  explored.clear();
  visible.clear();
  wallMemory.clear();
  reveal(true);
  clearTravel();
  keys.clear();
  message = `${floors.name} · ${floors.depth} m`;
  camera(true);
  $('mineName').textContent = floors.name;
  $('floorTag').textContent = `${floors.name.toUpperCase()} · ${floors.depth} m`;
  $('mapSize').textContent = `${map.width} × ${map.height} px · ${map.style} · ${map.roomCount} rooms`;
}
function reset() {
  if (mining.active || shaft.trip) return;
  combat.reset();
  attackUntil = 0;
  floors.reset();
  shaft.reset();
  layouts.clear();
  mining.reset();
  refreshPickaxes();
  enterFloor();
}
function enterOutdoor(scene,spawn=scene.map.spawn){clearTravel();mining.notice='';outside=true;outdoor=scene;delivery=null;nodes=[];combat.leaveFloor();tiles.splice(0,tiles.length,...scene.tiles);Object.assign(map,structuredClone(scene.map));Object.assign(p,spawn,{walking:false,face:1,dir:'down'});keys.clear();visible.clear();explored.clear();wallMemory.clear();camera(true);$('mineName').textContent=scene===town?'Town':'Surface Cave Entrance';$('floorTag').textContent=scene===town?'TOWN · SAFE ZONE':'MINE ENTRANCE · OUTSIDE';$('mapSize').textContent=scene===town?'เมือง · Safe Zone':'พื้นที่หน้าเหมือง · Safe Zone';message=scene===town?'ถึงเมืองแล้ว — กลับเหมืองที่ประตูเมือง':'ถึงปากถ้ำแล้ว — กด E เพื่อเลือกไบโอม หรือเดินตามทางไปเมือง';}
function nearEntrance(){return outside&&distance(p,outdoor.entry)<65;}
function nearTown(){return outside&&outdoor===surface&&distance(p,surface.gate)<65;}
const serviceNames={smith:'โรงตีเหล็ก',inn:'โรงเตี๊ยม',bar:'บาร์',auction:'โรงประมูล',gate:'ประตูเมือง'};
function nearService(){return outside&&outdoor===town&&town.services.find(s=>s.kind!=='gate'&&distance(p,s)<75);}
function outdoorAction(){if(nearService())return 'E — '+serviceNames[nearService().kind];return nearTown()?'E — Enter town':nearEntrance()?(outdoor===town?'E — Return to mine road':'E — Choose biome'):'WASD / Click — Move';}
function changeFloor(exit) {
  if (delivery) {
    message = 'รอโหลดรถเข็นให้เสร็จก่อนเดินทาง';
    return;
  }
  if (exit.surface) startSurfaceRide();
  else startCartRide(exit.delta);
}

function startCartRide(delta) {
  if (outside || mining.active || shaft.trip || delivery) return;
  boardCart(shaft.startTravel(delta, performance.now()));
}

function startSurfaceRide() {
  if (outside || mining.active || shaft.trip || delivery) return;
  boardCart(shaft.startSurfaceTravel(performance.now()));
}

function openBiomePicker() {
  if (!outside || outdoor !== surface || !nearEntrance() || shaft.trip) return false;
  clearTravel();
  keys.clear();
  return showBiomePicker();
}

function chooseBiome(index) {
  if (!outside || outdoor !== surface || !nearEntrance()) return false;
  return boardCart(shaft.startEntry(index, performance.now()));
}

function boardCart(trip) {
  if (!trip) return false;
  setShaftPanel(false);
  clearTravel();
  keys.clear();
  p.walking = false;
  message = trip.kind === 'surface' ? 'Returning to the surface' : `กำลังเดินทางไป ${trip.biome.name} · ${trip.depth} m`;
  return true;
}

function handleCartArrival(now) {
  const trip = shaft.finishTravel(now);
  if (!trip) return;
  renderRide(null, now);
  if (trip.kind === 'surface') {
    enterOutdoor(surface, surface.entry);
    openBiomePicker();
  } else {
    enterFloor();
  }
}

function upgradeCart(kind) {
  if (!inCollect() || mining.active || delivery || !shaft.upgrade(kind)) return;
  message = kind === 'cart'
    ? `Cart Tier ${shaft.tier} · ${shaft.cart.capacity} items · ${shaft.maxDepth} m max`
    : `Cart speed upgraded to ${shaft.speed} m/s`;
}

function unloadCart() {
  if (!inCollect() || mining.active || delivery || shaft.trip) return 0;
  const count = shaft.unloadCart();
  message = count ? `ย้ายของ ${count} ชิ้นจากรถเข็นเข้าคลัง` : 'คลังเต็มหรือรถเข็นไม่มีของ';
  return count;
}
function camera(snap=false){const x=Math.max(0,Math.min(map.width-W,p.x-W/2)),y=Math.max(0,Math.min(map.height-H,p.y-H/2));cam.x=snap?x:cam.x+(x-cam.x)*.15;cam.y=snap?y:cam.y+(y-cam.y)*.15}
function nearest(){return nodes.filter(n=>n.hp&&miningStand(p,n)).sort((a,b)=>distance(p,miningStand(p,a))-distance(p,miningStand(p,b)))[0]}
function clearTravel(){target=selected=null;route=[];collectPending=false}
function inCollect(point=p){if(outside)return false;const c=map.collect;return Math.hypot((point.x-c.x)/c.r,(point.y-c.y)/(c.r*.65))<=1}
function deliver() {
  if (!inCollect() || mining.active || delivery || shaft.trip) return 0;
  clearTravel();
  const loaded = shaft.loadCart();
  if (loaded.length) {
    delivery = {start: performance.now(), from: {x: p.x, y: p.y - 30}, items: loaded, count: loaded.length};
    message = `โหลดของ ${loaded.length} ชิ้นขึ้นรถเข็น`;
  } else {
    message = mining.load ? 'รถเข็นเต็ม — เปิด Shaft & Cart เพื่อส่งของเข้าคลัง' : 'ไม่มีของในกระเป๋า';
  }
  return loaded.length;
}
function collect() {
  if (mining.active || shaft.trip || panelsOpen()) return;
  if (outside) {
    message = 'จุด Collect อยู่ภายในเหมือง';
    return;
  }
  if (!mining.load) {
    message = 'ไม่มีของในกระเป๋า';
    return;
  }
  if (shaft.cargo.length >= shaft.cart.capacity) {
    message = 'รถเข็นเต็ม — เปิด Shaft & Cart เพื่อส่งของเข้าคลัง';
    return;
  }
  if (inCollect()) return deliver();
  clearTravel();
  message = 'กำลังเดินไปโหลดรถเข็น';
  collectPending = true;
  target = {x: map.collect.x, y: map.collect.y};
  route = pathfind(p, target);
}
function interact() {
  if (shaft.trip) return;
  if (mining.active) {
    mining.update(performance.now());
    if (mining.active) mining.cancel('ยกเลิกการขุดรอบปัจจุบัน — แร่ที่ได้แล้วไม่หาย');
    keys.clear();
    return;
  }
  if (panelsOpen()) return;
  if (outside) {
    if (nearTown()) enterOutdoor(town);
    else if (nearEntrance()) {
      if (outdoor === town) enterOutdoor(surface, surface.gate);
      else openBiomePicker();
    } else if (nearService()) message = serviceNames[nearService().kind] + ' — ยังไม่เปิดบริการ';
    else message = 'เดินไปยังป้ายทางเข้าหรือทางไปเมืองแล้วกด E';
    return;
  }

  const exit = stairNear();
  if (exit) return changeFloor(exit);
  if (inCollect()) return collect();
  const node = nearest();
  if (!node) {
    message = 'เดินเข้าใกล้ก้อนแร่หรือจุด Collect ก่อน';
    return;
  }
  const stand = miningStand(p, node);
  p.face = stand.dx < 0 ? -1 : stand.dx > 0 ? 1 : p.face;
  p.dir = stand.dy < 0 ? 'up' : stand.dy > 0 ? 'down' : 'side';
  clearTravel();
  if (mining.start(node.id, performance.now())) keys.clear();
  else message = mining.dur ? 'พื้นที่หรือน้ำหนักกระเป๋าไม่พอ — ไปจุด Collect' : 'อุปกรณ์หมดความทนทาน';
}
function strike() {
  if (panelsOpen() || outside || shaft.trip) return;
  const now = performance.now();
  const result = combat.attack(undefined, now);
  if (result.status === 'cooldown' || result.status === 'defeated') return;
  clearTravel();
  mining.notice = '';
  attackUntil = now + 220;
  if (result.status === 'miss') message = 'โจมตี — ไม่พบศัตรูในระยะ';
  else if (result.defeated) message = `ชนะ ${result.enemy.type.name} — เดินเข้าใกล้เพื่อเก็บ ${result.enemy.type.loot.name}`;
  else message = `โจมตี ${result.enemy.type.name} −${combatConfig.attackDamage} HP`;
}

function damage(amount, now, enemy) {
  const result = combat.takeDamage(amount, now);
  if (!result) return;
  clearTravel();
  mining.notice = '';
  message = `ถูก ${enemy.type.name} โจมตี −${result.damage} HP`;
  if (result.defeated) {
    mining.cancel('');
    Object.assign(p, map.collect, {walking: false});
    combat.respawn(now);
    keys.clear();
    $('inventory').hidden = true;
    message = 'หมดสติ — กลับจุด Collect ของชั้นนี้ (ไอเทมไม่หาย)';
    camera(true);
  }
}
function hit(){if(panelsOpen()||shaft.trip)return;mining.submitTiming(performance.now())}
function drawImage(name,x,y,h,flip=1,filter='none'){
 const i=images[name];if(!i?.complete||!i.naturalWidth)return;
 const pad=paths[name]?.startsWith('wall/')?0:6, sw=i.naturalWidth-pad*2,sh=i.naturalHeight-pad*2;
 const actor=/^(player|walk|mine)-/.test(name); const scale=actor?h/155:h/sh;
 const w=sw*scale,hh=sh*scale;
 // Mining poses include a pickaxe and debris on the right: align the body, not the entire sprite.
 const anchors=[.39,.48,.59,.38,.38,.39];
 const anchor=name.startsWith('mine-')?anchors[Number(name.slice(5))]:.5;
 ctx.save();ctx.translate(x,y);ctx.scale(flip,1);ctx.filter=filter;
 const footAdjust=actor&&["walk-2","walk-4","walk-1","mine-3"].includes(name)?scale:0;ctx.drawImage(i,pad,pad,sw,sh,-w*anchor,-hh+footAdjust,w,hh);ctx.restore();
}
function shadow(x,y,rx,ry){ctx.fillStyle='#33271e38';ctx.beginPath();ctx.ellipse(x,y,rx*.65,Math.max(2,ry*.25),0,0,Math.PI*2);ctx.fill()}
function text(t,x,y,color='#ffe6b7',size=17){ctx.font=`600 ${size}px system-ui`;ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#201c24';ctx.strokeText(t,x,y);ctx.fillStyle=color;ctx.fillText(t,x,y)}
function polygon(points,fill,stroke){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke()}}
function wall(x,y,i){const h=125+(i*31%45);shadow(x,y,75,18);drawImage('rock',x,y,h,1,'brightness(.68) saturate(.75)');}
function rail(x,y1,y2){ctx.strokeStyle='#735940';ctx.lineWidth=8;for(let y=y1;y<y2;y+=32){ctx.beginPath();ctx.moveTo(x-28,y);ctx.lineTo(x+28,y);ctx.stroke()}for(const dx of [-19,19]){ctx.strokeStyle='#b1a59a';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+dx,y1);ctx.lineTo(x+dx,y2);ctx.stroke()}}
function lamp(x,y,flip=1){const g=ctx.createRadialGradient(x,y,4,x,y,150);g.addColorStop(0,'#ffc16a66');g.addColorStop(.45,'#e6a25326');g.addColorStop(1,'#e6a25300');ctx.fillStyle=g;ctx.fillRect(x-150,y-150,300,300);drawImage('lamp-2',x,y,55,flip)}
function drawStairs(exit){const {x,y}=exit;if(exit.surface){ctx.save();ctx.translate(x,y);ctx.fillStyle='#e2c78a33';ctx.strokeStyle='#e3c784';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,40,25,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#eee0b1';ctx.beginPath();ctx.moveTo(-8,-4);ctx.lineTo(-8,-24);ctx.lineTo(-18,-24);ctx.lineTo(0,-44);ctx.lineTo(18,-24);ctx.lineTo(8,-24);ctx.lineTo(8,-4);ctx.closePath();ctx.fill();text('↑ EXIT / ทางออก',0,-54);ctx.restore();return;}ctx.save();ctx.translate(x,y);ctx.fillStyle='#241d1b';ctx.fillRect(-42,-38,84,80);for(let i=0;i<7;i++){ctx.fillStyle=i%2?'#806044':'#97724e';ctx.fillRect(-36,36-i*10,72,8);ctx.fillStyle='#483322';ctx.fillRect(-36,44-i*10,72,2)}ctx.strokeStyle='#69452b';ctx.lineWidth=11;ctx.strokeRect(-43,-43,86,82);ctx.strokeStyle='#b78a5c';ctx.lineWidth=3;ctx.strokeRect(-43,-43,86,82);text((exit.delta===1?'↓ ':'↑ ')+stairLabel(exit),0,-52);ctx.restore()}
// Cached full-map floor, no repeating baked-in rocks or rails.
const ground=document.createElement('canvas'),cave=document.createElement('canvas');let lamps=[];function buildCave(){ground.width=map.width;ground.height=map.height;
const gc=ground.getContext('2d');let seed=713;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const {ground: groundColor,edge: edgeColor,wall: wallColor}=floors.level.biome;
gc.fillStyle=groundColor;gc.fillRect(0,0,ground.width,ground.height);
for(let i=0;i<34000;i++){const x=rand()*ground.width,y=rand()*ground.height,r=1+rand()*12;gc.fillStyle=rand()<.5?'#c5a78318':'#3d30231a';gc.beginPath();gc.ellipse(x,y,r,r*.45,rand()*Math.PI,0,Math.PI*2);gc.fill()}
for(let i=0;i<65;i++){const x=rand()*ground.width,y=rand()*ground.height,r=100+rand()*230;const g=gc.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rand()<.5?'#d5b58c25':'#40352c24');g.addColorStop(1,'#0000');gc.fillStyle=g;gc.fillRect(x-r,y-r,r*2,r*2)}
// Solid rock and walkable floor share the same tile geometry.
cave.width=map.width;cave.height=map.height;const cc=cave.getContext('2d');cc.drawImage(ground,0,0);
for(let r=0;r<tiles.length;r++)for(let c=0;c<tiles[r].length;c++)if(!open(c,r)){
 const x=c*cell,y=r*cell;const edge=[[-1,0],[1,0],[0,-1],[0,1]].some(([dx,dy])=>open(c+dx,r+dy));
 cc.fillStyle=edge?edgeColor:wallColor;cc.fillRect(x,y,cell,cell);
 if(edge){cc.save();cc.beginPath();cc.rect(x,y,cell,cell);cc.clip();
 for(let j=0;j<9;j++){const xx=x+rand()*cell,yy=y+rand()*cell,rr=14+rand()*29;const shade=48+Math.floor(rand()*50);cc.beginPath();for(let k=0;k<6;k++){const ang=k*Math.PI/3;const rad=rr*(.75+rand()*.4);const ax=xx+Math.cos(ang)*rad,ay=yy+Math.sin(ang)*rad*.8;k?cc.lineTo(ax,ay):cc.moveTo(ax,ay)}cc.closePath();cc.fillStyle=`rgb(${shade+29},${shade+11},${shade})`;cc.fill();cc.strokeStyle='#30251e66';cc.lineWidth=1.5;cc.stroke();}
 cc.restore();const g=cc.createLinearGradient(x,y,x,y+cell);g.addColorStop(0,'#d4b18a18');g.addColorStop(1,'#21181955');cc.fillStyle=g;cc.fillRect(x,y,cell,cell);
 for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])if(open(c+dx,r+dy)){const bx=x+(dx===1?cell:0),by=y+(dy===1?cell:0);cc.strokeStyle='#2a211c';cc.lineWidth=5;cc.beginPath();cc.moveTo(bx,by);cc.lineTo(bx+(dy?cell:0),by+(dx?cell:0));cc.stroke()}}
}
lamps=spawnPoints().filter(n=>n.stands.some(s=>s.dy===-1)).filter((n,i)=>i%5===0).map(n=>({x:n.x,y:n.y+45}));}
const fogCanvas=document.createElement('canvas');fogCanvas.width=W;fogCanvas.height=H;const fc=fogCanvas.getContext('2d');
// Grid remains the source of visibility; smooth only the display mask.
const maskCanvas=document.createElement('canvas');maskCanvas.width=W;maskCanvas.height=H;const mc=maskCanvas.getContext('2d');
const softCanvas=document.createElement('canvas');softCanvas.width=W;softCanvas.height=H;const sc=softCanvas.getContext('2d');
// Delay fading wall shadows briefly; floor visibility and interaction remain immediate.
const WALL_SHADOW_DELAY=140, WALL_SHADOW_FADE=240;
const wallMemory=new Map();
function fog(now){
 const x=p.x-cam.x,y=p.y-cam.y;
 mc.clearRect(0,0,W,H);mc.fillStyle='#fff';
 for(const k of visible){const c=k%tiles[0].length,r=Math.floor(k/tiles[0].length);if(!open(c,r))wallMemory.set(k,now);mc.fillRect(c*cell-cam.x,r*cell-cam.y,cell+.5,cell+.5)}
 // Only the rock surface lingers, never hidden walkable areas or ore.
 for(const [k,t] of wallMemory){if(visible.has(k))continue;const elapsed=now-t;if(elapsed>=WALL_SHADOW_DELAY+WALL_SHADOW_FADE){wallMemory.delete(k);continue}mc.globalAlpha=1-Math.max(0,elapsed-WALL_SHADOW_DELAY)/WALL_SHADOW_FADE;mc.fillRect(k%tiles[0].length*cell-cam.x,Math.floor(k/tiles[0].length)*cell-cam.y,cell+.5,cell+.5)}mc.globalAlpha=1;
 sc.globalCompositeOperation='source-over';sc.clearRect(0,0,W,H);sc.filter='blur(16px)';sc.drawImage(maskCanvas,0,0);sc.filter='none';
 // Keep the soft edge inside the visible grid, so hidden ore cannot leak through walls.
 sc.globalCompositeOperation='destination-in';sc.drawImage(maskCanvas,0,0);
 const g=sc.createRadialGradient(x,y,SIGHT*.60,x,y,SIGHT);g.addColorStop(0,'#fff');g.addColorStop(.55,'rgba(255,255,255,.65)');g.addColorStop(1,'rgba(255,255,255,0)');sc.fillStyle=g;sc.fillRect(0,0,W,H);sc.globalCompositeOperation='source-over';
 fc.globalCompositeOperation='source-over';fc.fillStyle='#000';fc.fillRect(0,0,W,H);fc.globalCompositeOperation='destination-out';fc.drawImage(softCanvas,0,0);fc.globalCompositeOperation='source-over';ctx.drawImage(fogCanvas,cam.x,cam.y);
}
function wallOre(n){const wx=n.wallC,wy=n.wallR;if(!visible.has(wy*tiles[0].length+wx))return;const x=wx*cell,y=wy*cell;ctx.save();ctx.beginPath();ctx.rect(x,y,cell,cell);ctx.clip();const px=x+cell/2,py=y+cell-3;drawImage(n.asset,px,py,76,n.dx===1?-1:1,'brightness(.83) saturate(.82)');ctx.restore();const stand=miningStand(p,n);if(stand&&!mining.active)text('[E] '+n.name+' · '+n.hp,stand.x,stand.y-65,'#ffe3a0',17)}
function drawCart(now){shadow(cart.x,cart.y,33,9);drawImage(`shaft-${shaft.cart.asset}`,cart.x,cart.y,72);if(!delivery)return;const elapsed=now-delivery.start;const step=120,flight=420,settled=Math.min(delivery.count,Math.max(0,Math.floor((elapsed-flight)/step)+1));const pileY=cart.y-48;for(let j=0;j<settled;j++){const name=delivery.items[j]||'stone';drawImage('ore-'+name,cart.x+((j%4)-1.5)*8,pileY-Math.floor(j/4)*5,19)}for(let j=settled;j<delivery.count;j++){const t=(elapsed-j*step)/flight;if(t<0||t>=1)continue;const x=delivery.from.x+(cart.x-delivery.from.x)*t,y=delivery.from.y+(pileY-delivery.from.y)*t-Math.sin(t*Math.PI)*55;drawImage('ore-'+(delivery.items[j]||'stone'),x,y,22)}if(elapsed>flight+(delivery.count-1)*step+900)delivery=null;}

const outdoorCache=new Map();
for(const [key,img] of Object.entries(images))if(key.startsWith('env-'))img.addEventListener('load',()=>outdoorCache.clear());
function drawSurface(now){ctx.fillStyle='#506a3e';ctx.fillRect(0,0,W,H);ctx.save();ctx.translate(-cam.x,-cam.y);
 if(!outdoorCache.has(outdoor))outdoorCache.set(outdoor,terrain(outdoor,images));ctx.drawImage(outdoorCache.get(outdoor),0,0);waterMotion(ctx,outdoor,now);
 function portal(point,label){ctx.save();ctx.strokeStyle='#ffe3a1';ctx.fillStyle='#f7d48a44';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(point.x,point.y,25,12,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();text((distance(p,point)<65?'[E] ':'')+label,point.x,point.y+25,'#fff0c5',16);}
 portal(outdoor.entry,outdoor===town?'กลับหน้าเหมือง':'เลือกไบโอม');if(outdoor===surface)portal(surface.gate,'ไปเมือง');
 const actors=[...outdoor.objects,{kind:'player',x:p.x,y:p.y}].sort((a,b)=>a.y-b.y);
 for(const o of actors){if(o.kind==='player'){shadow(p.x,p.y,15,5);drawImage(p.walking?`walk-${Math.floor(now/110)%5}`:p.dir==='up'?'player-back':'player-idle',p.x,p.y,100,p.face);}else scenery(ctx,o,images);}
 for(const o of outdoor.objects)if(o.label)buildingLabel(ctx,o,images); if(outdoor===town)for(const s of town.services.filter(s=>s.kind!=='gate'))if(distance(p,s)<75)text('[E]',s.x,s.y+18,'#fff0c5',16);
 drawGrid(ctx,outdoor,cam,W,H,p,gridMode);ctx.restore();}
function draw(now){if(outside){drawSurface(now);return;}ctx.fillStyle='#22232d';ctx.fillRect(0,0,W,H);ctx.save();ctx.translate(-cam.x,-cam.y);ctx.drawImage(cave,0,0);
 const c=map.collect;ctx.fillStyle='#bda17444';ctx.strokeStyle='#e9c989';ctx.lineWidth=3;ctx.setLineDash([10,7]);ctx.beginPath();ctx.ellipse(c.x,c.y,c.r,c.r*.65,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([]);text('COLLECT / SHAFT',c.x,c.y+62);for(const e of exits())drawStairs(e);
 for(const l of lamps)if(l.x>=cam.x-160&&l.x<=cam.x+W+160&&l.y>=cam.y-160&&l.y<=cam.y+H+160)lamp(l.x,l.y); 
 for(const n of nodes)if(n.hp)wallOre(n);
 const objects=[];objects.push({y:cart.y,fn:()=>drawCart(now)});
 for (const drop of combat.drops) {
  if (!sightContains(p, drop, open, cell)) continue;
  objects.push({y: drop.y, fn: () => {
    shadow(drop.x, drop.y, 13, 6);
    drawImage('ore-' + drop.itemId, drop.x, drop.y, 28);
    if (distance(p, drop) <= combatConfig.lootRange) {
      const name = monsterLoot[drop.itemId].name;
      const label = mining.supplies.canAdd(drop.itemId, drop.quantity) ? name : `${name} · กระเป๋าเต็ม`;
      text(label, drop.x, drop.y - 33, '#c9efac', 14);
    }
  }});
 }
 for (const enemy of combat.monsters) {
  if (enemy.hp && sightContains(p, enemy, open, cell)) objects.push({y: enemy.y, fn: () => drawMonster(ctx, enemy, p, now)});
 }
 objects.push({y:p.y,fn:()=>{shadow(p.x,p.y,23,7);const name=mining.phase==='mining'?`mine-${Math.floor((now-mining.phaseStartedAt)/135)%6}`:p.walking?`walk-${Math.floor(now/110)%5}`:p.dir==='up'?'player-back':'player-idle';drawImage(name,p.x,p.y,115,p.face,now<combat.hurtUntil?'brightness(1.4) saturate(1.5)':'none');ctx.fillStyle='#34272b';ctx.fillRect(p.x-25,p.y-124,50,6);ctx.fillStyle='#e45e62';ctx.fillRect(p.x-25,p.y-124,50*character.hp/character.maxHp,6);if(now<attackUntil){ctx.strokeStyle='#ffdb9a';ctx.lineWidth=4;ctx.beginPath();ctx.arc(p.x,p.y-32,52,-Math.PI*.8,Math.PI*.4);ctx.stroke();}}});
 objects.sort((a,b)=>a.y-b.y).forEach(o=>o.fn());fog(now);ctx.restore();
 // overview map
 ctx.save();ctx.translate(W-168,14);const ms=Math.min(144/tiles[0].length,100/tiles.length);ctx.fillStyle='#211d20dd';ctx.fillRect(0,0,154,110);for(let r=0;r<tiles.length;r++)for(let c=0;c<tiles[0].length;c++)if(open(c,r)&&visible.has(r*tiles[0].length+c)){ctx.fillStyle=visible.has(r*tiles[0].length+c)?'#987e62':'#51463d';ctx.fillRect(5+c*ms,5+r*ms,ms,ms)}if(surfaceExit&&sightContains(p,surfaceExit,open,cell)){ctx.fillStyle='#9de0bc';ctx.fillRect(5+surfaceExit.x/80*ms-2,5+surfaceExit.y/80*ms-2,5,5);}if(sightContains(p,map.collect,open,cell)){ctx.fillStyle='#e8ce80';ctx.fillRect(5+map.collect.x/80*ms-2,5+map.collect.y/80*ms-2,5,5);}ctx.fillStyle='#a6edff';ctx.beginPath();ctx.arc(5+p.x/80*ms,5+p.y/80*ms,3,0,Math.PI*2);ctx.fill();ctx.restore();}
let inventoryKey = '';
function renderInventory() {
  const key = JSON.stringify([mining.cargo, mining.stock]);
  if (key === inventoryKey) return;
  inventoryKey = key;
  for (const [id, cargo] of [['bagItems', mining.cargo], ['stockItems', mining.stock]]) {
    const counts = new Map();
    for (const item of cargo) counts.set(item, (counts.get(item) ?? 0) + 1);
    const grid = $(id);
    grid.replaceChildren();
    for (const [item, count] of counts) {
      const slot = document.createElement('div');
      slot.className = 'itemSlot';
      const image = document.createElement('img');
      image.src = './assets/' + (paths['ore-' + item] || paths['ore-stone']);
      image.alt = '';
      const label = document.createElement('span');
      const entry = items[item];
      label.textContent = `${entry?.name ?? item} × ${count} · ${((entry?.weight ?? 0) * count).toFixed(1)} kg`;
      slot.append(image, label);
      grid.append(slot);
    }
    if (!counts.size) grid.textContent = 'ว่าง';
  }
  $('weight').textContent = `${mining.weight.toFixed(1)} / ${config.maxWeight} kg`;
  $('speed').textContent = `${Math.round(speedFactor(mining.weight) * 100)}%`;
}
function render(now) {
 const {hp, maxHp} = combat.getHealth();
 $('hp').textContent = `${hp} / ${maxHp}`;
 $('hpBar').style.width = `${hp / maxHp * 100}%`;
 renderInventory();
 $('load').textContent = `${mining.load} / ${config.capacity}`;
 $('stored').textContent = `${mining.stored} / ${config.warehouse}`;
 $('equippedPickaxe').textContent = `${mining.equippedPickaxe.name} Pickaxe`;
 $('dur').textContent = `${mining.dur}%`;
 $('bonus').textContent = mining.bonus ? `−${Math.round(mining.bonus * 100)}%` : '—';
 const traveling = Boolean(shaft.trip);
 $('attack').disabled = outside || traveling;
 renderRide(shaft.trip, now);

 const active = mining.active;
 if (miningWasActive !== active) {
  refreshPickaxes();
  miningWasActive = active;
 }
 $('collect').disabled = outside || active || traveling;
 $('shaftButton').disabled = traveling;
 $('inventoryButton').disabled = traveling;
 $('reenter').disabled = active || traveling;
 $('reenter').textContent = outside ? outdoor === surface ? 'Choose biome' : 'Return to cave road' : 'Return to surface';
 $('reset').disabled = active || traveling;
 if (!$('shaftPanel').hidden) renderShaft({atStation: inCollect(), busy: active || traveling || Boolean(delivery)});
 const exit = stairNear();
 const atCollect = inCollect();
 const contextAction = outside ? outdoorAction() : exit ? 'E — ' + stairLabel(exit) : atCollect ? 'E — Load cart' : '';
 const cancelLabel = 'E — ยกเลิกการขุด';
 $('action').disabled = traveling;
 $('action').textContent = traveling ? 'Riding cart' : active ? cancelLabel : contextAction || 'E — Interact';
 $('hint').textContent = traveling ? 'Riding cart' : active ? cancelLabel : contextAction || (nearest() ? 'E — Mining' : 'WASD / Click — Move');

 const panel = $('minigame');
 panel.hidden = !active;
 if (active) {
  panel.style.left = `${Math.max(13,Math.min(87,(p.x-cam.x)/W*100))}%`;
  panel.style.top = `${Math.max(25,(p.y-cam.y-135)/H*100)}%`;
  $('progress').style.width = `${mining.progress * 100}%`;
  $('progressText').textContent = formatMiningTime(mining.remainingMs);
 }
 renderTimingTrack(mining);
 if (mining.notice) {
  message = mining.notice;
  mining.notice = '';
 }
 $('message').textContent = message;
}
function follow(actor,steps,dt,speed=260*speedFactor(mining.weight)){while(steps.length&&distance(actor,steps[0])<3)steps.shift();if(!steps.length)return false;const t=steps[0],d=distance(actor,t),k=Math.min(d,speed*dt);const nx=actor.x+(t.x-actor.x)/d*k,ny=actor.y+(t.y-actor.y)/d*k;if(walkable(nx,ny)){actor.x=nx;actor.y=ny;return true}return move(actor,t.x-actor.x,t.y-actor.y,dt,speed)}
function frame(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;if(!document.hidden){
 handleCartArrival(now);
 if (shaft.trip) { draw(now);render(now);requestAnimationFrame(frame);return; }
 const {biomeIndex,localFloor}=floors.level;
 updateRespawns(nodes,p,now,biomeIndex,localFloor);
 let dx=+(keys.has('d')||keys.has('arrowright'))-+(keys.has('a')||keys.has('arrowleft')),dy=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));
 if(mining.active||panelsOpen()){dx=0;dy=0;keys.clear();}const old={...p};if(mining.active){p.walking=false}else if(dx||dy){clearTravel();p.walking=move(p,dx*1000,dy*1000,dt,260*speedFactor(mining.weight))}else if(route.length){p.walking=follow(p,route,dt);if(!p.walking&&route.length){route=[];message='เดินไปตำแหน่งนั้นไม่ได้'}}else p.walking=false;
 dx=p.x-old.x;dy=p.y-old.y;if(dx)p.face=dx<0?-1:1;if(dx||dy)p.dir=Math.abs(dy)>Math.abs(dx)?(dy<0?'up':'down'):'side';
 if(collectPending&&inCollect())deliver();else if(collectPending&&!route.length){collectPending=false;message='เส้นทางไม่ถึงคลัง'}
 if (!outside && !panelsOpen()) {
  const loot = combat.update(now, dt, (amount, enemy) => damage(amount, now, enemy));
  if (loot.length) message = `เก็บ ${describeLoot(loot)}`;
 }
 mining.update(now);
 if(!outside)reveal();
 camera();draw(now);render(now)}requestAnimationFrame(frame)}
canvas.addEventListener('click',e=>{if(panelsOpen()||shaft.trip)return;canvas.focus();const b=canvas.getBoundingClientRect(),point={x:(e.clientX-b.left)*W/b.width+cam.x,y:(e.clientY-b.top)*H/b.height+cam.y};if(outside){clearTravel();const portal=[outdoor.entry,...(outdoor===surface?[surface.gate]:town.services)].find(a=>distance(point,a)<65);const dest=portal||point;if(walkable(dest.x,dest.y))route=pathfind(p,dest);return;}if(mining.active){if(mining.timingActive)hit();return}const exit=exits().find(e=>distance(point,e)<65&&sightContains(p,e.stand,open,cell));if(exit){clearTravel();route=pathfind(p,exit.stand);message=exit.surface?'เดินไปทางออก — กด E':'เดินไปที่จุดขึ้นรถเข็น — กด E';return}if(inCollect(point)&&sightContains(p,point,open,cell)){collect();return}clearTravel();const n=nodes.find(n=>n.hp&&visible.has(n.wallR*tiles[0].length+n.wallC)&&distance(point,n)<65);target=n?n.stands.filter(s=>sightContains(p,s,open,cell)).map(s=>({s,path:pathfind(p,s)})).filter(a=>a.path.length).sort((a,b)=>a.path.length-b.path.length||distance(p,a.s)-distance(p,b.s))[0]?.s:point;if(!target){message='ไม่พบด้านที่เดินเข้าถึงได้';return}if(!sightContains(p,target,open,cell)||!walkable(target.x,target.y)){message='เลือกพื้นที่เดินได้';return}route=pathfind(p,target);if(!route.length)message='ไม่พบเส้นทาง';else if(n)message='เดินเข้าหาสายแร่ — กด E เพื่อขุด';});
const codeMap={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ArrowUp:'arrowup',ArrowDown:'arrowdown',ArrowLeft:'arrowleft',ArrowRight:'arrowright'};
window.addEventListener('keydown',e=>{
 if(shaft.trip||$('biomePicker').open)return;
 if(panelsOpen() && !['KeyI','Escape'].includes(e.code) && !(e.code==='KeyE'&&mining.active))return;
 if(e.target instanceof HTMLElement && (e.target.matches('input,textarea,select')||e.target.isContentEditable))return;
 if(e.code==='KeyG'&&!e.repeat){e.preventDefault();gridMode=(gridMode+1)%3;$('gridButton').textContent=['Grid (G): Off','Grid (G): 80','Grid (G): Debug'][gridMode];return;}
 const k=codeMap[e.code];
 if(k){e.preventDefault();keys.add(k);return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)hit()}
 else if(e.code==='KeyF'&&!e.repeat){e.preventDefault();strike()}
 else if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact()}
 else if(e.code==='KeyI'&&!e.repeat){e.preventDefault();toggleInventory()}else if(e.code==='Escape'){e.preventDefault();if(!$('shaftPanel').hidden)setShaftPanel(false);else if(!$('inventory').hidden)toggleInventory();else clearTravel()}
},true);
window.addEventListener('keyup',e=>{const k=codeMap[e.code];if(k)keys.delete(k)},true);
window.addEventListener('blur',()=>{keys.clear();clearTravel()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();clearTravel();}});
for(const b of document.querySelectorAll('[data-move]')){
 const k=b.dataset.move;
 b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k)});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.delete(k));
}
$('attack').onclick=()=>{strike();canvas.focus()};$('action').onclick=()=>{interact();canvas.focus()};$('collect').onclick=()=>{collect();canvas.focus()};$('reset').onclick=()=>{reset();canvas.focus()};
$('reenter').onclick = () => {
  if (mining.active || shaft.trip || delivery) return;
  if (outside) {
    if (nearEntrance()) interact();
    else {
      clearTravel();
      route = pathfind(p, outdoor.entry);
      message = 'เดินไปยังทางกลับเหมืองแล้วกด E';
      canvas.focus();
    }
    return;
  }
  if (inCollect()) startSurfaceRide();
  else {
    message = 'กลับจุด Collect แล้วกด Return to surface';
    canvas.focus();
  }
};
function panelsOpen() {
  return !$('inventory').hidden || !$('shaftPanel').hidden || $('biomePicker').open;
}

function setShaftPanel(open) {
  if (open && shaft.trip) return;
  $('shaftPanel').hidden = !open;
  $('shaftButton').setAttribute('aria-expanded', String(open));
  keys.clear();
  clearTravel();
  if (open) {
    $('inventory').hidden = true;
    renderShaft({atStation: inCollect(), busy: mining.active || Boolean(delivery)});
    $('closeShaft').focus();
  } else {
    canvas.focus();
  }
}

function toggleInventory() {
  if (shaft.trip) return;
  const panel = $('inventory');
  panel.hidden = !panel.hidden;
  keys.clear();
  clearTravel();
  if (panel.hidden) canvas.focus();
  else {
    $('shaftPanel').hidden = true;
    $('shaftButton').setAttribute('aria-expanded', 'false');
    refreshPickaxes();
    $('closeInventory').focus();
  }
}

$('shaftButton').onclick = () => setShaftPanel($('shaftPanel').hidden);
$('closeShaft').onclick = () => setShaftPanel(false);
$('inventoryButton').onclick = toggleInventory;
$('closeInventory').onclick = toggleInventory;
reset();
canvas.focus();
requestAnimationFrame(frame);

$('gridButton').onclick=()=>{gridMode=(gridMode+1)%3;$('gridButton').textContent=['Grid (G): Off','Grid (G): 80','Grid (G): Debug'][gridMode];canvas.focus();};
