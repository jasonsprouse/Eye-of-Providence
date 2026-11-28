import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import * as xb from 'xrblocks';

import {
  BOOTH_CIRCLE_RADIUS,
  CIRCLE_CENTER_X,
  CIRCLE_CENTER_Z,
  GENERATIONAL_BOOTHS,
} from '../data/genealogyData.ts';
import type {GroveTextureSet} from './ProceduralTextures.ts';

/**
 * Deterministic elevation field: flat within the 13.8m central Grand Forest Circle
 * (housing the Eye of Providence Sanctuary, Newport Solstice Arch, 10 Epoch Booths,
 * and 6 outer woodland Harp shrines), rising gently into wooded hills beyond.
 */
export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x - CIRCLE_CENTER_X, z - CIRCLE_CENTER_Z);
  const clearingRadius = 13.8;
  if (dist <= clearingRadius) return 0;
  const t = Math.min((dist - clearingRadius) / 18, 1);
  const smooth = t * t * (3 - 2 * t);
  const undulation =
    Math.sin(x * 0.14) * Math.cos(z * 0.13) * 0.9 +
    Math.sin((x + z) * 0.08) * 0.7;
  return smooth * (2.8 + undulation);
}

/**
 * Builds the outdoor virtual twilight/golden-hour forest clearing with contoured terrain,
 * stone radial & circular paths, multi-part instanced pines & ancient oaks, mossy boulders,
 * sky dome, Emerald Aurora curtains, 600-Year Kinship Loop sky arcs, and drifting fireflies.
 */
export class ForestEnvironment extends xb.Script {
  private textures: GroveTextureSet;
  private skyGroup = new THREE.Group();
  private fireflyPoints: THREE.Points | null = null;
  private fireflyBasePositions: Float32Array | null = null;
  private fireflyPhases: Float32Array | null = null;
  private elapsed = 0;
  private envTexture: THREE.Texture | null = null;
  private disposables: Array<{dispose: () => void}> = [];

  // Dual-signature atmospheric state: Emerald Aurora (Green Harps) & Solar Lift (Yellow Harps)
  private auroraMesh: THREE.Mesh | null = null;
  private auroraMat: THREE.ShaderMaterial | null = null;
  private targetAurora = 0;
  private currentAurora = 0;

  // 600-Year Hill / Brewster / Briewer Kinship Loop glowing sky filaments (Epochs III -> VI -> VII -> IX)
  private kinshipArcMat: THREE.MeshBasicMaterial | null = null;
  private targetKinshipBoost = 0;
  private currentKinshipBoost = 0;

  private sanctuaryLight: THREE.PointLight | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private targetSunburst = 0;
  private currentSunburst = 0;

  constructor(textures: GroveTextureSet) {
    super();
    this.name = 'Virtual Forest Environment';
    this.textures = textures;
  }

  init() {
    this.setupLightingAndEnvironment();
    this.buildSkyDome();
    this.buildEmeraldAuroraCurtains();
    this.buildTerrainAndPaths();
    this.buildKinshipLoopArcs();
    this.buildInstancedForest();
    this.buildMossyBoulders();
    this.buildFireflies();
  }

  private setupLightingAndEnvironment() {
    const scene = xb.core.scene;
    const renderer = xb.core.renderer;

    if (renderer instanceof THREE.WebGLRenderer) {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = this.envTexture;
        pmrem.dispose();
      } catch {
        // Fallback safely if WebXR renderer context is not ready
      }
    }

    // Horizon-matched forest twilight fog
    scene.fog = new THREE.FogExp2(0x111d24, 0.026);

    // Cool sky / warm mossy ground hemisphere fill
    const hemi = new THREE.HemisphereLight(0x9ac7ff, 0x263a27, 1.45);
    hemi.position.set(0, 24, 0);
    this.add(hemi);

    // Warm golden-hour directional sunlight slanting through the canopy
    const sun = new THREE.DirectionalLight(0xffe1a8, 2.35);
    sun.position.set(14, 19, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -16;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 54;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.sunLight = sun;
    this.add(sun);

    // Subtle cool twilight rim backlight for sculptural depth
    const rim = new THREE.DirectionalLight(0x63b3ed, 0.75);
    rim.position.set(-14, 11, -16);
    this.add(rim);

    // Warm sanctuary hearth glow at the Eye of Providence clearing center
    const sanctuaryGlow = new THREE.PointLight(0xffcb66, 2.2, 16, 1.5);
    sanctuaryGlow.position.set(CIRCLE_CENTER_X, 2.3, CIRCLE_CENTER_Z);
    this.sanctuaryLight = sanctuaryGlow;
    this.add(sanctuaryGlow);
  }

  private buildSkyDome() {
    this.skyGroup.name = 'VR Forest Sky Dome';
    this.skyGroup.xb = {pointerEvents: 'none'};

    const skyGeo = new THREE.SphereGeometry(56, 36, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: {value: new THREE.Color(0x091322)},
        uMidColor: {value: new THREE.Color(0x173142)},
        uHorizonColor: {value: new THREE.Color(0x4b5349)},
        uSunGlowColor: {value: new THREE.Color(0xe6a856)},
        uSunDir: {value: new THREE.Vector3(0.55, 0.24, 0.35).normalize()},
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunGlowColor;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.22, 0.88, h));
          float sunAmt = max(dot(normalize(vWorldDir), uSunDir), 0.0);
          col += uSunGlowColor * pow(sunAmt, 10.0) * 0.55;
          col += uSunGlowColor * pow(sunAmt, 42.0) * 0.6;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const dome = new THREE.Mesh(skyGeo, skyMat);
    dome.xb = {pointerEvents: 'none'};
    this.skyGroup.add(dome);
    this.disposables.push(skyGeo, skyMat);

    // Star canopy above the forest twilight
    const starCount = 320;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.24 + Math.random() * 0.76);
      const r = 49;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(starPositions, 3)
    );
    const starMat = new THREE.PointsMaterial({
      color: 0xfff3d1,
      size: 0.32,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      fog: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    stars.xb = {pointerEvents: 'none'};
    this.skyGroup.add(stars);
    this.disposables.push(starGeo, starMat);

    this.add(this.skyGroup);
  }

  /**
   * Procedural GLSL Emerald Aurora curtains crowning the twilight forest canopy.
   * Smoothly unfurls and intensifies as the explorer acquires Green G-Harps of God.
   */
  private buildEmeraldAuroraCurtains() {
    const auroraGeo = new THREE.CylinderGeometry(28, 34, 15, 72, 16, true);
    this.auroraMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: {value: 0},
        uIntensity: {value: 0},
        uColorA: {value: new THREE.Color(0x10b981)},
        uColorB: {value: new THREE.Color(0x2dd4bf)},
        uColorC: {value: new THREE.Color(0x86efac)},
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float wave = sin(uv.x * 18.8495 + uTime * 0.65) * 1.4
                     + cos(uv.x * 12.566 - uTime * 0.42) * 1.1;
          pos.x += normalize(pos.xz).x * wave * uv.y;
          pos.z += normalize(pos.xz).y * wave * uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        varying vec2 vUv;
        void main() {
          float ribbon1 = 0.5 + 0.5 * sin(vUv.x * 31.4159 + uTime * 0.8 + sin(vUv.y * 5.0 - uTime * 0.5));
          float ribbon2 = 0.5 + 0.5 * cos(vUv.x * 18.8495 - uTime * 0.55 + vUv.y * 3.5);
          float streaks = pow(ribbon1 * 0.65 + ribbon2 * 0.45, 2.2);
          float vertFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
          vec3 col = mix(uColorA, uColorB, vUv.y);
          col = mix(col, uColorC, pow(ribbon1, 3.0) * 0.55);
          float alpha = streaks * vertFade * uIntensity * 0.72;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.auroraMesh = new THREE.Mesh(auroraGeo, this.auroraMat);
    this.auroraMesh.position.set(0, 15.5, -2.0);
    this.auroraMesh.visible = false;
    this.auroraMesh.xb = {pointerEvents: 'none'};
    this.skyGroup.add(this.auroraMesh);
    this.disposables.push(auroraGeo, this.auroraMat);
  }

  /** Smoothly dials the overhead Emerald Forest Aurora intensity (0 to 1) from Green G-Harps. */
  setAuroraLevel(level: number) {
    this.targetAurora = THREE.MathUtils.clamp(level, 0, 1);
  }

  /** Smoothly dials the Golden Sunburst lighting warmth (0 to 1) from Yellow Y-Harps. */
  setSunburstLevel(level: number) {
    this.targetSunburst = THREE.MathUtils.clamp(level, 0, 1);
  }

  /** Smoothly dials the 600-Year Hill/Brewster/Briewer Kinship Loop sky filaments (0 to 1). */
  setKinshipLoopBoost(level: number) {
    this.targetKinshipBoost = THREE.MathUtils.clamp(level, 0, 1);
  }

  setSkyVisible(visible: boolean) {
    this.skyGroup.visible = visible;
    xb.core.scene.fog = visible ? new THREE.FogExp2(0x111d24, 0.026) : null;
  }

  private buildTerrainAndPaths() {
    // Contoured forest ground mesh extending well beyond the 13.8m Grand Forest Circle
    const terrainGeo = new THREE.PlaneGeometry(116, 116, 84, 84);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      posAttr.setY(i, groundHeightAt(x, z));
    }
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.mossFloor,
      roughness: 0.94,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    terrain.xb = {pointerEvents: 'none'};
    this.add(terrain);
    this.disposables.push(terrainGeo, terrainMat);

    // Central carved stone compass ring around the Eye of Providence Sanctuary
    const ringMat = new THREE.MeshStandardMaterial({
      map: this.textures.stonePlinth,
      color: 0x9aa4ac,
      roughness: 0.78,
      metalness: 0.08,
    });
    const goldInlayMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84e,
      roughness: 0.28,
      metalness: 0.88,
      emissive: 0x3b2706,
      emissiveIntensity: 0.45,
    });
    this.disposables.push(ringMat, goldInlayMat);

    const centralPlazaGeo = new THREE.CylinderGeometry(2.65, 2.85, 0.06, 48);
    const centralPlaza = new THREE.Mesh(centralPlazaGeo, ringMat);
    centralPlaza.position.set(CIRCLE_CENTER_X, 0.03, CIRCLE_CENTER_Z);
    centralPlaza.receiveShadow = true;
    centralPlaza.xb = {pointerEvents: 'none'};
    this.add(centralPlaza);
    this.disposables.push(centralPlazaGeo);

    // Golden brass compass inlay ring (offset >= 0.02m above plaza to prevent Z-fighting)
    const compassRingGeo = new THREE.TorusGeometry(2.45, 0.025, 10, 64);
    compassRingGeo.rotateX(Math.PI / 2);
    const compassRing = new THREE.Mesh(compassRingGeo, goldInlayMat);
    compassRing.position.set(CIRCLE_CENTER_X, 0.075, CIRCLE_CENTER_Z);
    compassRing.xb = {pointerEvents: 'none'};
    this.add(compassRing);
    this.disposables.push(compassRingGeo);

    // Stepping stone pathways: circular ring path + radial spokes to all 10 Epoch Booths & Newport Arch
    const slabGeo = new THREE.CylinderGeometry(0.36, 0.41, 0.05, 8);
    this.disposables.push(slabGeo);

    const sanctuaryCenter = new THREE.Vector3(
      CIRCLE_CENTER_X,
      0,
      CIRCLE_CENTER_Z
    );

    // Circular promenade ring connecting all 10 booths in clockwise order
    const ringPathRadius = BOOTH_CIRCLE_RADIUS - 1.85;
    const ringStoneCount = 40;
    for (let i = 0; i < ringStoneCount; i++) {
      const a = (i / ringStoneCount) * Math.PI * 2;
      const px = CIRCLE_CENTER_X + Math.sin(a) * ringPathRadius;
      const pz = CIRCLE_CENTER_Z - Math.cos(a) * ringPathRadius;
      const slab = new THREE.Mesh(slabGeo, ringMat);
      slab.position.set(px, 0.026, pz);
      slab.rotation.y = a + i * 0.25;
      slab.scale.set(0.95 + (i % 2) * 0.14, 1, 0.82);
      slab.receiveShadow = true;
      slab.xb = {pointerEvents: 'none'};
      this.add(slab);
    }

    // Radial spokes from central Sanctuary to each of the 10 Epoch Booths
    for (const booth of GENERATIONAL_BOOTHS) {
      const target = new THREE.Vector3(
        booth.worldPosition[0],
        0,
        booth.worldPosition[2]
      );
      const steps = 6;
      for (let s = 2; s < steps; s++) {
        const frac = s / steps;
        const px = THREE.MathUtils.lerp(sanctuaryCenter.x, target.x, frac);
        const pz = THREE.MathUtils.lerp(sanctuaryCenter.z, target.z, frac);
        const slab = new THREE.Mesh(slabGeo, ringMat);
        slab.position.set(px, 0.028, pz);
        slab.rotation.y = s * 0.7;
        slab.scale.set(0.92 + (s % 2) * 0.12, 1, 0.82);
        slab.receiveShadow = true;
        slab.xb = {pointerEvents: 'none'};
        this.add(slab);
      }
    }

    // Stepping stones from Sanctuary to the Newport Tower Solstice Alignment Arch
    const newportTarget = new THREE.Vector3(4.35, 0, 0.25);
    for (let s = 2; s <= 4; s++) {
      const frac = s / 5;
      const px = THREE.MathUtils.lerp(sanctuaryCenter.x, newportTarget.x, frac);
      const pz = THREE.MathUtils.lerp(sanctuaryCenter.z, newportTarget.z, frac);
      const slab = new THREE.Mesh(slabGeo, ringMat);
      slab.position.set(px, 0.029, pz);
      slab.rotation.y = s * 0.9;
      slab.scale.set(1.05, 1, 0.88);
      slab.receiveShadow = true;
      slab.xb = {pointerEvents: 'none'};
      this.add(slab);
    }
  }

  /**
   * Builds the overhead luminous emerald-gold filaments representing the 600-Year
   * Hill / Brewster / Briewer Closed Kinship Loop (Discussion #56 & #57) linking:
   * Epoch III (1228 Kideleg) -> Epoch VI (1666 Prous & Hill) ->
   * Epoch VII (1795 Sprouse & Appleton) -> Epoch IX (1880 Census Squire Hill) -> Epoch III.
   */
  private buildKinshipLoopArcs() {
    const loopIds = ['epoch-03', 'epoch-06', 'epoch-07', 'epoch-09'];
    const nodes = loopIds
      .map((id) => GENERATIONAL_BOOTHS.find((b) => b.id === id))
      .filter((b): b is NonNullable<typeof b> => Boolean(b));
    if (nodes.length < 2) return;

    this.kinshipArcMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(this.kinshipArcMat);

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const b = nodes[(i + 1) % nodes.length];
      const start = new THREE.Vector3(
        a.worldPosition[0],
        3.55,
        a.worldPosition[2]
      );
      const end = new THREE.Vector3(
        b.worldPosition[0],
        3.55,
        b.worldPosition[2]
      );
      const mid = start.clone().add(end).multiplyScalar(0.5);
      // Pull midpoint slightly inward toward the Sanctuary apex and arch high overhead
      mid.x = THREE.MathUtils.lerp(mid.x, CIRCLE_CENTER_X, 0.25);
      mid.z = THREE.MathUtils.lerp(mid.z, CIRCLE_CENTER_Z, 0.25);
      mid.y = 6.45 + (i % 2) * 0.55;

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.026, 6, false);
      const arcMesh = new THREE.Mesh(tubeGeo, this.kinshipArcMat);
      arcMesh.name = `Kinship Loop Arc ${a.id} to ${b.id}`;
      arcMesh.xb = {pointerEvents: 'none'};
      this.add(arcMesh);
      this.disposables.push(tubeGeo);
    }
  }

  /**
   * Populates the surrounding woodland with 161 multi-part procedural pines & oaks
   * via InstancedMesh strictly outside the 13.8m Grand Forest Circle & Harp shrines.
   */
  private buildInstancedForest() {
    const pineCount = 115;
    const oakCount = 46;

    // Multi-tier conifer pine geometries (trunk + 3 distinct needle tiers)
    const pineTrunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 2.4, 8);
    pineTrunkGeo.translate(0, 1.2, 0);
    const tier1Geo = new THREE.ConeGeometry(1.55, 2.8, 9);
    tier1Geo.translate(0, 3.0, 0);
    const tier2Geo = new THREE.ConeGeometry(1.18, 2.5, 9);
    tier2Geo.translate(0, 4.7, 0);
    const tier3Geo = new THREE.ConeGeometry(0.76, 2.1, 9);
    tier3Geo.translate(0, 6.2, 0);

    const trunkMat = new THREE.MeshStandardMaterial({
      map: this.textures.cedarBark,
      color: 0x6b4c38,
      roughness: 0.92,
      metalness: 0.02,
    });
    const pineNeedleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
    });

    const trunks = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, pineCount);
    const tier1 = new THREE.InstancedMesh(tier1Geo, pineNeedleMat, pineCount);
    const tier2 = new THREE.InstancedMesh(tier2Geo, pineNeedleMat, pineCount);
    const tier3 = new THREE.InstancedMesh(tier3Geo, pineNeedleMat, pineCount);

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const pinePalette = [0x1c4532, 0x22543d, 0x1a3d2f, 0x2a5c3f, 0x17362b];

    for (let i = 0; i < pineCount; i++) {
      // Deterministic golden-angle spiral distribution outside the 13.8m clearing & Harp shrines
      const angle = i * 2.3999632 + 0.3;
      const radius = 14.8 + Math.sqrt(i / pineCount) * 26.0;
      const x = CIRCLE_CENTER_X + Math.cos(angle) * radius;
      const z = CIRCLE_CENTER_Z + Math.sin(angle) * radius;
      const y = groundHeightAt(x, z) - 0.12;
      const scale = 0.82 + ((i * 37) % 100) / 140;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, (i * 1.13) % (Math.PI * 2), 0);
      dummy.scale.set(scale, scale * (0.92 + (i % 5) * 0.06), scale);
      dummy.updateMatrix();

      trunks.setMatrixAt(i, dummy.matrix);
      tier1.setMatrixAt(i, dummy.matrix);
      tier2.setMatrixAt(i, dummy.matrix);
      tier3.setMatrixAt(i, dummy.matrix);

      tint.setHex(pinePalette[i % pinePalette.length]);
      tier1.setColorAt(i, tint);
      tint.offsetHSL(0.006, 0.02, 0.025);
      tier2.setColorAt(i, tint);
      tint.offsetHSL(0.008, 0.03, 0.035);
      tier3.setColorAt(i, tint);
    }

    for (const mesh of [trunks, tier1, tier2, tier3]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.xb = {pointerEvents: 'none'};
      this.add(mesh);
    }

    // Broad-canopy ancient oaks nestled along the outer woodland edge
    const oakTrunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 2.8, 9);
    oakTrunkGeo.translate(0, 1.4, 0);
    const oakCrownA = new THREE.DodecahedronGeometry(1.65, 1);
    oakCrownA.translate(0, 3.6, 0);
    const oakCrownB = new THREE.DodecahedronGeometry(1.18, 1);
    oakCrownB.translate(0.95, 3.15, 0.35);

    const oakMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.02,
      flatShading: true,
    });

    const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, oakCount);
    const oakCanopyA = new THREE.InstancedMesh(oakCrownA, oakMat, oakCount);
    const oakCanopyB = new THREE.InstancedMesh(oakCrownB, oakMat, oakCount);
    const oakColors = [0x2d5a34, 0x3a6b35, 0x4b7438, 0x2b4d30, 0x627337];

    for (let i = 0; i < oakCount; i++) {
      const angle = (i / oakCount) * Math.PI * 2 + 0.18;
      const radius = 15.8 + ((i * 19) % 10) * 1.45;
      const x = CIRCLE_CENTER_X + Math.cos(angle) * radius;
      const z = CIRCLE_CENTER_Z + Math.sin(angle) * radius;
      const y = groundHeightAt(x, z) - 0.1;
      const s = 0.88 + ((i * 23) % 10) * 0.045;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, angle * 1.7, 0);
      dummy.scale.set(s, s * 1.04, s);
      dummy.updateMatrix();

      oakTrunks.setMatrixAt(i, dummy.matrix);
      oakCanopyA.setMatrixAt(i, dummy.matrix);
      oakCanopyB.setMatrixAt(i, dummy.matrix);

      tint.setHex(oakColors[i % oakColors.length]);
      oakCanopyA.setColorAt(i, tint);
      tint.offsetHSL(-0.01, 0.04, 0.03);
      oakCanopyB.setColorAt(i, tint);
    }

    for (const mesh of [oakTrunks, oakCanopyA, oakCanopyB]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      mesh.xb = {pointerEvents: 'none'};
      this.add(mesh);
    }

    this.disposables.push(
      pineTrunkGeo,
      tier1Geo,
      tier2Geo,
      tier3Geo,
      trunkMat,
      pineNeedleMat,
      oakTrunkGeo,
      oakCrownA,
      oakCrownB,
      oakMat
    );
  }

  private buildMossyBoulders() {
    const count = 32;
    const boulderGeo = new THREE.DodecahedronGeometry(0.65, 1);
    const boulderMat = new THREE.MeshStandardMaterial({
      map: this.textures.stonePlinth,
      color: 0x6d7d74,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: true,
    });

    const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.4;
      const r = 14.1 + ((i * 17) % 10) * 0.85;
      const x = CIRCLE_CENTER_X + Math.cos(angle) * r;
      const z = CIRCLE_CENTER_Z + Math.sin(angle) * r;
      const y = groundHeightAt(x, z) + 0.12;

      dummy.position.set(x, y, z);
      dummy.rotation.set(i * 0.5, i * 1.1, i * 0.3);
      const sx = 0.8 + (i % 4) * 0.35;
      const sy = 0.45 + (i % 3) * 0.22;
      const sz = 0.75 + ((i + 2) % 4) * 0.3;
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      boulders.setMatrixAt(i, dummy.matrix);
    }

    boulders.instanceMatrix.needsUpdate = true;
    boulders.computeBoundingSphere();
    boulders.receiveShadow = true;
    boulders.xb = {pointerEvents: 'none'};
    this.add(boulders);
    this.disposables.push(boulderGeo, boulderMat);
  }

  private buildFireflies() {
    const count = 240;
    const positions = new Float32Array(count * 3);
    const basePositions = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.0 + Math.random() * 14.5;
      const x = CIRCLE_CENTER_X + Math.cos(angle) * radius;
      const z = CIRCLE_CENTER_Z + Math.sin(angle) * radius;
      const y = 0.45 + Math.random() * 4.6;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      basePositions[i * 3] = x;
      basePositions[i * 3 + 1] = y;
      basePositions[i * 3 + 2] = z;

      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      map: this.textures.particleGlow,
      color: 0xffe484,
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.fireflyPoints = new THREE.Points(geo, mat);
    this.fireflyPoints.frustumCulled = false;
    this.fireflyPoints.xb = {pointerEvents: 'none'};
    this.fireflyBasePositions = basePositions;
    this.fireflyPhases = phases;

    this.add(this.fireflyPoints);
    this.disposables.push(geo, mat);
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.elapsed += dt;

    // Smoothly damp overhead Emerald Forest Aurora intensity (driven by Green G-Harps)
    this.currentAurora = THREE.MathUtils.damp(
      this.currentAurora,
      this.targetAurora,
      1.8,
      dt
    );
    if (this.auroraMesh && this.auroraMat) {
      this.auroraMesh.visible = this.currentAurora > 0.01;
      if (this.auroraMesh.visible) {
        this.auroraMat.uniforms.uTime.value = this.elapsed;
        this.auroraMat.uniforms.uIntensity.value = this.currentAurora;
      }
    }

    // Smoothly warm Sanctuary & sunlight intensity (driven by Yellow Y-Harps)
    this.currentSunburst = THREE.MathUtils.damp(
      this.currentSunburst,
      this.targetSunburst,
      1.8,
      dt
    );
    if (this.sanctuaryLight) {
      this.sanctuaryLight.intensity = 2.2 + this.currentSunburst * 2.8;
    }
    if (this.sunLight) {
      this.sunLight.intensity = 2.35 + this.currentSunburst * 0.95;
    }

    // Smoothly brighten the 600-Year Kinship Loop sky filaments
    this.currentKinshipBoost = THREE.MathUtils.damp(
      this.currentKinshipBoost,
      this.targetKinshipBoost,
      2.0,
      dt
    );
    if (this.kinshipArcMat) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 2.1);
      this.kinshipArcMat.opacity =
        0.14 +
        pulse * 0.06 +
        this.currentKinshipBoost * (0.56 + pulse * 0.16);
    }

    if (
      this.fireflyPoints &&
      this.fireflyBasePositions &&
      this.fireflyPhases
    ) {
      const attr = this.fireflyPoints.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      const count = attr.count;
      for (let i = 0; i < count; i++) {
        const phase = this.fireflyPhases[i];
        const bx = this.fireflyBasePositions[i * 3];
        const by = this.fireflyBasePositions[i * 3 + 1];
        const bz = this.fireflyBasePositions[i * 3 + 2];

        attr.setXYZ(
          i,
          bx + Math.sin(this.elapsed * 0.45 + phase) * 0.35,
          by + Math.sin(this.elapsed * 0.72 + phase * 1.3) * 0.25,
          bz + Math.cos(this.elapsed * 0.38 + phase) * 0.35
        );
      }
      attr.needsUpdate = true;
    }
  }

  dispose() {
    if (this.envTexture) {
      this.envTexture.dispose();
      this.envTexture = null;
    }
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
  }
}
