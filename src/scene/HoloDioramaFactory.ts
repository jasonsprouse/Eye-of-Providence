import * as THREE from 'three';

import type {HoloSceneId} from '../types.ts';
import {createHologramMaterial} from './HoloShaderUtils.ts';

export interface BuiltHoloDiorama {
  id: HoloSceneId;
  group: THREE.Group;
  holoMaterials: THREE.ShaderMaterial[];
  animate: (dt: number, elapsed: number, speakingBoost: number) => void;
  disposables: Array<{dispose: () => void}>;
}

/**
 * Builds one of seven real-time animated multi-part 3D holographic dioramas
 * adapted directly from the chapters of Jason Sprouse's "Eye of Providence".
 */
export function buildHoloDiorama(
  id: HoloSceneId,
  accentColor: number
): BuiltHoloDiorama {
  const group = new THREE.Group();
  group.name = `HoloDiorama:${id}`;
  group.xb = {pointerEvents: 'none'};

  const disposables: Array<{dispose: () => void}> = [];
  const holoMaterials: THREE.ShaderMaterial[] = [];

  const primaryMat = createHologramMaterial(accentColor, 0xfff3c4, 0.82);
  const goldMat = createHologramMaterial(0xf59e0b, 0xfef3c7, 0.88);
  const cyanMat = createHologramMaterial(0x38bdf8, 0xe0f2fe, 0.72);
  holoMaterials.push(primaryMat, goldMat, cyanMat);
  disposables.push(primaryMat, goldMat, cyanMat);

  const wireMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(wireMat);

  // Common orbiting telemetry base ring shared by all dioramas
  const baseRingGeo = new THREE.TorusGeometry(0.42, 0.008, 10, 48);
  baseRingGeo.rotateX(Math.PI / 2);
  const baseRing = new THREE.Mesh(baseRingGeo, goldMat);
  baseRing.position.y = -0.22;
  baseRing.xb = {pointerEvents: 'none'};
  group.add(baseRing);
  disposables.push(baseRingGeo);

  const tickRingGeo = new THREE.TorusGeometry(0.36, 0.004, 8, 36);
  tickRingGeo.rotateX(Math.PI / 2);
  const tickRing = new THREE.Mesh(tickRingGeo, cyanMat);
  tickRing.position.y = -0.2;
  tickRing.xb = {pointerEvents: 'none'};
  group.add(tickRing);
  disposables.push(tickRingGeo);

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos?: [number, number, number],
    rot?: [number, number, number]
  ): THREE.Mesh => {
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.xb = {pointerEvents: 'none'};
    parent.add(mesh);
    return mesh;
  };

  let customAnimate: (dt: number, elapsed: number, boost: number) => void =
    () => {};

  if (id === 'holo-byzantine-keep') {
    // Ch. 0–1: Constantinople Dome + Varangian Longship + Colchester Norman Keep
    const dioramaCore = new THREE.Group();
    group.add(dioramaCore);

    // Left: Constantinople Imperial Dome
    const domeBase = addMesh(
      dioramaCore,
      new THREE.CylinderGeometry(0.13, 0.15, 0.14, 16),
      cyanMat,
      [-0.22, -0.09, 0.04]
    );
    addMesh(
      domeBase,
      new THREE.SphereGeometry(0.13, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      goldMat,
      [0, 0.07, 0]
    );
    addMesh(
      domeBase,
      new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8),
      goldMat,
      [0, 0.22, 0]
    );

    // Right: Colchester Norman Stone Keep with 4 corner turrets
    const keepGroup = new THREE.Group();
    keepGroup.position.set(0.2, -0.06, -0.02);
    dioramaCore.add(keepGroup);
    addMesh(keepGroup, new THREE.BoxGeometry(0.22, 0.22, 0.18), primaryMat);
    addMesh(keepGroup, new THREE.BoxGeometry(0.225, 0.225, 0.185), wireMat);
    for (const [tx, tz] of [
      [-0.1, -0.08],
      [0.1, -0.08],
      [-0.1, 0.08],
      [0.1, 0.08],
    ]) {
      addMesh(
        keepGroup,
        new THREE.BoxGeometry(0.055, 0.27, 0.055),
        primaryMat,
        [tx, 0.025, tz]
      );
    }

    // Center: Varangian Longship riding a maritime arc
    const shipGroup = new THREE.Group();
    shipGroup.position.set(-0.02, 0.08, 0.16);
    dioramaCore.add(shipGroup);
    const hullGeo = new THREE.CylinderGeometry(0.025, 0.05, 0.24, 10);
    hullGeo.rotateZ(Math.PI / 2);
    addMesh(shipGroup, hullGeo, goldMat);
    addMesh(
      shipGroup,
      new THREE.CylinderGeometry(0.007, 0.007, 0.18, 8),
      goldMat,
      [0, 0.09, 0]
    );
    addMesh(
      shipGroup,
      new THREE.PlaneGeometry(0.11, 0.12),
      primaryMat,
      [0, 0.11, 0.015]
    );

    // Luminous bridge arc from Constantinople to Colchester
    const arcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.08, 0.04),
      new THREE.Vector3(-0.01, 0.28, 0.02),
      new THREE.Vector3(0.2, 0.1, -0.02),
    ]);
    addMesh(
      dioramaCore,
      new THREE.TubeGeometry(arcCurve, 24, 0.008, 8, false),
      goldMat
    );

    customAnimate = (dt, elapsed, boost) => {
      dioramaCore.rotation.y += dt * (0.34 + boost * 0.25);
      shipGroup.position.y = 0.08 + Math.sin(elapsed * 2.4) * 0.022;
      shipGroup.rotation.z = Math.sin(elapsed * 1.9) * 0.08;
    };
  } else if (id === 'holo-templar-gisors') {
    // Ch. 2: Octagonal Gisors Templar Fortress + Orbiting Ledger Rings + Cross-Channel Arc
    const core = new THREE.Group();
    group.add(core);

    // Octagonal Keep
    addMesh(
      core,
      new THREE.CylinderGeometry(0.14, 0.17, 0.26, 8),
      primaryMat,
      [0, -0.03, 0]
    );
    addMesh(
      core,
      new THREE.CylinderGeometry(0.145, 0.175, 0.265, 8),
      wireMat,
      [0, -0.03, 0]
    );
    addMesh(
      core,
      new THREE.CylinderGeometry(0.25, 0.27, 0.08, 8),
      cyanMat,
      [0, -0.14, 0]
    );
    // Templar spire & cross finial
    addMesh(
      core,
      new THREE.ConeGeometry(0.12, 0.14, 8),
      goldMat,
      [0, 0.17, 0]
    );
    addMesh(core, new THREE.BoxGeometry(0.018, 0.12, 0.018), goldMat, [
      0, 0.28, 0,
    ]);
    addMesh(core, new THREE.BoxGeometry(0.09, 0.018, 0.018), goldMat, [
      0, 0.29, 0,
    ]);

    // Orbiting Clearinghouse rings
    const ringA = addMesh(
      core,
      new THREE.TorusGeometry(0.31, 0.01, 10, 48),
      goldMat,
      [0, 0.04, 0],
      [Math.PI * 0.34, 0, 0]
    );
    const ringB = addMesh(
      core,
      new THREE.TorusGeometry(0.34, 0.008, 10, 48),
      cyanMat,
      [0, 0.04, 0],
      [-Math.PI * 0.28, Math.PI * 0.2, 0]
    );

    customAnimate = (dt, _elapsed, boost) => {
      core.rotation.y += dt * (0.3 + boost * 0.22);
      ringA.rotation.z += dt * 0.9;
      ringB.rotation.z -= dt * 0.72;
    };
  } else if (id === 'holo-atlantic-spheres') {
    // Ch. 3–4: Rotating Armillary Astrolabe + 5 Imperial Charter Beacons + Printing Press Core
    const astrolabe = new THREE.Group();
    astrolabe.position.y = 0.04;
    group.add(astrolabe);

    const outerRing = addMesh(
      astrolabe,
      new THREE.TorusGeometry(0.3, 0.012, 12, 48),
      goldMat
    );
    const midRing = addMesh(
      astrolabe,
      new THREE.TorusGeometry(0.24, 0.01, 12, 48),
      primaryMat,
      undefined,
      [Math.PI * 0.38, 0.4, 0]
    );
    const innerRing = addMesh(
      astrolabe,
      new THREE.TorusGeometry(0.18, 0.008, 10, 40),
      cyanMat,
      undefined,
      [Math.PI * 0.5, 0, 0]
    );

    // Central Atlantic globe wireframe
    addMesh(astrolabe, new THREE.SphereGeometry(0.11, 16, 12), primaryMat);
    addMesh(astrolabe, new THREE.SphereGeometry(0.115, 14, 10), wireMat);

    // 5 Imperial Sphere beacon octahedrons orbiting the equator
    const beaconsGroup = new THREE.Group();
    astrolabe.add(beaconsGroup);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      addMesh(
        beaconsGroup,
        new THREE.OctahedronGeometry(0.032, 0),
        i % 2 === 0 ? goldMat : cyanMat,
        [Math.cos(a) * 0.35, Math.sin(a * 2) * 0.04, Math.sin(a) * 0.35]
      );
    }

    customAnimate = (dt, _elapsed, boost) => {
      outerRing.rotation.y += dt * (0.4 + boost * 0.3);
      midRing.rotation.x += dt * 0.55;
      midRing.rotation.y -= dt * 0.35;
      innerRing.rotation.z += dt * 0.7;
      beaconsGroup.rotation.y -= dt * 0.45;
    };
  } else if (id === 'holo-chesapeake-patent') {
    // Ch. 5: Tidewater Survey Meridian Grid + Tilghman Compass + Maryland Palatinate Seal
    const core = new THREE.Group();
    group.add(core);

    // Elevated survey grid table
    const gridGeo = new THREE.PlaneGeometry(0.54, 0.42, 8, 6);
    gridGeo.rotateX(-Math.PI / 2);
    addMesh(core, gridGeo, wireMat, [0, -0.08, 0]);
    addMesh(core, new THREE.BoxGeometry(0.54, 0.014, 0.42), cyanMat, [
      0, -0.09, 0,
    ]);

    // Glowing Choptank River winding ribbon
    const riverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, -0.06, 0.14),
      new THREE.Vector3(-0.08, -0.06, 0.02),
      new THREE.Vector3(0.06, -0.06, -0.04),
      new THREE.Vector3(0.22, -0.06, -0.14),
    ]);
    addMesh(
      core,
      new THREE.TubeGeometry(riverCurve, 22, 0.015, 8, false),
      goldMat
    );

    // 4 Corner survey boundary cairns + floating Palatinate Seal ring
    for (const [cx, cz] of [
      [-0.22, -0.16],
      [0.22, -0.16],
      [-0.22, 0.16],
      [0.22, 0.16],
    ]) {
      addMesh(
        core,
        new THREE.ConeGeometry(0.026, 0.09, 4),
        primaryMat,
        [cx, -0.02, cz]
      );
    }

    const sealGroup = new THREE.Group();
    sealGroup.position.set(0, 0.14, 0);
    core.add(sealGroup);
    addMesh(
      sealGroup,
      new THREE.TorusGeometry(0.14, 0.014, 12, 36),
      goldMat
    );
    addMesh(
      sealGroup,
      new THREE.OctahedronGeometry(0.075, 1),
      primaryMat
    );

    customAnimate = (dt, elapsed, boost) => {
      core.rotation.y += dt * (0.28 + boost * 0.2);
      sealGroup.rotation.y -= dt * 0.85;
      sealGroup.position.y = 0.14 + Math.sin(elapsed * 2.2) * 0.028;
    };
  } else if (id === 'holo-venus-transit') {
    // Ch. 6: Miniature Octagonal Newport Tower + Solar Orb + Orbiting Venus Transit Disk + Sextant Arc
    const core = new THREE.Group();
    group.add(core);

    // Mini Newport Tower (8 columns + circular drum + arched aperture)
    const tower = new THREE.Group();
    tower.position.set(-0.18, -0.14, 0.04);
    core.add(tower);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addMesh(
        tower,
        new THREE.CylinderGeometry(0.012, 0.014, 0.11, 8),
        primaryMat,
        [Math.cos(a) * 0.085, 0.055, Math.sin(a) * 0.085]
      );
    }
    addMesh(
      tower,
      new THREE.CylinderGeometry(0.095, 0.095, 0.14, 16, 1, true),
      primaryMat,
      [0, 0.17, 0]
    );
    addMesh(
      tower,
      new THREE.TorusGeometry(0.095, 0.01, 8, 24),
      goldMat,
      [0, 0.24, 0],
      [Math.PI / 2, 0, 0]
    );

    // Luminous Solar Disk on right
    const sun = addMesh(
      core,
      new THREE.SphereGeometry(0.15, 22, 16),
      goldMat,
      [0.16, 0.09, -0.04]
    );

    // Orbiting Venus transit planetoid + orbital ring
    const venusOrbit = new THREE.Group();
    venusOrbit.position.copy(sun.position);
    core.add(venusOrbit);
    addMesh(
      venusOrbit,
      new THREE.TorusGeometry(0.22, 0.006, 8, 40),
      cyanMat,
      undefined,
      [Math.PI * 0.42, 0.22, 0]
    );
    const venusDot = addMesh(
      venusOrbit,
      new THREE.SphereGeometry(0.032, 14, 12),
      primaryMat,
      [0.22, 0, 0]
    );

    // Sightline beam from Sun through Newport Tower aperture
    const sightCurve = new THREE.LineCurve3(
      new THREE.Vector3(0.16, 0.09, -0.04),
      new THREE.Vector3(-0.18, 0.02, 0.04)
    );
    addMesh(
      core,
      new THREE.TubeGeometry(sightCurve, 8, 0.008, 6, false),
      goldMat
    );

    customAnimate = (dt, elapsed, boost) => {
      core.rotation.y += dt * (0.26 + boost * 0.2);
      const vAngle = elapsed * 1.15;
      venusDot.position.set(
        Math.cos(vAngle) * 0.22,
        Math.sin(vAngle) * 0.06,
        Math.sin(vAngle) * 0.22
      );
    };
  } else if (id === 'holo-great-seal') {
    // Ch. 7: Stepped Floating Pyramid + Radiant Eye of Providence Capstone + Nine Sisters Ring
    const core = new THREE.Group();
    group.add(core);

    // Truncated 4-sided pyramid base
    addMesh(
      core,
      new THREE.CylinderGeometry(0.09, 0.26, 0.24, 4),
      primaryMat,
      [0, -0.08, 0],
      [0, Math.PI / 4, 0]
    );
    addMesh(
      core,
      new THREE.CylinderGeometry(0.093, 0.265, 0.244, 4),
      wireMat,
      [0, -0.08, 0],
      [0, Math.PI / 4, 0]
    );

    // Levitating Radiant Capstone & Eye of Providence
    const capstone = new THREE.Group();
    capstone.position.y = 0.14;
    core.add(capstone);
    addMesh(
      capstone,
      new THREE.ConeGeometry(0.095, 0.14, 4),
      goldMat,
      [0, 0, 0],
      [0, Math.PI / 4, 0]
    );
    addMesh(capstone, new THREE.SphereGeometry(0.036, 16, 12), cyanMat, [
      0, -0.01, 0,
    ]);
    const eyeRing = addMesh(
      capstone,
      new THREE.TorusGeometry(0.14, 0.009, 10, 36),
      goldMat
    );

    // Nine Sisters constellation stars orbiting
    const starsRing = new THREE.Group();
    starsRing.position.y = 0.05;
    core.add(starsRing);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      addMesh(
        starsRing,
        new THREE.OctahedronGeometry(0.022, 0),
        goldMat,
        [Math.cos(a) * 0.34, Math.sin(a * 3) * 0.04, Math.sin(a) * 0.34]
      );
    }

    customAnimate = (dt, elapsed, boost) => {
      core.rotation.y += dt * (0.32 + boost * 0.25);
      capstone.position.y = 0.15 + Math.sin(elapsed * 2.3) * 0.026;
      eyeRing.rotation.z += dt * 0.8;
      starsRing.rotation.y -= dt * 0.52;
    };
  } else {
    // Ch. 8–10: Ohio Company, Patent Gears (#6179) & Transcontinental Rail-Port Vector
    const core = new THREE.Group();
    group.add(core);

    // Two interlocking rotating patent gears
    const buildGear = (
      radius: number,
      teeth: number,
      mat: THREE.Material,
      pos: [number, number, number]
    ) => {
      const g = new THREE.Group();
      g.position.set(pos[0], pos[1], pos[2]);
      addMesh(g, new THREE.TorusGeometry(radius, 0.018, 10, 28), mat);
      addMesh(g, new THREE.TorusGeometry(radius * 0.42, 0.01, 8, 20), cyanMat);
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        addMesh(
          g,
          new THREE.BoxGeometry(0.024, 0.036, 0.022),
          mat,
          [Math.cos(a) * (radius + 0.02), Math.sin(a) * (radius + 0.02), 0],
          [0, 0, a]
        );
      }
      core.add(g);
      return g;
    };

    const gearA = buildGear(0.13, 10, goldMat, [-0.11, 0.08, 0]);
    const gearB = buildGear(0.095, 8, primaryMat, [0.13, 0.02, 0.02]);

    // Transcontinental Rail-Port Meridian spanning East -> Midwest -> Pacific pylons
    for (const [px, h] of [
      [-0.3, 0.1],
      [-0.08, 0.14],
      [0.12, 0.12],
      [0.3, 0.16],
    ]) {
      addMesh(
        core,
        new THREE.CylinderGeometry(0.012, 0.02, h, 8),
        cyanMat,
        [px, -0.18 + h * 0.5, 0.12]
      );
    }
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.3, -0.08, 0.12),
      new THREE.Vector3(-0.08, -0.03, 0.12),
      new THREE.Vector3(0.12, -0.06, 0.12),
      new THREE.Vector3(0.3, -0.02, 0.12),
    ]);
    addMesh(
      core,
      new THREE.TubeGeometry(railCurve, 24, 0.009, 8, false),
      goldMat
    );

    customAnimate = (dt, _elapsed, boost) => {
      core.rotation.y += dt * (0.28 + boost * 0.22);
      gearA.rotation.z += dt * (1.1 + boost * 0.8);
      gearB.rotation.z -= dt * (1.45 + boost * 1.0);
    };
  }

  return {
    id,
    group,
    holoMaterials,
    animate: (dt: number, elapsed: number, speakingBoost: number) => {
      baseRing.rotation.z += dt * 0.35;
      tickRing.rotation.z -= dt * 0.55;
      for (const mat of holoMaterials) {
        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uPulse.value = speakingBoost;
      }
      customAnimate(dt, elapsed, speakingBoost);
    },
    disposables,
  };
}
