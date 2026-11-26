import * as THREE from 'three';
import {
  EquipmentState,
  EquipmentUpgrades,
  MonsterKind,
  PlayerClass,
} from './types';

function createTaperedBladePoint(
  width: number,
  tipLength: number,
  thickness: number,
  mat: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, tipLength);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -thickness / 2);
  return new THREE.Mesh(geo, mat);
}

function addContactShadow(group: THREE.Group, radius = 0.65): void {
  const shadowGeo = new THREE.CircleGeometry(radius, 12);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050508,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);
}

export function createBarmaidModel(): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 0.55);

  const dressMat = new THREE.MeshStandardMaterial({
    color: 0x2456a8,
    roughness: 0.78,
    metalness: 0.05,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xe8e2d2,
    roughness: 0.85,
    metalness: 0.0,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf0c4a0,
    roughness: 0.65,
    metalness: 0.0,
    flatShading: true,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xe8c456,
    roughness: 0.52,
    metalness: 0.08,
    flatShading: true,
  });

  // Skirt (cone)
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.44, 0.85, 8),
    dressMat
  );
  skirt.position.y = 0.425;
  skirt.castShadow = true;
  group.add(skirt);

  // White apron front
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.66, 0.08),
    trimMat
  );
  apron.position.set(0, 0.45, 0.27);
  group.add(apron);

  // Bodice
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.18, 0.48, 8),
    dressMat
  );
  torso.position.y = 1.08;
  torso.castShadow = true;
  group.add(torso);

  // Arms
  const armGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.46, 6);
  const leftArm = new THREE.Mesh(armGeo, skinMat);
  leftArm.position.set(-0.26, 1.06, 0.06);
  leftArm.rotation.z = 0.25;
  leftArm.rotation.x = -0.35;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, skinMat);
  rightArm.position.set(0.26, 1.06, 0.06);
  rightArm.rotation.z = -0.25;
  rightArm.rotation.x = -0.35;
  group.add(rightArm);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.3), skinMat);
  head.position.y = 1.52;
  head.castShadow = true;
  group.add(head);

  // Welcoming smile & eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a2638 });
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), eyeMat);
  leftEye.position.set(-0.07, 1.55, 0.155);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.07;
  group.add(leftEye, rightEye);

  const smile = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.03, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xb04848 })
  );
  smile.position.set(0, 1.44, 0.155);
  group.add(smile);

  // Blond hair cap + back hair + bun
  const hairTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.14, 0.34),
    hairMat
  );
  hairTop.position.set(0, 1.67, -0.01);
  const hairBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.36, 0.12),
    hairMat
  );
  hairBack.position.set(0, 1.48, -0.14);
  const hairBun = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), hairMat);
  hairBun.position.set(0, 1.66, -0.18);
  group.add(hairTop, hairBack, hairBun);

  return group;
}

export function createBlacksmithModel(): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 0.65);

  const tunicMat = new THREE.MeshStandardMaterial({
    color: 0x6b3a24,
    roughness: 0.85,
    flatShading: true,
  });
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x261a14,
    roughness: 0.6,
    metalness: 0.1,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a47e,
    roughness: 0.7,
    flatShading: true,
  });
  const beardMat = new THREE.MeshStandardMaterial({
    color: 0x2c221c,
    roughness: 0.9,
    flatShading: true,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x8e96a3,
    roughness: 0.3,
    metalness: 0.85,
    flatShading: true,
  });

  // Boots & legs
  const legGeo = new THREE.BoxGeometry(0.16, 0.68, 0.18);
  const legL = new THREE.Mesh(legGeo, apronMat);
  legL.position.set(-0.14, 0.34, 0);
  const legR = legL.clone();
  legR.position.x = 0.14;
  group.add(legL, legR);

  // Broad torso + apron
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.34), tunicMat);
  torso.position.y = 1.0;
  torso.castShadow = true;
  group.add(torso);

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.72, 0.08),
    apronMat
  );
  apron.position.set(0, 0.9, 0.17);
  group.add(apron);

  // Head & Beard
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.3), skinMat);
  head.position.y = 1.52;
  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.16), beardMat);
  beard.position.set(0, 1.38, 0.12);
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.32), beardMat);
  hair.position.set(0, 1.66, -0.01);
  group.add(head, beard, hair);

  // Arms + Blacksmith Hammer
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.14), skinMat);
  armL.position.set(-0.36, 1.04, 0.06);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.14), skinMat);
  armR.position.set(0.36, 1.08, 0.14);
  armR.rotation.x = -0.7;
  group.add(armL, armR);

  const hammerHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.52, 6),
    tunicMat
  );
  hammerHandle.rotation.x = Math.PI / 2;
  hammerHandle.position.set(0.36, 0.96, 0.42);
  const hammerHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.26),
    steelMat
  );
  hammerHead.position.set(0.36, 0.96, 0.64);
  group.add(hammerHandle, hammerHead);

  return group;
}

export function createAnvilProp(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4b2f1c,
    roughness: 0.9,
    flatShading: true,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b404a,
    roughness: 0.35,
    metalness: 0.85,
    flatShading: true,
  });

  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.55, 8), woodMat);
  stump.position.y = 0.275;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.32), ironMat);
  base.position.y = 0.62;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.24), ironMat);
  body.position.y = 0.78;
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 6), ironMat);
  horn.rotation.z = -Math.PI / 2;
  horn.position.set(0.36, 0.8, 0);
  g.add(stump, base, body, horn);
  return g;
}

export function createTavernTable(woodMap: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: 0xffffff,
    roughness: 0.8,
    flatShading: true,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2b2f38,
    roughness: 0.4,
    metalness: 0.78,
    flatShading: true,
  });
  const mugMat = new THREE.MeshStandardMaterial({
    color: 0x9b7242,
    roughness: 0.45,
    metalness: 0.35,
  });

  // Octagonal chamfered tabletop + iron rim band
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.8, 0.08, 8), woodMat);
  top.position.y = 0.76;
  top.castShadow = true;
  top.receiveShadow = true;
  const rimBand = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.04, 8), ironMat);
  rimBand.position.y = 0.73;

  // Pedestal + iron collar + crossed trestle feet
  const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.72, 8), woodMat);
  leg1.position.y = 0.36;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 8), ironMat);
  collar.position.y = 0.22;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.16), woodMat);
  foot.position.y = 0.04;
  const foot2 = foot.clone();
  foot2.rotation.y = Math.PI / 2;

  // Tankard with handle & brass candle dish
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.16, 8), mugMat);
  mug.position.set(0.28, 0.88, 0.15);
  const mugRim = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 8), ironMat);
  mugRim.position.set(0.28, 0.94, 0.15);

  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.02, 8), mugMat);
  dish.position.set(-0.08, 0.81, -0.05);
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.038, 0.15, 6),
    new THREE.MeshStandardMaterial({ color: 0xf1e6ca, roughness: 0.6 })
  );
  candle.position.set(-0.08, 0.89, -0.05);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.028, 0.085, 6),
    new THREE.MeshBasicMaterial({ color: 0xffb347 })
  );
  flame.position.set(-0.08, 1.0, -0.05);

  g.add(top, rimBand, leg1, collar, foot, foot2, mug, mugRim, dish, candle, flame);
  return g;
}

export function createTavernChair(woodMap: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: 0xffffff,
    roughness: 0.82,
    flatShading: true,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x6b2d26,
    roughness: 0.88,
    flatShading: true,
  });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.055, 0.48), woodMat);
  seat.position.y = 0.45;
  seat.castShadow = true;
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.4), cushionMat);
  cushion.position.y = 0.49;
  g.add(seat, cushion);

  const legGeo = new THREE.CylinderGeometry(0.032, 0.026, 0.44, 6);
  const offsets: [number, number][] = [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ];
  offsets.forEach(([ox, oz]) => {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(ox, 0.22, oz);
    g.add(leg);
  });

  // Cross-stretchers between legs
  const braceL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.36), woodMat);
  braceL.position.set(-0.18, 0.16, 0);
  const braceR = braceL.clone();
  braceR.position.x = 0.18;

  const backPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.56, 6), woodMat);
  backPostL.position.set(-0.18, 0.74, -0.18);
  const backPostR = backPostL.clone();
  backPostR.position.x = 0.18;
  const topArch = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.055), woodMat);
  topArch.position.set(0, 0.96, -0.18);
  const midSlat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.04), woodMat);
  midSlat.position.set(0, 0.74, -0.18);
  g.add(braceL, braceR, backPostL, backPostR, topArch, midSlat);

  return g;
}

export function createStreetLamp(): { group: THREE.Group; flame: THREE.Mesh } {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262a33,
    roughness: 0.42,
    metalness: 0.82,
    flatShading: true,
  });
  const stonePlinthMat = new THREE.MeshStandardMaterial({
    color: 0x3b404c,
    roughness: 0.86,
    flatShading: true,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffc978,
    emissive: 0xff922b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.24, 6), stonePlinthMat);
  plinth.position.y = 0.12;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.28, 6), ironMat);
  base.position.y = 0.38;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 2.55, 6), ironMat);
  pole.position.y = 1.78;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.1, 6), ironMat);
  collar.position.y = 2.98;
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.36, 6), glassMat);
  lantern.position.y = 3.22;
  const cageTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 6), ironMat);
  cageTop.position.y = 3.4;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.26, 6), ironMat);
  cap.position.y = 3.55;
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), ironMat);
  finial.position.y = 3.71;

  g.add(plinth, base, pole, collar, lantern, cageTop, cap, finial);
  return { group: g, flame: lantern };
}

export function createWallTorch(): { group: THREE.Group; flame: THREE.Mesh } {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2d3038,
    roughness: 0.5,
    metalness: 0.75,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4d311d,
    roughness: 0.9,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9829 });

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.05), ironMat);
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.24), ironMat);
  bracket.position.z = 0.1;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.55, 6), woodMat);
  stick.rotation.x = 0.45;
  stick.position.set(0, 0.18, 0.16);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 6), flameMat);
  flame.position.set(0, 0.46, 0.28);

  g.add(plate, bracket, stick, flame);
  return { group: g, flame };
}

export function createPortalArch(colorHex: number): {
  group: THREE.Group;
  swirl: THREE.Mesh;
} {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b404c,
    roughness: 0.84,
    flatShading: true,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0x4c5363,
    roughness: 0.76,
    flatShading: true,
  });
  const runeMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // Two-tier stepped dais
  const stepLower = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 1.9), stoneMat);
  stepLower.position.y = 0.07;
  const stepUpper = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.4), trimStoneMat);
  stepUpper.position.y = 0.21;

  // Pillar plinths, chamfered shafts, capitals
  const addColumn = (x: number) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.84), trimStoneMat);
    plinth.position.set(x, 0.45, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 2.85, 6), stoneMat);
    shaft.position.set(x, 2.02, 0);
    const capital = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 0.82), trimStoneMat);
    capital.position.set(x, 3.5, 0);
    const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.8, 0.08), runeMat);
    runeStrip.position.set(x, 2.0, 0.34);
    g.add(plinth, shaft, capital, runeStrip);
  };
  addColumn(-1.32);
  addColumn(1.32);

  // Carved arch lintel + beveled cap + side obelisks
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.48, 0.82), stoneMat);
  lintel.position.set(0, 3.85, 0);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 0.72), trimStoneMat);
  crown.position.set(0, 4.22, 0);
  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), runeMat);
  keystone.position.set(0, 3.92, 0.42);

  // Swirling portal disc (stays cleanly inside the stone arch when rotating)
  const portalCanvas = document.createElement('canvas');
  portalCanvas.width = 128;
  portalCanvas.height = 128;
  const pCtx = portalCanvas.getContext('2d')!;
  const grad = pCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, `#${colorHex.toString(16).padStart(6, '0')}`);
  grad.addColorStop(0.85, 'rgba(20, 40, 80, 0.45)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pCtx.fillStyle = grad;
  pCtx.fillRect(0, 0, 128, 128);
  pCtx.strokeStyle = 'rgba(255,255,255,0.45)';
  pCtx.lineWidth = 4;
  for (let arm = 0; arm < 3; arm++) {
    pCtx.beginPath();
    for (let t = 0; t < 18; t++) {
      const ang = (arm * Math.PI * 2) / 3 + t * 0.22;
      const rad = 6 + t * 2.8;
      const x = 64 + Math.cos(ang) * rad;
      const y = 64 + Math.sin(ang) * rad;
      if (t === 0) pCtx.moveTo(x, y);
      else pCtx.lineTo(x, y);
    }
    pCtx.stroke();
  }
  const swirlTex = new THREE.CanvasTexture(portalCanvas);
  swirlTex.colorSpace = THREE.SRGBColorSpace;

  const swirlGeo = new THREE.PlaneGeometry(2.05, 3.15);
  const swirlMat = new THREE.MeshBasicMaterial({
    map: swirlTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const swirl = new THREE.Mesh(swirlGeo, swirlMat);
  swirl.position.set(0, 1.92, 0);

  g.add(stepLower, stepUpper, lintel, crown, keystone, swirl);
  return { group: g, swirl };
}

export function createMonsterModel(kind: MonsterKind): {
  group: THREE.Group;
  bodyParts: THREE.Mesh[];
  rightArm: THREE.Object3D;
} {
  const group = new THREE.Group();
  const bodyParts: THREE.Mesh[] = [];

  if (kind === 'ghost') {
    addContactShadow(group, 0.6);
    const shroudMat = new THREE.MeshStandardMaterial({
      color: 0x7ec8e3,
      emissive: 0x265c7a,
      emissiveIntensity: 0.9,
      roughness: 0.4,
      transparent: true,
      opacity: 0.78,
      flatShading: true,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xa5f3fc });

    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.35, 8, 1, true), shroudMat);
    cloak.position.y = 0.95;
    cloak.material.side = THREE.DoubleSide;
    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), shroudMat);
    torso.position.y = 1.38;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), shroudMat);
    head.position.y = 1.78;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.06), eyeMat);
    eyeL.position.set(-0.08, 1.8, 0.2);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.08;

    const armL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 5), shroudMat);
    armL.position.set(-0.4, 1.32, 0.18);
    armL.rotation.x = -1.1;

    const rightPivot = new THREE.Group();
    rightPivot.position.set(0.4, 1.45, 0.05);
    const armR = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.58, 5), shroudMat);
    armR.position.set(0, -0.18, 0.16);
    armR.rotation.x = -1.1;
    rightPivot.add(armR);

    group.add(cloak, torso, head, eyeL, eyeR, armL, rightPivot);
    bodyParts.push(cloak, torso, head, armL, armR);
    return { group, bodyParts, rightArm: rightPivot };
  }

  if (kind === 'spider' || kind === 'giant_spider') {
    const isGiant = kind === 'giant_spider';
    addContactShadow(group, isGiant ? 1.1 : 0.72);
    const carapaceMat = new THREE.MeshStandardMaterial({
      color: isGiant ? 0x064e3b : 0x26212b,
      roughness: 0.52,
      metalness: 0.2,
      flatShading: true,
    });
    const abdomenMat = new THREE.MeshStandardMaterial({
      color: isGiant ? 0x022c22 : 0x1b1620,
      roughness: 0.6,
      metalness: 0.15,
      flatShading: true,
    });
    const markingMat = new THREE.MeshStandardMaterial({
      color: isGiant ? 0xf59e0b : 0x991b1b,
      emissive: isGiant ? 0xb45309 : 0x450a0a,
      emissiveIntensity: 0.55,
      roughness: 0.45,
      flatShading: true,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: isGiant ? 0xfbbf24 : 0xef4444 });

    const thorax = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), carapaceMat);
    thorax.position.set(0, 0.42, 0.18);
    thorax.scale.set(1.05, 0.8, 1.1);
    thorax.castShadow = true;

    const abdomen = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), abdomenMat);
    abdomen.position.set(0, 0.54, -0.34);
    abdomen.scale.set(1.05, 0.85, 1.25);
    abdomen.castShadow = true;

    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), markingMat);
    crest.position.set(0, 0.84, -0.32);
    crest.scale.set(0.85, 0.4, 1.4);

    group.add(thorax, abdomen, crest);
    bodyParts.push(thorax, abdomen, crest);

    const eyeOffsets: [number, number, number][] = [
      [-0.08, 0.47, 0.44],
      [0.08, 0.47, 0.44],
      [-0.16, 0.44, 0.39],
      [0.16, 0.44, 0.39],
    ];
    eyeOffsets.forEach(([ex, ey, ez]) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.04), eyeMat);
      eye.position.set(ex, ey, ez);
      group.add(eye);
    });

    const upperLegGeo = new THREE.BoxGeometry(0.5, 0.065, 0.065);
    const lowerLegGeo = new THREE.BoxGeometry(0.06, 0.52, 0.06);
    const legZOffsets = [0.22, 0.08, -0.08, -0.24];
    legZOffsets.forEach((lz, i) => {
      for (const side of [-1, 1]) {
        const legGroup = new THREE.Group();
        legGroup.position.set(side * 0.2, 0.4, lz);
        legGroup.rotation.y = side * (0.35 - i * 0.24);

        const upper = new THREE.Mesh(upperLegGeo, carapaceMat);
        upper.position.set(side * 0.22, 0.1, 0);
        upper.rotation.z = side * 0.45;

        const lower = new THREE.Mesh(lowerLegGeo, carapaceMat);
        lower.position.set(side * 0.48, -0.14, 0);
        lower.rotation.z = side * -0.22;

        legGroup.add(upper, lower);
        group.add(legGroup);
        bodyParts.push(upper, lower);
      }
    });

    const rightPivot = new THREE.Group();
    rightPivot.position.set(0, 0.38, 0.42);
    const fangL = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 5), markingMat);
    fangL.position.set(-0.08, -0.05, 0.12);
    fangL.rotation.x = Math.PI * 0.65;
    const fangR = fangL.clone();
    fangR.position.x = 0.08;
    rightPivot.add(fangL, fangR);
    group.add(rightPivot);
    bodyParts.push(fangL, fangR);

    if (isGiant) {
      group.scale.setScalar(1.55);
    }

    return { group, bodyParts, rightArm: rightPivot };
  }

  if (kind === 'zombie') {
    addContactShadow(group, 0.58);
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x526e58, roughness: 0.85, flatShading: true });
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x36454f, roughness: 0.9, flatShading: true });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x84cc16 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.3), robeMat);
    torso.position.y = 1.05;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.3), skinMat);
    head.position.y = 1.55;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.04), eyeMat);
    eyeL.position.set(-0.07, 1.58, 0.15);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.07;

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.14), skinMat);
    armL.position.set(-0.35, 1.15, 0.2);
    armL.rotation.x = -1.2;
    const armR = armL.clone();
    armR.position.x = 0.35;

    const rightPivot = new THREE.Group();
    rightPivot.position.set(0.35, 1.25, 0);
    rightPivot.add(armR);

    group.add(torso, head, eyeL, eyeR, armL, rightPivot);
    bodyParts.push(torso, head, armL, armR);
    return { group, bodyParts, rightArm: rightPivot };
  }

  addContactShadow(group, 0.52);
  const boneMat = new THREE.MeshStandardMaterial({
    color: kind === 'skeleton_archer' ? 0xcac3ad : 0xdcd6c2,
    roughness: 0.75,
    metalness: 0.05,
    flatShading: true,
  });
  const rustMat = new THREE.MeshStandardMaterial({
    color: 0x5c6370,
    roughness: 0.5,
    metalness: 0.7,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a22,
    roughness: 0.88,
    flatShading: true,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    color: kind === 'skeleton_archer' ? 0x84cc16 : 0xef4444,
  });

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.05, 0.045, 0.72, 6);
  const legL = new THREE.Mesh(legGeo, boneMat);
  legL.position.set(-0.13, 0.36, 0);
  const legR = legL.clone();
  legR.position.x = 0.13;
  // Pelvis & spine
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.2), boneMat);
  pelvis.position.y = 0.76;
  const ribcage = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.24), boneMat);
  ribcage.position.y = 1.08;
  ribcage.castShadow = true;
  // Skull + glowing eyes
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.26), boneMat);
  skull.position.y = 1.48;
  skull.castShadow = true;
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.04), eyeMat);
  eyeL.position.set(-0.06, 1.5, 0.13);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.06;

  group.add(legL, legR, pelvis, ribcage, skull, eyeL, eyeR);
  bodyParts.push(legL, legR, pelvis, ribcage, skull);

  // Left arm + Shield (warrior) or Hood (archer)
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.52, 6), boneMat);
  armL.position.set(-0.28, 1.08, 0.1);
  armL.rotation.x = -0.6;
  group.add(armL);
  bodyParts.push(armL);

  const rightPivot = new THREE.Group();
  rightPivot.position.set(0.28, 1.24, 0.02);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), boneMat);
  armR.position.set(0, -0.2, 0.12);
  armR.rotation.x = -0.6;
  rightPivot.add(armR);
  bodyParts.push(armR);

  if (kind === 'skeleton_warrior') {
    // Shield on left arm
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 6), woodMat);
    shield.rotation.x = Math.PI / 2;
    shield.rotation.z = 0.2;
    shield.position.set(-0.34, 1.02, 0.26);
    group.add(shield);
    bodyParts.push(shield);

    // Rusted sword in right hand
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.02), rustMat);
    blade.position.set(0, -0.22, 0.42);
    blade.rotation.x = 0.55;
    rightPivot.add(blade);
    bodyParts.push(blade);
  } else {
    // Hood on archer
    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.34, 6),
      new THREE.MeshStandardMaterial({ color: 0x263226, roughness: 0.9, flatShading: true })
    );
    hood.position.set(0, 1.62, -0.02);
    group.add(hood);
    bodyParts.push(hood);

    // Bow in left hand
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 5, 8, Math.PI), woodMat);
    bow.rotation.z = -Math.PI / 2;
    bow.position.set(-0.28, 1.12, 0.34);
    group.add(bow);
    bodyParts.push(bow);
  }

  group.add(rightPivot);
  return { group, bodyParts, rightArm: rightPivot };
}

export function createWeaponViewModel(weaponId: string): {
  group: THREE.Group;
  tipObject: THREE.Object3D;
} {
  const g = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x4d311f,
    roughness: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0xa6b0bf,
    roughness: 0.25,
    metalness: 0.88,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc99c43,
    roughness: 0.3,
    metalness: 0.85,
  });

  const tipObject = new THREE.Object3D();

  if (weaponId === 'hand_axe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.62, 7), handleMat);
    shaft.position.y = 0.2;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.045), ironMat);
    head.position.set(0.09, 0.44, 0);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.025), ironMat);
    edge.position.set(0.18, 0.44, 0);
    tipObject.position.set(0.14, 0.5, 0);
    g.add(shaft, head, edge, tipObject);
  } else if (weaponId === 'iron_scepter') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.72, 8), ironMat);
    rod.position.y = 0.24;
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.2,
        roughness: 0.2,
        metalness: 0.4,
      })
    );
    orb.position.y = 0.64;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.08, 6), goldMat);
    collar.position.y = 0.55;
    tipObject.position.set(0, 0.66, 0);
    g.add(rod, collar, orb, tipObject);
  } else if (weaponId === 'long_sword') {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.24, 8), handleMat);
    grip.position.y = 0.02;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.055), goldMat);
    guard.position.y = 0.14;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.88, 0.022), ironMat);
    blade.position.y = 0.58;
    const tip = createTaperedBladePoint(0.065, 0.14, 0.022, ironMat);
    tip.position.y = 1.02;
    tipObject.position.set(0, 1.08, 0);
    g.add(grip, guard, blade, tip, tipObject);
  } else if (weaponId === 'black_sword') {
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x1b1626,
      roughness: 0.22,
      metalness: 0.92,
      flatShading: true,
    });
    const purpleRune = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.25, 8), handleMat);
    grip.position.y = 0.02;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.07), darkMetal);
    guard.position.y = 0.15;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), purpleRune);
    gem.position.set(0, 0.15, 0.04);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.024), darkMetal);
    blade.position.y = 0.61;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.82, 0.028), purpleRune);
    core.position.y = 0.59;
    const tip = createTaperedBladePoint(0.08, 0.16, 0.024, darkMetal);
    tip.position.y = 1.07;
    tipObject.position.set(0, 1.14, 0);
    g.add(grip, guard, gem, blade, core, tip, tipObject);
  } else if (weaponId === 'phantom_blade') {
    const spectralMetal = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.2,
      metalness: 0.92,
      flatShading: true,
    });
    const jadeGlow = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0f766e,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.25, 8), handleMat);
    grip.position.y = 0.02;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.07), spectralMetal);
    guard.position.y = 0.15;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), jadeGlow);
    gem.position.set(0, 0.15, 0.045);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.96, 0.024), spectralMetal);
    blade.position.y = 0.63;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.86, 0.03), jadeGlow);
    core.position.y = 0.61;
    const tip = createTaperedBladePoint(0.085, 0.17, 0.024, spectralMetal);
    tip.position.y = 1.11;
    tipObject.position.set(0, 1.18, 0);
    g.add(grip, guard, gem, blade, core, tip, tipObject);
  } else if (weaponId === 'archlich_staff') {
    const ebonyMat = new THREE.MeshStandardMaterial({
      color: 0x261c33,
      roughness: 0.55,
      metalness: 0.35,
      flatShading: true,
    });
    const lichGlow = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x7e22ce,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.028, 1.08, 8),
      ebonyMat
    );
    shaft.position.y = 0.36;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.1, 6), goldMat);
    collar.position.y = 0.88;
    const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.03), goldMat);
    hornL.position.set(-0.065, 0.98, 0);
    hornL.rotation.z = -0.35;
    const hornR = hornL.clone();
    hornR.position.x = 0.065;
    hornR.rotation.z = 0.35;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), lichGlow);
    orb.position.y = 1.04;
    tipObject.position.set(0, 1.05, 0);
    g.add(shaft, collar, hornL, hornR, orb, tipObject);
  } else if (weaponId === 'wizard_staff') {
    const oakMat = new THREE.MeshStandardMaterial({
      color: 0x5c3820,
      roughness: 0.78,
      flatShading: true,
    });
    const staffGlow = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 1.05, 8),
      oakMat
    );
    shaft.position.y = 0.36;
    const cradleL = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.16, 0.03),
      goldMat
    );
    cradleL.position.set(-0.055, 0.94, 0);
    cradleL.rotation.z = -0.35;
    const cradleR = cradleL.clone();
    cradleR.position.x = 0.055;
    cradleR.rotation.z = 0.35;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), staffGlow);
    orb.position.y = 1.0;
    tipObject.position.set(0, 1.02, 0);
    g.add(shaft, cradleL, cradleR, orb, tipObject);
  } else {
    // Default short_sword (flush beveled blade point with exact blade thickness)
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.2, 8), handleMat);
    grip.position.y = 0.02;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.045), ironMat);
    guard.position.y = 0.12;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 0.02), ironMat);
    blade.position.y = 0.42;
    const tip = createTaperedBladePoint(0.055, 0.11, 0.02, ironMat);
    tip.position.y = 0.7;
    tipObject.position.set(0, 0.75, 0);
    g.add(grip, guard, blade, tip, tipObject);
  }

  return { group: g, tipObject };
}

export function createDervinModel(): THREE.Group {
  const group = new THREE.Group();
  addContactShadow(group, 0.6);

  const robeMat = new THREE.MeshStandardMaterial({
    color: 0x16295c,
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd6a856,
    roughness: 0.38,
    metalness: 0.65,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe6b898,
    roughness: 0.7,
    flatShading: true,
  });
  const beardMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.85,
    flatShading: true,
  });
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // Dark blue robe skirt + torso
  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.46, 1.32, 8),
    robeMat
  );
  robe.position.y = 0.66;
  robe.castShadow = true;
  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.27, 0.12, 8),
    trimMat
  );
  sash.position.y = 0.82;
  const mantle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.26, 0.24, 8),
    robeMat
  );
  mantle.position.y = 1.25;
  group.add(robe, sash, mantle);

  // Head + white beard
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), skinMat);
  head.position.y = 1.54;
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 5), beardMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 1.32, 0.12);
  group.add(head, beard);

  // Pointy dark blue wizard hat
  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.05, 10),
    robeMat
  );
  hatBrim.position.y = 1.69;
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.64, 8), robeMat);
  hatCone.position.set(0, 2.02, -0.02);
  hatCone.rotation.x = -0.1;
  const hatBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.23, 0.06, 8),
    trimMat
  );
  hatBand.position.y = 1.74;
  group.add(hatBrim, hatCone, hatBand);

  // Arms + Wizard Staff
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.12), robeMat);
  armL.position.set(-0.3, 1.08, 0.08);
  armL.rotation.x = -0.4;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.12), robeMat);
  armR.position.set(0.3, 1.12, 0.14);
  armR.rotation.x = -0.65;

  const staff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 1.65, 6),
    new THREE.MeshStandardMaterial({ color: 0x4f301b, roughness: 0.85 })
  );
  staff.position.set(0.34, 0.85, 0.3);
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), orbMat);
  orb.position.set(0.34, 1.75, 0.3);
  group.add(armL, armR, staff, orb);

  return group;
}

export function createLootMesh(
  kindOrIsGold: boolean | 'gold' | 'item' | 'rare' | 'jewel' | 'luckbox'
): THREE.Group {
  const kind =
    typeof kindOrIsGold === 'boolean'
      ? kindOrIsGold
        ? 'gold'
        : 'item'
      : kindOrIsGold;

  const g = new THREE.Group();
  addContactShadow(g, 0.35);

  if (kind === 'gold') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.9,
    });
    for (let i = 0; i < 4; i++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 8), goldMat);
      coin.position.set(((i % 2) - 0.5) * 0.14, 0.04 + Math.floor(i / 2) * 0.04, ((i % 3) - 1) * 0.06);
      g.add(coin);
    }
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.14, 1.3, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 0.65;
    g.add(beam);
  } else if (kind === 'luckbox') {
    const goldBodyMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      emissive: 0x713f12,
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.88,
      flatShading: true,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xca8a04,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.92,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.28), goldBodyMat);
    box.position.y = 0.13;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.07, 0.31), trimMat);
    lid.position.y = 0.27;
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.04), trimMat);
    clasp.position.set(0, 0.21, 0.15);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.2, 2.0, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 1.0;
    g.add(box, lid, clasp, beam);
  } else if (kind === 'jewel') {
    const jewelMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xdb2777,
      emissiveIntensity: 1.35,
      roughness: 0.15,
      metalness: 0.45,
      flatShading: true,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), jewelMat);
    gem.position.y = 0.26;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.2, 2.1, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf472b6,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 1.05;
    g.add(gem, beam);
  } else {
    const accentHex = kind === 'rare' ? 0x2dd4bf : 0x38bdf8;
    const chestMat = new THREE.MeshStandardMaterial({
      color: kind === 'rare' ? 0x28364a : 0x6b4226,
      roughness: 0.58,
      metalness: kind === 'rare' ? 0.45 : 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: kind === 'rare' ? 1.15 : 0.9,
      roughness: 0.3,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.28), chestMat);
    box.position.y = 0.14;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.3), trimMat);
    band.position.y = 0.22;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.18, kind === 'rare' ? 1.95 : 1.6, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: kind === 'rare' ? 0.35 : 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = kind === 'rare' ? 0.98 : 0.8;
    g.add(box, band, beam);
  }

  return g;
}

function getArmorSetColor(itemId: string): {
  main: number;
  accent: number;
  emissive: number;
  metalness: number;
  roughness: number;
} {
  if (itemId.startsWith('leather_')) {
    return { main: 0x7c4a26, accent: 0xc2935b, emissive: 0x000000, metalness: 0.12, roughness: 0.78 };
  }
  if (itemId.startsWith('chainmail_')) {
    return { main: 0x8b95a5, accent: 0x475569, emissive: 0x000000, metalness: 0.75, roughness: 0.35 };
  }
  if (itemId.startsWith('steel_plate_')) {
    return { main: 0xcbd5e1, accent: 0xd97706, emissive: 0x1e293b, metalness: 0.92, roughness: 0.22 };
  }
  if (itemId === 'wraithguard_armor') {
    return { main: 0x1e3a4c, accent: 0x2dd4bf, emissive: 0x0f766e, metalness: 0.85, roughness: 0.24 };
  }
  if (itemId === 'crypt_shroud') {
    return { main: 0x2a1c42, accent: 0xc084fc, emissive: 0x581c87, metalness: 0.35, roughness: 0.42 };
  }
  if (itemId === 'magical_robes') {
    return { main: 0x1e3a8a, accent: 0x60a5fa, emissive: 0x1d4ed8, metalness: 0.2, roughness: 0.55 };
  }
  if (itemId.startsWith('bone_')) {
    return { main: 0xd6cfc0, accent: 0x6d28d9, emissive: 0x3b0764, metalness: 0.15, roughness: 0.6 };
  }
  // Crystal Armor
  return { main: 0x38bdf8, accent: 0xe0f2fe, emissive: 0x0369a1, metalness: 0.45, roughness: 0.18 };
}

export function createItemModel3D(itemId: string): THREE.Group {
  const root = new THREE.Group();

  // Weapons reuse createWeaponViewModel centered cleanly
  if (
    itemId === 'short_sword' ||
    itemId === 'hand_axe' ||
    itemId === 'iron_scepter' ||
    itemId === 'long_sword' ||
    itemId === 'black_sword' ||
    itemId === 'phantom_blade' ||
    itemId === 'wizard_staff' ||
    itemId === 'archlich_staff'
  ) {
    const { group } = createWeaponViewModel(itemId);
    group.position.set(0, -0.52, 0);
    group.rotation.z = -0.35;
    root.add(group);
    return root;
  }

  // Jewels of Bless & Soul
  if (itemId === 'jewel_of_bless' || itemId === 'jewel_of_soul') {
    const isBless = itemId === 'jewel_of_bless';
    const crystalMat = new THREE.MeshStandardMaterial({
      color: isBless ? 0xf472b6 : 0xa855f7,
      emissive: isBless ? 0xbe185d : 0x6b21a8,
      emissiveIntensity: 0.95,
      roughness: 0.12,
      metalness: 0.35,
      flatShading: true,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: isBless ? 0xfacc15 : 0xcbd5e1,
      metalness: 0.9,
      roughness: 0.2,
    });
    const crystal = new THREE.Mesh(
      isBless ? new THREE.IcosahedronGeometry(0.36, 0) : new THREE.OctahedronGeometry(0.38, 0),
      crystalMat
    );
    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 6, 18), ringMat);
    orbitRing.rotation.x = Math.PI * 0.38;
    orbitRing.rotation.y = 0.35;
    root.add(crystal, orbitRing);
    return root;
  }

  // Knight Skill Orbs
  if (itemId.startsWith('orb_')) {
    const orbHex =
      itemId === 'orb_twisting_slash'
        ? 0xfb923c
        : itemId === 'orb_death_stab'
          ? 0xef4444
          : 0xfacc15;
    const coreMat = new THREE.MeshStandardMaterial({
      color: orbHex,
      emissive: orbHex,
      emissiveIntensity: 1.0,
      roughness: 0.18,
      metalness: 0.25,
      flatShading: true,
    });
    const cageMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.88,
      roughness: 0.25,
    });
    const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.33, 1), coreMat);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 6, 18), cageMat);
    ring1.rotation.x = Math.PI * 0.35;
    const ring2 = ring1.clone();
    ring2.rotation.y = Math.PI * 0.45;
    root.add(sphere, ring1, ring2);
    return root;
  }

  // Potions
  if (itemId.endsWith('_potion')) {
    const colorMap: Record<string, { liquid: number; glow: number }> = {
      health_potion: { liquid: 0xef4444, glow: 0x991b1b },
      mana_potion: { liquid: 0x3b82f6, glow: 0x1e3a8a },
      fury_potion: { liquid: 0xf59e0b, glow: 0x92400e },
      ironskin_potion: { liquid: 0x94a3b8, glow: 0x334155 },
    };
    const cfg = colorMap[itemId] ?? colorMap.health_potion;
    const glassMat = new THREE.MeshStandardMaterial({
      color: cfg.liquid,
      emissive: cfg.glow,
      emissiveIntensity: 0.6,
      roughness: 0.15,
      metalness: 0.15,
    });
    const corkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });

    const bulb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), glassMat);
    bulb.position.y = -0.14;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.28, 8), glassMat);
    neck.position.y = 0.24;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 8), glassMat);
    rim.position.y = 0.39;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.14, 8), corkMat);
    cork.position.y = 0.47;
    root.add(bulb, neck, rim, cork);
    return root;
  }

  // Spell Books / Scrolls
  if (itemId.startsWith('book_')) {
    const bookColors: Record<string, { cover: number; rune: number }> = {
      book_frostbite: { cover: 0x0c4a6e, rune: 0x38bdf8 },
      book_flames: { cover: 0x7c2d12, rune: 0xf97316 },
      book_energy_beam: { cover: 0x4c1d95, rune: 0xc084fc },
      book_poison: { cover: 0x14532d, rune: 0x4ade80 },
    };
    const c = bookColors[itemId] ?? bookColors.book_frostbite;
    const coverMat = new THREE.MeshStandardMaterial({
      color: c.cover,
      roughness: 0.65,
      flatShading: true,
    });
    const pagesMat = new THREE.MeshStandardMaterial({ color: 0xf1e6cc, roughness: 0.85 });
    const runeMat = new THREE.MeshStandardMaterial({
      color: c.rune,
      emissive: c.rune,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    });

    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.16), pagesMat);
    const coverFront = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.78, 0.05), coverMat);
    coverFront.position.z = 0.1;
    const coverBack = coverFront.clone();
    coverBack.position.z = -0.1;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.24), coverMat);
    spine.position.x = -0.28;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), runeMat);
    gem.position.set(0.04, 0, 0.14);
    root.add(pages, coverFront, coverBack, spine, gem);
    root.rotation.set(0.2, -0.35, 0.1);
    return root;
  }

  // Box of Luck (Tasteful gilded coffer with trim bands & keyhole clasp)
  if (itemId === 'box_of_luck') {
    const goldBoxMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      emissive: 0x6b4408,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.28,
      flatShading: true,
    });
    const darkGoldMat = new THREE.MeshStandardMaterial({
      color: 0x785012,
      metalness: 0.8,
      roughness: 0.38,
      flatShading: true,
    });
    const claspMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.65,
      metalness: 0.92,
      roughness: 0.18,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.44), goldBoxMat);
    base.position.y = -0.06;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.13, 0.48), goldBoxMat);
    lid.position.y = 0.17;
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.36), darkGoldMat);
    topCap.position.y = 0.27;
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.49), darkGoldMat);
    strapL.position.set(-0.18, 0.04, 0);
    const strapR = strapL.clone();
    strapR.position.x = 0.18;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.06), claspMat);
    lock.position.set(0, 0.08, 0.23);
    root.add(base, lid, topCap, strapL, strapR, lock);
    root.rotation.set(0.25, -0.45, 0);
    return root;
  }

  // Rings
  if (itemId.startsWith('ring_')) {
    const gemHex =
      itemId === 'ring_of_magic'
        ? 0x38bdf8
        : itemId === 'ring_of_vitality'
          ? 0xef4444
          : itemId === 'ring_of_luck'
            ? 0x2dd4bf
            : 0x94a3b8;
    const bandMat = new THREE.MeshStandardMaterial({
      color: itemId === 'ring_of_iron' ? 0x64748b : 0xfacc15,
      metalness: 0.9,
      roughness: 0.22,
    });
    const gemMat = new THREE.MeshStandardMaterial({
      color: gemHex,
      emissive: gemHex,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 8, 18), bandMat);
    band.rotation.x = Math.PI * 0.28;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), gemMat);
    gem.position.set(0, 0.24, 0.22);
    root.add(band, gem);
    return root;
  }

  // Pendants
  if (itemId.startsWith('pendant_')) {
    const gemHex =
      itemId === 'pendant_of_wisdom'
        ? 0x38bdf8
        : itemId === 'pendant_of_lightning'
          ? 0x22d3ee
          : 0xf97316;
    const chainMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.9,
      roughness: 0.25,
    });
    const gemMat = new THREE.MeshStandardMaterial({
      color: gemHex,
      emissive: gemHex,
      emissiveIntensity: 1.0,
      roughness: 0.15,
    });
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.032, 6, 16, Math.PI * 1.45),
      chainMat
    );
    chain.rotation.z = -Math.PI * 0.22;
    chain.position.y = 0.15;
    const medallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), gemMat);
    medallion.position.y = -0.22;
    root.add(chain, medallion);
    return root;
  }

  // Armor Pieces (helm, armor, pants, gloves)
  const palette = getArmorSetColor(itemId);
  const mainMat = new THREE.MeshStandardMaterial({
    color: palette.main,
    emissive: palette.emissive,
    emissiveIntensity: 0.45,
    metalness: palette.metalness,
    roughness: palette.roughness,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.accent,
    metalness: 0.65,
    roughness: 0.3,
    flatShading: true,
  });

  if (itemId.endsWith('_helm')) {
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.46, 8), mainMat);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.22), accentMat);
    visor.position.set(0, -0.02, 0.25);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.54), accentMat);
    crest.position.set(0, 0.28, -0.02);
    root.add(dome, visor, crest);
    return root;
  }

  if (itemId.endsWith('_pants')) {
    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.32), accentMat);
    waist.position.y = 0.28;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.68, 7), mainMat);
    legL.position.set(-0.18, -0.14, 0);
    const legR = legL.clone();
    legR.position.x = 0.18;
    root.add(waist, legL, legR);
    return root;
  }

  if (itemId.endsWith('_gloves')) {
    const cuffL = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.34, 7), accentMat);
    cuffL.position.set(-0.22, -0.06, 0);
    const fistL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), mainMat);
    fistL.position.set(-0.22, 0.2, 0);
    const cuffR = cuffL.clone();
    cuffR.position.x = 0.22;
    const fistR = fistL.clone();
    fistR.position.x = 0.22;
    root.add(cuffL, fistL, cuffR, fistR);
    return root;
  }

  // Armor Chest / Magical Robes
  if (itemId === 'magical_robes') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.5, 0.72, 8), mainMat);
    skirt.position.y = -0.16;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.44, 0.32), mainMat);
    chest.position.y = 0.26;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.34), accentMat);
    trim.position.y = 0.08;
    root.add(skirt, chest, trim);
    return root;
  }

  // Standard Cuirass / Chest Armor
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.68, 0.36), mainMat);
  const pauldronL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), accentMat);
  pauldronL.position.set(-0.4, 0.24, 0);
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.4;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.38), accentMat);
  belt.position.y = -0.24;
  root.add(chest, pauldronL, pauldronR, belt);
  return root;
}

export interface PlayerAvatarRig {
  group: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  headGroup: THREE.Group;
}

function makeGearMaterial(itemId: string, upgradeLevel = 0): {
  main: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
} {
  const p = getArmorSetColor(itemId);
  const highPlus = upgradeLevel >= 7;
  return {
    main: new THREE.MeshStandardMaterial({
      color: p.main,
      emissive: highPlus ? 0xd97706 : p.emissive,
      emissiveIntensity: highPlus ? 0.38 : p.emissive ? 0.35 : 0,
      metalness: p.metalness,
      roughness: p.roughness,
      flatShading: true,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: p.accent,
      emissive: highPlus ? 0xfacc15 : 0x000000,
      emissiveIntensity: highPlus ? 0.28 : 0,
      metalness: 0.68,
      roughness: 0.28,
      flatShading: true,
    }),
  };
}

export function createPlayerAvatarModel(
  playerClass: PlayerClass,
  equipment: EquipmentState,
  upgrades: EquipmentUpgrades,
  colorVariant?: { torso: number; pants: number; hair: number }
): PlayerAvatarRig {
  const group = new THREE.Group();
  addContactShadow(group, 0.56);

  const isWizard = playerClass === 'wizard';
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe6b898,
    roughness: 0.7,
    flatShading: true,
  });

  const knightTorsoColors = [0x4b2a24, 0x2563eb, 0xdc2626];
  const wizardTorsoColors = [0x1e2c52, 0x7e22ce, 0x065f46];
  const pantsColors = [0x111827, 0x312e81, 0x57534e];
  const knightHairColors = [0x3b2618, 0xd97706, 0x52525b];
  const wizardHairColors = [0xcbd5e1, 0xf59e0b, 0x9333ea];

  const tIdx = colorVariant?.torso ?? 0;
  const pIdx = colorVariant?.pants ?? 0;
  const hIdx = colorVariant?.hair ?? 0;

  const torsoColor = isWizard
    ? wizardTorsoColors[tIdx % wizardTorsoColors.length]
    : knightTorsoColors[tIdx % knightTorsoColors.length];
  const pantsColor = pantsColors[pIdx % pantsColors.length];
  const hairColor = isWizard
    ? wizardHairColors[hIdx % wizardHairColors.length]
    : knightHairColors[hIdx % knightHairColors.length];

  const baseClothMat = new THREE.MeshStandardMaterial({
    color: torsoColor,
    roughness: 0.85,
    flatShading: true,
  });
  const customPantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.85,
    flatShading: true,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x111113, // Boots stay black
    roughness: 0.88,
    flatShading: true,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.78,
    flatShading: true,
  });

  // Legs + Pants gear
  const pantsMatObj = equipment.pants
    ? makeGearMaterial(equipment.pants, upgrades.pants ?? 0)
    : null;

  const makeLeg = (xPos: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, 0.76, 0);

    const thighMat = pantsMatObj ? pantsMatObj.main : customPantsMat;
    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.44, 0.21),
      thighMat
    );
    thigh.position.y = -0.22;
    thigh.castShadow = true;

    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.34, 0.24),
      pantsMatObj ? pantsMatObj.accent : bootMat
    );
    boot.position.set(0, -0.58, 0.02);
    boot.castShadow = true;

    legPivot.add(thigh, boot);
    return legPivot;
  };

  const leftLegPivot = makeLeg(-0.15);
  const rightLegPivot = makeLeg(0.15);
  group.add(leftLegPivot, rightLegPivot);

  // Pelvis / Belt
  const waistMat = pantsMatObj ? pantsMatObj.accent : customPantsMat;
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.28), waistMat);
  pelvis.position.y = 0.82;
  group.add(pelvis);

  // Torso + Armor Chest / Magical Robes
  const armorId = equipment.armor;
  const armorMatObj = armorId
    ? makeGearMaterial(armorId, upgrades.armor ?? 0)
    : null;

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.56, 0.3),
    armorMatObj ? armorMatObj.main : baseClothMat
  );
  torso.position.y = 1.15;
  torso.castShadow = true;
  group.add(torso);

  if (armorId && armorMatObj) {
    if (armorId === 'magical_robes' || armorId === 'crypt_shroud') {
      // Flowing robe skirt & arcane trim collar
      const robeSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.44, 0.68, 8),
        armorMatObj.main
      );
      robeSkirt.position.y = 0.52;
      robeSkirt.castShadow = true;
      const trimSash = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.1, 0.33),
        armorMatObj.accent
      );
      trimSash.position.y = 0.88;
      const mantle = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.14, 0.34),
        armorMatObj.accent
      );
      mantle.position.y = 1.38;
      group.add(robeSkirt, trimSash, mantle);
    } else {
      // Knight/Bone/Crystal Chestplate + Pauldrons + Belt
      const chestTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.12, 0.33),
        armorMatObj.accent
      );
      chestTrim.position.y = 0.92;
      const pauldronSize =
        armorId.startsWith('steel_plate_') || armorId === 'wraithguard_armor'
          ? 0.22
          : 0.17;
      const pauldronL = new THREE.Mesh(
        new THREE.DodecahedronGeometry(pauldronSize, 0),
        armorMatObj.accent
      );
      pauldronL.position.set(-0.34, 1.38, 0);
      const pauldronR = pauldronL.clone();
      pauldronR.position.x = 0.34;
      group.add(chestTrim, pauldronL, pauldronR);
    }
  }

  // Head + Helm
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.58, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  if (equipment.helm) {
    const helmMatObj = makeGearMaterial(equipment.helm, upgrades.helm ?? 0);
    const helmDome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.22, 0.32, 8),
      helmMatObj.main
    );
    helmDome.position.y = 0.05;
    const helmVisor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.14),
      helmMatObj.accent
    );
    helmVisor.position.set(0, 0.02, 0.14);
    headGroup.add(helmDome, helmVisor);

    if (
      equipment.helm.startsWith('steel_plate_') ||
      equipment.helm.startsWith('bone_') ||
      equipment.helm.startsWith('crystal_')
    ) {
      const crest = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.16, 0.34),
        helmMatObj.accent
      );
      crest.position.set(0, 0.23, -0.02);
      headGroup.add(crest);
    }
  } else {
    // Exposed head hair (or Wizard brim hat if none? Keep hair clean so equipping helm stands out!)
    const hairTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.33, 0.11, 0.33),
      hairMat
    );
    hairTop.position.set(0, 0.14, -0.01);
    const hairBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.1),
      hairMat
    );
    hairBack.position.set(0, 0.02, -0.13);
    headGroup.add(hairTop, hairBack);
  }
  group.add(headGroup);

  // Arms + Gloves + Equipped Weapon
  const glovesMatObj = equipment.gloves
    ? makeGearMaterial(equipment.gloves, upgrades.gloves ?? 0)
    : null;
  const sleeveMat = armorMatObj ? armorMatObj.main : baseClothMat;

  const makeArm = (xPos: number, withWeapon: boolean): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xPos, 1.36, 0);

    const upperArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.3, 0.16),
      sleeveMat
    );
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;

    const forearm = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.26, 0.15),
      glovesMatObj ? glovesMatObj.main : skinMat
    );
    forearm.position.y = -0.38;

    armPivot.add(upperArm, forearm);

    if (glovesMatObj) {
      const cuff = new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.12, 0.18),
        glovesMatObj.accent
      );
      cuff.position.y = -0.45;
      armPivot.add(cuff);
    }

    if (withWeapon && equipment.weapon) {
      const { group: weaponMesh } = createWeaponViewModel(equipment.weapon);
      weaponMesh.scale.setScalar(0.92);
      weaponMesh.position.set(0, -0.48, 0.06);
      weaponMesh.rotation.set(Math.PI * 0.42, 0, 0);
      armPivot.add(weaponMesh);
    }

    return armPivot;
  };

  const leftArmPivot = makeArm(-0.35, false);
  const rightArmPivot = makeArm(0.35, true);
  group.add(leftArmPivot, rightArmPivot);

  return {
    group,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    headGroup,
  };
}


