import * as THREE from 'three';
import * as xb from 'xrblocks';

import type {HarpAudioEngine} from '../audio/HarpAudioEngine.ts';
import {
  ATLAS_MAP_PINS,
  ATLAS_MIGRATION_ARCS,
  formatCoordinates,
  HOLO_SCENE_BY_ID,
  HOLO_SCENES,
  projectLatLngToUV,
} from '../data/providenceGeoData.ts';
import type {GeoCoordinate, HoloSceneData, HoloSceneId, MapPinData} from '../types.ts';
import {GROVE_UI} from '../ui/GroveUITheme.ts';
import {buildHoloDiorama, type BuiltHoloDiorama} from './HoloDioramaFactory.ts';
import {
  createHoloBeamMaterial,
  createTransatlanticMapTexture,
} from './HoloShaderUtils.ts';
import type {GroveTextureSet} from './ProceduralTextures.ts';

/**
 * West-southwest Sanctuary clearing coordinates, mirroring the Newport Solstice
 * Observatory ([4.35, 0, 0.25]) symmetrically across the central clearing.
 */
export const HOLO_THEATER_WORLD_POS: [number, number, number] = [-4.15, 0, 0.25];
export const HOLO_THEATER_FACING_Y = Math.atan2(
  0 - HOLO_THEATER_WORLD_POS[0],
  -2.0 - HOLO_THEATER_WORLD_POS[2]
);

const MAP_WIDTH = 1.66;
const MAP_DEPTH = 0.88;

export interface HoloTheaterCallbacks {
  onStatusMessage: (message: string) => void;
  onJumpToEpoch: (epochId: string) => void;
  onFocusTheater: () => void;
}

/**
 * Interactive 3D glowing map pin seated on the Native 3D VR Transatlantic Map Table.
 * Responds to gaze/ray hover, pinch/click, and direct hand touch.
 */
class AtlasMapPin extends xb.MeshScript {
  readonly data: MapPinData;
  private onHoverChange: (pin: AtlasMapPin | null) => void;
  private onSelectPin: (pin: AtlasMapPin) => void;
  private stem: THREE.Mesh;
  private ring: THREE.Mesh;
  private beacon: THREE.Mesh;
  private isHovered = false;
  private isHighlighted = false;
  private phase = Math.random() * Math.PI * 2;
  private lastTriggerAt = 0;

  constructor(
    data: MapPinData,
    localX: number,
    localZ: number,
    onHoverChange: (pin: AtlasMapPin | null) => void,
    onSelectPin: (pin: AtlasMapPin) => void
  ) {
    const headGeo = new THREE.OctahedronGeometry(0.024, 1);
    const headMat = new THREE.MeshStandardMaterial({
      color: data.accentColor,
      emissive: data.accentColor,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.4,
    });
    super(headGeo, headMat);

    this.data = data;
    this.onHoverChange = onHoverChange;
    this.onSelectPin = onSelectPin;
    this.name = `Atlas Pin: ${data.label}`;
    this.position.set(localX, 0.055, localZ);

    const stemGeo = new THREE.CylinderGeometry(0.004, 0.006, 0.055, 8);
    const stemMat = new THREE.MeshBasicMaterial({
      color: 0xf3d078,
      transparent: true,
      opacity: 0.78,
    });
    this.stem = new THREE.Mesh(stemGeo, stemMat);
    this.stem.position.y = -0.028;
    this.stem.xb = {pointerEvents: 'none'};
    this.add(this.stem);

    const ringGeo = new THREE.RingGeometry(0.018, 0.032, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: data.accentColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(ringGeo, ringMat);
    this.ring.position.y = -0.05;
    this.ring.xb = {pointerEvents: 'none'};
    this.add(this.ring);

    const beaconGeo = new THREE.CylinderGeometry(0.005, 0.014, 0.28, 10, 1, true);
    beaconGeo.translate(0, 0.14, 0);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: data.accentColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.beacon = new THREE.Mesh(beaconGeo, beaconMat);
    this.beacon.visible = false;
    this.beacon.xb = {pointerEvents: 'none'};
    this.add(this.beacon);
  }

  setHighlighted(active: boolean) {
    this.isHighlighted = active;
    this.refreshVisuals();
  }

  private refreshVisuals() {
    const mat = this.material as THREE.MeshStandardMaterial;
    const beaconMat = this.beacon.material as THREE.MeshBasicMaterial;
    if (this.isHovered) {
      mat.color.setHex(0xffffff);
      mat.emissiveIntensity = 1.6;
      this.beacon.visible = true;
      beaconMat.opacity = 0.55;
    } else if (this.isHighlighted) {
      mat.color.setHex(0xfef3c7);
      mat.emissiveIntensity = 1.3;
      this.beacon.visible = true;
      beaconMat.opacity = 0.36;
    } else {
      mat.color.setHex(this.data.accentColor);
      mat.emissiveIntensity = 0.72;
      this.beacon.visible = false;
      beaconMat.opacity = 0;
    }
  }

  private triggerSelect() {
    const now = performance.now();
    if (now - this.lastTriggerAt < 250) return;
    this.lastTriggerAt = now;
    this.onSelectPin(this);
  }

  onHoverEnter() {
    this.isHovered = true;
    this.refreshVisuals();
    this.onHoverChange(this);
  }

  onHoverExit() {
    this.isHovered = false;
    this.refreshVisuals();
    this.onHoverChange(null);
  }

  onObjectSelectStart(event: xb.SelectEvent) {
    this.triggerSelect();
    event.stopPropagation();
  }

  onObjectTouchStart(event: xb.ObjectTouchStartEvent) {
    this.triggerSelect();
    event.stopPropagation();
  }

  update() {
    const dt = xb.getDeltaTime();
    this.phase += dt;
    const targetScale = this.isHovered ? 1.55 : this.isHighlighted ? 1.28 : 1.0;
    const nextScale = THREE.MathUtils.damp(this.scale.x, targetScale, 10, dt);
    this.scale.setScalar(nextScale);
    this.rotation.y += dt * (this.isHighlighted || this.isHovered ? 2.1 : 0.7);
    const pulse = 1 + Math.sin(this.phase * 3.2) * (this.isHighlighted ? 0.25 : 0.1);
    this.ring.scale.setScalar(pulse);
  }

  dispose() {
    this.geometry.dispose();
    (this.material as THREE.Material).dispose();
    this.stem.geometry.dispose();
    (this.stem.material as THREE.Material).dispose();
    this.ring.geometry.dispose();
    (this.ring.material as THREE.Material).dispose();
    this.beacon.geometry.dispose();
    (this.beacon.material as THREE.Material).dispose();
  }
}

/**
 * Eye of Providence Holographic Narration Theater & Native 3D VR Transatlantic Atlas.
 * Combines:
 * - Volumetric GLSL holographic projector stage with 7 animated monograph dioramas
 * - Native 3D tilted transatlantic map table with 16 interactive GPS pins & geodesic arcs
 * - Live target beacon synced in real time when hovering any tree ancestor node
 * - Obsidian & Burnished Brass spatial theater controls with neural voice narration
 */
export class EyeOfProvidenceHoloTheater extends xb.Script {
  private textures: GroveTextureSet;
  private audio: HarpAudioEngine;
  private callbacks: HoloTheaterCallbacks;

  private activeSceneIndex = 0;
  private dioramas = new Map<HoloSceneId, BuiltHoloDiorama>();
  private holoStageGroup = new THREE.Group();
  private beamMat: THREE.ShaderMaterial | null = null;
  private lensMat: THREE.MeshStandardMaterial | null = null;

  // Native 3D VR Map Table elements
  private mapSurfaceGroup = new THREE.Group();
  private mapPins: AtlasMapPin[] = [];
  private pinById = new Map<string, AtlasMapPin>();
  private arcEntries: Array<{
    holoSceneIds: HoloSceneId[];
    mat: THREE.MeshBasicMaterial;
    curve: THREE.CatmullRomCurve3;
    bead: THREE.Mesh;
    phaseOffset: number;
  }> = [];

  // Live external tree-hover GPS target beacon on the 3D map table
  private treeSyncBeacon = new THREE.Group();
  private treeSyncRing: THREE.Mesh | null = null;
  private treeSyncBeamMat: THREE.MeshBasicMaterial | null = null;
  private externalHoverActive = false;

  // Spatial UI controls & live map readout
  private theaterCard: xb.UICard | null = null;
  private chapterTagText: xb.UIText | null = null;
  private sceneTitleText: xb.UIText | null = null;
  private sceneCoordsText: xb.UIText | null = null;
  private sceneSummaryText: xb.UIText | null = null;
  private theaterStatusText: xb.UIText | null = null;
  private narrateButton: xb.UIButton | null = null;
  private autoCycleButton: xb.UIButton | null = null;
  private jumpEpochButton: xb.UIButton | null = null;

  private mapReadoutCard: xb.UICard | null = null;
  private mapReadoutTitle: xb.UIText | null = null;
  private mapReadoutCoords: xb.UIText | null = null;

  private isNarratingHere = false;
  private autoCycleActive = false;
  private autoCycleTimer: number | null = null;
  private elapsed = 0;
  private speakingBoost = 0;
  private disposables: Array<{dispose: () => void}> = [];

  constructor(
    textures: GroveTextureSet,
    audio: HarpAudioEngine,
    callbacks: HoloTheaterCallbacks
  ) {
    super();
    this.textures = textures;
    this.audio = audio;
    this.callbacks = callbacks;
    this.name = 'Eye of Providence Holo-Theater & Atlas';
    this.position.set(
      HOLO_THEATER_WORLD_POS[0],
      HOLO_THEATER_WORLD_POS[1],
      HOLO_THEATER_WORLD_POS[2]
    );
    this.rotation.y = HOLO_THEATER_FACING_Y;
  }

  init() {
    this.buildHoloProjectorPlinth();
    this.buildAllDioramas();
    this.buildTransatlanticMapTable();
    this.buildTheaterControlCard();
    this.buildMapReadoutCard();
    this.selectSceneByIndex(0, false);
  }

  private buildHoloProjectorPlinth() {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stonePlinth,
      color: 0x394552,
      roughness: 0.75,
      metalness: 0.18,
    });
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x0e141c,
      roughness: 0.34,
      metalness: 0.62,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6b85c,
      roughness: 0.24,
      metalness: 0.9,
      emissive: 0x452c07,
      emissiveIntensity: 0.32,
    });
    this.lensMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x34d399,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.2,
    });
    this.disposables.push(stoneMat, obsidianMat, brassMat, this.lensMat);

    // Contact shadow beneath the pavilion
    const shadowGeo = new THREE.PlaneGeometry(3.5, 3.0);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(0, 0.015, 0.05);
    shadow.xb = {pointerEvents: 'none'};
    this.add(shadow);
    this.disposables.push(shadowGeo, shadowMat);

    // Rear octagonal Holo-Projector Plinth (z = -0.58, behind the map table)
    const plinthGroup = new THREE.Group();
    plinthGroup.position.set(0.18, 0, -0.58);
    plinthGroup.xb = {pointerEvents: 'none'};
    this.add(plinthGroup);

    const stepGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.14, 8);
    const step = new THREE.Mesh(stepGeo, stoneMat);
    step.position.y = 0.07;
    step.receiveShadow = true;
    step.xb = {pointerEvents: 'none'};
    plinthGroup.add(step);

    const columnGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.92, 8);
    const column = new THREE.Mesh(columnGeo, obsidianMat);
    column.position.y = 0.6;
    column.castShadow = true;
    column.xb = {pointerEvents: 'none'};
    plinthGroup.add(column);

    const collarGeo = new THREE.TorusGeometry(0.48, 0.022, 10, 32);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.position.y = 1.07;
    collar.xb = {pointerEvents: 'none'};
    plinthGroup.add(collar);

    const lensGeo = new THREE.CylinderGeometry(0.38, 0.34, 0.04, 24);
    const lens = new THREE.Mesh(lensGeo, this.lensMat);
    lens.position.y = 1.08;
    lens.xb = {pointerEvents: 'none'};
    plinthGroup.add(lens);

    // Volumetric upward holographic projection beam
    const beamGeo = new THREE.CylinderGeometry(0.64, 0.36, 1.24, 32, 1, true);
    this.beamMat = createHoloBeamMaterial(0x34d399);
    const beam = new THREE.Mesh(beamGeo, this.beamMat);
    beam.position.y = 1.71;
    beam.xb = {pointerEvents: 'none'};
    plinthGroup.add(beam);

    // Stage container where the active 3D diorama hovers
    this.holoStageGroup.position.set(0, 1.76, 0);
    this.holoStageGroup.xb = {pointerEvents: 'none'};
    plinthGroup.add(this.holoStageGroup);

    this.disposables.push(
      stepGeo,
      columnGeo,
      collarGeo,
      lensGeo,
      beamGeo,
      this.beamMat
    );
  }

  private buildAllDioramas() {
    for (const scene of HOLO_SCENES) {
      const built = buildHoloDiorama(scene.id, scene.accentColor);
      built.group.visible = false;
      this.holoStageGroup.add(built.group);
      this.dioramas.set(scene.id, built);
    }
  }

  private buildTransatlanticMapTable() {
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x0f1620,
      roughness: 0.42,
      metalness: 0.56,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe2b35c,
      roughness: 0.25,
      metalness: 0.88,
      emissive: 0x3b2506,
      emissiveIntensity: 0.28,
    });
    this.disposables.push(obsidianMat, brassMat);

    // Pedestal legs seated at z = +0.46 directly in front of the projector plinth
    const tableRig = new THREE.Group();
    tableRig.position.set(0.18, 0, 0.46);
    this.add(tableRig);

    const legGeo = new THREE.CylinderGeometry(0.055, 0.085, 0.86, 12);
    for (const lx of [-0.56, 0.56]) {
      const leg = new THREE.Mesh(legGeo, obsidianMat);
      leg.position.set(lx, 0.43, 0);
      leg.castShadow = true;
      leg.xb = {pointerEvents: 'none'};
      tableRig.add(leg);
    }
    const crossbarGeo = new THREE.BoxGeometry(1.18, 0.055, 0.12);
    const crossbar = new THREE.Mesh(crossbarGeo, brassMat);
    crossbar.position.set(0, 0.24, 0);
    crossbar.xb = {pointerEvents: 'none'};
    tableRig.add(crossbar);
    this.disposables.push(legGeo, crossbarGeo);

    // Ergonomically tilted cartographic deck (14 degrees toward the visitor)
    this.mapSurfaceGroup.position.set(0, 0.9, 0);
    this.mapSurfaceGroup.rotation.x = THREE.MathUtils.degToRad(14);
    tableRig.add(this.mapSurfaceGroup);

    const trayGeo = new THREE.BoxGeometry(MAP_WIDTH + 0.1, 0.06, MAP_DEPTH + 0.1);
    const tray = new THREE.Mesh(trayGeo, obsidianMat);
    tray.position.y = -0.032;
    tray.xb = {pointerEvents: 'none'};
    this.mapSurfaceGroup.add(tray);

    const railHGeo = new THREE.BoxGeometry(MAP_WIDTH + 0.12, 0.022, 0.035);
    const railVGeo = new THREE.BoxGeometry(0.035, 0.022, MAP_DEPTH + 0.08);
    for (const rz of [-MAP_DEPTH / 2 - 0.038, MAP_DEPTH / 2 + 0.038]) {
      const r = new THREE.Mesh(railHGeo, brassMat);
      r.position.set(0, 0.008, rz);
      r.xb = {pointerEvents: 'none'};
      this.mapSurfaceGroup.add(r);
    }
    for (const rx of [-MAP_WIDTH / 2 - 0.038, MAP_WIDTH / 2 + 0.038]) {
      const r = new THREE.Mesh(railVGeo, brassMat);
      r.position.set(rx, 0.008, 0);
      r.xb = {pointerEvents: 'none'};
      this.mapSurfaceGroup.add(r);
    }

    const renderer = xb.core.renderer;
    const maxAniso =
      renderer instanceof THREE.WebGLRenderer
        ? renderer.capabilities.getMaxAnisotropy()
        : 4;
    const mapTex = createTransatlanticMapTexture(maxAniso);
    const mapGeo = new THREE.PlaneGeometry(MAP_WIDTH, MAP_DEPTH);
    mapGeo.rotateX(-Math.PI / 2);
    const mapMat = new THREE.MeshStandardMaterial({
      map: mapTex,
      roughness: 0.42,
      metalness: 0.12,
      emissive: 0x0b1622,
      emissiveIntensity: 0.55,
    });
    const mapPlane = new THREE.Mesh(mapGeo, mapMat);
    mapPlane.position.y = 0.002;
    mapPlane.xb = {pointerEvents: 'none'};
    this.mapSurfaceGroup.add(mapPlane);
    this.disposables.push(trayGeo, railHGeo, railVGeo, mapTex, mapGeo, mapMat);

    // 16 Interactive 3D Map Pins
    for (const pinData of ATLAS_MAP_PINS) {
      const {x, z} = this.latLngToMapLocal(pinData.lat, pinData.lng);
      const pin = new AtlasMapPin(
        pinData,
        x,
        z,
        (hovered) => this.handlePinHover(hovered),
        (selected) => this.handlePinSelect(selected)
      );
      this.mapPins.push(pin);
      this.pinById.set(pinData.id, pin);
      this.mapSurfaceGroup.add(pin);
    }

    // 12 Animated Curved Geodesic Migration Arcs
    const beadGeo = new THREE.SphereGeometry(0.011, 8, 8);
    this.disposables.push(beadGeo);

    for (let i = 0; i < ATLAS_MIGRATION_ARCS.length; i++) {
      const arcDef = ATLAS_MIGRATION_ARCS[i];
      const fromPin = this.pinById.get(arcDef.fromPinId);
      const toPin = this.pinById.get(arcDef.toPinId);
      if (!fromPin || !toPin) continue;

      const p0 = new THREE.Vector3(fromPin.position.x, 0.015, fromPin.position.z);
      const p2 = new THREE.Vector3(toPin.position.x, 0.015, toPin.position.z);
      const mid = p0.clone().lerp(p2, 0.5);
      mid.y += arcDef.height;

      const curve = new THREE.CatmullRomCurve3([p0, mid, p2]);
      const tubeGeo = new THREE.TubeGeometry(curve, 22, 0.0038, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: arcDef.color,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.xb = {pointerEvents: 'none'};
      this.mapSurfaceGroup.add(tube);

      const beadMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const bead = new THREE.Mesh(beadGeo, beadMat);
      bead.xb = {pointerEvents: 'none'};
      this.mapSurfaceGroup.add(bead);

      this.arcEntries.push({
        holoSceneIds: arcDef.holoSceneIds,
        mat: tubeMat,
        curve,
        bead,
        phaseOffset: i * 0.19,
      });
      this.disposables.push(tubeGeo, tubeMat, beadMat);
    }

    // Dedicated Live Tree-Hover GPS Target Beacon (lights up when hovering any tree orb!)
    this.treeSyncBeacon.visible = false;
    this.treeSyncBeacon.xb = {pointerEvents: 'none'};

    const syncRingGeo = new THREE.RingGeometry(0.032, 0.052, 28);
    syncRingGeo.rotateX(-Math.PI / 2);
    const syncRingMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.treeSyncRing = new THREE.Mesh(syncRingGeo, syncRingMat);
    this.treeSyncRing.position.y = 0.012;
    this.treeSyncRing.xb = {pointerEvents: 'none'};
    this.treeSyncBeacon.add(this.treeSyncRing);

    const syncBeamGeo = new THREE.CylinderGeometry(0.008, 0.022, 0.56, 12, 1, true);
    syncBeamGeo.translate(0, 0.28, 0);
    this.treeSyncBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const syncBeam = new THREE.Mesh(syncBeamGeo, this.treeSyncBeamMat);
    syncBeam.xb = {pointerEvents: 'none'};
    this.treeSyncBeacon.add(syncBeam);

    this.mapSurfaceGroup.add(this.treeSyncBeacon);
    this.disposables.push(syncRingGeo, syncRingMat, syncBeamGeo, this.treeSyncBeamMat);
  }

  private latLngToMapLocal(lat: number, lng: number): {x: number; z: number} {
    const {u, v} = projectLatLngToUV(lat, lng);
    return {
      x: (u - 0.5) * MAP_WIDTH,
      z: (0.5 - v) * MAP_DEPTH,
    };
  }

  private buildTheaterControlCard() {
    this.chapterTagText = new xb.UIText({
      text: 'Eye of Providence | Ch. 0–1',
      pointerEvents: 'none',
      style: {fontSize: 13, fontWeight: 'medium', color: GROVE_UI.accentGold},
    });

    this.sceneTitleText = new xb.UIText({
      text: 'Byzantine Crucible & Norman Keep',
      pointerEvents: 'none',
      style: {
        fontSize: 22,
        fontWeight: 'bold',
        lineHeight: 1.2,
        color: GROVE_UI.textPrimary,
      },
    });

    this.sceneCoordsText = new xb.UIText({
      text: '51.8906° N, 0.9030° E | Colchester Keep',
      pointerEvents: 'none',
      style: {
        fontSize: 13,
        fontWeight: 'medium',
        color: GROVE_UI.accentEmerald,
      },
    });

    this.sceneSummaryText = new xb.UIText({
      text: '',
      pointerEvents: 'none',
      style: {
        fontSize: 14,
        lineHeight: 1.4,
        color: GROVE_UI.textBody,
      },
    });

    this.narrateButton = new xb.UIButton({
      label: 'Narrate',
      icon: 'record_voice_over',
      style: {
        flexGrow: 1.3,
        backgroundColor: GROVE_UI.accentGoldSoft,
        borderColor: GROVE_UI.accentGoldBorder,
      },
      onClick: () => this.toggleNarration(),
    });

    this.autoCycleButton = new xb.UIButton({
      label: 'Auto-Cycle',
      icon: 'autorenew',
      style: {flexGrow: 1},
      onClick: () => this.toggleAutoCycle(),
    });

    this.jumpEpochButton = new xb.UIButton({
      label: 'Visit Epoch',
      icon: 'park',
      style: {flexGrow: 1},
      onClick: () => {
        const scene = HOLO_SCENES[this.activeSceneIndex];
        if (scene) this.callbacks.onJumpToEpoch(scene.linkedEpochId);
      },
    });

    this.theaterStatusText = new xb.UIText({
      text: 'Select a holographic chapter or tap any glowing pin on the 3D transatlantic map.',
      pointerEvents: 'none',
      style: {
        fontSize: 12,
        textAlign: 'center',
        color: GROVE_UI.textMuted,
      },
    });

    this.theaterCard = new xb.UICard({
      size: {width: 0.92, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 11,
        padding: 20,
        backgroundColor: GROVE_UI.surfaceBg,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: GROVE_UI.hairline,
      },
      children: [
        this.chapterTagText,
        this.sceneTitleText,
        this.sceneCoordsText,
        new xb.UIPanel({
          style: {
            width: '100%',
            padding: 12,
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
            borderRadius: 12,
            borderWidth: 1,
            borderColor: GROVE_UI.hairlineSoft,
          },
          children: [this.sceneSummaryText],
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [
            new xb.UIButton({
              label: 'Prev',
              icon: 'chevron_left',
              style: {flexGrow: 0.8},
              onClick: () => this.stepScene(-1, true),
            }),
            this.narrateButton,
            new xb.UIButton({
              label: 'Next',
              icon: 'chevron_right',
              style: {flexGrow: 0.8},
              onClick: () => this.stepScene(1, true),
            }),
          ],
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [this.autoCycleButton, this.jumpEpochButton],
        }),
        this.theaterStatusText,
      ],
    });

    this.theaterCard.name = 'Eye of Providence Holo-Theater Controls';
    this.theaterCard.position.set(-1.12, 1.46, 0.02);
    this.theaterCard.rotation.y = 0.32;
    this.add(this.theaterCard);
  }

  private buildMapReadoutCard() {
    this.mapReadoutTitle = new xb.UIText({
      text: 'Transatlantic Atlas | Hover or tap any glowing coordinate pin',
      pointerEvents: 'none',
      style: {
        fontSize: 14,
        fontWeight: 'bold',
        textAlign: 'center',
        color: GROVE_UI.textPrimary,
      },
    });
    this.mapReadoutCoords = new xb.UIText({
      text: '24°N to 61°N | 127°W to 34°E | 16 Historical Sites',
      pointerEvents: 'none',
      style: {
        fontSize: 12,
        textAlign: 'center',
        color: GROVE_UI.accentGold,
      },
    });

    this.mapReadoutCard = new xb.UICard({
      size: {width: 1.24, height: 'auto'},
      pointerEvents: 'none',
      style: {
        flexDirection: 'column',
        gap: 4,
        padding: 10,
        backgroundColor: 'rgba(11, 14, 19, 0.88)',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: GROVE_UI.accentGoldBorder,
      },
      children: [this.mapReadoutTitle, this.mapReadoutCoords],
    });
    this.mapReadoutCard.name = 'Atlas Coordinate Readout';
    this.mapReadoutCard.position.set(0.18, 1.18, 0.04);
    this.mapReadoutCard.rotation.x = THREE.MathUtils.degToRad(-12);
    this.add(this.mapReadoutCard);
  }

  /** Selects a holographic chapter by ID and optionally starts neural narration. */
  selectSceneById(sceneId: HoloSceneId, autoNarrate = false) {
    const idx = HOLO_SCENES.findIndex((s) => s.id === sceneId);
    if (idx !== -1) {
      this.selectSceneByIndex(idx, autoNarrate);
    }
  }

  private stepScene(delta: -1 | 1, autoNarrate = false) {
    const nextIdx =
      (this.activeSceneIndex + delta + HOLO_SCENES.length) % HOLO_SCENES.length;
    this.selectSceneByIndex(nextIdx, autoNarrate);
  }

  private selectSceneByIndex(index: number, autoNarrate: boolean) {
    this.activeSceneIndex = index;
    const scene = HOLO_SCENES[index];
    if (!scene) return;

    this.audio.playNodeChime(index + 1);

    for (const [id, diorama] of this.dioramas.entries()) {
      diorama.group.visible = id === scene.id;
    }

    if (this.beamMat) {
      this.beamMat.uniforms.uColor.value.setHex(scene.accentColor);
    }
    if (this.lensMat) {
      this.lensMat.color.setHex(scene.accentColor);
      this.lensMat.emissive.setHex(scene.accentColor);
    }

    // Highlight matching 3D map pins & geodesic arcs
    const activePinSet = new Set(scene.highlightedPinIds);
    for (const pin of this.mapPins) {
      pin.setHighlighted(activePinSet.has(pin.data.id));
    }
    for (const arc of this.arcEntries) {
      const active = arc.holoSceneIds.includes(scene.id);
      arc.mat.opacity = active ? 0.88 : 0.2;
      arc.bead.visible = active;
    }

    this.updateTheaterCard(scene);

    if (autoNarrate) {
      this.startNarration(scene);
    } else if (this.isNarratingHere) {
      this.stopNarration();
    }
  }

  private updateTheaterCard(scene: HoloSceneData) {
    if (this.chapterTagText) {
      this.chapterTagText.text = `${scene.chapterTag} | ${scene.eraSpan} (${this.activeSceneIndex + 1}/${HOLO_SCENES.length})`;
      this.chapterTagText.style.color = scene.accentHex;
    }
    if (this.sceneTitleText) {
      this.sceneTitleText.text = scene.title;
    }
    if (this.sceneCoordsText) {
      this.sceneCoordsText.text = `${formatCoordinates(scene.primaryLat, scene.primaryLng)} | ${scene.primaryPlace}`;
    }
    if (this.sceneSummaryText) {
      this.sceneSummaryText.text = scene.summary;
    }
    if (!this.externalHoverActive && this.mapReadoutTitle && this.mapReadoutCoords) {
      this.mapReadoutTitle.text = `${scene.title} | ${scene.primaryPlace}`;
      this.mapReadoutCoords.text = `${formatCoordinates(scene.primaryLat, scene.primaryLng)} | Tap any glowing pin to inspect or jump`;
    }
  }

  private handlePinHover(pin: AtlasMapPin | null) {
    if (!this.mapReadoutTitle || !this.mapReadoutCoords) return;
    if (pin) {
      this.mapReadoutTitle.text = `${pin.data.label} (${pin.data.era}) | ${pin.data.region}`;
      this.mapReadoutCoords.text = `${formatCoordinates(pin.data.lat, pin.data.lng)} | ${pin.data.summary}`;
    } else if (!this.externalHoverActive) {
      const scene = HOLO_SCENES[this.activeSceneIndex];
      if (scene) {
        this.mapReadoutTitle.text = `${scene.title} | ${scene.primaryPlace}`;
        this.mapReadoutCoords.text = `${formatCoordinates(scene.primaryLat, scene.primaryLng)} | Tap any glowing pin to inspect or jump`;
      }
    }
  }

  private handlePinSelect(pin: AtlasMapPin) {
    this.audio.pluckNote(4, 'Y-Harp', 0.16);
    const currentScene = HOLO_SCENES[this.activeSceneIndex];
    // First tap loads the pin's Eye of Providence hologram chapter; second tap on the active chapter jumps to the linked Epoch booth
    if (currentScene && currentScene.id === pin.data.holoSceneId) {
      this.callbacks.onStatusMessage(
        `Jumping from ${pin.data.label} (${formatCoordinates(pin.data.lat, pin.data.lng)}) to linked Epoch pavilion.`
      );
      this.callbacks.onJumpToEpoch(pin.data.linkedEpochId);
      return;
    }

    this.selectSceneById(pin.data.holoSceneId, true);
    if (this.theaterStatusText) {
      this.theaterStatusText.text = `Pinned: ${pin.data.label} (${formatCoordinates(pin.data.lat, pin.data.lng)}) | Tap again to visit Epoch.`;
    }
    this.callbacks.onStatusMessage(
      `${pin.data.label} (${formatCoordinates(pin.data.lat, pin.data.lng)}) | Playing ${HOLO_SCENE_BY_ID[pin.data.holoSceneId].title}.`
    );
  }

  /**
   * Live cross-scene sync: when a visitor hovers any tree node anywhere in the
   * 10-Epoch ring, illuminates a vertical golden target beacon at its exact GPS
   * coordinates on the 3D VR Map Table.
   */
  highlightExternalCoordinate(
    geo: GeoCoordinate | null,
    nodeLabel?: string
  ) {
    if (!geo) {
      this.externalHoverActive = false;
      this.treeSyncBeacon.visible = false;
      const scene = HOLO_SCENES[this.activeSceneIndex];
      if (scene && this.mapReadoutTitle && this.mapReadoutCoords) {
        this.mapReadoutTitle.text = `${scene.title} | ${scene.primaryPlace}`;
        this.mapReadoutCoords.text = `${formatCoordinates(scene.primaryLat, scene.primaryLng)} | Tap any glowing pin to inspect or jump`;
      }
      return;
    }

    this.externalHoverActive = true;
    const {x, z} = this.latLngToMapLocal(geo.lat, geo.lng);
    this.treeSyncBeacon.position.set(x, 0.008, z);
    this.treeSyncBeacon.visible = true;

    if (this.mapReadoutTitle && this.mapReadoutCoords) {
      this.mapReadoutTitle.text = `Tree Rollover | ${nodeLabel ?? geo.placeLabel}`;
      this.mapReadoutCoords.text = `${formatCoordinates(geo.lat, geo.lng)} | ${geo.placeLabel} (${geo.region})`;
    }
  }

  private toggleNarration() {
    if (this.isNarratingHere && this.audio.speaking) {
      this.stopNarration();
      if (this.theaterStatusText) {
        this.theaterStatusText.text = 'Holographic narration paused.';
      }
      return;
    }
    const scene = HOLO_SCENES[this.activeSceneIndex];
    if (scene) {
      this.callbacks.onFocusTheater();
      this.startNarration(scene);
    }
  }

  private startNarration(scene: HoloSceneData) {
    this.isNarratingHere = true;
    this.syncNarrateButton(true);
    if (this.theaterStatusText) {
      this.theaterStatusText.text = `Loading voice | ${scene.title}…`;
    }

    this.audio.narrate(scene.narration, {
      onStateChange: (state) => {
        if (!this.isNarratingHere) return;
        if (state === 'loading' && this.theaterStatusText) {
          this.theaterStatusText.text = `Loading voice | ${scene.title}…`;
        } else if (state === 'speaking' && this.theaterStatusText) {
          this.theaterStatusText.text = `Narrating | ${scene.chapterTag}`;
        }
      },
      onEnd: () => {
        this.isNarratingHere = false;
        this.syncNarrateButton(false);
        if (this.theaterStatusText) {
          this.theaterStatusText.text = `Completed | ${scene.title}`;
        }
        if (this.autoCycleActive) {
          this.clearAutoCycleTimer();
          this.autoCycleTimer = window.setTimeout(() => {
            if (!this.autoCycleActive) return;
            this.stepScene(1, true);
          }, 1400);
        }
      },
    });
  }

  stopNarration() {
    this.clearAutoCycleTimer();
    this.autoCycleActive = false;
    this.syncAutoCycleButton(false);
    if (this.isNarratingHere) {
      this.isNarratingHere = false;
      this.syncNarrateButton(false);
      this.audio.stopNarration();
    }
  }

  clearSpeakingState() {
    this.clearAutoCycleTimer();
    this.autoCycleActive = false;
    this.syncAutoCycleButton(false);
    this.isNarratingHere = false;
    this.syncNarrateButton(false);
  }

  private toggleAutoCycle() {
    this.autoCycleActive = !this.autoCycleActive;
    this.syncAutoCycleButton(this.autoCycleActive);
    if (this.autoCycleActive) {
      const scene = HOLO_SCENES[this.activeSceneIndex];
      if (scene) this.startNarration(scene);
    } else {
      this.clearAutoCycleTimer();
    }
  }

  private clearAutoCycleTimer() {
    if (this.autoCycleTimer !== null) {
      window.clearTimeout(this.autoCycleTimer);
      this.autoCycleTimer = null;
    }
  }

  private syncNarrateButton(active: boolean) {
    if (!this.narrateButton) return;
    this.narrateButton.label = active ? 'Stop Voice' : 'Narrate';
    this.narrateButton.icon = active ? 'stop' : 'record_voice_over';
  }

  private syncAutoCycleButton(active: boolean) {
    if (!this.autoCycleButton) return;
    this.autoCycleButton.label = active ? 'Cycle: On' : 'Auto-Cycle';
    this.autoCycleButton.style.backgroundColor = active
      ? GROVE_UI.accentEmeraldSoft
      : GROVE_UI.subtleFill;
    this.autoCycleButton.style.borderColor = active
      ? GROVE_UI.accentEmeraldBorder
      : GROVE_UI.hairline;
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.elapsed += dt;

    const targetBoost = this.isNarratingHere ? 1.0 : 0.0;
    this.speakingBoost = THREE.MathUtils.damp(
      this.speakingBoost,
      targetBoost,
      5,
      dt
    );

    if (this.beamMat) {
      this.beamMat.uniforms.uTime.value = this.elapsed;
      this.beamMat.uniforms.uIntensity.value =
        0.38 + this.speakingBoost * 0.24 + Math.sin(this.elapsed * 2.2) * 0.04;
    }

    const activeScene = HOLO_SCENES[this.activeSceneIndex];
    if (activeScene) {
      const diorama = this.dioramas.get(activeScene.id);
      if (diorama) {
        diorama.group.position.y = Math.sin(this.elapsed * 1.4) * 0.032;
        diorama.animate(dt, this.elapsed, this.speakingBoost);
      }
    }

    // Flow luminous tracer beads along active geodesic migration arcs
    for (const arc of this.arcEntries) {
      if (!arc.bead.visible) continue;
      const t = (this.elapsed * 0.28 + arc.phaseOffset) % 1;
      arc.curve.getPointAt(t, arc.bead.position);
    }

    if (this.treeSyncBeacon.visible && this.treeSyncRing && this.treeSyncBeamMat) {
      const pulse = 1 + Math.sin(this.elapsed * 5.0) * 0.24;
      this.treeSyncRing.scale.setScalar(pulse);
      this.treeSyncBeamMat.opacity = 0.44 + Math.sin(this.elapsed * 4.2) * 0.16;
    }
  }

  dispose() {
    this.clearAutoCycleTimer();
    for (const diorama of this.dioramas.values()) {
      for (const d of diorama.disposables) d.dispose();
    }
    this.dioramas.clear();
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}
