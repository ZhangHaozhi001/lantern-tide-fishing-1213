// Procedural canvas art: fish, fisher, pier and sky furniture.
// Everything is drawn from shapes so the game ships with no image files.

export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawFish(ctx, species, x, y, size, angle, flip, wiggle, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  const L = size;
  const H = size * 0.42;
  const tailSwing = Math.sin(wiggle) * H * 0.35;

  // Tail fin.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.38, 0);
  ctx.lineTo(-L * 0.72, -H * 0.72 + tailSwing);
  ctx.lineTo(-L * 0.62, tailSwing * 0.4);
  ctx.lineTo(-L * 0.72, H * 0.72 + tailSwing);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-L * 0.18, -H * 0.42);
  ctx.quadraticCurveTo(L * 0.02, -H * 0.95, L * 0.22, -H * 0.4);
  ctx.quadraticCurveTo(0, -H * 0.22, -L * 0.18, -H * 0.42);
  ctx.fill();

  // Body.
  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.55, species.body);
  grad.addColorStop(1, "#f4ead2");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-L * 0.45, 0);
  ctx.quadraticCurveTo(-L * 0.1, -H * 0.62, L * 0.28, -H * 0.34);
  ctx.quadraticCurveTo(L * 0.52, -H * 0.1, L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.52, H * 0.14, L * 0.26, H * 0.38);
  ctx.quadraticCurveTo(-L * 0.12, H * 0.6, -L * 0.45, 0);
  ctx.fill();

  // Pattern, clipped to the body silhouette.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = species.fin;
  ctx.globalAlpha = alpha * 0.55;
  if (species.pattern === "bars") {
    for (let i = 0; i < 4; i++) {
      const bx = -L * 0.3 + i * L * 0.2;
      ctx.fillRect(bx, -H * 0.6, L * 0.07, H * 1.2);
    }
  } else if (species.pattern === "stripe") {
    ctx.fillRect(-L * 0.5, -H * 0.1, L * 1.05, H * 0.2);
  } else if (species.pattern === "spots") {
    const spots = [[-0.28, -0.18], [-0.05, 0.12], [0.14, -0.22], [0.3, 0.08], [-0.16, 0.28], [0.02, -0.34]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(sx * L, sy * H, L * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === "patch") {
    ctx.beginPath();
    ctx.ellipse(-L * 0.08, -H * 0.16, L * 0.2, H * 0.34, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(L * 0.3, H * 0.16, L * 0.13, H * 0.26, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = alpha;

  // Pectoral fin.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.08, H * 0.14);
  ctx.quadraticCurveTo(-L * 0.06, H * 0.62, L * 0.2, H * 0.5);
  ctx.quadraticCurveTo(L * 0.2, H * 0.24, L * 0.08, H * 0.14);
  ctx.fill();

  // Gill curve and eye.
  ctx.strokeStyle = "rgba(20,30,40,0.35)";
  ctx.lineWidth = Math.max(1, L * 0.018);
  ctx.beginPath();
  ctx.arc(L * 0.3, 0, H * 0.34, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = "#fffdf4";
  ctx.beginPath();
  ctx.arc(L * 0.38, -H * 0.12, L * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#14202c";
  ctx.beginPath();
  ctx.arc(L * 0.4, -H * 0.12, L * 0.03, 0, Math.PI * 2);
  ctx.fill();

  // The lantern angler and its elder carry a light.
  if (species.id === "lantern" || species.id === "leviathan") {
    ctx.strokeStyle = species.fin;
    ctx.lineWidth = Math.max(1.5, L * 0.02);
    ctx.beginPath();
    ctx.moveTo(L * 0.34, -H * 0.4);
    ctx.quadraticCurveTo(L * 0.62, -H * 0.95, L * 0.78, -H * 0.55);
    ctx.stroke();
    const glow = ctx.createRadialGradient(L * 0.78, -H * 0.5, 1, L * 0.78, -H * 0.5, L * 0.34);
    glow.addColorStop(0, "rgba(255,214,120,0.95)");
    glow.addColorStop(0.35, "rgba(255,178,84,0.45)");
    glow.addColorStop(1, "rgba(255,178,84,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(L * 0.78, -H * 0.5, L * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd678";
    ctx.beginPath();
    ctx.arc(L * 0.78, -H * 0.5, L * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawFisher(ctx, x, y, pose, time) {
  // pose: { lean, armAngle, rodBend } — the rod itself is drawn by main.
  ctx.save();
  ctx.translate(x, y);
  const bob = Math.sin(time * 1.6) * 1.2;
  ctx.translate(0, bob);
  ctx.rotate(pose.lean || 0);

  // Legs and boots.
  ctx.strokeStyle = "#2c3444";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-2, -52);
  ctx.lineTo(-14, -6);
  ctx.moveTo(6, -52);
  ctx.lineTo(16, -6);
  ctx.stroke();
  ctx.fillStyle = "#1d2431";
  ctx.fillRect(-24, -9, 20, 8);
  ctx.fillRect(8, -9, 20, 8);

  // Coat.
  const coat = ctx.createLinearGradient(0, -118, 0, -44);
  coat.addColorStop(0, "#c9542e");
  coat.addColorStop(1, "#9c3a1f");
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-17, -112);
  ctx.quadraticCurveTo(0, -122, 17, -112);
  ctx.lineTo(20, -46);
  ctx.quadraticCurveTo(0, -38, -20, -46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f0c75e";
  ctx.fillRect(-20, -58, 40, 6);

  // Scarf.
  ctx.fillStyle = "#f0c75e";
  ctx.beginPath();
  ctx.ellipse(0, -112, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, -108);
  ctx.quadraticCurveTo(-26 - Math.sin(time * 2.2) * 4, -88, -18, -72);
  ctx.lineTo(-6, -80);
  ctx.quadraticCurveTo(-8, -96, -4, -106);
  ctx.closePath();
  ctx.fill();

  // Head and hat.
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath();
  ctx.arc(2, -128, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#274b5c";
  ctx.beginPath();
  ctx.ellipse(2, -139, 22, 6, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(2, -140, 13, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#f0c75e";
  ctx.fillRect(-11, -143, 26, 4);
  // Eye, looking toward the water.
  ctx.fillStyle = "#1d2431";
  ctx.beginPath();
  ctx.arc(11, -128, 2, 0, Math.PI * 2);
  ctx.fill();

  // Arms reaching to the rod grip.
  const handX = 34;
  const handY = -96 + (pose.armLift || 0);
  ctx.strokeStyle = "#b84a28";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(10, -106);
  ctx.quadraticCurveTo(28, -104, handX, handY);
  ctx.moveTo(6, -100);
  ctx.quadraticCurveTo(22, -88, handX - 7, handY + 9);
  ctx.stroke();
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath();
  ctx.arc(handX, handY, 6, 0, Math.PI * 2);
  ctx.arc(handX - 7, handY + 9, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return { x: x + 34, y: y - 96 + (pose.armLift || 0) + bob };
}

export function drawPier(ctx, w, horizonY, time) {
  // Planks the fisher stands on, posts down into the water.
  const deckY = horizonY + 118;
  ctx.save();
  ctx.fillStyle = "#4a3524";
  for (const px of [40, 150, 262, 374]) {
    ctx.fillRect(px, deckY, 16, 150);
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    ctx.fillRect(px, deckY + 96 + Math.sin(time * 1.4 + px) * 3, 16, 5);
    ctx.fillStyle = "#4a3524";
  }
  const plankGrad = ctx.createLinearGradient(0, deckY - 14, 0, deckY + 12);
  plankGrad.addColorStop(0, "#8a6544");
  plankGrad.addColorStop(1, "#5d4028");
  ctx.fillStyle = plankGrad;
  ctx.fillRect(0, deckY - 14, 430, 26);
  ctx.strokeStyle = "rgba(30,18,8,0.45)";
  ctx.lineWidth = 2;
  for (let x = 34; x < 430; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, deckY - 14);
    ctx.lineTo(x, deckY + 12);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,220,170,0.20)";
  ctx.fillRect(0, deckY - 14, 430, 4);

  // Lantern post at the pier end.
  const lx = 402;
  ctx.fillStyle = "#33414f";
  ctx.fillRect(lx, deckY - 128, 8, 116);
  ctx.fillRect(lx - 4, deckY - 138, 30, 8);
  const flicker = 0.85 + Math.sin(time * 7.3) * 0.08 + Math.sin(time * 13.7) * 0.05;
  const glow = ctx.createRadialGradient(lx + 12, deckY - 116, 2, lx + 12, deckY - 116, 74);
  glow.addColorStop(0, `rgba(255,206,110,${0.75 * flicker})`);
  glow.addColorStop(1, "rgba(255,206,110,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx + 12, deckY - 116, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd678";
  roundedRect(ctx, lx + 2, deckY - 130, 20, 26, 5);
  ctx.fill();
  ctx.strokeStyle = "#33414f";
  ctx.lineWidth = 3;
  roundedRect(ctx, lx + 2, deckY - 130, 20, 26, 5);
  ctx.stroke();

  // Bucket and crate props.
  ctx.fillStyle = "#5c7a8a";
  ctx.beginPath();
  ctx.moveTo(96, deckY - 44);
  ctx.lineTo(132, deckY - 44);
  ctx.lineTo(126, deckY - 14);
  ctx.lineTo(102, deckY - 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#42586a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(114, deckY - 44, 17, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = "#7a5a38";
  ctx.fillRect(168, deckY - 46, 44, 32);
  ctx.strokeStyle = "rgba(30,18,8,0.5)";
  ctx.strokeRect(168, deckY - 46, 44, 32);
  ctx.beginPath();
  ctx.moveTo(168, deckY - 46);
  ctx.lineTo(212, deckY - 14);
  ctx.moveTo(212, deckY - 46);
  ctx.lineTo(168, deckY - 14);
  ctx.stroke();
  ctx.restore();
  return deckY;
}

export function drawLighthouse(ctx, x, y, time, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Rock.
  ctx.fillStyle = "#3d4a5c";
  ctx.beginPath();
  ctx.moveTo(-58, 0);
  ctx.lineTo(-30, -26);
  ctx.lineTo(34, -22);
  ctx.lineTo(62, 0);
  ctx.closePath();
  ctx.fill();
  // Tower stripes.
  const stripes = ["#e8e2d4", "#c9542e", "#e8e2d4", "#c9542e", "#e8e2d4"];
  stripes.forEach((color, i) => {
    ctx.fillStyle = color;
    const ty = -24 - (i + 1) * 26;
    const inset = i * 2.4;
    ctx.fillRect(-17 + inset, ty, 34 - inset * 2, 26);
  });
  ctx.fillStyle = "#274b5c";
  ctx.fillRect(-15, -168, 30, 16);
  ctx.beginPath();
  ctx.moveTo(-19, -168);
  ctx.lineTo(0, -188);
  ctx.lineTo(19, -168);
  ctx.closePath();
  ctx.fill();
  // Lamp and rotating beam.
  const beamAngle = Math.sin(time * 0.35) * 0.5 - 0.12;
  ctx.save();
  ctx.translate(0, -160);
  ctx.rotate(beamAngle);
  const beam = ctx.createLinearGradient(0, 0, -330, 0);
  beam.addColorStop(0, "rgba(255,226,150,0.5)");
  beam.addColorStop(1, "rgba(255,226,150,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-330, -34);
  ctx.lineTo(-330, 34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const glow = ctx.createRadialGradient(0, -160, 1, 0, -160, 34);
  glow.addColorStop(0, "rgba(255,230,160,0.95)");
  glow.addColorStop(1, "rgba(255,230,160,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -160, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBoat(ctx, x, y, time, flip = false) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 1.1 + x) * 3);
  if (flip) ctx.scale(-1, 1);
  ctx.rotate(Math.sin(time * 0.9 + x) * 0.02);
  ctx.fillStyle = "#6e4526";
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.lineTo(52, 0);
  ctx.lineTo(36, 20);
  ctx.lineTo(-34, 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#8a5a34";
  ctx.fillRect(-52, -6, 104, 8);
  ctx.strokeStyle = "#4a3524";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, -64);
  ctx.stroke();
  ctx.fillStyle = "#f2e3c9";
  ctx.beginPath();
  ctx.moveTo(3, -62);
  ctx.quadraticCurveTo(38, -36, 3, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#c9542e";
  ctx.beginPath();
  ctx.moveTo(-3, -56);
  ctx.quadraticCurveTo(-28, -36, -3, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
