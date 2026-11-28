import assert from 'node:assert/strict';
import {tiles,map,open,walkable,spawnPoints,pathfind} from '../maps/mine-01.js';
import {Mining,config,timingScore} from '../systems/mining.js';
import {move} from '../systems/movement.js';
for(let r=0;r<20;r++)for(let c=0;c<30;c++)if(open(c,r))assert(pathfind(map.spawn,{x:c*80+40,y:r*80+40}).length);
for(const s of spawnPoints()){assert(walkable(s.stand.x,s.stand.y));assert(!open(Math.floor(s.stand.x/80)+s.dx,Math.floor(s.stand.y/80)+s.dy));assert(pathfind(map.spawn,s.stand).length)}
let p={...map.spawn};assert(move(p,-1000,0,.05));assert(p.x<map.spawn.x);for(let i=0;i<200;i++)move(p,-1000,0,.05);assert(walkable(p.x,p.y));
assert.equal(timingScore(50).bonus,.15);assert.equal(timingScore(40).bonus,.07);assert.equal(timingScore(0).bonus,0);
const m=new Mining(),n={name:'Coal',hp:5};assert(m.begin(n,0));assert(!m.begin(n,1));m.hit(900);assert.equal(m.position,50);m.update(1000,.1);assert.equal(m.position,50);m.update(1500,.1);m.update(1600,.1);m.stop();assert.equal(m.load,0);assert.equal(m.dur,100);assert.equal(n.hp,5);
assert(m.begin(n,2000));m.update(3800,.1);assert.equal(m.bonus,0);m.update(4400,.1);for(let i=0;i<30;i++)m.update(4500+i*100,.1);assert.equal(m.phase,'idle');assert.equal(m.load,1);assert.equal(m.dur,96);assert.equal(n.hp,4);m.update(10000,1);assert.equal(m.load,1);
m.load=10;assert(!m.begin(n,11000));m.stored=98;assert.equal(m.collect(),2);assert.equal(m.load,8);assert.equal(m.stored,100);assert.equal(m.collect(),0);
console.log('PASS: connected map, wall sockets, movement, timing, cancellation, one round, capacity, partial collect');
