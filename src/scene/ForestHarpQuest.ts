import * as THREE from 'three';
import * as xb from 'xrblocks';

import type {HarpAudioEngine} from '../audio/HarpAudioEngine.ts';
import {FOREST_QUEST_RELICS} from '../data/genealogyData.ts';
import type {ForestRelicData} from '../types.ts';
import {createHarpGeometryGroup} from './HarpSanctuary.ts';
import type {GroveTextureSet} from './ProceduralTextures.ts';

const _startPos = new THREE.Vector3();
const _endPos = new THREE.Vector3();
const _midPos = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();

/**
 * Interactive hidden woodland shrine holding a collectible Forest Harp of God.
 * Built as a multi-part mossy cairn, carved rune ring, aura pillar, and floating 3D Harp.
 */
export class ForestRelicShrine extends xb.MeshScript {
  readonly data: ForestRelicData;
  private onAcquire: (shrine: ForestRelicShrine) => void;
  private textures: GroveTextureSet;

  private harpGroup: THREE.Group;
  private beaconBeam: THREE.Mesh;
  private auraRing: THREE.Mesh;
  private runeHalo: THREE.Mesh;
  private disposables: Array<{dispose: () => void}> = [];

  private acquired = false;
  private isHovered = false;
  private isTracked = false;
  private phase = Math.random() * Math.PI * 2;
  private ascendProgress = 0;

  constructor(
    data: ForestRelicData,
    textures: GroveTextureSet,
    onAcquire: (shrine: ForestRelicShrine) => void
  ) {
    // Generous invisible hit cylinder so pinch/ray selection feels effortless in VR & desktop
    const hitGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.85, 14);
    hitGeo.translate(0, 0.92, 0);
    const hitMat = new THREE.MeshBasicMaterial({visible: false});
    super(hitGeo, hitMat);

    this.data = data;
    this.textures = textures;
    this.onAcquire = onAcquire;
    this.name = `Hidden Relic: ${data.name}`;

    this.position.set(
      data.worldPosition[0],
      data.worldPosition[1],
      data.worldPosition[2]
    );
    this.rotation.y = data.facingY;

    const isAurora = data.effectTheme === 'aurora';
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stonePlinth,
      color: isAurora ? 0x566f66 : 0x766c58,
      roughness: 0.86,
      metalness: 0.08,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: data.colorValue,
      emissive: data.colorValue,
      emissiveIntensity: 0.9,
      roughness: 0.22,
      metalness: 0.78,
    });
    this.disposables.push(stoneMat, trimMat);

    // Contact shadow grounding the woodland cairn
    const shadowGeo = new THREE.PlaneGeometry(1.75, 1.75);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.018;
    shadow.xb = {pointerEvents: 'none'};
    this.add(shadow);
    this.disposables.push(shadowGeo, shadowMat);

    // Stepped ancient woodland stone cairn (bottom-center flush at y=0)
    const baseGeo = new THREE.CylinderGeometry(0.48, 0.62, 0.24, 7);
    const base = new THREE.Mesh(baseGeo, stoneMat);
    base.position.y = 0.12;
    base.receiveShadow = true;
    base.castShadow = true;
    base.xb = {pointerEvents: 'none'};
    this.add(base);

    const midGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.44, 7);
    const mid = new THREE.Mesh(midGeo, stoneMat);
    mid.position.y = 0.46;
    mid.castShadow = true;
    mid.xb = {pointerEvents: 'none'};
    this.add(mid);
    this.disposables.push(baseGeo, midGeo);

    // Glowing rune collar & ground aura ring
    const ringGeo = new THREE.TorusGeometry(0.56, 0.018, 8, 36);
    ringGeo.rotateX(Math.PI / 2);
    this.auraRing = new THREE.Mesh(ringGeo, trimMat);
    this.auraRing.position.y = 0.06;
    this.auraRing.xb = {pointerEvents: 'none'};
    this.add(this.auraRing);

    const haloGeo = new THREE.TorusGeometry(0.34, 0.013, 8, 32);
    this.runeHalo = new THREE.Mesh(haloGeo, trimMat);
    this.runeHalo.position.y = 1.25;
    this.runeHalo.xb = {pointerEvents: 'none'};
    this.add(this.runeHalo);
    this.disposables.push(ringGeo, haloGeo);

    // Subtle vertical woodland shimmer beacon so hidden Harps glint among the pines
    const beamGeo = new THREE.CylinderGeometry(0.06, 0.28, 3.8, 12, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: data.colorValue,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.beaconBeam = new THREE.Mesh(beamGeo, beamMat);
    this.beaconBeam.position.y = 2.0;
    this.beaconBeam.xb = {pointerEvents: 'none'};
    this.add(this.beaconBeam);
    this.disposables.push(beamGeo, beamMat);

    // Floating 3D Harp of God relic
    const built = createHarpGeometryGroup(
      data.variant,
      data.colorValue,
      data.emissiveValue,
      1.15
    );
    this.harpGroup = built.group;
    this.harpGroup.position.y = 0.88;
    this.harpGroup.traverse((obj) => {
      obj.xb = {pointerEvents: 'none'};
    });
    this.disposables.push(...built.disposables);
    this.add(this.harpGroup);
  }

  get isAcquired(): boolean {
    return this.acquired;
  }

  setTracked(tracked: boolean) {
    this.isTracked = tracked;
  }

  markAcquired() {
    if (this.acquired) return;
    this.acquired = true;
    this.isTracked = false;
    this.ascendProgress = 0.001;
    // Disable pointer hit once acquired so it never blocks gaze or clicks behind it
    this.xb = {pointerEvents: 'none'};
  }

  onHoverEnter() {
    if (!this.acquired) this.isHovered = true;
  }

  onHoverExit() {
    this.isHovered = false;
  }

  onObjectSelectStart(event: xb.SelectEvent) {
    if (this.acquired) return;
    this.onAcquire(this);
    event.stopPropagation();
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.phase += dt;

    const beamMat = this.beaconBeam.material as THREE.MeshBasicMaterial;

    if (this.acquired) {
      this.ascendProgress = Math.min(1, this.ascendProgress + dt * 0.75);
      const ease = 1 - Math.pow(1 - this.ascendProgress, 3);

      // Harp ascends in a spiral of light and dissolves gracefully into the canopy
      this.harpGroup.position.y = 0.88 + ease * 2.4;
      this.harpGroup.rotation.y += dt * 4.5;
      const shrink = Math.max(0.001, 1 - ease);
      this.harpGroup.scale.setScalar(1.15 * shrink);
      if (this.ascendProgress >= 1) {
        this.harpGroup.visible = false;
        this.runeHalo.visible = false;
      }

      beamMat.opacity = Math.max(0.03, (1 - ease) * 0.42);
      this.auraRing.scale.setScalar(1 + ease * 0.35);
      return;
    }

    const targetScale = this.isHovered ? 1.28 : this.isTracked ? 1.18 : 1.05;
    const currentScale = THREE.MathUtils.damp(
      this.harpGroup.scale.x,
      targetScale,
      8,
      dt
    );
    this.harpGroup.scale.setScalar(currentScale);
    this.harpGroup.position.y =
      0.88 + Math.sin(this.phase * 2.1) * 0.06 + (this.isHovered ? 0.08 : 0);
    this.harpGroup.rotation.y += dt * (this.isHovered ? 1.6 : 0.6);

    this.runeHalo.rotation.y -= dt * 0.85;
    this.runeHalo.rotation.x = Math.sin(this.phase * 1.1) * 0.45;
    this.runeHalo.position.y = this.harpGroup.position.y + 0.35;

    const targetOpacity = this.isTracked
      ? 0.28 + Math.sin(this.phase * 4.0) * 0.08
      : this.isHovered
        ? 0.3
        : 0.12 + Math.sin(this.phase * 1.6) * 0.03;
    beamMat.opacity = THREE.MathUtils.damp(beamMat.opacity, targetOpacity, 6, dt);
  }

  dispose() {
    this.geometry.dispose();
    (this.material as THREE.Material).dispose();
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
  }
}

export interface QuestCallbacks {
  onRelicAcquired: (
    relic: ForestRelicData,
    counts: {green: number; yellow: number; total: number; allFound: boolean}
  ) => void;
}

/**
 * Orchestrates the 6 hidden woodland Harps of God shrines and the glowing
 * guiding wisp trail emitter for harmonic wayfinding.
 */
export class ForestHarpQuest extends xb.Script {
  private textures: GroveTextureSet;
  private audio: HarpAudioEngine;
  private callbacks: QuestCallbacks;

  private shrines: ForestRelicShrine[] = [];
  private acquiredIds = new Set<string>();
  private greenCount = 0;
  private yellowCount = 0;
  private activeGuideShrine: ForestRelicShrine | null = null;

  // Animated glowing wisp trail guiding from explorer toward the tracked Harp shrine
  private wispPoints: THREE.Points | null = null;
  private wispCount = 26;
  private wispProgress = 0;
  private wispActive = false;
  private wispFromLocal = new THREE.Vector3(0, 1.35, 0);
  private wispToLocal = new THREE.Vector3(0, 1.35, -4);
  private disposables: Array<{dispose: () => void}> = [];

  constructor(
    textures: GroveTextureSet,
    audio: HarpAudioEngine,
    callbacks: QuestCallbacks
  ) {
    super();
    this.name = 'Forest Harps of God Quest';
    this.textures = textures;
    this.audio = audio;
    this.callbacks = callbacks;
  }

  init() {
    for (const relic of FOREST_QUEST_RELICS) {
      const shrine = new ForestRelicShrine(relic, this.textures, (found) => {
        this.handleAcquireShrine(found);
      });
      this.shrines.push(shrine);
      this.add(shrine);
    }

    this.buildGuidingWispTrail();
  }

  private buildGuidingWispTrail() {
    const positions = new Float32Array(this.wispCount * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.particleGlow,
      color: 0x34d399,
      size: 0.24,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.wispPoints = new THREE.Points(geo, mat);
    this.wispPoints.frustumCulled = false;
    this.wispPoints.xb = {pointerEvents: 'none'};
    this.add(this.wispPoints);
    this.disposables.push(geo, mat);
  }

  getProgress() {
    return {
      green: this.greenCount,
      yellow: this.yellowCount,
      total: this.acquiredIds.size,
      maxTotal: FOREST_QUEST_RELICS.length,
      allFound: this.acquiredIds.size >= FOREST_QUEST_RELICS.length,
    };
  }

  /**
   * Locates the next undiscovered forest Harp of God, fires an animated emerald or
   * golden wisp trail toward it with a directional harmonic chime, and returns the shrine.
   */
  seekNextHarp(): ForestRelicShrine | null {
    const remaining = this.shrines.filter((s) => !s.isAcquired);
    if (remaining.length === 0) return null;

    // Pick next unacquired shrine (alternating Green / Yellow naturally by array order)
    let target = remaining[0];
    if (this.activeGuideShrine && !this.activeGuideShrine.isAcquired) {
      const idx = remaining.indexOf(this.activeGuideShrine);
      target = remaining[(idx + 1) % remaining.length];
    }

    for (const s of this.shrines) {
      s.setTracked(s === target);
    }
    this.activeGuideShrine = target;

    // Launch glowing wisp stream from viewer's current location in worldRig space to shrine
    if (this.parent) {
      xb.core.camera.getWorldPosition(_startPos);
      this.parent.worldToLocal(_startPos);
      this.wispFromLocal.copy(_startPos);
      this.wispFromLocal.y = Math.max(1.2, this.wispFromLocal.y - 0.15);
    } else {
      this.wispFromLocal.set(0, 1.35, 0);
    }
    this.wispToLocal.set(
      target.data.worldPosition[0],
      1.35,
      target.data.worldPosition[2]
    );

    if (this.wispPoints) {
      const mat = this.wispPoints.material as THREE.PointsMaterial;
      mat.color.setHex(target.data.colorValue);
    }
    this.wispActive = true;
    this.wispProgress = 0;

    this.audio.playRadarPing(target.data.variant);
    return target;
  }

  private handleAcquireShrine(shrine: ForestRelicShrine) {
    if (shrine.isAcquired) return;

    shrine.markAcquired();
    this.acquiredIds.add(shrine.data.id);
    if (shrine.data.variant === 'G-Harp') this.greenCount += 1;
    else this.yellowCount += 1;

    if (this.activeGuideShrine === shrine) {
      this.activeGuideShrine = null;
      this.wispActive = false;
    }

    const allFound = this.acquiredIds.size >= FOREST_QUEST_RELICS.length;
    this.audio.playRelicDiscoveryFanfare(shrine.data.variant);

    this.callbacks.onRelicAcquired(shrine.data, {
      green: this.greenCount,
      yellow: this.yellowCount,
      total: this.acquiredIds.size,
      allFound,
    });
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);

    if (this.wispPoints) {
      const mat = this.wispPoints.material as THREE.PointsMaterial;
      if (this.wispActive && this.activeGuideShrine && !this.activeGuideShrine.isAcquired) {
        this.wispProgress += dt * 0.42;
        if (this.wispProgress > 1.35) this.wispProgress = 0;

        mat.opacity = THREE.MathUtils.damp(mat.opacity, 0.92, 6, dt);
        const attr = this.wispPoints.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;

        _midPos
          .copy(this.wispFromLocal)
          .lerp(this.wispToLocal, 0.5);
        _midPos.y += 1.45;

        for (let i = 0; i < this.wispCount; i++) {
          const t = (this.wispProgress - i * 0.035 + 1.35) % 1.35;
          const u = Math.min(Math.max(t, 0), 1);
          const inv = 1 - u;

          // Quadratic Bezier arc with gentle spiral flutter
          _tmpPos.set(
            inv * inv * this.wispFromLocal.x +
              2 * inv * u * _midPos.x +
              u * u * this.wispToLocal.x +
              Math.sin(u * 12 + i) * 0.11,
            inv * inv * this.wispFromLocal.y +
              2 * inv * u * _midPos.y +
              u * u * this.wispToLocal.y +
              Math.cos(u * 10 + i) * 0.09,
            inv * inv * this.wispFromLocal.z +
              2 * inv * u * _midPos.z +
              u * u * this.wispToLocal.z
          );
          attr.setXYZ(i, _tmpPos.x, _tmpPos.y, _tmpPos.z);
        }
        attr.needsUpdate = true;
      } else {
        mat.opacity = THREE.MathUtils.damp(mat.opacity, 0, 5, dt);
      }
    }
  }

  dispose() {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
  }
}
