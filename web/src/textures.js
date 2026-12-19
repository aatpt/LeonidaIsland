import * as THREE from 'three';

function makeCanvasTexture(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#24272d';
    ctx.fillRect(0, 0, w, h);
    // Asphalt grain noise
    for (let i = 0; i < 3200; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const v = 28 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Subtle tire wear tracks
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(46, 0, 34, h);
    ctx.fillRect(w - 80, 0, 34, h);
    // White shoulder lines
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(10, 0, 6, h);
    ctx.fillRect(w - 16, 0, 6, h);
    // Double yellow / dashed center line
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(w / 2 - 3, 24, 6, 92);
    ctx.fillRect(w / 2 - 3, 152, 6, 86);
  }, 1, 1);
}

export function createBuildingTexture(baseHex, windowLitHex = '#7dd3fc') {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    // Subtle stucco plaster variation
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
    // Horizontal floor ledges
    const rows = 4;
    const cols = 4;
    const rw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, r * rh, w, 4);
      for (let c = 0; c < cols; c++) {
        const wx = c * rw + 10;
        const wy = r * rh + 12;
        const ww = rw - 20;
        const wh = rh - 22;
        // Window frame
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        // Glass pane
        const lit = (r + c) % 3 !== 0;
        ctx.fillStyle = lit ? windowLitHex : '#0f172a';
        ctx.fillRect(wx, wy, ww, wh);
        // Diagonal reflection sheen
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + ww * 0.55, wy);
        ctx.lineTo(wx, wy + wh * 0.55);
        ctx.closePath();
        ctx.fill();
      }
    }
  }, 1, 1);
}

export function createWaterTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0c6882';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const len = 18 + Math.random() * 38;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(125,211,252,0.28)' : 'rgba(8,47,73,0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y - 4, x + len, y);
      ctx.stroke();
    }
  }, 18, 18);
}

export function createSidewalkTexture() {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
  }, 6, 6);
}
