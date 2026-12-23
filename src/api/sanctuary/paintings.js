// The two paintings on the wall: the Taj Mahal at dusk, and Lord Krishna
// playing the flute. Both are drawn by hand with the 2D canvas, in a soft
// painted style, and then given a little canvas grain and a vignette.

import { makeCanvas, toTexture, seeded } from "./textures.js";

function grain(g, w, h, seed) {
  const rand = seeded(seed);
  for (let i = 0; i < 9000; i++) {
    const v = rand() > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${0.02 + rand() * 0.035})`;
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
  const vignette = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.85);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.38)");
  g.fillStyle = vignette;
  g.fillRect(0, 0, w, h);
}

function ellipse(g, x, y, rx, ry, fill, rotation = 0) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  g.fill();
}

/** The Taj Mahal across its reflecting pool at sunset. Returns a texture. */
export function tajMahalPainting() {
  const W = 960, H = 640;
  const canvas = makeCanvas(W, H);
  const g = canvas.getContext("2d");
  const horizon = 300;

  // sky
  const sky = g.createLinearGradient(0, 0, 0, horizon + 40);
  sky.addColorStop(0, "#1f2d63");
  sky.addColorStop(0.35, "#6a4d8a");
  sky.addColorStop(0.65, "#e0787a");
  sky.addColorStop(1, "#ffc77a");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const sun = g.createRadialGradient(W / 2, horizon - 20, 5, W / 2, horizon - 20, 330);
  sun.addColorStop(0, "rgba(255,236,170,0.95)");
  sun.addColorStop(0.3, "rgba(255,190,120,0.5)");
  sun.addColorStop(1, "rgba(255,170,110,0)");
  g.fillStyle = sun;
  g.fillRect(0, 0, W, horizon + 60);

  // wisps of cloud
  const rand = seeded(2);
  for (let i = 0; i < 14; i++) {
    const x = rand() * W, y = 40 + rand() * 170, w = 90 + rand() * 200;
    ellipse(g, x, y, w, 6 + rand() * 9, `rgba(255,${170 + rand() * 60},${150 + rand() * 40},0.22)`);
  }

  // the building, on its own layer so it can be mirrored in the water
  const build = makeCanvas(W, H);
  const b = build.getContext("2d");
  const marble = (x0, x1) => {
    const m = b.createLinearGradient(x0, 0, x1, 0);
    m.addColorStop(0, "#d9cdbb");
    m.addColorStop(0.5, "#fbf2e2");
    m.addColorStop(1, "#cfc2ae");
    return m;
  };
  const cx = W / 2;

  // plinth
  b.fillStyle = marble(cx - 270, cx + 270);
  b.fillRect(cx - 270, horizon + 42, 540, 22);
  b.fillStyle = "rgba(120,90,70,0.35)";
  b.fillRect(cx - 270, horizon + 60, 540, 4);

  // red sandstone mosque and guest house
  for (const side of [-1, 1]) {
    const x = cx + side * 150 - 52;
    b.fillStyle = "#a9482f";
    b.fillRect(x, horizon + 6, 104, 38);
    b.fillStyle = "rgba(60,20,10,0.4)";
    for (let i = 0; i < 3; i++) b.fillRect(x + 12 + i * 32, horizon + 18, 14, 26);
    for (let i = 0; i < 3; i++) {
      ellipse(b, x + 19 + i * 32, horizon + 2, 12, 14, marble(x, x + 104));
      b.fillStyle = "#e9dcc3";
      b.fillRect(x + 18 + i * 32, horizon - 18, 2, 6);
    }
  }

  // minarets
  for (const side of [-1, 1]) {
    const x = cx + side * 238;
    b.fillStyle = marble(x - 11, x + 11);
    b.fillRect(x - 10, horizon - 120, 20, 168);
    for (const y of [horizon - 40, horizon - 80, horizon - 116]) {
      b.fillStyle = "#e6dac6";
      b.fillRect(x - 15, y, 30, 5);
    }
    b.fillStyle = "rgba(90,70,60,0.25)";
    b.fillRect(x + 4, horizon - 120, 6, 168);
    for (const dx of [-8, 0, 8]) b.fillRect(x + dx - 1, horizon - 112, 2, 12);
    ellipse(b, x, horizon - 134, 13, 14, marble(x - 13, x + 13));
    b.fillStyle = "#e9dcc3";
    b.fillRect(x - 1, horizon - 158, 2, 12);
  }

  // main block with its great arched recess
  b.fillStyle = marble(cx - 100, cx + 100);
  b.fillRect(cx - 100, horizon - 70, 200, 114);
  b.fillStyle = "rgba(255,255,255,0.12)";
  b.fillRect(cx - 100, horizon - 70, 6, 114);
  // chamfered corners
  b.fillStyle = "#cfc3ae";
  b.fillRect(cx - 100, horizon - 70, 12, 114);
  b.fillRect(cx + 88, horizon - 70, 12, 114);
  // central pointed arch
  const arch = (x, top, w, bottom, shade) => {
    b.fillStyle = shade;
    b.beginPath();
    b.moveTo(x - w / 2, bottom);
    b.lineTo(x - w / 2, top + w * 0.7);
    b.quadraticCurveTo(x - w / 2, top + w * 0.2, x, top);
    b.quadraticCurveTo(x + w / 2, top + w * 0.2, x + w / 2, top + w * 0.7);
    b.lineTo(x + w / 2, bottom);
    b.fill();
  };
  arch(cx, horizon - 60, 58, horizon + 44, "#5d4f63");
  arch(cx, horizon - 48, 40, horizon + 44, "#2c2433");
  for (const side of [-1, 1]) {
    arch(cx + side * 70, horizon - 34, 30, horizon + 44, "#6d5e70");
    arch(cx + side * 70, horizon - 6, 24, horizon + 44, "#3a3040");
    arch(cx + side * 70, horizon - 66, 22, horizon - 40, "#8a7d86");
  }
  // inlay border around the main arch
  b.strokeStyle = "rgba(70,60,70,0.5)";
  b.lineWidth = 2;
  b.strokeRect(cx - 40, horizon - 66, 80, 110);

  // roof parapet, chhatris and the great dome
  b.fillStyle = marble(cx - 100, cx + 100);
  b.fillRect(cx - 104, horizon - 78, 208, 10);
  for (const side of [-1, 1]) {
    for (const off of [58, 92]) {
      const x = cx + side * off;
      b.fillStyle = marble(x - 9, x + 9);
      b.fillRect(x - 8, horizon - 100, 16, 24);
      ellipse(b, x, horizon - 108, 11, 14, marble(x - 11, x + 11));
      b.fillStyle = "#e9dcc3";
      b.fillRect(x - 1, horizon - 130, 2, 10);
    }
  }
  // drum, then the bulbous dome
  b.fillStyle = marble(cx - 50, cx + 50);
  b.fillRect(cx - 48, horizon - 112, 96, 36);
  b.beginPath();
  b.moveTo(cx - 54, horizon - 108);
  b.bezierCurveTo(cx - 84, horizon - 150, cx - 56, horizon - 238, cx, horizon - 252);
  b.bezierCurveTo(cx + 56, horizon - 238, cx + 84, horizon - 150, cx + 54, horizon - 108);
  b.closePath();
  b.fillStyle = marble(cx - 70, cx + 70);
  b.fill();
  const shade = b.createLinearGradient(cx, 0, cx + 70, 0);
  shade.addColorStop(0, "rgba(120,90,90,0)");
  shade.addColorStop(1, "rgba(120,90,100,0.4)");
  b.fillStyle = shade;
  b.fill();
  // finial
  b.strokeStyle = "#f0d58a";
  b.lineWidth = 3;
  b.beginPath();
  b.moveTo(cx, horizon - 252);
  b.lineTo(cx, horizon - 292);
  b.stroke();
  b.beginPath();
  b.arc(cx, horizon - 272, 6, Math.PI * 0.2, Math.PI * 1.8);
  b.stroke();

  g.drawImage(build, 0, 0);

  // reflecting pool
  const water = g.createLinearGradient(0, horizon + 64, 0, H);
  water.addColorStop(0, "#c88aa0");
  water.addColorStop(0.35, "#6a5f9a");
  water.addColorStop(1, "#1d2b52");
  g.fillStyle = water;
  g.fillRect(0, horizon + 64, W, H - horizon - 64);
  g.save();
  g.globalAlpha = 0.42;
  g.translate(0, (horizon + 64) * 2);
  g.scale(1, -1);
  g.drawImage(build, 0, 0, W, horizon + 64, 0, 0, W, horizon + 64);
  g.restore();
  for (let i = 0; i < 70; i++) {
    const y = horizon + 70 + rand() * (H - horizon - 70);
    g.fillStyle = `rgba(255,${200 + rand() * 40},${170},${0.04 + rand() * 0.08})`;
    g.fillRect(rand() * W, y, 40 + rand() * 160, 1.5);
  }

  // lawns and paths either side, receding to the plinth
  for (const side of [-1, 1]) {
    g.fillStyle = "#2f4a3a";
    g.beginPath();
    g.moveTo(cx + side * 270, horizon + 64);
    g.lineTo(cx + side * 120, horizon + 64);
    g.lineTo(cx + side * 215, H);
    g.lineTo(cx + side * 520, H);
    g.fill();
    g.fillStyle = "#d9b78a";
    g.beginPath();
    g.moveTo(cx + side * 118, horizon + 64);
    g.lineTo(cx + side * 108, horizon + 64);
    g.lineTo(cx + side * 190, H);
    g.lineTo(cx + side * 218, H);
    g.fill();
    // cypress trees
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const x = cx + side * (215 + t * 150), base = horizon + 100 + t * 150;
      const h = 70 + t * 110, w = 10 + t * 18;
      ellipse(g, x, base - h / 2, w, h / 2, "#18362a");
      ellipse(g, x - w * 0.25, base - h / 2, w * 0.5, h / 2.2, "#24503a");
    }
  }

  // birds
  g.strokeStyle = "rgba(40,24,50,0.7)";
  g.lineWidth = 2;
  for (const [x, y] of [[180, 120], [215, 98], [760, 140], [800, 110], [690, 90]]) {
    g.beginPath();
    g.moveTo(x - 9, y);
    g.quadraticCurveTo(x - 4, y - 7, x, y);
    g.quadraticCurveTo(x + 4, y - 7, x + 9, y);
    g.stroke();
  }

  grain(g, W, H, 3);
  return toTexture(canvas);
}

function feather(g, x, y, scale, tilt) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.scale(scale, scale);
  g.strokeStyle = "#5c7a2d";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 120);
  g.quadraticCurveTo(-8, 40, 0, -30);
  g.stroke();
  for (let i = 0; i < 46; i++) {
    const t = i / 45, py = 110 - t * 150;
    const reach = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 34 + 6;
    g.strokeStyle = i % 3 ? "rgba(70,140,70,0.75)" : "rgba(30,120,130,0.75)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-3, py);
    g.lineTo(-reach, py - 8);
    g.moveTo(-3, py);
    g.lineTo(reach, py - 8);
    g.stroke();
  }
  ellipse(g, 0, -34, 26, 36, "#2d8a6e");
  ellipse(g, 0, -34, 20, 29, "#e0b83a");
  ellipse(g, 0, -34, 15, 22, "#1f5fa8");
  ellipse(g, 0, -33, 8, 13, "#0f8f86");
  ellipse(g, 0, -32, 4, 7, "#0b1d3a");
  g.restore();
}

/** Lord Krishna playing the flute, in a soft devotional-art style. */
export function krishnaPainting() {
  const W = 720, H = 900;
  const canvas = makeCanvas(W, H);
  const g = canvas.getContext("2d");
  const cx = 360;
  const skin = "#3f63b5";
  const skinLight = "#6f93e0";

  // night sky with a warm glow behind the head
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0e1740");
  bg.addColorStop(0.6, "#1d3a6e");
  bg.addColorStop(1, "#0d4a4a");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const rand = seeded(9);
  for (let i = 0; i < 90; i++) ellipse(g, rand() * W, rand() * 380, 1.2, 1.2, `rgba(255,245,210,${0.3 + rand() * 0.6})`);
  ellipse(g, 598, 112, 38, 38, "#fff3cf");
  ellipse(g, 612, 104, 34, 34, "#13204d");
  const aura = g.createRadialGradient(cx, 330, 20, cx, 330, 360);
  aura.addColorStop(0, "rgba(255,214,120,0.85)");
  aura.addColorStop(0.35, "rgba(255,170,80,0.35)");
  aura.addColorStop(1, "rgba(255,150,60,0)");
  g.fillStyle = aura;
  g.fillRect(0, 0, W, H);

  // kadamba branches framing the top corners
  g.strokeStyle = "#0b2a22";
  g.lineWidth = 9;
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? 0 : W;
    g.beginPath();
    g.moveTo(x0, 40);
    g.quadraticCurveTo(x0 - side * 120, 70, x0 - side * 220, 30);
    g.stroke();
    for (let i = 0; i < 16; i++) {
      const lx = x0 - side * (20 + i * 14), ly = 36 + Math.sin(i) * 14 + (i % 2) * 24;
      ellipse(g, lx, ly + 16, 12, 24, i % 3 ? "#14492f" : "#1d6a3f", (i % 2 ? 0.5 : -0.5));
    }
    ellipse(g, x0 - side * 70, 98, 14, 14, "#f6c548");
    ellipse(g, x0 - side * 130, 82, 11, 11, "#f2a93b");
  }

  // halo disc
  g.strokeStyle = "rgba(255,225,150,0.8)";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, 330, 170, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "rgba(255,225,150,0.35)";
  g.lineWidth = 10;
  g.beginPath();
  g.arc(cx, 330, 184, 0, Math.PI * 2);
  g.stroke();

  // body, shoulders and the yellow shawl
  const body = g.createLinearGradient(0, 440, 0, H);
  body.addColorStop(0, skinLight);
  body.addColorStop(0.3, skin);
  body.addColorStop(1, "#2a4690");
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(cx - 36, 420);
  g.bezierCurveTo(cx - 70, 450, cx - 190, 470, cx - 235, 540);
  g.bezierCurveTo(cx - 285, 640, cx - 270, 790, cx - 290, H);
  g.lineTo(cx + 290, H);
  g.bezierCurveTo(cx + 270, 790, cx + 285, 640, cx + 235, 540);
  g.bezierCurveTo(cx + 190, 470, cx + 70, 450, cx + 36, 420);
  g.closePath();
  g.fill();
  // neck
  g.fillStyle = skin;
  g.fillRect(cx - 36, 395, 72, 60);
  g.fillStyle = "rgba(10,20,60,0.35)";
  g.beginPath();
  g.ellipse(cx, 430, 60, 22, 0, 0, Math.PI);
  g.fill();

  // shawl across the chest and waist
  const shawl = g.createLinearGradient(0, 500, 0, H);
  shawl.addColorStop(0, "#f7cf3c");
  shawl.addColorStop(1, "#d9961c");
  g.fillStyle = shawl;
  g.beginPath();
  g.moveTo(cx - 230, 560);
  g.quadraticCurveTo(cx - 20, 700, cx + 260, 620);
  g.lineTo(cx + 290, H);
  g.lineTo(cx - 290, H);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(150,90,10,0.45)";
  g.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    g.beginPath();
    g.moveTo(cx - 210 + i * 60, 640 + i * 6);
    g.quadraticCurveTo(cx - 190 + i * 60, 760, cx - 220 + i * 62, H);
    g.stroke();
  }

  // pearls and the garland of wild flowers
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i <= 22; i++) {
      const t = i / 22, a = Math.PI * (0.12 + t * 0.76);
      ellipse(g, cx + Math.cos(a) * (66 + r * 14) * -1, 440 + Math.sin(a) * (56 + r * 18), 4.6, 4.6, "#fbf5e6");
    }
  }
  const colours = ["#e8465c", "#f6c548", "#f08a3c", "#ffffff", "#8b5bd6"];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const x = cx - 190 + t * 330, y = 520 + Math.sin(t * Math.PI) * 170;
    ellipse(g, x, y, 11, 11, colours[i % colours.length]);
    ellipse(g, x, y, 4, 4, "rgba(255,255,255,0.7)");
  }

  // flute arms: the near forearm crosses the chest, the far one rises from the right
  const arm = (x0, y0, x1, y1) => {
    g.lineCap = "round";
    g.strokeStyle = "#2f4f9e";
    g.lineWidth = 58;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo((x0 + x1) / 2 - 30, (y0 + y1) / 2 + 60, x1, y1);
    g.stroke();
    g.strokeStyle = skin;
    g.lineWidth = 50;
    g.stroke();
    g.strokeStyle = "rgba(150,185,255,0.35)";
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(x0 - 6, y0 - 8);
    g.quadraticCurveTo((x0 + x1) / 2 - 36, (y0 + y1) / 2 + 52, x1 - 4, y1 - 6);
    g.stroke();
  };
  arm(cx - 200, 700, cx + 90, 430);
  arm(cx + 230, 720, cx + 190, 458);
  // gold armlets
  for (const [x, y] of [[cx - 195, 690], [cx + 226, 700]]) {
    ellipse(g, x, y, 34, 12, "#f1c453", 0.6);
    ellipse(g, x, y, 34, 5, "#b3841d", 0.6);
  }

  // head: hair behind, then face
  ellipse(g, cx, 322, 98, 112, "#120f26");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) ellipse(g, cx + side * (92 - i * 3), 350 + i * 28, 21, 28, "#120f26");
  }
  for (const side of [-1, 1]) {
    ellipse(g, cx + side * 82, 342, 15, 26, skin);
    g.strokeStyle = "#f1c453";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx + side * 90, 380, 12, 0, Math.PI * 2);
    g.stroke();
    ellipse(g, cx + side * 90, 400, 4, 8, "#e8465c");
  }
  const face = g.createRadialGradient(cx - 20, 310, 10, cx, 330, 110);
  face.addColorStop(0, skinLight);
  face.addColorStop(1, skin);
  g.fillStyle = face;
  g.beginPath();
  g.moveTo(cx - 74, 300);
  g.bezierCurveTo(cx - 80, 400, cx - 36, 428, cx, 428);
  g.bezierCurveTo(cx + 36, 428, cx + 80, 400, cx + 74, 300);
  g.bezierCurveTo(cx + 70, 236, cx - 70, 236, cx - 74, 300);
  g.fill();

  // brows, lotus eyes, nose
  g.lineCap = "round";
  g.strokeStyle = "#0b0a1d";
  g.lineWidth = 4.5;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + side * 16, 303);
    g.quadraticCurveTo(cx + side * 42, 285, cx + side * 66, 301);
    g.stroke();
    const ex = cx + side * 40, ey = 322;
    g.fillStyle = "#f6f0e2";
    g.beginPath();
    g.moveTo(ex - 24, ey);
    g.quadraticCurveTo(ex, ey - 17, ex + 24, ey);
    g.quadraticCurveTo(ex, ey + 12, ex - 24, ey);
    g.fill();
    ellipse(g, ex, ey + 1, 8, 9, "#17142e");
    ellipse(g, ex - 2, ey - 2, 2.2, 2.2, "#ffffff");
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(ex - 26, ey + 1);
    g.quadraticCurveTo(ex, ey - 19, ex + 26, ey + 1);
    g.stroke();
  }
  g.strokeStyle = "rgba(10,20,70,0.5)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx - 5, 338);
  g.quadraticCurveTo(cx - 9, 362, cx - 2, 366);
  g.quadraticCurveTo(cx + 6, 368, cx + 8, 362);
  g.stroke();
  ellipse(g, cx - 14, 364, 2.4, 2.4, "#e8465c");
  ellipse(g, cx + 14, 364, 2.4, 2.4, "#e8465c");
  // lips
  g.fillStyle = "#c2475e";
  g.beginPath();
  g.ellipse(cx - 6, 396, 15, 6, -0.12, 0, Math.PI * 2);
  g.fill();

  // tilak
  g.fillStyle = "#e8465c";
  g.beginPath();
  g.moveTo(cx, 244);
  g.quadraticCurveTo(cx - 8, 270, cx - 3, 290);
  g.lineTo(cx + 3, 290);
  g.quadraticCurveTo(cx + 8, 270, cx, 244);
  g.fill();
  ellipse(g, cx, 296, 3.4, 3.4, "#f6c548");

  // crown and peacock feather
  feather(g, cx + 62, 232, 1.0, 0.35);
  g.fillStyle = "#e9b73c";
  g.beginPath();
  g.moveTo(cx - 80, 262);
  g.quadraticCurveTo(cx, 206, cx + 80, 262);
  g.lineTo(cx + 78, 280);
  g.quadraticCurveTo(cx, 240, cx - 78, 280);
  g.closePath();
  g.fill();
  g.fillStyle = "#b7841d";
  g.beginPath();
  g.moveTo(cx - 80, 278);
  g.quadraticCurveTo(cx, 238, cx + 80, 278);
  g.lineTo(cx + 79, 284);
  g.quadraticCurveTo(cx, 246, cx - 79, 284);
  g.fill();
  for (let i = -3; i <= 3; i++) {
    const jx = cx + i * 22, jy = 247 + Math.abs(i) * 5 + 4;
    ellipse(g, jx, jy, 5.5, 5.5, i % 2 ? "#e8465c" : "#2fb67a");
  }
  ellipse(g, cx, 230, 7, 7, "#fbf5e6");

  // the flute, from his lips out to the right
  g.save();
  g.translate(cx - 18, 398);
  g.rotate(0.2);
  const flute = g.createLinearGradient(0, -7, 0, 7);
  flute.addColorStop(0, "#d9a45a");
  flute.addColorStop(0.5, "#8c5a22");
  flute.addColorStop(1, "#5a3512");
  g.fillStyle = flute;
  g.fillRect(0, -7, 330, 14);
  g.fillStyle = "#f1c453";
  for (const x of [0, 120, 290, 322]) g.fillRect(x, -8, 6, 16);
  g.fillStyle = "#2a160a";
  for (let i = 0; i < 4; i++) ellipse(g, 150 + i * 28, 0, 4, 4, "#2a160a");
  g.restore();

  // hands on the flute
  for (const [x, y, r] of [[cx + 90, 430, 0.2], [cx + 190, 462, 0.2]]) {
    ellipse(g, x, y, 34, 24, skin, r);
    g.strokeStyle = "rgba(10,20,70,0.45)";
    g.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(x - 16 + i * 8, y - 8);
      g.lineTo(x - 18 + i * 8, y + 18);
      g.stroke();
    }
    ellipse(g, x - 4, y - 12, 18, 8, "rgba(160,190,255,0.35)", r);
  }

  // lotus flowers at the bottom corners
  for (const side of [-1, 1]) {
    const x = cx + side * 250, y = H - 40;
    for (let i = -3; i <= 3; i++) {
      g.save();
      g.translate(x + i * 16, y);
      g.rotate(i * 0.22);
      ellipse(g, 0, -34, 13, 38, i % 2 ? "#f4a7c3" : "#fbc9dc");
      g.restore();
    }
  }

  grain(g, W, H, 4);
  return toTexture(canvas);
}
