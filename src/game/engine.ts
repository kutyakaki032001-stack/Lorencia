import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BARMAID_GREETINGS, ITEMS, MONSTERS, SKILLS } from './catalog';
import { soundEngine } from './audio';
import {
  BuiltMapData,
  buildBoneyardMap,
  buildTownMap,
  ColliderBox,
} from './maps';
import {
  createLootMesh,
  createMonsterModel,
  createPlayerAvatarModel,
  createWeaponViewModel,
  PlayerAvatarRig,
} from './models';
import {
  allocateStatPoint,
  applyJewelUpgradeOnBagItem,
  applyJewelUpgradeOnEquippedSlot,
  assignCustomPotionHotkey,
  buyShopItem,
  calculateIncomingDamage,
  calculateMonsterHitDamage,
  canTeleportToMap,
  computePlayerStats,
  createInitialBuffs,
  createInitialPlayerState,
  equipItemToSlot,
  grantExperience,
  grantLootItemToPlayer,
  learnSpellBook,
  linkSkillToSlot,
  movePlayerGridItem,
  openBoxOfLuck,
  rollMonsterLoot,
  rollSpellDamage,
  rollWeaponDamage,
  selectSkillSlot,
  sellInventoryItem,
  unequipSlotToGrid,
  usePotionById,
} from './rules';
import { createProceduralTextures, TextureBundle } from './textures';
import {
  ActiveBuffs,
  ActivePrompt,
  CameraMode,
  CharacterAttributes,
  EquipSlot,
  FloatingDamageLabel,
  GameOptions,
  GamePhase,
  HudSnapshot,
  MapId,
  MinimapEntity,
  MonsterKind,
  NpcBubbleState,
  PlayerClass,
  PlayerState,
  SkillId,
  VendorId,
} from './types';

interface MonsterEntity {
  id: string;
  kind: MonsterKind;
  spawnPos: THREE.Vector3;
  group: THREE.Group;
  bodyParts: THREE.Mesh[];
  rightArm: THREE.Object3D;
  hp: number;
  maxHp: number;
  alive: boolean;
  koTimer: number;
  respawnTimer: number;
  attackCooldown: number;
  windupTimer: number;
  isWindingUp: boolean;
  hitFlashTimer: number;
  witherTimer: number;
  witherTickTimer: number;
  chillTimer: number;
  poisonTimer: number;
  poisonTickTimer: number;
  flankDir: number;
  velocity: THREE.Vector3;
  baseY: number;
}

interface MonsterProjectileEntity {
  active: boolean;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  life: number;
}

type PlayerProjectileKind =
  | 'staff_orb'
  | 'frostbite'
  | 'flames'
  | 'energy_beam'
  | 'poison';

interface PlayerProjectileEntity {
  active: boolean;
  kind: PlayerProjectileKind;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  life: number;
  maxLife: number;
  baseScale: number;
  piercing: boolean;
  hitIds: Set<string>;
}

interface LootEntity {
  id: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  gold: number;
  itemId: string | null;
  life: number;
}

interface ParticleSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onFloatingDamages: (items: FloatingDamageLabel[]) => void;
  onNpcBubble: (bubble: NpcBubbleState) => void;
  onOpenShop: (vendor: VendorId) => void;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();

const PARTICLE_POOL_SIZE = 180;
const MONSTER_PROJECTILE_POOL_SIZE = 16;
const PLAYER_PROJECTILE_POOL_SIZE = 16;
const PLAYER_RADIUS = 0.45;
const EYE_HEIGHT = 1.68;

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private weaponAnchor: THREE.Group;
  private weaponModelGroup: THREE.Group | null = null;
  private weaponTipObj: THREE.Object3D | null = null;
  private currentWeaponVisualId = '';
  private playerAvatar: PlayerAvatarRig | null = null;
  private avatarEquipKey = '';

  private textures: TextureBundle;
  private activeMap: BuiltMapData | null = null;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  // Lighting
  private moonLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private playerTorch: THREE.PointLight;

  // Game state
  private phase: GamePhase = 'title';
  private modalOpen = false;
  private currentMapId: MapId = 'town';
  private player: PlayerState = createInitialPlayerState('Traveler', 'knight');
  private buffs: ActiveBuffs = createInitialBuffs();
  private skillCooldowns: number[] = [0, 0, 0, 0];
  private options: GameOptions = {
    mouseSensitivity: 1.0,
    fov: 68,
    cameraMode: 'fps',
  };

  // Player kinematics
  private playerPos = new THREE.Vector3(0, 0, 13.5);
  private playerVel = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private onGround = true;
  private walkPhase = 0;
  private isSitting = false;
  private sitAnchor = new THREE.Vector3();
  private trauma = 0;
  private hitstopTimer = 0;

  // Combat & Swing state
  private swingTimer = 0;
  private swingDuration = 0.34;
  private swingHitDone = false;
  private swingIsHeavy = false;
  private swingSkillId: SkillId | null = null;
  private swingIsStaff = false;
  private swingCooldown = 0;
  private witherTrailAccum = 0;

  // Entities & Pools
  private monsters: MonsterEntity[] = [];
  private lootDrops: LootEntity[] = [];
  private lootCounter = 1;
  private monsterProjectiles: MonsterProjectileEntity[] = [];
  private playerProjectiles: PlayerProjectileEntity[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Floating damage & NPC bubble
  private floatingDamages: {
    id: number;
    text: string;
    worldPos: THREE.Vector3;
    color: string;
    life: number;
    maxLife: number;
  }[] = [];
  private floatIdCounter = 1;
  private barmaidBubbleTimer = 2.0;
  private barmaidBubbleVisibleTimer = 4.5;
  private barmaidGreetingIdx = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;

  // Input & Isometric Raycasting
  private keys = new Set<string>();
  private pointerLocked = false;
  private draggingLook = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1);
  private pointerNdc = new THREE.Vector2();
  private aimWorldPoint = new THREE.Vector3();
  private lastTime = performance.now();
  private hudThrottle = 0;
  private tourAngle = 0;

  // Click-to-Move & ISO pending interaction (Mu Online style)
  private isoMoveTarget: THREE.Vector3 | null = null;
  private isoMouseDown = false;
  private isoPendingInteract: {
    kind: 'npc' | 'portal' | 'loot' | 'monster';
    targetId: string;
    targetPos?: THREE.Vector3;
  } | null = null;

  // Day / Night Cycle (14 mins total = 840s; 420s day, 420s night)
  private dayNightTimer = 560; // start at atmospheric night

  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.options.fov,
      width / height,
      0.1,
      220
    );
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Weapon viewmodel attached to camera (hidden on title screen)
    this.weaponAnchor = new THREE.Group();
    this.weaponAnchor.position.set(0.38, -0.44, -0.58);
    this.weaponAnchor.rotation.set(-0.42, -0.25, 0.22);
    this.weaponAnchor.visible = false;
    this.camera.add(this.weaponAnchor);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x526b9c, 0x261d18, 0.72);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0xc8dcff, 1.05);
    this.moonLight.position.set(-22, 34, -18);
    this.moonLight.castShadow = !this.isSoftwareGl;
    this.moonLight.shadow.mapSize.set(1024, 1024);
    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 90;
    const d = 32;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.bias = -0.0005;
    this.moonLight.shadow.normalBias = 0.02;
    this.scene.add(this.moonLight);

    this.playerTorch = new THREE.PointLight(0xffb56b, 4.5, 11, 1.8);
    this.scene.add(this.playerTorch);

    this.textures = createProceduralTextures(this.renderer);

    // Particle Pool
    const pGeo = new THREE.OctahedronGeometry(0.06, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleMesh);

    // Monster Arrow Pool
    const arrowGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6);
    arrowGeo.rotateX(Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xbef264 });
    for (let i = 0; i < MONSTER_PROJECTILE_POOL_SIZE; i++) {
      const m = new THREE.Mesh(arrowGeo, arrowMat);
      m.visible = false;
      this.scene.add(m);
      this.monsterProjectiles.push({
        active: false,
        mesh: m,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        damage: 10,
        life: 0,
      });
    }

    // Player Magic Orb / Spell Pool
    const orbGeo = new THREE.OctahedronGeometry(0.14, 1);
    for (let i = 0; i < PLAYER_PROJECTILE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });
      const m = new THREE.Mesh(orbGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.playerProjectiles.push({
        active: false,
        kind: 'staff_orb',
        mesh: m,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        damage: 10,
        life: 0,
        maxLife: 1,
        baseScale: 1,
        piercing: false,
        hitIds: new Set<string>(),
      });
    }

    this.loadMap('town');
    this.syncWeaponViewModel();
    this.syncPlayerAvatar();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.bindEvents();
    this.emitHud();

    this.lastTime = performance.now();
    this.loop();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onCanvasMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onCanvasMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.draggingLook = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.draggingLook = false;
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked =
      document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private updateIsoAimFromEvent(e: MouseEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.aimPlane.constant = -(this.playerPos.y + 1.0);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    if (this.raycaster.ray.intersectPlane(this.aimPlane, this.aimWorldPoint)) {
      const dx = this.aimWorldPoint.x - this.playerPos.x;
      const dz = this.aimWorldPoint.z - this.playerPos.z;
      if (dx * dx + dz * dz > 0.04) {
        this.yaw = Math.atan2(-dx, -dz);
        this.pitch = 0;
      }
    }
  }

  private handleIsoLeftClick(): void {
    if (!this.activeMap) return;
    const clickPoint = this.aimWorldPoint;

    // 1. Check if clicking on an NPC in Town (Barmaid, Blacksmith, Dervin)
    if (this.currentMapId === 'town') {
      const npcs: { id: VendorId; anchor: THREE.Vector3 | null; label: string }[] = [
        { id: 'barmaid', anchor: this.activeMap.barmaidAnchor, label: 'Barmaid' },
        { id: 'blacksmith', anchor: this.activeMap.blacksmithAnchor, label: 'Blacksmith' },
        { id: 'dervin', anchor: this.activeMap.dervinAnchor, label: 'Dervin' },
      ];
      for (const npc of npcs) {
        if (!npc.anchor) continue;
        const dClick = Math.hypot(clickPoint.x - npc.anchor.x, clickPoint.z - npc.anchor.z);
        if (dClick <= 2.6) {
          const distToPlayer = Math.hypot(this.playerPos.x - npc.anchor.x, this.playerPos.z - npc.anchor.z);
          if (distToPlayer <= 3.2) {
            this.setModalOpen(true);
            this.callbacks.onOpenShop(npc.id);
            this.isoMoveTarget = null;
            this.isoPendingInteract = null;
          } else {
            this.isoMoveTarget = npc.anchor.clone();
            this.isoPendingInteract = {
              kind: 'npc',
              targetId: npc.id,
              targetPos: npc.anchor.clone(),
            };
          }
          return;
        }
      }
    }

    // 2. Check if clicking on a Portal
    for (const p of this.activeMap.portals) {
      const dClick = Math.hypot(clickPoint.x - p.position.x, clickPoint.z - p.position.z);
      if (dClick <= 2.8) {
        const distToPlayer = Math.hypot(this.playerPos.x - p.position.x, this.playerPos.z - p.position.z);
        if (distToPlayer <= 2.6) {
          this.teleportTo(p.targetMap);
          this.isoMoveTarget = null;
          this.isoPendingInteract = null;
        } else {
          this.isoMoveTarget = p.position.clone();
          this.isoPendingInteract = {
            kind: 'portal',
            targetId: p.targetMap,
            targetPos: p.position.clone(),
          };
        }
        return;
      }
    }

    // 3. Check if clicking on Loot Drop
    for (const l of this.lootDrops) {
      const dClick = Math.hypot(clickPoint.x - l.position.x, clickPoint.z - l.position.z);
      if (dClick <= 2.2) {
        const distToPlayer = Math.hypot(this.playerPos.x - l.position.x, this.playerPos.z - l.position.z);
        if (distToPlayer <= 2.3) {
          this.collectLoot(l);
          this.isoMoveTarget = null;
          this.isoPendingInteract = null;
        } else {
          this.isoMoveTarget = l.position.clone();
          this.isoPendingInteract = {
            kind: 'loot',
            targetId: l.id,
            targetPos: l.position.clone(),
          };
        }
        return;
      }
    }

    // 4. Check if clicking on a Monster
    for (const m of this.monsters) {
      if (!m.alive || m.hp <= 0) continue;
      const mPos = m.group.position;
      const dClick = Math.hypot(clickPoint.x - mPos.x, clickPoint.z - mPos.z);
      if (dClick <= 2.2) {
        const dx = mPos.x - this.playerPos.x;
        const dz = mPos.z - this.playerPos.z;
        this.yaw = Math.atan2(-dx, -dz);
        const distToPlayer = Math.hypot(dx, dz);
        const reach = this.swingIsStaff ? 18.0 : 3.0;
        if (distToPlayer <= reach) {
          this.triggerPrimaryAttack();
          this.isoMoveTarget = null;
          this.isoPendingInteract = null;
        } else {
          this.isoMoveTarget = mPos.clone();
          this.isoPendingInteract = {
            kind: 'monster',
            targetId: m.id,
            targetPos: mPos.clone(),
          };
        }
        return;
      }
    }

    // 5. Otherwise: Ground Click to Move (Mu Online style)
    this.isoMouseDown = true;
    this.isoPendingInteract = null;
    this.isoMoveTarget = new THREE.Vector3(clickPoint.x, 0, clickPoint.z);
  }

  private onCanvasMouseDown = (e: MouseEvent): void => {
    soundEngine.unlock();
    if (this.phase !== 'playing' || this.modalOpen) return;

    if (this.options.cameraMode === 'iso') {
      this.updateIsoAimFromEvent(e);
      if (e.button === 0) {
        this.handleIsoLeftClick();
      } else if (e.button === 2) {
        this.castSkillSlot(this.player.selectedSkillSlot);
      }
      return;
    }

    if (!this.pointerLocked && !this.isSoftwareGl) {
      this.renderer.domElement.requestPointerLock?.();
    }

    if (e.button === 0) {
      this.draggingLook = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.triggerPrimaryAttack();
    } else if (e.button === 2) {
      this.castSkillSlot(this.player.selectedSkillSlot);
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    if (this.options.cameraMode === 'iso') {
      this.updateIsoAimFromEvent(e);
      if (this.isoMouseDown && this.isoMoveTarget) {
        this.isoMoveTarget.set(this.aimWorldPoint.x, 0, this.aimWorldPoint.z);
      }
      return;
    }
    const sens = this.options.mouseSensitivity;

    if (this.pointerLocked) {
      this.yaw -= e.movementX * 0.0024 * sens;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * 0.0022 * sens,
        -1.25,
        1.25
      );
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.yaw -= dx * 0.004 * sens;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - dy * 0.0035 * sens,
        -1.25,
        1.25
      );
    }
  };

  private onMouseUp = (): void => {
    this.draggingLook = false;
    this.isoMouseDown = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing') return;
    if (this.modalOpen) return;

    if (e.repeat) {
      this.keys.add(e.code);
      return;
    }
    this.keys.add(e.code);

    if (e.code === 'KeyF') {
      this.handleInteract();
    } else if (e.code === 'KeyQ') {
      this.usePotionSlot('q');
    } else if (e.code === 'KeyE') {
      this.usePotionSlot('e');
    } else if (e.code === 'KeyR') {
      this.usePotionSlot('r');
    } else if (e.code === 'KeyG') {
      this.usePotionSlot('g');
    } else if (e.code === 'Digit1') {
      this.selectSkillSlot(0);
    } else if (e.code === 'Digit2') {
      this.selectSkillSlot(1);
    } else if (e.code === 'Digit3') {
      this.selectSkillSlot(2);
    } else if (e.code === 'Digit4') {
      this.selectSkillSlot(3);
    } else if (e.code === 'KeyK') {
      this.toggleCameraMode();
    } else if (e.code === 'Space' && this.onGround && !this.isSitting) {
      this.playerVel.y = 6.2;
      this.onGround = false;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public handleResize(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public updateOptions(nextOpts: Partial<GameOptions>): void {
    const modeChanged =
      nextOpts.cameraMode !== undefined &&
      nextOpts.cameraMode !== this.options.cameraMode;
    this.options = {
      ...this.options,
      ...nextOpts,
    };
    this.camera.fov = THREE.MathUtils.clamp(this.options.fov, 55, 95);
    this.camera.updateProjectionMatrix();
    if (modeChanged && this.phase !== 'title') {
      if (this.options.cameraMode === 'iso') {
        this.camera.position.set(
          this.playerPos.x + 6.2,
          this.playerPos.y + 8.4,
          this.playerPos.z + 6.8
        );
        this.camera.lookAt(
          this.playerPos.x,
          this.playerPos.y + 0.85,
          this.playerPos.z
        );
      } else {
        this.camera.position.set(
          this.playerPos.x,
          this.playerPos.y + EYE_HEIGHT,
          this.playerPos.z
        );
        this.camera.rotation.set(this.pitch, this.yaw, 0);
      }
    }
    this.applyCameraModeVisuals();
    this.emitHud();
  }

  public toggleCameraMode(): void {
    const next: CameraMode = this.options.cameraMode === 'fps' ? 'iso' : 'fps';
    this.updateOptions({ cameraMode: next });
    this.showBanner(
      next === 'iso'
        ? 'Isometric View (Mu Online Mode)'
        : 'First-Person View (FPS)'
    );
  }

  public startNewGame(
    name: string,
    playerClass: PlayerClass,
    colorVariant?: { torso: number; pants: number; hair: number }
  ): void {
    this.player = createInitialPlayerState(name, playerClass, colorVariant);
    this.buffs = createInitialBuffs();
    this.skillCooldowns = [0, 0, 0, 0];
    this.isSitting = false;
    this.isoMoveTarget = null;
    this.isoPendingInteract = null;
    this.loadMap('town');
    this.syncWeaponViewModel();
    this.syncPlayerAvatar();
    this.setPhase('playing');
    this.showBanner(
      `Welcome, ${this.player.name} the ${
        playerClass === 'knight' ? 'Knight' : 'Wizard'
      }`
    );
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    if (next !== 'playing') {
      this.keys.clear();
      this.draggingLook = false;
      this.isoMouseDown = false;
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    if (next === 'playing') {
      if (this.options.cameraMode === 'iso') {
        this.camera.position.set(
          this.playerPos.x + 6.2,
          this.playerPos.y + 8.4,
          this.playerPos.z + 6.8
        );
        this.camera.lookAt(
          this.playerPos.x,
          this.playerPos.y + 0.85,
          this.playerPos.z
        );
      } else {
        this.camera.position.set(
          this.playerPos.x,
          this.playerPos.y + EYE_HEIGHT,
          this.playerPos.z
        );
        this.camera.rotation.set(this.pitch, this.yaw, 0);
      }
    }
    this.applyCameraModeVisuals();
    this.emitHud();
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.draggingLook = false;
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }

  public toggleMute(): void {
    soundEngine.muted = !soundEngine.muted;
    this.emitHud();
  }

  public resetGame(): void {
    this.startNewGame(this.player.name, this.player.playerClass);
  }

  public respawnInTown(): void {
    const stats = computePlayerStats(this.player, this.buffs);
    this.player = {
      ...this.player,
      hp: stats.maxHp,
      mp: stats.maxMp,
    };
    this.isSitting = false;
    this.loadMap('town');
    this.setPhase('playing');
    this.showBanner('Revived at The Town');
  }

  public teleportTo(mapId: MapId): boolean {
    if (!canTeleportToMap(this.player.level, mapId)) {
      this.showBanner('Requires Level 10 to enter.');
      return false;
    }
    soundEngine.playPortal();
    this.isSitting = false;
    this.loadMap(mapId);
    this.showBanner(
      mapId === 'town'
        ? 'Teleported to The Town'
        : 'Entered The Boneyard Dungeon'
    );
    this.emitHud();
    return true;
  }

  public buyItem(itemId: string): { ok: boolean; reason?: string } {
    const res = buyShopItem(this.player, itemId);
    if (!res.ok) return { ok: false, reason: res.reason };
    this.player = res.nextPlayer;
    soundEngine.playAnvil();
    this.syncWeaponViewModel();
    this.syncPlayerAvatar();
    this.emitHud();
    return { ok: true };
  }

  public sellItem(uid: string): void {
    const res = sellInventoryItem(this.player, uid);
    if (!res.ok) return;
    this.player = res.nextPlayer;
    soundEngine.playCoin();
    this.emitHud();
  }

  public equipItem(uid: string, slot?: EquipSlot): { ok: boolean; reason?: string } {
    const res = equipItemToSlot(this.player, uid, slot);
    if (!res.ok) {
      if (res.reason) this.showBanner(res.reason);
      return { ok: false, reason: res.reason };
    }
    this.player = res.nextPlayer;
    soundEngine.playAnvil();
    this.syncWeaponViewModel();
    this.syncPlayerAvatar();
    this.emitHud();
    return { ok: true };
  }

  public unequipItem(slot: EquipSlot, gx?: number, gy?: number): { ok: boolean; reason?: string } {
    const res = unequipSlotToGrid(this.player, slot, gx, gy);
    if (!res.ok) {
      if (res.reason) this.showBanner(res.reason);
      return { ok: false, reason: res.reason };
    }
    this.player = res.nextPlayer;
    soundEngine.playAnvil();
    this.syncPlayerAvatar();
    this.emitHud();
    return { ok: true };
  }

  public moveGridItem(uid: string, gx: number, gy: number): boolean {
    const res = movePlayerGridItem(this.player, uid, gx, gy);
    if (!res.ok) return false;
    this.player = res.nextPlayer;
    this.emitHud();
    return true;
  }

  public learnBook(uid: string): { ok: boolean; message: string } {
    const res = learnSpellBook(this.player, uid);
    if (!res.ok) {
      this.showBanner(res.message);
      return { ok: false, message: res.message };
    }
    this.player = res.nextPlayer;
    soundEngine.playLevelUp();
    this.showBanner(res.message);
    this.emitHud();
    return { ok: true, message: res.message };
  }

  public openLuckBox(uid: string): { ok: boolean; message: string } {
    const res = openBoxOfLuck(this.player, uid);
    if (!res.ok) {
      this.showBanner(res.message);
      return { ok: false, message: res.message };
    }
    this.player = res.nextPlayer;
    if (res.rewardItemId) {
      soundEngine.playLevelUp();
    } else {
      soundEngine.playCoin();
    }
    this.showBanner(res.message);
    this.emitHud();
    return { ok: true, message: res.message };
  }

  public linkSkill(skillId: SkillId, slotIndex: number): { ok: boolean; message?: string } {
    const res = linkSkillToSlot(this.player, skillId, slotIndex);
    if (!res.ok) {
      if (res.message) this.showBanner(res.message);
      return { ok: false, message: res.message };
    }
    this.player = res.nextPlayer;
    soundEngine.playCoin();
    if (res.message) this.showBanner(res.message);
    this.emitHud();
    return { ok: true, message: res.message };
  }

  public selectSkillSlot(slotIndex: number): void {
    const res = selectSkillSlot(this.player, slotIndex);
    if (!res.ok) return;
    this.player = res.nextPlayer;
    this.emitHud();
  }

  public applyJewelToGridItem(
    jewelUid: string,
    targetUid: string
  ): { ok: boolean; upgraded?: boolean; message: string } {
    const res = applyJewelUpgradeOnBagItem(this.player, jewelUid, targetUid);
    if (!res.ok) {
      this.showBanner(res.message);
      return { ok: false, message: res.message };
    }
    this.player = res.nextPlayer;
    if (res.upgraded) {
      soundEngine.playLevelUp();
    } else {
      soundEngine.playPlayerHurt();
    }
    this.showBanner(res.message);
    this.emitHud();
    return { ok: true, upgraded: res.upgraded, message: res.message };
  }

  public applyJewelToEquipSlot(
    jewelUid: string,
    slot: EquipSlot
  ): { ok: boolean; upgraded?: boolean; message: string } {
    const res = applyJewelUpgradeOnEquippedSlot(this.player, jewelUid, slot);
    if (!res.ok) {
      this.showBanner(res.message);
      return { ok: false, message: res.message };
    }
    this.player = res.nextPlayer;
    if (res.upgraded) {
      soundEngine.playLevelUp();
    } else {
      soundEngine.playPlayerHurt();
    }
    this.syncPlayerAvatar();
    this.showBanner(res.message);
    this.emitHud();
    return { ok: true, upgraded: res.upgraded, message: res.message };
  }

  public allocateStat(
    stat: keyof Pick<CharacterAttributes, 'str' | 'agi' | 'vit' | 'ene'>
  ): void {
    const res = allocateStatPoint(this.player, stat);
    if (!res.ok) return;
    this.player = res.nextPlayer;
    soundEngine.playCoin();
    this.emitHud();
  }

  public assignCustomPotion(itemId: string, slot: 'r' | 'g' = 'g'): void {
    const res = assignCustomPotionHotkey(this.player, itemId, slot);
    if (!res.ok) {
      if (res.message) this.showBanner(res.message);
      return;
    }
    this.player = res.nextPlayer;
    soundEngine.playCoin();
    if (res.message) this.showBanner(res.message);
    this.emitHud();
  }

  public usePotionSlot(slot: 'q' | 'e' | 'r' | 'g'): void {
    const itemId = this.player.potionHotkeys[slot];
    if (!itemId) {
      if (slot === 'g') {
        this.showBanner('Drag a potion from Inventory [V] into [G] first.');
      }
      return;
    }
    this.useQuickPotion(itemId);
  }

  public useQuickPotion(itemId: string): void {
    const res = usePotionById(this.player, this.buffs, itemId);
    if (!res.ok) {
      if (res.message) this.showBanner(res.message);
      return;
    }
    this.player = res.nextPlayer;
    this.buffs = res.nextBuffs;
    soundEngine.playPotion();
    if (res.message) this.showBanner(res.message);
    this.emitHud();
  }

  public interactFromHud(): void {
    this.handleInteract();
  }

  private showBanner(msg: string): void {
    this.bannerMessage = msg;
    this.bannerTimer = 2.6;
    this.emitHud();
  }

  private loadMap(mapId: MapId): void {
    if (this.activeMap) {
      this.scene.remove(this.activeMap.root);
      this.activeMap.dispose();
    }
    this.monsters.forEach((m) => this.scene.remove(m.group));
    this.monsters = [];
    this.lootDrops.forEach((l) => this.scene.remove(l.mesh));
    this.lootDrops = [];
    this.monsterProjectiles.forEach((p) => {
      p.active = false;
      p.mesh.visible = false;
    });
    this.playerProjectiles.forEach((p) => {
      p.active = false;
      p.mesh.visible = false;
    });

    this.currentMapId = mapId;
    if (mapId === 'town') {
      this.activeMap = buildTownMap(this.textures);
      this.scene.background = new THREE.Color(0x090e1c);
      this.scene.fog = new THREE.FogExp2(0x090e1c, 0.011);
      this.hemiLight.intensity = 0.78;
      this.moonLight.intensity = 1.05;
      this.playerTorch.intensity = 3.5;
    } else {
      this.activeMap = buildBoneyardMap(this.textures);
      this.scene.background = new THREE.Color(0x06070b);
      this.scene.fog = new THREE.FogExp2(0x06070b, 0.038);
      this.hemiLight.intensity = 0.28;
      this.moonLight.intensity = 0.12;
      this.playerTorch.intensity = 7.5;
    }

    this.scene.add(this.activeMap.root);
    this.playerPos.copy(this.activeMap.playerSpawn);
    this.playerVel.set(0, 0, 0);
    this.yaw = this.activeMap.playerSpawnYaw;
    this.pitch = 0;

    this.activeMap.monsterSpawns.forEach((sp) => {
      const def = MONSTERS[sp.kind];
      const { group, bodyParts, rightArm } = createMonsterModel(sp.kind);
      group.position.copy(sp.position);
      this.scene.add(group);
      this.monsters.push({
        id: sp.id,
        kind: sp.kind,
        spawnPos: sp.position.clone(),
        group,
        bodyParts,
        rightArm,
        hp: def.maxHp,
        maxHp: def.maxHp,
        alive: true,
        koTimer: 0,
        respawnTimer: 0,
        attackCooldown: 0.4,
        windupTimer: 0,
        isWindingUp: false,
        hitFlashTimer: 0,
        witherTimer: 0,
        witherTickTimer: 0,
        chillTimer: 0,
        poisonTimer: 0,
        poisonTickTimer: 0,
        flankDir: Math.random() < 0.5 ? 1 : -1,
        velocity: new THREE.Vector3(),
        baseY: sp.kind === 'ghost' ? 0.25 : 0,
      });
    });

    this.applyCameraModeVisuals();
    this.emitHud();
  }

  private syncPlayerAvatar(): void {
    const key = `${this.player.playerClass}:${JSON.stringify(
      this.player.equipment
    )}:${JSON.stringify(this.player.equipmentUpgrades)}:${JSON.stringify(
      this.player.colorVariant
    )}`;
    if (this.avatarEquipKey === key && this.playerAvatar) return;

    if (this.playerAvatar) {
      this.scene.remove(this.playerAvatar.group);
    }
    this.playerAvatar = createPlayerAvatarModel(
      this.player.playerClass,
      this.player.equipment,
      this.player.equipmentUpgrades,
      this.player.colorVariant
    );
    this.avatarEquipKey = key;
    this.playerAvatar.group.position.copy(this.playerPos);
    this.playerAvatar.group.rotation.y = this.yaw + Math.PI;
    this.playerAvatar.group.visible =
      this.phase === 'playing' && this.options.cameraMode === 'iso';
    this.scene.add(this.playerAvatar.group);
  }

  private applyCameraModeVisuals(): void {
    const isIso = this.options.cameraMode === 'iso';
    const inGameplay = this.phase !== 'title';
    if (this.activeMap) {
      const showRoofs = !(inGameplay && isIso);
      for (const obj of this.activeMap.fpsOnlyMeshes) {
        obj.visible = showRoofs;
      }
      if (this.activeMap.treeCrownMaterial) {
        this.activeMap.treeCrownMaterial.transparent = isIso;
        this.activeMap.treeCrownMaterial.opacity = isIso ? 0.68 : 1.0;
        this.activeMap.treeCrownMaterial.needsUpdate = true;
      }
    }
    this.weaponAnchor.visible = inGameplay && !isIso;
    if (this.playerAvatar) {
      this.playerAvatar.group.visible = inGameplay && isIso;
    }
    if (isIso && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    if (this.currentMapId === 'town') {
      this.scene.fog = new THREE.FogExp2(
        0x090e1c,
        isIso && inGameplay ? 0.0045 : 0.011
      );
      this.hemiLight.intensity = isIso && inGameplay ? 0.94 : 0.78;
      this.playerTorch.intensity = 3.5;
    } else {
      this.scene.fog = new THREE.FogExp2(
        0x06070b,
        isIso && inGameplay ? 0.011 : 0.038
      );
      this.hemiLight.intensity = isIso && inGameplay ? 0.56 : 0.28;
      this.playerTorch.intensity = isIso && inGameplay ? 10.5 : 7.5;
    }
  }

  private syncWeaponViewModel(): void {
    if (this.currentWeaponVisualId === this.player.equipment.weapon) return;
    if (this.weaponModelGroup) {
      this.weaponAnchor.remove(this.weaponModelGroup);
    }
    const { group, tipObject } = createWeaponViewModel(
      this.player.equipment.weapon
    );
    this.weaponModelGroup = group;
    this.weaponTipObj = tipObject;
    this.currentWeaponVisualId = this.player.equipment.weapon;
    this.weaponAnchor.add(group);
  }

  private spawnParticle(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number,
    life = 0.45,
    scale = 1.0
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    slot.active = true;
    slot.pos.copy(pos);
    slot.vel.copy(vel);
    slot.life = life;
    slot.maxLife = life;
    slot.scale = scale;
    slot.color.setHex(colorHex);
  }

  private emitBurst(
    pos: THREE.Vector3,
    count: number,
    colorHex: number,
    speed = 3.2,
    scale = 1.0
  ): void {
    for (let i = 0; i < count; i++) {
      _vecA.set(
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.9 + 0.8,
        (Math.random() - 0.5) * speed
      );
      this.spawnParticle(
        pos,
        _vecA,
        colorHex,
        0.3 + Math.random() * 0.25,
        scale
      );
    }
  }

  private addFloatingDamage(
    text: string,
    worldPos: THREE.Vector3,
    color: string
  ): void {
    this.floatIdCounter += 1;
    this.floatingDamages.push({
      id: this.floatIdCounter,
      text,
      worldPos: worldPos.clone(),
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  private triggerPrimaryAttack(): void {
    if (this.isSitting) {
      this.isSitting = false;
    }
    if (this.swingCooldown > 0 || this.swingTimer > 0) return;

    const stats = computePlayerStats(this.player, this.buffs);
    this.swingIsHeavy = false;
    this.swingSkillId = null;
    this.swingIsStaff = stats.isRangedStaff;
    this.swingDuration = 0.3 / stats.attackSpeed;
    this.swingTimer = this.swingDuration;
    this.swingCooldown = this.swingDuration + 0.08;
    this.swingHitDone = false;
    soundEngine.playSwing(false);
    this.emitHud();
  }

  public castSkillSlot(slotIndex: number): void {
    if (this.phase !== 'playing') return;
    if (this.isSitting) {
      this.isSitting = false;
    }
    const skillId = this.player.skillSlots[slotIndex];
    if (!skillId) {
      this.showBanner(`No skill assigned to Slot ${slotIndex + 1} [X]`);
      return;
    }
    const skillDef = SKILLS[skillId];
    if (!skillDef) return;
    if (skillDef.allowedClass !== this.player.playerClass) {
      this.showBanner(`Only ${skillDef.allowedClass}s can cast ${skillDef.name}.`);
      return;
    }
    if (this.skillCooldowns[slotIndex] > 0 || this.swingTimer > 0) {
      return;
    }
    if (this.player.mp < skillDef.mpCost) {
      this.showBanner(`Not enough Mana (${skillDef.mpCost} MP)`);
      return;
    }

    this.player = { ...this.player, mp: this.player.mp - skillDef.mpCost };
    this.skillCooldowns[slotIndex] = skillDef.cooldown;

    if (
      skillId === 'heavy_strike' ||
      skillId === 'twisting_slash' ||
      skillId === 'death_stab' ||
      skillId === 'rageful_blow'
    ) {
      const stats = computePlayerStats(this.player, this.buffs);
      this.swingIsHeavy = true;
      this.swingSkillId = skillId;
      this.swingIsStaff = false;
      this.swingDuration = (skillId === 'twisting_slash' ? 0.36 : 0.42) / stats.attackSpeed;
      this.swingTimer = this.swingDuration;
      this.swingCooldown = this.swingDuration + 0.08;
      this.swingHitDone = false;
      soundEngine.playSwing(true);
    } else {
      // Wizard Spell Cast
      const dmg = rollSpellDamage(this.player, this.buffs, skillId);
      const projKind = skillId as PlayerProjectileKind;
      const speedMap: Record<PlayerProjectileKind, number> = {
        staff_orb: 17.5,
        frostbite: 20,
        flames: 18,
        energy_beam: 27,
        poison: 19,
      };
      this.spawnPlayerProjectile(
        projKind,
        dmg,
        speedMap[projKind],
        skillId === 'energy_beam'
      );
      this.swingIsHeavy = false;
      this.swingSkillId = null;
      this.swingIsStaff = false;
      this.swingDuration = 0.24;
      this.swingTimer = 0.24;
      this.swingHitDone = true;
      soundEngine.playSwing(true);
    }

    this.emitHud();
  }

  private spawnPlayerProjectile(
    kind: PlayerProjectileKind,
    damage: number,
    speed: number,
    piercing: boolean
  ): void {
    const slot = this.playerProjectiles.find((p) => !p.active);
    if (!slot) return;

    const colorMap: Record<PlayerProjectileKind, number> = {
      staff_orb: 0x60a5fa,
      frostbite: 0x38bdf8,
      flames: 0xf97316,
      energy_beam: 0xc084fc,
      poison: 0x4ade80,
    };

    const isIso = this.options.cameraMode === 'iso';
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(
      new THREE.Euler(isIso ? 0 : this.pitch, this.yaw, 0, 'YXZ')
    );

    slot.active = true;
    slot.kind = kind;
    slot.damage = damage;
    slot.life =
      kind === 'staff_orb' ? 0.66 : kind === 'energy_beam' ? 1.4 : 1.8;
    slot.maxLife = slot.life;
    slot.piercing = piercing;
    slot.hitIds.clear();

    if (!isIso && this.weaponTipObj) {
      this.weaponTipObj.getWorldPosition(slot.pos);
      slot.pos.lerp(
        new THREE.Vector3(
          this.playerPos.x + dir.x * 1.1,
          this.playerPos.y + EYE_HEIGHT - 0.12 + dir.y * 1.1,
          this.playerPos.z + dir.z * 1.1
        ),
        0.65
      );
    } else {
      slot.pos.set(
        this.playerPos.x + dir.x * 0.75,
        this.playerPos.y + 1.25,
        this.playerPos.z + dir.z * 0.75
      );
    }
    slot.vel.copy(dir).multiplyScalar(speed);

    const mat = slot.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorMap[kind]);
    mat.transparent = false;
    mat.opacity = 1;
    const scale =
      kind === 'flames'
        ? 1.55
        : kind === 'energy_beam'
          ? 1.4
          : kind === 'staff_orb'
            ? 0.95
            : 1.2;
    slot.baseScale = scale;
    slot.mesh.scale.setScalar(scale);
    slot.mesh.position.copy(slot.pos);
    slot.mesh.visible = true;
  }

  private isPlayerInsideTown(): boolean {
    return (
      this.currentMapId === 'town' &&
      Math.abs(this.playerPos.x) <= 25.5 &&
      Math.abs(this.playerPos.z) <= 25.8
    );
  }

  private isInsideTownSafeZone(pos: THREE.Vector3): boolean {
    return Math.abs(pos.x) <= 25.5 && Math.abs(pos.z) <= 25.8;
  }

  private performPrimaryHit(): void {
    if (this.swingIsStaff) {
      const roll = rollWeaponDamage(this.player, this.buffs, Math.random, false);
      this.spawnPlayerProjectile('staff_orb', roll.damage, 17.5, false);
      return;
    }

    if (this.isPlayerInsideTown()) return;

    const skillId = this.swingSkillId;
    const isTwisting = skillId === 'twisting_slash';
    const isDeathStab = skillId === 'death_stab';
    const isRageful = skillId === 'rageful_blow';

    const reach = isDeathStab
      ? 4.3
      : isRageful
        ? 3.85
        : isTwisting
          ? 3.6
          : this.swingIsHeavy
            ? 3.5
            : 3.0;
    const coneCos = isTwisting
      ? -1.0
      : isRageful
        ? -0.25
        : isDeathStab
          ? 0.72
          : this.swingIsHeavy
            ? 0.25
            : 0.48;

    _vecA.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();

    if (isTwisting) {
      this.emitBurst(
        this.playerPos.clone().add(new THREE.Vector3(0, 1.15, 0)),
        18,
        0xfb923c,
        5.5,
        1.15
      );
    } else if (isRageful) {
      this.emitBurst(
        this.playerPos.clone().addScaledVector(_vecA, 1.8).add(new THREE.Vector3(0, 0.35, 0)),
        22,
        0xfacc15,
        5.8,
        1.3
      );
    }

    const stats = computePlayerStats(this.player, this.buffs);
    let hitAny = false;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      if (this.currentMapId === 'town' && this.isInsideTownSafeZone(m.group.position)) {
        continue;
      }
      _vecB.subVectors(m.group.position, this.playerPos);
      _vecB.y = 0;
      const dist = _vecB.length();
      if (dist > reach) continue;
      if (dist > 0.05) {
        _vecB.divideScalar(dist);
        if (_vecA.dot(_vecB) < coneCos) continue;
      }

      let rawDmg = 0;
      let witheringTriggered = stats.withering;
      if (skillId) {
        rawDmg = rollSpellDamage(this.player, this.buffs, skillId);
        if (witheringTriggered) {
          rawDmg += Math.round(5 + this.player.level * 1.5);
        }
      } else {
        const roll = rollWeaponDamage(this.player, this.buffs, Math.random, false);
        rawDmg = roll.damage;
        witheringTriggered = roll.witheringTriggered;
      }

      const def = MONSTERS[m.kind];
      const finalDmg = calculateMonsterHitDamage(rawDmg, def.defense);

      m.hp = Math.max(0, m.hp - finalDmg);
      m.hitFlashTimer = 0.07;
      const pushDir = isTwisting ? _vecB : _vecA;
      const knockback = isRageful ? 8.5 : isDeathStab ? 6.5 : this.swingIsHeavy ? 6.8 : 4.2;
      m.velocity.addScaledVector(pushDir, knockback);

      if (witheringTriggered) {
        m.witherTimer = 4.0;
        m.witherTickTimer = 0.9;
      }

      const dmgColor = witheringTriggered
        ? '#c084fc'
        : isDeathStab
          ? '#f87171'
          : isRageful
            ? '#facc15'
            : '#fde047';
      _vecC.copy(m.group.position).add(new THREE.Vector3(0, 1.85, 0));
      this.addFloatingDamage(
        witheringTriggered ? `${finalDmg} (Wither)` : `${finalDmg}`,
        _vecC,
        dmgColor
      );

      this.emitBurst(
        _vecC,
        witheringTriggered ? 16 : 11,
        witheringTriggered
          ? 0x9333ea
          : isDeathStab
            ? 0xef4444
            : isRageful
              ? 0xfacc15
              : 0xfef08a,
        3.6,
        1.15
      );

      hitAny = true;

      if (m.hp <= 0) {
        this.handleMonsterDefeated(m);
      } else {
        soundEngine.playHit(witheringTriggered, false);
      }

      if (!this.swingIsHeavy || isDeathStab) break;
    }

    if (hitAny) {
      this.hitstopTimer = this.swingIsHeavy ? 0.055 : 0.032;
      this.trauma = Math.min(
        1,
        this.trauma + (isRageful ? 0.5 : this.swingIsHeavy ? 0.38 : 0.22)
      );
    }
  }

  private applySpellHitToMonster(
    m: MonsterEntity,
    proj: PlayerProjectileEntity
  ): void {
    const def = MONSTERS[m.kind];
    const finalDmg = calculateMonsterHitDamage(proj.damage, def.defense);
    m.hp = Math.max(0, m.hp - finalDmg);
    m.hitFlashTimer = 0.07;

    _vecA.copy(proj.vel).setY(0).normalize();
    m.velocity.addScaledVector(_vecA, proj.kind === 'flames' ? 6.0 : 3.2);

    let color = '#93c5fd';
    let label = `${finalDmg}`;
    let burstHex = 0x60a5fa;

    if (proj.kind === 'frostbite') {
      m.chillTimer = 3.5;
      color = '#38bdf8';
      label = `${finalDmg} (Chill)`;
      burstHex = 0x38bdf8;
    } else if (proj.kind === 'flames') {
      color = '#fb923c';
      burstHex = 0xf97316;
    } else if (proj.kind === 'energy_beam') {
      color = '#e879f9';
      burstHex = 0xc084fc;
    } else if (proj.kind === 'poison') {
      m.poisonTimer = 5.0;
      m.poisonTickTimer = 1.0;
      color = '#4ade80';
      label = `${finalDmg} (Poison)`;
      burstHex = 0x4ade80;
    }

    _vecC.copy(m.group.position).add(new THREE.Vector3(0, 1.85, 0));
    this.addFloatingDamage(label, _vecC, color);
    this.emitBurst(_vecC, 12, burstHex, 3.6, 1.15);

    if (m.hp <= 0) {
      this.handleMonsterDefeated(m);
    } else {
      soundEngine.playHit(proj.kind === 'energy_beam', false);
    }
  }

  private handleMonsterDefeated(m: MonsterEntity): void {
    if (!m.alive) return;
    const def = MONSTERS[m.kind];
    m.alive = false;
    m.koTimer = 0.42;
    m.respawnTimer = 45 + Math.random() * 15;
    m.isWindingUp = false;
    m.witherTimer = 0;
    m.chillTimer = 0;
    m.poisonTimer = 0;

    soundEngine.playHit(this.player.equipment.weapon === 'black_sword', true);
    this.emitBurst(
      m.group.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
      18,
      0xef4444,
      4.2,
      1.25
    );

    const xpRes = grantExperience(
      { ...this.player, kills: this.player.kills + 1 },
      def.xpReward
    );
    this.player = xpRes.nextPlayer;
    if (xpRes.leveledUp) {
      soundEngine.playLevelUp();
      this.showBanner(
        `LEVEL UP! Level ${this.player.level} (+${xpRes.levelsGained * 7} Stat Points [C])`
      );
      this.emitBurst(
        this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)),
        24,
        0xfacc15,
        4.6,
        1.4
      );
    }

    const drop = rollMonsterLoot(m.kind);
    const dropRarity = drop.itemId ? ITEMS[drop.itemId]?.rarity : undefined;
    const lootVisualKind: 'gold' | 'item' | 'rare' | 'jewel' | 'luckbox' =
      drop.gold > 0
        ? 'gold'
        : drop.itemId === 'box_of_luck'
          ? 'luckbox'
          : dropRarity === 'jewel'
            ? 'jewel'
            : dropRarity === 'rare'
              ? 'rare'
              : 'item';
    const lootMesh = createLootMesh(lootVisualKind);
    lootMesh.position.copy(m.group.position);
    lootMesh.position.y = 0;
    this.scene.add(lootMesh);
    this.lootCounter += 1;
    this.lootDrops.push({
      id: `loot_${this.lootCounter}`,
      mesh: lootMesh,
      position: lootMesh.position.clone(),
      gold: drop.gold,
      itemId: drop.itemId,
      life: 90,
    });

    this.emitHud();
  }

  private handleInteract(): void {
    const prompt = this.computeActivePrompt();
    if (!prompt) {
      if (this.isSitting) {
        this.isSitting = false;
        this.emitHud();
      }
      return;
    }

    if (
      prompt.type === 'barmaid' ||
      prompt.type === 'blacksmith' ||
      prompt.type === 'dervin'
    ) {
      this.setModalOpen(true);
      this.callbacks.onOpenShop(prompt.type);
    } else if (prompt.type === 'chair' && this.activeMap) {
      if (this.isSitting) {
        this.isSitting = false;
      } else {
        const chair = this.activeMap.chairs.find((c) => c.id === prompt.targetId);
        if (chair) {
          this.isSitting = true;
          this.sitAnchor.copy(chair.position);
          this.playerPos.set(chair.position.x, 0, chair.position.z);
          this.yaw = chair.lookYaw;
          this.pitch = -0.05;
          this.showBanner('Resting in the Tavern (HP & MP regenerating)');
        }
      }
      this.emitHud();
    } else if (prompt.type === 'portal' && this.activeMap) {
      const portal = this.activeMap.portals.find((p) => p.id === prompt.targetId);
      if (portal) {
        this.teleportTo(portal.targetMap);
      }
    } else if (prompt.type === 'loot') {
      const loot = this.lootDrops.find((l) => l.id === prompt.targetId);
      if (loot) {
        this.collectLoot(loot);
      }
    }
  }

  private collectLoot(loot: LootEntity): void {
    if (loot.gold > 0) {
      this.scene.remove(loot.mesh);
      this.lootDrops = this.lootDrops.filter((l) => l.id !== loot.id);
      this.player = { ...this.player, gold: this.player.gold + loot.gold };
      soundEngine.playCoin();
      this.showBanner(`Picked up ${loot.gold} Gold`);
    } else if (loot.itemId) {
      const res = grantLootItemToPlayer(this.player, loot.itemId, 1);
      if (!res.ok) {
        this.showBanner(res.reason ?? 'Inventory is full!');
        return;
      }
      this.scene.remove(loot.mesh);
      this.lootDrops = this.lootDrops.filter((l) => l.id !== loot.id);
      const def = ITEMS[loot.itemId];
      this.player = res.nextPlayer;
      soundEngine.playCoin();
      this.showBanner(`Looted ${def?.name ?? loot.itemId}`);
    }
    this.emitHud();
  }

  private computeActivePrompt(): ActivePrompt | null {
    if (!this.activeMap) return null;

    if (this.isSitting) {
      return { type: 'chair', label: 'Stand Up [F]', targetId: 'sitting' };
    }

    for (const l of this.lootDrops) {
      if (l.position.distanceTo(this.playerPos) < 2.3) {
        const name =
          l.gold > 0
            ? `${l.gold} Gold`
            : ITEMS[l.itemId ?? '']?.name ?? 'Item';
        return { type: 'loot', label: `Pick up ${name} [F]`, targetId: l.id };
      }
    }

    if (
      this.activeMap.barmaidAnchor &&
      this.activeMap.barmaidAnchor.distanceTo(this.playerPos) < 3.2
    ) {
      return {
        type: 'barmaid',
        label: 'Talk to Barmaid [F]',
        sublabel: 'Potions & Traveler Charms',
      };
    }

    if (
      this.activeMap.blacksmithAnchor &&
      this.activeMap.blacksmithAnchor.distanceTo(this.playerPos) < 3.4
    ) {
      return {
        type: 'blacksmith',
        label: 'Talk to Blacksmith [F]',
        sublabel: 'Knight Weapons & Armor Sets',
      };
    }

    if (
      this.activeMap.dervinAnchor &&
      this.activeMap.dervinAnchor.distanceTo(this.playerPos) < 3.4
    ) {
      return {
        type: 'dervin',
        label: 'Talk to Dervin the Mage [F]',
        sublabel: 'Spell Books, Wizard Gear & Rings',
      };
    }

    for (const p of this.activeMap.portals) {
      if (p.position.distanceTo(this.playerPos) < 2.8) {
        return { type: 'portal', label: `${p.label} [F]`, targetId: p.id };
      }
    }

    for (const c of this.activeMap.chairs) {
      if (c.position.distanceTo(this.playerPos) < 2.0) {
        return {
          type: 'chair',
          label: 'Sit on Chair [F]',
          sublabel: 'Rest & Recover',
          targetId: c.id,
        };
      }
    }

    return null;
  }

  private findTargetMonster() {
    if (this.isPlayerInsideTown()) return null;
    _vecA.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    let best: MonsterEntity | null = null;
    let bestDist = 14;

    for (const m of this.monsters) {
      if (!m.alive) continue;
      if (this.currentMapId === 'town' && this.isInsideTownSafeZone(m.group.position)) {
        continue;
      }
      _vecB.subVectors(m.group.position, this.playerPos);
      _vecB.y = 0;
      const dist = _vecB.length();
      if (dist > bestDist) continue;
      if (dist > 0.1) {
        _vecB.divideScalar(dist);
        if (_vecA.dot(_vecB) < 0.72) continue;
      }
      bestDist = dist;
      best = m;
    }

    if (!best) return null;
    const def = MONSTERS[best.kind];
    return {
      name: def.name,
      hp: Math.round(best.hp),
      maxHp: best.maxHp,
      withered: best.witherTimer > 0,
      chilled: best.chillTimer > 0,
      poisoned: best.poisonTimer > 0,
      kind: best.kind,
    };
  }

  private resolveCollisions(pos: THREE.Vector3, colliders: ColliderBox[]): void {
    for (const box of colliders) {
      const closestX = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = PLAYER_RADIUS - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          pos.z += PLAYER_RADIUS;
        }
      }
    }
  }

  private pointHitsCollider(
    pos: THREE.Vector3,
    colliders: ColliderBox[],
    forProjectile = false
  ): boolean {
    for (const box of colliders) {
      if (forProjectile && box.blocksProjectiles === false) continue;
      if (
        pos.x >= box.minX &&
        pos.x <= box.maxX &&
        pos.z >= box.minZ &&
        pos.z <= box.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  private hasLineOfSight(
    from: THREE.Vector3,
    to: THREE.Vector3,
    colliders: ColliderBox[]
  ): boolean {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 1.0) return true;
    const nx = dx / dist;
    const nz = dz / dist;
    for (let t = 0.55; t < dist - 0.55; t += 0.45) {
      _vecB.set(from.x + nx * t, 1.2, from.z + nz * t);
      if (this.pointHitsCollider(_vecB, colliders, true)) {
        return false;
      }
    }
    return true;
  }

  private loop = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const totalDt = Math.min(rawDt, 0.14);
    const steps = totalDt > 0.05 ? 3 : 1;
    const stepDt = totalDt / steps;
    for (let s = 0; s < steps; s++) {
      this.update(stepDt);
    }
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerMessage = null;
        this.emitHud();
      }
    }

    if (this.activeMap && this.phase !== 'paused') {
      const t = performance.now() * 0.006;
      this.activeMap.torchFlames.forEach((f, idx) => {
        const s = 0.88 + Math.sin(t + idx * 1.7) * 0.16;
        f.scale.set(s, 0.9 + Math.cos(t * 1.3 + idx) * 0.2, s);
      });
      this.activeMap.portals.forEach((p) => {
        p.swirlMesh.rotation.z += dt * 0.6;
        const sc = 0.96 + Math.sin(t * 0.5) * 0.04;
        p.swirlMesh.scale.set(sc, 1, 1);
      });
      this.updateDayNight(dt);
    }

    if (this.phase === 'title') {
      this.tourAngle += dt * 0.18;
      this.camera.position.set(
        Math.sin(this.tourAngle) * 16,
        7.5 + Math.sin(this.tourAngle * 1.4) * 1.1,
        Math.cos(this.tourAngle) * 16 + 2
      );
      this.camera.lookAt(0, 2.0, -4);
      this.playerTorch.position.set(0, -50, 0);
      return;
    }

    if (this.phase !== 'playing') return;

    this.updateParticles(dt);
    this.updateFloatingDamage(dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.8);

    for (let i = 0; i < 4; i++) {
      if (this.skillCooldowns[i] > 0) {
        this.skillCooldowns[i] = Math.max(0, this.skillCooldowns[i] - dt);
      }
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.applyCameraTransform(dt);
      return;
    }

    let buffsChanged = false;
    if (this.buffs.atkRemaining > 0) {
      this.buffs.atkRemaining = Math.max(0, this.buffs.atkRemaining - dt);
      if (this.buffs.atkRemaining === 0) {
        this.buffs.atkBonus = 0;
        buffsChanged = true;
      }
    }
    if (this.buffs.defRemaining > 0) {
      this.buffs.defRemaining = Math.max(0, this.buffs.defRemaining - dt);
      if (this.buffs.defRemaining === 0) {
        this.buffs.defBonus = 0;
        buffsChanged = true;
      }
    }
    if (buffsChanged) this.emitHud();

    if (!this.modalOpen) {
      this.updatePlayerMovement(dt);
      this.updateWeaponSwing(dt);
    }

    const stats = computePlayerStats(this.player, this.buffs);
    if (this.isSitting) {
      this.player = {
        ...this.player,
        hp: Math.min(stats.maxHp, this.player.hp + dt * 7),
        mp: Math.min(stats.maxMp, this.player.mp + dt * 6),
      };
    } else {
      this.player = {
        ...this.player,
        mp: Math.min(stats.maxMp, this.player.mp + dt * stats.manaRegenPerSec),
      };
    }

    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const l = this.lootDrops[i];
      l.life -= dt;
      l.mesh.rotation.y += dt * 1.4;
      if (l.life <= 0) {
        this.scene.remove(l.mesh);
        this.lootDrops.splice(i, 1);
      } else if (l.position.distanceTo(this.playerPos) < 1.35) {
        this.collectLoot(l);
      }
    }

    this.updatePlayerProjectiles(dt);

    if (this.monsters.length > 0) {
      this.updateMonsters(dt);
      this.updateMonsterProjectiles(dt);
    }

    this.updateBarmaidBubble(dt);
    this.applyCameraTransform(dt);

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.1) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private updateDayNight(dt: number): void {
    if (this.currentMapId !== 'town' || !this.activeMap?.dayNightRig) return;
    const rig = this.activeMap.dayNightRig;
    const TOTAL_CYCLE = 840; // 14 minutes total: 7m day, 7m night
    this.dayNightTimer = (this.dayNightTimer + dt) % TOTAL_CYCLE;
    const t = this.dayNightTimer;

    const orbit = (t / TOTAL_CYCLE) * Math.PI * 2;
    const sunDist = 145;
    const sunX = Math.sin(orbit) * sunDist;
    const sunY = Math.cos(orbit) * 110;
    const sunZ = Math.sin(orbit * 0.5) * 35 - 25;

    rig.sunMesh.position.set(sunX, sunY, sunZ);
    rig.sunCorona.position.copy(rig.sunMesh.position);
    rig.sunCorona.lookAt(0, 0, 0);

    rig.moonMesh.position.set(-sunX, -sunY, -sunZ - 30);
    rig.moonHalo.position.copy(rig.moonMesh.position);
    rig.moonHalo.lookAt(0, 0, 0);

    // Drifting clouds across X
    for (const cloud of rig.cloudMeshes) {
      const speed = (cloud.userData.speed as number) || 1.0;
      cloud.position.x += dt * 1.8 * speed;
      if (cloud.position.x > 120) {
        cloud.position.x = -120;
      }
    }

    // Slowly rotate stars
    rig.starPoints.rotation.y += dt * 0.002;

    const isDay = sunY > 0;
    const sunFactor = THREE.MathUtils.clamp(sunY / 100, -1, 1);
    const dayProgress = Math.max(0, sunFactor);

    rig.starMat.opacity = THREE.MathUtils.lerp(1.0, 0.0, Math.min(1, dayProgress * 2.2));

    if (isDay) {
      this.moonLight.position.set(sunX, Math.max(20, sunY), sunZ);
      if (dayProgress < 0.28) {
        // Sunrise/sunset amber
        this.moonLight.color.setHex(0xfb923c);
        this.moonLight.intensity = THREE.MathUtils.lerp(0.35, 1.15, dayProgress / 0.28);
        this.hemiLight.color.setHex(0xc27848);
        this.hemiLight.groundColor.setHex(0x281812);
        this.hemiLight.intensity = 0.65;
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.setHex(0x221326);
        }
      } else {
        // Full daylight
        this.moonLight.color.setHex(0xfffae0);
        this.moonLight.intensity = 1.35;
        this.hemiLight.color.setHex(0x93c5fd);
        this.hemiLight.groundColor.setHex(0x364828);
        this.hemiLight.intensity = 0.95;
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.setHex(0x3b5375);
        }
      }
    } else {
      // Night lunar light
      this.moonLight.position.set(-sunX, Math.max(25, -sunY), -sunZ - 30);
      this.moonLight.color.setHex(0xc8dcff);
      this.moonLight.intensity = 0.95;
      this.hemiLight.color.setHex(0x1b2842);
      this.hemiLight.groundColor.setHex(0x0e141c);
      this.hemiLight.intensity = 0.52;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x090e1c);
      }
    }
  }

  private updatePlayerMovement(dt: number): void {
    if (this.options.cameraMode === 'fps') {
      if (this.keys.has('ArrowLeft')) this.yaw += 2.1 * dt;
      if (this.keys.has('ArrowRight')) this.yaw -= 2.1 * dt;
      if (this.keys.has('ArrowUp'))
        this.pitch = THREE.MathUtils.clamp(this.pitch + 1.4 * dt, -1.2, 1.2);
      if (this.keys.has('ArrowDown'))
        this.pitch = THREE.MathUtils.clamp(this.pitch - 1.4 * dt, -1.2, 1.2);
    }

    const fwd =
      (this.keys.has('KeyW') || (this.options.cameraMode === 'iso' && this.keys.has('ArrowUp')) ? 1 : 0) -
      (this.keys.has('KeyS') || (this.options.cameraMode === 'iso' && this.keys.has('ArrowDown')) ? 1 : 0);
    const strafe =
      (this.keys.has('KeyD') || (this.options.cameraMode === 'iso' && this.keys.has('ArrowRight')) ? 1 : 0) -
      (this.keys.has('KeyA') || (this.options.cameraMode === 'iso' && this.keys.has('ArrowLeft')) ? 1 : 0);

    if (this.isSitting) {
      if (fwd !== 0 || strafe !== 0) {
        this.isSitting = false;
      } else {
        return;
      }
    }

    // Actively pressing keyboard movement keys cancels point-and-click target
    if (fwd !== 0 || strafe !== 0) {
      this.isoMoveTarget = null;
      this.isoPendingInteract = null;
    }

    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const moveSpeed = sprint ? 7.4 : 5.4;

    let moveX = 0;
    let moveZ = 0;

    if (this.options.cameraMode === 'iso') {
      if (this.isoMoveTarget) {
        const dx = this.isoMoveTarget.x - this.playerPos.x;
        const dz = this.isoMoveTarget.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);

        // Check if pending interact target is reached
        if (this.isoPendingInteract) {
          if (this.isoPendingInteract.kind === 'npc' && dist <= 2.8) {
            const vId = this.isoPendingInteract.targetId as VendorId;
            this.setModalOpen(true);
            this.callbacks.onOpenShop(vId);
            this.isoMoveTarget = null;
            this.isoPendingInteract = null;
          } else if (this.isoPendingInteract.kind === 'portal' && dist <= 2.4) {
            this.teleportTo(this.isoPendingInteract.targetId as MapId);
            this.isoMoveTarget = null;
            this.isoPendingInteract = null;
          } else if (this.isoPendingInteract.kind === 'loot' && dist <= 2.2) {
            const loot = this.lootDrops.find((l) => l.id === this.isoPendingInteract!.targetId);
            if (loot) this.collectLoot(loot);
            this.isoMoveTarget = null;
            this.isoPendingInteract = null;
          } else if (this.isoPendingInteract.kind === 'monster' && dist <= (this.swingIsStaff ? 18.0 : 2.8)) {
            this.triggerPrimaryAttack();
            this.isoMoveTarget = null;
            this.isoPendingInteract = null;
          }
        }

        if (this.isoMoveTarget && dist > 0.35) {
          moveX = dx / dist;
          moveZ = dz / dist;
          this.yaw = Math.atan2(-moveX, -moveZ);
        } else if (this.isoMoveTarget) {
          this.isoMoveTarget = null;
        }
      } else if (fwd !== 0 || strafe !== 0) {
        // Closer ISO camera sits at (+6.2, +8.4, +6.8) looking toward player: screen-up is (-0.673, -0.739), screen-right is (0.739, -0.673)
        moveX = -0.6733 * fwd + 0.7393 * strafe;
        moveZ = -0.7393 * fwd - 0.6733 * strafe;
        const mag = Math.hypot(moveX, moveZ);
        if (mag > 0.001) {
          this.yaw = Math.atan2(-moveX / mag, -moveZ / mag);
        }
      }
    } else {
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      moveX = -sinY * fwd + cosY * strafe;
      moveZ = -cosY * fwd - sinY * strafe;
    }

    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0.001) {
      moveX /= mag;
      moveZ /= mag;
      this.walkPhase += dt * moveSpeed * 1.9;
    }

    this.playerPos.x += moveX * moveSpeed * dt;
    this.playerPos.z += moveZ * moveSpeed * dt;

    if (!this.onGround) {
      this.playerVel.y -= 18 * dt;
      this.playerPos.y += this.playerVel.y * dt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVel.y = 0;
        this.onGround = true;
      }
    }

    if (this.activeMap) {
      this.resolveCollisions(this.playerPos, this.activeMap.colliders);
    }
  }

  private updateWeaponSwing(dt: number): void {
    this.swingCooldown = Math.max(0, this.swingCooldown - dt);

    const stats = computePlayerStats(this.player, this.buffs);
    const bobX = Math.cos(this.walkPhase * 0.5) * 0.014;
    const bobY = Math.abs(Math.sin(this.walkPhase)) * 0.016;

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const progress = 1 - this.swingTimer / this.swingDuration;

      if (progress < 0.25) {
        const k = progress / 0.25;
        this.weaponAnchor.position.set(0.38 + k * 0.08, -0.44 + k * 0.12, -0.58);
        this.weaponAnchor.rotation.set(
          -0.42 + k * 0.45,
          -0.25 - k * 0.35,
          0.22 - k * 0.45
        );
      } else if (progress < 0.58) {
        const k = (progress - 0.25) / 0.33;
        this.weaponAnchor.position.set(
          0.46 - k * (this.swingIsStaff ? 0.15 : 0.48),
          -0.32 - k * 0.12,
          -0.58 - Math.sin(k * Math.PI) * 0.16
        );
        this.weaponAnchor.rotation.set(
          0.03 - k * (this.swingIsStaff ? 0.7 : 1.45),
          -0.6 + k * (this.swingIsStaff ? 0.35 : 1.15),
          -0.23 + k * (this.swingIsStaff ? 0.3 : 1.15)
        );
        if (!this.swingHitDone && k >= 0.32) {
          this.swingHitDone = true;
          this.performPrimaryHit();
        }
      } else {
        const k = (progress - 0.58) / 0.42;
        this.weaponAnchor.position.set(
          THREE.MathUtils.lerp(-0.02, 0.38, k),
          -0.44,
          -0.58
        );
        this.weaponAnchor.rotation.set(
          THREE.MathUtils.lerp(-1.42, -0.42, k),
          THREE.MathUtils.lerp(0.55, -0.25, k),
          THREE.MathUtils.lerp(0.92, 0.22, k)
        );
      }

      if (stats.withering) {
        this.witherTrailAccum += dt;
        if (this.witherTrailAccum >= 0.018) {
          this.witherTrailAccum = 0;
          if (this.options.cameraMode === 'iso' && this.playerAvatar) {
            _vecA
              .set(0, -0.48, 0.72)
              .applyMatrix4(this.playerAvatar.rightArmPivot.matrixWorld);
          } else if (this.weaponTipObj) {
            this.weaponTipObj.getWorldPosition(_vecA);
          } else {
            _vecA.copy(this.playerPos).add(new THREE.Vector3(0, 1.2, 0));
          }
          _vecB.set(
            (Math.random() - 0.5) * 0.45,
            0.35 + Math.random() * 0.35,
            (Math.random() - 0.5) * 0.45
          );
          this.spawnParticle(_vecA, _vecB, 0x9333ea, 0.38, 1.15);
          this.spawnParticle(_vecA, _vecB, 0x581c87, 0.44, 0.9);
        }
      }
    } else {
      this.weaponAnchor.position.set(0.38 + bobX, -0.44 - bobY, -0.58);
      this.weaponAnchor.rotation.set(-0.42, -0.25, 0.22);

      if (stats.withering && Math.random() < dt * 7) {
        if (this.options.cameraMode === 'iso' && this.playerAvatar) {
          _vecA
            .set(0, -0.48, 0.72)
            .applyMatrix4(this.playerAvatar.rightArmPivot.matrixWorld);
        } else if (this.weaponTipObj) {
          this.weaponTipObj.getWorldPosition(_vecA);
        } else {
          _vecA.copy(this.playerPos).add(new THREE.Vector3(0, 1.2, 0));
        }
        _vecB.set(
          (Math.random() - 0.5) * 0.25,
          0.35,
          (Math.random() - 0.5) * 0.25
        );
        this.spawnParticle(_vecA, _vecB, 0x7e22ce, 0.4, 0.75);
      }
    }
  }

  private updatePlayerProjectiles(dt: number): void {
    const colorMap: Record<PlayerProjectileKind, number> = {
      staff_orb: 0x60a5fa,
      frostbite: 0x38bdf8,
      flames: 0xf97316,
      energy_beam: 0xc084fc,
      poison: 0x4ade80,
    };

    for (const p of this.playerProjectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y += dt * 10;

      // Smoothly shrink & fade out near end of range (especially Wizard Staff orbs)
      const fadeWindow = p.kind === 'staff_orb' ? 0.24 : 0.16;
      if (p.life < fadeWindow && p.life > 0) {
        const k = Math.max(0.05, p.life / fadeWindow);
        p.mesh.scale.setScalar(p.baseScale * k);
        const mat = p.mesh.material as THREE.MeshBasicMaterial;
        mat.transparent = true;
        mat.opacity = k;
      }

      if (Math.random() < dt * 28) {
        _vecA.set(
          (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 0.4
        );
        this.spawnParticle(p.pos, _vecA, colorMap[p.kind], 0.22, 0.8);
      }

      if (
        p.pos.y < 0.08 ||
        (this.activeMap && this.pointHitsCollider(p.pos, this.activeMap.colliders, true))
      ) {
        this.emitBurst(p.pos, 8, colorMap[p.kind], 2.5, 0.9);
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      for (const m of this.monsters) {
        if (!m.alive || p.hitIds.has(m.id)) continue;
        if (this.currentMapId === 'town' && this.isInsideTownSafeZone(m.group.position)) {
          continue;
        }
        const dx = p.pos.x - m.group.position.x;
        const dz = p.pos.z - m.group.position.z;
        const dy = p.pos.y - (m.group.position.y + 1.1);
        if (dx * dx + dz * dz < 0.78 * 0.78 && Math.abs(dy) < 1.35) {
          p.hitIds.add(m.id);
          this.applySpellHitToMonster(m, p);

          // Flames AoE burst hits nearby enemies too
          if (p.kind === 'flames') {
            for (const other of this.monsters) {
              if (!other.alive || other.id === m.id) continue;
              if (other.group.position.distanceTo(p.pos) <= 3.1) {
                this.applySpellHitToMonster(other, p);
              }
            }
          }

          if (!p.piercing) {
            p.active = false;
            p.mesh.visible = false;
            break;
          }
        }
      }

      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  private updateMonsters(dt: number): void {
    let activeAttackers = 0;

    for (const m of this.monsters) {
      if (!m.alive) {
        if (m.koTimer > 0) {
          m.koTimer -= dt;
          const k = Math.max(0, m.koTimer / 0.42);
          m.group.rotation.x = (1 - k) * (Math.PI / 2);
          m.group.scale.setScalar(0.4 + k * 0.6);
          if (m.koTimer <= 0) {
            m.group.visible = false;
          }
        } else {
          m.respawnTimer -= dt;
          if (m.respawnTimer <= 0) {
            const def = MONSTERS[m.kind];
            m.alive = true;
            m.hp = def.maxHp;
            m.group.position.copy(m.spawnPos);
            m.group.rotation.set(0, 0, 0);
            m.group.scale.setScalar(1);
            m.group.visible = true;
            m.velocity.set(0, 0, 0);
            m.witherTimer = 0;
            m.chillTimer = 0;
            m.poisonTimer = 0;
          }
        }
        continue;
      }

      const def = MONSTERS[m.kind];

      if (m.hitFlashTimer > 0) {
        m.hitFlashTimer -= dt;
        const flashOn = m.hitFlashTimer > 0;
        m.bodyParts.forEach((mesh) => {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat && mat.emissive) {
            if (flashOn) {
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = 0.85;
            } else {
              mat.emissive.setHex(
                m.chillTimer > 0
                  ? 0x0284c7
                  : m.kind === 'ghost'
                    ? 0x265c7a
                    : 0x000000
              );
              mat.emissiveIntensity =
                m.chillTimer > 0 ? 0.45 : m.kind === 'ghost' ? 0.9 : 0;
            }
          }
        });
      }

      if (m.chillTimer > 0) {
        m.chillTimer = Math.max(0, m.chillTimer - dt);
      }

      // Black Sword Withering DoT
      if (m.witherTimer > 0) {
        m.witherTimer -= dt;
        m.witherTickTimer -= dt;
        if (Math.random() < dt * 10) {
          _vecA.copy(m.group.position).add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 0.5,
              0.8 + Math.random() * 0.9,
              (Math.random() - 0.5) * 0.5
            )
          );
          _vecB.set(0, 0.9, 0);
          this.spawnParticle(_vecA, _vecB, 0x9333ea, 0.45, 0.95);
        }
        if (m.witherTickTimer <= 0) {
          m.witherTickTimer = 0.9;
          const dotDmg = 4;
          m.hp = Math.max(0, m.hp - dotDmg);
          this.addFloatingDamage(
            `${dotDmg}`,
            m.group.position.clone().add(new THREE.Vector3(0, 1.9, 0)),
            '#a855f7'
          );
          if (m.hp <= 0) {
            this.handleMonsterDefeated(m);
            continue;
          }
        }
      }

      // Poison DoT
      if (m.poisonTimer > 0) {
        m.poisonTimer -= dt;
        m.poisonTickTimer -= dt;
        if (Math.random() < dt * 8) {
          _vecA.copy(m.group.position).add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 0.5,
              0.8 + Math.random() * 0.9,
              (Math.random() - 0.5) * 0.5
            )
          );
          _vecB.set(0, 0.8, 0);
          this.spawnParticle(_vecA, _vecB, 0x4ade80, 0.4, 0.9);
        }
        if (m.poisonTickTimer <= 0) {
          m.poisonTickTimer = 1.0;
          const pDmg = 6;
          m.hp = Math.max(0, m.hp - pDmg);
          this.addFloatingDamage(
            `${pDmg}`,
            m.group.position.clone().add(new THREE.Vector3(0, 1.95, 0)),
            '#4ade80'
          );
          if (m.hp <= 0) {
            this.handleMonsterDefeated(m);
            continue;
          }
        }
      }

      if (m.velocity.lengthSq() > 0.01) {
        m.group.position.addScaledVector(m.velocity, dt);
        m.velocity.multiplyScalar(Math.exp(-8 * dt));
      }

      const speedMult = m.chillTimer > 0 ? 0.55 : 1.0;

      _vecA.subVectors(this.playerPos, m.group.position);
      _vecA.y = 0;
      const dist = _vecA.length();

      const playerSafeInTown =
        this.currentMapId === 'town' && this.playerPos.z < 29.0;

      if (!playerSafeInTown && dist < def.aggroRange) {
        const angleToPlayer = Math.atan2(_vecA.x, _vecA.z);
        m.group.rotation.y = angleToPlayer;
        const hasLos =
          !def.isRanged ||
          !this.activeMap ||
          this.hasLineOfSight(
            m.group.position,
            this.playerPos,
            this.activeMap.colliders
          );

        if (m.isWindingUp) {
          m.windupTimer -= dt * speedMult;
          m.rightArm.rotation.x = -2.2;
          if (m.windupTimer <= 0) {
            m.isWindingUp = false;
            m.rightArm.rotation.x = 0.4;
            m.attackCooldown = def.attackCooldown;

            if (def.isRanged) {
              this.spawnMonsterProjectile(m, def.minDmg, def.maxDmg);
            } else if (dist <= def.attackRange + 0.65) {
              this.damagePlayer(
                def.minDmg +
                  Math.floor(Math.random() * (def.maxDmg - def.minDmg + 1)),
                'melee',
                m
              );
            }
          }
        } else {
          m.rightArm.rotation.x = THREE.MathUtils.damp(
            m.rightArm.rotation.x,
            0,
            10,
            dt
          );
          m.attackCooldown = Math.max(0, m.attackCooldown - dt * speedMult);

          if (def.isRanged) {
            if (!hasLos && dist > 0.1) {
              // Sidestep to seek line of sight around columns
              _vecA.divideScalar(dist);
              const tangX = -_vecA.z * m.flankDir;
              const tangZ = _vecA.x * m.flankDir;
              m.group.position.x +=
                (_vecA.x * 0.3 + tangX * 0.92) * def.speed * speedMult * dt;
              m.group.position.z +=
                (_vecA.z * 0.3 + tangZ * 0.92) * def.speed * speedMult * dt;
            } else if (dist < 6.0 && dist > 0.1) {
              _vecA.divideScalar(dist);
              m.group.position.addScaledVector(
                _vecA,
                -def.speed * 0.75 * speedMult * dt
              );
            } else if (dist > def.attackRange) {
              _vecA.divideScalar(dist);
              m.group.position.addScaledVector(
                _vecA,
                def.speed * speedMult * dt
              );
            }
          } else if (def.isFlanker) {
            if (dist > 0.1) {
              _vecA.divideScalar(dist);
              const tangX = -_vecA.z * m.flankDir;
              const tangZ = _vecA.x * m.flankDir;
              if (dist > def.attackRange * 0.85) {
                m.group.position.x +=
                  (_vecA.x * 0.72 + tangX * 0.68) * def.speed * speedMult * dt;
                m.group.position.z +=
                  (_vecA.z * 0.72 + tangZ * 0.68) * def.speed * speedMult * dt;
              } else {
                m.group.position.x += tangX * def.speed * 0.85 * speedMult * dt;
                m.group.position.z += tangZ * def.speed * 0.85 * speedMult * dt;
              }
            }
          } else {
            if (dist > def.attackRange * 0.82 && dist > 0.1) {
              _vecA.divideScalar(dist);
              m.group.position.addScaledVector(
                _vecA,
                def.speed * speedMult * dt
              );
            }
          }

          if (
            dist <= def.attackRange &&
            m.attackCooldown <= 0 &&
            activeAttackers < 3 &&
            hasLos
          ) {
            activeAttackers += 1;
            m.isWindingUp = true;
            m.windupTimer = def.windupDuration;
          }
        }
      } else {
        m.isWindingUp = false;
        // Roam peacefully back toward spawn territory when idle or when player enters Town safe zone
        _vecB.subVectors(m.spawnPos, m.group.position);
        _vecB.y = 0;
        const homeDist = _vecB.length();
        if (homeDist > 1.2) {
          _vecB.divideScalar(homeDist);
          m.group.rotation.y = Math.atan2(_vecB.x, _vecB.z);
          m.group.position.addScaledVector(
            _vecB,
            def.speed * 0.55 * speedMult * dt
          );
        }
      }

      if (m.kind === 'ghost') {
        m.group.position.y =
          m.baseY + Math.sin(performance.now() * 0.004 + m.spawnPos.z) * 0.18;
      } else if (m.kind === 'spider') {
        m.rightArm.rotation.y =
          Math.sin(performance.now() * 0.012 + m.spawnPos.x) * 0.22;
      }

      if (this.activeMap) {
        this.resolveCollisions(m.group.position, this.activeMap.colliders);
      }

      // Town is a strict safe zone: monsters never enter or crowd the South Gate (z = 26)
      if (this.currentMapId === 'town' && m.group.position.z < 31.5) {
        m.group.position.z = 31.5;
      }
    }
  }

  private spawnMonsterProjectile(
    m: MonsterEntity,
    minDmg: number,
    maxDmg: number
  ): void {
    const slot = this.monsterProjectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.life = 2.6;
    slot.damage = minDmg + Math.floor(Math.random() * (maxDmg - minDmg + 1));
    slot.pos.copy(m.group.position).add(new THREE.Vector3(0, 1.35, 0));
    _vecA.copy(this.playerPos).add(new THREE.Vector3(0, 1.15, 0));
    slot.vel.subVectors(_vecA, slot.pos).normalize().multiplyScalar(14.5);

    slot.mesh.position.copy(slot.pos);
    slot.mesh.lookAt(_vecA);
    slot.mesh.visible = true;
  }

  private updateMonsterProjectiles(dt: number): void {
    for (const p of this.monsterProjectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      // Block arrows on columns, walls, boulders, and ground
      if (
        p.pos.y < 0.08 ||
        (this.activeMap && this.pointHitsCollider(p.pos, this.activeMap.colliders, true))
      ) {
        this.emitBurst(p.pos, 6, 0xbef264, 2.2, 0.75);
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const dx = p.pos.x - this.playerPos.x;
      const dz = p.pos.z - this.playerPos.z;
      if (dx * dx + dz * dz < 0.55 * 0.55) {
        p.active = false;
        p.mesh.visible = false;
        this.damagePlayer(p.damage, 'ranged');
        continue;
      }

      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  private damagePlayer(
    rawDmg: number,
    attackCategory: 'melee' | 'ranged',
    attacker?: MonsterEntity
  ): void {
    if (this.phase !== 'playing') return;
    const stats = computePlayerStats(this.player, this.buffs);
    const { damageTaken, reflectedDamage } = calculateIncomingDamage(
      rawDmg,
      stats,
      attackCategory
    );

    const nextHp = Math.max(0, this.player.hp - damageTaken);
    this.player = { ...this.player, hp: nextHp };
    this.trauma = Math.min(1, this.trauma + 0.45);
    soundEngine.playPlayerHurt();

    // Steel Plate damage reflection
    if (reflectedDamage > 0 && attacker && attacker.alive) {
      attacker.hp = Math.max(0, attacker.hp - reflectedDamage);
      this.addFloatingDamage(
        `${reflectedDamage} (Reflect)`,
        attacker.group.position.clone().add(new THREE.Vector3(0, 1.85, 0)),
        '#cbd5e1'
      );
      if (attacker.hp <= 0) {
        this.handleMonsterDefeated(attacker);
      }
    }

    this.emitHud();

    if (nextHp <= 0) {
      this.setPhase('gameover');
    }
  }

  private updateParticles(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vel.y -= 4.2 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.scale * (p.life / p.maxLife);
      _scaleVec.set(s, s, s);
      _mat4.compose(p.pos, _quat, _scaleVec);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateFloatingDamage(dt: number): void {
    if (this.floatingDamages.length === 0) {
      this.callbacks.onFloatingDamages([]);
      return;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const projected: FloatingDamageLabel[] = [];

    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      const d = this.floatingDamages[i];
      d.life -= dt;
      d.worldPos.y += dt * 1.1;
      if (d.life <= 0) {
        this.floatingDamages.splice(i, 1);
        continue;
      }
      _vecA.copy(d.worldPos).project(this.camera);
      if (_vecA.z >= -1 && _vecA.z <= 1) {
        projected.push({
          id: d.id,
          text: d.text,
          x: ((_vecA.x + 1) / 2) * w,
          y: (-(_vecA.y - 1) / 2) * h,
          color: d.color,
          opacity: Math.min(1, (d.life / d.maxLife) * 1.4),
        });
      }
    }

    this.callbacks.onFloatingDamages(projected);
  }

  private updateBarmaidBubble(dt: number): void {
    if (
      this.currentMapId !== 'town' ||
      !this.activeMap?.barmaidHeadAnchor ||
      this.phase !== 'playing'
    ) {
      this.callbacks.onNpcBubble({ visible: false, text: '', x: 0, y: 0 });
      return;
    }

    this.barmaidBubbleTimer -= dt;
    if (this.barmaidBubbleTimer <= 0) {
      this.barmaidBubbleTimer = 9.0;
      this.barmaidBubbleVisibleTimer = 4.6;
      this.barmaidGreetingIdx =
        (this.barmaidGreetingIdx + 1) % BARMAID_GREETINGS.length;
    }

    if (this.barmaidBubbleVisibleTimer > 0) {
      this.barmaidBubbleVisibleTimer -= dt;
      const dist = this.activeMap.barmaidHeadAnchor.distanceTo(this.playerPos);
      if (dist < 18) {
        _vecA.copy(this.activeMap.barmaidHeadAnchor).project(this.camera);
        if (_vecA.z >= -1 && _vecA.z <= 1) {
          const w = this.container.clientWidth || window.innerWidth;
          const h = this.container.clientHeight || window.innerHeight;
          this.callbacks.onNpcBubble({
            visible: true,
            text: BARMAID_GREETINGS[this.barmaidGreetingIdx],
            x: ((_vecA.x + 1) / 2) * w,
            y: (-(_vecA.y - 1) / 2) * h,
          });
          return;
        }
      }
    }

    this.callbacks.onNpcBubble({ visible: false, text: '', x: 0, y: 0 });
  }

  private applyCameraTransform(dt: number): void {
    if (this.playerAvatar) {
      this.playerAvatar.group.position.copy(this.playerPos);
      this.playerAvatar.group.rotation.y = this.yaw + Math.PI;
      const stride = Math.sin(this.walkPhase);
      const isMoving =
        this.keys.has('KeyW') ||
        this.keys.has('KeyS') ||
        this.keys.has('KeyA') ||
        this.keys.has('KeyD') ||
        (this.options.cameraMode === 'iso' &&
          (this.keys.has('ArrowUp') ||
            this.keys.has('ArrowDown') ||
            this.keys.has('ArrowLeft') ||
            this.keys.has('ArrowRight')));
      const legAmp = isMoving && !this.isSitting ? 0.55 : 0;
      this.playerAvatar.leftLegPivot.rotation.x = stride * legAmp;
      this.playerAvatar.rightLegPivot.rotation.x = -stride * legAmp;
      this.playerAvatar.leftArmPivot.rotation.x = -stride * legAmp * 0.7;

      if (this.swingTimer > 0) {
        const p = 1 - this.swingTimer / this.swingDuration;
        this.playerAvatar.rightArmPivot.rotation.x =
          p < 0.3
            ? -2.1 * (p / 0.3)
            : THREE.MathUtils.lerp(-2.1, 0.35, (p - 0.3) / 0.7);
      } else {
        this.playerAvatar.rightArmPivot.rotation.x = stride * legAmp * 0.5 - 0.18;
      }
    }

    const shake = this.trauma * this.trauma * 0.04;
    const shakeX = (Math.random() - 0.5) * shake;
    const shakeY = (Math.random() - 0.5) * shake;

    if (this.options.cameraMode === 'iso') {
      const targetCamX = this.playerPos.x + 6.2;
      const targetCamY = this.playerPos.y + 8.4;
      const targetCamZ = this.playerPos.z + 6.8;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        targetCamX,
        14,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        targetCamY,
        14,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        targetCamZ,
        14,
        dt
      );
      this.camera.lookAt(
        this.playerPos.x + shakeX * 4,
        this.playerPos.y + 0.85 + shakeY * 4,
        this.playerPos.z
      );
    } else {
      const targetY = this.isSitting
        ? 1.15
        : this.playerPos.y + EYE_HEIGHT + Math.sin(this.walkPhase) * 0.042;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.playerPos.x,
        24,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        targetY,
        20,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.playerPos.z,
        24,
        dt
      );
      this.camera.rotation.set(this.pitch + shakeX, this.yaw + shakeY, 0);
    }

    this.playerTorch.position.set(
      this.playerPos.x,
      this.playerPos.y + 1.5,
      this.playerPos.z
    );
  }

  private buildMinimapEntities(): MinimapEntity[] {
    const entities: MinimapEntity[] = [];
    if (!this.activeMap) return entities;

    if (this.currentMapId === 'town') {
      if (this.activeMap.barmaidAnchor) {
        entities.push({
          id: 'npc_barmaid',
          x: this.activeMap.barmaidAnchor.x,
          z: this.activeMap.barmaidAnchor.z,
          kind: 'npc',
          label: 'Barmaid',
        });
      }
      if (this.activeMap.blacksmithAnchor) {
        entities.push({
          id: 'npc_blacksmith',
          x: this.activeMap.blacksmithAnchor.x,
          z: this.activeMap.blacksmithAnchor.z,
          kind: 'npc',
          label: 'Smith',
        });
      }
      if (this.activeMap.dervinAnchor) {
        entities.push({
          id: 'npc_dervin',
          x: this.activeMap.dervinAnchor.x,
          z: this.activeMap.dervinAnchor.z,
          kind: 'npc',
          label: 'Dervin',
        });
      }
    }

    for (const m of this.monsters) {
      if (!m.alive) continue;
      entities.push({
        id: m.id,
        x: m.group.position.x,
        z: m.group.position.z,
        kind: m.kind,
      });
    }

    for (const p of this.activeMap.portals) {
      entities.push({
        id: p.id,
        x: p.position.x,
        z: p.position.z,
        kind: 'portal',
        label: p.label,
      });
    }

    return entities;
  }

  public getSnapshot(): HudSnapshot {
    return {
      phase: this.phase,
      currentMap: this.currentMapId,
      player: this.player,
      stats: computePlayerStats(this.player, this.buffs),
      buffs: { ...this.buffs },
      skillCooldowns: [...this.skillCooldowns],
      isSitting: this.isSitting,
      pointerLocked: this.pointerLocked,
      muted: soundEngine.muted,
      prompt: this.computeActivePrompt(),
      targetMonster: this.findTargetMonster(),
      bannerMessage: this.bannerMessage,
      options: { ...this.options },
      minimap: {
        mapId: this.currentMapId,
        playerX: this.playerPos.x,
        playerZ: this.playerPos.z,
        playerYaw: this.yaw,
        entities: this.buildMinimapEntities(),
        floorRects: this.activeMap?.floorRects,
      },
    };
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.getSnapshot());
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.textures.dispose();
    this.activeMap?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
