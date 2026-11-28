import * as THREE from 'three';
import * as xb from 'xrblocks';

import type {HarpAudioEngine} from '../audio/HarpAudioEngine.ts';
import {INITIAL_HARPS_OF_GOD} from '../data/genealogyData.ts';
import type {
  ForestRelicData,
  HarpCatalogItem,
  HarpPurchaseEvent,
  HarpVariant,
} from '../types.ts';
import type {GroveTextureSet} from './ProceduralTextures.ts';
import {createHairlineDivider, GROVE_UI} from '../ui/GroveUITheme.ts';

/**
 * Reusable composite 3D Harp of God mesh builder (curved gilded forepillar & neck,
 * tapered carved soundbox, crown finial, carved plinth, and 7 shimmering tuned strings).
 * Also reused in miniature form when an NPE acquires and equips a Harp of God!
 */
export function createHarpGeometryGroup(
  variant: HarpVariant,
  colorValue: number,
  emissiveValue: number,
  scale = 1.0
): {group: THREE.Group; disposables: Array<{dispose: () => void}>} {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const disposables: Array<{dispose: () => void}> = [];

  const frameMat = new THREE.MeshStandardMaterial({
    color: variant === 'G-Harp' ? 0x2dd4bf : 0xfbbf24,
    roughness: 0.22,
    metalness: 0.88,
    emissive: emissiveValue,
    emissiveIntensity: 0.48,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xffe082,
    roughness: 0.18,
    metalness: 0.94,
    emissive: 0x5c3c05,
    emissiveIntensity: 0.32,
  });
  const stringMat = new THREE.MeshStandardMaterial({
    color: colorValue,
    emissive: colorValue,
    emissiveIntensity: 1.3,
    roughness: 0.15,
    metalness: 0.5,
  });
  disposables.push(frameMat, goldTrimMat, stringMat);

  // Carved base pedestal
  const baseGeo = new THREE.CylinderGeometry(0.11, 0.145, 0.055, 16);
  const base = new THREE.Mesh(baseGeo, goldTrimMat);
  base.position.y = 0.028;
  group.add(base);
  disposables.push(baseGeo);

  // Soundbox rising diagonally on the right
  const soundboxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.05, 0),
    new THREE.Vector3(0.12, 0.26, 0),
    new THREE.Vector3(0.17, 0.52, 0),
  ]);
  const soundboxGeo = new THREE.TubeGeometry(soundboxCurve, 14, 0.032, 8, false);
  const soundbox = new THREE.Mesh(soundboxGeo, frameMat);
  group.add(soundbox);
  disposables.push(soundboxGeo);

  // Curved forepillar sweeping gracefully on the left
  const pillarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, 0.05, 0),
    new THREE.Vector3(-0.15, 0.34, 0),
    new THREE.Vector3(-0.14, 0.64, 0),
    new THREE.Vector3(-0.08, 0.72, 0),
  ]);
  const pillarGeo = new THREE.TubeGeometry(pillarCurve, 18, 0.024, 8, false);
  const pillar = new THREE.Mesh(pillarGeo, goldTrimMat);
  group.add(pillar);
  disposables.push(pillarGeo);

  // Harmonic S-curved crown neck uniting forepillar and soundbox
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.72, 0),
    new THREE.Vector3(0.02, 0.61, 0),
    new THREE.Vector3(0.11, 0.59, 0),
    new THREE.Vector3(0.17, 0.52, 0),
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 14, 0.022, 8, false);
  const neck = new THREE.Mesh(neckGeo, frameMat);
  group.add(neck);
  disposables.push(neckGeo);

  // Crown jewel finial atop the forepillar
  const jewelGeo = new THREE.OctahedronGeometry(0.036, 0);
  const jewel = new THREE.Mesh(jewelGeo, stringMat);
  jewel.position.set(-0.09, 0.76, 0);
  group.add(jewel);
  disposables.push(jewelGeo);

  // 7 luminous tuned vertical harp strings
  const stringCount = 7;
  for (let i = 0; i < stringCount; i++) {
    const t = (i + 1) / (stringCount + 1);
    const x = THREE.MathUtils.lerp(-0.11, 0.14, t);
    const topY = THREE.MathUtils.lerp(0.67, 0.54, t);
    const bottomY = THREE.MathUtils.lerp(0.1, 0.36, t);
    const length = Math.max(0.14, topY - bottomY);
    const sGeo = new THREE.CylinderGeometry(0.004, 0.004, length, 5);
    const str = new THREE.Mesh(sGeo, stringMat);
    str.position.set(x, (topY + bottomY) * 0.5, 0);
    group.add(str);
    disposables.push(sGeo);
  }

  return {group, disposables};
}

/**
 * Interactive collectible 3D Harp of God mounted on a sanctuary stone plinth.
 * Plucks audibly when clicked/pinched and glows softly while available or acquired.
 */
export class HarpOfGodObject extends xb.MeshScript {
  readonly item: HarpCatalogItem;
  private onPluck: (harp: HarpOfGodObject) => void;
  private harpVisual: THREE.Group;
  private auraRing: THREE.Mesh;
  private disposables: Array<{dispose: () => void}> = [];
  private isHovered = false;
  private pluckPulse = 0;
  private floatPhase = Math.random() * Math.PI * 2;

  constructor(
    item: HarpCatalogItem,
    onPluck: (harp: HarpOfGodObject) => void
  ) {
    // Invisible hit proxy cylinder wrapping the composite harp for crisp XR targeting
    const hitGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.88, 12);
    hitGeo.translate(0, 0.44, 0);
    const hitMat = new THREE.MeshBasicMaterial({
      visible: false,
    });
    super(hitGeo, hitMat);

    this.item = item;
    this.onPluck = onPluck;
    this.name = item.name;

    const built = createHarpGeometryGroup(
      item.variant,
      item.colorValue,
      item.emissiveValue,
      1.0
    );
    this.harpVisual = built.group;
    this.harpVisual.traverse((obj) => {
      obj.xb = {pointerEvents: 'none'};
    });
    this.disposables.push(...built.disposables);
    this.add(this.harpVisual);

    const ringGeo = new THREE.TorusGeometry(0.22, 0.012, 8, 32);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: item.colorValue,
      emissive: item.colorValue,
      emissiveIntensity: 0.8,
      roughness: 0.25,
      metalness: 0.7,
    });
    this.auraRing = new THREE.Mesh(ringGeo, ringMat);
    this.auraRing.position.y = 0.04;
    this.auraRing.xb = {pointerEvents: 'none'};
    this.add(this.auraRing);
    this.disposables.push(ringGeo, ringMat);
  }

  onHoverEnter() {
    this.isHovered = true;
  }

  onHoverExit() {
    this.isHovered = false;
  }

  onObjectSelectStart(event: xb.SelectEvent) {
    this.triggerPluckBurst();
    this.onPluck(this);
    event.stopPropagation();
  }

  triggerPluckBurst() {
    this.pluckPulse = 1.0;
  }

  markPurchased(buyerDesignation: string) {
    this.item.purchasedBy = buyerDesignation;
    this.triggerPluckBurst();
    const mat = this.auraRing.material as THREE.MeshStandardMaterial;
    mat.color.setHex(0xffffff);
    mat.emissive.setHex(0xfde047);
    mat.emissiveIntensity = 1.6;
  }

  update() {
    const dt = xb.getDeltaTime();
    this.floatPhase += dt;
    this.pluckPulse = Math.max(0, this.pluckPulse - dt * 1.8);

    const hoverLift = this.isHovered ? 0.06 : 0;
    this.harpVisual.position.y =
      0.06 + Math.sin(this.floatPhase * 2.0) * 0.025 + hoverLift;
    this.harpVisual.rotation.y += dt * (this.isHovered ? 1.3 : 0.45);

    const scalePulse =
      1 + this.pluckPulse * 0.16 + (this.isHovered ? 0.06 : 0);
    this.harpVisual.scale.setScalar(scalePulse);

    const ringScale = 1 + this.pluckPulse * 0.42;
    this.auraRing.scale.setScalar(ringScale);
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

export interface SanctuaryCallbacks {
  onInviteNPEBuyer: () => void;
  onHarpPlucked: (harp: HarpCatalogItem) => void;
}

/**
 * Central Eye of Providence Monument & Harps of God Sanctuary Exchange.
 * Displays the radiant crystal pyramid + Eye of Providence, a ring of collectible
 * G-Harps and Y-Harps, and a live world-space NPE Exchange Ledger card.
 */
export class HarpSanctuary extends xb.Script {
  private textures: GroveTextureSet;
  private audio: HarpAudioEngine;
  private callbacks: SanctuaryCallbacks;

  private harps: HarpOfGodObject[] = [];
  private catalog: HarpCatalogItem[] = [];
  private purchaseHistory: HarpPurchaseEvent[] = [];
  private totalCreditsEarned = 0;
  private gHarpsSold = 0;
  private yHarpsSold = 0;
  private extraMintCounter = 4;

  private eyeGroup = new THREE.Group();
  private outerAstrolabe: THREE.Mesh | null = null;
  private innerAstrolabe: THREE.Mesh | null = null;
  private celebrationBurst: THREE.Points | null = null;
  private burstEnergy = 0;

  // Radiant Golden Sunburst & God-Ray Corona behind the Eye of Providence (driven by Yellow Y-Harps)
  private sunburstMesh: THREE.Mesh | null = null;
  private sunburstMat: THREE.ShaderMaterial | null = null;
  private targetSunburst = 0;
  private currentSunburst = 0;

  private card: xb.UICard | null = null;
  private statsText: xb.UIText | null = null;
  private ledgerText: xb.UIText | null = null;
  private spotlightText: xb.UIText | null = null;
  private secretPanel: xb.UIPanel | null = null;
  private secretTitleText: xb.UIText | null = null;
  private secretBodyText: xb.UIText | null = null;
  private unlockedSanctuaryRelics: ForestRelicData[] = [];
  private convergenceActive = false;

  private disposables: Array<{dispose: () => void}> = [];
  private elapsed = 0;

  constructor(
    textures: GroveTextureSet,
    audio: HarpAudioEngine,
    callbacks: SanctuaryCallbacks
  ) {
    super();
    this.name = 'Eye of Providence & Harps of God Sanctuary';
    this.textures = textures;
    this.audio = audio;
    this.callbacks = callbacks;
    this.position.set(0, 0, -2.0);
  }

  init() {
    this.buildEyeOfProvidenceAltar();
    this.buildSolarSunburstCorona();
    this.spawnInitialHarps();
    this.buildExchangeCard();
    this.buildCelebrationBurst();
  }

  /**
   * Procedural GLSL Radiant Golden Sunburst & God-Ray Corona emanating from the
   * Eye of Providence Monument as Yellow Y-Harps of God are acquired.
   */
  private buildSolarSunburstCorona() {
    const geo = new THREE.PlaneGeometry(4.2, 4.2);
    this.sunburstMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: {value: 0},
        uIntensity: {value: 0},
        uCoreColor: {value: new THREE.Color(0xfffbeb)},
        uMidColor: {value: new THREE.Color(0xfde047)},
        uOuterColor: {value: new THREE.Color(0xf59e0b)},
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uCoreColor;
        uniform vec3 uMidColor;
        uniform vec3 uOuterColor;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float angle = atan(p.y, p.x);
          float ray1 = 0.5 + 0.5 * sin(angle * 18.0 + uTime * 0.45);
          float ray2 = 0.5 + 0.5 * cos(angle * 28.0 - uTime * 0.32);
          float rays = pow(ray1 * 0.62 + ray2 * 0.38, 2.3);
          float radialFalloff = smoothstep(1.0, 0.08, r);
          float coreGlow = exp(-r * 3.2);
          vec3 col = mix(uOuterColor, uMidColor, smoothstep(0.9, 0.25, r));
          col = mix(col, uCoreColor, coreGlow * 0.8);
          float alpha = (coreGlow * 0.58 + rays * radialFalloff * 0.65) * uIntensity;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.sunburstMesh = new THREE.Mesh(geo, this.sunburstMat);
    this.sunburstMesh.position.set(0, 1.62, -0.35);
    this.sunburstMesh.visible = false;
    this.sunburstMesh.xb = {pointerEvents: 'none'};
    this.add(this.sunburstMesh);
    this.disposables.push(geo, this.sunburstMat);
  }

  /** Smoothly dials the Golden Sunburst corona intensity (0 to 1) from Yellow Y-Harps. */
  setSunburstLevel(level: number) {
    this.targetSunburst = THREE.MathUtils.clamp(level, 0, 1);
  }

  private buildEyeOfProvidenceAltar() {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stonePlinth,
      color: 0x7c8994,
      roughness: 0.78,
      metalness: 0.1,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c45c,
      roughness: 0.2,
      metalness: 0.92,
      emissive: 0x4f3305,
      emissiveIntensity: 0.38,
    });
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x1e3a5f,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      depthWrite: false,
    });
    this.disposables.push(stoneMat, goldMat, crystalMat);

    // Contact shadow grounding the altar
    const shadowGeo = new THREE.PlaneGeometry(2.5, 2.5);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.068;
    shadow.xb = {pointerEvents: 'none'};
    this.add(shadow);
    this.disposables.push(shadowGeo, shadowMat);

    // Three-tier stepped octagonal stone pedestal
    const tiers: Array<[number, number, number, number]> = [
      [0.88, 0.98, 0.22, 0.17],
      [0.64, 0.74, 0.24, 0.4],
      [0.42, 0.5, 0.34, 0.69],
    ];
    for (const [rTop, rBot, h, y] of tiers) {
      const geo = new THREE.CylinderGeometry(rTop, rBot, h, 8);
      const mesh = new THREE.Mesh(geo, stoneMat);
      mesh.position.y = y;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.xb = {pointerEvents: 'none'};
      this.add(mesh);
      this.disposables.push(geo);
    }

    // Golden pedestal collar
    const collarGeo = new THREE.TorusGeometry(0.45, 0.025, 10, 32);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, goldMat);
    collar.position.y = 0.87;
    collar.xb = {pointerEvents: 'none'};
    this.add(collar);
    this.disposables.push(collarGeo);

    // Levitating Eye of Providence crystal pyramid & astrolabe rings
    this.eyeGroup.position.set(0, 1.56, 0);
    this.eyeGroup.xb = {pointerEvents: 'none'};

    const pyramidGeo = new THREE.ConeGeometry(0.42, 0.68, 4);
    const pyramid = new THREE.Mesh(pyramidGeo, crystalMat);
    pyramid.rotation.y = Math.PI / 4;
    pyramid.renderOrder = 10;
    pyramid.xb = {pointerEvents: 'none'};
    this.eyeGroup.add(pyramid);
    this.disposables.push(pyramidGeo);

    // Golden wireframe edges framing the pyramid
    const edgesGeo = new THREE.EdgesGeometry(pyramidGeo);
    const edgesMat = new THREE.LineBasicMaterial({color: 0xfde047});
    const pyramidEdges = new THREE.LineSegments(edgesGeo, edgesMat);
    pyramidEdges.rotation.y = Math.PI / 4;
    pyramidEdges.xb = {pointerEvents: 'none'};
    this.eyeGroup.add(pyramidEdges);
    this.disposables.push(edgesGeo, edgesMat);

    // Double-sided radiant Eye of Providence medallion floating inside the pyramid
    const eyePlaneGeo = new THREE.PlaneGeometry(0.44, 0.44);
    const eyePlaneMat = new THREE.MeshBasicMaterial({
      map: this.textures.eyeEmblem,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const eyeFront = new THREE.Mesh(eyePlaneGeo, eyePlaneMat);
    eyeFront.position.y = -0.04;
    eyeFront.renderOrder = 12;
    eyeFront.xb = {pointerEvents: 'none'};
    this.eyeGroup.add(eyeFront);
    this.disposables.push(eyePlaneGeo, eyePlaneMat);

    // Twin gilded astrolabe gimbal rings orbiting the Eye
    const outerGeo = new THREE.TorusGeometry(0.58, 0.015, 10, 48);
    this.outerAstrolabe = new THREE.Mesh(outerGeo, goldMat);
    this.outerAstrolabe.xb = {pointerEvents: 'none'};
    this.eyeGroup.add(this.outerAstrolabe);

    const innerGeo = new THREE.TorusGeometry(0.48, 0.011, 10, 48);
    this.innerAstrolabe = new THREE.Mesh(innerGeo, goldMat);
    this.innerAstrolabe.rotation.x = Math.PI / 3;
    this.innerAstrolabe.xb = {pointerEvents: 'none'};
    this.eyeGroup.add(this.innerAstrolabe);

    this.disposables.push(outerGeo, innerGeo);
    this.add(this.eyeGroup);
  }

  private spawnInitialHarps() {
    const pedestalMat = new THREE.MeshStandardMaterial({
      map: this.textures.stonePlinth,
      color: 0x6f7c87,
      roughness: 0.78,
      metalness: 0.12,
    });
    const pedGeo = new THREE.CylinderGeometry(0.22, 0.27, 0.68, 12);
    this.disposables.push(pedestalMat, pedGeo);

    // Arrange 6 Harps of God in a welcoming gallery ring around the altar
    const angles = [-2.25, -1.65, -1.05, 1.05, 1.65, 2.25];
    const radius = 1.68;

    INITIAL_HARPS_OF_GOD.forEach((rawItem, idx) => {
      const item: HarpCatalogItem = {...rawItem};
      this.catalog.push(item);

      const angle = angles[idx % angles.length];
      const px = Math.sin(angle) * radius;
      const pz = Math.cos(angle) * radius;

      const pedestal = new THREE.Mesh(pedGeo, pedestalMat);
      pedestal.position.set(px, 0.4, pz);
      pedestal.castShadow = true;
      pedestal.receiveShadow = true;
      pedestal.xb = {pointerEvents: 'none'};
      this.add(pedestal);

      const harp = new HarpOfGodObject(item, (plucked) => {
        this.handleHarpPlucked(plucked);
      });
      harp.position.set(px, 0.74, pz);
      harp.rotation.y = angle + Math.PI;
      this.harps.push(harp);
      this.add(harp);
    });
  }

  private buildExchangeCard() {
    this.statsText = new xb.UIText({
      text: 'G-Harps Sold: 0 · Y-Harps Sold: 0 · Treasury: 0 GF',
      style: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#fde68a',
        textAlign: 'center',
      },
    });
    this.spotlightText = new xb.UIText({
      text: 'Click or pinch any glowing Harp of God to hear its harmonic resonance.',
      style: {
        fontSize: 14,
        lineHeight: 1.35,
        textAlign: 'center',
        opacity: 0.85,
      },
    });
    this.ledgerText = new xb.UIText({
      text: 'Autonomous NPEs are studying the generational trees and preparing Harp acquisitions…',
      style: {
        width: '100%',
        fontSize: 13,
        lineHeight: 1.45,
        color: GROVE_UI.textBody,
        whiteSpace: 'pre-line',
      },
    });

    this.secretTitleText = new xb.UIText({
      text: 'Sanctuary Relics',
      style: {fontSize: 13, fontWeight: 'medium', color: GROVE_UI.textMuted},
    });
    this.secretBodyText = new xb.UIText({
      text: 'Locate the hidden Green (Aurora) and Yellow (Sunburst) Harps of God in the forest to awaken Sanctuary revelations.',
      style: {fontSize: 13, lineHeight: 1.4, color: GROVE_UI.textBody},
    });
    this.secretPanel = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'column',
        gap: 4,
        paddingTop: 6,
        paddingBottom: 6,
      },
      children: [this.secretTitleText, this.secretBodyText],
    });

    this.card = new xb.UICard({
      size: {width: 0.92, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 12,
        padding: 22,
        backgroundColor: GROVE_UI.surfaceBg,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: GROVE_UI.hairline,
      },
      children: [
        new xb.UIText({
          text: 'Eye of Providence · Harps of God Exchange',
          style: {
            fontSize: 13,
            fontWeight: 'medium',
            color: GROVE_UI.accentGold,
            textAlign: 'center',
          },
        }),
        new xb.UIText({
          text: 'NPE Harmonic Acquisition Treasury',
          style: {
            fontSize: 22,
            fontWeight: 'bold',
            textAlign: 'center',
            color: GROVE_UI.textPrimary,
          },
        }),
        this.statsText,
        this.spotlightText,
        createHairlineDivider(),
        this.secretPanel,
        createHairlineDivider(),
        this.ledgerText,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 10},
          children: [
            new xb.UIButton({
              label: 'Dispatch NPE Buyer',
              icon: 'shopping_bag',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onInviteNPEBuyer(),
            }),
            new xb.UIButton({
              label: 'Restock Harps',
              icon: 'music_note',
              style: {flexGrow: 1},
              onClick: () => this.restockSoldHarps(),
            }),
          ],
        }),
      ],
    });

    this.card.name = 'Harps of God NPE Exchange Card';
    this.card.position.set(0, 1.34, 1.15);
    this.add(this.card);
  }

  /**
   * Unlocks a Sanctuary hidden Eye of Providence revelation with Emerald Aurora styling
   * (Green G-Harp) or Radiant Golden Sunburst styling (Yellow Y-Harp).
   */
  unlockSanctuaryRelic(relic: ForestRelicData) {
    this.unlockedSanctuaryRelics.push(relic);
    this.burstEnergy = 1.0;

    if (this.secretTitleText) {
      this.secretTitleText.text = `${relic.secretKicker} · ${relic.secretTitle}`;
      this.secretTitleText.style.color =
        relic.effectTheme === 'aurora' ? '#6ee7b7' : '#fde047';
    }
    if (this.secretBodyText) {
      this.secretBodyText.text = relic.secretBody;
      this.secretBodyText.style.opacity = 0.95;
    }
    if (this.secretPanel) {
      if (relic.effectTheme === 'aurora') {
        this.secretPanel.style.backgroundColor = 'rgba(16, 185, 129, 0.18)';
        this.secretPanel.style.borderColor = '#34d399';
      } else {
        this.secretPanel.style.backgroundColor = 'rgba(245, 158, 11, 0.2)';
        this.secretPanel.style.borderColor = '#fbbf24';
      }
    }
    if (this.card && !this.convergenceActive) {
      this.card.style.borderColor =
        relic.effectTheme === 'aurora' ? '#34d399' : '#fbbf24';
    }
  }

  /** Triggered when all 6 woodland Harps (3 Green + 3 Yellow) are discovered. */
  triggerConvergenceCeremony() {
    this.convergenceActive = true;
    this.burstEnergy = 1.4;
    this.targetSunburst = 1.0;

    if (this.secretTitleText) {
      this.secretTitleText.text =
        'EYE OF PROVIDENCE CONVERGENCE · ALL 6 HARPS OF GOD AWAKENED';
      this.secretTitleText.style.color = '#fef08a';
    }
    if (this.secretBodyText) {
      this.secretBodyText.text =
        'Emerald Aurora and Golden Sunburst unite across Lineage Grove! Ten centuries of Préaux–Devon–Chesapeake–Frontier ancestry, the Eye of Providence axioms, and autonomous NPE Harp patronage now shine in complete harmony.';
    }
    if (this.secretPanel) {
      this.secretPanel.style.backgroundColor = 'rgba(245, 158, 11, 0.24)';
      this.secretPanel.style.borderColor = '#fde047';
    }
    if (this.card) {
      this.card.style.backgroundColor = 'rgba(34, 24, 9, 0.94)';
      this.card.style.borderColor = '#fde047';
    }
  }

  private buildCelebrationBurst() {
    const count = 48;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 0.2 + (i % 5) * 0.14;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.8 + (i % 7) * 0.18;
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.particleGlow,
      color: 0xffe066,
      size: 0.18,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.celebrationBurst = new THREE.Points(geo, mat);
    this.celebrationBurst.xb = {pointerEvents: 'none'};
    this.add(this.celebrationBurst);
    this.disposables.push(geo, mat);
  }

  private handleHarpPlucked(harp: HarpOfGodObject) {
    this.audio.playHarpGlissando(harp.item.variant);
    const status = harp.item.purchasedBy
      ? `Owned by ${harp.item.purchasedBy}`
      : `Available for NPE acquisition (${harp.item.priceCredits} GF)`;
    if (this.spotlightText) {
      this.spotlightText.text = `${harp.item.name} (${harp.item.harmonicKey}) — ${harp.item.symbolism}. ${status}.`;
    }
    this.callbacks.onHarpPlucked(harp.item);
  }

  /** Finds an available Harp matching the NPE's preferred variant (or any available). */
  findAvailableHarp(preferred: HarpVariant): HarpOfGodObject | null {
    const exact = this.harps.find(
      (h) => !h.item.purchasedBy && h.item.variant === preferred
    );
    if (exact) return exact;
    const anyAvailable = this.harps.find((h) => !h.item.purchasedBy);
    if (anyAvailable) return anyAvailable;

    // Auto-forge a fresh edition so autonomous NPE commerce stays alive continuously
    this.restockSoldHarps(true);
    return (
      this.harps.find((h) => !h.item.purchasedBy && h.item.variant === preferred) ??
      this.harps[0] ??
      null
    );
  }

  /** Executes an NPE purchase of a Harp of God, updating audio, visuals, and ledger. */
  completeNPEPurchase(
    harp: HarpOfGodObject,
    npeDesignation: string,
    boothInspiration: string
  ): HarpPurchaseEvent {
    harp.markPurchased(npeDesignation);
    this.audio.playHarpGlissando(harp.item.variant);
    this.burstEnergy = 1.0;

    if (harp.item.variant === 'G-Harp') this.gHarpsSold += 1;
    else this.yHarpsSold += 1;
    this.totalCreditsEarned += harp.item.priceCredits;

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const record: HarpPurchaseEvent = {
      timestamp: timeStr,
      npeDesignation,
      harpName: harp.item.name,
      variant: harp.item.variant,
      priceCredits: harp.item.priceCredits,
      boothInspiration,
    };
    this.purchaseHistory.unshift(record);
    if (this.purchaseHistory.length > 4) {
      this.purchaseHistory.pop();
    }

    this.refreshLedgerUI();
    return record;
  }

  restockSoldHarps(silent = false) {
    let restocked = 0;
    for (const harp of this.harps) {
      if (harp.item.purchasedBy) {
        harp.item.purchasedBy = null;
        harp.item.edition = `${harp.item.variant === 'G-Harp' ? 'Emerald' : 'Solar Gold'} Edition #0${this.extraMintCounter++}`;
        restocked++;
      }
    }
    if (!silent) {
      this.audio.playHarpGlissando('Y-Harp');
      if (this.spotlightText) {
        this.spotlightText.text =
          restocked > 0
            ? `Forged ${restocked} new Harps of God for incoming Non-Person Entities.`
            : 'All 6 sanctuary pedestals hold fresh Harps of God ready for NPE acquisition.';
      }
    }
  }

  private refreshLedgerUI() {
    if (this.statsText) {
      this.statsText.text = `G-Harps Sold: ${this.gHarpsSold} · Y-Harps Sold: ${this.yHarpsSold} · Treasury: ${this.totalCreditsEarned} GF`;
    }
    if (this.ledgerText) {
      this.ledgerText.text = this.purchaseHistory
        .map(
          (e) =>
            `[${e.timestamp}] ${e.npeDesignation} bought ${e.harpName} (${e.priceCredits} GF)`
        )
        .join('\n');
    }
    if (this.spotlightText && this.purchaseHistory[0]) {
      const latest = this.purchaseHistory[0];
      this.spotlightText.text = `Latest Acquisition: ${latest.npeDesignation} honored ${latest.boothInspiration} by acquiring ${latest.harpName}!`;
    }
  }

  getHarpWorldPosition(harp: HarpOfGodObject, out: THREE.Vector3): THREE.Vector3 {
    return harp.getWorldPosition(out);
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.elapsed += dt;

    this.eyeGroup.position.y = 1.58 + Math.sin(this.elapsed * 1.45) * 0.06;
    this.eyeGroup.rotation.y += dt * (this.convergenceActive ? 0.65 : 0.28);
    if (this.outerAstrolabe) {
      this.outerAstrolabe.rotation.x += dt * 0.55;
      this.outerAstrolabe.rotation.y += dt * 0.35;
    }
    if (this.innerAstrolabe) {
      this.innerAstrolabe.rotation.z -= dt * 0.72;
      this.innerAstrolabe.rotation.x -= dt * 0.22;
    }

    // Smoothly animate the Radiant Golden Sunburst Corona behind the Eye of Providence
    this.currentSunburst = THREE.MathUtils.damp(
      this.currentSunburst,
      this.targetSunburst,
      2.0,
      dt
    );
    if (this.sunburstMesh && this.sunburstMat) {
      this.sunburstMesh.visible = this.currentSunburst > 0.01;
      if (this.sunburstMesh.visible) {
        this.sunburstMat.uniforms.uTime.value = this.elapsed;
        this.sunburstMat.uniforms.uIntensity.value = this.currentSunburst;
        const scalePulse =
          0.95 + this.currentSunburst * 0.35 + Math.sin(this.elapsed * 1.8) * 0.04;
        this.sunburstMesh.scale.setScalar(scalePulse);
      }
    }

    if (this.celebrationBurst && this.burstEnergy > 0) {
      this.burstEnergy = Math.max(0, this.burstEnergy - dt * 0.65);
      const mat = this.celebrationBurst.material as THREE.PointsMaterial;
      mat.opacity = Math.min(1, this.burstEnergy) * 0.92;
      this.celebrationBurst.rotation.y += dt * 2.2;
      this.celebrationBurst.scale.setScalar(
        1 + Math.max(0, 1 - this.burstEnergy) * 1.5
      );
    }
  }

  dispose() {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
  }
}
