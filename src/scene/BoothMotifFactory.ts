import * as THREE from 'three';

import type {BoothMotifType} from '../types.ts';

export interface BuiltBoothMotif {
  group: THREE.Group;
  disposables: Array<{dispose: () => void}>;
}

/**
 * Constructs a distinctive 3-to-7 part procedural 3D guild or celestial emblem
 * crowning each of the ten Epoch pavilions (grounded in Discussions #56 & #57).
 */
export function createBoothMotif(
  type: BoothMotifType,
  accentColor: number
): BuiltBoothMotif {
  const group = new THREE.Group();
  const disposables: Array<{dispose: () => void}> = [];

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf4c864,
    roughness: 0.22,
    metalness: 0.9,
    emissive: 0x4b3105,
    emissiveIntensity: 0.35,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.78,
    metalness: 0.12,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.05,
    roughness: 0.2,
    metalness: 0.45,
  });
  disposables.push(brassMat, stoneMat, glowMat);

  if (type === 'keep') {
    // Epoch I: Crenellated Norman Stone Keep (Colchester Castle 1087)
    const bodyGeo = new THREE.BoxGeometry(0.28, 0.24, 0.22);
    const body = new THREE.Mesh(bodyGeo, stoneMat);
    group.add(body);
    const merlonGeo = new THREE.BoxGeometry(0.065, 0.065, 0.065);
    for (const mx of [-0.11, 0, 0.11]) {
      for (const mz of [-0.08, 0.08]) {
        const m = new THREE.Mesh(merlonGeo, stoneMat);
        m.position.set(mx, 0.15, mz);
        group.add(m);
      }
    }
    const archGeo = new THREE.TorusGeometry(0.065, 0.014, 6, 16, Math.PI);
    const arch = new THREE.Mesh(archGeo, brassMat);
    arch.position.set(0, -0.04, 0.115);
    group.add(arch);
    disposables.push(bodyGeo, merlonGeo, archGeo);
  } else if (type === 'templar') {
    // Epoch II: Templar Cross & Cross-Channel Compass Ring (Gisors 1160)
    const ringGeo = new THREE.TorusGeometry(0.19, 0.016, 8, 32);
    group.add(new THREE.Mesh(ringGeo, brassMat));
    const barVGeo = new THREE.BoxGeometry(0.055, 0.28, 0.028);
    const barHGeo = new THREE.BoxGeometry(0.28, 0.055, 0.028);
    group.add(new THREE.Mesh(barVGeo, glowMat), new THREE.Mesh(barHGeo, glowMat));
    const hubGeo = new THREE.OctahedronGeometry(0.045, 0);
    group.add(new THREE.Mesh(hubGeo, brassMat));
    disposables.push(ringGeo, barVGeo, barHGeo, hubGeo);
  } else if (type === 'crown') {
    // Epoch III: Imperial Crown of Aachen + Emerald Briewer Loop Root
    const bandGeo = new THREE.TorusGeometry(0.15, 0.024, 8, 28);
    bandGeo.rotateX(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, brassMat);
    band.position.y = -0.05;
    group.add(band);
    const spireGeo = new THREE.ConeGeometry(0.032, 0.12, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spire = new THREE.Mesh(spireGeo, brassMat);
      spire.position.set(Math.cos(a) * 0.14, 0.03, Math.sin(a) * 0.14);
      group.add(spire);
    }
    const gemGeo = new THREE.OctahedronGeometry(0.06, 0);
    const gem = new THREE.Mesh(gemGeo, glowMat);
    gem.position.y = 0.11;
    group.add(gem);
    disposables.push(bandGeo, spireGeo, gemGeo);
  } else if (type === 'stannary') {
    // Epoch IV: Chagford Stannary Tin Ingot & Smelting Gear
    const gearGeo = new THREE.TorusGeometry(0.16, 0.024, 8, 24);
    group.add(new THREE.Mesh(gearGeo, brassMat));
    const toothGeo = new THREE.BoxGeometry(0.045, 0.05, 0.035);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, brassMat);
      tooth.position.set(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0);
      tooth.rotation.z = a;
      group.add(tooth);
    }
    const ingotGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.09, 4);
    const ingot = new THREE.Mesh(ingotGeo, glowMat);
    group.add(ingot);
    disposables.push(gearGeo, toothGeo, ingotGeo);
  } else if (type === 'press') {
    // Epoch V: Exeter Civic Sword + 1638 Printing Press Roller & Scroll
    const bladeGeo = new THREE.BoxGeometry(0.032, 0.34, 0.014);
    const blade = new THREE.Mesh(bladeGeo, brassMat);
    group.add(blade);
    const guardGeo = new THREE.BoxGeometry(0.18, 0.026, 0.032);
    const guard = new THREE.Mesh(guardGeo, brassMat);
    guard.position.y = -0.07;
    group.add(guard);
    const rollerGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.24, 12);
    rollerGeo.rotateZ(Math.PI / 2);
    const roller = new THREE.Mesh(rollerGeo, glowMat);
    roller.position.set(0, 0.05, 0.05);
    group.add(roller);
    disposables.push(bladeGeo, guardGeo, rollerGeo);
  } else if (type === 'solstice') {
    // Epoch VI: Miniature Newport Solstice Arch + Reddish Oval Keystone + Venus Ring
    const archGeo = new THREE.TorusGeometry(0.17, 0.028, 8, 24, Math.PI);
    const arch = new THREE.Mesh(archGeo, stoneMat);
    arch.position.y = -0.06;
    group.add(arch);
    const keystoneMat = new THREE.MeshStandardMaterial({
      color: 0xd9481f,
      emissive: 0xff5a1f,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });
    const ksGeo = new THREE.SphereGeometry(0.052, 14, 12);
    ksGeo.scale(0.8, 1.25, 0.55);
    const ks = new THREE.Mesh(ksGeo, keystoneMat);
    ks.position.set(0, 0.11, 0.02);
    group.add(ks);
    const orbitGeo = new THREE.TorusGeometry(0.22, 0.008, 6, 32);
    orbitGeo.rotateX(Math.PI / 3);
    group.add(new THREE.Mesh(orbitGeo, brassMat));
    const venusGeo = new THREE.SphereGeometry(0.03, 12, 10);
    const venus = new THREE.Mesh(venusGeo, glowMat);
    venus.position.set(0.2, 0.06, 0.06);
    group.add(venus);
    disposables.push(archGeo, keystoneMat, ksGeo, orbitGeo, venusGeo);
  } else if (type === 'corridor') {
    // Epoch VII: Straight Latitudinal Migration Arc (Exeter -> Talbot MD -> Robertson TN)
    const arcGeo = new THREE.TorusGeometry(0.21, 0.012, 8, 32, Math.PI * 0.85);
    const arc = new THREE.Mesh(arcGeo, brassMat);
    arc.rotation.z = Math.PI * 0.075;
    arc.position.y = -0.08;
    group.add(arc);
    const ptGeo = new THREE.SphereGeometry(0.036, 12, 10);
    for (const a of [0.22, 0.5, 0.78]) {
      const rad = Math.PI * a;
      const pt = new THREE.Mesh(ptGeo, glowMat);
      pt.position.set(Math.cos(rad) * 0.21, Math.sin(rad) * 0.21 - 0.08, 0);
      group.add(pt);
    }
    disposables.push(arcGeo, ptGeo);
  } else if (type === 'plow') {
    // Epoch VIII: Occidental Steel Plowshare (#0006179) & Brass Surveyor Wheel
    const wheelGeo = new THREE.TorusGeometry(0.15, 0.015, 8, 28);
    group.add(new THREE.Mesh(wheelGeo, brassMat));
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, -0.06, 0),
      new THREE.Vector3(0, -0.02, 0.04),
      new THREE.Vector3(0.18, 0.1, 0),
    ]);
    const bladeGeo = new THREE.TubeGeometry(curve, 14, 0.026, 8, false);
    group.add(new THREE.Mesh(bladeGeo, glowMat));
    const crossGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.28, 6);
    const c1 = new THREE.Mesh(crossGeo, brassMat);
    const c2 = new THREE.Mesh(crossGeo, brassMat);
    c2.rotation.z = Math.PI / 2;
    group.add(c1, c2);
    disposables.push(wheelGeo, bladeGeo, crossGeo);
  } else if (type === 'keystone') {
    // Epoch IX: Texas Capitol Masonic Cornerstone & 600-Year Loop Torus
    const blockGeo = new THREE.BoxGeometry(0.18, 0.15, 0.14);
    const block = new THREE.Mesh(blockGeo, stoneMat);
    group.add(block);
    const loopGeo = new THREE.TorusGeometry(0.21, 0.015, 8, 36);
    loopGeo.rotateX(Math.PI / 4);
    group.add(new THREE.Mesh(loopGeo, glowMat));
    const ring2Geo = new THREE.TorusGeometry(0.21, 0.012, 8, 36);
    ring2Geo.rotateY(Math.PI / 4);
    group.add(new THREE.Mesh(ring2Geo, brassMat));
    disposables.push(blockGeo, loopGeo, ring2Geo);
  } else {
    // Epoch X: Transpacific Meridian Globe (Sprouse-Reitz 1911–1993)
    const coreGeo = new THREE.SphereGeometry(0.11, 14, 12);
    group.add(new THREE.Mesh(coreGeo, glowMat));
    const eqGeo = new THREE.TorusGeometry(0.17, 0.012, 8, 32);
    eqGeo.rotateX(Math.PI / 2);
    const merA = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.011, 8, 32), brassMat);
    const merB = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.011, 8, 32), brassMat);
    merB.rotation.y = Math.PI / 2;
    group.add(new THREE.Mesh(eqGeo, brassMat), merA, merB);
    disposables.push(coreGeo, eqGeo, merA.geometry, merB.geometry);
  }

  group.traverse((obj) => {
    obj.xb = {pointerEvents: 'none'};
  });

  return {group, disposables};
}
