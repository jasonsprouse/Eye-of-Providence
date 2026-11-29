import * as THREE from 'three';
import * as xb from 'xrblocks';

import type {HarpAudioEngine} from '../audio/HarpAudioEngine.ts';
import {
  CIRCLE_CENTER_X,
  CIRCLE_CENTER_Z,
  GENERATIONAL_BOOTHS,
} from '../data/genealogyData.ts';
import {
  HOLO_THEATER_WORLD_POS,
} from '../scene/EyeOfProvidenceHoloTheater.ts';
import {NEWPORT_ARCH_WORLD_POS} from '../scene/NewportSolsticeTransit.ts';

export type WalkSpeedMode = 'stroll' | 'explore' | 'swift';
export type TurnMode = 'snap' | 'smooth';

export interface NavigationTelemetry {
  headingDeg: number;
  cardinal: string;
  distanceToSanctuary: number;
  nearestLandmark: string;
  walkSpeedMode: WalkSpeedMode;
  turnMode: TurnMode;
  teleportArmed: boolean;
}

export interface GroveNavigationCallbacks {
  onManualNavigationStart: () => void;
  onToggleMenu: () => void;
  onToggleHud: () => void;
  onEscapePressed: () => void;
  onTeleportArmedChanged: (armed: boolean) => void;
  onStatusMessage: (message: string) => void;
  onQuickEpochIndex?: (index: number) => void;
  onQuickHoloTheater?: () => void;
}

const SPEED_VALUES: Record<WalkSpeedMode, number> = {
  stroll: 2.4,
  explore: 3.8,
  swift: 5.6,
};

const CLEARING_MAX_RADIUS = 13.5;
const ARC_SEGMENTS = 24;
const ARC_BEAD_COUNT = 16;
const SNAP_TURN_RAD = THREE.MathUtils.degToRad(30);

// Reusable module-scoped math helpers (zero GC inside update loop)
const _yAxis = new THREE.Vector3(0, 1, 0);
const _camForward = new THREE.Vector3();
const _forestForward = new THREE.Vector3();
const _forestRight = new THREE.Vector3();
const _moveInput = new THREE.Vector3();
const _rotatedPos = new THREE.Vector3();
const _frontDir = new THREE.Vector3();
const _standSpot = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _rayQuat = new THREE.Quaternion();
const _arcPos = new THREE.Vector3();
const _arcVel = new THREE.Vector3();
const _prevArcPos = new THREE.Vector3();
const _hitScenePos = new THREE.Vector3();
const _hitForestPos = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _desktopRaycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _dummyObj = new THREE.Object3D();

/**
 * Unified Desktop + WebXR Navigation & Locomotion Controller.
 * - Desktop: Smooth Arrow / WASD directional glide (+ Shift sprint), mouse-drag look
 *   with 6px click-preserving deadband, Q/E turn, M menu hotkey, and T floor-teleport mode.
 * - WebXR: Dual thumbstick walk + comfort snap/smooth turning, plus live 3D parabolic
 *   hand/controller teleportation arc & glowing ground landing reticle.
 * - Operates cleanly on `worldRig` (canonical forest-space player position + rig yaw)
 *   so turning always pivots smoothly around the viewer's current standing spot.
 */
export class GroveNavigationController extends xb.Script {
  private worldRig: THREE.Group;
  private audio: HarpAudioEngine;
  private callbacks: GroveNavigationCallbacks;

  // Canonical forest-space viewer pose (worldRig transform is derived from these)
  private currentPlayerPos = new THREE.Vector3(0, 0, 0);
  private targetPlayerPos = new THREE.Vector3(0, 0, 0);
  private currentRigYaw = 0;
  private targetRigYaw = 0;
  private currentVelocity = new THREE.Vector3();
  private desktopPitch = 0;
  private targetDesktopPitch = 0;

  // User locomotion preferences
  private walkSpeedMode: WalkSpeedMode = 'explore';
  private turnMode: TurnMode = 'snap';
  private teleportArmed = false;

  // Desktop keyboard & mouse-drag state
  private pressedKeys = new Set<string>();
  private pointerDown = false;
  private dragActive = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerX = 0;
  private pointerY = 0;
  private hasPointerPos = false;

  // XR thumbstick snap-turn latch
  private snapTurnLatched = false;

  // Parabolic teleportation arc state & 3D visuals
  private squeezeTeleportSource: xb.Controller | null = null;
  private pinchHoldController: xb.Controller | null = null;
  private pinchHoldElapsed = 0;
  private teleportHitValid = false;
  private teleportLandingForest = new THREE.Vector3();
  private teleportLandingScene = new THREE.Vector3();

  private teleportGroup = new THREE.Group();
  private arcLine: THREE.Line | null = null;
  private arcPositions: Float32Array;
  private arcMat: THREE.LineBasicMaterial | null = null;
  private arcBeads: THREE.InstancedMesh | null = null;
  private arcBeadMat: THREE.MeshBasicMaterial | null = null;
  private landingReticle = new THREE.Group();
  private landingOuterMat: THREE.MeshBasicMaterial | null = null;
  private landingInnerRing: THREE.Mesh | null = null;
  private landingBeaconMat: THREE.MeshBasicMaterial | null = null;

  private elapsed = 0;
  private disposables: Array<{dispose: () => void}> = [];

  // Bound DOM listeners for deterministic cleanup
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onWindowBlurBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;

  constructor(
    worldRig: THREE.Group,
    audio: HarpAudioEngine,
    callbacks: GroveNavigationCallbacks
  ) {
    super();
    this.name = 'Grove Navigation Controller';
    this.worldRig = worldRig;
    this.audio = audio;
    this.callbacks = callbacks;
    this.arcPositions = new Float32Array((ARC_SEGMENTS + 1) * 3);

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onWindowBlurBound = () => this.pressedKeys.clear();
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = (e) => this.handlePointerUp(e);
    this.onContextMenuBound = (e) => {
      if (this.dragActive) e.preventDefault();
    };
  }

  init() {
    this.buildTeleportVisuals();
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onWindowBlurBound);
    window.addEventListener('pointerdown', this.onPointerDownBound, {
      passive: true,
    });
    window.addEventListener('pointermove', this.onPointerMoveBound, {
      passive: true,
    });
    window.addEventListener('pointerup', this.onPointerUpBound, {
      passive: true,
    });
    window.addEventListener('pointercancel', this.onPointerUpBound, {
      passive: true,
    });
    window.addEventListener('contextmenu', this.onContextMenuBound);
  }

  /**
   * Builds the multi-part 3D parabolic teleportation arc, glowing luminous beads,
   * and ground landing reticle (all non-interactive so XR reticles pass straight through).
   */
  private buildTeleportVisuals() {
    this.teleportGroup.name = 'Parabolic Teleport Arc';
    this.teleportGroup.visible = false;
    this.teleportGroup.xb = {pointerEvents: 'none'};

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.arcPositions, 3)
    );
    this.arcMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.arcLine = new THREE.Line(lineGeo, this.arcMat);
    this.arcLine.frustumCulled = false;
    this.arcLine.xb = {pointerEvents: 'none'};
    this.teleportGroup.add(this.arcLine);

    // Glowing tracer beads flowing along the parabolic trajectory
    const beadGeo = new THREE.SphereGeometry(0.022, 8, 8);
    this.arcBeadMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.arcBeads = new THREE.InstancedMesh(
      beadGeo,
      this.arcBeadMat,
      ARC_BEAD_COUNT
    );
    this.arcBeads.frustumCulled = false;
    this.arcBeads.xb = {pointerEvents: 'none'};
    this.teleportGroup.add(this.arcBeads);

    // Multi-part Ground Landing Reticle (outer halo + rotating inner compass + soft light cylinder)
    this.landingReticle.xb = {pointerEvents: 'none'};

    const outerRingGeo = new THREE.RingGeometry(0.28, 0.36, 36);
    outerRingGeo.rotateX(-Math.PI / 2);
    this.landingOuterMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, this.landingOuterMat);
    outerRing.position.y = 0.035;
    outerRing.xb = {pointerEvents: 'none'};
    this.landingReticle.add(outerRing);

    const innerRingGeo = new THREE.RingGeometry(0.12, 0.16, 6);
    innerRingGeo.rotateX(-Math.PI / 2);
    this.landingInnerRing = new THREE.Mesh(innerRingGeo, this.arcBeadMat);
    this.landingInnerRing.position.y = 0.04;
    this.landingInnerRing.xb = {pointerEvents: 'none'};
    this.landingReticle.add(this.landingInnerRing);

    const beaconGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.65, 24, 1, true);
    beaconGeo.translate(0, 0.34, 0);
    this.landingBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beacon = new THREE.Mesh(beaconGeo, this.landingBeaconMat);
    beacon.xb = {pointerEvents: 'none'};
    this.landingReticle.add(beacon);

    this.teleportGroup.add(this.landingReticle);
    this.add(this.teleportGroup);

    this.disposables.push(
      lineGeo,
      this.arcMat,
      beadGeo,
      this.arcBeadMat,
      outerRingGeo,
      this.landingOuterMat,
      innerRingGeo,
      beaconGeo,
      this.landingBeaconMat
    );
  }

  // ---------- Public Preset & Configuration API ----------

  focusSanctuary() {
    this.targetPlayerPos.set(0, 0, 0);
    this.targetRigYaw = 0;
    this.targetDesktopPitch = 0;
    this.currentVelocity.set(0, 0, 0);
  }

  glideToTarget(
    worldPos: [number, number, number],
    facingY: number,
    standDistance: number
  ) {
    _frontDir.set(Math.sin(facingY), 0, Math.cos(facingY));
    _standSpot
      .set(worldPos[0], 0, worldPos[2])
      .addScaledVector(_frontDir, standDistance);
    this.clampToClearing(_standSpot);
    this.targetPlayerPos.copy(_standSpot);
    this.targetRigYaw = -facingY;
    this.targetDesktopPitch = 0;
    this.currentVelocity.set(0, 0, 0);
  }

  teleportToForestPoint(x: number, z: number) {
    this.targetPlayerPos.set(x, 0, z);
    this.clampToClearing(this.targetPlayerPos);
    this.currentVelocity.set(0, 0, 0);
    this.audio.pluckNote(5, 'G-Harp', 0.14);
  }

  cycleWalkSpeedMode(): WalkSpeedMode {
    const order: WalkSpeedMode[] = ['stroll', 'explore', 'swift'];
    const idx = (order.indexOf(this.walkSpeedMode) + 1) % order.length;
    this.walkSpeedMode = order[idx];
    return this.walkSpeedMode;
  }

  toggleTurnMode(): TurnMode {
    this.turnMode = this.turnMode === 'snap' ? 'smooth' : 'snap';
    return this.turnMode;
  }

  setTeleportArmed(armed: boolean) {
    if (this.teleportArmed === armed) return;
    this.teleportArmed = armed;
    if (!armed) {
      this.teleportGroup.visible = false;
    }
    this.callbacks.onTeleportArmedChanged(armed);
  }

  toggleTeleportArmed(): boolean {
    this.setTeleportArmed(!this.teleportArmed);
    return this.teleportArmed;
  }

  isTeleportArmed(): boolean {
    return this.teleportArmed;
  }

  getWalkSpeedMode(): WalkSpeedMode {
    return this.walkSpeedMode;
  }

  getTurnMode(): TurnMode {
    return this.turnMode;
  }

  /** Computes live heading, distance from Sanctuary, and closest named landmark. */
  getTelemetry(): NavigationTelemetry {
    this.getForestForward(_forestForward);
    // Forest -Z is North (0 deg), +X is East (90 deg)
    const rawDeg = THREE.MathUtils.radToDeg(
      Math.atan2(_forestForward.x, -_forestForward.z)
    );
    const headingDeg = ((Math.round(rawDeg) % 360) + 360) % 360;
    const cardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const cardinal = cardinals[Math.round(headingDeg / 45) % 8];

    const px = this.currentPlayerPos.x;
    const pz = this.currentPlayerPos.z;
    const distSanctuary = Math.hypot(
      px - CIRCLE_CENTER_X,
      pz - CIRCLE_CENTER_Z
    );

    let nearestName = 'Eye of Providence Sanctuary';
    let bestDist = distSanctuary + 0.6; // slight bias toward Sanctuary when in center plaza

    const distTransit = Math.hypot(
      px - NEWPORT_ARCH_WORLD_POS[0],
      pz - NEWPORT_ARCH_WORLD_POS[2]
    );
    if (distTransit < bestDist) {
      bestDist = distTransit;
      nearestName = 'Newport Solstice Transit';
    }

    const distHolo = Math.hypot(
      px - HOLO_THEATER_WORLD_POS[0],
      pz - HOLO_THEATER_WORLD_POS[2]
    );
    if (distHolo < bestDist) {
      bestDist = distHolo;
      nearestName = 'Eye of Providence Holo-Theater & Atlas';
    }

    for (const booth of GENERATIONAL_BOOTHS) {
      const d = Math.hypot(
        px - booth.worldPosition[0],
        pz - booth.worldPosition[2]
      );
      if (d < bestDist) {
        bestDist = d;
        nearestName = `Epoch ${booth.roman} | ${booth.title}`;
      }
    }

    return {
      headingDeg,
      cardinal,
      distanceToSanctuary: distSanctuary,
      nearestLandmark: nearestName,
      walkSpeedMode: this.walkSpeedMode,
      turnMode: this.turnMode,
      teleportArmed: this.teleportArmed,
    };
  }

  // ---------- Desktop Keyboard & Mouse Drag Handlers ----------

  private isTypingInInput(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.isContentEditable
    );
  }

  private handleKeyDown(event: KeyboardEvent) {
    if (this.isTypingInInput(event.target)) return;

    const code = event.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      event.preventDefault();
    }

    if (!event.repeat) {
      if (code === 'KeyM') {
        this.callbacks.onToggleMenu();
        return;
      }
      if (code === 'KeyH') {
        this.callbacks.onToggleHud();
        return;
      }
      if (code === 'KeyG' && this.callbacks.onQuickHoloTheater) {
        this.callbacks.onQuickHoloTheater();
        return;
      }
      if (code === 'KeyT') {
        const armed = this.toggleTeleportArmed();
        this.callbacks.onStatusMessage(
          armed
            ? 'Teleport Aim armed | Point at any forest floor spot and click or pinch to glide there.'
            : 'Teleport Aim disarmed.'
        );
        return;
      }
      if (code === 'Escape') {
        if (this.teleportArmed) {
          this.setTeleportArmed(false);
          this.callbacks.onStatusMessage('Teleport Aim canceled.');
          return;
        }
        this.callbacks.onEscapePressed();
        return;
      }
      if (
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        this.callbacks.onQuickEpochIndex
      ) {
        if (code.startsWith('Digit')) {
          const digit = Number(code.slice(5));
          if (digit >= 1 && digit <= 9) {
            this.callbacks.onQuickEpochIndex(digit - 1);
            return;
          }
          if (digit === 0) {
            this.callbacks.onQuickEpochIndex(9);
            return;
          }
        }
      }
    }

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'KeyW' ||
      code === 'KeyS' ||
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'KeyQ' ||
      code === 'KeyE' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight'
    ) {
      if (!this.pressedKeys.has(code)) {
        this.callbacks.onManualNavigationStart();
      }
      this.pressedKeys.add(code);
    }
  }

  private handleKeyUp(event: KeyboardEvent) {
    this.pressedKeys.delete(event.code);
  }

  private getWebGLRenderer(): THREE.WebGLRenderer | null {
    return xb.core.renderer instanceof THREE.WebGLRenderer
      ? xb.core.renderer
      : null;
  }

  private isXRPresenting(): boolean {
    return Boolean(this.getWebGLRenderer()?.xr?.isPresenting);
  }

  private isCanvasEvent(event: PointerEvent): boolean {
    const dom = this.getWebGLRenderer()?.domElement;
    if (!dom) return false;
    return event.target === dom || event.target === document.body;
  }

  private handlePointerDown(event: PointerEvent) {
    if (this.isXRPresenting()) return;
    if (!this.isCanvasEvent(event)) return;
    if (event.button !== 0 && event.button !== 2) return;

    this.pointerDown = true;
    this.dragActive = false;
    this.pointerStartX = event.clientX;
    this.pointerStartY = event.clientY;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    this.pointerX = event.clientX;
    this.pointerY = event.clientY;
    this.hasPointerPos = true;
  }

  private handlePointerMove(event: PointerEvent) {
    this.pointerX = event.clientX;
    this.pointerY = event.clientY;
    this.hasPointerPos = true;

    if (!this.pointerDown || this.isXRPresenting()) return;

    const totalDist = Math.hypot(
      event.clientX - this.pointerStartX,
      event.clientY - this.pointerStartY
    );
    if (!this.dragActive && totalDist > 6) {
      this.dragActive = true;
      this.callbacks.onManualNavigationStart();
    }

    if (this.dragActive) {
      const dx = event.clientX - this.lastPointerX;
      const dy = event.clientY - this.lastPointerY;
      // Smooth panoramic mouse-drag look around the viewer's current standing spot
      this.targetRigYaw += dx * 0.0052;
      this.targetDesktopPitch = THREE.MathUtils.clamp(
        this.targetDesktopPitch + dy * 0.0032,
        -0.36,
        0.44
      );
    }

    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
  }

  private handlePointerUp(event: PointerEvent) {
    if (
      this.pointerDown &&
      !this.dragActive &&
      this.teleportArmed &&
      this.teleportHitValid &&
      !this.isXRPresenting() &&
      this.isCanvasEvent(event)
    ) {
      this.callbacks.onManualNavigationStart();
      this.teleportToForestPoint(
        this.teleportLandingForest.x,
        this.teleportLandingForest.z
      );
      this.setTeleportArmed(false);
    }

    this.pointerDown = false;
    this.dragActive = false;
  }

  // ---------- XR Controller & Hand Events (Squeeze + Open-Ground Pinch Teleport) ----------

  onSqueezeStart(event: xb.SelectEvent) {
    const controller = event.source?.controller;
    if (!controller) return;
    this.squeezeTeleportSource = controller;
    this.callbacks.onManualNavigationStart();
  }

  onSqueezeEnd(event: xb.SelectEvent) {
    if (
      this.squeezeTeleportSource &&
      event.source?.controller === this.squeezeTeleportSource
    ) {
      if (this.teleportHitValid) {
        this.teleportToForestPoint(
          this.teleportLandingForest.x,
          this.teleportLandingForest.z
        );
      }
      this.squeezeTeleportSource = null;
      if (!this.teleportArmed) {
        this.teleportGroup.visible = false;
      }
    }
  }

  onSelectStart(event: xb.SelectEvent) {
    // Only engage open-ground teleport when user is NOT clicking a UI card, booth, harp, or NPE
    if (event.target) return;
    const controller = event.source?.controller;
    if (!controller) return;

    if (this.teleportArmed && this.teleportHitValid) {
      this.callbacks.onManualNavigationStart();
      this.teleportToForestPoint(
        this.teleportLandingForest.x,
        this.teleportLandingForest.z
      );
      this.setTeleportArmed(false);
      return;
    }

    // In XR sessions, pinch-and-hold on empty ground smoothly casts a hand teleport arc
    if (this.isXRPresenting()) {
      this.pinchHoldController = controller;
      this.pinchHoldElapsed = 0;
    }
  }

  onSelectEnd(event: xb.SelectEvent) {
    if (
      this.pinchHoldController &&
      event.source?.controller === this.pinchHoldController
    ) {
      if (this.pinchHoldElapsed > 0.16 && this.teleportHitValid) {
        this.callbacks.onManualNavigationStart();
        this.teleportToForestPoint(
          this.teleportLandingForest.x,
          this.teleportLandingForest.z
        );
      }
      this.pinchHoldController = null;
      this.pinchHoldElapsed = 0;
      if (!this.teleportArmed && !this.squeezeTeleportSource) {
        this.teleportGroup.visible = false;
      }
    }
  }

  // ---------- Per-Frame Kinematics, XR Sticks & Parabolic Arc ----------

  private getForestForward(out: THREE.Vector3): THREE.Vector3 {
    const cam = xb.core.camera;
    if (cam) {
      cam.getWorldDirection(_camForward);
      _camForward.y = 0;
      if (_camForward.lengthSq() > 0.0001) {
        _camForward.normalize();
      } else {
        _camForward.set(0, 0, -1);
      }
    } else {
      _camForward.set(0, 0, -1);
    }
    return out.copy(_camForward).applyAxisAngle(_yAxis, -this.currentRigYaw);
  }

  private clampToClearing(pos: THREE.Vector3) {
    const dx = pos.x - CIRCLE_CENTER_X;
    const dz = pos.z - CIRCLE_CENTER_Z;
    const dist = Math.hypot(dx, dz);
    if (dist > CLEARING_MAX_RADIUS && dist > 0.001) {
      const scale = CLEARING_MAX_RADIUS / dist;
      pos.x = CIRCLE_CENTER_X + dx * scale;
      pos.z = CIRCLE_CENTER_Z + dz * scale;
    }
    pos.y = 0;
  }

  private pollDesktopKeyboard(dt: number) {
    let fwd = 0;
    let strafe = 0;
    let yawTurn = 0;

    if (this.pressedKeys.has('ArrowUp') || this.pressedKeys.has('KeyW')) {
      fwd += 1;
    }
    if (this.pressedKeys.has('ArrowDown') || this.pressedKeys.has('KeyS')) {
      fwd -= 1;
    }
    if (this.pressedKeys.has('ArrowRight') || this.pressedKeys.has('KeyD')) {
      strafe += 1;
    }
    if (this.pressedKeys.has('ArrowLeft') || this.pressedKeys.has('KeyA')) {
      strafe -= 1;
    }
    if (this.pressedKeys.has('KeyQ')) yawTurn += 1;
    if (this.pressedKeys.has('KeyE')) yawTurn -= 1;

    if (yawTurn !== 0) {
      this.targetRigYaw += yawTurn * 1.45 * dt;
    }

    if (fwd !== 0 || strafe !== 0) {
      this.getForestForward(_forestForward);
      _forestRight.crossVectors(_forestForward, _yAxis).normalize();
      _moveInput
        .set(0, 0, 0)
        .addScaledVector(_forestForward, fwd)
        .addScaledVector(_forestRight, strafe);
      if (_moveInput.lengthSq() > 1) _moveInput.normalize();

      const sprintMult =
        this.pressedKeys.has('ShiftLeft') || this.pressedKeys.has('ShiftRight')
          ? 1.45
          : 1.0;
      const speed = SPEED_VALUES[this.walkSpeedMode] * sprintMult;
      _moveInput.multiplyScalar(speed);

      this.currentVelocity.x = THREE.MathUtils.damp(
        this.currentVelocity.x,
        _moveInput.x,
        10,
        dt
      );
      this.currentVelocity.z = THREE.MathUtils.damp(
        this.currentVelocity.z,
        _moveInput.z,
        10,
        dt
      );
      this.targetPlayerPos.x += this.currentVelocity.x * dt;
      this.targetPlayerPos.z += this.currentVelocity.z * dt;
      this.clampToClearing(this.targetPlayerPos);
    } else {
      this.currentVelocity.x = THREE.MathUtils.damp(
        this.currentVelocity.x,
        0,
        12,
        dt
      );
      this.currentVelocity.z = THREE.MathUtils.damp(
        this.currentVelocity.z,
        0,
        12,
        dt
      );
    }
  }

  private pollXRThumbsticks(dt: number) {
    const controllers = xb.core.input?.controllers;
    if (!controllers || controllers.length === 0) return;

    let moveX = 0;
    let moveY = 0;
    let turnX = 0;

    for (let i = 0; i < controllers.length; i++) {
      const ctrl = controllers[i];
      const gp = ctrl.inputSource?.gamepad ?? ctrl.gamepad;
      if (!gp || !gp.axes || gp.axes.length < 2) continue;

      const handedness = ctrl.inputSource?.handedness;
      // WebXR xr-standard controllers place thumbstick at axes[2], axes[3]
      const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0];
      const ay = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1];

      if (handedness === 'left' || (!handedness && i === 0)) {
        if (Math.abs(ax) > 0.16) moveX = ax;
        if (Math.abs(ay) > 0.16) moveY = ay;
      } else if (handedness === 'right' || (!handedness && i === 1)) {
        if (Math.abs(ax) > 0.16) turnX = ax;
      }
    }

    if (moveX !== 0 || moveY !== 0) {
      this.callbacks.onManualNavigationStart();
      this.getForestForward(_forestForward);
      _forestRight.crossVectors(_forestForward, _yAxis).normalize();
      const speed = SPEED_VALUES[this.walkSpeedMode];
      // Stick up is negative Y (-1)
      this.targetPlayerPos.addScaledVector(_forestForward, -moveY * speed * dt);
      this.targetPlayerPos.addScaledVector(_forestRight, moveX * speed * dt);
      this.clampToClearing(this.targetPlayerPos);
    }

    if (this.turnMode === 'snap') {
      if (Math.abs(turnX) > 0.58 && !this.snapTurnLatched) {
        this.callbacks.onManualNavigationStart();
        this.targetRigYaw += turnX > 0 ? SNAP_TURN_RAD : -SNAP_TURN_RAD;
        this.snapTurnLatched = true;
      } else if (Math.abs(turnX) < 0.24) {
        this.snapTurnLatched = false;
      }
    } else if (Math.abs(turnX) > 0.18) {
      this.callbacks.onManualNavigationStart();
      this.targetRigYaw += turnX * 1.65 * dt;
    }
  }

  private getActiveTeleportSource(): xb.Controller | null {
    if (this.squeezeTeleportSource) return this.squeezeTeleportSource;
    if (this.pinchHoldController && this.pinchHoldElapsed > 0.16) {
      return this.pinchHoldController;
    }
    if (!this.teleportArmed) return null;

    // Prefer right hand wrist/controller in XR when Teleport is armed
    const controllers = xb.core.input?.controllers;
    if (controllers && controllers.length > 0 && this.isXRPresenting()) {
      const rightCtrl =
        controllers.find((c) => c.inputSource?.handedness === 'right') ??
        controllers[0];
      return rightCtrl;
    }
    return null;
  }

  private updateTeleportArc(dt: number) {
    if (this.pinchHoldController) {
      this.pinchHoldElapsed += dt;
    }

    const xrPresenting = this.isXRPresenting();
    const xrSource = this.getActiveTeleportSource();
    const showDesktopTeleport =
      !xrPresenting && this.teleportArmed && this.hasPointerPos;

    if (!xrSource && !showDesktopTeleport) {
      this.teleportGroup.visible = false;
      this.teleportHitValid = false;
      return;
    }

    let hitFound = false;

    if (xrSource) {
      // Cast curved parabolic arc from hand/controller world pose
      const hands = xb.core.user?.hands;
      const rightIndex = hands?.getIndexTip(xb.Handedness.RIGHT);
      const rightWrist = hands?.getWrist(xb.Handedness.RIGHT);

      if (
        rightIndex &&
        rightWrist &&
        xrSource.inputSource?.handedness !== 'left' &&
        hands?.isValid(xb.Handedness.RIGHT)
      ) {
        rightIndex.getWorldPosition(_rayOrigin);
        rightWrist.getWorldPosition(_prevArcPos);
        _rayDir.subVectors(_rayOrigin, _prevArcPos).normalize();
      } else {
        xrSource.getWorldPosition(_rayOrigin);
        xrSource.getWorldQuaternion(_rayQuat);
        _rayDir.set(0, 0, -1).applyQuaternion(_rayQuat).normalize();
      }

      // Parabolic ballistic trajectory: v0 = 8.2 m/s, g = -9.8 m/s^2
      _arcPos.copy(_rayOrigin);
      _arcVel.copy(_rayDir).multiplyScalar(8.2);
      const gravity = -9.8;
      const stepDt = 0.055;
      let hitIndex = ARC_SEGMENTS;

      for (let i = 0; i <= ARC_SEGMENTS; i++) {
        this.arcPositions[i * 3] = _arcPos.x;
        this.arcPositions[i * 3 + 1] = _arcPos.y;
        this.arcPositions[i * 3 + 2] = _arcPos.z;

        if (!hitFound && i > 0 && _arcPos.y <= 0.02) {
          const prevY = _prevArcPos.y;
          const tFrac =
            prevY > 0.02 ? (prevY - 0.02) / Math.max(prevY - _arcPos.y, 0.001) : 1;
          _hitScenePos.lerpVectors(_prevArcPos, _arcPos, tFrac);
          _hitScenePos.y = 0.02;
          hitFound = true;
          hitIndex = i;
        }

        if (hitFound) {
          this.arcPositions[i * 3] = _hitScenePos.x;
          this.arcPositions[i * 3 + 1] = _hitScenePos.y;
          this.arcPositions[i * 3 + 2] = _hitScenePos.z;
        } else {
          _prevArcPos.copy(_arcPos);
          _arcPos.addScaledVector(_arcVel, stepDt);
          _arcVel.y += gravity * stepDt;
        }
      }

      if (hitFound && hitIndex > 0) {
        this.teleportLandingScene.copy(_hitScenePos);
      }
    } else if (showDesktopTeleport) {
      // Desktop Teleport Aim mode: raycast mouse onto y=0 floor & draw graceful curved arc
      const dom = this.getWebGLRenderer()?.domElement;
      const cam = xb.core.camera;
      if (dom && cam) {
        const rect = dom.getBoundingClientRect();
        _pointerNdc.set(
          ((this.pointerX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
          -((this.pointerY - rect.top) / Math.max(rect.height, 1)) * 2 + 1
        );
        _desktopRaycaster.setFromCamera(_pointerNdc, cam);
        const hit = _desktopRaycaster.ray.intersectPlane(
          _groundPlane,
          _hitScenePos
        );
        if (hit && _hitScenePos.distanceTo(cam.position) < 28) {
          hitFound = true;
          this.teleportLandingScene.copy(_hitScenePos);

          // Graceful parabolic arc from lower-right camera view down to floor target
          _rayOrigin.set(0.32, -0.32, -0.45).applyMatrix4(cam.matrixWorld);
          const dist = _rayOrigin.distanceTo(_hitScenePos);
          const arcLift = Math.min(2.4, Math.max(0.45, dist * 0.22));
          for (let i = 0; i <= ARC_SEGMENTS; i++) {
            const t = i / ARC_SEGMENTS;
            const x = THREE.MathUtils.lerp(_rayOrigin.x, _hitScenePos.x, t);
            const z = THREE.MathUtils.lerp(_rayOrigin.z, _hitScenePos.z, t);
            const y =
              THREE.MathUtils.lerp(_rayOrigin.y, 0.03, t) +
              4 * arcLift * t * (1 - t);
            this.arcPositions[i * 3] = x;
            this.arcPositions[i * 3 + 1] = y;
            this.arcPositions[i * 3 + 2] = z;
          }
        }
      }
    }

    if (!hitFound) {
      this.teleportGroup.visible = false;
      this.teleportHitValid = false;
      return;
    }

    // Convert scene-space landing point into forest-space coordinates inside worldRig
    _hitForestPos.copy(this.teleportLandingScene);
    this.worldRig.worldToLocal(_hitForestPos);
    const radialDist = Math.hypot(
      _hitForestPos.x - CIRCLE_CENTER_X,
      _hitForestPos.z - CIRCLE_CENTER_Z
    );
    const inBounds = radialDist <= CLEARING_MAX_RADIUS;
    this.teleportHitValid = inBounds;
    if (inBounds) {
      this.teleportLandingForest.set(_hitForestPos.x, 0, _hitForestPos.z);
    }

    // Update GPU buffer, glowing beads, and landing ring visuals
    this.teleportGroup.visible = true;
    const posAttr = this.arcLine?.geometry.getAttribute(
      'position'
    ) as THREE.BufferAttribute | undefined;
    if (posAttr) posAttr.needsUpdate = true;

    const validColor = inBounds ? 0x34d399 : 0xf97316;
    const beadColor = inBounds ? 0xfde047 : 0xfb7185;
    this.arcMat?.color.setHex(validColor);
    this.arcBeadMat?.color.setHex(beadColor);
    this.landingOuterMat?.color.setHex(validColor);
    this.landingBeaconMat?.color.setHex(validColor);

    if (this.arcBeads) {
      const flowOffset = (this.elapsed * 0.65) % 1;
      for (let b = 0; b < ARC_BEAD_COUNT; b++) {
        const t = ((b / ARC_BEAD_COUNT + flowOffset) % 1) * ARC_SEGMENTS;
        const idx0 = Math.min(ARC_SEGMENTS - 1, Math.floor(t));
        const frac = t - idx0;
        const bx = THREE.MathUtils.lerp(
          this.arcPositions[idx0 * 3],
          this.arcPositions[(idx0 + 1) * 3],
          frac
        );
        const by = THREE.MathUtils.lerp(
          this.arcPositions[idx0 * 3 + 1],
          this.arcPositions[(idx0 + 1) * 3 + 1],
          frac
        );
        const bz = THREE.MathUtils.lerp(
          this.arcPositions[idx0 * 3 + 2],
          this.arcPositions[(idx0 + 1) * 3 + 2],
          frac
        );
        _dummyObj.position.set(bx, by, bz);
        const pulse = 0.75 + 0.35 * Math.sin(this.elapsed * 5 + b);
        _dummyObj.scale.setScalar(pulse);
        _dummyObj.updateMatrix();
        this.arcBeads.setMatrixAt(b, _dummyObj.matrix);
      }
      this.arcBeads.instanceMatrix.needsUpdate = true;
    }

    this.landingReticle.position.set(
      this.teleportLandingScene.x,
      0.01,
      this.teleportLandingScene.z
    );
    if (this.landingInnerRing) {
      this.landingInnerRing.rotation.y = this.elapsed * 2.2;
    }
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.elapsed += dt;

    this.pollDesktopKeyboard(dt);
    this.pollXRThumbsticks(dt);

    // Smoothly damp canonical forest-space player position & rig yaw
    this.currentPlayerPos.x = THREE.MathUtils.damp(
      this.currentPlayerPos.x,
      this.targetPlayerPos.x,
      6.5,
      dt
    );
    this.currentPlayerPos.z = THREE.MathUtils.damp(
      this.currentPlayerPos.z,
      this.targetPlayerPos.z,
      6.5,
      dt
    );

    let deltaYaw = this.targetRigYaw - this.currentRigYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    this.currentRigYaw += deltaYaw * (1 - Math.exp(-7.5 * dt));

    // Apply pivot-accurate worldRig transform so turning always rotates around the player's spot
    _rotatedPos
      .copy(this.currentPlayerPos)
      .applyAxisAngle(_yAxis, this.currentRigYaw);
    this.worldRig.position.set(-_rotatedPos.x, 0, -_rotatedPos.z);
    this.worldRig.rotation.y = this.currentRigYaw;

    // Gentle desktop-only vertical pitch look (never mutates headset pose in WebXR)
    const cam = xb.core.camera;
    if (cam && !this.isXRPresenting()) {
      this.desktopPitch = THREE.MathUtils.damp(
        this.desktopPitch,
        this.targetDesktopPitch,
        8.5,
        dt
      );
      if (Math.abs(this.desktopPitch) > 0.0005 || this.dragActive) {
        cam.rotation.order = 'YXZ';
        cam.rotation.x = this.desktopPitch;
      }
    } else if (this.desktopPitch !== 0) {
      this.desktopPitch = 0;
      this.targetDesktopPitch = 0;
    }

    this.updateTeleportArc(dt);
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    window.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    window.removeEventListener('contextmenu', this.onContextMenuBound);
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
  }
}
