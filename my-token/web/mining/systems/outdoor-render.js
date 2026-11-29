const C=80;
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
function ellipse(ctx,x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
function path(ctx,points,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();}
import {riverColumn} from './surface.js';

const META={
 mine:{asset:'env-mine', width:420, shadow:[128,18], lift:8, label:'ทางเข้าเหมือง'},
 gate:{asset:'env-gate', width:385, shadow:[112,15], lift:0, label:'ประตูเมือง'},
 smith:{asset:'env-smith', width:260, shadow:[90,16], lift:0, label:'โรงตีเหล็ก'},
 inn:{asset:'env-inn', width:270, shadow:[92,16], lift:0, label:'โรงเตี๊ยม'},
 bar:{asset:'env-bar', width:280, shadow:[102,16], lift:0, label:'บาร์'},
 auction:{asset:'env-auction', width:280, shadow:[95,16], lift:0, label:'โรงประมูล'},
 house:{asset:'env-house', width:220, shadow:[76,14], lift:0},
 house2:{asset:'env-house2', width:216, shadow:[74,14], lift:0},
 house3:{asset:'env-house3', width:216, shadow:[74,14], lift:0},
 house4:{asset:'env-house4', width:220, shadow:[76,14], lift:0},
 house5:{asset:'env-house5', width:220, shadow:[76,14], lift:0},
 shop:{asset:'env-house4', width:220, shadow:[76,14], lift:0, label:'ร้านอุปกรณ์'},
 bridge:{asset:'env-bridge', width:430, shadow:[128,14], lift:0},
 tree1:{asset:'env-tree1', width:188, shadow:[55,12], lift:0},
 tree2:{asset:'env-tree2', width:196, shadow:[58,12], lift:0},
 tree3:{asset:'env-tree3', width:190, shadow:[56,12], lift:0},
 tree4:{asset:'env-tree4', width:182, shadow:[54,12], lift:0},
 rock:{asset:'env-rock', width:88, shadow:[32,7], lift:0},
 bush1:{asset:'env-bush1', width:80, shadow:[28,6], lift:0},
 bush2:{asset:'env-bush2', width:82, shadow:[28,6], lift:0},
 flowers:{asset:'env-flowers', width:78, shadow:[24,5], lift:0},
 reeds:{asset:'env-reeds', width:72, shadow:[22,4], lift:0},
 lamp:{asset:'env-lamp', width:72, shadow:[18,5], lift:0},
 sign:{asset:'env-sign', width:74, shadow:[18,5], lift:0},
 fountain:{asset:'env-fountain', width:175, shadow:[58,10], lift:0},
 bench:{asset:'env-bench', width:70, shadow:[22,4], lift:0},
 planter:{asset:'env-planter', width:68, shadow:[22,4], lift:0},
 market:{asset:'env-market', width:165, shadow:[50,10], lift:0},
 supplies:{asset:'env-supplies', width:84, shadow:[24,4], lift:0},
 cart:{asset:'env-cart', width:96, shadow:[30,6], lift:0},
 crates:{asset:'env-crates', width:86, shadow:[26,5], lift:0},
 wall:{asset:'env-wall', width:170, shadow:[44,7], lift:0},
 fence:{asset:'env-fence', width:120, shadow:[30,5], lift:0}
};

function label(ctx,text,x,y){
 ctx.save();
 ctx.font='bold 22px system-ui';
 const padX=16,padY=9,w=ctx.measureText(text).width+padX*2,h=34;
 ctx.fillStyle='#1d1c1ad4';
 ctx.strokeStyle='#f4d88a';
 ctx.lineWidth=2;
 ctx.beginPath();
 ctx.roundRect(x-w/2,y-h/2,w,h,12);
 ctx.fill();
 ctx.stroke();
 ctx.fillStyle='#fff7df';
 ctx.textAlign='center';
 ctx.textBaseline='middle';
 ctx.fillText(text,x,y+1);
 ctx.restore();
}

export function terrain(scene,images={}){
 const c=document.createElement('canvas');c.width=scene.map.width;c.height=scene.map.height;
 const g=c.getContext('2d'),rand=rng(1827),w=c.width,h=c.height;
 g.fillStyle=scene.river!==null?'#798451':'#7d855f';g.fillRect(0,0,w,h);
 for(let i=0;i<1700;i++){const x=rand()*w,y=rand()*h,r=35+rand()*100;const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,['#a5a36b55','#465e3855','#b2a37438','#536b4255'][i%4]);grad.addColorStop(1,'#78845100');g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);}
 for(let i=0;i<18000;i++){const x=rand()*w,y=rand()*h;ellipse(g,x,y,1+rand()*5,1+rand()*2,i%2?'#4c60352a':'#b3b27a40');}
 for(const material of ['dirt','stone']){const roads=scene.roads.filter(r=>r.material===material);if(!roads.length)continue;
  for(const r of roads)path(g,r.points,'#65704755',r.width+28);
  for(const r of roads)path(g,r.points,material==='stone'?'#8f8975':'#9c8b62',r.width+10);
  const layer=document.createElement('canvas');layer.width=w;layer.height=h;const l=layer.getContext('2d');
  if(material==='stone'){
   l.fillStyle='#8e8979';l.fillRect(0,0,w,h);
   for(let y=0;y<h;y+=22)for(let x=-25;x<w;x+=37){l.fillStyle=['#bfb5a1','#aba592','#c7bda9','#a29e8c'][Math.floor(rand()*4)];l.beginPath();l.roundRect(x+(Math.floor(y/22)%2)*18+2,y+2,33,18,3);l.fill();}
  }else{
   l.fillStyle='#b7a17b';l.fillRect(0,0,w,h);
   for(let i=0;i<38000;i++)ellipse(l,rand()*w,rand()*h,1+rand()*4,1+rand()*2,i%2?'#c4af87':'#a28c65');
  }
  const clip=document.createElement('canvas');clip.width=w;clip.height=h;const k=clip.getContext('2d');for(const r of roads)path(k,r.points,'#fff',r.width);l.globalCompositeOperation='destination-in';l.drawImage(clip,0,0);g.drawImage(layer,0,0);
 }
 if(scene.river!==null){
  const left=[],right=[];for(let r=0;r<=h/C;r++){const x=riverColumn(r)*C;left.push([x,r*C]);right.push([x+4*C,r*C]);}
  const poly=(pad)=>{g.beginPath();left.forEach(([x,y],i)=>i?g.lineTo(x-pad,y):g.moveTo(x-pad,y));right.slice().reverse().forEach(([x,y])=>g.lineTo(x+pad,y));g.closePath();};
  poly(18);g.fillStyle='#65704e';g.fill();poly(0);g.save();g.clip();g.fillStyle='#397a80';g.fillRect(0,0,w,h);for(let i=0;i<2400;i++){const y=rand()*h,x=riverColumn(y/C)*C+rand()*320;ellipse(g,x,y,8+rand()*25,1+rand()*3,i%2?'#77a8a13b':'#285e6844');}g.restore();
  const bank=images['env-rock'];if(bank?.naturalWidth)for(let r=0;r<h/C;r++){if(r>=14&&r<=18)continue;for(const x of [riverColumn(r)*C, (riverColumn(r)+4)*C])g.drawImage(bank,x-28,r*C+12,56,42);}
 }
 if(scene.bridge){const b=scene.bridge,im=images["env-bridge"];if(im?.naturalWidth){const h=b.width*im.naturalHeight/im.naturalWidth;g.drawImage(im,b.x-b.width/2,b.y-h*.51,b.width,h);}else path(g,[[b.x-190,b.y+40],[b.x+190,b.y-40]],"#b0a18a",120);}
 return c;
}

export function scenery(ctx,o,images){
 const {x,y,kind}=o;const meta=META[kind]||{asset:'env-'+kind,width:o.visual||o.w||120,shadow:[32,8],lift:0};
 ctx.save();ctx.translate(x,y);
 const sprite=images[meta.asset||('env-'+kind)];
 const ww=o.visual||meta.width||Math.max(70,(o.w||80)+18);
 const shadowW=(meta.shadow?.[0])||Math.max(24,ww*.28),shadowH=(meta.shadow?.[1])||Math.max(6,ww*.06);
 ellipse(ctx,0,-3,Math.min(shadowW,ww*.28),Math.min(shadowH,8),'#1e241f29');
 if(sprite?.complete&&sprite.naturalWidth){
  const hh=ww*sprite.naturalHeight/sprite.naturalWidth;
  ctx.filter='saturate(.93) brightness(.98)';
  ctx.drawImage(sprite,-ww*(o.anchor?.x??.5),-hh*(o.anchor?.y??1),ww,hh);
  ctx.filter='none';
  
  ctx.restore();
  return;
 }
 ellipse(ctx,0,-5,ww*.48,17,'#354b3855');
 ctx.fillStyle='#80694f';ctx.fillRect(-ww/2,-110,ww,110);
 
 ctx.restore();
}

export function waterMotion(ctx,scene,now){
 if(scene.river===null)return;
 ctx.save();ctx.globalAlpha=.22;
 for(let i=0;i<48;i++){const y=(i*83+now*.025)%scene.map.height;if(y>14.5*C&&y<18*C)continue;const x=riverColumn(y/C)*C;ellipse(ctx,x+25+(i*67)%270,y,12,1.7,'#d1f4d8');}
 ctx.restore();
}

export function buildingLabel(ctx,o,images){if(!o.label)return;const meta=META[o.kind]||{},im=images[meta.asset||'env-'+o.kind];const h=im?.naturalWidth?o.visual*im.naturalHeight/im.naturalWidth:110;label(ctx,o.label,o.x,o.y-h-20);}
