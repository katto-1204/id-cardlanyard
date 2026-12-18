/**
 * LanyardIdCard — Interactive 3D Die-Cut ID Card + Clear Polycarbonate Case +
 * Tactical Black-Chrome Carabiner + Dual Woven Satin Lanyard Strap with Verlet Physics.
 *
 * Dependency: Three.js (r128 through r170+ compatible; zero GSAP required)
 */

/* Canonical die-cut badge silhouette (normalized [u, v] in 0..1, clockwise) */
export const CARD_POLY = [
  [0.155, 0.000],
  [0.505, 0.000],
  [0.580, 0.056],
  [0.935, 0.056],
  [1.000, 0.105],
  [1.000, 0.850],
  [0.838, 0.980],
  [0.625, 0.980],
  [0.595, 1.000],
  [0.505, 1.000],
  [0.475, 0.976],
  [0.062, 0.976],
  [0.000, 0.928],
  [0.000, 0.308],
  [0.036, 0.275],
  [0.036, 0.242],
  [0.018, 0.225],
  [0.018, 0.065],
  [0.072, 0.016],
  [0.132, 0.016]
];

const WIN_POLY = [
  [86, 224], [142, 166], [938, 166], [994, 224],
  [994, 822], [938, 884], [142, 884], [86, 822]
];

export const DEFAULT_CARD = {
  name: 'ALEX RIVERA',
  badge: 'ITS CREATIVES',
  header: 'YEAR END PARTY',
  year: '2026',
  clueLabel: 'CLUE // ABOUT ME',
  bio: 'Building interactive 3D experiences, design systems, and kinetic motion.',
  metaLeftLabel: 'ROLE',
  metaLeftValue: 'Creative Dev',
  metaRightLabel: 'BADGE ID',
  metaRightValue: 'ID-0426',
  accentPrimary: '#E60012',
  accentSecondary: '#B8000E',
  accentDark: '#6E0008',
  accentGlow: '#FF2A1F',
  edgeColor: '#D5AA65',
  /* Front image options */
  logoImage: null,       // HTMLImageElement or null
  imageMode: 'logo',     // 'logo' (contain) | 'avatar' (circular portrait) | 'cover' (full bleed window)
  imageScale: 1.0,       // 0.5 .. 2.0
  imageOffsetY: 0,       // -120 .. 120 px
  logoFallbackText: 'YEAR END 2026',
  /* Back face options */
  backHeaderLeft: 'OFFICIAL PASS',
  backIdCode: 'ID // 2026',
  backPill: 'SECRET SANTA',
  backTitle: 'YEAR END PARTY',
  backSubtitle: 'CREATIVES × MEDIA TEAM  •  2026',
  backEdition: 'EDITION // 01',
  backEmblemTop: 'ITS CREATIVES',
  backEmblemBottom: 'CETSO MEDIA',
  backTopImage: null,
  backBottomImage: null
};

export const DEFAULT_LANYARD = {
  label: 'ITS CREATIVES',
  lines: ['YEAR END', 'SECRET SANTA', 'PARTY 2026'],
  stamp: '2026 — ITS × CETSO',
  accentPrimary: '#FF1F3D',
  accentSecondary: '#B8001D',
  carabinerBrand: 'ITS × CETSO',
  carabinerCode: '2026',
  carabinerTag: 'YEP',
  carabinerFinish: 'black-chrome' // 'black-chrome' | 'titanium' | 'gold'
};

/* ---------- Canvas 2D Helpers ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function seedRng(n) {
  let s = Math.max(1, Math.floor(n) % 2147483647);
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function polyPath(g, pts) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

function starPath(g, x, y, R, r, n, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const rad = i % 2 ? r : R;
    g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  g.closePath();
}

function linGrad(g, x0, y0, x1, y1, stops) {
  const l = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => l.addColorStop(i / Math.max(1, stops.length - 1), c));
  return l;
}

function radGrad(g, x, y, r0, r1, stops) {
  const l = g.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach((c, i) => l.addColorStop(i / Math.max(1, stops.length - 1), c));
  return l;
}

function withShadow(g, blur, offsetY, fn) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,.45)';
  g.shadowBlur = blur;
  g.shadowOffsetY = offsetY;
  fn();
  g.restore();
}

function drawText(g, font, str, x, y, size, weight, color, align = 'left', maxWidth) {
  g.font = `${weight} ${size}px ${font}`;
  g.fillStyle = color;
  g.textAlign = align;
  if (maxWidth) g.fillText(str, x, y, maxWidth);
  else g.fillText(str, x, y);
}

function fitFontSize(g, font, str, maxW, maxSz, minSz, weight) {
  let z = maxSz;
  g.font = `${weight} ${z}px ${font}`;
  while (z > minSz && g.measureText(str).width > maxW) {
    z -= 2;
    g.font = `${weight} ${z}px ${font}`;
  }
  return z;
}

function wrapLines(g, str, maxW) {
  const words = [];
  for (let w of String(str || '').split(/\s+/)) {
    if (!w) continue;
    while (g.measureText(w).width > maxW) {
      let i = w.length;
      while (i > 1 && g.measureText(w.slice(0, i)).width > maxW) i--;
      words.push(w.slice(0, i));
      w = w.slice(i);
    }
    words.push(w);
  }
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (cur && g.measureText(next).width > maxW) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export function traceCardPath(g, w, h, pad = 0, rad = 14, mirror = false) {
  const pts = CARD_POLY.map(([u, v]) => [
    pad + (mirror ? 1 - u : u) * (w - pad * 2),
    pad + v * (h - pad * 2)
  ]);
  const n = pts.length;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const d1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
    const r = Math.min(rad, d1 * 0.35, d2 * 0.35);
    const ax = p1[0] - ((p1[0] - p0[0]) / d1) * r;
    const ay = p1[1] - ((p1[1] - p0[1]) / d1) * r;
    const bx = p1[0] + ((p2[0] - p1[0]) / d2) * r;
    const by = p1[1] + ((p2[1] - p1[1]) / d2) * r;
    if (i === 0) g.moveTo(ax, ay);
    else g.lineTo(ax, ay);
    g.quadraticCurveTo(p1[0], p1[1], bx, by);
  }
  g.closePath();
}

export function drawIdCardFront(g, card, font) {
  const c = { ...DEFAULT_CARD, ...card };
  const R = seedRng(17);
  g.clearRect(0, 0, 1080, 1440);
  g.save();
  traceCardPath(g, 1080, 1440, 0, 14, false);
  g.clip();

  /* Obsidian chassis */
  g.fillStyle = linGrad(g, 0, 0, 1080, 1440, ['#14151A', '#0A0B0E', '#121318']);
  g.fillRect(0, 0, 1080, 1440);

  /* Ambient stepped kinetic bars */
  [
    [0, 0, 1080, 180, c.accentPrimary, '#0A0B0E'],
    [0, 820, 1080, 130, '#0A0B0E', c.accentSecondary]
  ].forEach(([x, y, w, h, cA, cB]) => {
    g.fillStyle = linGrad(g, x, y, x + w, y + h, [cA, cB]);
    g.globalAlpha = 0.32;
    g.fillRect(x, y, w, h);
    g.globalAlpha = 1;
  });

  /* Subtle diagonal carbon lines */
  g.strokeStyle = 'rgba(255,255,255,.045)';
  g.lineWidth = 2;
  for (let x = -1440; x < 1080; x += 22) {
    g.beginPath(); g.moveTo(x, 1440); g.lineTo(x + 1440, 0); g.stroke();
  }

  /* Top-left vibrant die-cut accent tab */
  g.fillStyle = linGrad(g, 0, 0, 180, 320, [c.accentGlow, c.accentPrimary, c.accentSecondary]);
  polyPath(g, [[0, 0], [176, 0], [176, 36], [96, 118], [52, 118], [52, 340], [0, 385]]);
  g.fill();

  /* Centerpiece chamfered artwork window */
  withShadow(g, 36, 16, () => { g.fillStyle = '#000'; polyPath(g, WIN_POLY); g.fill(); });
  g.save();
  polyPath(g, WIN_POLY);
  g.clip();

  g.fillStyle = radGrad(g, 540, 520, 40, 640, [c.accentPrimary, c.accentSecondary, c.accentDark, '#0A0A0D']);
  g.fillRect(0, 120, 1080, 800);

  /* Tapered sunburst rays */
  const cx = 540, cy = 525;
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18;
    const gr = g.createLinearGradient(cx, cy, cx + Math.cos(a) * 620, cy + Math.sin(a) * 620);
    gr.addColorStop(0, 'rgba(255,255,255,.12)');
    gr.addColorStop(0.55, 'rgba(255,255,255,.03)');
    gr.addColorStop(1, 'rgba(0,0,0,.42)');
    g.fillStyle = gr;
    polyPath(g, [
      [cx, cy],
      [cx + Math.cos(a - 0.038) * 700, cy + Math.sin(a - 0.038) * 700],
      [cx + Math.cos(a + 0.038) * 700, cy + Math.sin(a + 0.038) * 700]
    ]);
    g.fill();
  }

  /* Tech grid */
  g.strokeStyle = 'rgba(255,255,255,.055)';
  g.lineWidth = 1.5;
  for (let x = 120; x < 1000; x += 68) { g.beginPath(); g.moveTo(x, 160); g.lineTo(x, 890); g.stroke(); }
  for (let y = 200; y < 880; y += 68) { g.beginPath(); g.moveTo(80, y); g.lineTo(1000, y); g.stroke(); }

  /* Focused spotlight */
  g.fillStyle = radGrad(g, 540, 525, 16, 330, ['rgba(255,255,255,.18)', 'rgba(255,140,100,.08)', 'rgba(255,255,255,0)']);
  g.beginPath(); g.arc(540, 525, 330, 0, Math.PI * 2); g.fill();

  /* Center Logo / Portrait / Full-Window Cover Photo */
  const img = c.logoImage;
  const scale = clamp(Number(c.imageScale) || 1, 0.4, 2.5);
  const offY = clamp(Number(c.imageOffsetY) || 0, -200, 200);

  if (img && img.complete && img.naturalWidth) {
    const ratio = img.naturalWidth / img.naturalHeight;
    if (c.imageMode === 'cover') {
      const winW = 908, winH = 718;
      let dw, dh;
      if (ratio > winW / winH) { dh = winH * scale; dw = dh * ratio; }
      else { dw = winW * scale; dh = dw / ratio; }
      g.drawImage(img, 540 - dw / 2, 525 + offY - dh / 2, dw, dh);
      /* Subtle bottom gradient for crisp contrast */
      g.fillStyle = linGrad(g, 0, 560, 0, 884, ['rgba(0,0,0,0)', 'rgba(0,0,0,.48)']);
      g.fillRect(86, 560, 908, 330);
    } else if (c.imageMode === 'avatar') {
      const r = 242;
      withShadow(g, 34, 14, () => {
        g.fillStyle = '#0D0E12';
        g.beginPath(); g.arc(540, 525, r + 10, 0, Math.PI * 2); g.fill();
      });
      g.save();
      g.beginPath(); g.arc(540, 525, r, 0, Math.PI * 2); g.clip();
      const box = r * 2 * scale;
      const dw = ratio >= 1 ? box * ratio : box;
      const dh = ratio >= 1 ? box : box / ratio;
      g.drawImage(img, 540 - dw / 2, 525 + offY - dh / 2, dw, dh);
      g.restore();
      /* Metallic ring frame around avatar */
      g.strokeStyle = linGrad(g, 300, 285, 780, 765, ['#FFF2CC', c.accentGlow, '#EBCB85', c.accentPrimary]);
      g.lineWidth = 10;
      g.beginPath(); g.arc(540, 525, r + 4, 0, Math.PI * 2); g.stroke();
    } else {
      /* 'logo' contain mode */
      const maxS = 620 * scale;
      const dw = ratio >= 1 ? maxS : maxS * ratio;
      const dh = ratio >= 1 ? maxS / ratio : maxS;
      g.save();
      g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 32; g.shadowOffsetY = 12;
      g.drawImage(img, 540 - dw / 2, 525 + offY - dh / 2, dw, dh);
      g.restore();
    }
  } else {
    g.save();
    g.strokeStyle = 'rgba(255,255,255,.24)'; g.lineWidth = 4;
    g.beginPath(); g.arc(540, 515, 210, 0, Math.PI * 2); g.stroke();
    g.setLineDash([12, 12]);
    g.beginPath(); g.arc(540, 515, 248, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
    withShadow(g, 24, 10, () => {
      g.fillStyle = linGrad(g, 410, 385, 670, 645, ['#FFF6DC', '#F0CF8A', '#C8923E']);
      starPath(g, 540, 500, 128, 48, 4); g.fill();
    });
    const ini = (c.name || 'ID').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    drawText(g, font, ini, 540, 524, 72, 800, '#0D0E12', 'center');
    drawText(g, font, c.logoFallbackText || c.year, 540, 725, 34, 800, 'rgba(255,250,235,.88)', 'center');
    g.restore();
  }

  /* Tech crosshair + micro-barcode ticks */
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5;
  g.beginPath();
  g.arc(540, 212, 14, 0, Math.PI * 2);
  g.moveTo(516, 212); g.lineTo(564, 212);
  g.moveTo(540, 188); g.lineTo(540, 236);
  g.stroke();
  for (let y = 370; y < 680; y += 9) {
    g.fillStyle = `rgba(255,255,255,${y % 27 === 0 ? 0.55 : 0.22})`;
    g.fillRect(952, y, 22, y % 18 === 0 ? 4 : 2);
  }
  for (let i = 0; i < 36; i++) {
    const x = 115 + R() * 830, y = 195 + R() * 640, r = 1.5 + R() * R() * 4.5;
    g.fillStyle = `rgba(255,252,240,${0.28 + R() * 0.6})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  [[155, 240, 15], [910, 250, 17], [155, 795, 14], [910, 790, 15]].forEach(([x, y, r]) => {
    g.fillStyle = 'rgba(255,250,235,.9)';
    starPath(g, x, y, r, r * 0.3, 4); g.fill();
  });

  g.fillStyle = radGrad(g, 540, 520, 360, 640, ['rgba(0,0,0,0)', 'rgba(0,0,0,.38)']);
  g.fillRect(0, 140, 1080, 780);
  g.restore();

  /* Metallic inner window frame */
  g.lineJoin = 'round';
  polyPath(g, WIN_POLY);
  g.strokeStyle = linGrad(g, 86, 166, 994, 884, [c.accentGlow, '#FFF2CC', c.accentPrimary, '#EBCB85', c.accentSecondary]);
  g.lineWidth = 8;
  g.stroke();

  /* Top header metadata */
  drawText(g, font, (c.header || '').toUpperCase(), 112, 132, 32, 800, '#FFFFFF');
  g.fillStyle = c.accentPrimary; starPath(g, 958, 122, 20, 7, 4); g.fill();

  /* Lower Identity Deck */
  withShadow(g, 30, -8, () => {
    g.fillStyle = linGrad(g, 0, 880, 1080, 1440, ['#1A1C22', '#0D0E12']);
    polyPath(g, [[0, 922], [1080, 862], [1080, 1440], [0, 1440]]);
    g.fill();
  });

  g.strokeStyle = linGrad(g, 0, 922, 1080, 862, [c.accentPrimary, c.accentGlow, c.accentPrimary]);
  g.lineWidth = 8;
  g.beginPath(); g.moveTo(0, 922); g.lineTo(1080, 862); g.stroke();

  /* Name + Slanted Team Ribbon */
  const nameSz = fitFontSize(g, font, c.name || 'NAME', 490, 118, 44, 800);
  withShadow(g, 16, 6, () => drawText(g, font, c.name || 'NAME', 78, 1054, nameSz, 800, '#FFFFFF', 'left', 500));

  const ribbonPoly = [[620, 984], [1006, 984], [984, 1056], [598, 1056]];
  withShadow(g, 14, 6, () => {
    g.fillStyle = linGrad(g, 598, 984, 1006, 1056, [c.accentPrimary, c.accentSecondary]);
    polyPath(g, ribbonPoly); g.fill();
  });
  g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = 2; polyPath(g, ribbonPoly); g.stroke();
  const badgeUpper = (c.badge || '').toUpperCase();
  drawText(g, font, badgeUpper, 804, 1030, fitFontSize(g, font, badgeUpper, 340, 26, 17, 800), 800, '#FFFFFF', 'center', 348);

  /* Bottom-right chamfered accent corner */
  g.fillStyle = linGrad(g, 790, 1096, 1080, 1440, [c.accentGlow, c.accentPrimary, c.accentSecondary]);
  polyPath(g, [[838, 1104], [1080, 1104], [1080, 1440], [728, 1440]]); g.fill();
  drawText(g, font, c.year || '2026', 926, 1206, 38, 800, '#FFFFFF', 'center');
  g.fillStyle = '#FFFFFF'; starPath(g, 926, 1262, 28, 10, 4); g.fill();

  /* Frosted editorial bio/details panel */
  const fb = [[76, 1104], [818, 1104], [818, 1272], [744, 1354], [76, 1354]];
  const fbIn = [[88, 1116], [806, 1116], [806, 1266], [738, 1342], [88, 1342]];
  withShadow(g, 20, 8, () => {
    g.fillStyle = linGrad(g, 76, 1104, 818, 1354, ['#FAF9F5', '#ECE9E1']);
    polyPath(g, fb); g.fill();
  });
  g.save(); polyPath(g, fb); g.clip();
  for (let i = 0; i < 420; i++) {
    g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.025)' : 'rgba(255,255,255,.45)';
    g.fillRect(80 + R() * 734, 1108 + R() * 242, 2, 2);
  }
  g.restore();
  g.strokeStyle = 'rgba(20,24,22,.14)'; g.lineWidth = 2.5; polyPath(g, fbIn); g.stroke();

  const hasExtra = !!(c.metaLeftValue || c.metaRightValue);
  g.fillStyle = c.accentPrimary;
  roundRectPath(g, 106, 1134, 7, hasExtra ? 102 : 186, 4); g.fill();
  drawText(g, font, (c.clueLabel || 'ABOUT').toUpperCase(), 128, 1152, 16, 800, '#747882', 'left');

  const maxH = hasExtra ? 82 : 148;
  let lines = [], sz = hasExtra ? 34 : 40;
  for (; sz >= 20; sz -= 2) {
    g.font = `700 ${sz}px ${font}`;
    lines = wrapLines(g, c.bio || '', 646);
    if (lines.length * sz * 1.2 <= maxH) break;
  }
  const lh = sz * 1.2;
  const maxLines = Math.max(1, Math.floor(maxH / lh));
  const used = Math.min(maxLines, lines.length);
  const blockCenterY = hasExtra ? 1196 : 1244;
  const topY = blockCenterY - (used * lh) / 2 + sz * 0.88;
  lines.slice(0, maxLines).forEach((line, i) => {
    const suffix = i === maxLines - 1 && lines.length > maxLines ? '…' : '';
    drawText(g, font, line + suffix, 128, topY + i * lh, sz, 700, '#14151A', 'left', 652);
  });

  if (hasExtra) {
    g.strokeStyle = 'rgba(20,24,22,.14)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(106, 1254); g.lineTo(786, 1254); g.stroke();
    g.beginPath(); g.moveTo(474, 1268); g.lineTo(474, 1328); g.stroke();

    drawText(g, font, (c.metaLeftLabel || 'ROLE').toUpperCase(), 106, 1280, 14, 800, c.accentSecondary, 'left');
    drawText(g, font, c.metaLeftValue || '—', 106, 1314, fitFontSize(g, font, c.metaLeftValue || '—', 348, 24, 16, 800), 800, '#14151A', 'left', 352);

    drawText(g, font, (c.metaRightLabel || 'ID').toUpperCase(), 494, 1280, 14, 800, c.accentSecondary, 'left');
    drawText(g, font, c.metaRightValue || '—', 494, 1314, fitFontSize(g, font, c.metaRightValue || '—', 232, 24, 16, 800), 800, '#14151A', 'left', 236);
  }

  g.fillStyle = linGrad(g, 0, 0, 1080, 1440, ['rgba(255,255,255,.09)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.1)']);
  g.fillRect(0, 0, 1080, 1440);
  g.restore();

  /* Metallic outer trim frame */
  g.save();
  traceCardPath(g, 1080, 1440, 0, 14, false); g.clip();
  g.strokeStyle = linGrad(g, 0, 0, 1080, 1440, [c.accentPrimary, '#FFF0C4', c.accentGlow, '#D5AA65', c.accentPrimary]);
  g.lineWidth = 24;
  traceCardPath(g, 1080, 1440, 1, 14, false); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.32)'; g.lineWidth = 2.5;
  traceCardPath(g, 1080, 1440, 22, 11, false); g.stroke();
  g.restore();
}

export function drawIdCardBack(g, card, font) {
  const c = { ...DEFAULT_CARD, ...card };
  g.clearRect(0, 0, 1080, 1440);
  g.save();
  traceCardPath(g, 1080, 1440, 0, 14, true); g.clip();

  g.fillStyle = linGrad(g, 0, 0, 1080, 1440, ['#13151B', '#090A0D', '#0E1015']);
  g.fillRect(0, 0, 1080, 1440);

  g.fillStyle = 'rgba(255,255,255,.075)';
  for (let y = 120; y < 1340; y += 42) {
    for (let x = 70; x < 1020; x += 42) g.fillRect(x, y, 3, 3);
  }

  g.fillStyle = radGrad(g, 240, 420, 20, 460, [c.accentPrimary + '42', 'rgba(0,0,0,0)']);
  g.fillRect(0, 0, 1080, 1440);
  g.fillStyle = radGrad(g, 840, 960, 20, 460, [c.accentGlow + '38', 'rgba(0,0,0,0)']);
  g.fillRect(0, 0, 1080, 1440);

  g.fillStyle = linGrad(g, 900, 0, 1080, 360, [c.accentPrimary, c.accentGlow]);
  polyPath(g, [[904, 0], [1080, 0], [1080, 380], [1028, 336], [1028, 118], [984, 118], [904, 36]]);
  g.fill();

  drawText(g, font, (c.backHeaderLeft || 'OFFICIAL PASS').toUpperCase(), 94, 152, 24, 800, 'rgba(255,255,255,.55)');
  drawText(g, font, c.backIdCode || 'ID // 2026', 94, 188, 28, 800, '#FFFFFF');
  g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 2.5;
  g.beginPath(); g.arc(540, 162, 16, 0, Math.PI * 2); g.moveTo(512, 162); g.lineTo(568, 162); g.moveTo(540, 134); g.lineTo(540, 190); g.stroke();

  g.fillStyle = 'rgba(255,255,255,.1)'; roundRectPath(g, 738, 136, 212, 46, 23); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.24)'; g.lineWidth = 2; roundRectPath(g, 738, 136, 212, 46, 23); g.stroke();
  drawText(g, font, (c.backPill || 'ALL ACCESS').toUpperCase(), 844, 167, 20, 800, '#FFFFFF', 'center', 190);

  const box = [[86, 290], [148, 230], [932, 230], [994, 290], [994, 1024], [932, 1084], [148, 1084], [86, 1024]];
  withShadow(g, 34, 14, () => {
    g.fillStyle = linGrad(g, 86, 230, 994, 1084, ['rgba(24,26,34,.92)', 'rgba(11,12,16,.96)']);
    polyPath(g, box); g.fill();
  });
  g.save(); polyPath(g, box); g.clip();

  g.fillStyle = linGrad(g, 86, 230, 994, 1084, ['rgba(255,255,255,.08)', 'rgba(255,255,255,0)', 'rgba(255,255,255,.05)', 'rgba(255,255,255,0)']);
  g.fillRect(86, 230, 908, 854);

  /* Upper half */
  g.fillStyle = radGrad(g, 540, 445, 10, 290, [c.accentPrimary + '55', 'rgba(0,0,0,0)']);
  g.fillRect(86, 230, 908, 430);
  if (c.backTopImage && c.backTopImage.complete && c.backTopImage.naturalWidth) {
    const ratio = c.backTopImage.naturalWidth / c.backTopImage.naturalHeight;
    const maxS = 340, dw = ratio >= 1 ? maxS : maxS * ratio, dh = ratio >= 1 ? maxS / ratio : maxS;
    g.drawImage(c.backTopImage, 540 - dw / 2, 445 - dh / 2, dw, dh);
  } else {
    drawText(g, font, (c.backEmblemTop || 'ITS CREATIVES').toUpperCase(), 540, 465, 56, 800, '#FFFFFF', 'center', 760);
  }

  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(156, 658); g.lineTo(476, 658); g.moveTo(604, 658); g.lineTo(924, 658); g.stroke();
  g.fillStyle = linGrad(g, 502, 620, 578, 696, [c.accentPrimary, c.accentGlow]);
  g.beginPath(); g.arc(540, 658, 36, 0, Math.PI * 2); g.fill();
  drawText(g, font, '×', 540, 673, 46, 800, '#FFFFFF', 'center');

  /* Lower half */
  g.fillStyle = radGrad(g, 540, 872, 10, 290, [c.accentGlow + '4A', 'rgba(0,0,0,0)']);
  g.fillRect(86, 658, 908, 426);
  if (c.backBottomImage && c.backBottomImage.complete && c.backBottomImage.naturalWidth) {
    const ratio = c.backBottomImage.naturalWidth / c.backBottomImage.naturalHeight;
    const maxS = 340, dw = ratio >= 1 ? maxS : maxS * ratio, dh = ratio >= 1 ? maxS / ratio : maxS;
    g.drawImage(c.backBottomImage, 540 - dw / 2, 872 - dh / 2, dw, dh);
  } else {
    drawText(g, font, (c.backEmblemBottom || 'CETSO MEDIA').toUpperCase(), 540, 888, 52, 800, '#FFFFFF', 'center', 760);
  }

  for (let y = 340; y < 980; y += 14) {
    g.fillStyle = `rgba(255,255,255,${y % 42 === 0 ? 0.35 : 0.12})`;
    g.fillRect(108, y, 16, 2); g.fillRect(956, y, 16, 2);
  }
  g.restore();

  g.lineJoin = 'round'; polyPath(g, box);
  g.strokeStyle = linGrad(g, 86, 230, 994, 1084, [c.accentPrimary, 'rgba(255,255,255,.55)', c.accentGlow]);
  g.lineWidth = 4; g.stroke();

  g.save(); polyPath(g, [[0, 1140], [230, 1140], [320, 1440], [0, 1440]]); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 9;
  for (let k = -240; k < 460; k += 24) { g.beginPath(); g.moveTo(k, 1130); g.lineTo(k + 320, 1450); g.stroke(); }
  g.restore();

  drawText(g, font, (c.backTitle || 'YEAR END PARTY').toUpperCase(), 330, 1188, 42, 800, '#FFFFFF', 'left', 460);
  drawText(g, font, c.backSubtitle || '', 330, 1230, 22, 700, 'rgba(255,255,255,.58)', 'left', 640);
  for (let x = 330; x < 986; x += 11) {
    g.fillStyle = `rgba(255,255,255,${x % 33 === 0 ? 0.72 : x % 22 === 0 ? 0.45 : 0.2})`;
    g.fillRect(x, 1266, x % 33 === 0 ? 5 : 2.5, 58);
  }
  drawText(g, font, c.backEdition || 'EDITION // 01', 986, 1188, 22, 800, 'rgba(255,255,255,.5)', 'right');
  g.restore();

  g.save();
  traceCardPath(g, 1080, 1440, 0, 14, true); g.clip();
  g.strokeStyle = linGrad(g, 0, 0, 1080, 1440, ['#E8ECF2', '#4A4E58', '#FFFFFF', '#2A2D36', '#D8DEE8']);
  g.lineWidth = 22; traceCardPath(g, 1080, 1440, 1, 14, true); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 2; traceCardPath(g, 1080, 1440, 22, 11, true); g.stroke();
  g.restore();
}

export function drawStrapTexture(g, lanyard, font) {
  const l = { ...DEFAULT_LANYARD, ...lanyard };
  const c1 = l.accentPrimary;
  const c2 = l.accentSecondary;
  const blk = '#090A0D';

  g.fillStyle = blk;
  g.fillRect(0, 0, 1536, 192);

  /* Zone A (0..420): Festival radial sunburst medallion */
  g.save();
  g.beginPath(); g.rect(0, 0, 420, 192); g.clip();
  const cx = 210, cy = 96;
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    const gr = g.createLinearGradient(cx, cy, cx + Math.cos(a) * 230, cy + Math.sin(a) * 230);
    gr.addColorStop(0, blk); gr.addColorStop(0.28, c2); gr.addColorStop(0.78, c1); gr.addColorStop(1, blk);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a - 0.052) * 240, cy + Math.sin(a - 0.052) * 240);
    g.lineTo(cx + Math.cos(a + 0.052) * 240, cy + Math.sin(a + 0.052) * 240);
    g.closePath();
    g.fill();
  }
  g.fillStyle = 'rgba(9,10,13,.45)';
  g.beginPath(); g.arc(cx, cy, 56, 0, Math.PI * 2); g.fill();
  drawText(g, font, (l.label || '').toUpperCase(), cx, 110, 40, 800, '#FFFFFF', 'center', 380);
  g.restore();

  /* Zone B (420..1020): Stepped kinetic horizontal gradient blocks */
  [
    { y: 0, h: 48, split: 740, rev: false },
    { y: 48, h: 48, split: 860, rev: true },
    { y: 96, h: 48, split: 660, rev: false },
    { y: 144, h: 48, split: 800, rev: true }
  ].forEach(b => {
    const g1 = g.createLinearGradient(420, 0, b.split, 0);
    g1.addColorStop(0, b.rev ? blk : c1); g1.addColorStop(0.72, c2); g1.addColorStop(1, b.rev ? c1 : blk);
    g.fillStyle = g1; g.fillRect(420, b.y, b.split - 420, b.h);

    const g2 = g.createLinearGradient(b.split, 0, 1020, 0);
    g2.addColorStop(0, b.rev ? c1 : blk); g2.addColorStop(0.7, c2); g2.addColorStop(1, b.rev ? blk : c1);
    g.fillStyle = g2; g.fillRect(b.split, b.y, 1020 - b.split, b.h);
  });

  g.save();
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
  const lines = l.lines || DEFAULT_LANYARD.lines;
  drawText(g, font, (lines[0] || '').toUpperCase(), 456, 66, 44, 800, '#FFFFFF', 'left', 460);
  drawText(g, font, (lines[1] || '').toUpperCase(), 456, 114, 44, 800, '#FFFFFF', 'left', 480);
  drawText(g, font, (lines[2] || '').toUpperCase(), 456, 162, 42, 800, '#FFFFFF', 'left', 460);
  g.restore();

  /* Zone C (1020..1536): Offset pixel-step blocks + edition stamp */
  [
    { y: 0, h: 48, x0: 1020, x1: 1210 },
    { y: 48, h: 48, x0: 1090, x1: 1360 },
    { y: 96, h: 48, x0: 1020, x1: 1290 },
    { y: 144, h: 48, x0: 1140, x1: 1420 }
  ].forEach((b, idx) => {
    const gr = g.createLinearGradient(b.x0, 0, b.x1, 0);
    gr.addColorStop(0, idx % 2 ? c1 : blk);
    gr.addColorStop(1, idx % 2 ? blk : c1);
    g.fillStyle = gr; g.fillRect(b.x0, b.y, b.x1 - b.x0, b.h);
  });
  const fadeEnd = g.createLinearGradient(1320, 0, 1536, 0);
  fadeEnd.addColorStop(0, c2); fadeEnd.addColorStop(1, blk);
  g.fillStyle = fadeEnd; g.fillRect(1320, 0, 216, 192);
  drawText(g, font, l.stamp || '', 1278, 108, 32, 700, '#FFFFFF', 'center', 440);

  /* Fine woven satin diagonal twill texture & edge stitching */
  g.strokeStyle = 'rgba(255,255,255,.045)'; g.lineWidth = 2;
  for (let x = -192; x < 1536; x += 8) {
    g.beginPath(); g.moveTo(x, 192); g.lineTo(x + 192, 0); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(0, 0, 1536, 4);
  g.fillRect(0, 188, 1536, 4);
}

const CARABINER_FINISHES = {
  'black-chrome': { body: 0x090a0d, plate: 0x111318, rough: 0.07 },
  titanium:       { body: 0x697280, plate: 0x454c58, rough: 0.16 },
  gold:           { body: 0xc59a4a, plate: 0x9b742c, rough: 0.14 }
};

/* ---------- Main 3D Component Class ---------- */
export class LanyardIdCard {
  constructor(THREE, options = {}) {
    this.THREE = THREE;
    this.container = options.container;
    if (!this.container) throw new Error('LanyardIdCard requires a `container` DOM element.');

    this.font = options.fontFamily || '"Plus Jakarta Sans", system-ui, sans-serif';
    this.cardData = { ...DEFAULT_CARD, ...(options.card || {}) };
    this.lanyardData = { ...DEFAULT_LANYARD, ...(options.lanyard || {}) };
    this.showCase = options.showCase !== false;
    this.cardScaleMultiplier = options.cardScale || 1;
    this.anchorOffsetX = options.anchorX || 0;
    this.onFlip = options.onFlip || null;
    this.onReveal = options.onReveal || null;
    this.customDrawFront = options.drawFront || null;
    this.customDrawBack = options.drawBack || null;

    /* Animation & Physics tuning state */
    this.autoSpin = !!options.autoSpin;
    this.autoSpinSpeed = options.autoSpinSpeed || 0.012;
    this.breezeStrength = options.breeze !== undefined ? options.breeze : 1.0;
    this.physicsPreset = options.physicsPreset || 'realistic'; // 'realistic' | 'floaty' | 'snappy'
    this._anim = null;
    this._auraAlpha = 0;
    this._raysAlpha = 0;
    this._auraScale = 0.6;
    this._dropOffsetY = 0;
    this._camTiltZ = 0;
    this._camZoomOffset = 0;

    this.N = 12;
    this.M = 40;
    this.chain = [];
    this.straps = [];
    this.destroyed = false;

    this.flipTarget = 0;
    this.flipAngle = 0;
    this.flipVel = 0;
    this.ry = options.initialSwing !== false ? 0.18 : 0;
    this.rv = options.initialSwing !== false ? -0.042 : 0;
    this.fs = 0;
    this.vfs = options.initialSwing !== false ? 0.016 : 0;
    this.fx = options.initialSwing !== false ? -0.09 : 0;
    this.vfx = 0;
    this.prevVx = 0; this.prevVy = 0; this.prevVz = 0;

    this.down = false;
    this.lx = 0; this.ly = 0;
    this.pVx = 0; this.pVy = 0;
    this.grab = null;
    this.gt = { x: 0, y: 0, z: 0 };

    this.acc = 0;
    this.lastTime = performance.now();
    this.seg = 0.24;
    this.hw = 4; this.hh = 3; this.wide = true;
    this.AX = 0; this.AY = 4; this.CO = 1.74;
    this.baseZ = 9;

    this.hookWorld = new THREE.Vector3();
    this.cardOffset = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.hitPt = new THREE.Vector3();

    this._initRenderer();
    this._buildScene();
    this._bindEvents();
    this.resize();
    this._resetChain(options.initialSwing !== false);
    this._loop();
  }

  _setSRGB(texOrRenderer, isRenderer = false) {
    const TH = this.THREE;
    if (isRenderer) {
      if ('outputColorSpace' in texOrRenderer && TH.SRGBColorSpace) texOrRenderer.outputColorSpace = TH.SRGBColorSpace;
      else if ('outputEncoding' in texOrRenderer && TH.sRGBEncoding) texOrRenderer.outputEncoding = TH.sRGBEncoding;
    } else {
      if ('colorSpace' in texOrRenderer && TH.SRGBColorSpace) texOrRenderer.colorSpace = TH.SRGBColorSpace;
      else if ('encoding' in texOrRenderer && TH.sRGBEncoding) texOrRenderer.encoding = TH.sRGBEncoding;
    }
  }

  _canvasTex(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    drawFn(c.getContext('2d'));
    const t = new this.THREE.CanvasTexture(c);
    this._setSRGB(t, false);
    t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return t;
  }

  _initRenderer() {
    const TH = this.THREE;
    this.renderer = new TH.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this._setSRGB(this.renderer, true);
    this.canvas = this.renderer.domElement;
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;background:transparent;touch-action:none';
    this.container.appendChild(this.canvas);

    this.scene = new TH.Scene();
    this.scene.background = null;
    this.camera = new TH.PerspectiveCamera(35, 1, 0.1, 60);
    this.scene.add(new TH.AmbientLight(0xffffff, 0.65));

    const keyLight = new TH.DirectionalLight(0xfff6ea, 0.58);
    keyLight.position.set(-2, 3, 5);
    this.scene.add(keyLight);

    const rimLight = new TH.DirectionalLight(0xd5aa65, 0.28);
    rimLight.position.set(3, -1, 3);
    this.scene.add(rimLight);
  }

  _makeEnvMap() {
    const TH = this.THREE;
    const eq = this._canvasTex(1024, 512, g => {
      const b = g.createLinearGradient(0, 0, 0, 512);
      b.addColorStop(0, '#dcd8d2'); b.addColorStop(0.45, '#52565e'); b.addColorStop(1, '#111318');
      g.fillStyle = b; g.fillRect(0, 0, 1024, 512);
      [
        [180, 170, 55, 220, 0.95], [840, 180, 52, 215, 0.92],
        [512, 95, 220, 48, 0.82], [650, 260, 85, 160, 0.65], [340, 240, 75, 150, 0.58]
      ].forEach(([x, y, rx, ry_, a]) => {
        g.save(); g.translate(x, y); g.scale(rx, ry_);
        const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        r.addColorStop(0, `rgba(255,255,255,${a})`);
        r.addColorStop(0.55, `rgba(255,250,242,${a * 0.45})`);
        r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore();
      });
    });
    const pmrem = new TH.PMREMGenerator(this.renderer);
    const env = pmrem.fromEquirectangular(eq).texture;
    eq.dispose(); pmrem.dispose();
    return env;
  }

  _makePaperBump() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    for (let y = 0; y < 256; y += 2) {
      for (let x = 0; x < 256; x += 2) {
        const v = (110 + Math.random() * 36) | 0;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x, y, 2, 2);
      }
    }
    const t = new this.THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = this.THREE.RepeatWrapping;
    t.repeat.set(3, 4);
    return t;
  }

  _rrShape(w, h, r) {
    const s = new this.THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  _dieCutShape(w, h, rad = 0.02, mirror = false) {
    const pts = CARD_POLY.map(([u, v]) => [((mirror ? 1 - u : u) - 0.5) * w, (0.5 - v) * h]);
    const s = new this.THREE.Shape(), n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const d1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
      const d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
      const r = Math.min(rad, d1 * 0.35, d2 * 0.35);
      const ax = p1[0] - ((p1[0] - p0[0]) / d1) * r;
      const ay = p1[1] - ((p1[1] - p0[1]) / d1) * r;
      const bx = p1[0] + ((p2[0] - p1[0]) / d2) * r;
      const by = p1[1] + ((p2[1] - p1[1]) / d2) * r;
      if (i === 0) s.moveTo(ax, ay);
      else s.lineTo(ax, ay);
      s.quadraticCurveTo(p1[0], p1[1], bx, by);
    }
    s.closePath();
    return s;
  }

  _drawSpineCanvas(g) {
    g.fillStyle = '#0c0d10'; g.fillRect(0, 0, 128, 512);
    g.save(); g.translate(64, 275); g.rotate(-Math.PI / 2);
    drawText(g, this.font, (this.lanyardData.carabinerBrand || 'STUDIO').toUpperCase(), 0, 16, 44, 800, '#FFFFFF', 'center', 400);
    g.restore();
  }

  _drawGateCanvas(g) {
    g.fillStyle = '#0e1014'; g.fillRect(0, 0, 128, 512);
    g.save(); g.translate(64, 256); g.rotate(-Math.PI / 2);
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(-95, -2, 180, 4);
    drawText(g, this.font, this.lanyardData.carabinerCode || '2026', 142, 12, 34, 800, '#FFFFFF', 'center', 120);
    drawText(g, this.font, this.lanyardData.carabinerTag || 'YEP', -145, 12, 30, 800, 'rgba(255,255,255,.85)', 'center', 100);
    g.restore();
  }

  _buildScene() {
    const TH = this.THREE;
    this.env = this._makeEnvMap();
    this.paperBump = this._makePaperBump();

    this.frontTex = this._canvasTex(1080, 1440, g =>
      this.customDrawFront ? this.customDrawFront(g, this.cardData) : drawIdCardFront(g, this.cardData, this.font)
    );
    this.backTex = this._canvasTex(1080, 1440, g =>
      this.customDrawBack ? this.customDrawBack(g, this.cardData) : drawIdCardBack(g, this.cardData, this.font)
    );

    const makeFace = (tex, z, flip) => {
      const geo = new TH.ShapeGeometry(this._dieCutShape(1.5, 2.0, 0.02, flip), 6);
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 1.5 + 0.5, pos.getY(i) / 2.0 + 0.5);
      const mat = new TH.MeshPhysicalMaterial({
        map: tex, roughness: 0.58, metalness: 0,
        clearcoat: 0.32, clearcoatRoughness: 0.34,
        envMap: this.env, envMapIntensity: 0.26,
        bumpMap: this.paperBump, bumpScale: 0.0025
      });
      const mesh = new TH.Mesh(geo, mat);
      mesh.position.z = z;
      if (flip) mesh.rotation.y = Math.PI;
      return mesh;
    };

    this.cardGroup = new TH.Group();
    this.cardGroup.rotation.order = 'ZXY';
    const d = 0.016;
    this.edgeMat = new TH.MeshStandardMaterial({
      color: new TH.Color(this.cardData.edgeColor || '#D5AA65'),
      metalness: 0.84, roughness: 0.24, envMap: this.env
    });
    const edgeMesh = new TH.Mesh(
      new TH.ExtrudeGeometry(this._dieCutShape(1.5, 2.0, 0.02, false), {
        depth: d, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.007, bevelSegments: 3, curveSegments: 6
      }),
      this.edgeMat
    );
    edgeMesh.position.z = -d / 2;
    this.frontFace = makeFace(this.frontTex, d / 2 + 0.005, false);
    this.backFace = makeFace(this.backTex, -d / 2 - 0.005, true);
    this.cardGroup.add(edgeMesh, this.frontFace, this.backFace);

    this.cardSlot = new TH.Group();
    [1, -1].forEach(f => {
      [[0.32, 0.105, 0x262932, 0.0087], [0.24, 0.052, 0x050608, 0.0094]].forEach(([w, h, color, z]) => {
        const m = new TH.Mesh(new TH.ShapeGeometry(this._rrShape(w, h, h / 2), 8), new TH.MeshBasicMaterial({ color }));
        m.position.set(0, 0.905, z * f);
        if (f < 0) m.rotation.y = Math.PI;
        this.cardSlot.add(m);
      });
    });
    this.cardSlot.visible = !this.showCase;
    this.cardGroup.add(this.cardSlot);

    this._buildPolycarbonateCase();
    this.scene.add(this.cardGroup);

    this.shadowMesh = new TH.Mesh(
      new TH.PlaneGeometry(2.7, 3.6),
      new TH.MeshBasicMaterial({
        map: this._canvasTex(270, 360, g => {
          g.save();
          g.translate(45, 45);
          g.shadowColor = 'rgba(0,0,0,.45)';
          g.shadowBlur = 32;
          g.shadowOffsetX = 1000;
          g.translate(-1000, 0);
          traceCardPath(g, 180, 270, 0, 4, false);
          g.fill();
          g.restore();
        }),
        transparent: true, depthWrite: false
      })
    );
    this.shadowMesh.renderOrder = -1;
    this.scene.add(this.shadowMesh);

    this.strapTex = this._canvasTex(1536, 192, g => drawStrapTexture(g, this.lanyardData, this.font));
    this.strapTex.wrapS = TH.RepeatWrapping;
    [0, 1].forEach(n => {
      const g = new TH.BufferGeometry(), ix = [];
      for (let i = 0; i < this.M; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setAttribute('position', new TH.BufferAttribute(new Float32Array((this.M + 1) * 6), 3));
      g.setAttribute('uv', new TH.BufferAttribute(new Float32Array((this.M + 1) * 4), 2));
      g.setIndex(ix);
      const m = new TH.Mesh(g, new TH.MeshStandardMaterial({
        map: this.strapTex, color: n ? 0xffffff : 0xd2d2d2,
        roughness: 0.78, metalness: 0.06, envMap: this.env, envMapIntensity: 0.35, side: TH.DoubleSide
      }));
      m.frustumCulled = false;
      this.scene.add(m);
      this.straps.push(m);
    });

    this._buildCarabiner();
    this._buildRevealFx();
  }

  _buildRevealFx() {
    const TH = this.THREE;
    const haloTex = this._canvasTex(256, 256, g => {
      const r = g.createRadialGradient(128, 128, 4, 128, 128, 128);
      r.addColorStop(0, 'rgba(255,252,235,1)');
      r.addColorStop(0.28, 'rgba(255,226,150,.78)');
      r.addColorStop(0.6, 'rgba(218,162,72,.26)');
      r.addColorStop(1, 'rgba(218,162,72,0)');
      g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    });
    const raysTex = this._canvasTex(512, 512, g => {
      g.translate(256, 256);
      for (let i = 0; i < 16; i++) {
        g.rotate(Math.PI / 8);
        const gr = g.createLinearGradient(0, 0, 250, 0);
        gr.addColorStop(0, 'rgba(255,246,214,.62)');
        gr.addColorStop(0.45, 'rgba(243,205,122,.22)');
        gr.addColorStop(1, 'rgba(243,205,122,0)');
        g.fillStyle = gr;
        g.beginPath(); g.moveTo(0, 0);
        g.lineTo(250, i % 2 ? -14 : -24);
        g.lineTo(250, i % 2 ? 14 : 24);
        g.closePath(); g.fill();
      }
    });
    const dotTex = this._canvasTex(32, 32, g => {
      const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      r.addColorStop(0, '#fff'); r.addColorStop(0.6, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    });

    this.cardAura = new TH.Mesh(
      new TH.PlaneGeometry(4.4, 4.4),
      new TH.MeshBasicMaterial({ map: haloTex, color: 0xffdf94, transparent: true, opacity: 0, blending: TH.AdditiveBlending, depthWrite: false })
    );
    this.cardAura.position.set(0, 0, -0.35);
    this.cardAura.raycast = () => {};
    this.scene.add(this.cardAura);

    this.rayMesh = new TH.Mesh(
      new TH.PlaneGeometry(5.6, 5.6),
      new TH.MeshBasicMaterial({ map: raysTex, color: 0xffe5a0, transparent: true, opacity: 0, blending: TH.AdditiveBlending, depthWrite: false })
    );
    this.rayMesh.position.set(0, 0, -0.38);
    this.rayMesh.raycast = () => {};
    this.scene.add(this.rayMesh);

    /* 3D Golden Spark Particles */
    this.NP = 200;
    this._pi = 0;
    this._pp = new Float32Array(this.NP * 3).fill(-99);
    this._pv = new Float32Array(this.NP * 3);
    this._pl = new Float32Array(this.NP);
    const pg = new TH.BufferGeometry();
    pg.setAttribute('position', new TH.BufferAttribute(this._pp, 3));
    this.sparkPoints = new TH.Points(pg, new TH.PointsMaterial({
      size: 0.055, color: 0xefd08c, map: dotTex, alphaTest: 0.25, transparent: true, depthWrite: false
    }));
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);
  }

  _burstSparks(x, y, count = 42, speed = 2.4) {
    for (let i = 0; i < count; i++) {
      const idx = this._pi++ % this.NP;
      const a = Math.random() * Math.PI * 2;
      const s = (0.35 + Math.random()) * speed;
      this._pp[idx * 3] = x;
      this._pp[idx * 3 + 1] = y;
      this._pp[idx * 3 + 2] = 0.3;
      this._pv[idx * 3] = Math.cos(a) * s;
      this._pv[idx * 3 + 1] = Math.sin(a) * s + 0.35;
      this._pv[idx * 3 + 2] = (Math.random() - 0.5) * s * 0.5;
      this._pl[idx] = 0.8 + Math.random() * 1.1;
    }
  }

  _stepParticles(dt) {
    let alive = false;
    for (let i = 0; i < this.NP; i++) {
      if (this._pl[i] > 0) {
        alive = true;
        this._pl[i] -= dt;
        this._pv[i * 3 + 1] -= 2.2 * dt;
        this._pp[i * 3] += this._pv[i * 3] * dt;
        this._pp[i * 3 + 1] += this._pv[i * 3 + 1] * dt;
        this._pp[i * 3 + 2] += this._pv[i * 3 + 2] * dt;
      } else {
        this._pp[i * 3 + 1] = -99;
      }
    }
    if (alive || this.sparkPoints.geometry.attributes.position.needsUpdate) {
      this.sparkPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  _buildPolycarbonateCase() {
    const TH = this.THREE;
    const CD = 0.056;
    this.cardCase = new TH.Group();

    const acrylicFaceMat = new TH.MeshPhysicalMaterial({
      color: 0xdbe9ef, metalness: 0.08, roughness: 0.12,
      clearcoat: 1, clearcoatRoughness: 0.04,
      transparent: true, opacity: 0.24, envMap: this.env, envMapIntensity: 2.2, depthWrite: false
    });
    const acrylicSideMat = new TH.MeshPhysicalMaterial({
      color: 0x5c7380, metalness: 0.16, roughness: 0.06,
      clearcoat: 1, clearcoatRoughness: 0.03,
      transparent: true, opacity: 0.54, envMap: this.env, envMapIntensity: 2.6, depthWrite: false
    });

    const glassSheenTex = this._canvasTex(512, 680, g => {
      g.clearRect(0, 0, 512, 680);
      const s1 = g.createLinearGradient(0, 0, 512, 680);
      s1.addColorStop(0, 'rgba(255,255,255,0)');
      s1.addColorStop(0.18, 'rgba(255,255,255,.22)');
      s1.addColorStop(0.24, 'rgba(255,255,255,.04)');
      s1.addColorStop(0.28, 'rgba(255,255,255,.16)');
      s1.addColorStop(0.34, 'rgba(255,255,255,0)');
      s1.addColorStop(0.72, 'rgba(255,255,255,0)');
      s1.addColorStop(0.78, 'rgba(255,255,255,.14)');
      s1.addColorStop(0.84, 'rgba(255,255,255,0)');
      g.fillStyle = s1; g.fillRect(0, 0, 512, 680);
      g.strokeStyle = 'rgba(130,165,180,.28)'; g.lineWidth = 18;
      g.strokeRect(9, 9, 494, 662);
    });
    const acrylicGlassMat = new TH.MeshPhysicalMaterial({
      map: glassSheenTex, color: 0xffffff, metalness: 0.06, roughness: 0.04,
      clearcoat: 1, clearcoatRoughness: 0.02,
      transparent: true, opacity: 0.48, envMap: this.env, envMapIntensity: 2.5, depthWrite: false
    });

    const caseOuter = this._dieCutShape(1.66, 2.20, 0.034, false);
    const innerPts = this._dieCutShape(1.518, 2.018, 0.022, false).getPoints(4);
    caseOuter.holes.push(new TH.Path(innerPts));
    const eyeletHole = new TH.Path();
    eyeletHole.absarc(0, 1.048, 0.035, 0, Math.PI * 2, true);
    caseOuter.holes.push(eyeletHole);

    const rimMesh = new TH.Mesh(
      new TH.ExtrudeGeometry(caseOuter, {
        depth: CD, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.009, bevelSegments: 4, curveSegments: 8
      }),
      [acrylicFaceMat, acrylicSideMat]
    );
    rimMesh.position.z = -CD / 2;
    rimMesh.renderOrder = 2;
    this.cardCase.add(rimMesh);

    const addContour = (pts2, z, color, opacity) => {
      const geo = new TH.BufferGeometry().setFromPoints(pts2.map(p => new TH.Vector3(p.x, p.y, z)));
      const ln = new TH.LineLoop(geo, new TH.LineBasicMaterial({ color, transparent: true, opacity }));
      ln.renderOrder = 4;
      this.cardCase.add(ln);
    };
    const outerLoop = caseOuter.getPoints(4);
    for (const sgn of [1, -1]) {
      addContour(outerLoop, sgn * (CD / 2 + 0.012), 0x455a66, 0.34);
      addContour(outerLoop, sgn * (CD / 2 + 0.009), 0xffffff, 0.72);
      addContour(innerPts, sgn * (CD / 2 + 0.009), 0x3b4d57, 0.26);
    }

    const coverGeo = new TH.ShapeGeometry(this._dieCutShape(1.635, 2.175, 0.032, false), 6);
    const covPos = coverGeo.attributes.position, covUv = [];
    for (let i = 0; i < covPos.count; i++) covUv.push(covPos.getX(i) / 1.635 + 0.5, covPos.getY(i) / 2.175 + 0.5);
    coverGeo.setAttribute('uv', new TH.Float32BufferAttribute(covUv, 2));
    for (const sgn of [1, -1]) {
      const pl = new TH.Mesh(coverGeo, acrylicGlassMat);
      pl.position.z = sgn * (CD / 2 + 0.0115);
      if (sgn < 0) pl.rotation.y = Math.PI;
      pl.renderOrder = 3;
      this.cardCase.add(pl);
    }

    const steelMat = new TH.MeshStandardMaterial({ color: 0xdce4ec, metalness: 1, roughness: 0.14, envMap: this.env, envMapIntensity: 2.2 });
    const grommet = new TH.Mesh(new TH.CylinderGeometry(0.036, 0.036, CD + 0.018, 24, 1, true), steelMat);
    grommet.rotation.x = Math.PI / 2; grommet.position.set(0, 1.048, 0);
    this.cardCase.add(grommet);
    for (const sgn of [1, -1]) {
      const collar = new TH.Mesh(new TH.TorusGeometry(0.038, 0.010, 12, 28), steelMat);
      collar.position.set(0, 1.048, sgn * (CD / 2 + 0.008));
      this.cardCase.add(collar);
    }

    this.cardCase.visible = this.showCase;
    this.cardGroup.add(this.cardCase);
  }

  _buildCarabiner() {
    const TH = this.THREE;
    const fin = CARABINER_FINISHES[this.lanyardData.carabinerFinish] || CARABINER_FINISHES['black-chrome'];
    this.clip = new TH.Group();
    this.clip.rotation.order = 'ZXY';
    this.clipSwivel = new TH.Group();
    this.clip.add(this.clipSwivel);

    this.carabinerBodyMat = new TH.MeshPhysicalMaterial({
      color: fin.body, metalness: 0.97, roughness: fin.rough,
      clearcoat: 1, clearcoatRoughness: 0.05, envMap: this.env, envMapIntensity: 2.5
    });
    this.carabinerPlateMat = new TH.MeshPhysicalMaterial({
      color: fin.plate, metalness: 0.9, roughness: Math.min(0.24, fin.rough + 0.07),
      clearcoat: 1, clearcoatRoughness: 0.07, envMap: this.env, envMapIntensity: 2.0
    });
    const pinMat = new TH.MeshStandardMaterial({ color: 0xeaf0f6, metalness: 1, roughness: 0.14, envMap: this.env, envMapIntensity: 2.1 });
    const collarMat = new TH.MeshPhysicalMaterial({
      color: 0x15171d, roughness: 0.42, metalness: 0.18, clearcoat: 0.35, envMap: this.env, envMapIntensity: 1.2
    });
    const addMesh = (parent, geo, x, y, z = 0, mat = this.carabinerBodyMat) => {
      const m = new TH.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
    };

    /* 0. Stitched leather strap crimp collar + chrome rivets + top shackle */
    addMesh(this.clip, new TH.ExtrudeGeometry(this._rrShape(0.235, 0.115, 0.026), {
      depth: 0.048, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.010, bevelSegments: 3
    }), 0, 0.148, -0.024, collarMat);
    for (const rx_ of [-0.068, 0.068]) {
      addMesh(this.clip, new TH.CylinderGeometry(0.012, 0.012, 0.076, 12), rx_, 0.148, 0, pinMat).rotation.x = Math.PI / 2;
    }
    const topShackle = addMesh(this.clip, new TH.TorusGeometry(0.054, 0.015, 14, 28), -0.01, 0.064, 0, this.carabinerBodyMat);
    topShackle.rotation.y = Math.PI / 2;

    /* 1. Forged asymmetric D-carabiner body + 3 cutouts */
    const cbOuter = new TH.Shape();
    cbOuter.moveTo(-0.045, 0.072);
    cbOuter.bezierCurveTo(0.045, 0.082, 0.148, 0.032, 0.195, -0.072);
    cbOuter.bezierCurveTo(0.215, -0.112, 0.198, -0.148, 0.158, -0.155);
    cbOuter.bezierCurveTo(0.132, -0.162, 0.112, -0.265, 0.095, -0.348);
    cbOuter.bezierCurveTo(0.082, -0.402, 0.085, -0.448, 0.102, -0.495);
    cbOuter.bezierCurveTo(0.122, -0.558, 0.078, -0.645, 0, -0.645);
    cbOuter.bezierCurveTo(-0.078, -0.645, -0.122, -0.558, -0.102, -0.495);
    cbOuter.bezierCurveTo(-0.088, -0.452, -0.105, -0.408, -0.138, -0.362);
    cbOuter.bezierCurveTo(-0.162, -0.328, -0.165, -0.205, -0.156, -0.108);
    cbOuter.bezierCurveTo(-0.148, -0.018, -0.115, 0.062, -0.045, 0.072);

    const cbTopHole = new TH.Path();
    cbTopHole.moveTo(-0.038, 0.012);
    cbTopHole.bezierCurveTo(0.032, 0.018, 0.112, -0.016, 0.135, -0.088);
    cbTopHole.bezierCurveTo(0.146, -0.122, 0.118, -0.188, 0.086, -0.248);
    cbTopHole.bezierCurveTo(0.062, -0.292, 0.012, -0.308, -0.042, -0.292);
    cbTopHole.bezierCurveTo(-0.082, -0.28, -0.105, -0.208, -0.102, -0.112);
    cbTopHole.bezierCurveTo(-0.098, -0.035, -0.078, 0.008, -0.038, 0.012);
    cbOuter.holes.push(cbTopHole);

    const cbSideSlot = new TH.Path();
    cbSideSlot.moveTo(-0.108, -0.325);
    cbSideSlot.bezierCurveTo(-0.082, -0.322, -0.068, -0.365, -0.076, -0.412);
    cbSideSlot.bezierCurveTo(-0.082, -0.442, -0.105, -0.438, -0.112, -0.402);
    cbSideSlot.bezierCurveTo(-0.118, -0.365, -0.12, -0.328, -0.108, -0.325);
    cbOuter.holes.push(cbSideSlot);

    const cbEyeHole = new TH.Path();
    cbEyeHole.absarc(0, -0.54, 0.058, 0, Math.PI * 2, true);
    cbOuter.holes.push(cbEyeHole);

    addMesh(this.clipSwivel, new TH.ExtrudeGeometry(cbOuter, {
      depth: 0.036, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.016, bevelSegments: 6, curveSegments: 24
    }), 0, 0, -0.018);

    /* 2. Left tactical spine plate + vertical typography */
    this.spineTex = this._canvasTex(128, 512, g => this._drawSpineCanvas(g));
    this.spineLabelMats = [];
    const spinePlate = addMesh(this.clipSwivel, new TH.ExtrudeGeometry(this._rrShape(0.062, 0.275, 0.012), {
      depth: 0.046, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 3
    }), -0.164, -0.255, -0.023, this.carabinerPlateMat);
    for (const s of [1, -1]) {
      const lm = new TH.MeshBasicMaterial({ map: this.spineTex });
      this.spineLabelMats.push(lm);
      const lbl = new TH.Mesh(new TH.PlaneGeometry(0.054, 0.245), lm);
      lbl.position.set(0, 0, s > 0 ? 0.055 : -0.009);
      if (s < 0) lbl.rotation.y = Math.PI;
      spinePlate.add(lbl);
    }
    addMesh(this.clipSwivel, new TH.CylinderGeometry(0.011, 0.011, 0.072, 12), -0.164, -0.136, 0, pinMat).rotation.x = Math.PI / 2;

    /* 3. Angled spring-loaded right gate bar */
    this.gateTex = this._canvasTex(128, 512, g => this._drawGateCanvas(g));
    this.gateLabelMats = [];
    const gate = addMesh(this.clipSwivel, new TH.ExtrudeGeometry(this._rrShape(0.054, 0.248, 0.014), {
      depth: 0.042, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.007, bevelSegments: 3
    }), 0.128, -0.236, -0.021, this.carabinerPlateMat);
    gate.rotation.z = -0.37;
    for (const s of [1, -1]) {
      const gm = new TH.MeshBasicMaterial({ map: this.gateTex });
      this.gateLabelMats.push(gm);
      const gl = new TH.Mesh(new TH.PlaneGeometry(0.044, 0.215), gm);
      gl.position.set(0, 0, s > 0 ? 0.052 : -0.01);
      if (s < 0) gl.rotation.y = Math.PI;
      gate.add(gl);
    }
    addMesh(this.clipSwivel, new TH.CylinderGeometry(0.013, 0.013, 0.072, 14), 0.084, -0.336, 0, pinMat).rotation.x = Math.PI / 2;

    /* 4. Center diagonal lock-lever arm + pivot pin */
    const leverShape = new TH.Shape();
    leverShape.moveTo(-0.095, -0.288);
    leverShape.lineTo(0.086, -0.316);
    leverShape.lineTo(0.082, -0.354);
    leverShape.lineTo(-0.098, -0.314);
    leverShape.closePath();
    addMesh(this.clipSwivel, new TH.ExtrudeGeometry(leverShape, {
      depth: 0.046, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.007, bevelSegments: 3
    }), 0, 0, -0.023, this.carabinerBodyMat);
    addMesh(this.clipSwivel, new TH.CylinderGeometry(0.014, 0.014, 0.076, 14), -0.086, -0.301, 0, pinMat).rotation.x = Math.PI / 2;

    /* 5. White × micro-mark above bottom eye-ring */
    const markTex = this._canvasTex(128, 128, g => {
      drawText(g, this.font, '×', 64, 72, 74, 800, '#FFFFFF', 'center', 100);
      g.fillStyle = '#FFFFFF'; g.fillRect(36, 94, 56, 10);
    });
    for (const s of [1, -1]) {
      const mk = new TH.Mesh(new TH.PlaneGeometry(0.058, 0.058), new TH.MeshBasicMaterial({ map: markTex, transparent: true }));
      mk.position.set(0.005, -0.425, s * 0.039);
      if (s < 0) mk.rotation.y = Math.PI;
      this.clipSwivel.add(mk);
    }

    /* 6. Interlocking perpendicular chrome split-ring */
    const linkRing = addMesh(this.clipSwivel, new TH.TorusGeometry(0.068, 0.014, 14, 32), 0, -0.645, 0, pinMat);
    linkRing.rotation.y = Math.PI / 2;

    this.scene.add(this.clip);
  }

  _resetChain(withSwing = false) {
    this.chain = [];
    for (let i = 0; i <= this.N; i++) {
      const u = i / this.N;
      this.chain.push({
        x: this.AX,
        y: this.AY - this.seg * i,
        z: withSwing ? Math.sin(u * Math.PI) * 0.1 : 0,
        px: this.AX - (withSwing ? 0.022 * u : 0),
        py: this.AY - this.seg * i + (withSwing ? 0.01 * u : 0),
        pz: 0
      });
    }
  }

  _bindEvents() {
    this._onPointerDown = e => {
      const rect = this.canvas.getBoundingClientRect();
      this._aim(e, rect);
      this.down = true;
      this.lx = e.clientX; this.ly = e.clientY;
      this.pVx = this.pVy = 0;
      const hit = this.raycaster.intersectObject(this.cardGroup, true)[0];
      if (hit && this.chain.length) {
        this.canvas.setPointerCapture(e.pointerId);
        this.raycaster.ray.intersectPlane(this.dragPlane, this.hitPt);
        const loc = this.cardGroup.worldToLocal(hit.point.clone());
        const tip = this.chain[this.N];
        this.grab = {
          ox: this.hitPt.x - tip.x,
          oy: this.hitPt.y - tip.y,
          lx: clamp(loc.x, -0.75, 0.75),
          ly: clamp(loc.y, -1, 1),
          dx0: e.clientX, dy0: e.clientY, t0: performance.now()
        };
        this.gt = { x: tip.x, y: tip.y, z: 0.34 };
        this.canvas.style.cursor = 'grabbing';
      }
    };

    this._onPointerMove = e => {
      const rect = this.canvas.getBoundingClientRect();
      this._aim(e, rect);
      const dx = e.clientX - this.lx, dy = e.clientY - this.ly;
      this.lx = e.clientX; this.ly = e.clientY;
      this.pVx = this.pVx * 0.6 + dx * 0.4;
      this.pVy = this.pVy * 0.6 + dy * 0.4;

      if (!this.down) {
        this.canvas.style.cursor = this.raycaster.intersectObject(this.cardGroup, true)[0] ? 'grab' : 'default';
        return;
      }
      if (this.grab) {
        this.raycaster.ray.intersectPlane(this.dragPlane, this.hitPt);
        this.gt = {
          x: clamp(this.hitPt.x - this.grab.ox, -this.hw * 0.92, this.hw * 0.92),
          y: clamp(this.hitPt.y - this.grab.oy, -this.hh * 0.85, this.hh * 0.95),
          z: 0.34
        };
        const lever = 1 + Math.abs(this.grab.lx) * 0.85;
        this.rv += dx * 0.0036 * lever;
        this.vfx -= dy * 0.0011;
      }
    };

    this._onPointerUp = e => {
      if (this.grab) {
        const moved = e && e.type === 'pointerup' ? Math.hypot(e.clientX - this.grab.dx0, e.clientY - this.grab.dy0) : 99;
        if (moved < 8 && performance.now() - this.grab.t0 < 380) this.flip();
        else {
          this.rv = clamp(this.rv + this.pVx * 0.0048, -0.36, 0.36);
          this.vfs = clamp(this.vfs - this.pVx * 0.002, -0.16, 0.16);
          this.vfx = clamp(this.vfx + this.pVy * 0.0014, -0.13, 0.13);
        }
      }
      this.down = false; this.grab = null;
      this.canvas.style.cursor = 'default';
    };

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(this.container);
  }

  _aim(e, rect) {
    const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const py = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.ndc.set(px, py);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  resize() {
    if (this.destroyed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = aspect;
    this.baseZ = Math.max(7.8, 1.95 / (Math.tan(0.3054) * Math.min(aspect, 1.5)));
    this.camera.position.z = this.baseZ;
    this.camera.updateProjectionMatrix();

    this.hh = this.baseZ * Math.tan(0.3054);
    this.hw = this.hh * aspect;
    this.wide = aspect > 1.05 && w > 520;

    const k = clamp((this.hh * 0.44) * this.cardScaleMultiplier, 0.62, 1.28);
    const cs = clamp(k, 0.72, 1.12);
    this.cardGroup.scale.setScalar(k);
    this.clip.scale.setScalar(cs);

    const cardCenterY = -this.hh * 0.14;
    this.AX = this.anchorOffsetX;
    this.CO = 0.695 * cs + 1.048 * k;
    this.AY = Math.max(this.hh * 1.12, cardCenterY + this.CO + 0.85);
    this.seg = Math.max(0.08, (this.AY - cardCenterY - this.CO) / this.N);

    if (this.chain.length) {
      for (let i = 0; i <= this.N; i++) {
        this.chain[i].x = this.AX;
        this.chain[i].y = this.AY - this.seg * i;
        this.chain[i].z = 0;
        this.chain[i].px = this.chain[i].x;
        this.chain[i].py = this.chain[i].y;
        this.chain[i].pz = 0;
      }
    }
  }

  _simStep(t) {
    const ch = this.chain, N = this.N, seg = this.seg;
    const preset = this.physicsPreset;
    const gravScale = preset === 'floaty' ? 0.38 : preset === 'snappy' ? 1.45 : 1.0;
    const dragBase = preset === 'floaty' ? 0.992 : preset === 'snappy' ? 0.968 : 0.986;
    const anchorY = this.AY + this._dropOffsetY;
    ch[0].x = this.AX; ch[0].y = anchorY; ch[0].z = 0;
    for (let i = 1; i <= N; i++) {
      const p = ch[i];
      const vx = p.x - p.px, vy = p.y - p.py, vz = p.z - p.pz;
      const spd = Math.hypot(vx, vy, vz);
      const drag = Math.max(0.84, (i === N ? dragBase : dragBase - 0.004) - spd * 0.14);
      const grav = (i === N ? 0.0092 : 0.0032) * gravScale;
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.x += vx * drag + Math.sin(t * 1.15 + i * 0.42) * 0.000035 * this.breezeStrength;
      p.y += vy * drag - grav;
      p.z += vz * drag + Math.cos(t * 0.88 + i * 0.51) * 0.000028 * this.breezeStrength - p.z * 0.0025;
    }

    if (this.grab) {
      const b = ch[N];
      b.x += (this.gt.x - b.x) * 0.38;
      b.y += (this.gt.y - b.y) * 0.38;
      b.z += (this.gt.z - b.z) * 0.24;
    }

    for (let k = 0; k < 18; k++) {
      for (let i = 1; i <= N; i++) {
        const A = ch[i - 1], B = ch[i];
        const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z;
        const d = Math.hypot(dx, dy, dz) || 1e-4, f = (d - seg) / d;
        if (i === 1) { B.x -= dx * f; B.y -= dy * f; B.z -= dz * f; }
        else if (i === N) {
          A.x += dx * f * 0.72; A.y += dy * f * 0.72; A.z += dz * f * 0.72;
          B.x -= dx * f * 0.28; B.y -= dy * f * 0.28; B.z -= dz * f * 0.28;
        } else {
          A.x += dx * f * 0.5; A.y += dy * f * 0.5; A.z += dz * f * 0.5;
          B.x -= dx * f * 0.5; B.y -= dy * f * 0.5; B.z -= dz * f * 0.5;
        }
      }
      if (k % 3 === 0) {
        const minBend = seg * 1.92;
        for (let i = 1; i < N; i++) {
          const A = ch[i - 1], C = ch[i + 1];
          const dx = C.x - A.x, dy = C.y - A.y, dz = C.z - A.z;
          const d = Math.hypot(dx, dy, dz) || 1e-4;
          if (d < minBend) {
            const f = ((minBend - d) / d) * 0.05;
            if (i > 1) { A.x -= dx * f; A.y -= dy * f; A.z -= dz * f; }
            C.x += dx * f; C.y += dy * f; C.z += dz * f;
          }
        }
      }
      ch[0].x = this.AX; ch[0].y = anchorY; ch[0].z = 0;
    }

    const A = ch[N - 1], B = ch[N];
    const vxN = B.x - B.px, vyN = B.y - B.py, vzN = B.z - B.pz;
    const ax = clamp(vxN - this.prevVx, -0.08, 0.08);
    const ay = clamp(vyN - this.prevVy, -0.08, 0.08);
    const az = clamp(vzN - this.prevVz, -0.08, 0.08);
    this.prevVx = vxN; this.prevVy = vyN; this.prevVz = vzN;

    const ropeZ = Math.atan2(B.x - A.x, -(B.y - A.y));
    const ropeX = Math.atan2(B.z - A.z, -(B.y - A.y));

    const stiff = preset === 'snappy' ? 1.35 : preset === 'floaty' ? 0.65 : 1.0;
    this.vfs = (this.vfs + (-Math.sin(this.fs) * 0.048 * stiff + (ropeZ - this.fs) * 0.14 - ax * 2.1 * Math.cos(this.fs))) * (preset === 'floaty' ? 0.935 : 0.905);
    this.fs = clamp(this.fs + this.vfs, -1.25, 1.25);

    this.vfx = (this.vfx + (-Math.sin(this.fx) * 0.052 * stiff + (ropeX - this.fx) * 0.15 + az * 1.9 + ay * 0.5)) * (preset === 'floaty' ? 0.925 : 0.895);
    this.fx = clamp(this.fx + this.vfx, -0.85, 0.85);

    if (this.autoSpin && !this.grab && !this._anim) {
      this.ry += this.autoSpinSpeed;
      if (this.ry > Math.PI * 2) this.ry -= Math.PI * 2;
      this.rv *= 0.9;
    } else {
      this.rv += -this.ry * 0.011 * stiff - this.rv * 0.04 + vxN * 0.3;
      this.ry = clamp(this.ry + this.rv, -Math.PI * 6, Math.PI * 6);
    }

    this.flipVel = (this.flipVel + (this.flipTarget - this.flipAngle) * 0.085) * 0.78;
    this.flipAngle += this.flipVel;

    /* Step active showcase/reveal timeline */
    this._stepAnimation(1 / 60);
    this._stepParticles(1 / 60);
  }

  _stepAnimation(dt) {
    if (!this._anim) {
      this._auraAlpha *= 0.9;
      this._raysAlpha *= 0.9;
      this._dropOffsetY *= 0.84;
      this._camTiltZ *= 0.88;
      this._camZoomOffset *= 0.88;
      return;
    }
    const a = this._anim;
    a.elapsed += dt;
    const u = Math.min(1, a.elapsed / a.duration);
    const easeOut = x => 1 - Math.pow(1 - x, 3);
    const easeInOut = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

    if (a.type === 'dropIn') {
      this._dropOffsetY = (1 - easeOut(u)) * 3.6;
      if (u >= 1) { this._dropOffsetY = 0; this._anim = null; }
    } else if (a.type === 'goldenAscension') {
      const spin = easeOut(Math.min(1, u / 0.82)) * Math.PI * 6;
      this.ry = spin % (Math.PI * 2);
      if (u > 0.82) this.ry = (1 - easeInOut((u - 0.82) / 0.18)) * (this.ry > Math.PI ? this.ry - Math.PI * 2 : this.ry);
      this._camZoomOffset = -Math.sin(u * Math.PI) * 1.45;
      this._auraAlpha = Math.sin(u * Math.PI) * 0.95;
      this._raysAlpha = Math.sin(u * Math.PI) * 0.68;
      this._auraScale = 0.8 + Math.sin(u * Math.PI) * 0.75;
      if (!a.firedPeak && u > 0.72) {
        a.firedPeak = true;
        this._burstSparks(this.cardGroup.position.x, this.cardGroup.position.y, 52, 2.7);
        if (this.onReveal) this.onReveal('goldenAscension');
      }
      if (u >= 1) { this.ry = 0; this.rv = 0; this._anim = null; }
    } else if (a.type === 'spiralBurst') {
      this._camTiltZ = -0.075 * Math.sin(u * Math.PI);
      this._camZoomOffset = -Math.sin(u * Math.PI) * 1.6;
      this.ry = easeOut(u) * Math.PI * 6;
      this.fs = Math.sin(u * Math.PI * 2.5) * 0.34 * (1 - u);
      this.fx = Math.sin(u * Math.PI) * 0.24;
      this._auraAlpha = Math.sin(u * Math.PI) * 1.0;
      this._raysAlpha = Math.sin(u * Math.PI) * 0.74;
      this._auraScale = 0.85 + Math.sin(u * Math.PI) * 0.85;
      if (!a.firedPeak && u > 0.65) {
        a.firedPeak = true;
        this._burstSparks(this.cardGroup.position.x, this.cardGroup.position.y, 58, 2.9);
        if (this.onReveal) this.onReveal('spiralBurst');
      }
      if (u >= 1) { this.ry = 0; this.rv = -0.02; this._anim = null; }
    } else if (a.type === 'prismFlip') {
      if (u < 0.38) {
        const k = easeInOut(u / 0.38);
        this.ry = k * Math.PI;
        this.fx = -0.18 * Math.sin(k * Math.PI);
      } else {
        const k = easeInOut((u - 0.38) / 0.62);
        this.ry = Math.PI + k * Math.PI * 3;
        this.fx = 0;
      }
      this._camZoomOffset = -Math.sin(u * Math.PI) * 1.5;
      this._auraAlpha = Math.sin(u * Math.PI) * 0.95;
      this._raysAlpha = Math.sin(u * Math.PI) * 0.78;
      this._auraScale = 0.8 + Math.sin(u * Math.PI) * 0.9;
      if (!a.firedPeak && u > 0.78) {
        a.firedPeak = true;
        this._burstSparks(this.cardGroup.position.x, this.cardGroup.position.y, 54, 2.8);
        if (this.onReveal) this.onReveal('prismFlip');
      }
      if (u >= 1) { this.ry = 0; this.rv = 0; this._anim = null; }
    } else if (a.type === 'showcaseSpin') {
      this.ry = easeInOut(u) * Math.PI * 2;
      this.fx = Math.sin(u * Math.PI * 2) * 0.08;
      if (u >= 1) { this.ry = 0; this.rv = 0; this._anim = null; }
    }
  }

  _updateStraps() {
    const ch = this.chain, N = this.N, M = this.M;
    const pts = [];
    for (let k = 0; k <= M; k++) {
      const t = (k / M) * N, i = Math.min(N - 1, Math.floor(t)), f = t - i;
      const a = ch[Math.max(0, i - 1)], b = ch[i], c = ch[i + 1], d = ch[Math.min(N, i + 2)];
      const cr = e => 0.5 * (2 * b[e] + (c[e] - a[e]) * f + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * f * f + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * f * f * f);
      pts.push([cr('x'), cr('y'), cr('z')]);
    }
    const spread = this.wide ? 0.88 : 0.62;
    this.straps.forEach((mesh, n) => {
      const sign = n ? 1 : -1;
      const P = pts.map(([x, y, z], k) => {
        const u = k / M, s = Math.pow(1 - u, 1.15);
        return [x + sign * spread * s, y + u * 0.13, z + 0.02 * u + (n ? 0.010 : -0.010) * (1 - u * 0.85)];
      });
      const pos = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv;
      let len = 0;
      for (let k = 0; k <= M; k++) {
        const a = P[k], b = P[Math.max(0, k - 1)], c = P[Math.min(M, k + 1)];
        const tx_ = c[0] - b[0], ty_ = c[1] - b[1], tz_ = c[2] - b[2], tl = Math.hypot(tx_, ty_, tz_) || 1;
        const ux = tx_ / tl, uy = ty_ / tl, uz = tz_ / tl;
        let sx = -uy, sy = ux, sz = 0, sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl;
        const bx = uy * sz - uz * sy, by = uz * sx - ux * sz, bz = ux * sy - uy * sx;
        const tw = (this.ry * 0.22 + sign * 0.14) * Math.pow(k / M, 1.8);
        const ct = Math.cos(tw), st_ = Math.sin(tw), w = 0.105 * (1 - 0.22 * Math.pow(k / M, 5));
        const ox = (sx * ct + bx * st_) * w, oy = (sy * ct + by * st_) * w, oz = (sz * ct + bz * st_) * w;
        len += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        pos.setXYZ(k * 2, a[0] + ox, a[1] + oy, a[2] + oz);
        pos.setXYZ(k * 2 + 1, a[0] - ox, a[1] - oy, a[2] - oz);
        uv.setXY(k * 2, len / 1.6, 1); uv.setXY(k * 2 + 1, len / 1.6, 0);
      }
      pos.needsUpdate = uv.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    });
  }

  _loop() {
    if (this.destroyed) return;
    this._raf = requestAnimationFrame(() => this._loop());
    if (document.hidden || !this.chain.length) { this.lastTime = performance.now(); return; }

    const now = performance.now();
    this.acc += Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const t = now / 1000;
    while (this.acc > 1 / 60) { this._simStep(t); this.acc -= 1 / 60; }

    const A = this.chain[this.N - 1], B = this.chain[this.N];
    const ropeZ = Math.atan2(B.x - A.x, -(B.y - A.y));
    const ropeX = Math.atan2(B.z - A.z, -(B.y - A.y));

    this.clip.position.set(B.x, B.y, B.z + 0.02);
    this.clip.rotation.set(ropeX * 0.85, 0, ropeZ);
    this.clipSwivel.rotation.y = this.ry + this.flipAngle;
    this.clip.updateMatrixWorld(true);

    this.hookWorld.set(0, -0.695, 0).applyMatrix4(this.clip.matrixWorld);
    this.cardGroup.rotation.set(this.fx, this.ry + this.flipAngle, this.fs);
    const slotDist = (this.showCase ? 1.048 : 0.92) * this.cardGroup.scale.x;
    this.cardOffset.set(0, -slotDist, 0).applyEuler(this.cardGroup.rotation);
    this.cardGroup.position.copy(this.hookWorld).add(this.cardOffset);

    const lift = Math.max(0, this.cardGroup.position.z);
    const k = this.cardGroup.scale.x * (1 + lift * 0.12);
    this.shadowMesh.position.set(this.cardGroup.position.x + 0.16 + lift * 0.18, this.cardGroup.position.y - 0.2 - lift * 0.14, -0.48);
    this.shadowMesh.rotation.z = this.fs;
    this.shadowMesh.scale.set(
      k * 0.88 * Math.max(0.1, Math.abs(Math.cos(this.cardGroup.rotation.y))),
      k * 0.78 * Math.max(0.3, Math.abs(Math.cos(this.fx))), 1
    );
    this.shadowMesh.material.opacity = Math.max(0.18, 0.48 - lift * 0.22);

    this._updateStraps();

    /* Update camera & golden reveal aura/rays */
    this.camera.position.z = this.baseZ + this._camZoomOffset;
    this.camera.rotation.z = this._camTiltZ;
    if (this.cardAura && this.rayMesh) {
      this.cardAura.position.set(this.cardGroup.position.x, this.cardGroup.position.y, -0.35);
      this.cardAura.scale.setScalar(this._auraScale * this.cardGroup.scale.x);
      this.cardAura.material.opacity = this._auraAlpha;
      this.rayMesh.position.set(this.cardGroup.position.x, this.cardGroup.position.y, -0.38);
      this.rayMesh.scale.setScalar(this._auraScale * this.cardGroup.scale.x);
      this.rayMesh.material.opacity = this._raysAlpha;
      if (this._raysAlpha > 0.01) this.rayMesh.rotation.z += 0.012;
    }

    this.renderer.render(this.scene, this.camera);
  }

  /* ---------- Public API ---------- */

  playAnimation(type = 'goldenAscension') {
    this.flipTarget = 0; this.flipAngle = 0; this.flipVel = 0;
    if (type === 'dropIn') {
      this._dropOffsetY = 3.6;
      this._resetChain(true);
      this.ry = 0.32; this.rv = -0.065; this.vfs = 0.045; this.fx = -0.18;
      this._anim = { type: 'dropIn', elapsed: 0, duration: 0.95 };
    } else if (type === 'goldenAscension') {
      this._burstSparks(this.cardGroup.position.x, this.cardGroup.position.y, 32, 2.0);
      this._anim = { type: 'goldenAscension', elapsed: 0, duration: 2.1, firedPeak: false };
    } else if (type === 'spiralBurst') {
      this.impulse(0.08, -0.03, 0.2);
      this._burstSparks(this.cardGroup.position.x, this.cardGroup.position.y, 34, 2.2);
      this._anim = { type: 'spiralBurst', elapsed: 0, duration: 2.15, firedPeak: false };
    } else if (type === 'prismFlip') {
      this._burstSparks(this.cardGroup.position.x, this.cardGroup.position.y, 28, 1.8);
      this._anim = { type: 'prismFlip', elapsed: 0, duration: 2.2, firedPeak: false };
    } else if (type === 'showcaseSpin') {
      this._anim = { type: 'showcaseSpin', elapsed: 0, duration: 1.65 };
    } else if (type === 'celebrate') {
      this.impulse(0.095, -0.04, 0.24);
      this._burstSparks(this.cardGroup.position.x, this.cardGroup.position.y, 64, 3.0);
      this._auraAlpha = 0.85; this._raysAlpha = 0.55; this._auraScale = 1.35;
      if (this.onReveal) this.onReveal('celebrate');
    }
  }

  setAutoSpin(enabled, speed = 0.012) {
    this.autoSpin = !!enabled;
    this.autoSpinSpeed = speed;
  }

  setBreeze(strength) {
    this.breezeStrength = clamp(Number(strength) || 0, 0, 4);
  }

  setPhysicsPreset(preset) {
    if (['realistic', 'floaty', 'snappy'].includes(preset)) this.physicsPreset = preset;
  }

  flip() {
    this.flipTarget = this.flipTarget > Math.PI / 2 ? 0 : Math.PI;
    if (this.onFlip) this.onFlip(this.flipTarget > Math.PI / 2);
  }

  impulse(vx = 0.06, vy = -0.02, spin = 0.14) {
    if (!this.chain.length) return;
    const tip = this.chain[this.N];
    tip.px -= vx; tip.py -= vy;
    this.rv = clamp(this.rv + spin, -0.4, 0.4);
  }

  resetPhysics() {
    this.ry = this.rv = this.fs = this.vfs = this.fx = this.vfx = 0;
    this._resetChain(false);
  }

  setShowCase(show) {
    this.showCase = !!show;
    this.cardCase.visible = this.showCase;
    this.cardSlot.visible = !this.showCase;
  }

  updateCard(partial) {
    this.cardData = { ...this.cardData, ...partial };
    if (partial.edgeColor && this.edgeMat) this.edgeMat.color.set(partial.edgeColor);
    const nextFront = this._canvasTex(1080, 1440, g =>
      this.customDrawFront ? this.customDrawFront(g, this.cardData) : drawIdCardFront(g, this.cardData, this.font)
    );
    const nextBack = this._canvasTex(1080, 1440, g =>
      this.customDrawBack ? this.customDrawBack(g, this.cardData) : drawIdCardBack(g, this.cardData, this.font)
    );
    this.frontTex.dispose(); this.backTex.dispose();
    this.frontTex = nextFront; this.backTex = nextBack;
    this.frontFace.material.map = nextFront; this.frontFace.material.needsUpdate = true;
    this.backFace.material.map = nextBack; this.backFace.material.needsUpdate = true;
  }

  updateLanyard(partial) {
    this.lanyardData = { ...this.lanyardData, ...partial };
    const nextStrap = this._canvasTex(1536, 192, g => drawStrapTexture(g, this.lanyardData, this.font));
    nextStrap.wrapS = this.THREE.RepeatWrapping;
    this.strapTex.dispose(); this.strapTex = nextStrap;
    this.straps.forEach(m => { m.material.map = nextStrap; m.material.needsUpdate = true; });

    if (partial.carabinerBrand !== undefined) {
      const ns = this._canvasTex(128, 512, g => this._drawSpineCanvas(g));
      this.spineTex.dispose(); this.spineTex = ns;
      this.spineLabelMats.forEach(m => { m.map = ns; m.needsUpdate = true; });
    }
    if (partial.carabinerCode !== undefined || partial.carabinerTag !== undefined) {
      const ng = this._canvasTex(128, 512, g => this._drawGateCanvas(g));
      this.gateTex.dispose(); this.gateTex = ng;
      this.gateLabelMats.forEach(m => { m.map = ng; m.needsUpdate = true; });
    }
    if (partial.carabinerFinish) {
      const fin = CARABINER_FINISHES[partial.carabinerFinish] || CARABINER_FINISHES['black-chrome'];
      this.carabinerBodyMat.color.setHex(fin.body);
      this.carabinerBodyMat.roughness = fin.rough;
      this.carabinerPlateMat.color.setHex(fin.plate);
      this.carabinerPlateMat.roughness = Math.min(0.24, fin.rough + 0.07);
    }
  }

  downloadPNG(side = 'front', filename) {
    const c = document.createElement('canvas');
    c.width = 1080; c.height = 1440;
    const g = c.getContext('2d');
    if (side === 'back') {
      if (this.customDrawBack) this.customDrawBack(g, this.cardData);
      else drawIdCardBack(g, this.cardData, this.font);
    } else {
      if (this.customDrawFront) this.customDrawFront(g, this.cardData);
      else drawIdCardFront(g, this.cardData, this.font);
    }
    const a = document.createElement('a');
    a.download = filename || `${(this.cardData.name || 'id-card').toLowerCase().replace(/\s+/g, '-')}-${side}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  }

  exportConfig() {
    const { logoImage, backTopImage, backBottomImage, ...card } = this.cardData;
    return { showCase: this.showCase, card, lanyard: { ...this.lanyardData } };
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this._raf);
    this._ro && this._ro.disconnect();
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    this.scene.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => { if (m.map) m.map.dispose(); if (m.bumpMap) m.bumpMap.dispose(); m.dispose(); });
      }
    });
    if (this.env) this.env.dispose();
    this.renderer.dispose();
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  }
}
