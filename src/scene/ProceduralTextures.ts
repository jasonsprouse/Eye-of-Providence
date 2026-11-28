import * as THREE from 'three';

export interface GroveTextureSet {
  mossFloor: THREE.CanvasTexture;
  stonePlinth: THREE.CanvasTexture;
  cedarBark: THREE.CanvasTexture;
  eyeEmblem: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function createMossFloorCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b3123';
  ctx.fillRect(0, 0, 512, 512);

  // Layered organic moss tufts, pine needles, and rich forest loam
  const palette = ['#213d2a', '#294b31', '#16281d', '#33593a', '#3d3326'];
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1.5 + Math.random() * 6.5;
    ctx.fillStyle = palette[i % palette.length];
    ctx.globalAlpha = 0.22 + Math.random() * 0.32;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle clover & sunlit moss highlights
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 3 === 0 ? '#658c55' : '#4a7043';
    ctx.fillRect(x, y, 2.5, 5);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function createStonePlinthCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#474f56';
  ctx.fillRect(0, 0, 512, 512);

  // Granite mineral grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 52 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 8})`;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x, y, 2 + Math.random() * 4, 2 + Math.random() * 3);
  }

  // Carved ashlar stone joints
  ctx.globalAlpha = 0.38;
  ctx.strokeStyle = '#1f2529';
  ctx.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    const y = row * 128;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();

    const offset = row % 2 === 0 ? 0 : 128;
    for (let col = 0; col < 3; col++) {
      const x = (col * 256 + offset) % 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 128);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function createCedarBarkCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4a3121';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 460; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 512;
    const w = 2 + Math.random() * 5;
    const h = 24 + Math.random() * 90;
    ctx.fillStyle =
      i % 3 === 0 ? '#332014' : i % 3 === 1 ? '#61412b' : '#734f35';
    ctx.globalAlpha = 0.45;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function createEyeEmblemCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 266;

  // Radiant golden sunburst rays
  const rayGrad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 240);
  rayGrad.addColorStop(0, 'rgba(255, 232, 145, 0.95)');
  rayGrad.addColorStop(0.55, 'rgba(245, 179, 36, 0.45)');
  rayGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = rayGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 24; i++) {
    ctx.rotate((Math.PI * 2) / 24);
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.lineTo(5, -225);
    ctx.lineTo(-5, -225);
    ctx.closePath();
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(254, 240, 138, 0.55)' : 'rgba(251, 191, 36, 0.25)';
    ctx.fill();
  }
  ctx.restore();

  // Equilateral triangle frame
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(cx, 66);
  ctx.lineTo(426, 366);
  ctx.lineTo(86, 366);
  ctx.closePath();
  ctx.fillStyle = 'rgba(20, 29, 38, 0.72)';
  ctx.fill();
  ctx.stroke();

  // Almond Eye silhouette
  ctx.beginPath();
  ctx.moveTo(156, cy);
  ctx.quadraticCurveTo(cx, cy - 82, 356, cy);
  ctx.quadraticCurveTo(cx, cy + 82, 156, cy);
  ctx.closePath();
  ctx.fillStyle = '#fffbeb';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#f59e0b';
  ctx.stroke();

  // Iris & pupil
  const irisGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 42);
  irisGrad.addColorStop(0, '#0f172a');
  irisGrad.addColorStop(0.45, '#0284c7');
  irisGrad.addColorStop(0.85, '#34d399');
  irisGrad.addColorStop(1, '#fbbf24');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.fill();

  // Specular glint
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 12, cy - 12, 7, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

function createRadialCanvas(
  innerColor: string,
  outerColor: string
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.5, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return canvas;
}

export function createGroveTextures(maxAnisotropy = 4): GroveTextureSet {
  const aniso = Math.min(maxAnisotropy, 8);
  const mossFloor = finalizeColorTexture(createMossFloorCanvas(), 18, 18, aniso);
  const stonePlinth = finalizeColorTexture(
    createStonePlinthCanvas(),
    2,
    2,
    aniso
  );
  const cedarBark = finalizeColorTexture(createCedarBarkCanvas(), 1, 2, aniso);
  const eyeEmblem = finalizeColorTexture(createEyeEmblemCanvas(), 1, 1, aniso);
  const contactShadow = finalizeColorTexture(
    createRadialCanvas('rgba(4, 10, 8, 0.72)', 'rgba(4, 10, 8, 0)'),
    1,
    1,
    1
  );
  const particleGlow = finalizeColorTexture(
    createRadialCanvas('rgba(255, 241, 173, 0.95)', 'rgba(251, 191, 36, 0)'),
    1,
    1,
    1
  );

  return {
    mossFloor,
    stonePlinth,
    cedarBark,
    eyeEmblem,
    contactShadow,
    particleGlow,
    dispose: () => {
      mossFloor.dispose();
      stonePlinth.dispose();
      cedarBark.dispose();
      eyeEmblem.dispose();
      contactShadow.dispose();
      particleGlow.dispose();
    },
  };
}
