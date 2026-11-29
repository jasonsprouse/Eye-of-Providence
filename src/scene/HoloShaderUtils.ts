import * as THREE from 'three';

import {
  ATLAS_BOUNDS,
  CONTINENT_POLYGONS,
  projectLatLngToUV,
} from '../data/providenceGeoData.ts';
import type {GeoCoordinate} from '../types.ts';

/**
 * Custom WebGL GLSL Holographic Material with view-angle Fresnel rim glow,
 * scrolling horizontal scanlines, subtle vertical shimmer, and dual-tint depth.
 * Runs cleanly at 72–90 FPS in Meta Quest Browser without heavy post-processing.
 */
export function createHologramMaterial(
  baseHex: number,
  rimHex = 0xfff3c4,
  opacity = 0.78
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: {value: 0},
      uBaseColor: {value: new THREE.Color(baseHex)},
      uRimColor: {value: new THREE.Color(rimHex)},
      uOpacity: {value: opacity},
      uPulse: {value: 0},
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uRimColor;
      uniform float uOpacity;
      uniform float uPulse;

      varying vec3 vWorldPos;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;

      void main() {
        vec3 n = normalize(gl_FrontFacing ? vNormalWorld : -vNormalWorld);
        float ndotv = clamp(abs(dot(n, normalize(vViewDir))), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.15);

        float scanA = 0.5 + 0.5 * sin(vWorldPos.y * 92.0 - uTime * 5.2);
        float scanB = 0.5 + 0.5 * sin(vWorldPos.y * 24.0 + uTime * 2.1);
        float scanline = mix(0.68, 1.18, scanA * 0.75 + scanB * 0.25);

        float sweep = exp(-pow(fract(vWorldPos.y * 0.8 - uTime * 0.32) - 0.5, 2.0) * 42.0);
        vec3 color = mix(uBaseColor, uRimColor, fresnel * 0.78 + sweep * 0.35 + uPulse * 0.25);
        float alpha = clamp((0.18 + fresnel * 0.78 + sweep * 0.22) * scanline * uOpacity, 0.0, 0.96);

        gl_FragColor = vec4(color * (1.05 + uPulse * 0.45), alpha);
      }
    `,
  });
}

/**
 * Volumetric holographic projector beam rising from the obsidian plinth lens.
 */
export function createHoloBeamMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: {value: 0},
      uColor: {value: new THREE.Color(colorHex)},
      uIntensity: {value: 0.42},
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        float verticalFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 0.65);
        float waves = 0.68 + 0.32 * sin(vUv.y * 34.0 - uTime * 3.8);
        float streams = 0.75 + 0.25 * sin(vUv.x * 37.699 + uTime * 1.1);
        float alpha = verticalFade * edge * waves * streams * uIntensity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(uColor * 1.25, alpha);
      }
    `,
  });
}

/**
 * Renders the museum-grade Obsidian & Burnished Gold transatlantic cartographic
 * map texture for the Native 3D VR Map Table (2048x1024, SRGBColorSpace).
 */
export function createTransatlanticMapTexture(
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep oceanic obsidian bathymetry gradient
    const bgGrad = ctx.createRadialGradient(
      width * 0.52,
      height * 0.5,
      80,
      width * 0.5,
      height * 0.5,
      width * 0.65
    );
    bgGrad.addColorStop(0, '#0d1a26');
    bgGrad.addColorStop(0.55, '#09121b');
    bgGrad.addColorStop(1, '#050a10');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle bathymetric compass rhumb lines from mid-Atlantic
    const rhumbOriginX = width * 0.56;
    const rhumbOriginY = height * 0.54;
    ctx.strokeStyle = 'rgba(226, 179, 92, 0.065)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(rhumbOriginX, rhumbOriginY);
      ctx.lineTo(
        rhumbOriginX + Math.cos(a) * width,
        rhumbOriginY + Math.sin(a) * width
      );
      ctx.stroke();
    }

    // Etched latitude & longitude graticule grid
    ctx.strokeStyle = 'rgba(148, 197, 235, 0.12)';
    ctx.lineWidth = 1;
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(216, 186, 128, 0.52)';

    for (let lng = -120; lng <= 30; lng += 15) {
      const {u} = projectLatLngToUV(40, lng);
      const x = u * width;
      ctx.beginPath();
      ctx.moveTo(x, 22);
      ctx.lineTo(x, height - 22);
      ctx.stroke();
      const label = lng === 0 ? '0°' : lng > 0 ? `${lng}°E` : `${Math.abs(lng)}°W`;
      ctx.fillText(label, x + 6, height - 30);
    }

    for (let lat = 30; lat <= 60; lat += 10) {
      const {v} = projectLatLngToUV(lat, 0);
      const y = (1 - v) * height;
      ctx.beginPath();
      ctx.moveTo(22, y);
      ctx.lineTo(width - 22, y);
      ctx.stroke();
      ctx.fillText(`${lat}°N`, 28, y - 8);
    }

    // Highlighted 38.7°N Venus / Chesapeake-Tennessee latitudinal alignment band
    const {v: venusV} = projectLatLngToUV(38.7, 0);
    const venusY = (1 - venusV) * height;
    ctx.save();
    ctx.setLineDash([12, 9]);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, venusY);
    ctx.lineTo(width - 40, venusY);
    ctx.stroke();
    ctx.restore();

    // Draw stylized continental landmasses in slate-emerald with burnished brass coastlines
    for (const poly of CONTINENT_POLYGONS) {
      ctx.beginPath();
      poly.forEach(([lng, lat], idx) => {
        const {u, v} = projectLatLngToUV(lat, lng);
        const x = u * width;
        const y = (1 - v) * height;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();

      const landGrad = ctx.createLinearGradient(0, 0, 0, height);
      landGrad.addColorStop(0, '#182b33');
      landGrad.addColorStop(0.5, '#13242b');
      landGrad.addColorStop(1, '#101d24');
      ctx.fillStyle = landGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(226, 179, 92, 0.62)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // Subtle ocean & cartographic titles
    ctx.fillStyle = 'rgba(226, 179, 92, 0.28)';
    ctx.font = '600 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('ATLANTIC OCEAN', width * 0.56, height * 0.58);
    ctx.font = '500 20px Georgia, serif';
    ctx.fillStyle = 'rgba(148, 197, 235, 0.28)';
    ctx.fillText('NORTH AMERICA', width * 0.24, height * 0.44);
    ctx.fillText('EUROPE & MEDITERRANEAN', width * 0.84, height * 0.36);

    // Ornate compass rose in bottom-left Pacific corner
    const cx = width * 0.085;
    const cy = height * 0.81;
    const r = 56;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(226, 179, 92, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? r * 0.96 : r * 0.64;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.fillStyle = '#f3d078';
    ctx.font = '700 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -r - 8);
    ctx.restore();

    // Double brass border frame
    ctx.strokeStyle = 'rgba(226, 179, 92, 0.72)';
    ctx.lineWidth = 5;
    ctx.strokeRect(14, 14, width - 28, height - 28);
    ctx.strokeStyle = 'rgba(226, 179, 92, 0.26)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    // Subtle header cartouche
    ctx.fillStyle = 'rgba(11, 14, 19, 0.78)';
    ctx.fillRect(width * 0.31, 24, width * 0.38, 42);
    ctx.strokeStyle = 'rgba(226, 179, 92, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(width * 0.31, 24, width * 0.38, 42);
    ctx.fillStyle = '#f3d078';
    ctx.font = '600 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `EYE OF PROVIDENCE | TRANSATLANTIC ATLAS (${ATLAS_BOUNDS.latMin}°N - ${ATLAS_BOUNDS.latMax}°N)`,
      width * 0.5,
      51
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws a crisp live mini-map radar showing a hovered tree node's exact real-world
 * latitude/longitude pin across the transatlantic theater.
 */
export function drawNodeMiniMap(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  geo: GeoCoordinate,
  accentHex: string
): void {
  ctx.clearRect(0, 0, width, height);

  // Dark obsidian water backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#09121a');
  bg.addColorStop(1, '#0e1d29');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Graticule lines
  ctx.strokeStyle = 'rgba(148, 197, 235, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const x = (i / 6) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let j = 1; j < 4; j++) {
    const y = (j / 4) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Landmasses
  for (const poly of CONTINENT_POLYGONS) {
    ctx.beginPath();
    poly.forEach(([lng, lat], idx) => {
      const {u, v} = projectLatLngToUV(lat, lng);
      const x = u * width;
      const y = (1 - v) * height;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = '#1b313a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 179, 92, 0.5)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Exact target coordinate pin & crosshairs
  const {u, v} = projectLatLngToUV(geo.lat, geo.lng);
  const px = u * width;
  const py = (1 - v) * height;

  ctx.strokeStyle = 'rgba(243, 208, 120, 0.45)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(px, 0);
  ctx.lineTo(px, height);
  ctx.moveTo(0, py);
  ctx.lineTo(width, py);
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer radar glow ring
  const glow = ctx.createRadialGradient(px, py, 2, px, py, 18);
  glow.addColorStop(0, accentHex);
  glow.addColorStop(0.55, 'rgba(243, 208, 120, 0.35)');
  glow.addColorStop(1, 'rgba(243, 208, 120, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, 18, 0, Math.PI * 2);
  ctx.fill();

  // Concentric beacon rings & bright center dot
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(px, py, 9, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Subtle brass frame
  ctx.strokeStyle = 'rgba(226, 179, 92, 0.48)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);
}
