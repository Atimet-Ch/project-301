import assert from 'node:assert/strict';
import {tiles,map,open,walkable,spawnPoints,pathfind} from '../maps/mine-01.js';
import {Mining,timing,timingScore} from '../systems/mining.js';
import {move} from '../systems/movement.js';
for(let r=0;r<20;r++)for(let c=0;c<30;c++)if(open(c,r))assert(pathfind(map.spawn,{x:c*80+40,y:r*80+40}).length);
for(const s of spawnPoints()){assert(walkable(s.stand.x,s.stand.y));assert(!open(Math.floor(s.stand.x/80)+s.dx,Math.floor(s.stand.y/80)+s.dy));assert(pathfind(map.spawn,s.stand).length)}
let p={...map.spawn};assert(move(p,-1000,0,.05));assert(p.x<map.spawn.x);for(let i=0;i<200;i++)move(p,-1000,0,.05);assert(walkable(p.x,p.y));
assert.equal(timingScore(50).bonus,.04);assert.equal(timingScore(40).bonus,.01);assert.equal(timingScore(0).bonus,0);
const m=new Mining({rng:()=>0}),n={name:'Coal',hp:5};
assert(m.begin(n,0));
assert(!m.begin(n,1));
assert(!m.hit(900));
m.update(1000);
assert(!m.timingActive);
m.update(timing.minIntervalMs);
assert(m.timingActive);
m.update(timing.minIntervalMs + timing.sweepMs / 2);
assert.equal(m.position,50);
m.stop();
assert.equal(m.load,0);
assert.equal(m.dur,100);
assert.equal(n.hp,5);

const secondStart = timing.minIntervalMs + timing.sweepMs;
assert(m.begin(n,secondStart));
m.update(secondStart + timing.minIntervalMs);
m.update(secondStart + timing.minIntervalMs + timing.sweepMs);
assert.equal(m.bonus,0);
const secondEnd = secondStart + 600000;
m.update(secondEnd - 1);
assert.equal(m.load,0);
assert.equal(m.remainingMs,1);
m.update(secondEnd);
assert.equal(m.phase,'idle');
assert.equal(m.load,1);
assert.equal(m.dur,96);
assert.equal(n.hp,4);
m.update(secondEnd + 600);
assert.equal(m.load,1);
m.cargo=Array(10).fill("coal");assert(!m.begin(n,secondEnd + 1600));m.stock=Array(98).fill("coal");assert.equal(m.collect(),2);assert.equal(m.load,8);assert.equal(m.stored,100);assert.equal(m.collect(),0);
console.log('PASS: connected map, wall sockets, movement, timing, cancellation, one round, capacity, partial collect');

const {sightContains,tileVisible}=await import('../systems/vision.js');
assert(sightContains({x:40,y:40},{x:100,y:40},()=>true));
assert(!sightContains({x:40,y:40},{x:411,y:40},()=>true));
assert(!sightContains({x:40,y:40},{x:160,y:40},c=>c!==1));
assert(tileVisible({x:40,y:40},1,0,()=>true));
assert(!tileVisible({x:40,y:40},2,0,c=>c!==1));
function mineOneWithPerfectTiming(miner, vein, start) {
  assert(miner.begin(vein, start));
  const checkAt = start + timing.minIntervalMs;
  miner.update(checkAt);
  const submitAt = checkAt + timing.sweepMs / 2;
  assert(miner.hit(submitAt));
  return miner.update(submitAt + Math.ceil(miner.remainingMs));
}

const cargo=new Mining({rng:()=>0}),ore={name:'Copper',asset:'copper',hp:2};
assert(mineOneWithPerfectTiming(cargo,ore,0));
assert.deepEqual(cargo.cargo,['copper']);assert.equal(cargo.collect(),1);assert.deepEqual(cargo.cargo,[]);console.log('PASS: sight radius, wall occlusion, ore transfer inventory');
const {miningStand}=await import('../maps/mine-01.js');
const spots=spawnPoints();assert.equal(new Set(spots.map(n=>`${n.wallC},${n.wallR}`)).size,spots.length);
let multi=0;for(const n of spots){if(n.stands.length>1)multi++;for(const s of n.stands){assert(walkable(s.x,s.y));assert.equal(miningStand(s,n),s);assert.equal(Math.floor(s.x/80)+s.dx,n.wallC);assert.equal(Math.floor(s.y/80)+s.dy,n.wallR);assert(pathfind(map.spawn,s).length)}assert(!miningStand(n,n));}assert(multi>0);console.log('PASS: unique wall deposits, all open faces, blocked wall rejected;',multi,'multi-face sockets');

const shared=spots.find(n=>n.stands.length>=2);shared.hp=5;shared.name='Copper';shared.asset='copper';
const multiMiner=new Mining({rng:()=>0});
for(const [i,stand] of shared.stands.slice(0,2).entries()){
  assert(miningStand(stand,shared));
  assert(mineOneWithPerfectTiming(multiMiner,shared,i*600000));
}
assert.equal(shared.hp,3);assert.equal(multiMiner.load,2);console.log('PASS: shared deposit HP across mining faces');
const {Floors}=await import('../systems/floors.js');
const {signature}=await import('../systems/mining/ores.js');
const f=new Floors();
assert.equal(f.total,15);
assert.equal(f.depth,0);
assert(!f.step(-1));
const initial=signature(f.enter());
assert.notEqual(signature(f.enter()),initial);
const visited=[f.depth];
for(let i=1;i<f.total;i++){
  assert(f.step(1));
  visited.push(f.depth);
  const nodes=f.enter();
  assert(nodes.length>0);
  for(const n of nodes)for(const s of n.stands)assert(pathfind(map.spawn,s).length);
}
assert.deepEqual(visited,[0,20,40,70,100,130,170,210,250,300,350,400,460,520,580]);
assert(!f.step(1));
for(let i=1;i<f.total;i++)assert(f.step(-1));
assert.equal(f.floor,1);
assert(pathfind(map.spawn,{x:1640,y:1320}).length);
assert(pathfind(map.spawn,{x:2040,y:280}).length);
console.log('PASS: 15 fixed depths, biome transitions, ore reroll and reachable stands');
const {generateMap}=await import('../maps/mine-01.js');const {speedFactor}=await import('../systems/mining.js');const sizes=new Set(),shapes=new Set();for(let i=0;i<30;i++){generateMap();sizes.add(`${map.width}x${map.height}`);shapes.add(tiles.join('\n'));assert(walkable(map.spawn.x,map.spawn.y));for(const e of map.stairs)assert(pathfind(map.spawn,e.stand).length);for(let r=0;r<tiles.length;r++)for(let c=0;c<tiles[r].length;c++)if(open(c,r))assert(pathfind(map.spawn,{x:c*80+40,y:r*80+40}).length);for(const n of spawnPoints())for(const s of n.stands)assert(walkable(s.x,s.y));}assert(sizes.size>1&&shapes.size>1);assert.equal(speedFactor(0),1);assert.equal(speedFactor(15),.6);assert.equal(speedFactor(7.5),.8);assert.deepEqual(cargo.stock,['copper']);console.log('PASS: 30 generated connected caves, varied dimensions, stairs, inventory and movement load');

const counts=new Set(),styles=new Set();for(let i=0;i<60;i++){generateMap();counts.add(map.roomCount);styles.add(map.style);assert(map.roomCount>=3&&map.roomCount<=12);for(const e of map.stairs)assert(pathfind(map.spawn,e.stand).length);for(const n of spawnPoints())for(const s of n.stands)assert(pathfind(map.spawn,s).length);}assert(counts.size>1&&styles.size>1);const heavy=new Mining();heavy.cargo=Array(8).fill('silver');assert(Math.abs(heavy.weight-14.4)<1e-8);assert(!heavy.begin({name:'Silver',hp:5},0));assert.equal(heavy.collect(),8);assert.equal(heavy.weight,0);assert.equal(heavy.stored,8);console.log('PASS: varied cave types, room counts, weight limit and derived inventory');
const {placeCollect}=await import('../maps/mine-01.js');const {spawnSlimes,safe,attack,updateSlimes}=await import('../systems/combat.js');for(let i=0;i<60;i++){generateMap();placeCollect(1);assert.equal(map.collect.x,map.spawn.x);placeCollect(2);const up=map.stairs[1];assert(pathfind(up.stand,map.collect).length);assert(Math.hypot(up.x-map.collect.x,up.y-map.collect.y)>=145);for(const s of spawnSlimes(3)){assert(!safe(s));assert(walkable(s.x,s.y));assert(pathfind(up.stand,s).length);}}const enemies=spawnSlimes(2);assert(enemies.length);const enemy=enemies[0],hero={x:enemy.x,y:enemy.y};assert(attack(hero,enemies,1000));assert.equal(enemy.hp,15);assert.equal(attack(hero,enemies,1100),null);let damage=0;updateSlimes([enemy],hero,1200,.05,n=>damage+=n);assert.equal(damage,8);assert(attack(hero,enemies,1500));assert.equal(enemy.hp,0);updateSlimes([enemy],hero,3000,.05,n=>damage+=n);assert.equal(damage,8);console.log('PASS: 60 caves, entrance collection, enemy spawning, melee cooldown, damage and defeated enemy');
const {placeSurfaceExit,surfaceMap}=await import('../systems/surface.js');
for(let i=0;i<100;i++){generateMap();placeCollect(1);const e=placeSurfaceExit();assert(e.surface);assert(walkable(e.x,e.y));assert(pathfind(map.spawn,e.stand).length);assert(Math.hypot(e.x-map.collect.x,e.y-map.collect.y)>=160);assert(Math.hypot(e.x-map.stairs[0].x,e.y-map.stairs[0].y)>=145);}
const exterior=surfaceMap();tiles.splice(0,tiles.length,...exterior.tiles);Object.assign(map,exterior.map);assert(walkable(exterior.entry.x,exterior.entry.y));assert(pathfind(map.spawn,exterior.entry).length);console.log('PASS: 100 surface exits reachable and separate from collect/stairs; surface entrance reachable');

const {townMap}=await import('../systems/surface.js');
for(const scene of [surfaceMap(),townMap()]){tiles.splice(0,tiles.length,...scene.tiles);Object.assign(map,scene.map);assert(walkable(scene.entry.x,scene.entry.y));assert(walkable(scene.gate.x,scene.gate.y));assert(pathfind(map.spawn,scene.entry).length);assert(pathfind(scene.entry,scene.gate).length);assert(!walkable(40,40));for(let r=0;r<tiles.length;r++)for(let c=0;c<tiles[r].length;c++)if(open(c,r))assert(pathfind(map.spawn,{x:c*80+40,y:r*80+40}).length);}
console.log('PASS: outdoor and town walkable maps, connected portals and blocked scenery');
const {riverColumn}=await import('../systems/surface.js');
for(const scene of [surfaceMap(),townMap()]){tiles.splice(0,tiles.length,...scene.tiles);Object.assign(map,scene.map);for(const o of scene.objects){assert(Number.isInteger(o.footprint.c));assert.equal(o.x,(o.footprint.c+o.footprint.w/2)*80);assert.equal(o.y,(o.footprint.r+o.footprint.h)*80);if(o.entrance){assert(walkable(o.entrance.x,o.entrance.y),o.kind);assert(pathfind(scene.map.spawn,o.entrance).length,o.kind);assert(scene.roads.some(r=>r.points.some(([x,y])=>x===o.entrance.x&&y===o.entrance.y)),o.kind);}}}
const world=surfaceMap();tiles.splice(0,tiles.length,...world.tiles);Object.assign(map,world.map);for(let r=1;r<31;r++)if(r!==15&&r!==16)for(let c=riverColumn(r);c<riverColumn(r)+4;c++)assert(!open(c,r));assert(pathfind(world.entry,world.gate).some(p=>p.x>=27*80&&p.x<31*80));assert.equal(world.objects.filter(o=>o.kind==='gate').length,1);assert(world.bridge);console.log('PASS: shared grid anchors, reachable door markers, road endpoints, bridge crossing and blocked river');
