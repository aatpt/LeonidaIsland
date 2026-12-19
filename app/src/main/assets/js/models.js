import * as THREE from 'three';

export function createCarMesh(spec, colorHex, isPolice = false) {
  const group = new THREE.Group();
  const isSuv = spec.type === 'suv';
  const isClassic = spec.type === 'classic';
  const isHyper = spec.type === 'hyper' || spec.type === 'super';

  const bodyH = isSuv ? 0.92 : (isHyper ? 0.58 : 0.68);
  const bodyW = isSuv ? 2.15 : 2.05;
  const bodyL = isSuv ? 4.65 : 4.55;

  const paintMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isPolice ? '#f8fafc' : (colorHex || spec.defaultColor)),
    metalness: 0.65,
    roughness: 0.22
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.9,
    roughness: 0.08,
    transparent: true,
    opacity: 0.88
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff7d6,
    emissiveIntensity: 1.4
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xff1e42,
    emissiveIntensity: 1.5
  });

  // Lower chassis skirt
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.04, 0.22, bodyL + 0.06), darkMat);
  skirt.position.y = 0.34;
  skirt.castShadow = true;
  group.add(skirt);

  // Main sculpted body
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyL), paintMat);
  mainBody.position.y = 0.42 + bodyH * 0.5;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // Hood slope accent
  const hood = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.14, 0.14, 1.5), paintMat);
  hood.position.set(0, 0.42 + bodyH + 0.02, 1.35);
  hood.rotation.x = 0.07;
  group.add(hood);

  // Cabin (Open convertible if classic)
  if (!isClassic) {
    const cabH = isSuv ? 0.72 : (isHyper ? 0.52 : 0.58);
    const cabL = isSuv ? 2.65 : 2.05;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.26, cabH, cabL), glassMat);
    cabin.position.set(0, 0.42 + bodyH + cabH * 0.46, isSuv ? -0.25 : -0.15);
    cabin.castShadow = true;
    group.add(cabin);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW - 0.32, 0.09, cabL - 0.45),
      isPolice ? darkMat : paintMat
    );
    roof.position.set(0, 0.42 + bodyH + cabH * 0.94, isSuv ? -0.25 : -0.18);
    group.add(roof);
  } else {
    // Convertible windshield + interior seats
    const ws = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.28, 0.46, 0.08), glassMat);
    ws.position.set(0, 0.42 + bodyH + 0.22, 0.65);
    ws.rotation.x = -0.35;
    group.add(ws);

    const seatMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 });
    [-0.45, 0.45].forEach(sx => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.5), seatMat);
      seat.position.set(sx, 0.42 + bodyH + 0.12, -0.35);
      group.add(seat);
    });
  }

  // Front grille & bumpers
  const grille = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.62, 0.26, 0.08), darkMat);
  grille.position.set(0, 0.58, bodyL * 0.5 + 0.02);
  group.add(grille);

  // Headlights (front +Z)
  [-0.68, 0.68].forEach(hx => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), headMat);
    hl.position.set(hx, 0.72, bodyL * 0.5 + 0.03);
    group.add(hl);
  });

  // Signature Verona Full-Width LED Taillight bar (back -Z)
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.18, 0.11, 0.08), tailMat);
  tailBar.position.set(0, 0.42 + bodyH * 0.62, -bodyL * 0.5 - 0.03);
  group.add(tailBar);

  // Dual chrome exhaust tips
  [-0.55, 0.55].forEach(ex => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 8), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.34, -bodyL * 0.5 - 0.06);
    group.add(pipe);
  });

  // Side mirrors
  [-1, 1].forEach(side => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.15), paintMat);
    mirror.position.set(side * (bodyW * 0.5 + 0.08), 0.42 + bodyH + 0.08, 0.55);
    group.add(mirror);
  });

  // Sport Spoiler
  if (spec.spoiler && !isPolice) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.1, 0.07, 0.36), darkMat);
    wing.position.set(0, 0.42 + bodyH + 0.24, -bodyL * 0.5 + 0.25);
    group.add(wing);
    [-0.65, 0.65].forEach(sx => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.22), darkMat);
      strut.position.set(sx, 0.42 + bodyH + 0.11, -bodyL * 0.5 + 0.25);
      group.add(strut);
    });
  }

  // Police flashing lightbar
  let redLight = null, blueLight = null;
  if (isPolice) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.28), darkMat);
    bar.position.set(0, 0.42 + bodyH + 0.62, -0.1);
    group.add(bar);
    redLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.15, 0.3),
      new THREE.MeshBasicMaterial({ color: 0xff1122 })
    );
    redLight.position.set(-0.32, 0.42 + bodyH + 0.64, -0.1);
    blueLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.15, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x0088ff })
    );
    blueLight.position.set(0.32, 0.42 + bodyH + 0.64, -0.1);
    group.add(redLight, blueLight);
  }

  // 4 Rotating 3D Wheels (Tire + Alloy Rim)
  const wheels = [];
  const wheelR = isSuv ? 0.44 : 0.38;
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, 0.3, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

  const wheelOffsets = [
    [-bodyW * 0.5, wheelR, 1.38],
    [bodyW * 0.5, wheelR, 1.38],
    [-bodyW * 0.5, wheelR, -1.38],
    [bodyW * 0.5, wheelR, -1.38]
  ];
  wheelOffsets.forEach(([wx, wy, wz]) => {
    const wPivot = new THREE.Group();
    wPivot.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    wPivot.add(tire, rim);
    group.add(wPivot);
    wheels.push(wPivot);
  });

  // Headlight glow beams (visible at night/sunset)
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff8dc,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  const beamGeo = new THREE.ConeGeometry(2.6, 12, 12, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 0.7, bodyL * 0.5 + 6);
  group.add(beam);

  group.userData = {
    paintMat,
    tailMat,
    beamMat,
    wheels,
    redLight,
    blueLight
  };

  return group;
}

export function createCharacterMesh(outfit) {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a07b, roughness: 0.65 });
  const topMat = new THREE.MeshStandardMaterial({ color: outfit.topColor, roughness: 0.55 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: outfit.bottomColor, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: outfit.shoeColor, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: outfit.hairColor, roughness: 0.8 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.24), topMat);
  torso.position.y = 1.16;
  torso.castShadow = true;
  root.add(torso);

  // Hips
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.24), bottomMat);
  hips.position.y = 0.78;
  root.add(hips);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat);
  head.position.y = 1.66;
  head.castShadow = true;
  root.add(head);

  // Lucia's Hair (Top + Ponytail/Back flow)
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.36), hairMat);
  hairTop.position.set(0, 1.82, -0.01);
  root.add(hairTop);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.14), hairMat);
  hairBack.position.set(0, 1.62, -0.18);
  root.add(hairBack);

  // Arms (pivoted at shoulder)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.4, 0);
  const laMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.15), skinMat);
  laMesh.position.y = -0.24;
  leftArm.add(laMesh);
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.4, 0);
  const raMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.15), skinMat);
  raMesh.position.y = -0.24;
  rightArm.add(raMesh);
  root.add(rightArm);

  // Legs (pivoted at hip)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.74, 0);
  const llMesh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.62, 0.18), bottomMat);
  llMesh.position.y = -0.31;
  const lsMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.26), shoeMat);
  lsMesh.position.set(0, -0.66, 0.04);
  leftLeg.add(llMesh, lsMesh);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.74, 0);
  const rlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.62, 0.18), bottomMat);
  rlMesh.position.y = -0.31;
  const rsMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.26), shoeMat);
  rsMesh.position.set(0, -0.66, 0.04);
  rightLeg.add(rlMesh, rsMesh);
  root.add(rightLeg);

  root.userData = {
    topMat, bottomMat, shoeMat, hairMat,
    leftArm, rightArm, leftLeg, rightLeg
  };

  return root;
}

export function applyOutfitToCharacter(charMesh, outfit) {
  const u = charMesh.userData;
  if (!u) return;
  u.topMat.color.setHex(outfit.topColor);
  u.bottomMat.color.setHex(outfit.bottomColor);
  u.shoeMat.color.setHex(outfit.shoeColor);
  u.hairMat.color.setHex(outfit.hairColor);
}

export function animateCharacter(charMesh, time, speedRatio) {
  const u = charMesh.userData;
  if (!u) return;
  const swing = Math.sin(time * 9.5) * 0.65 * Math.min(1, speedRatio);
  u.leftLeg.rotation.x = swing;
  u.rightLeg.rotation.x = -swing;
  u.leftArm.rotation.x = -swing * 0.85;
  u.rightArm.rotation.x = swing * 0.85;
}
