import * as THREE from 'three';
import * as xb from 'xrblocks';

import type {HarpAudioEngine} from '../audio/HarpAudioEngine.ts';
import {
  formatCoordinates,
  getNodeGeo,
  HOLO_SCENE_BY_ID,
} from '../data/providenceGeoData.ts';
import type {
  AncestorNodeData,
  ForestRelicData,
  GenerationalBoothData,
  HoloSceneId,
} from '../types.ts';
import {createBoothMotif} from './BoothMotifFactory.ts';
import {FamilyTreeSculpture} from './FamilyTreeSculpture.ts';
import type {GroveTextureSet} from './ProceduralTextures.ts';
import {GROVE_UI} from '../ui/GroveUITheme.ts';

export interface BoothCallbacks {
  onFocusBooth: (booth: GenerationalBooth) => void;
  onStepBooth: (booth: GenerationalBooth, delta: -1 | 1) => void;
  onSummonNPE: (booth: GenerationalBooth) => void;
  onNodeSelected: (booth: GenerationalBooth, node: AncestorNodeData) => void;
  onNodeHovered: (booth: GenerationalBooth, node: AncestorNodeData | null) => void;
  onOpenSolsticeTransit: () => void;
  onOpenHoloScene: (sceneId: HoloSceneId) => void;
}

const _cardBackOffset = new THREE.Vector3();

/**
 * Outdoor timber-and-stone Epoch Presentation Booth combining:
 * - Multi-part architectural forest pavilion with bespoke animated 3D Guild/Venus motif
 * - Living interactive 3D Family Tree sculpture with concise milestone orbs & secret nodes
 * - World-space spatial UI narrative card (xb.UICard) built for concise spoken audio tours
 *   plus Emerald Aurora (Green G-Harp) or Radiant Golden Sunburst (Yellow Y-Harp) secret layers
 */
export class GenerationalBooth extends xb.Script {
  readonly data: GenerationalBoothData;
  readonly tree: FamilyTreeSculpture;
  private textures: GroveTextureSet;
  private audio: HarpAudioEngine;
  private callbacks: BoothCallbacks;

  private card: xb.UICard | null = null;
  private detailPanel: xb.UIPanel | null = null;
  private ancestorHeading: xb.UIText | null = null;
  private ancestorMeta: xb.UIText | null = null;
  private ancestorBody: xb.UIText | null = null;
  private narrateButton: xb.UIButton | null = null;
  private secretButton: xb.UIButton | null = null;
  private statusText: xb.UIText | null = null;
  private lanternMesh: THREE.Mesh | null = null;
  private motifGroup: THREE.Group | null = null;

  // Dual-signature 3D card aura backdrop (Emerald Aurora vs Golden Sunburst Glow)
  private cardEffectMesh: THREE.Mesh | null = null;
  private cardEffectMat: THREE.ShaderMaterial | null = null;
  private unlockedRelic: ForestRelicData | null = null;
  private showingSecretLayer = false;

  private selectedNode: AncestorNodeData;
  private isNarratingThisBooth = false;
  private disposables: Array<{dispose: () => void}> = [];
  private glowPhase = Math.random() * Math.PI * 2;

  constructor(
    data: GenerationalBoothData,
    textures: GroveTextureSet,
    audio: HarpAudioEngine,
    callbacks: BoothCallbacks
  ) {
    super();
    this.data = data;
    this.textures = textures;
    this.audio = audio;
    this.callbacks = callbacks;
    this.selectedNode = data.nodes[0];
    this.name = `Epoch ${data.roman}: ${data.title}`;

    this.position.set(
      data.worldPosition[0],
      data.worldPosition[1],
      data.worldPosition[2]
    );
    this.rotation.y = data.facingY;

    this.tree = new FamilyTreeSculpture(
      data.nodes,
      data.accentColor,
      textures,
      (node) => this.handleNodeSelect(node),
      (node) => this.callbacks.onNodeHovered(this, node)
    );
    this.tree.position.set(0.62, 0.14, 0.05);
    this.add(this.tree);
  }

  init() {
    this.buildPavilionArchitecture();
    this.buildNarrativeCard();
  }

  private buildPavilionArchitecture() {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stonePlinth,
      color: 0x8c97a0,
      roughness: 0.82,
      metalness: 0.08,
    });
    const cedarMat = new THREE.MeshStandardMaterial({
      map: this.textures.cedarBark,
      color: 0x6f4a32,
      roughness: 0.78,
      metalness: 0.05,
    });
    const slateRoofMat = new THREE.MeshStandardMaterial({
      color: 0x22303c,
      roughness: 0.62,
      metalness: 0.28,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6b85c,
      roughness: 0.24,
      metalness: 0.9,
      emissive: 0x452c07,
      emissiveIntensity: 0.35,
    });
    const accentGlowMat = new THREE.MeshStandardMaterial({
      color: this.data.accentColor,
      emissive: this.data.accentColor,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.1,
    });
    this.disposables.push(
      stoneMat,
      cedarMat,
      slateRoofMat,
      brassMat,
      accentGlowMat
    );

    const shadowGeo = new THREE.PlaneGeometry(3.4, 2.7);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.015;
    shadow.xb = {pointerEvents: 'none'};
    this.add(shadow);
    this.disposables.push(shadowGeo, shadowMat);

    const lowerBaseGeo = new THREE.BoxGeometry(2.65, 0.12, 1.85);
    const lowerBase = new THREE.Mesh(lowerBaseGeo, stoneMat);
    lowerBase.position.y = 0.06;
    lowerBase.receiveShadow = true;
    lowerBase.xb = {pointerEvents: 'none'};
    this.add(lowerBase);
    this.disposables.push(lowerBaseGeo);

    const upperBaseGeo = new THREE.BoxGeometry(2.42, 0.06, 1.64);
    const upperBase = new THREE.Mesh(upperBaseGeo, stoneMat);
    upperBase.position.y = 0.15;
    upperBase.receiveShadow = true;
    upperBase.xb = {pointerEvents: 'none'};
    this.add(upperBase);
    this.disposables.push(upperBaseGeo);

    const trimGeo = new THREE.BoxGeometry(2.1, 0.025, 0.04);
    const trim = new THREE.Mesh(trimGeo, accentGlowMat);
    trim.position.set(0, 0.175, 0.81);
    trim.xb = {pointerEvents: 'none'};
    this.add(trim);
    this.disposables.push(trimGeo);

    const pillarGeo = new THREE.CylinderGeometry(0.062, 0.078, 2.48, 12);
    const footingGeo = new THREE.BoxGeometry(0.22, 0.14, 0.22);
    const capitalGeo = new THREE.BoxGeometry(0.2, 0.09, 0.2);
    this.disposables.push(pillarGeo, footingGeo, capitalGeo);

    const pillarCoords: Array<[number, number]> = [
      [-1.12, -0.7],
      [1.12, -0.7],
      [-1.12, 0.7],
      [1.12, 0.7],
    ];
    for (const [px, pz] of pillarCoords) {
      const footing = new THREE.Mesh(footingGeo, stoneMat);
      footing.position.set(px, 0.24, pz);
      footing.xb = {pointerEvents: 'none'};
      this.add(footing);

      const pillar = new THREE.Mesh(pillarGeo, cedarMat);
      pillar.position.set(px, 1.48, pz);
      pillar.castShadow = true;
      pillar.xb = {pointerEvents: 'none'};
      this.add(pillar);

      const capital = new THREE.Mesh(capitalGeo, brassMat);
      capital.position.set(px, 2.74, pz);
      capital.xb = {pointerEvents: 'none'};
      this.add(capital);
    }

    const frontBeamGeo = new THREE.BoxGeometry(2.44, 0.11, 0.14);
    const sideBeamGeo = new THREE.BoxGeometry(0.14, 0.11, 1.54);
    this.disposables.push(frontBeamGeo, sideBeamGeo);

    for (const bz of [-0.7, 0.7]) {
      const beam = new THREE.Mesh(frontBeamGeo, cedarMat);
      beam.position.set(0, 2.82, bz);
      beam.xb = {pointerEvents: 'none'};
      this.add(beam);
    }
    for (const bx of [-1.12, 1.12]) {
      const beam = new THREE.Mesh(sideBeamGeo, cedarMat);
      beam.position.set(bx, 2.82, 0);
      beam.xb = {pointerEvents: 'none'};
      this.add(beam);
    }

    const roofSlopeGeo = new THREE.BoxGeometry(2.74, 0.08, 1.12);
    this.disposables.push(roofSlopeGeo);

    const backSlope = new THREE.Mesh(roofSlopeGeo, slateRoofMat);
    backSlope.position.set(0, 3.06, -0.44);
    backSlope.rotation.x = -0.34;
    backSlope.xb = {pointerEvents: 'none'};
    this.add(backSlope);

    const frontSlope = new THREE.Mesh(roofSlopeGeo, slateRoofMat);
    frontSlope.position.set(0, 3.06, 0.44);
    frontSlope.rotation.x = 0.34;
    frontSlope.xb = {pointerEvents: 'none'};
    this.add(frontSlope);

    const ridgeGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.78, 10);
    ridgeGeo.rotateZ(Math.PI / 2);
    const ridge = new THREE.Mesh(ridgeGeo, brassMat);
    ridge.position.set(0, 3.25, 0);
    ridge.xb = {pointerEvents: 'none'};
    this.add(ridge);
    this.disposables.push(ridgeGeo);

    // Bespoke animated 3D Guild / Celestial Motif crowning the booth entrance
    const builtMotif = createBoothMotif(
      this.data.motifType,
      this.data.accentColor
    );
    this.motifGroup = builtMotif.group;
    this.motifGroup.position.set(0, 3.48, 0.65);
    this.add(this.motifGroup);
    this.disposables.push(...builtMotif.disposables);

    const lanternGeo = new THREE.OctahedronGeometry(0.09, 1);
    this.lanternMesh = new THREE.Mesh(lanternGeo, accentGlowMat);
    this.lanternMesh.position.set(0, 2.6, 0.56);
    this.lanternMesh.xb = {pointerEvents: 'none'};
    this.add(this.lanternMesh);
    this.disposables.push(lanternGeo);
  }

  private buildNarrativeCard() {
    this.ancestorHeading = new xb.UIText({
      text: this.selectedNode.name,
      style: {
        fontSize: 20,
        fontWeight: 'bold',
        color: this.data.accentHex,
      },
    });
    const initialGeo = getNodeGeo(this.selectedNode);
    this.ancestorMeta = new xb.UIText({
      text: `${this.selectedNode.era} | ${initialGeo.placeLabel} | ${formatCoordinates(initialGeo.lat, initialGeo.lng)}`,
      style: {
        fontSize: 13,
        opacity: 0.82,
        lineHeight: 1.3,
        color: GROVE_UI.accentGold,
      },
    });
    this.ancestorBody = new xb.UIText({
      text: this.selectedNode.biography,
      style: {
        fontSize: 15,
        lineHeight: 1.36,
        whiteSpace: 'pre-line',
      },
    });

    this.detailPanel = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'column',
        gap: 6,
        padding: 14,
        backgroundColor: 'rgba(255, 255, 255, 0.06)',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
      },
      children: [this.ancestorHeading, this.ancestorMeta, this.ancestorBody],
    });

    this.narrateButton = new xb.UIButton({
      label: 'Audio Tour',
      icon: 'record_voice_over',
      style: {flexGrow: 1},
      onClick: () => this.toggleNarrateEra(),
    });

    const primaryRowChildren: xb.UIButton[] = [
      this.narrateButton,
      new xb.UIButton({
        label: 'Milestone',
        icon: 'account_tree',
        style: {flexGrow: 1},
        onClick: () => {
          this.callbacks.onFocusBooth(this);
          this.showingSecretLayer = false;
          this.applyCardThemeStyle();
          this.tree.selectNextNode();
        },
      }),
    ];

    if (this.data.hasHiddenRelic) {
      this.secretButton = new xb.UIButton({
        label: 'Sealed #56',
        icon: 'lock',
        disabled: true,
        style: {flexGrow: 1},
        onClick: () => this.toggleSecretLayer(),
      });
      primaryRowChildren.push(this.secretButton);
    }

    const secondaryRowChildren: xb.UIButton[] = [
      new xb.UIButton({
        label: 'Prev',
        icon: 'chevron_left',
        style: {flexGrow: 1},
        onClick: () => this.callbacks.onStepBooth(this, -1),
      }),
      new xb.UIButton({
        label: 'Next',
        icon: 'chevron_right',
        style: {flexGrow: 1},
        onClick: () => this.callbacks.onStepBooth(this, 1),
      }),
    ];

    if (this.data.hasSolsticeAction) {
      secondaryRowChildren.push(
        new xb.UIButton({
          label: 'Solstice',
          icon: 'wb_sunny',
          style: {flexGrow: 1.1},
          onClick: () => this.callbacks.onOpenSolsticeTransit(),
        })
      );
    } else {
      secondaryRowChildren.push(
        new xb.UIButton({
          label: 'Summon NPE',
          icon: 'flare',
          style: {flexGrow: 1.1},
          onClick: () => {
            this.audio.pluckNote(5, 'Y-Harp', 0.16);
            this.setStatus('Summoning Non-Person Entity to study this Epoch…');
            this.callbacks.onSummonNPE(this);
          },
        })
      );
    }

    secondaryRowChildren.push(
      new xb.UIButton({
        label: 'Holo Scene',
        icon: 'public',
        style: {
          flexGrow: 1.15,
          borderColor: GROVE_UI.accentGoldBorder,
        },
        onClick: () => {
          const geo = getNodeGeo(this.selectedNode);
          const scene = HOLO_SCENE_BY_ID[geo.holoSceneId];
          this.setStatus(`Opening ${scene.chapterTag}: ${scene.title}`);
          this.callbacks.onOpenHoloScene(geo.holoSceneId);
        },
      })
    );

    this.statusText = new xb.UIText({
      text: this.data.hasHiddenRelic
        ? `Motif: ${this.data.motifLabel} | Find the matching woodland Harp to unlock Discussion #56’s hidden layer.`
        : `Motif: ${this.data.motifLabel} | Tap Audio Tour or click any glowing milestone orb on the 3D tree.`,
      style: {
        fontSize: 13,
        opacity: 0.76,
        textAlign: 'center',
      },
    });

    this.card = new xb.UICard({
      size: {width: 0.96, height: 'auto'},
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
        new xb.UIPanel({
          style: {
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          },
          children: [
            new xb.UIText({
              text: `Epoch ${this.data.roman} | ${this.data.eraSpan}`,
              style: {
                fontSize: 13,
                fontWeight: 'medium',
                color: this.data.accentHex,
              },
            }),
            new xb.UIText({
              text: this.data.sourceCitation,
              style: {fontSize: 12, color: GROVE_UI.textMuted},
            }),
          ],
        }),
        new xb.UIText({
          text: this.data.title,
          style: {
            fontSize: 24,
            fontWeight: 'bold',
            lineHeight: 1.18,
            color: GROVE_UI.textPrimary,
          },
        }),
        new xb.UIText({
          text: this.data.summary,
          style: {fontSize: 14, lineHeight: 1.4, color: GROVE_UI.textBody},
        }),
        this.detailPanel,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: primaryRowChildren,
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: secondaryRowChildren,
        }),
        this.statusText,
      ],
    });

    this.card.name = `${this.data.title} Narrative Card`;
    this.card.position.set(-0.44, 1.48, 0.22);
    this.card.rotation.y = 0.08;
    this.add(this.card);
  }

  /**
   * Unlocks this booth's hidden Discussion #56 esoteric layer and materializes
   * a custom 3D Aurora shimmer (Green G-Harp) or Golden Sunburst halo (Yellow Y-Harp)
   * framing the card alongside a new glowing node on the 3D family tree.
   */
  unlockHiddenRelicLayer(relic: ForestRelicData) {
    this.unlockedRelic = relic;
    this.showingSecretLayer = true;

    if (relic.secretTreeNode) {
      this.tree.unlockSecretNode(relic.secretTreeNode, relic.effectTheme);
    }

    this.attachCardEffectBackdrop(relic.effectTheme);

    if (this.secretButton) {
      this.secretButton.disabled = false;
      this.secretButton.label = 'Milestones';
      this.secretButton.icon =
        relic.effectTheme === 'aurora' ? 'waves' : 'wb_sunny';
    }

    this.renderSecretLayerContent();
    this.applyCardThemeStyle();
    this.setStatus(
      relic.effectTheme === 'aurora'
        ? `Emerald Aurora Layer Awakened by ${relic.name}!`
        : `Golden Sunburst Layer Awakened by ${relic.name}!`
    );
  }

  private attachCardEffectBackdrop(theme: 'aurora' | 'sunburst') {
    if (!this.card || this.cardEffectMesh) return;

    const geo = new THREE.PlaneGeometry(1.48, 1.18);
    if (theme === 'aurora') {
      this.cardEffectMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: {value: 0},
          uColorA: {value: new THREE.Color(0x10b981)},
          uColorB: {value: new THREE.Color(0x2dd4bf)},
          uColorC: {value: new THREE.Color(0x86efac)},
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
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform vec3 uColorC;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv * 2.0 - 1.0;
            float dist = max(abs(p.x), abs(p.y));
            float frameMask = smoothstep(1.0, 0.52, dist);
            float wave1 = 0.5 + 0.5 * sin(vUv.x * 11.0 + uTime * 1.4 + sin(vUv.y * 5.0 - uTime * 0.9));
            float wave2 = 0.5 + 0.5 * cos(vUv.x * 7.5 - uTime * 1.1 + vUv.y * 4.0);
            float curtain = pow(wave1 * 0.65 + wave2 * 0.45, 1.8);
            vec3 col = mix(uColorA, uColorB, vUv.y);
            col = mix(col, uColorC, pow(wave1, 2.5) * 0.5);
            float alpha = frameMask * curtain * 0.62;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
    } else {
      this.cardEffectMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: {value: 0},
          uCoreColor: {value: new THREE.Color(0xfef08a)},
          uRayColor: {value: new THREE.Color(0xf59e0b)},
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
          uniform vec3 uCoreColor;
          uniform vec3 uRayColor;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv * 2.0 - 1.0;
            float r = length(p);
            float angle = atan(p.y, p.x);
            float raysA = 0.5 + 0.5 * sin(angle * 16.0 + uTime * 0.85);
            float raysB = 0.5 + 0.5 * cos(angle * 24.0 - uTime * 0.55);
            float burst = pow(raysA * 0.6 + raysB * 0.4, 2.0);
            float radialGlow = smoothstep(1.02, 0.25, r);
            float softHalo = exp(-r * 2.1);
            vec3 col = mix(uRayColor, uCoreColor, softHalo * 0.75 + burst * 0.25);
            float alpha = (softHalo * 0.42 + burst * radialGlow * 0.5) * smoothstep(1.05, 0.55, r);
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
    }

    this.cardEffectMesh = new THREE.Mesh(geo, this.cardEffectMat);
    this.cardEffectMesh.xb = {pointerEvents: 'none'};
    // UICard only accepts UI elements and TransformScripts, so mount backdrop on the booth and follow card transform
    this.add(this.cardEffectMesh);
    this.syncCardEffectTransform();
    this.disposables.push(geo, this.cardEffectMat);
  }

  private syncCardEffectTransform() {
    if (!this.card || !this.cardEffectMesh) return;
    _cardBackOffset.set(0, 0, -0.028).applyQuaternion(this.card.quaternion);
    this.cardEffectMesh.position.copy(this.card.position).add(_cardBackOffset);
    this.cardEffectMesh.quaternion.copy(this.card.quaternion);
    this.cardEffectMesh.scale.copy(this.card.scale);
    this.cardEffectMesh.visible = this.card.visible;
  }

  private toggleSecretLayer() {
    if (!this.unlockedRelic) return;
    this.callbacks.onFocusBooth(this);
    this.showingSecretLayer = !this.showingSecretLayer;

    if (this.showingSecretLayer) {
      this.renderSecretLayerContent();
      this.audio.playRelicDiscoveryFanfare(this.unlockedRelic.variant);
      this.audio.narrate(this.unlockedRelic.secretNarration);
      if (this.secretButton) {
        this.secretButton.label = 'Milestones';
      }
    } else {
      this.renderAncestorContent(this.selectedNode);
      if (this.secretButton) {
        this.secretButton.label =
          this.unlockedRelic.effectTheme === 'aurora'
            ? 'Aurora #56'
            : 'Sunburst #56';
      }
    }
    this.applyCardThemeStyle();
  }

  private renderSecretLayerContent() {
    if (!this.unlockedRelic) return;
    if (this.ancestorHeading) {
      this.ancestorHeading.text = this.unlockedRelic.secretTitle;
      this.ancestorHeading.style.color =
        this.unlockedRelic.effectTheme === 'aurora' ? '#6ee7b7' : '#fde047';
    }
    if (this.ancestorMeta) {
      this.ancestorMeta.text = `${this.unlockedRelic.secretKicker} | ${this.unlockedRelic.harmonicKey}`;
    }
    if (this.ancestorBody) {
      this.ancestorBody.text = this.unlockedRelic.secretBody;
    }
  }

  private renderAncestorContent(node: AncestorNodeData) {
    const geo = getNodeGeo(node);
    if (this.ancestorHeading) {
      this.ancestorHeading.text = node.name;
      this.ancestorHeading.style.color = this.data.accentHex;
    }
    if (this.ancestorMeta) {
      this.ancestorMeta.text = `${node.era} | ${geo.placeLabel} | ${formatCoordinates(geo.lat, geo.lng)}`;
    }
    if (this.ancestorBody) {
      this.ancestorBody.text = node.biography;
    }
  }

  private applyCardThemeStyle() {
    if (!this.card || !this.detailPanel) return;

    if (this.unlockedRelic && this.showingSecretLayer) {
      if (this.unlockedRelic.effectTheme === 'aurora') {
        this.card.style.backgroundColor = 'rgba(7, 36, 31, 0.94)';
        this.card.style.borderColor = '#34d399';
        this.detailPanel.style.backgroundColor = 'rgba(16, 185, 129, 0.16)';
        this.detailPanel.style.borderColor = 'rgba(110, 231, 183, 0.45)';
      } else {
        this.card.style.backgroundColor = 'rgba(42, 26, 7, 0.94)';
        this.card.style.borderColor = '#fbbf24';
        this.detailPanel.style.backgroundColor = 'rgba(245, 158, 11, 0.18)';
        this.detailPanel.style.borderColor = 'rgba(254, 240, 138, 0.5)';
      }
    } else {
      this.card.style.backgroundColor = 'rgba(14, 22, 29, 0.92)';
      this.card.style.borderColor = this.unlockedRelic
        ? this.unlockedRelic.colorHex
        : 'rgba(255, 255, 255, 0.14)';
      this.detailPanel.style.backgroundColor = 'rgba(255, 255, 255, 0.06)';
      this.detailPanel.style.borderColor = 'rgba(255, 255, 255, 0.1)';
    }
  }

  private handleNodeSelect(node: AncestorNodeData) {
    this.selectedNode = node;
    this.showingSecretLayer = false;
    this.audio.playNodeChime(node.noteIndex);

    this.renderAncestorContent(node);
    this.applyCardThemeStyle();
    if (this.secretButton && this.unlockedRelic) {
      this.secretButton.label =
        this.unlockedRelic.effectTheme === 'aurora'
          ? 'Aurora #56'
          : 'Sunburst #56';
    }

    // Notify parent first so other booths clear speaking indicators and tour pauses
    this.callbacks.onNodeSelected(this, node);
    this.setNarratingState(true);
    this.tree?.setSpeakingNode(node.id);
    this.setStatus(`Loading voice | ${node.name}…`);

    this.audio.narrate(node.narration, {
      onStateChange: (state) => {
        if (state === 'loading') {
          this.setStatus(`Loading voice | ${node.name}…`);
        } else if (state === 'speaking') {
          this.setStatus(`Speaking | ${node.role}: ${node.name}`);
          this.tree?.setSpeakingNode(node.id);
        } else {
          this.tree?.setSpeakingNode(null);
          this.setNarratingState(false);
          this.setStatus(`Milestone | ${node.role}: ${node.name}`);
        }
      },
      onEnd: () => {
        this.tree?.setSpeakingNode(null);
        this.setNarratingState(false);
        this.setStatus(`Milestone | ${node.role}: ${node.name}`);
      },
    });
  }

  toggleNarrateEra() {
    if (this.isNarratingThisBooth && this.audio.speaking) {
      this.audio.stopNarration();
      this.clearSpeakingState();
      this.setStatus('Audio narration paused.');
      return;
    }

    this.callbacks.onFocusBooth(this);
    this.setNarratingState(true);
    this.tree?.setSpeakingNode(this.selectedNode.id);

    const isSecret = Boolean(this.showingSecretLayer && this.unlockedRelic);
    const script = isSecret
      ? this.unlockedRelic!.secretNarration
      : this.data.eraNarration;
    const label = isSecret
      ? this.unlockedRelic!.secretTitle
      : `Epoch ${this.data.roman}: ${this.data.title}`;

    this.setStatus(`Loading voice | ${label}…`);
    this.audio.narrate(script, {
      onStateChange: (state) => {
        if (state === 'loading') {
          this.setStatus(`Loading voice | ${label}…`);
        } else if (state === 'speaking') {
          this.setStatus(`Speaking | ${label}`);
        }
      },
      onEnd: () => {
        this.clearSpeakingState();
        this.setStatus('Audio complete. Tap Next or click any tree milestone.');
      },
    });
  }

  clearSpeakingState() {
    this.tree?.setSpeakingNode(null);
    this.setNarratingState(false);
  }

  setNarratingState(active: boolean) {
    this.isNarratingThisBooth = active;
    if (this.narrateButton) {
      this.narrateButton.label = active ? 'Stop Voice' : 'Audio Tour';
      this.narrateButton.icon = active ? 'stop' : 'record_voice_over';
    }
  }

  setStatus(message: string) {
    if (this.statusText) {
      this.statusText.text = message;
    }
  }

  getTreeInspectionPoint(out: THREE.Vector3): THREE.Vector3 {
    out.set(0.62, 1.55, 0.72);
    return this.localToWorld(out);
  }

  update() {
    const dt = xb.getDeltaTime();
    this.glowPhase += dt;
    if (this.lanternMesh) {
      this.lanternMesh.rotation.y += dt * 0.9;
      this.lanternMesh.position.y = 2.6 + Math.sin(this.glowPhase * 2.1) * 0.025;
    }
    if (this.motifGroup) {
      this.motifGroup.rotation.y += dt * 0.55;
      this.motifGroup.position.y = 3.48 + Math.sin(this.glowPhase * 1.6) * 0.035;
    }
    if (this.cardEffectMat) {
      this.cardEffectMat.uniforms.uTime.value = this.glowPhase;
      this.syncCardEffectTransform();
    }
  }

  dispose() {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
  }
}
