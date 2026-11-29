import * as THREE from 'three';
import * as xb from 'xrblocks';

import type {HarpAudioEngine} from '../audio/HarpAudioEngine.ts';
import type {GroveTextureSet} from './ProceduralTextures.ts';
import {GROVE_UI} from '../ui/GroveUITheme.ts';

const _beamOrigin = new THREE.Vector3();
const _beamTarget = new THREE.Vector3();
const _beamDir = new THREE.Vector3();
const _beamMid = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _beamQuat = new THREE.Quaternion();

export const NEWPORT_ARCH_WORLD_POS: [number, number, number] = [4.35, 0, 0.25];
export const NEWPORT_ARCH_FACING_Y = Math.atan2(
  0 - NEWPORT_ARCH_WORLD_POS[0],
  -2.0 - NEWPORT_ARCH_WORLD_POS[2]
);

export interface SolsticeTransitCallbacks {
  onStatusMessage: (msg: string) => void;
  onAlignmentPeak: () => void;
}

/**
 * Interactive 3D Virtual Newport Tower Winter Solstice & Venus Keystone Alignment Observatory.
 * Grounded in Discussion #56 §4.1–4.2:
 * - Curved weathered-granite stone arch inspired by Gov. Benedict Arnold's c. 1677 Newport Tower
 * - Arched eastern stone window aperture admitting a custom GLSL volumetric golden sunbeam
 * - Recessed Reddish Oval Keystone inlaid on the opposite stone wall that ignites in molten
 *   amber-crimson radiance when the sweeping solstice sunlight locks onto its center
 * - Orbiting Winter Solstice Sun + luminous Venus (Morning/Evening Star) on an overhead brass ecliptic
 * - Glowing Exeter -> Talbot Co., MD -> Robertson Co., TN latitudinal alignment beam firing toward
 *   the central Eye of Providence Monument at alignment lock
 */
export class NewportSolsticeTransit extends xb.Script {
  private textures: GroveTextureSet;
  private audio: HarpAudioEngine;
  private callbacks: SolsticeTransitCallbacks;

  // Dynamic celestial & light-beam meshes
  private sunOrb: THREE.Mesh | null = null;
  private venusOrb: THREE.Mesh | null = null;
  private lightBeamMesh: THREE.Mesh | null = null;
  private lightBeamMat: THREE.ShaderMaterial | null = null;
  private wallSpotMesh: THREE.Mesh | null = null;
  private wallSpotMat: THREE.ShaderMaterial | null = null;
  private keystoneMesh: THREE.Mesh | null = null;
  private keystoneMat: THREE.MeshStandardMaterial | null = null;
  private keystoneBloomMesh: THREE.Mesh | null = null;
  private keystoneBloomMat: THREE.ShaderMaterial | null = null;
  private corridorRayMesh: THREE.Mesh | null = null;
  private corridorRayMat: THREE.MeshBasicMaterial | null = null;
  private keystonePointLight: THREE.PointLight | null = null;

  // Spatial UI control plaque
  private plaqueCard: xb.UICard | null = null;
  private readoutText: xb.UIText | null = null;
  private progressSlider: xb.UISlider | null = null;
  private playButton: xb.UIButton | null = null;

  // Transit animation state (0 -> 1; 0.50 = dead-center Solstice Alignment on Reddish Oval Keystone)
  private transitProgress = 0.18;
  private targetProgress: number | null = null;
  private isPlaying = true;
  private peakAnnouncedThisSweep = false;
  private elapsed = 0;

  // Key local anchor coordinates inside the curved stone observatory
  private readonly windowApertureLocal = new THREE.Vector3(0.94, 2.28, -0.44);
  private readonly keystoneLocal = new THREE.Vector3(-0.76, 1.46, -0.18);

  private disposables: Array<{dispose: () => void}> = [];

  constructor(
    textures: GroveTextureSet,
    audio: HarpAudioEngine,
    callbacks: SolsticeTransitCallbacks
  ) {
    super();
    this.name = 'Newport Tower Solstice & Venus Alignment';
    this.textures = textures;
    this.audio = audio;
    this.callbacks = callbacks;

    this.position.set(
      NEWPORT_ARCH_WORLD_POS[0],
      NEWPORT_ARCH_WORLD_POS[1],
      NEWPORT_ARCH_WORLD_POS[2]
    );
    this.rotation.y = NEWPORT_ARCH_FACING_Y;
  }

  init() {
    this.buildStoneTowerArchitecture();
    this.buildReddishOvalKeystone();
    this.buildCelestialArcAndOrbs();
    this.buildVolumetricSunbeam();
    this.buildCorridorAlignmentRay();
    this.buildControlPlaque();
    this.applyTransitVisuals(0.016);
  }

  private buildStoneTowerArchitecture() {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stonePlinth,
      color: 0x878d91,
      roughness: 0.86,
      metalness: 0.08,
    });
    const darkMortarMat = new THREE.MeshStandardMaterial({
      map: this.textures.stonePlinth,
      color: 0x5c6368,
      roughness: 0.92,
      metalness: 0.05,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xebb955,
      roughness: 0.24,
      metalness: 0.9,
      emissive: 0x4b2f04,
      emissiveIntensity: 0.35,
    });
    this.disposables.push(stoneMat, darkMortarMat, brassMat);

    // Soft contact shadow grounding the observatory
    const shadowGeo = new THREE.PlaneGeometry(3.4, 3.0);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.016;
    shadow.xb = {pointerEvents: 'none'};
    this.add(shadow);
    this.disposables.push(shadowGeo, shadowMat);

    // Stepped circular stone podium
    const baseGeo = new THREE.CylinderGeometry(1.42, 1.56, 0.14, 24);
    const base = new THREE.Mesh(baseGeo, stoneMat);
    base.position.y = 0.07;
    base.receiveShadow = true;
    base.xb = {pointerEvents: 'none'};
    this.add(base);
    this.disposables.push(baseGeo);

    // Brass solstice meridian inlay on the podium floor
    const inlayGeo = new THREE.RingGeometry(1.12, 1.18, 40);
    inlayGeo.rotateX(-Math.PI / 2);
    const inlay = new THREE.Mesh(inlayGeo, brassMat);
    inlay.position.y = 0.155;
    inlay.xb = {pointerEvents: 'none'};
    this.add(inlay);
    this.disposables.push(inlayGeo);

    // Left interior stone reception wall (houses the Reddish Oval Keystone)
    const receptionPierGeo = new THREE.BoxGeometry(0.42, 2.55, 0.92);
    const receptionPier = new THREE.Mesh(receptionPierGeo, stoneMat);
    receptionPier.position.set(-1.02, 1.4, -0.2);
    receptionPier.rotation.y = 0.24;
    receptionPier.castShadow = true;
    receptionPier.receiveShadow = true;
    receptionPier.xb = {pointerEvents: 'none'};
    this.add(receptionPier);
    this.disposables.push(receptionPierGeo);

    // Carved stone cornice atop the reception pier
    const capGeo = new THREE.BoxGeometry(0.52, 0.12, 1.04);
    const capL = new THREE.Mesh(capGeo, darkMortarMat);
    capL.position.set(-1.02, 2.72, -0.2);
    capL.rotation.y = 0.24;
    capL.xb = {pointerEvents: 'none'};
    this.add(capL);
    this.disposables.push(capGeo);

    // Right stone tower pier framing the elevated Solstice Window Aperture
    const lowerPierRGeo = new THREE.BoxGeometry(0.42, 1.88, 0.88);
    const lowerPierR = new THREE.Mesh(lowerPierRGeo, stoneMat);
    lowerPierR.position.set(0.98, 1.08, -0.42);
    lowerPierR.rotation.y = -0.22;
    lowerPierR.castShadow = true;
    lowerPierR.receiveShadow = true;
    lowerPierR.xb = {pointerEvents: 'none'};
    this.add(lowerPierR);

    const sideJambGeo = new THREE.BoxGeometry(0.36, 0.72, 0.22);
    const jambA = new THREE.Mesh(sideJambGeo, darkMortarMat);
    jambA.position.set(0.92, 2.34, -0.74);
    jambA.rotation.y = -0.22;
    jambA.xb = {pointerEvents: 'none'};
    const jambB = new THREE.Mesh(sideJambGeo, darkMortarMat);
    jambB.position.set(1.04, 2.34, -0.1);
    jambB.rotation.y = -0.22;
    jambB.xb = {pointerEvents: 'none'};
    this.add(jambA, jambB);

    // Stone lintel & semicircular Newport Tower arch crown above the solstice window
    const lintelGeo = new THREE.BoxGeometry(0.48, 0.2, 0.98);
    const lintel = new THREE.Mesh(lintelGeo, darkMortarMat);
    lintel.position.set(0.98, 2.76, -0.42);
    lintel.rotation.y = -0.22;
    lintel.xb = {pointerEvents: 'none'};
    this.add(lintel);

    // Curved connecting stone drum arch spanning the two piers overhead (Newport Tower silhouette)
    const archSpanGeo = new THREE.TorusGeometry(1.02, 0.13, 10, 28, Math.PI);
    const archSpan = new THREE.Mesh(archSpanGeo, stoneMat);
    archSpan.position.set(-0.02, 2.55, -0.32);
    archSpan.xb = {pointerEvents: 'none'};
    this.add(archSpan);

    // Gilded brass window aperture rim highlighting where solstice light enters
    const apertureRingGeo = new THREE.TorusGeometry(0.24, 0.018, 8, 28);
    apertureRingGeo.rotateY(Math.PI / 2 - 0.22);
    const apertureRing = new THREE.Mesh(apertureRingGeo, brassMat);
    apertureRing.position.copy(this.windowApertureLocal);
    apertureRing.xb = {pointerEvents: 'none'};
    this.add(apertureRing);

    this.disposables.push(
      lowerPierRGeo,
      sideJambGeo,
      lintelGeo,
      archSpanGeo,
      apertureRingGeo
    );
  }

  /**
   * Builds the carved Reddish Oval Keystone inset on the inner stone pier,
   * framed by a burnished brass solstice degree ring and an additive glow halo.
   */
  private buildReddishOvalKeystone() {
    const keystoneGroup = new THREE.Group();
    keystoneGroup.position.copy(this.keystoneLocal);
    // Face inward toward the sunbeam & viewer
    keystoneGroup.rotation.y = Math.PI / 2 + 0.24;

    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0xe8b954,
      roughness: 0.22,
      metalness: 0.9,
      emissive: 0x4f3006,
      emissiveIntensity: 0.35,
    });
    const bezelGeo = new THREE.TorusGeometry(0.22, 0.018, 10, 32);
    bezelGeo.scale(0.84, 1.18, 1.0);
    const bezel = new THREE.Mesh(bezelGeo, bezelMat);
    bezel.xb = {pointerEvents: 'none'};
    keystoneGroup.add(bezel);

    // Sculpted Reddish Oval Keystone
    const stoneGeo = new THREE.SphereGeometry(0.185, 24, 18);
    stoneGeo.scale(0.82, 1.16, 0.34);
    this.keystoneMat = new THREE.MeshStandardMaterial({
      color: 0xb83b1d,
      emissive: 0xff5a1f,
      emissiveIntensity: 0.25,
      roughness: 0.42,
      metalness: 0.16,
    });
    this.keystoneMesh = new THREE.Mesh(stoneGeo, this.keystoneMat);
    this.keystoneMesh.position.z = 0.025;
    this.keystoneMesh.xb = {pointerEvents: 'none'};
    keystoneGroup.add(this.keystoneMesh);

    // Custom GLSL radiant solar-crimson bloom over the reddish oval keystone at lock
    const bloomGeo = new THREE.PlaneGeometry(0.95, 1.15);
    this.keystoneBloomMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: {value: 0},
        uGlow: {value: 0},
        uInnerColor: {value: new THREE.Color(0xfffbeb)},
        uMidColor: {value: new THREE.Color(0xff9f1c)},
        uOuterColor: {value: new THREE.Color(0xea3c12)},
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
        uniform float uGlow;
        uniform vec3 uInnerColor;
        uniform vec3 uMidColor;
        uniform vec3 uOuterColor;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          p.x *= 1.15;
          float r = length(p);
          if (r > 1.0) discard;
          float a = atan(p.y, p.x);
          float rays = 0.5 + 0.5 * sin(a * 14.0 + uTime * 1.6);
          float core = exp(-r * 3.1);
          float halo = smoothstep(1.0, 0.18, r);
          vec3 col = mix(uOuterColor, uMidColor, halo);
          col = mix(col, uInnerColor, core * 0.85);
          float alpha = (core * 0.8 + rays * halo * 0.45) * uGlow;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.keystoneBloomMesh = new THREE.Mesh(bloomGeo, this.keystoneBloomMat);
    this.keystoneBloomMesh.position.z = 0.075;
    this.keystoneBloomMesh.xb = {pointerEvents: 'none'};
    keystoneGroup.add(this.keystoneBloomMesh);

    // Local warm point light radiating from the ignited keystone onto surrounding granite
    this.keystonePointLight = new THREE.PointLight(0xff7b29, 0.4, 5.5, 1.6);
    this.keystonePointLight.position.set(0, 0, 0.28);
    keystoneGroup.add(this.keystonePointLight);

    this.add(keystoneGroup);
    this.disposables.push(
      bezelMat,
      bezelGeo,
      stoneGeo,
      this.keystoneMat,
      bloomGeo,
      this.keystoneBloomMat
    );
  }

  /** Overhead gilded ecliptic arc carrying the moving Winter Solstice Sun and Venus orb. */
  private buildCelestialArcAndOrbs() {
    const arcGeo = new THREE.TorusGeometry(2.55, 0.012, 8, 56, Math.PI * 0.72);
    const arcMat = new THREE.MeshStandardMaterial({
      color: 0xf4c864,
      emissive: 0x5c3c08,
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.9,
    });
    const eclipticArc = new THREE.Mesh(arcGeo, arcMat);
    eclipticArc.position.set(1.1, 2.0, -0.95);
    eclipticArc.rotation.z = Math.PI * 0.14;
    eclipticArc.rotation.y = -0.25;
    eclipticArc.xb = {pointerEvents: 'none'};
    this.add(eclipticArc);

    const sunGeo = new THREE.SphereGeometry(0.16, 20, 16);
    const sunMat = new THREE.MeshBasicMaterial({color: 0xffe47a});
    this.sunOrb = new THREE.Mesh(sunGeo, sunMat);
    this.sunOrb.xb = {pointerEvents: 'none'};
    this.add(this.sunOrb);

    const venusGeo = new THREE.SphereGeometry(0.085, 16, 14);
    const venusMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });
    this.venusOrb = new THREE.Mesh(venusGeo, venusMat);
    this.venusOrb.xb = {pointerEvents: 'none'};

    // Subtle 1769 Transit of Venus equatorial halo around Venus
    const venusRingGeo = new THREE.TorusGeometry(0.14, 0.008, 6, 24);
    venusRingGeo.rotateX(Math.PI / 3);
    const venusRing = new THREE.Mesh(venusRingGeo, arcMat);
    venusRing.xb = {pointerEvents: 'none'};
    this.venusOrb.add(venusRing);
    this.add(this.venusOrb);

    this.disposables.push(
      arcGeo,
      arcMat,
      sunGeo,
      sunMat,
      venusGeo,
      venusMat,
      venusRingGeo
    );
  }

  /** Volumetric GLSL golden sunbeam streaming through the arched window onto the inner stone wall. */
  private buildVolumetricSunbeam() {
    const beamGeo = new THREE.CylinderGeometry(0.14, 0.29, 1.0, 24, 1, true);
    this.lightBeamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: {value: 0},
        uAlignment: {value: 0},
        uWarmColor: {value: new THREE.Color(0xffd166)},
        uHotColor: {value: new THREE.Color(0xff8c42)},
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uAlignment;
        uniform vec3 uWarmColor;
        uniform vec3 uHotColor;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.35);
          float axialFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
          float dust = 0.72 + 0.28 * sin(vUv.y * 22.0 - uTime * 2.4 + vUv.x * 12.56);
          vec3 col = mix(uWarmColor, uHotColor, uAlignment * 0.55);
          float alpha = fresnel * axialFade * dust * (0.28 + uAlignment * 0.34);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.lightBeamMesh = new THREE.Mesh(beamGeo, this.lightBeamMat);
    this.lightBeamMesh.xb = {pointerEvents: 'none'};
    this.add(this.lightBeamMesh);

    // Sweeping sunlit disc projected onto the granite interior wall
    const spotGeo = new THREE.PlaneGeometry(0.56, 0.68);
    this.wallSpotMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uAlignment: {value: 0},
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uAlignment;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float disc = smoothstep(1.0, 0.22, r);
          vec3 col = mix(vec3(1.0, 0.88, 0.52), vec3(1.0, 0.58, 0.24), uAlignment * 0.65);
          gl_FragColor = vec4(col, disc * (0.55 + uAlignment * 0.4));
        }
      `,
    });
    this.wallSpotMesh = new THREE.Mesh(spotGeo, this.wallSpotMat);
    this.wallSpotMesh.rotation.y = Math.PI / 2 + 0.24;
    this.wallSpotMesh.xb = {pointerEvents: 'none'};
    this.add(this.wallSpotMesh);

    this.disposables.push(beamGeo, this.lightBeamMat, spotGeo, this.wallSpotMat);
  }

  /**
   * Golden latitudinal sightline firing from the ignited Reddish Oval Keystone
   * toward the central Eye of Providence Monument (Exeter -> Talbot MD -> Robertson TN).
   */
  private buildCorridorAlignmentRay() {
    const rayGeo = new THREE.CylinderGeometry(0.016, 0.045, 4.4, 12, 1, true);
    rayGeo.rotateX(Math.PI / 2);
    rayGeo.translate(0, 0, 2.2);
    this.corridorRayMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.corridorRayMesh = new THREE.Mesh(rayGeo, this.corridorRayMat);
    this.corridorRayMesh.position.copy(this.keystoneLocal);
    this.corridorRayMesh.position.x += 0.1;
    // Aim straight out the front (+Z local = pointing directly at Eye of Providence Sanctuary)
    this.corridorRayMesh.lookAt(0, 1.56, 4.8);
    this.corridorRayMesh.xb = {pointerEvents: 'none'};
    this.add(this.corridorRayMesh);
    this.disposables.push(rayGeo, this.corridorRayMat);
  }

  private buildControlPlaque() {
    this.readoutText = new xb.UIText({
      text: 'Solstice Transit: 18% | Sweeping sunlight toward Reddish Oval Keystone',
      style: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#fde68a',
        textAlign: 'center',
      },
    });

    this.progressSlider = new xb.UISlider({
      ariaLabel: 'Winter Solstice Alignment',
      min: 0,
      max: 100,
      step: 1,
      value: 18,
      style: {width: '100%', height: 38},
      onInput: (val: number) => {
        this.isPlaying = false;
        this.targetProgress = null;
        this.transitProgress = THREE.MathUtils.clamp(val / 100, 0, 1);
        this.updatePlayButtonLabel();
        this.applyTransitVisuals(0.016);
      },
    });

    this.playButton = new xb.UIButton({
      label: 'Pause',
      icon: 'pause',
      style: {flexGrow: 1},
      onClick: () => {
        this.isPlaying = !this.isPlaying;
        this.targetProgress = null;
        this.updatePlayButtonLabel();
      },
    });

    this.plaqueCard = new xb.UICard({
      size: {width: 0.9, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 12,
        padding: 22,
        backgroundColor: GROVE_UI.surfaceBg,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: GROVE_UI.accentGoldBorder,
      },
      children: [
        new xb.UIText({
          text: 'Newport Tower Observatory | c. 1677 | Discussion #56 §4.1–4.2',
          style: {
            fontSize: 12,
            fontWeight: 'medium',
            color: GROVE_UI.accentGold,
            textAlign: 'center',
          },
        }),
        new xb.UIText({
          text: 'Solstice & Venus Keystone Transit',
          style: {
            fontSize: 22,
            fontWeight: 'bold',
            textAlign: 'center',
            color: GROVE_UI.textPrimary,
          },
        }),
        new xb.UIText({
          text: 'Drag the slider or watch the Winter Solstice beam sweep through the stone window onto the Reddish Oval Keystone aligned to Venus (Exeter → Talbot MD → Robertson TN).',
          style: {
            fontSize: 13,
            lineHeight: 1.4,
            color: GROVE_UI.textBody,
            textAlign: 'center',
          },
        }),
        this.readoutText,
        this.progressSlider,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [
            this.playButton,
            new xb.UIButton({
              label: 'Peak Lock',
              icon: 'wb_sunny',
              style: {flexGrow: 1},
              onClick: () => this.animateToPeakAlignment(true),
            }),
            new xb.UIButton({
              label: 'Narrate',
              icon: 'record_voice_over',
              style: {flexGrow: 1},
              onClick: () => this.narrateAlignment(),
            }),
          ],
        }),
      ],
    });

    this.plaqueCard.name = 'Newport Tower Solstice Control Plaque';
    this.plaqueCard.position.set(1.06, 1.24, 0.72);
    this.plaqueCard.rotation.y = -0.35;
    this.add(this.plaqueCard);
  }

  private updatePlayButtonLabel() {
    if (!this.playButton) return;
    this.playButton.label = this.isPlaying ? 'Pause' : 'Play Transit';
    this.playButton.icon = this.isPlaying ? 'pause' : 'play_arrow';
  }

  /** Smoothly launches the virtual transit sweep right up to peak alignment on the Reddish Oval Keystone. */
  startShowcaseSweep(narrate = true) {
    this.transitProgress = 0.14;
    this.targetProgress = 0.5;
    this.isPlaying = false;
    this.peakAnnouncedThisSweep = false;
    this.updatePlayButtonLabel();
    if (narrate) {
      this.narrateAlignment();
    }
  }

  /** Smoothly glides the sunbeam directly onto the 50% Reddish Oval Keystone lock. */
  animateToPeakAlignment(playChime = true) {
    this.targetProgress = 0.5;
    this.isPlaying = false;
    this.peakAnnouncedThisSweep = false;
    this.updatePlayButtonLabel();
    if (playChime) {
      this.audio.playSolsticeAlignmentChord();
    }
    this.callbacks.onStatusMessage(
      'Locking Winter Solstice sunbeam onto the Newport Tower Reddish Oval Keystone (Venus Axis)…'
    );
  }

  narrateAlignment() {
    this.audio.narrate(
      'Virtual Newport Tower Winter Solstice Alignment. As the solstice sun and Venus move across the sky, golden sunlight enters the arched granite aperture and sweeps onto the reddish oval keystone—mirroring the straight latitudinal migration corridor from Exeter in Devon to Talbot County, Maryland and Robertson County, Tennessee, and the seventeen sixty-nine Transit of Venus documented in John Ewing’s letter to Benjamin Franklin citing Thomas Coombs Senior and Junior.'
    );
  }

  private applyTransitVisuals(dt: number) {
    const p = this.transitProgress;
    // Gaussian alignment bell curve peaking sharply at p = 0.50 (Reddish Oval Keystone)
    const delta = (p - 0.5) / 0.105;
    const alignment = Math.exp(-delta * delta);

    // 1. Move Winter Solstice Sun & Venus along overhead eastern celestial ecliptic
    const skyAngle = THREE.MathUtils.lerp(0.18, Math.PI * 0.82, p);
    const sunX = 1.1 + Math.cos(skyAngle) * 2.55;
    const sunY = 2.05 + Math.sin(skyAngle) * 2.35;
    const sunZ = -1.25 - Math.sin(skyAngle) * 0.55;
    if (this.sunOrb) {
      this.sunOrb.position.set(sunX, sunY, sunZ);
      this.sunOrb.scale.setScalar(1.0 + alignment * 0.28);
    }
    if (this.venusOrb) {
      // Venus converges closely with the solstice sightline right at p = 0.50 (Transit of Venus echo!)
      const venusOffset = (0.5 - p) * 1.15;
      this.venusOrb.position.set(
        sunX - 0.18 + venusOffset,
        sunY - 0.24 - Math.abs(venusOffset) * 0.18,
        sunZ + 0.26
      );
      this.venusOrb.rotation.y += dt * 1.2;
    }

    // 2. Compute sweeping light-beam strike point along the inner reception granite wall
    // At p = 0.50, _beamTarget equals this.keystoneLocal exactly!
    const sweepOffset = (p - 0.5) * 1.1;
    _beamOrigin.copy(this.windowApertureLocal);
    _beamTarget.set(
      this.keystoneLocal.x + Math.sin(0.24) * sweepOffset * 0.65,
      this.keystoneLocal.y + sweepOffset * 0.52,
      this.keystoneLocal.z + Math.cos(0.24) * sweepOffset * 0.62
    );

    if (this.lightBeamMesh && this.lightBeamMat) {
      _beamDir.subVectors(_beamTarget, _beamOrigin);
      const len = _beamDir.length();
      _beamMid.copy(_beamOrigin).add(_beamTarget).multiplyScalar(0.5);
      this.lightBeamMesh.position.copy(_beamMid);
      _beamQuat.setFromUnitVectors(_upAxis, _beamDir.normalize());
      this.lightBeamMesh.quaternion.copy(_beamQuat);
      this.lightBeamMesh.scale.set(1, len, 1);

      this.lightBeamMat.uniforms.uTime.value = this.elapsed;
      this.lightBeamMat.uniforms.uAlignment.value = alignment;
    }

    // 3. Slide projected sunlight patch across the inner granite wall
    if (this.wallSpotMesh && this.wallSpotMat) {
      this.wallSpotMesh.position.copy(_beamTarget);
      this.wallSpotMesh.position.x += 0.06;
      this.wallSpotMat.uniforms.uAlignment.value = alignment;
    }

    // 4. Ignite the Reddish Oval Keystone & Bloom Halo at Solstice Lock
    if (this.keystoneMat) {
      this.keystoneMat.emissiveIntensity = 0.22 + alignment * 2.65;
    }
    if (this.keystoneBloomMat && this.keystoneBloomMesh) {
      this.keystoneBloomMat.uniforms.uTime.value = this.elapsed;
      this.keystoneBloomMat.uniforms.uGlow.value = alignment;
      this.keystoneBloomMesh.visible = alignment > 0.03;
    }
    if (this.keystonePointLight) {
      this.keystonePointLight.intensity = 0.35 + alignment * 3.8;
    }

    // 5. Fire golden Venus/Latitudinal sightline ray toward Eye of Providence at alignment lock
    if (this.corridorRayMat) {
      this.corridorRayMat.opacity = Math.max(0, (alignment - 0.45) / 0.55) * 0.52;
    }

    // 6. Update spatial plaque readout & slider
    const pct = Math.round(p * 100);
    if (this.readoutText) {
      if (alignment > 0.78) {
        this.readoutText.text = `Solstice Peak (${pct}%) | REDDISH OVAL KEYSTONE IGNITED | Venus Axis Locked`;
        this.readoutText.style.color = '#fef08a';
      } else {
        this.readoutText.text = `Solstice Transit: ${pct}% | Alignment Resonance ${Math.round(alignment * 100)}%`;
        this.readoutText.style.color = '#fed7aa';
      }
    }
    if (this.progressSlider && (this.isPlaying || this.targetProgress !== null)) {
      this.progressSlider.value = pct;
    }

    // One-shot peak lock celebration chime
    if (alignment > 0.9 && !this.peakAnnouncedThisSweep) {
      this.peakAnnouncedThisSweep = true;
      this.audio.playSolsticeAlignmentChord();
      this.callbacks.onAlignmentPeak();
    } else if (alignment < 0.3) {
      this.peakAnnouncedThisSweep = false;
    }
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.elapsed += dt;

    if (this.targetProgress !== null) {
      this.transitProgress = THREE.MathUtils.damp(
        this.transitProgress,
        this.targetProgress,
        2.1,
        dt
      );
      if (Math.abs(this.transitProgress - this.targetProgress) < 0.004) {
        this.transitProgress = this.targetProgress;
        this.targetProgress = null;
      }
    } else if (this.isPlaying) {
      // Smooth 16-second Solstice transit cycle looping continuously
      this.transitProgress += dt * 0.062;
      if (this.transitProgress > 1) {
        this.transitProgress = 0;
        this.peakAnnouncedThisSweep = false;
      }
    }

    this.applyTransitVisuals(dt);
  }

  dispose() {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
  }
}
