import * as THREE from 'three';

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, maxAniso = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createGroundTexture(baseHex: string, accentHex: string, maxAniso = 4): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle blocky checker tiles for crisp speed-sense when running
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#000000';
  const tile = 64;
  for (let y = 0; y < 256; y += tile) {
    for (let x = 0; x < 256; x += tile) {
      if ((x / tile + y / tile) % 2 === 0) {
        ctx.fillRect(x, y, tile, tile);
      }
    }
  }

  // Subtle speckles/tufts
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = accentHex;
  for (let i = 0; i < 42; i++) {
    const px = ((i * 73) % 240) + 8;
    const py = ((i * 137) % 240) + 8;
    const w = 6 + (i % 8);
    ctx.fillRect(px, py, w, 4);
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, 6, 4, maxAniso);
}

export function createTreadmillBeltTexture(stripeColor: string, maxAniso = 4): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128);
  ctx.fillStyle = '#202630';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = stripeColor;
  for (let y = 0; y < 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(20, y + 22);
    ctx.lineTo(64, y + 6);
    ctx.lineTo(108, y + 22);
    ctx.lineTo(108, y + 30);
    ctx.lineTo(64, y + 14);
    ctx.lineTo(20, y + 30);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeTexture(canvas, 1, 2, maxAniso);
}

export function createSignTexture(title: string, subtitle: string, bg = '#2b2016', accent = '#facc15'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(title, 256, 72);

  ctx.fillStyle = accent;
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(subtitle, 256, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createEggPatternTexture(baseColor: string, accentColor: string, style: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  const drawFourPointStar = (cx: number, cy: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx, cy, cx + r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + r);
    ctx.quadraticCurveTo(cx, cy, cx - r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - r);
    ctx.closePath();
    ctx.fill();
  };

  if (style === 'speckled') {
    // 1. Meadow Egg — cream shell with clustered golden-yellow polka spots
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#fffdf4');
    grad.addColorStop(0.55, '#fff6df');
    grad.addColorStop(1, '#ffebc2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const spots: Array<[number, number, number, string]> = [
      [38, 42, 14, '#ffca28'], [62, 54, 9, '#f5b400'], [112, 34, 11, '#ffca28'],
      [148, 58, 16, '#ffd54f'], [172, 46, 10, '#f5b400'], [216, 62, 13, '#ffca28'],
      [48, 104, 18, '#ffd54f'], [74, 118, 12, '#ffca28'], [26, 132, 10, '#f5b400'],
      [134, 108, 10, '#ffca28'], [188, 114, 17, '#ffca28'], [208, 134, 11, '#f5b400'],
      [234, 120, 9, '#ffd54f'], [64, 178, 15, '#ffca28'], [92, 196, 11, '#ffd54f'],
      [142, 174, 13, '#f5b400'], [168, 188, 16, '#ffca28'], [210, 182, 12, '#ffd54f'],
      [32, 212, 12, '#ffca28'], [118, 224, 15, '#ffd54f'], [194, 222, 10, '#f5b400'],
      [238, 206, 8, '#ffca28'], [92, 82, 8, '#ffd54f'], [156, 138, 9, '#ffca28'],
    ];
    for (const [x, y, r, col] of spots) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'lily') {
    // 2. Mirror Lake Egg — aqua mint shell with green lily pads & pink lotus centers
    ctx.fillStyle = '#9cf2d6';
    ctx.fillRect(0, 0, 256, 256);
    const pads: Array<[number, number, number, number]> = [
      [58, 68, 28, 0.2], [186, 58, 26, -0.6], [122, 132, 30, 0.5],
      [48, 188, 26, -0.2], [198, 186, 28, 0.8], [134, 218, 22, -0.4],
    ];
    for (const [x, y, r, ang] of pads) {
      ctx.fillStyle = '#3cc46a';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, ang + 0.28, ang + Math.PI * 2 - 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff6fa8';
      ctx.beginPath();
      ctx.arc(x - Math.cos(ang) * 4, y - Math.sin(ang) * 4, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'sandstone') {
    // 3. Dune Desert Egg — warm sand shell with brown zigzag cracks
    ctx.fillStyle = '#e7c57c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#9c622b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const cracks: Array<Array<[number, number]>> = [
      [[24, 48], [46, 62], [38, 84], [64, 96]],
      [[118, 34], [142, 52], [132, 74], [158, 92]],
      [[188, 96], [212, 114], [198, 138], [228, 152]],
      [[56, 138], [82, 152], [72, 178], [98, 198]],
      [[142, 158], [164, 176], [154, 202], [182, 220]],
      [[18, 198], [42, 214], [32, 238]],
    ];
    for (const path of cracks) {
      ctx.beginPath();
      path.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
  } else if (style === 'leaf') {
    // 4. Vine Jungle Egg — vibrant green shell with dark green diamond leaf scales
    ctx.fillStyle = '#6ec946';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const cx = col * 58 + (row % 2 === 0 ? 18 : 44);
        const cy = row * 52 + 24;
        ctx.fillStyle = (row + col) % 2 === 0 ? '#1b8a44' : '#2ea64f';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 16);
        ctx.lineTo(cx + 22, cy);
        ctx.lineTo(cx, cy + 16);
        ctx.lineTo(cx - 22, cy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#d4f7b5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy);
        ctx.lineTo(cx + 18, cy);
        ctx.stroke();
      }
    }
  } else if (style === 'frosted') {
    // 5. Frost Field Egg — icy pale blue shell with crisp 4-point sparkle stars
    ctx.fillStyle = '#d4efff';
    ctx.fillRect(0, 0, 256, 256);
    const stars: Array<[number, number, number, string]> = [
      [42, 48, 16, '#4895d9'], [118, 36, 11, '#79c2f2'], [196, 54, 18, '#38bdf8'],
      [78, 108, 20, '#3887c7'], [156, 102, 13, '#ffffff'], [224, 116, 12, '#79c2f2'],
      [38, 168, 15, '#ffffff'], [112, 174, 18, '#38bdf8'], [188, 178, 15, '#3887c7'],
      [68, 226, 14, '#79c2f2'], [150, 224, 16, '#ffffff'], [222, 228, 12, '#4895d9'],
    ];
    for (const [x, y, r, c] of stars) drawFourPointStar(x, y, r, c);
  } else if (style === 'lava') {
    // 6. Ember Volcano Egg — dark volcanic shell with glowing orange & yellow lava cracks
    ctx.fillStyle = '#3c241b';
    ctx.fillRect(0, 0, 256, 256);
    const veins: Array<{ color: string; w: number; pts: Array<[number, number]> }> = [
      { color: '#ffd43b', w: 8, pts: [[34, 0], [52, 54], [28, 112], [58, 178], [40, 256]] },
      { color: '#ff5500', w: 10, pts: [[102, 0], [122, 68], [94, 128], [126, 194], [108, 256]] },
      { color: '#ffd43b', w: 7, pts: [[172, 0], [156, 62], [186, 136], [162, 198], [178, 256]] },
      { color: '#ff7b00', w: 8, pts: [[224, 0], [208, 72], [238, 144], [214, 212], [228, 256]] },
    ];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const v of veins) {
      ctx.strokeStyle = v.color;
      ctx.lineWidth = v.w;
      ctx.beginPath();
      v.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
  } else if (style === 'pearl') {
    // 7. Deep Ocean Egg — pearly white shell with alternating pink & teal scalloped waves
    ctx.fillStyle = '#f8f4ff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.lineWidth = 6;
    for (let row = 0; row < 9; row++) {
      const y = row * 30 + 16;
      ctx.strokeStyle = row % 2 === 0 ? '#f472b6' : '#2dd4bf';
      ctx.beginPath();
      for (let x = -16; x < 288; x += 36) {
        ctx.arc(x + 18, y, 18, 0, Math.PI, false);
      }
      ctx.stroke();
    }
  } else if (style === 'fossil') {
    // 8. Dino Valley Egg — sandy tan shell with brown fossil bone prints
    ctx.fillStyle = '#d6c6a5';
    ctx.fillRect(0, 0, 256, 256);
    const drawBone = (cx: number, cy: number, rot: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.fillStyle = '#7e5a3c';
      ctx.fillRect(-20, -5, 40, 10);
      for (const ex of [-20, 20]) {
        for (const ey of [-6, 6]) {
          ctx.beginPath();
          ctx.arc(ex, ey, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };
    drawBone(58, 54, 0.2);
    drawBone(184, 62, -0.35);
    drawBone(118, 128, 0.08);
    drawBone(52, 184, -0.2);
    drawBone(192, 190, 0.3);
    drawBone(122, 224, -0.1);
  } else if (style === 'lightning') {
    // 9. Storm Peaks Egg — dark slate navy shell with bright yellow lightning bolts
    ctx.fillStyle = '#2d375b';
    ctx.fillRect(0, 0, 256, 256);
    const drawBolt = (cx: number, cy: number, s: number) => {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(cx + 4 * s, cy - 26 * s);
      ctx.lineTo(cx - 12 * s, cy + 2 * s);
      ctx.lineTo(cx - 1 * s, cy + 2 * s);
      ctx.lineTo(cx - 6 * s, cy + 28 * s);
      ctx.lineTo(cx + 12 * s, cy - 4 * s);
      ctx.lineTo(cx + 1 * s, cy - 4 * s);
      ctx.closePath();
      ctx.fill();
    };
    drawBolt(52, 62, 1.0);
    drawBolt(166, 58, 0.9);
    drawBolt(112, 134, 1.15);
    drawBolt(212, 146, 0.95);
    drawBolt(56, 204, 0.95);
    drawBolt(154, 212, 1.05);
  } else if (style === 'starry') {
    // 10. Starfield / Alien Egg — midnight indigo with glowing white, cyan & orange stars
    ctx.fillStyle = '#18144a';
    ctx.fillRect(0, 0, 256, 256);
    const stars: Array<[number, number, number, string]> = [
      [34, 38, 12, '#ffffff'], [86, 56, 15, '#38bdf8'], [148, 34, 10, '#fb923c'],
      [212, 58, 16, '#ffffff'], [54, 108, 14, '#fb923c'], [122, 114, 18, '#38bdf8'],
      [188, 118, 12, '#fde047'], [234, 104, 9, '#ffffff'], [38, 178, 15, '#38bdf8'],
      [98, 176, 11, '#ffffff'], [164, 178, 16, '#fb923c'], [216, 188, 12, '#38bdf8'],
      [68, 226, 13, '#fde047'], [138, 228, 12, '#ffffff'], [202, 232, 10, '#fb923c'],
    ];
    for (const [x, y, r, c] of stars) drawFourPointStar(x, y, r, c);
  } else if (style === 'petal') {
    // 11. Blossom Garden Egg — pale sakura pink with 5-petal pink flowers & golden centers
    ctx.fillStyle = '#ffe5f0';
    ctx.fillRect(0, 0, 256, 256);
    const drawFlower = (cx: number, cy: number, r: number) => {
      ctx.fillStyle = '#ff6aa9';
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72, r * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    };
    drawFlower(52, 56, 18);
    drawFlower(186, 60, 20);
    drawFlower(118, 126, 21);
    drawFlower(46, 188, 19);
    drawFlower(198, 184, 17);
    drawFlower(122, 222, 16);
  } else if (style === 'golden_ring') {
    // 12. Sky Temple Egg — ivory cream shell with golden horizontal stripes & coral dots
    ctx.fillStyle = '#fff9df';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 32; y < 256; y += 52) {
      ctx.fillStyle = '#ffca28';
      ctx.fillRect(0, y, 256, 16);
      ctx.fillStyle = '#fb7185';
      for (let x = 22; x < 256; x += 48) {
        ctx.beginPath();
        ctx.arc(x, y + 8, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'rune') {
    // 13. Magic Forest Egg — deep purple shell with glowing cyan & magenta rune hourglasses
    ctx.fillStyle = '#3b2466';
    ctx.fillRect(0, 0, 256, 256);
    ctx.lineWidth = 4;
    const runes: Array<[number, number, string]> = [
      [48, 54, '#2dd4bf'], [128, 46, '#e879f9'], [204, 58, '#2dd4bf'],
      [78, 126, '#e879f9'], [156, 132, '#2dd4bf'], [220, 122, '#e879f9'],
      [44, 198, '#2dd4bf'], [124, 196, '#e879f9'], [196, 206, '#2dd4bf'],
    ];
    for (const [cx, cy, col] of runes) {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 16);
      ctx.lineTo(cx + 10, cy - 16);
      ctx.lineTo(cx - 10, cy + 16);
      ctx.lineTo(cx + 10, cy + 16);
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = accentColor;
    for (let i = 0; i < 20; i++) {
      const x = ((i * 67) % 232) + 12;
      const y = ((i * 107) % 216) + 20;
      const r = 10 + (i % 10);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft glossy highlight sheen on every egg
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(82, 58, 22, 12, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, 1, 1, 4);
}
