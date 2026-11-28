import * as THREE from 'three';
import * as xb from 'xrblocks';

import type {HarpAudioEngine} from '../audio/HarpAudioEngine.ts';
import {NPE_PROFILES} from '../data/genealogyData.ts';
import type {
  HarpPurchaseEvent,
  HarpVariant,
  NPEProfile,
  NPEState,
} from '../types.ts';
import type {GenerationalBooth} from './GenerationalBooth.ts';
import {
  createHarpGeometryGroup,
  type HarpOfGodObject,
  type HarpSanctuary,
} from './HarpSanctuary.ts';

const _targetVec = new THREE.Vector3();
const _dirVec = new THREE.Vector3();
const _beamTarget = new THREE.Vector3();

/**
 * An autonomous Non-Person Entity (NPE): a luminous geometric-ethereal forest steward
 * that studies generational family trees and purchases Harps of God from the Sanctuary.
 */
export class NPEAgent extends xb.MeshScript {
  readonly profile: NPEProfile;
  private booths: GenerationalBooth[];
  private sanctuary: HarpSanctuary;
  private audio: HarpAudioEngine;
  private onAnnounce: (msg: string) => void;
  private onPurchase: (evt: HarpPurchaseEvent) => void;

  private state: NPEState = 'WANDERING_TO_BOOTH';
  private currentBooth: GenerationalBooth;
  private targetHarp: HarpOfGodObject | null = null;
  private stateTimer = 0;
  private bobPhase: number;
  private harpsOwnedCount = 0;

  private coreMesh: THREE.Mesh;
  private outerRing: THREE.Mesh;
  private innerRing: THREE.Mesh;
  private crownPrism: THREE.Mesh;
  private scanBeam: THREE.Mesh;
  private carriedHarpGroup: THREE.Group | null = null;
  private disposables: Array<{dispose: () => void}> = [];
  private isHovered = false;

  constructor(
    profile: NPEProfile,
    startPos: THREE.Vector3,
    booths: GenerationalBooth[],
    sanctuary: HarpSanctuary,
    audio: HarpAudioEngine,
    onAnnounce: (msg: string) => void,
    onPurchase: (evt: HarpPurchaseEvent) => void
  ) {
    // Invisible hit sphere for comfortable XR pinch/ray selection
    const hitGeo = new THREE.SphereGeometry(0.32, 12, 10);
    const hitMat = new THREE.MeshBasicMaterial({visible: false});
    super(hitGeo, hitMat);

    this.profile = profile;
    this.booths = booths;
    this.sanctuary = sanctuary;
    this.audio = audio;
    this.onAnnounce = onAnnounce;
    this.onPurchase = onPurchase;
    this.name = profile.designation;
    this.position.copy(startPos);
    this.bobPhase = Math.random() * Math.PI * 2;

    this.currentBooth =
      booths.find((b) => b.data.id === profile.focusBoothId) ?? booths[0];

    // Multi-part non-human geometric sculpture (octahedral prism core + twin gimbal rings + crown)
    const coreGeo = new THREE.OctahedronGeometry(0.16, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: profile.accentColor,
      emissive: profile.accentColor,
      emissiveIntensity: 0.72,
      roughness: 0.16,
      metalness: 0.42,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.coreMesh.xb = {pointerEvents: 'none'};
    this.add(this.coreMesh);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf7d070,
      roughness: 0.2,
      metalness: 0.92,
      emissive: 0x4c3004,
      emissiveIntensity: 0.35,
    });

    const outerRingGeo = new THREE.TorusGeometry(0.24, 0.014, 8, 36);
    this.outerRing = new THREE.Mesh(outerRingGeo, goldMat);
    this.outerRing.xb = {pointerEvents: 'none'};
    this.add(this.outerRing);

    const innerRingGeo = new THREE.TorusGeometry(0.19, 0.011, 8, 32);
    this.innerRing = new THREE.Mesh(innerRingGeo, goldMat);
    this.innerRing.rotation.x = Math.PI / 2;
    this.innerRing.xb = {pointerEvents: 'none'};
    this.add(this.innerRing);

    const crownGeo = new THREE.ConeGeometry(0.065, 0.14, 4);
    this.crownPrism = new THREE.Mesh(crownGeo, coreMat);
    this.crownPrism.position.y = 0.27;
    this.crownPrism.xb = {pointerEvents: 'none'};
    this.add(this.crownPrism);

    // Translucent golden inspection beam displayed while studying a 3D family tree
    const beamGeo = new THREE.CylinderGeometry(0.008, 0.045, 1.0, 8, 1, true);
    beamGeo.translate(0, 0.5, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: profile.accentColor,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.scanBeam = new THREE.Mesh(beamGeo, beamMat);
    this.scanBeam.visible = false;
    this.scanBeam.xb = {pointerEvents: 'none'};
    this.add(this.scanBeam);

    this.disposables.push(
      coreGeo,
      coreMat,
      goldMat,
      outerRingGeo,
      innerRingGeo,
      crownGeo,
      beamGeo,
      beamMat
    );
  }

  onHoverEnter() {
    this.isHovered = true;
  }

  onHoverExit() {
    this.isHovered = false;
  }

  onObjectSelectStart(event: xb.SelectEvent) {
    this.audio.narrate(this.profile.reflection);
    this.commandBuyHarpNow();
    event.stopPropagation();
  }

  /** Commands this NPE to visit a specific generational booth right away. */
  summonToBooth(booth: GenerationalBooth) {
    this.currentBooth = booth;
    this.state = 'WANDERING_TO_BOOTH';
    this.stateTimer = 0;
    this.scanBeam.visible = false;
    this.onAnnounce(
      `${this.profile.designation} gliding to Booth ${booth.data.roman} (${booth.data.title}).`
    );
  }

  /** Immediately sends this NPE to the Sanctuary to purchase a Harp of God. */
  commandBuyHarpNow() {
    const harp = this.sanctuary.findAvailableHarp(this.profile.preferredHarp);
    if (!harp) return;
    this.targetHarp = harp;
    this.state = 'APPROACHING_SANCTUARY';
    this.stateTimer = 0;
    this.scanBeam.visible = false;
    this.onAnnounce(
      `${this.profile.designation} heading to Sanctuary to purchase ${harp.item.name}!`
    );
  }

  private equipMiniatureHarp(harp: HarpOfGodObject) {
    if (this.carriedHarpGroup) {
      this.remove(this.carriedHarpGroup);
      this.carriedHarpGroup = null;
    }
    const built = createHarpGeometryGroup(
      harp.item.variant,
      harp.item.colorValue,
      harp.item.emissiveValue,
      0.34
    );
    this.carriedHarpGroup = built.group;
    this.carriedHarpGroup.position.set(0.32, 0.08, 0);
    this.carriedHarpGroup.traverse((obj) => {
      obj.xb = {pointerEvents: 'none'};
    });
    this.disposables.push(...built.disposables);
    this.add(this.carriedHarpGroup);
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.bobPhase += dt;
    this.stateTimer += dt;

    // Spin non-human geometric rings & hover pulse
    const speedMult = this.isHovered ? 2.2 : 1.0;
    this.coreMesh.rotation.y += dt * 0.9 * speedMult;
    this.outerRing.rotation.x += dt * 1.15 * speedMult;
    this.outerRing.rotation.y += dt * 0.65 * speedMult;
    this.innerRing.rotation.z -= dt * 1.45 * speedMult;
    this.crownPrism.position.y = 0.27 + Math.sin(this.bobPhase * 3.1) * 0.03;

    if (this.carriedHarpGroup) {
      const orbitA = this.bobPhase * 1.6;
      this.carriedHarpGroup.position.set(
        Math.cos(orbitA) * 0.34,
        0.04 + Math.sin(this.bobPhase * 2.4) * 0.04,
        Math.sin(orbitA) * 0.34
      );
      this.carriedHarpGroup.rotation.y = -orbitA;
    }

    const parent = this.parent;
    if (!parent) return;

    if (this.state === 'WANDERING_TO_BOOTH') {
      this.currentBooth.getTreeInspectionPoint(_targetVec);
      parent.worldToLocal(_targetVec);
      _targetVec.y = 1.55 + Math.sin(this.bobPhase * 1.8) * 0.08;

      if (this.moveToward(_targetVec, 1.45, dt) < 0.25) {
        this.state = 'STUDYING_TREE';
        this.stateTimer = 0;
        this.currentBooth.setStatus(
          `${this.profile.designation} scanning 3D family tree…`
        );
      }
    } else if (this.state === 'STUDYING_TREE') {
      this.currentBooth.getTreeInspectionPoint(_targetVec);
      parent.worldToLocal(_targetVec);
      const orbitAngle = this.stateTimer * 0.85;
      _targetVec.x += Math.cos(orbitAngle) * 0.42;
      _targetVec.z += Math.sin(orbitAngle) * 0.42;
      _targetVec.y = 1.62 + Math.sin(this.bobPhase * 2.2) * 0.08;
      this.moveToward(_targetVec, 1.1, dt);

      // Aim subtle golden scan beam at the booth's 3D family tree nodes
      this.currentBooth.tree.getNodeWorldPosition(
        Math.floor(this.stateTimer * 1.2),
        _beamTarget
      );
      this.scanBeam.visible = true;
      this.scanBeam.lookAt(_beamTarget);
      const dist = this.getWorldPosition(_dirVec).distanceTo(_beamTarget);
      this.scanBeam.scale.set(1, 1, Math.max(0.2, dist));

      if (this.stateTimer > 6.5) {
        this.scanBeam.visible = false;
        this.targetHarp = this.sanctuary.findAvailableHarp(
          this.profile.preferredHarp
        );
        this.state = 'APPROACHING_SANCTUARY';
        this.stateTimer = 0;
        if (this.targetHarp) {
          this.onAnnounce(
            `${this.profile.designation} resonated with ${this.currentBooth.data.title} — approaching Sanctuary to buy ${this.targetHarp.item.name}.`
          );
        }
      }
    } else if (this.state === 'APPROACHING_SANCTUARY') {
      if (!this.targetHarp) {
        this.targetHarp = this.sanctuary.findAvailableHarp(
          this.profile.preferredHarp
        );
      }
      if (!this.targetHarp) {
        this.state = 'WANDERING_TO_BOOTH';
        return;
      }

      this.sanctuary.getHarpWorldPosition(this.targetHarp, _targetVec);
      parent.worldToLocal(_targetVec);
      _targetVec.y += 0.65;

      if (this.moveToward(_targetVec, 1.65, dt) < 0.36) {
        this.state = 'PURCHASING_HARP';
        this.stateTimer = 0;
      }
    } else if (this.state === 'PURCHASING_HARP') {
      if (!this.targetHarp) {
        this.state = 'WANDERING_TO_BOOTH';
        return;
      }
      this.sanctuary.getHarpWorldPosition(this.targetHarp, _targetVec);
      parent.worldToLocal(_targetVec);
      const a = this.stateTimer * 3.4;
      _targetVec.x += Math.cos(a) * 0.32;
      _targetVec.z += Math.sin(a) * 0.32;
      _targetVec.y += 0.58;
      this.moveToward(_targetVec, 2.2, dt);

      if (this.stateTimer > 1.8) {
        const event = this.sanctuary.completeNPEPurchase(
          this.targetHarp,
          this.profile.designation,
          this.currentBooth.data.title
        );
        this.harpsOwnedCount += 1;
        this.equipMiniatureHarp(this.targetHarp);
        this.onPurchase(event);
        this.currentBooth.setStatus(
          `${this.profile.designation} acquired ${event.harpName} (${this.harpsOwnedCount} owned)!`
        );
        this.state = 'CELEBRATING';
        this.stateTimer = 0;
      }
    } else if (this.state === 'CELEBRATING') {
      this.position.y = 1.95 + Math.sin(this.stateTimer * 5.0) * 0.14;
      if (this.stateTimer > 3.2) {
        // Pick the next generational booth in the grove to study
        const idx = this.booths.indexOf(this.currentBooth);
        this.currentBooth = this.booths[(idx + 1) % this.booths.length];
        this.targetHarp = null;
        this.state = 'WANDERING_TO_BOOTH';
        this.stateTimer = 0;
      }
    }
  }

  private moveToward(
    target: THREE.Vector3,
    speed: number,
    dt: number
  ): number {
    _dirVec.subVectors(target, this.position);
    const dist = _dirVec.length();
    if (dist > 0.001) {
      const step = Math.min(dist, speed * dt);
      this.position.addScaledVector(_dirVec, step / dist);
    }
    return dist;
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

/**
 * Manages the fleet of autonomous Non-Person Entities (NPEs) patrolling the forest,
 * studying generational family trees, and purchasing Harps of God.
 */
export class NPEAgentSystem extends xb.Script {
  private agents: NPEAgent[] = [];
  private booths: GenerationalBooth[];
  private sanctuary: HarpSanctuary;
  private audio: HarpAudioEngine;
  private onAnnounce: (msg: string) => void;
  private onPurchase: (evt: HarpPurchaseEvent) => void;
  private nextDispatchIndex = 0;

  constructor(
    booths: GenerationalBooth[],
    sanctuary: HarpSanctuary,
    audio: HarpAudioEngine,
    onAnnounce: (msg: string) => void,
    onPurchase: (evt: HarpPurchaseEvent) => void
  ) {
    super();
    this.name = 'Non-Person Entity (NPE) Autonomous System';
    this.booths = booths;
    this.sanctuary = sanctuary;
    this.audio = audio;
    this.onAnnounce = onAnnounce;
    this.onPurchase = onPurchase;
  }

  init() {
    const startOffsets: Array<[number, number, number]> = [
      [-2.8, 1.6, -1.3],
      [-1.1, 1.75, -3.2],
      [1.2, 1.65, -3.1],
      [2.9, 1.7, -1.4],
    ];

    NPE_PROFILES.forEach((profile, index) => {
      const start = new THREE.Vector3(...startOffsets[index % startOffsets.length]);
      const agent = new NPEAgent(
        profile,
        start,
        this.booths,
        this.sanctuary,
        this.audio,
        this.onAnnounce,
        this.onPurchase
      );
      this.agents.push(agent);
      this.add(agent);
    });
  }

  summonNearestToBooth(booth: GenerationalBooth) {
    if (this.agents.length === 0) return;
    const chosen = this.agents[this.nextDispatchIndex % this.agents.length];
    this.nextDispatchIndex++;
    chosen.summonToBooth(booth);
  }

  dispatchBuyerNow() {
    if (this.agents.length === 0) return;
    const chosen = this.agents[this.nextDispatchIndex % this.agents.length];
    this.nextDispatchIndex++;
    chosen.commandBuyHarpNow();
  }

  /** Resonates with a matching NPE whenever the explorer discovers a forest Harp of God. */
  pulseResonance(variant: HarpVariant) {
    const matching = this.agents.find(
      (a) => a.profile.preferredHarp === variant
    );
    if (matching) {
      matching.commandBuyHarpNow();
    } else {
      this.dispatchBuyerNow();
    }
  }
}
