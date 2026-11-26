import * as THREE from 'three';
import {
  createAnvilProp,
  createBarmaidModel,
  createBlacksmithModel,
  createDervinModel,
  createPortalArch,
  createStreetLamp,
  createTavernChair,
  createTavernTable,
  createWallTorch,
} from './models';
import { TextureBundle } from './textures';
import { MapId, MinimapFloorRect, MonsterKind } from './types';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  blocksProjectiles?: boolean;
}

export interface ChairSpot {
  id: string;
  position: THREE.Vector3;
  lookYaw: number;
}

export interface PortalSpot {
  id: string;
  position: THREE.Vector3;
  targetMap: MapId;
  label: string;
  swirlMesh: THREE.Mesh;
}

export interface MonsterSpawnPoint {
  id: string;
  kind: MonsterKind;
  position: THREE.Vector3;
}

export interface DayNightRig {
  sunMesh: THREE.Mesh;
  sunCorona: THREE.Mesh;
  moonMesh: THREE.Mesh;
  moonHalo: THREE.Mesh;
  starPoints: THREE.Points;
  starMat: THREE.PointsMaterial;
  cloudsGroup: THREE.Group;
  cloudMeshes: THREE.Object3D[];
}

export interface BuiltMapData {
  id: MapId;
  root: THREE.Group;
  colliders: ColliderBox[];
  fpsOnlyMeshes: THREE.Object3D[];
  floorRects?: MinimapFloorRect[];
  playerSpawn: THREE.Vector3;
  playerSpawnYaw: number;
  barmaidAnchor: THREE.Vector3 | null;
  barmaidHeadAnchor: THREE.Vector3 | null;
  blacksmithAnchor: THREE.Vector3 | null;
  dervinAnchor: THREE.Vector3 | null;
  chairs: ChairSpot[];
  portals: PortalSpot[];
  monsterSpawns: MonsterSpawnPoint[];
  torchFlames: THREE.Mesh[];
  pointLights: THREE.PointLight[];
  skyGroup?: THREE.Group;
  dayNightRig?: DayNightRig;
  treeCrownMaterial?: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function addCollider(
  colliders: ColliderBox[],
  cx: number,
  cz: number,
  w: number,
  d: number
): void {
  colliders.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
  });
}

function addBoxMesh(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  colliders?: ColliderBox[],
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  if (colliders) {
    addCollider(colliders, x, z, w, d);
  }
  return mesh;
}

function createGableTriangleMesh(
  halfSpan: number,
  peakHeight: number,
  depth: number,
  mat: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-halfSpan, 0);
  shape.lineTo(halfSpan, 0);
  shape.lineTo(0, peakHeight);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildTownMap(textures: TextureBundle): BuiltMapData {
  const root = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const fpsOnlyMeshes: THREE.Object3D[] = [];
  const chairs: ChairSpot[] = [];
  const portals: PortalSpot[] = [];
  const torchFlames: THREE.Mesh[] = [];
  const pointLights: THREE.PointLight[] = [];
  const monsterSpawns: MonsterSpawnPoint[] = [];

  // Materials
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleMap,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.04,
    color: 0xffffff,
    roughness: 0.85,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grassNightMap,
    color: 0xffffff,
    roughness: 0.95,
  });
  const dirtPathMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f24,
    roughness: 0.95,
  });
  const creekWaterMat = new THREE.MeshStandardMaterial({
    color: 0x163856,
    emissive: 0x09192b,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.35,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWallMap,
    bumpMap: textures.stoneWallBump,
    bumpScale: 0.05,
    color: 0xffffff,
    roughness: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    color: 0xffffff,
    roughness: 0.82,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plasterMap,
    color: 0xffffff,
    roughness: 0.85,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofSlateMap,
    color: 0xffffff,
    roughness: 0.72,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x323642,
    roughness: 0.85,
    flatShading: true,
  });
  const mossyRockMat = new THREE.MeshStandardMaterial({
    color: 0x3b4440,
    roughness: 0.9,
    flatShading: true,
  });

  // 1. Sky: Clear night/day sky with stars + orbiting Sun & Moon + volumetric drifting clouds
  const skyGroup = new THREE.Group();
  const starCount = 480;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * (Math.PI * 0.46);
    const r = 160;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = Math.max(18, r * Math.cos(phi));
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe6efff,
    size: 0.95,
    sizeAttenuation: true,
    fog: false,
    transparent: true,
    opacity: 1.0,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  skyGroup.add(starPoints);

  // Golden Sun + warm solar corona
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff199, fog: false })
  );
  sunMesh.position.set(28, -72, 105); // starts below horizon for night start
  const sunCoronaCanvas = document.createElement('canvas');
  sunCoronaCanvas.width = 128;
  sunCoronaCanvas.height = 128;
  const sCtx = sunCoronaCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 14, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(255, 225, 120, 0.45)');
  sGrad.addColorStop(0.4, 'rgba(251, 146, 60, 0.22)');
  sGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const sunCoronaTex = new THREE.CanvasTexture(sunCoronaCanvas);
  sunCoronaTex.colorSpace = THREE.SRGBColorSpace;
  const sunCorona = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 28),
    new THREE.MeshBasicMaterial({
      map: sunCoronaTex,
      transparent: true,
      fog: false,
      depthWrite: false,
    })
  );
  sunCorona.position.copy(sunMesh.position);
  sunCorona.lookAt(0, 0, 0);
  skyGroup.add(sunMesh, sunCorona);

  // Moon + soft radial lunar glow
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xf4f7ff, fog: false })
  );
  moonMesh.position.set(-28, 72, -105);
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const hCtx = haloCanvas.getContext('2d')!;
  const hGrad = hCtx.createRadialGradient(64, 64, 16, 64, 64, 62);
  hGrad.addColorStop(0, 'rgba(186, 214, 255, 0.38)');
  hGrad.addColorStop(0.5, 'rgba(147, 197, 253, 0.14)');
  hGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
  hCtx.fillStyle = hGrad;
  hCtx.fillRect(0, 0, 128, 128);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  const moonHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      fog: false,
      depthWrite: false,
    })
  );
  moonHalo.position.copy(moonMesh.position);
  moonHalo.lookAt(0, 0, 0);
  skyGroup.add(moonMesh, moonHalo);

  // Volumetric puffy drifting clouds
  const cloudsGroup = new THREE.Group();
  const cloudMeshes: THREE.Object3D[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xd9e4f2,
    roughness: 0.95,
    metalness: 0.05,
    flatShading: true,
  });

  const cloudConfigs: [number, number, number, number, number][] = [
    [-65, 54, -40, 1.4, 0.9],
    [10, 58, -60, 1.6, 1.1],
    [70, 52, -20, 1.2, 0.8],
    [-40, 59, 25, 1.8, 1.2],
    [45, 55, 45, 1.5, 0.95],
    [-75, 62, 75, 1.3, 0.85],
    [15, 56, 85, 1.7, 1.05],
    [80, 60, 10, 1.4, 0.9],
    [-15, 63, -80, 1.9, 1.15],
  ];

  cloudConfigs.forEach(([cx, cy, cz, sc, speed], cIdx) => {
    const cloud = new THREE.Group();
    // 3-4 connected low-poly cloud puffs
    const puff1 = new THREE.Mesh(new THREE.DodecahedronGeometry(4.2 * sc, 0), cloudMat);
    puff1.scale.set(1.4, 0.75, 1.0);
    const puff2 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2 * sc, 0), cloudMat);
    puff2.position.set(3.5 * sc, 0.3 * sc, 0);
    puff2.scale.set(1.2, 0.7, 0.9);
    const puff3 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.0 * sc, 0), cloudMat);
    puff3.position.set(-3.2 * sc, -0.2 * sc, 0.4 * sc);
    puff3.scale.set(1.1, 0.65, 0.85);
    cloud.add(puff1, puff2, puff3);
    cloud.position.set(cx, cy, cz);
    cloud.userData = { speed, initialZ: cz, seed: cIdx };
    cloudsGroup.add(cloud);
    cloudMeshes.push(cloud);
  });
  skyGroup.add(cloudsGroup);
  root.add(skyGroup);

  // 2. Extended open-world terrain surrounding the entire town + courtyard cobbles
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), grassMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.04, 10);
  outerGround.receiveShadow = true;
  root.add(outerGround);

  const courtyard = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), cobbleMat);
  courtyard.rotation.x = -Math.PI / 2;
  courtyard.position.y = 0;
  courtyard.receiveShadow = true;
  root.add(courtyard);

  // 3. Tall Stone Town Perimeter Walls (x/z = +/- 26) with OPEN SOUTH GATE at x in [-3.5, 3.5], z = +26
  const wallH = 6.5;
  const wallT = 2.0;
  // North, West, East full walls
  addBoxMesh(root, 54, wallH, wallT, 0, wallH / 2, -26, wallMat, colliders);
  addBoxMesh(root, wallT, wallH, 54, -26, wallH / 2, 0, wallMat, colliders);
  addBoxMesh(root, wallT, wallH, 54, 26, wallH / 2, 0, wallMat, colliders);

  // South wall split around 7m open gatehouse (x in [-3.5, 3.5])
  addBoxMesh(root, 22.5, wallH, wallT, -14.75, wallH / 2, 26, wallMat, colliders);
  addBoxMesh(root, 22.5, wallH, wallT, 14.75, wallH / 2, 26, wallMat, colliders);

  // Twin South Gatehouse Bastions + Archway + Open Oak Gate Doors
  const gateTowerL = addBoxMesh(root, 2.3, 8.2, 3.0, -4.4, 4.1, 26, darkStoneMat, colliders);
  const gateTowerR = addBoxMesh(root, 2.3, 8.2, 3.0, 4.4, 4.1, 26, darkStoneMat, colliders);
  addBoxMesh(root, 2.7, 0.5, 3.4, -4.4, 8.3, 26, wallMat, undefined, false, false);
  addBoxMesh(root, 2.7, 0.5, 3.4, 4.4, 8.3, 26, wallMat, undefined, false, false);
  void gateTowerL;
  void gateTowerR;

  const gateLintel = addBoxMesh(root, 8.6, 1.9, 2.3, 0, 5.55, 26, wallMat, undefined, true, true);
  fpsOnlyMeshes.push(gateLintel);

  // Swung-open oak gate leaves
  const doorGeo = new THREE.BoxGeometry(2.6, 4.2, 0.28);
  const doorL = new THREE.Mesh(doorGeo, woodMat);
  doorL.position.set(-3.9, 2.1, 27.9);
  doorL.rotation.y = 0.88;
  doorL.castShadow = true;
  const doorR = new THREE.Mesh(doorGeo, woodMat);
  doorR.position.set(3.9, 2.1, 27.9);
  doorR.rotation.y = -0.88;
  doorR.castShadow = true;
  root.add(doorL, doorR);

  // Gatehouse torches (visible from town & forest)
  const gateTorchCoords: [number, number, number][] = [
    [-3.35, 3.1, 24.45],
    [3.35, 3.1, 24.45],
    [-3.35, 3.1, 27.55],
    [3.35, 3.1, 27.55],
  ];
  gateTorchCoords.forEach(([tx, ty, tz]) => {
    const { group: t, flame } = createWallTorch();
    t.position.set(tx, ty, tz);
    t.rotation.y = tz < 26 ? Math.PI : 0;
    root.add(t);
    torchFlames.push(flame);
  });
  const gateLight = new THREE.PointLight(0xff9c3b, 20, 18, 1.6);
  gateLight.position.set(0, 4.2, 26.5);
  root.add(gateLight);
  pointLights.push(gateLight);

  // Wall stone buttresses & foundation plinths
  for (let b = -18; b <= 18; b += 9) {
    addBoxMesh(root, 1.1, wallH - 0.6, 0.7, b, (wallH - 0.6) / 2, -24.75, darkStoneMat, undefined, false, true);
    if (Math.abs(b) > 5) {
      addBoxMesh(root, 1.1, wallH - 0.6, 0.7, b, (wallH - 0.6) / 2, 24.75, darkStoneMat, undefined, false, true);
    }
    addBoxMesh(root, 0.7, wallH - 0.6, 1.1, -24.75, (wallH - 0.6) / 2, b, darkStoneMat, undefined, false, true);
    addBoxMesh(root, 0.7, wallH - 0.6, 1.1, 24.75, (wallH - 0.6) / 2, b, darkStoneMat, undefined, false, true);
  }

  // Corner Watchtowers with stepped bases & cornices
  const corners: [number, number][] = [
    [-26, -26],
    [26, -26],
    [-26, 26],
    [26, 26],
  ];
  corners.forEach(([cx, cz]) => {
    addBoxMesh(root, 5.0, 1.2, 5.0, cx, 0.6, cz, darkStoneMat, undefined, false, true);
    addBoxMesh(root, 4.4, 9.2, 4.4, cx, 4.6, cz, darkStoneMat, colliders);
    addBoxMesh(root, 4.85, 0.55, 4.85, cx, 9.15, cz, wallMat, undefined, false, false);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.2, 4), roofMat);
    roof.position.set(cx, 10.95, cz);
    roof.rotation.y = Math.PI / 4;
    root.add(roof);
  });

  // Battlement crenels along top of walls (skipping South Gate opening)
  for (let i = -22; i <= 22; i += 4) {
    addBoxMesh(root, 1.8, 1.0, 0.7, i, wallH + 0.5, -26.5, darkStoneMat, undefined, false, false);
    if (Math.abs(i) > 5) {
      addBoxMesh(root, 1.8, 1.0, 0.7, i, wallH + 0.5, 26.5, darkStoneMat, undefined, false, false);
    }
    addBoxMesh(root, 0.7, 1.0, 1.8, -26.5, wallH + 0.5, i, darkStoneMat, undefined, false, false);
    addBoxMesh(root, 0.7, 1.0, 1.8, 26.5, wallH + 0.5, i, darkStoneMat, undefined, false, false);
  }

  // 4. Central Courtyard Stone Well with Solidly Supported Timber Canopy
  const wellGroup = new THREE.Group();
  const wellApron = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.45, 0.14, 10),
    darkStoneMat
  );
  wellApron.position.y = 0.07;
  const wellRim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.65, 1.82, 0.92, 10),
    wallMat
  );
  wellRim.position.y = 0.5;
  const wellCap = new THREE.Mesh(
    new THREE.TorusGeometry(1.65, 0.14, 6, 12),
    darkStoneMat
  );
  wellCap.rotation.x = Math.PI / 2;
  wellCap.position.y = 0.96;
  const wellWater = new THREE.Mesh(
    new THREE.CircleGeometry(1.42, 10),
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.15,
      metalness: 0.35,
    })
  );
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.y = 0.78;
  // Posts embed into rim (y=0.77..3.52) and join solid crossbeam + kingpost under the roof
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.75, 0.18), woodMat);
  postL.position.set(-1.45, 2.15, 0);
  const postR = postL.clone();
  postR.position.x = 1.45;
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.16, 0.22), woodMat);
  crossBeam.position.set(0, 3.3, 0);
  const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.18), woodMat);
  kingPost.position.set(0, 3.55, 0);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.9, 6), woodMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, 2.35, 0);

  const roofSlopeA = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.55), roofMat);
  roofSlopeA.position.set(0, 3.38, 0.56);
  roofSlopeA.rotation.x = 0.55;
  const roofSlopeB = roofSlopeA.clone();
  roofSlopeB.position.z = -0.56;
  roofSlopeB.rotation.x = -0.55;
  const wellRidge = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.14, 0.18), woodMat);
  wellRidge.position.set(0, 3.76, 0);

  wellGroup.add(
    wellApron,
    wellRim,
    wellCap,
    wellWater,
    postL,
    postR,
    crossBeam,
    kingPost,
    axle,
    roofSlopeA,
    roofSlopeB,
    wellRidge
  );
  wellGroup.position.set(0, 0, 2);
  root.add(wellGroup);
  addCollider(colliders, 0, 2, 3.6, 3.6);

  // 5. Cozy Medieval Tavern (West side: x from -21 to -10, z from -6 to +6)
  const tavernPlinth = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.2, 12.6), darkStoneMat);
  tavernPlinth.position.set(-15.5, 0.05, 0);
  tavernPlinth.receiveShadow = true;
  root.add(tavernPlinth);

  const tavernFloor = new THREE.Mesh(new THREE.BoxGeometry(11, 0.06, 12), woodMat);
  tavernFloor.position.set(-15.5, 0.09, 0);
  tavernFloor.receiveShadow = true;
  root.add(tavernFloor);

  // Tavern Walls (open doorway on East wall facing courtyard: z in [-1.7, 1.7])
  const tavH = 4.2;
  addBoxMesh(root, 11, tavH, 0.45, -15.5, tavH / 2, -6, plasterMat, colliders); // North
  addBoxMesh(root, 11, tavH, 0.45, -15.5, tavH / 2, 6, plasterMat, colliders); // South
  addBoxMesh(root, 0.45, tavH, 12, -21, tavH / 2, 0, plasterMat, colliders); // West back wall
  // East front wall split around 3.4m doorway
  addBoxMesh(root, 0.45, tavH, 4.3, -10, tavH / 2, -3.85, plasterMat, colliders);
  addBoxMesh(root, 0.45, tavH, 4.3, -10, tavH / 2, 3.85, plasterMat, colliders);
  // Corner timber posts
  const cornerPostCoords: [number, number][] = [
    [-21, -6],
    [-21, 6],
    [-10, -6],
    [-10, 6],
  ];
  cornerPostCoords.forEach(([px, pz]) => {
    addBoxMesh(root, 0.56, tavH + 0.18, 0.56, px, tavH / 2, pz, woodMat);
  });
  // Doorway timber framing & hanging signboard
  addBoxMesh(root, 0.58, 1.1, 3.8, -10, 3.65, 0, woodMat);
  addBoxMesh(root, 0.52, 3.2, 0.35, -10, 1.6, -1.85, woodMat);
  addBoxMesh(root, 0.52, 3.2, 0.35, -10, 1.6, 1.85, woodMat);
  addBoxMesh(root, 0.9, 0.12, 0.12, -9.4, 3.85, 2.25, darkStoneMat);
  addBoxMesh(root, 0.08, 0.58, 0.88, -9.05, 3.42, 2.25, woodMat);

  // Sealed Gabled Pitched Roof (eaves sit flush at y>=4.2, front/back gable triangles fill above walls)
  const eavePlateN = addBoxMesh(root, 11.45, 0.34, 0.48, -15.5, 4.37, -6, woodMat, undefined, false, true);
  const eavePlateS = addBoxMesh(root, 11.45, 0.34, 0.48, -15.5, 4.37, 6, woodMat, undefined, false, true);

  const gableLeft = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.26, 7.25), roofMat);
  gableLeft.position.set(-15.5, 5.68, -3.35);
  gableLeft.rotation.x = -0.405;
  const gableRight = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.26, 7.25), roofMat);
  gableRight.position.set(-15.5, 5.68, 3.35);
  gableRight.rotation.x = 0.405;
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.34, 0.4), woodMat);
  ridgeBeam.position.set(-15.5, 7.05, 0);

  // Front (East x=-10) and Back (West x=-21) plaster gable triangles sealing the big triangular holes
  const gableBack = createGableTriangleMesh(6.0, 2.75, 0.45, plasterMat);
  gableBack.rotation.y = Math.PI / 2;
  gableBack.position.set(-21.0, 4.2, 0);
  const gableFront = createGableTriangleMesh(6.0, 2.75, 0.45, plasterMat);
  gableFront.rotation.y = Math.PI / 2;
  gableFront.position.set(-10.0, 4.2, 0);

  // Chimney lower hearth stack stays visible; upper chimney stack hides in iso with roof
  const chimneyUpper = addBoxMesh(root, 1.2, 3.6, 1.4, -20.4, 6.0, 3.6, darkStoneMat);
  root.add(gableLeft, gableRight, ridgeBeam, gableBack, gableFront);
  fpsOnlyMeshes.push(
    eavePlateN,
    eavePlateS,
    gableLeft,
    gableRight,
    ridgeBeam,
    gableBack,
    gableFront,
    chimneyUpper
  );

  // Cozy Fireplace Hearth on West Tavern Wall
  addBoxMesh(root, 1.1, 2.2, 2.4, -20.2, 1.1, 3.6, darkStoneMat, colliders);
  const fireEmbers = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.7, 6),
    new THREE.MeshBasicMaterial({ color: 0xff7b1c })
  );
  fireEmbers.position.set(-19.5, 0.48, 3.6);
  root.add(fireEmbers);
  torchFlames.push(fireEmbers);

  // Tavern Bar Counter & Barmaid
  addBoxMesh(root, 1.1, 1.05, 4.4, -17.6, 0.55, -2.5, woodMat, colliders);
  const barmaid = createBarmaidModel();
  barmaid.position.set(-18.8, 0.12, -2.5);
  barmaid.rotation.y = Math.PI / 2;
  root.add(barmaid);
  const barmaidAnchor = new THREE.Vector3(-18.2, 0.12, -2.5);
  const barmaidHeadAnchor = new THREE.Vector3(-18.8, 2.2, -2.5);

  // Warm interior tavern light
  const tavernLight = new THREE.PointLight(0xffa952, 26, 18, 1.6);
  tavernLight.position.set(-15.5, 3.4, 0);
  root.add(tavernLight);
  pointLights.push(tavernLight);

  // Tavern Tables & Sittable Chairs
  const tableCoords: [number, number][] = [
    [-13.2, -3.0],
    [-12.6, 3.0],
    [-16.6, 3.0],
  ];
  tableCoords.forEach(([tx, tz], idx) => {
    const tbl = createTavernTable(textures.woodPlankMap);
    tbl.position.set(tx, 0.12, tz);
    root.add(tbl);
    addCollider(colliders, tx, tz, 1.5, 1.5);

    const chairOffsets: [number, number, number][] = [
      [1.1, 0, -Math.PI / 2],
      [-1.1, 0, Math.PI / 2],
    ];
    chairOffsets.forEach(([ox, oz, rotY], cIdx) => {
      const ch = createTavernChair(textures.woodPlankMap);
      ch.position.set(tx + ox, 0.12, tz + oz);
      ch.rotation.y = rotY;
      root.add(ch);
      chairs.push({
        id: `chair_${idx}_${cIdx}`,
        position: new THREE.Vector3(tx + ox, 0.12, tz + oz),
        lookYaw: rotY > 0 ? -Math.PI / 2 : Math.PI / 2,
      });
    });
  });

  // 6. Blacksmith Forge (East side: x = 12.4..19.4, z = -4.4..4.4)
  const forgeFloor = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.12, 10.2), darkStoneMat);
  forgeFloor.position.set(16, 0.06, 0);
  forgeFloor.receiveShadow = true;
  root.add(forgeFloor);

  // Awning pillars sized accurately to reach the slanted roof at x=12.4 (4.27m) & x=19.4 (3.43m)
  const forgeRoofCenterY = 3.85;
  const forgeRoofSlope = -0.12;
  const forgePosts: [number, number][] = [
    [12.4, -4.4],
    [12.4, 4.4],
    [19.4, -4.4],
    [19.4, 4.4],
  ];
  forgePosts.forEach(([fx, fz]) => {
    const roofYAtPost = forgeRoofCenterY + (fx - 15.9) * Math.sin(forgeRoofSlope);
    const plinthTop = 0.45;
    const postHeight = Math.max(2.5, roofYAtPost - plinthTop + 0.08);
    addBoxMesh(root, 0.56, plinthTop, 0.56, fx, plinthTop / 2, fz, darkStoneMat);
    addBoxMesh(
      root,
      0.35,
      postHeight,
      0.35,
      fx,
      plinthTop + postHeight / 2 - 0.05,
      fz,
      woodMat,
      colliders
    );
  });
  // Timber header purlins supporting the roof eaves
  const frontHeader = addBoxMesh(root, 0.36, 0.28, 9.2, 12.4, 4.08, 0, woodMat);
  const backHeader = addBoxMesh(root, 0.36, 0.28, 9.2, 19.4, 3.24, 0, woodMat);
  const forgeRoof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.32, 10.6), roofMat);
  forgeRoof.position.set(15.9, forgeRoofCenterY, 0);
  forgeRoof.rotation.z = forgeRoofSlope;
  forgeRoof.castShadow = true;
  root.add(forgeRoof);
  fpsOnlyMeshes.push(forgeRoof, frontHeader, backHeader);

  // Stone Furnace + Chimney Stack + glowing coals + Anvil
  addBoxMesh(root, 2.2, 2.8, 2.6, 18.2, 1.4, -2.2, darkStoneMat, colliders);
  const forgeChimney = addBoxMesh(root, 1.25, 3.2, 1.35, 18.4, 4.1, -2.2, darkStoneMat);
  fpsOnlyMeshes.push(forgeChimney);
  const coals = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.5, 1.2),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f })
  );
  coals.position.set(17.1, 0.9, -2.2);
  root.add(coals);
  torchFlames.push(coals);

  const anvil = createAnvilProp();
  anvil.position.set(14.8, 0.12, 0.2);
  root.add(anvil);
  addCollider(colliders, 14.8, 0.2, 1.0, 0.8);

  // Blacksmith NPC
  const blacksmith = createBlacksmithModel();
  blacksmith.position.set(15.6, 0.12, -1.4);
  blacksmith.rotation.y = -Math.PI / 2;
  root.add(blacksmith);
  const blacksmithAnchor = new THREE.Vector3(15.2, 0.12, -1.4);

  const forgeLight = new THREE.PointLight(0xff7733, 24, 16, 1.6);
  forgeLight.position.set(15.2, 2.4, -1.2);
  root.add(forgeLight);
  pointLights.push(forgeLight);

  // 6B. Dervin the Mage's Arcane Stall (North-East Plaza: x = 11.5, z = -14.5)
  const arcaneCarpet = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 3.0, 0.06, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e2b58, roughness: 0.88 })
  );
  arcaneCarpet.position.set(11.5, 0.03, -14.5);
  arcaneCarpet.receiveShadow = true;
  root.add(arcaneCarpet);

  addBoxMesh(root, 1.3, 1.05, 0.9, 10.6, 0.525, -13.6, woodMat, colliders);
  const arcaneOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  arcaneOrb.position.set(10.6, 1.42, -13.6);
  root.add(arcaneOrb);
  torchFlames.push(arcaneOrb);

  const dervin = createDervinModel();
  dervin.position.set(11.6, 0.06, -14.8);
  dervin.rotation.y = -Math.PI * 0.72;
  root.add(dervin);
  const dervinAnchor = new THREE.Vector3(10.2, 0.06, -13.2);

  const arcaneLight = new THREE.PointLight(0x60a5fa, 18, 15, 1.6);
  arcaneLight.position.set(11.0, 2.6, -14.0);
  root.add(arcaneLight);
  pointLights.push(arcaneLight);

  // 7. Street Lamps lighting The Town
  const lampCoords: [number, number][] = [
    [-7.5, -4.5],
    [-7.5, 4.5],
    [9.5, -5.0],
    [9.5, 5.0],
    [-4.5, -17.5],
    [4.5, -17.5],
  ];
  lampCoords.forEach(([lx, lz], idx) => {
    const { group: lamp, flame } = createStreetLamp();
    lamp.position.set(lx, 0, lz);
    root.add(lamp);
    torchFlames.push(flame);
    addCollider(colliders, lx, lz, 0.5, 0.5);

    if (idx === 0 || idx === 3 || idx === 4) {
      const pl = new THREE.PointLight(0xffaa44, 18, 17, 1.6);
      pl.position.set(lx, 3.1, lz);
      root.add(pl);
      pointLights.push(pl);
    }
  });

  // 8. Portal to The Boneyard Dungeon (North side of plaza)
  const { group: portalGroup, swirl } = createPortalArch(0x38bdf8);
  portalGroup.position.set(0, 0, -23.2);
  root.add(portalGroup);
  portals.push({
    id: 'portal_to_boneyard',
    position: new THREE.Vector3(0, 0, -22.2),
    targetMap: 'boneyard',
    label: 'Enter Boneyard Dungeon',
    swirlMesh: swirl,
  });

  // 9. OPEN-WORLD NIGHT FOREST BEYOND THE SOUTH GATE (z = 27 .. 102, x = -70 .. +70)
  // Dirt trail leading from South Gate through forest across bridge
  const trailSegments: [number, number, number, number, number][] = [
    [0, 39, 4.8, 26, 0],
    [0, 55, 4.6, 10, 0],
    [0, 72, 4.6, 26, 0.08],
    [-2.2, 89, 5.2, 16, -0.15],
  ];
  trailSegments.forEach(([tx, tz, w, d, rot]) => {
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(w, d), dirtPathMat);
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = rot;
    seg.position.set(tx, -0.02, tz);
    seg.receiveShadow = true;
    root.add(seg);
  });

  // East-West Creek (z = 55) + Stone Banks + Walkable Wooden Bridge (x in [-2.8, 2.8])
  const creekMesh = new THREE.Mesh(new THREE.PlaneGeometry(148, 3.8), creekWaterMat);
  creekMesh.rotation.x = -Math.PI / 2;
  creekMesh.position.set(0, -0.005, 55);
  creekMesh.receiveShadow = true;
  root.add(creekMesh);

  // Stone creek banks & water colliders (leave x in [-2.8, 2.8] completely open for bridge)
  colliders.push({ minX: -75, maxX: -3, minZ: 53.7, maxZ: 56.3, blocksProjectiles: false });
  colliders.push({ minX: 3, maxX: 75, minZ: 53.7, maxZ: 56.3, blocksProjectiles: false });
  for (let bx = -66; bx <= 66; bx += 6.5) {
    if (Math.abs(bx) < 4.5) continue;
    addBoxMesh(root, 2.8, 0.32, 0.85, bx, 0.1, 53.0, mossyRockMat, undefined, false, true);
    addBoxMesh(root, 2.8, 0.32, 0.85, bx + 1.2, 0.1, 57.0, mossyRockMat, undefined, false, true);
  }

  // Walkable Wooden Bridge over the creek (x in [-2.8, 2.8], z in [52, 58])
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 6.4), woodMat);
  bridgeDeck.position.set(0, 0.11, 55);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  root.add(bridgeDeck);
  // Bridge side railings & corner posts (with colliders so you walk across the deck cleanly)
  addBoxMesh(root, 0.22, 0.9, 6.4, -2.75, 0.56, 55, woodMat, colliders);
  addBoxMesh(root, 0.22, 0.9, 6.4, 2.75, 0.56, 55, woodMat, colliders);
  [
    [-2.75, 52.0],
    [2.75, 52.0],
    [-2.75, 58.0],
    [2.75, 58.0],
  ].forEach(([px, pz]) => {
    addBoxMesh(root, 0.34, 1.25, 0.34, px, 0.65, pz, woodMat);
  });

  // Roadside lamps near forest bridge & trail
  const forestLampCoords: [number, number][] = [
    [-3.6, 38],
    [3.6, 51.5],
    [-3.6, 58.5],
    [4.2, 76],
  ];
  forestLampCoords.forEach(([lx, lz], idx) => {
    const { group: lamp, flame } = createStreetLamp();
    lamp.position.set(lx, 0, lz);
    root.add(lamp);
    torchFlames.push(flame);
    addCollider(colliders, lx, lz, 0.5, 0.5);
    if (idx === 1 || idx === 3) {
      const pl = new THREE.PointLight(0xffaa44, 18, 20, 1.5);
      pl.position.set(lx, 3.1, lz);
      root.add(pl);
      pointLights.push(pl);
    }
  });

  // Forest Campfire Ruin Shrine (East Clearing: x = 22, z = 69)
  addBoxMesh(root, 3.6, 0.22, 3.6, 22, 0.11, 69, darkStoneMat);
  addBoxMesh(root, 0.9, 2.4, 0.9, 20.6, 1.2, 67.6, mossyRockMat, colliders);
  addBoxMesh(root, 0.9, 1.8, 0.9, 23.4, 0.9, 67.6, mossyRockMat, colliders);
  const shrineFire = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.72, 6),
    new THREE.MeshBasicMaterial({ color: 0xff8024 })
  );
  shrineFire.position.set(22, 0.45, 69);
  root.add(shrineFire);
  torchFlames.push(shrineFire);
  const shrineLight = new THREE.PointLight(0xff842b, 20, 19, 1.5);
  shrineLight.position.set(22, 1.8, 69);
  root.add(shrineLight);
  pointLights.push(shrineLight);

  // Mossy Boulders scattered through forest + natural rock boundary perimeter
  const rockCoords: [number, number, number][] = [
    [-16, 40, 1.8],
    [18, 43, 2.1],
    [-34, 48, 2.4],
    [36, 47, 2.0],
    [-24, 65, 2.2],
    [13, 64, 1.7],
    [-44, 72, 2.6],
    [42, 73, 2.5],
    [-15, 84, 1.9],
    [28, 86, 2.3],
    [-54, 62, 2.7],
    [54, 60, 2.5],
  ];
  rockCoords.forEach(([rx, rz, sc], idx) => {
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 0), mossyRockMat);
    boulder.position.set(rx, sc * 0.45, rz);
    boulder.rotation.set(idx * 0.4, idx * 0.9, 0.2);
    boulder.scale.set(1.2, 0.78, 1.05);
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    root.add(boulder);
    addCollider(colliders, rx, rz, sc * 1.9, sc * 1.7);
  });

  // Tall Pine Trees (trunks ~4.4m high so lowest branches sit at ~4.0m+, allowing comfortable walking/jumping underneath)
  const interiorPineCoords: [number, number, number][] = [
    [-11, 35, 1.05],
    [11, 36, 1.1],
    [-21, 37, 1.15],
    [23, 38, 1.0],
    [-32, 36, 1.2],
    [33, 39, 1.15],
    [-46, 42, 1.2],
    [47, 43, 1.1],
    [-13, 47, 1.05],
    [14, 48, 1.1],
    [-28, 46, 1.15],
    [29, 46, 1.1],
    [-42, 50, 1.2],
    [45, 51, 1.15],
    [-11, 63, 1.08],
    [10, 62, 1.05],
    [-20, 61, 1.18],
    [26, 61, 1.12],
    [-36, 64, 1.22],
    [39, 64, 1.15],
    [-51, 70, 1.25],
    [51, 69, 1.2],
    [-14, 73, 1.1],
    [14, 75, 1.08],
    [-28, 76, 1.18],
    [33, 78, 1.15],
    [-42, 82, 1.22],
    [44, 83, 1.18],
    [-10, 88, 1.08],
    [11, 87, 1.12],
    [-22, 90, 1.15],
    [21, 91, 1.15],
    [-35, 92, 1.2],
    [36, 92, 1.2],
    [-55, 84, 1.25],
    [56, 86, 1.25],
  ];

  // Add scenic pines surrounding the town on all 4 sides (South, West, East, and North behind town)
  const outerTreeCoords: [number, number, number][] = [];
  // Flanking trees around town perimeter
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    // Leave South Gate opening clear
    if (sinA > 0.85 && Math.abs(cosA) < 0.2) continue;
    const dist = 32 + (i % 5) * 4.2;
    outerTreeCoords.push([cosA * dist, sinA * dist, 1.05 + (i % 4) * 0.08]);
  }
  // Deep North Forest behind town (z in [-84, -30])
  for (let nx = -76; nx <= 76; nx += 12) {
    for (let nz = -82; nz <= -32; nz += 14) {
      if (Math.abs(nx) < 18 && nz > -42) continue; // leave clearance behind north wall center
      outerTreeCoords.push([nx + ((nz * 7) % 5), nz + ((nx * 3) % 4), 1.12 + ((nx + nz) % 3) * 0.08]);
    }
  }
  // West Forest flank (x in [-78, -32], z in [-30, 95])
  for (let wx = -78; wx <= -36; wx += 14) {
    for (let wz = -28; wz <= 94; wz += 15) {
      outerTreeCoords.push([wx + ((wz * 5) % 4), wz + ((wx * 7) % 5), 1.15 + (wz % 3) * 0.06]);
    }
  }
  // East Forest flank (x in [32, 78], z in [-30, 95])
  for (let ex = 36; ex <= 78; ex += 14) {
    for (let ez = -28; ez <= 94; ez += 15) {
      outerTreeCoords.push([ex + ((ez * 5) % 4), ez + ((ex * 7) % 5), 1.15 + (ez % 3) * 0.06]);
    }
  }
  // Far boundary tree line
  for (let fz = -86; fz <= 106; fz += 9) {
    outerTreeCoords.push([-84, fz, 1.25], [84, fz, 1.25]);
  }
  for (let fx = -80; fx <= 80; fx += 9) {
    outerTreeCoords.push([fx, -88, 1.25], [fx, 104, 1.25]);
  }

  const allPines = [...interiorPineCoords, ...outerTreeCoords];
  const pineCount = allPines.length;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 4.6, 6);
  const crownLowGeo = new THREE.ConeGeometry(2.5, 3.0, 7);
  const crownMidGeo = new THREE.ConeGeometry(1.9, 2.7, 7);
  const crownTopGeo = new THREE.ConeGeometry(1.25, 2.3, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.9 });
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x162b22,
    roughness: 0.88,
    flatShading: true,
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const lowCrowns = new THREE.InstancedMesh(crownLowGeo, crownMat, pineCount);
  const midCrowns = new THREE.InstancedMesh(crownMidGeo, crownMat, pineCount);
  const topCrowns = new THREE.InstancedMesh(crownTopGeo, crownMat, pineCount);
  const dummy = new THREE.Object3D();

  allPines.forEach(([tx, tz, sc], i) => {
    dummy.rotation.set(0, (i * 1.13) % (Math.PI * 2), 0);
    dummy.scale.set(sc, sc, sc);

    dummy.position.set(tx, 2.25 * sc, tz);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    // Lowest branch starts at y = (5.4 - 1.5)*sc = 3.9m+ (easy walking & jumping under!)
    dummy.position.set(tx, 5.4 * sc, tz);
    dummy.updateMatrix();
    lowCrowns.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 7.1 * sc, tz);
    dummy.updateMatrix();
    midCrowns.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 8.7 * sc, tz);
    dummy.updateMatrix();
    topCrowns.setMatrixAt(i, dummy.matrix);

    if (i < interiorPineCoords.length || (i % 3 === 0 && Math.abs(tx) < 70 && Math.abs(tz) < 95)) {
      addCollider(colliders, tx, tz, 0.95, 0.95);
    }
  });
  trunks.computeBoundingSphere();
  lowCrowns.computeBoundingSphere();
  midCrowns.computeBoundingSphere();
  topCrowns.computeBoundingSphere();
  root.add(trunks, lowCrowns, midCrowns, topCrowns);

  // Outer Forest Perimeter Colliders enclosing the whole world space (freely walkable around town)
  addCollider(colliders, -88, 10, 4, 204); // Far West edge
  addCollider(colliders, 88, 10, 4, 204);  // Far East edge
  addCollider(colliders, 0, 108, 180, 4);  // Far South edge
  addCollider(colliders, 0, -90, 180, 4);  // Far North edge behind town

  // Expanded roaming monsters: small spiders (weakest), zombies (middle tier), giant spiders (strongest)
  const roamingMonsterCoords: [MonsterKind, number, number][] = [
    // South Forest path & clearings (Spiders + Zombies + Southern Giant Spider)
    ['spider', -14, 40],
    ['spider', 15, 41],
    ['spider', -24, 38],
    ['spider', 25, 38],
    ['zombie', -28, 48],
    ['zombie', 29, 50],
    ['zombie', -18, 65],
    ['zombie', 19, 64],
    ['spider', -10, 82],
    ['spider', 11, 84],
    ['zombie', 0, 85],
    ['giant_spider', -38, 76],
    ['giant_spider', 40, 78],
    ['giant_spider', -56, 88],
    ['giant_spider', 58, 90],

    // West Forest Flank
    ['zombie', -46, 12],
    ['spider', -52, -10],
    ['zombie', -56, -30],

    // East Forest Flank
    ['zombie', 48, 10],
    ['spider', 54, -12],
    ['zombie', 58, -32],

    // Deep North Forest behind the Town (strongest roaming territory: Giant Spiders & Zombies)
    ['giant_spider', -26, -52],
    ['giant_spider', 28, -54],
    ['giant_spider', 0, -72],
    ['giant_spider', -48, -68],
    ['giant_spider', 50, -70],
    ['zombie', -20, -78],
    ['zombie', 22, -76],
  ];
  roamingMonsterCoords.forEach(([kind, sx, sz], i) => {
    monsterSpawns.push({
      id: `${kind}_${i + 1}`,
      kind,
      position: new THREE.Vector3(sx, 0, sz),
    });
  });

  return {
    id: 'town',
    root,
    colliders,
    fpsOnlyMeshes,
    playerSpawn: new THREE.Vector3(0, 0, 13.5),
    playerSpawnYaw: 0,
    barmaidAnchor,
    barmaidHeadAnchor,
    blacksmithAnchor,
    dervinAnchor,
    chairs,
    portals,
    monsterSpawns,
    torchFlames,
    pointLights,
    skyGroup,
    dayNightRig: {
      sunMesh,
      sunCorona,
      moonMesh,
      moonHalo,
      starPoints,
      starMat,
      cloudsGroup,
      cloudMeshes,
    },
    treeCrownMaterial: crownMat,
    dispose: () => {
      starGeo.dispose();
      starMat.dispose();
    },
  };
}

interface Interval {
  a: number;
  b: number;
}

function subtractIntervals(base: Interval, cuts: Interval[]): Interval[] {
  let result: Interval[] = [{ a: base.a, b: base.b }];
  for (const cut of cuts) {
    const next: Interval[] = [];
    for (const seg of result) {
      if (cut.b <= seg.a || cut.a >= seg.b) {
        next.push(seg);
      } else {
        if (cut.a > seg.a) next.push({ a: seg.a, b: cut.a });
        if (cut.b < seg.b) next.push({ a: cut.b, b: seg.b });
      }
    }
    result = next;
  }
  return result.filter((s) => s.b - s.a > 0.1);
}

const BONEYARD_RECTS: MinimapFloorRect[] = [
  // 1. Entry Corridor
  { x1: -5, x2: 5, z1: -28, z2: 8 },
  // 2. Bag End 1: West Tomb Alcove
  { x1: -22, x2: -5, z1: -25, z2: -15 },
  // 3. Eastward Turn Corridor
  { x1: -5, x2: 34, z1: -38, z2: -28 },
  // 4. North Ossuary Hall
  { x1: 20, x2: 34, z1: -84, z2: -38 },
  // 5. Bag End 2: East Bone Vault
  { x1: 34, x2: 52, z1: -58, z2: -42 },
  // 6. Bag End 3: North Shrine Chamber
  { x1: 20, x2: 34, z1: -108, z2: -84 },
  // 7. Westward Catacomb Hall
  { x1: -14, x2: 20, z1: -84, z2: -72 },
  // 8. Grand Crypt Sanctum
  { x1: -38, x2: -14, z1: -136, z2: -72 },
  // 9. Bag End 4: West Crypt Dead-End
  { x1: -58, x2: -38, z1: -112, z2: -94 },
];

export function buildBoneyardMap(textures: TextureBundle): BuiltMapData {
  const root = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const fpsOnlyMeshes: THREE.Object3D[] = [];
  const portals: PortalSpot[] = [];
  const torchFlames: THREE.Mesh[] = [];
  const pointLights: THREE.PointLight[] = [];
  const monsterSpawns: MonsterSpawnPoint[] = [];

  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.cryptFloorMap,
    color: 0xffffff,
    roughness: 0.9,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.cryptWallMap,
    color: 0xffffff,
    roughness: 0.92,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x101218,
    roughness: 0.95,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xcbc2ab,
    roughness: 0.85,
    flatShading: true,
  });

  const wallH = 5.4;
  const lowerH = 2.6;
  const upperH = wallH - lowerH;
  const wallT = 1.4;
  const addDungeonWall = (w: number, d: number, cx: number, cz: number) => {
    addBoxMesh(root, w, lowerH, d, cx, lowerH / 2, cz, wallMat, colliders);
    const upper = addBoxMesh(
      root,
      w,
      upperH,
      d,
      cx,
      lowerH + upperH / 2,
      cz,
      wallMat,
      colliders
    );
    fpsOnlyMeshes.push(upper);
  };

  // Build Floors, Ceilings (fpsOnly), and Exact Perimeter Walls from non-overlapping BONEYARD_RECTS
  BONEYARD_RECTS.forEach((r, rIdx) => {
    const w = r.x2 - r.x1;
    const d = r.z2 - r.z1;
    const cx = (r.x1 + r.x2) / 2;
    const cz = (r.z1 + r.z2) / 2;

    const fMesh = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.05, d + 0.05), floorMat);
    fMesh.rotation.x = -Math.PI / 2;
    fMesh.position.set(cx, 0, cz);
    fMesh.receiveShadow = true;
    root.add(fMesh);

    const cMesh = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.1, d + 0.1), ceilingMat);
    cMesh.rotation.x = Math.PI / 2;
    cMesh.position.set(cx, wallH - 0.15, cz);
    root.add(cMesh);
    fpsOnlyMeshes.push(cMesh);

    // North Edge (z = r.z1)
    const nCuts = BONEYARD_RECTS.filter(
      (o, oi) => oi !== rIdx && Math.abs(o.z2 - r.z1) < 0.05 && o.x1 < r.x2 && o.x2 > r.x1
    ).map((o) => ({ a: Math.max(r.x1, o.x1), b: Math.min(r.x2, o.x2) }));
    subtractIntervals({ a: r.x1, b: r.x2 }, nCuts).forEach((seg) => {
      addDungeonWall(seg.b - seg.a + wallT, wallT, (seg.a + seg.b) / 2, r.z1 - wallT / 2);
    });

    // South Edge (z = r.z2)
    const sCuts = BONEYARD_RECTS.filter(
      (o, oi) => oi !== rIdx && Math.abs(o.z1 - r.z2) < 0.05 && o.x1 < r.x2 && o.x2 > r.x1
    ).map((o) => ({ a: Math.max(r.x1, o.x1), b: Math.min(r.x2, o.x2) }));
    subtractIntervals({ a: r.x1, b: r.x2 }, sCuts).forEach((seg) => {
      addDungeonWall(seg.b - seg.a + wallT, wallT, (seg.a + seg.b) / 2, r.z2 + wallT / 2);
    });

    // West Edge (x = r.x1)
    const wCuts = BONEYARD_RECTS.filter(
      (o, oi) => oi !== rIdx && Math.abs(o.x2 - r.x1) < 0.05 && o.z1 < r.z2 && o.z2 > r.z1
    ).map((o) => ({ a: Math.max(r.z1, o.z1), b: Math.min(r.z2, o.z2) }));
    subtractIntervals({ a: r.z1, b: r.z2 }, wCuts).forEach((seg) => {
      addDungeonWall(wallT, seg.b - seg.a + wallT, r.x1 - wallT / 2, (seg.a + seg.b) / 2);
    });

    // East Edge (x = r.x2)
    const eCuts = BONEYARD_RECTS.filter(
      (o, oi) => oi !== rIdx && Math.abs(o.x1 - r.x2) < 0.05 && o.z1 < r.z2 && o.z2 > r.z1
    ).map((o) => ({ a: Math.max(r.z1, o.z1), b: Math.min(r.z2, o.z2) }));
    subtractIntervals({ a: r.z1, b: r.z2 }, eCuts).forEach((seg) => {
      addDungeonWall(wallT, seg.b - seg.a + wallT, r.x2 + wallT / 2, (seg.a + seg.b) / 2);
    });
  });

  // Crypt Pillars in Ossuary, West Hall, and Grand Sanctum
  const pillarCoords: [number, number][] = [
    [23.5, -48],
    [30.5, -48],
    [23.5, -66],
    [30.5, -66],
    [6, -78],
    [-6, -78],
    [-31, -90],
    [-21, -90],
    [-31, -112],
    [-21, -112],
  ];
  pillarCoords.forEach(([px, pz]) => {
    addBoxMesh(root, 1.75, 0.45, 1.75, px, 0.225, pz, wallMat, undefined, false, true);
    addBoxMesh(root, 1.35, lowerH, 1.35, px, lowerH / 2, pz, wallMat, colliders);
    const upperPillarH = wallH - 0.3 - lowerH;
    const upperPillar = addBoxMesh(
      root,
      1.35,
      upperPillarH,
      1.35,
      px,
      lowerH + upperPillarH / 2,
      pz,
      wallMat,
      colliders
    );
    const cap = addBoxMesh(root, 1.75, 0.45, 1.75, px, wallH - 0.55, pz, wallMat, undefined, false, false);
    fpsOnlyMeshes.push(upperPillar, cap);
  });

  // Overhead stone archway ribs (fpsOnly)
  const ribSpecs: [number, number, number, number][] = [
    [0, -10, 9.5, 0.85],
    [27, -42, 13.5, 0.85],
    [27, -70, 13.5, 0.85],
    [-26, -92, 23.0, 0.85],
    [-26, -116, 23.0, 0.85],
  ];
  ribSpecs.forEach(([rx, rz, spanW, thick]) => {
    const beam = addBoxMesh(root, spanW, 0.65, thick, rx, wallH - 0.55, rz, wallMat, undefined, false, true);
    fpsOnlyMeshes.push(beam);
  });

  // Sarcophagi props in bag ends & chambers
  const sarcophagi: [number, number, boolean][] = [
    [-14, -20, true], // Bag End 1
    [44, -50, false], // Bag End 2
    [27, -98, true], // Bag End 3
    [-48, -103, false], // Bag End 4
    [23, -56, false],
    [-20, -102, false],
  ];
  sarcophagi.forEach(([sx, sz, horizontal]) => {
    const w = horizontal ? 2.6 : 1.4;
    const d = horizontal ? 1.4 : 2.6;
    addBoxMesh(root, w, 0.78, d, sx, 0.39, sz, wallMat, colliders);
    addBoxMesh(root, w + 0.14, 0.16, d + 0.14, sx, 0.86, sz, wallMat, undefined, false, true);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), boneMat);
    skull.position.set(sx, 1.08, sz);
    root.add(skull);
  });

  // Wall Torches down corridors & alcoves
  const torchPositions: [number, number, number, number][] = [
    [-4.5, 2.15, -6, Math.PI / 2],
    [4.5, 2.15, -18, -Math.PI / 2],
    [-21.5, 2.15, -20, Math.PI / 2], // Bag End 1
    [14, 2.15, -28.5, 0], // East Turn
    [33.5, 2.15, -48, -Math.PI / 2],
    [51.5, 2.15, -50, -Math.PI / 2], // Bag End 2
    [20.5, 2.15, -64, Math.PI / 2],
    [27, 2.15, -107.5, 0], // Bag End 3
    [3, 2.15, -72.5, 0], // West Hall
    [-14.5, 2.15, -92, -Math.PI / 2], // Grand Sanctum
    [-57.5, 2.15, -103, Math.PI / 2], // Bag End 4
    [-37.5, 2.15, -116, Math.PI / 2],
    [-14.5, 2.15, -126, -Math.PI / 2],
  ];
  torchPositions.forEach(([tx, ty, tz, rotY], idx) => {
    const { group: torch, flame } = createWallTorch();
    torch.position.set(tx, ty, tz);
    torch.rotation.y = rotY;
    root.add(torch);
    torchFlames.push(flame);

    if (idx % 2 === 0 || idx === torchPositions.length - 1) {
      const pl = new THREE.PointLight(0xff842b, 22, 24, 1.55);
      pl.position.set(tx + Math.sin(rotY) * 0.65, ty + 0.3, tz + Math.cos(rotY) * 0.65);
      root.add(pl);
      pointLights.push(pl);
    }
  });

  // Progressive Monster Encounters across main path & bag ends
  // Entry & Bag End 1: Skeleton Warriors
  monsterSpawns.push(
    { id: 'sw_1', kind: 'skeleton_warrior', position: new THREE.Vector3(-1.4, 0, -11) },
    { id: 'sw_2', kind: 'skeleton_warrior', position: new THREE.Vector3(1.5, 0, -21) },
    { id: 'sw_be1', kind: 'skeleton_warrior', position: new THREE.Vector3(-14, 0, -20) },
    { id: 'sw_3', kind: 'skeleton_warrior', position: new THREE.Vector3(10, 0, -33) },
    { id: 'sw_4', kind: 'skeleton_warrior', position: new THREE.Vector3(26, 0, -33) }
  );

  // North Ossuary Hall & Bag End 2: Skeleton Warriors + Skeleton Archers
  monsterSpawns.push(
    { id: 'sa_1', kind: 'skeleton_archer', position: new THREE.Vector3(27, 0, -48) },
    { id: 'sw_5', kind: 'skeleton_warrior', position: new THREE.Vector3(25, 0, -58) },
    { id: 'sw_be2', kind: 'skeleton_warrior', position: new THREE.Vector3(42, 0, -50) },
    { id: 'sa_be2', kind: 'skeleton_archer', position: new THREE.Vector3(46, 0, -48) },
    { id: 'sa_2', kind: 'skeleton_archer', position: new THREE.Vector3(27, 0, -70) }
  );

  // Bag End 3 + Catacomb Hall: Skeleton Archers + first Ghost
  monsterSpawns.push(
    { id: 'gh_be3', kind: 'ghost', position: new THREE.Vector3(27, 0, -96) },
    { id: 'sa_3', kind: 'skeleton_archer', position: new THREE.Vector3(12, 0, -78) },
    { id: 'sw_6', kind: 'skeleton_warrior', position: new THREE.Vector3(2, 0, -78) },
    { id: 'sa_4', kind: 'skeleton_archer', position: new THREE.Vector3(-8, 0, -78) }
  );

  // Grand Sanctum & Bag End 4: Skeleton Archers + Crypt Ghosts
  monsterSpawns.push(
    { id: 'gh_1', kind: 'ghost', position: new THREE.Vector3(-26, 0, -82) },
    { id: 'sa_5', kind: 'skeleton_archer', position: new THREE.Vector3(-20, 0, -94) },
    { id: 'gh_be4', kind: 'ghost', position: new THREE.Vector3(-48, 0, -103) },
    { id: 'gh_2', kind: 'ghost', position: new THREE.Vector3(-26, 0, -104) },
    { id: 'gh_3', kind: 'ghost', position: new THREE.Vector3(-20, 0, -114) },
    { id: 'gh_4', kind: 'ghost', position: new THREE.Vector3(-26, 0, -122) }
  );

  // Return Portal back to The Town at far North Sanctum (-26, 0, -132.5)
  const { group: returnArch, swirl } = createPortalArch(0x34d399);
  returnArch.position.set(-26, 0, -132.5);
  root.add(returnArch);
  portals.push({
    id: 'portal_to_town',
    position: new THREE.Vector3(-26, 0, -131.2),
    targetMap: 'town',
    label: 'Return to The Town',
    swirlMesh: swirl,
  });

  const endLight = new THREE.PointLight(0x34d399, 20, 18, 1.5);
  endLight.position.set(-26, 2.6, -130);
  root.add(endLight);
  pointLights.push(endLight);

  return {
    id: 'boneyard',
    root,
    colliders,
    fpsOnlyMeshes,
    floorRects: BONEYARD_RECTS,
    playerSpawn: new THREE.Vector3(0, 0, 4.5),
    playerSpawnYaw: 0,
    barmaidAnchor: null,
    barmaidHeadAnchor: null,
    blacksmithAnchor: null,
    dervinAnchor: null,
    chairs: [],
    portals,
    monsterSpawns,
    torchFlames,
    pointLights,
    dispose: () => {},
  };
}
