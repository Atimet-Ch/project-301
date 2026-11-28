// Cached terrain; scenery is drawn separately in foot-Y order.
const C=80;
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
function ellipse(ctx,x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
function path(ctx,points,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();}
import {riverColumn} from './surface.js';
export function terrain(scene,images={}){
 const c=document.createElement('canvas');c.width=scene.map.width;c.height=scene.map.height;
 const g=c.getContext('2d'),rand=rng(1827),w=c.width,h=c.height;
 // Small irregular colour patches instead of mirrored, stretched texture repeats.
 g.fillStyle='#798451';g.fillRect(0,0,w,h);
 for(let i=0;i<1700;i++){const x=rand()*w,y=rand()*h,r=35+rand()*100;const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,['#a5a36b55','#465e3855','#b2a37438','#536b4255'][i%4]);grad.addColorStop(1,'#78845100');g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);}
 for(let i=0;i<18000;i++){const x=rand()*w,y=rand()*h;ellipse(g,x,y,1+rand()*5,1+rand()*2,i%2?'#4c60352a':'#b3b27a40');}
 for(const material of ['dirt','stone']){const roads=scene.roads.filter(r=>r.material===material);if(!roads.length)continue;
  for(const r of roads)path(g,r.points,'#65704755',r.width+34);
  for(const r of roads)path(g,r.points,material==='stone'?'#8f8975':'#9c8b62',r.width+12);
  const layer=document.createElement('canvas');layer.width=w;layer.height=h;const l=layer.getContext('2d');
  if(material==='stone'){l.fillStyle='#8e8979';l.fillRect(0,0,w,h);for(let y=0;y<h;y+=22)for(let x=-25;x<w;x+=37){l.fillStyle=['#bfb5a1','#aba592','#c7bda9','#a29e8c'][Math.floor(rand()*4)];l.beginPath();l.roundRect(x+(Math.floor(y/22)%2)*18+2,y+2,33,18,3);l.fill();}}
  else{l.fillStyle='#b7a17b';l.fillRect(0,0,w,h);for(let i=0;i<38000;i++)ellipse(l,rand()*w,rand()*h,1+rand()*4,1+rand()*2,i%2?'#c4af87':'#a28c65');}
  const clip=document.createElement('canvas');clip.width=w;clip.height=h;const k=clip.getContext('2d');for(const r of roads)path(k,r.points,'#fff',r.width);l.globalCompositeOperation='destination-in';l.drawImage(clip,0,0);g.drawImage(layer,0,0);
 }
 if(scene.river!==null){const left=[],right=[];for(let r=0;r<=h/C;r++){const x=riverColumn(r)*C;left.push([x,r*C]);right.push([x+4*C,r*C]);}const poly=(pad)=>{g.beginPath();left.forEach(([x,y],i)=>i?g.lineTo(x-pad,y):g.moveTo(x-pad,y));right.slice().reverse().forEach(([x,y])=>g.lineTo(x+pad,y));g.closePath();};poly(20);g.fillStyle='#646d4c';g.fill();poly(0);g.save();g.clip();g.fillStyle='#397a80';g.fillRect(0,0,w,h);for(let i=0;i<2400;i++){const y=rand()*h,x=riverColumn(y/C)*C+rand()*320;ellipse(g,x,y,8+rand()*25,1+rand()*3,i%2?'#77a8a13b':'#285e6844');}g.restore();const bank=images['env-rock'];if(bank?.naturalWidth)for(let r=0;r<h/C;r++){if(r>=14&&r<=18)continue;for(const x of [riverColumn(r)*C, (riverColumn(r)+4)*C])g.drawImage(bank,x-28,r*C+12,56,42);}
 const bx=(riverColumn(16)+2)*C,by=16.5*C,bridge=images['env-bridge'];if(bridge?.naturalWidth){const bw=430,bh=bw*bridge.naturalHeight/bridge.naturalWidth;g.drawImage(bridge,bx-bw/2,by-bh*.48,bw,bh);}else path(g,[[bx-215,by],[bx+215,by]],'#b0a18a',150);
 }
 return c;
}
export function scenery(ctx,o,images){const {x,y,w,kind}=o;ctx.save();ctx.translate(x,y);const name=kind==='tree'?'tree'+(1+Math.floor(x+y)%4):kind;const sprite=images['env-'+name];if(sprite?.complete&&sprite.naturalWidth){const ww=o.visual|| (kind==='tree'?215:kind==='mine'?w+10:['bush1','bush2','flowers','rock'].includes(kind)?100:['lamp','sign','reeds','planter'].includes(kind)?65:kind==='wall'?w+10:w+15);const hh=ww*sprite.naturalHeight/sprite.naturalWidth;ellipse(ctx,0,-5,ww*.32,Math.min(19,ww*.07),'#29352440');ctx.filter='saturate(.84) brightness(.96)';ctx.drawImage(sprite,-ww/2,-hh,ww,hh);ctx.restore();return;}ellipse(ctx,0,-5,w*.48,17,'#354b3855');
 if(kind==='mine'||kind==='crystal'){const im=images[kind==='mine'?'outdoor-mine':'outdoor-crystal'];if(im?.complete&&im.naturalWidth){const ww=kind==='mine'?w+24:105;ctx.drawImage(im,-ww/2,-ww*im.naturalHeight/im.naturalWidth,ww,ww*im.naturalHeight/im.naturalWidth);} }
 else if(kind==='tree'){const r=rng(Math.floor(x+y));ctx.fillStyle='#70503b';ctx.fillRect(-9,-90,18,90);path(ctx,[[0,-20],[-18,-85]],'#8d6a46',9);const colors=['#415d37','#587c40','#77984b','#a5b85b'];for(let layer=0;layer<4;layer++)for(let i=0;i<9;i++){const a=r()*Math.PI*2,rad=r()*42;ellipse(ctx,Math.cos(a)*rad,-95-layer*12+Math.sin(a)*rad*.65,24+r()*13,22+r()*10,colors[layer]);} }
 else {const bw=w-12,bh=kind==='castle'?185:145;ctx.fillStyle='#80694f';ctx.fillRect(-bw/2,-bh,bw,bh);ctx.fillStyle='#e5cba0';ctx.fillRect(-bw/2+8,-bh+10,bw-16,bh-15);for(let a=-bw/2+10;a<bw/2;a+=48){ctx.fillStyle='#946e4f';ctx.fillRect(a,-bh+10,7,bh-10);ctx.fillStyle='#5a7074';ctx.fillRect(a+12,-65,23,34);ctx.strokeStyle='#e3ba83';ctx.strokeRect(a+12,-65,23,34);}ctx.fillStyle='#563b30';ctx.fillRect(-22,-55,44,55);ctx.beginPath();ctx.moveTo(-bw/2-20,-bh+15);ctx.lineTo(-bw/2+24,-bh-55);ctx.lineTo(bw/2-24,-bh-55);ctx.lineTo(bw/2+20,-bh+15);ctx.closePath();ctx.fillStyle=kind==='castle'?'#647d96':'#a65b43';ctx.fill();for(let j=0;j<5;j++)path(ctx,[[-bw/2-10+j*7,-bh+9-j*13],[bw/2+10-j*7,-bh+9-j*13]],'#633f3544',2);ctx.fillStyle='#563c2c';ctx.fillRect(-55,-90,110,23);ctx.fillStyle='#f6dfb7';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText(kind.toUpperCase(),0,-74);}
 ctx.restore();}
export function waterMotion(ctx,scene,now){if(scene.river===null)return;ctx.save();ctx.globalAlpha=.22;for(let i=0;i<48;i++){const y=(i*83+now*.025)%scene.map.height;if(y>14.5*C&&y<18*C)continue;const x=riverColumn(y/C)*C;ellipse(ctx,x+25+(i*67)%270,y,12,1.7,'#d1f4d8');}ctx.restore();}
