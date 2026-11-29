import * as THREE from 'three';
import * as xb from 'xrblocks';

import {
  formatCoordinates,
  getNodeGeo,
  HOLO_SCENE_BY_ID,
} from '../data/providenceGeoData.ts';
import type {AncestorNodeData} from '../types.ts';
import {GROVE_UI} from '../ui/GroveUITheme.ts';
import {drawNodeMiniMap} from './HoloShaderUtils.ts';
import type {GroveTextureSet} from './ProceduralTextures.ts';

/**
 * Interactive crystalline ancestor orb mounted on a 3D family tree branch.
 * Responds to gaze/pointer hover (revealing real-world GPS coordinates + mini-map)
 * and pinch/click/touch selection (triggering neural voice narration + holo crest).
 */
export class AncestorNode extends xb.MeshScript {
  readonly data: AncestorNodeData;
  private accentColor: number;
  private onSelectCallback: (node: AncestorNode) => void;
  private onHoverCallback?: (node: AncestorNode | null) => void;
  private haloRing: THREE.Mesh;
  private voicePulseRing: THREE.Mesh;
  private holoCrestCone: THREE.Mesh;
  private isSelected = false;
  private isHovered = false;
  private isSpeaking = false;
  private lastTriggerAt = 0;
  private baseScale = 1.0;
  private phase: number;

  constructor(
    data: AncestorNodeData,
    accentColor: number,
    onSelect: (node: AncestorNode) => void,
    onHover?: (node: AncestorNode | null) => void
  ) {
    const geo = new THREE.OctahedronGeometry(0.094, 2);
    const mat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.35,
    });
    super(geo, mat);

    this.data = data;
    this.accentColor = accentColor;
    this.onSelectCallback = onSelect;
    this.onHoverCallback = onHover;
    this.name = `Ancestor: ${data.name}`;
    this.position.set(data.localPos[0], data.localPos[1], data.localPos[2]);
    this.phase = data.noteIndex * 0.85;

    // Gilded filigree equatorial ring framing each lineage node
    const ringGeo = new THREE.TorusGeometry(0.124, 0.01, 10, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf7cf74,
      roughness: 0.22,
      metalness: 0.9,
      emissive: 0x5c3c09,
      emissiveIntensity: 0.35,
    });
    this.haloRing = new THREE.Mesh(ringGeo, ringMat);
    this.haloRing.rotation.x = Math.PI * 0.38;
    this.haloRing.xb = {pointerEvents: 'none'};
    this.add(this.haloRing);

    // Expanding acoustic wave ring visible while this ancestor orb is narrating
    const pulseGeo = new THREE.TorusGeometry(0.145, 0.009, 10, 36);
    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.voicePulseRing = new THREE.Mesh(pulseGeo, pulseMat);
    this.voicePulseRing.rotation.x = Math.PI * 0.5;
    this.voicePulseRing.visible = false;
    this.voicePulseRing.xb = {pointerEvents: 'none'};
    this.add(this.voicePulseRing);

    // Subtle miniature holographic projection halo rising above the orb on hover/narration
    const crestGeo = new THREE.ConeGeometry(0.085, 0.19, 16, 1, true);
    crestGeo.rotateX(Math.PI);
    const crestMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.holoCrestCone = new THREE.Mesh(crestGeo, crestMat);
    this.holoCrestCone.position.y = 0.14;
    this.holoCrestCone.visible = false;
    this.holoCrestCone.xb = {pointerEvents: 'none'};
    this.add(this.holoCrestCone);
  }

  setSelected(selected: boolean) {
    this.isSelected = selected;
    this.refreshAppearance();
  }

  setSpeaking(speaking: boolean) {
    this.isSpeaking = speaking;
    this.voicePulseRing.visible = speaking;
    if (!speaking) {
      this.voicePulseRing.scale.setScalar(1);
      (this.voicePulseRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }
    this.refreshAppearance();
  }

  private refreshAppearance() {
    const mat = this.material as THREE.MeshStandardMaterial;
    if (this.isSpeaking) {
      mat.color.setHex(0xd1fae5);
      mat.emissive.setHex(0x34d399);
      mat.emissiveIntensity = 1.35;
    } else if (this.isSelected) {
      mat.color.setHex(0xfff1a8);
      mat.emissive.setHex(0xfbbf24);
      mat.emissiveIntensity = 1.15;
    } else if (this.isHovered) {
      mat.color.setHex(0xffffff);
      mat.emissive.setHex(this.accentColor);
      mat.emissiveIntensity = 0.85;
    } else {
      mat.color.setHex(this.accentColor);
      mat.emissive.setHex(this.accentColor);
      mat.emissiveIntensity = 0.35;
    }
  }

  private triggerSelection() {
    const now = performance.now();
    if (now - this.lastTriggerAt < 250) return;
    this.lastTriggerAt = now;
    this.onSelectCallback(this);
  }

  onHoverEnter() {
    this.isHovered = true;
    this.refreshAppearance();
    this.onHoverCallback?.(this);
  }

  onHoverExit() {
    this.isHovered = false;
    this.refreshAppearance();
    this.onHoverCallback?.(null);
  }

  onObjectSelectStart(event: xb.SelectEvent) {
    this.triggerSelection();
    event.stopPropagation();
  }

  onObjectTouchStart(event: xb.ObjectTouchStartEvent) {
    this.triggerSelection();
    event.stopPropagation();
  }

  update() {
    const dt = xb.getDeltaTime();
    this.phase += dt;
    const targetScale = this.isSpeaking
      ? 1.38 + Math.sin(this.phase * 6.0) * 0.08
      : this.isSelected
        ? 1.32 + Math.sin(this.phase * 4.0) * 0.06
        : this.isHovered
          ? 1.18
          : 1.0;
    this.baseScale = THREE.MathUtils.damp(this.baseScale, targetScale, 8, dt);
    this.scale.setScalar(this.baseScale);
    this.haloRing.rotation.z += dt * (this.isSpeaking ? 2.6 : this.isSelected ? 1.8 : 0.65);
    this.haloRing.rotation.y += dt * 0.45;

    if (this.isSpeaking) {
      const wave = (this.phase * 1.35) % 1;
      const ringScale = 1.0 + wave * 0.85;
      this.voicePulseRing.scale.setScalar(ringScale);
      this.voicePulseRing.rotation.z -= dt * 1.4;
      (this.voicePulseRing.material as THREE.MeshBasicMaterial).opacity =
        (1 - wave) * 0.78;
    }

    const showCrest = this.isHovered || this.isSpeaking;
    this.holoCrestCone.visible = showCrest;
    if (showCrest) {
      this.holoCrestCone.rotation.y += dt * 1.6;
      const crestMat = this.holoCrestCone.material as THREE.MeshBasicMaterial;
      crestMat.opacity = this.isSpeaking
        ? 0.34 + Math.sin(this.phase * 5.0) * 0.1
        : 0.24;
    }
  }

  dispose() {
    this.geometry.dispose();
    (this.material as THREE.Material).dispose();
    this.haloRing.geometry.dispose();
    (this.haloRing.material as THREE.Material).dispose();
    this.voicePulseRing.geometry.dispose();
    (this.voicePulseRing.material as THREE.Material).dispose();
    this.holoCrestCone.geometry.dispose();
    (this.holoCrestCone.material as THREE.Material).dispose();
  }
}

/**
 * Multi-part living 3D Family Tree sculpture with organic curved roots,
 * gilded genealogical branch tubes, stylized canopy foliage, and selectable AncestorNodes.
 */
export class FamilyTreeSculpture extends xb.Script {
  private nodesData: AncestorNodeData[];
  private accentColor: number;
  private textures: GroveTextureSet;
  private onSelectNode: (node: AncestorNodeData) => void;
  private onHoverNode?: (node: AncestorNodeData | null) => void;
  private nodeScripts: AncestorNode[] = [];
  private canopyGroup = new THREE.Group();
  private disposables: Array<{dispose: () => void}> = [];
  private swayTime = Math.random() * Math.PI * 2;
  private selectedNodeId: string | null = null;
  private hoveredNode: AncestorNode | null = null;

  // Reusable non-blocking floating real-world GPS coordinate rollover card
  private rolloverCard: xb.UICard | null = null;
  private rolloverTitle: xb.UIText | null = null;
  private rolloverPlace: xb.UIText | null = null;
  private rolloverCoords: xb.UIText | null = null;
  private rolloverChapter: xb.UIText | null = null;
  private miniMapCanvas: HTMLCanvasElement | null = null;
  private miniMapCtx: CanvasRenderingContext2D | null = null;
  private miniMapTexture: THREE.CanvasTexture | null = null;

  constructor(
    nodes: AncestorNodeData[],
    accentColor: number,
    textures: GroveTextureSet,
    onSelectNode: (node: AncestorNodeData) => void,
    onHoverNode?: (node: AncestorNodeData | null) => void
  ) {
    super();
    this.name = '3D Family Tree Sculpture';
    this.nodesData = nodes;
    this.accentColor = accentColor;
    this.textures = textures;
    this.onSelectNode = onSelectNode;
    this.onHoverNode = onHoverNode;
  }

  init() {
    this.buildTrunkAndRoots();
    this.buildLineageBranchesAndNodes();
    this.buildLuminousCanopy();
    this.buildCoordinateRolloverCard();
    if (this.nodeScripts.length > 0) {
      this.selectNodeById(this.nodeScripts[0].data.id, false);
    }
  }

  private buildTrunkAndRoots() {
    const barkMat = new THREE.MeshStandardMaterial({
      map: this.textures.cedarBark,
      color: 0x73523b,
      roughness: 0.88,
      metalness: 0.04,
    });
    const soilMat = new THREE.MeshStandardMaterial({
      color: 0x243b2a,
      roughness: 0.96,
      metalness: 0.0,
    });
    this.disposables.push(barkMat, soilMat);

    // Mossy stone planter mound seated flush at y=0
    const moundGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.14, 24);
    const mound = new THREE.Mesh(moundGeo, soilMat);
    mound.position.y = 0.07;
    mound.receiveShadow = true;
    mound.xb = {pointerEvents: 'none'};
    this.add(mound);
    this.disposables.push(moundGeo);

    // Tapered organic main trunk from mound to root ancestor node
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.1, 0),
      new THREE.Vector3(0.03, 0.35, 0.02),
      new THREE.Vector3(-0.02, 0.56, -0.01),
      new THREE.Vector3(0, 0.75, 0),
    ]);
    const trunkGeo = new THREE.TubeGeometry(trunkCurve, 18, 0.09, 10, false);
    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.castShadow = true;
    trunk.xb = {pointerEvents: 'none'};
    this.add(trunk);
    this.disposables.push(trunkGeo);

    // 4 curved root buttresses gripping the mossy mound
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(
          Math.cos(angle) * 0.06,
          0.34,
          Math.sin(angle) * 0.06
        ),
        new THREE.Vector3(
          Math.cos(angle) * 0.22,
          0.16,
          Math.sin(angle) * 0.22
        ),
        new THREE.Vector3(
          Math.cos(angle) * 0.4,
          0.08,
          Math.sin(angle) * 0.4
        ),
      ]);
      const rootGeo = new THREE.TubeGeometry(rootCurve, 10, 0.035, 7, false);
      const root = new THREE.Mesh(rootGeo, barkMat);
      root.xb = {pointerEvents: 'none'};
      this.add(root);
      this.disposables.push(rootGeo);
    }
  }

  private buildLineageBranchesAndNodes() {
    const branchMat = new THREE.MeshStandardMaterial({
      color: 0x8e6948,
      emissive: this.accentColor,
      emissiveIntensity: 0.14,
      roughness: 0.62,
      metalness: 0.22,
    });
    const goldVeinMat = new THREE.MeshStandardMaterial({
      color: 0xf7d070,
      emissive: 0xd97706,
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.85,
    });
    this.disposables.push(branchMat, goldVeinMat);

    const byId = new Map<string, AncestorNodeData>();
    for (const node of this.nodesData) {
      byId.set(node.id, node);
    }

    for (const nodeData of this.nodesData) {
      if (nodeData.parentId) {
        const parent = byId.get(nodeData.parentId);
        if (parent) {
          const p0 = new THREE.Vector3(...parent.localPos);
          const p2 = new THREE.Vector3(...nodeData.localPos);
          const mid = p0.clone().lerp(p2, 0.5);
          mid.y += 0.08;
          mid.x += (p2.x - p0.x) * 0.14;

          const curve = new THREE.CatmullRomCurve3([p0, mid, p2]);
          const radius = Math.max(0.022, 0.044 - nodeData.tier * 0.006);
          const tubeGeo = new THREE.TubeGeometry(curve, 14, radius, 8, false);
          const branch = new THREE.Mesh(tubeGeo, branchMat);
          branch.xb = {pointerEvents: 'none'};
          this.add(branch);
          this.disposables.push(tubeGeo);

          // Delicate golden lineage filament tracing along the branch
          const veinGeo = new THREE.TubeGeometry(
            curve,
            14,
            radius * 0.34,
            6,
            false
          );
          const vein = new THREE.Mesh(veinGeo, goldVeinMat);
          vein.position.y += 0.018;
          vein.xb = {pointerEvents: 'none'};
          this.add(vein);
          this.disposables.push(veinGeo);
        }
      }

      const nodeScript = new AncestorNode(
        nodeData,
        this.accentColor,
        (clicked) => {
          this.selectNodeById(clicked.data.id, true);
        },
        (hovered) => {
          this.handleNodeHoverChange(hovered);
        }
      );
      this.nodeScripts.push(nodeScript);
      this.add(nodeScript);
    }
  }

  private buildCoordinateRolloverCard() {
    this.miniMapCanvas = document.createElement('canvas');
    this.miniMapCanvas.width = 280;
    this.miniMapCanvas.height = 128;
    this.miniMapCtx = this.miniMapCanvas.getContext('2d');
    this.miniMapTexture = new THREE.CanvasTexture(this.miniMapCanvas);
    this.miniMapTexture.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(this.miniMapTexture);

    this.rolloverTitle = new xb.UIText({
      text: '',
      pointerEvents: 'none',
      style: {
        fontSize: 16,
        fontWeight: 'bold',
        color: GROVE_UI.textPrimary,
      },
    });
    this.rolloverPlace = new xb.UIText({
      text: '',
      pointerEvents: 'none',
      style: {
        fontSize: 13,
        color: GROVE_UI.textBody,
      },
    });
    this.rolloverCoords = new xb.UIText({
      text: '',
      pointerEvents: 'none',
      style: {
        fontSize: 13,
        fontWeight: 'bold',
        color: GROVE_UI.accentGold,
      },
    });
    this.rolloverChapter = new xb.UIText({
      text: '',
      pointerEvents: 'none',
      style: {
        fontSize: 12,
        color: GROVE_UI.accentEmerald,
      },
    });

    const miniMapImage = new xb.UIImage({
      src: this.miniMapTexture,
      ariaLabel: 'Node geographic location mini-map',
      pointerEvents: 'none',
      style: {
        width: '100%',
        height: 92,
        objectFit: 'cover',
        borderRadius: 10,
      },
    });

    this.rolloverCard = new xb.UICard({
      size: {width: 0.56, height: 'auto'},
      pointerEvents: 'none',
      style: {
        flexDirection: 'column',
        gap: 5,
        padding: 12,
        backgroundColor: 'rgba(10, 14, 20, 0.94)',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: GROVE_UI.accentGoldBorder,
      },
      children: [
        this.rolloverTitle,
        this.rolloverPlace,
        this.rolloverCoords,
        miniMapImage,
        this.rolloverChapter,
      ],
    });
    this.rolloverCard.name = 'Tree Node Coordinate Rollover';
    this.rolloverCard.visible = false;
    this.rolloverCard.add(new xb.FaceCamera({mode: 'spherical', smoothing: 0.35}));
    this.add(this.rolloverCard);
  }

  private handleNodeHoverChange(node: AncestorNode | null) {
    this.hoveredNode = node;
    if (!node) {
      if (this.rolloverCard) this.rolloverCard.visible = false;
      this.onHoverNode?.(null);
      return;
    }

    const geo = getNodeGeo(node.data);
    const holoScene = HOLO_SCENE_BY_ID[geo.holoSceneId];
    const accentHex = `#${this.accentColor.toString(16).padStart(6, '0')}`;

    if (this.rolloverTitle) {
      this.rolloverTitle.text = node.data.name;
    }
    if (this.rolloverPlace) {
      this.rolloverPlace.text = `${geo.placeLabel} | ${geo.region}`;
    }
    if (this.rolloverCoords) {
      this.rolloverCoords.text = `GPS: ${formatCoordinates(geo.lat, geo.lng)}`;
    }
    if (this.rolloverChapter) {
      this.rolloverChapter.text = `Holo Scene: ${holoScene.chapterTag} | ${holoScene.title}`;
    }
    if (this.miniMapCtx && this.miniMapCanvas && this.miniMapTexture) {
      drawNodeMiniMap(
        this.miniMapCtx,
        this.miniMapCanvas.width,
        this.miniMapCanvas.height,
        geo,
        accentHex
      );
      this.miniMapTexture.needsUpdate = true;
    }

    if (this.rolloverCard) {
      // Float cleanly beside and slightly above the hovered orb so the orb stays clickable
      const sideOffset = node.position.x >= 0 ? 0.36 : -0.36;
      this.rolloverCard.position.set(
        node.position.x + sideOffset,
        node.position.y + 0.24,
        node.position.z + 0.16
      );
      this.rolloverCard.visible = true;
    }

    this.onHoverNode?.(node.data);
  }

  private buildLuminousCanopy() {
    this.canopyGroup.xb = {pointerEvents: 'none'};
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x26593b,
      emissive: this.accentColor,
      emissiveIntensity: 0.18,
      roughness: 0.72,
      metalness: 0.06,
      flatShading: true,
    });
    this.disposables.push(leafMat);

    const clusters: Array<[number, number, number, number]> = [
      [0, 2.28, -0.05, 0.44],
      [-0.45, 2.04, 0.08, 0.34],
      [0.48, 2.08, -0.04, 0.36],
      [-0.18, 2.15, -0.26, 0.32],
      [0.22, 2.12, 0.24, 0.3],
    ];

    for (const [x, y, z, r] of clusters) {
      const geo = new THREE.IcosahedronGeometry(r, 1);
      const puff = new THREE.Mesh(geo, leafMat);
      puff.position.set(x, y, z);
      puff.scale.set(1.18, 0.72, 1.08);
      puff.xb = {pointerEvents: 'none'};
      this.canopyGroup.add(puff);
      this.disposables.push(geo);
    }

    this.add(this.canopyGroup);
  }

  selectNodeById(nodeId: string, notify: boolean) {
    this.selectedNodeId = nodeId;
    let matched: AncestorNodeData | null = null;
    for (const node of this.nodeScripts) {
      const active = node.data.id === nodeId;
      node.setSelected(active);
      if (active) matched = node.data;
    }
    if (notify && matched) {
      this.onSelectNode(matched);
    }
  }

  setSpeakingNode(nodeId: string | null) {
    for (const node of this.nodeScripts) {
      node.setSpeaking(nodeId !== null && node.data.id === nodeId);
    }
  }

  /**
   * Materializes a hidden Eye of Providence node and luminous branch filament
   * onto the 3D family tree when its matching forest Harp of God is acquired.
   */
  unlockSecretNode(
    secretNode: AncestorNodeData,
    effectTheme: 'aurora' | 'sunburst'
  ) {
    if (this.nodeScripts.some((n) => n.data.id === secretNode.id)) return;

    const colorHex = effectTheme === 'aurora' ? 0x34d399 : 0xfbbf24;
    const parentData =
      this.nodesData.find((n) => n.id === secretNode.parentId) ??
      this.nodesData[this.nodesData.length - 1];

    if (parentData) {
      const p0 = new THREE.Vector3(...parentData.localPos);
      const p2 = new THREE.Vector3(...secretNode.localPos);
      const mid = p0.clone().lerp(p2, 0.5);
      mid.y += 0.1;
      const curve = new THREE.CatmullRomCurve3([p0, mid, p2]);
      const tubeGeo = new THREE.TubeGeometry(curve, 14, 0.022, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 1.1,
        roughness: 0.2,
        metalness: 0.75,
      });
      const branch = new THREE.Mesh(tubeGeo, tubeMat);
      branch.xb = {pointerEvents: 'none'};
      this.add(branch);
      this.disposables.push(tubeGeo, tubeMat);
    }

    this.nodesData = [...this.nodesData, secretNode];
    const nodeScript = new AncestorNode(
      secretNode,
      colorHex,
      (clicked) => {
        this.selectNodeById(clicked.data.id, true);
      },
      (hovered) => {
        this.handleNodeHoverChange(hovered);
      }
    );
    this.nodeScripts.push(nodeScript);
    this.add(nodeScript);
    this.selectNodeById(secretNode.id, false);
  }

  selectNextNode(): AncestorNodeData | null {
    if (this.nodeScripts.length === 0) return null;
    const currentIndex = this.nodeScripts.findIndex(
      (n) => n.data.id === this.selectedNodeId
    );
    const nextIndex = (currentIndex + 1) % this.nodeScripts.length;
    const next = this.nodeScripts[nextIndex];
    this.selectNodeById(next.data.id, true);
    return next.data;
  }

  getNodeWorldPosition(index: number, out: THREE.Vector3): THREE.Vector3 {
    const node = this.nodeScripts[index % this.nodeScripts.length];
    if (node) {
      return node.getWorldPosition(out);
    }
    return this.getWorldPosition(out);
  }

  update() {
    const dt = xb.getDeltaTime();
    this.swayTime += dt;
    this.canopyGroup.rotation.z = Math.sin(this.swayTime * 0.75) * 0.025;
    this.canopyGroup.rotation.x = Math.cos(this.swayTime * 0.55) * 0.018;
  }

  dispose() {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
  }
}
