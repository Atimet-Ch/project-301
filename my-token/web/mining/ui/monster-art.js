const bodies = {slime: drawSlime, bat: drawBat, beetle: drawBeetle, wisp: drawWisp, guardian: drawGuardian};
const silhouette = {
  slime: {height: 47, shadow: 22},
  bat: {height: 64, shadow: 15},
  beetle: {height: 43, shadow: 24},
  wisp: {height: 71, shadow: 13},
  guardian: {height: 68, shadow: 23},
};

export function drawMonster(ctx, enemy, player, now) {
  const {type, x, y, hp, maxHP} = enemy;
  const {height, shadow} = silhouette[type.id];
  const motion = Math.sin(now / 125 + x / 45);

  ctx.save();
  ctx.translate(x, y);
  oval(ctx, 0, 0, shadow, 4, '#19152278');
  if (enemy.attackAt != null) drawWindup(ctx, enemy, player, now);

  ctx.save();
  ctx.filter = now < enemy.hurtUntil ? 'brightness(1.65)' : 'none';
  bodies[type.id](ctx, motion);
  ctx.restore();

  const healthY = -height - 5;
  ctx.fillStyle = '#201c27';
  ctx.fillRect(-23, healthY, 46, 5);
  ctx.fillStyle = '#a3d485';
  ctx.fillRect(-23, healthY, 46 * hp / maxHP, 5);
  if (Math.hypot(player.x - x, player.y - y) < 170) {
    ctx.font = '600 12px system-ui';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1c1922';
    ctx.strokeText(type.name, 0, healthY - 5);
    ctx.fillStyle = '#eedcc4';
    ctx.fillText(type.name, 0, healthY - 5);
  }
  ctx.restore();
}

function oval(ctx, x, y, rx, ry, fill, stroke) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function polygon(ctx, points, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function eyes(ctx, y, color) {
  for (const x of [-6, 6]) oval(ctx, x, y, 2.5, 3.5, color);
}

function drawWindup(ctx, enemy, player, now) {
  const {attackRange, id, windupMs} = enemy.type;
  const charge = Math.max(0, 1 - (enemy.attackAt - now) / windupMs);
  if (id === 'wisp') {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const reach = Math.min(1, attackRange / (Math.hypot(dx, dy) || 1));
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(dx * reach, dy * reach);
    ctx.strokeStyle = `rgba(178, 221, 250, ${0.35 + 0.55 * charge})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.lineWidth = 2;
    oval(ctx, 0, 0, attackRange, attackRange * 0.4, '#e6a46624', '#edb773b0');
  }
}

function drawSlime(ctx, motion) {
  ctx.translate(0, motion * 2);
  const fill = ctx.createLinearGradient(0, -42, 0, 0);
  fill.addColorStop(0, '#c1f6a4');
  fill.addColorStop(0.45, '#72bc66');
  fill.addColorStop(1, '#285e44');
  ctx.beginPath();
  ctx.moveTo(-24, -5);
  ctx.bezierCurveTo(-32, -17, -19, -41, 0, -42);
  ctx.bezierCurveTo(19, -41, 32, -17, 24, -5);
  ctx.quadraticCurveTo(0, 5, -24, -5);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#345a3d';
  ctx.lineWidth = 2;
  ctx.stroke();
  oval(ctx, -10, -30, 7, 4, '#e4ffcb');
  eyes(ctx, -17, '#173a2d');
}

function drawBat(ctx, motion) {
  ctx.translate(0, -33 + motion * 4);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    polygon(ctx, [[0, 6], [12, -8], [34, -12 + motion * 12], [29, 7], [21, 3], [15, 12]], '#674887', '#271f39');
    ctx.restore();
  }
  polygon(ctx, [[-9, -4], [-10, -17], [-2, -10], [2, -10], [10, -17], [9, -4]], '#ac87c4', '#352546');
  oval(ctx, 0, 1, 9, 12, '#8d60aa', '#352546');
  eyes(ctx, 0, '#ffe0a7');
}

function drawBeetle(ctx, motion) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    for (const y of [-24, -15, -7]) {
      ctx.moveTo(14, y);
      ctx.lineTo(25 + motion * 3, y + 4);
      ctx.lineTo(27 - motion * 2, y + 9);
    }
    ctx.strokeStyle = '#726b70';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  oval(ctx, 0, -20, 22, 18, '#767782', '#393743');
  oval(ctx, 0, -23, 17, 13, '#a09aa2', '#524b55');
  oval(ctx, 0, -6, 12, 8, '#5b5966', '#363544');
  eyes(ctx, -7, '#e0b660');
}

function drawWisp(ctx, motion) {
  ctx.translate(0, -37 + motion * 4);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
  glow.addColorStop(0, '#f7ffff');
  glow.addColorStop(0.45, '#9fddebdc');
  glow.addColorStop(1, '#6db7e900');
  oval(ctx, 0, 0, 28, 28, glow);
  polygon(ctx, [[0, -17], [12, 1], [0, 19], [-12, 1]], '#ccf2fd', '#96c5da');
  oval(ctx, 16, 6 + motion * 6, 3, 3, '#a5e4fa');
  oval(ctx, -18, -4 - motion * 4, 2.5, 2.5, '#d1f5ff');
}

function drawGuardian(ctx, motion) {
  const accent = '#b99aee';
  const edge = '#3b324e';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    polygon(ctx, [[5, -19], [19, -17], [21, -2], [7, 0]], '#57516d', edge);
    polygon(ctx, [[12, -37], [22, -43], [30, -25 + motion * 2], [22, -16], [11, -22]], '#74638e', edge);
    ctx.restore();
  }
  polygon(ctx, [[-15, -19], [-18, -34], [-10, -48], [12, -47], [18, -34], [13, -18]], '#847499', edge);
  polygon(ctx, [[-10, -45], [-5, -60], [5, -65], [13, -56], [10, -45]], accent, edge);
  polygon(ctx, [[0, -43], [8, -33], [0, -23], [-8, -33]], '#e4c5fb', edge);
}
