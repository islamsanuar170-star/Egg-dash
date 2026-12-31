import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine, SurfaceSound } from './audio';
import { CHARACTER_HATS, CHARACTER_OUTFITS, COLOR_SWATCHES, getSwatchHex } from './config/customise';
import {
  BASE_SHIELD_COOLDOWN_SEC,
  BASE_SHIELD_DURATION_SEC,
  BASE_UPGRADE_DEFS,
  CALENDAR_REWARDS,
  DAILY_QUEST_TEMPLATES,
  DROPPED_EGG_LIFETIME_SEC,
  EGG_SIZES,
  FUSE_FEE_BY_ZONE,
  GEAR_ITEMS,
  getBaseUpgradeCost,
  getPenLevelCost,
  getPenSlots,
  getRebirthRequirement,
  getTrailMoveBonus,
  MOUNTS,
  MUTATIONS,
  NEST_CYCLE_DAY_SEC,
  NEST_CYCLE_NIGHT_SEC,
  PLAYTIME_GIFTS,
  RARITIES,
  REDEEM_CODES,
  SIZE_BY_ID,
  SPIN_REWARDS,
  TRAILS,
  TREADMILLS,
} from './config/economy';
import { RIVALS, RivalConfig } from './config/rivals';
import {
  ALIEN_ZONE_CONFIG,
  BOSS_ARENA_CONFIG,
  FISHING_CONFIG,
  MUTATION_POTION_CONFIG,
  SKY_STORM_CONFIG,
  WEATHER_PRESETS,
  WINTER_EVENT_CONFIG,
  ZONE_WEATHER_MAP,
} from './config/worldExtras';
import { ALIEN_ZONE, getZoneAtZ, HUB_SAFE_LINE_Z, PET_BY_ID, ZONE_BY_ID, ZONES } from './config/zones';
import { computeMovementSpeed, formatShort, generateUid, safeNum } from './format';
import {
  applyCharacterHat,
  buildBiomeProp,
  buildCharacterRig,
  buildEggMesh,
  buildGuardianModel,
  buildMeadowFlowerClump,
  buildMeadowTree,
  buildNestMesh,
  buildPetModel,
  CharacterRig,
  GuardianRig,
  rebuildMountMesh,
} from './models';
import { computePetIncome, computeTotalIncomePerSec, clearSave, loadSave, sanitizeSave, writeSave } from './save';
import { createGroundTexture, createSignTexture, createTreadmillBeltTexture } from './textures';
import {
  Announcement,
  ContextPrompt,
  EggSizeId,
  GameSnapshot,
  HatchRevealData,
  MinimapEntity,
  MutationId,
  OwnedEgg,
  OwnedPet,
  RarityId,
  SaveData,
  WeatherType,
  ZoneConfig,
} from './types';

// Reusable scratch math objects (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

interface WorldNest {
  id: string;
  zone: ZoneConfig;
  x: number;
  z: number;
  mesh: THREE.Group;
  egg: {
    rarity: RarityId;
    size: EggSizeId;
    mutation: MutationId;
    petId: string;
  } | null;
  eggMesh: THREE.Group | null;
}

interface DroppedEgg {
  uid: string;
  zoneId: number;
  rarity: RarityId;
  size: EggSizeId;
  mutation: MutationId;
  petId: string;
  x: number;
  z: number;
  lifeSec: number;
  originNestId: string;
  mesh: THREE.Group;
}

interface GuardianEntity {
  zone: ZoneConfig;
  rig: GuardianRig;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  state: 'patrol' | 'alert' | 'chase' | 'return';
  alertTimer: number;
  patrolAngle: number;
  frozenSec: number;
  trappedSec: number;
  attackTimer: number;
  targetType: 'none' | 'player' | string; // rival id
}

interface RivalEntity {
  cfg: RivalConfig;
  rig: CharacterRig;
  x: number;
  z: number;
  vy: number;
  state: 'idle' | 'train' | 'go_nest' | 'carry_home' | 'knocked';
  timer: number;
  targetNestId: string | null;
  carriedEgg: { zoneId: number; rarity: RarityId; size: EggSizeId; mutation: MutationId; petId: string } | null;
  carriedMesh: THREE.Group | null;
  knockedSec: number;
  petMeshes: THREE.Group[];
  speedStat: number;
}

interface PenPetVisual {
  uid: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  waitSec: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface BearTrapEntity {
  x: number;
  z: number;
  mesh: THREE.Mesh;
  lifeSec: number;
}

interface StormCrystalEntity {
  uid: string;
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vy: number;
  landed: boolean;
  lifeSec: number;
}

const MAX_WEATHER_PARTICLES = 260;

const HUB_BASE_X = 0;
const HUB_BASE_Z = 12;
const TREADMILL_X = -6.2;
const TREADMILL_Z = 5.2;

export class EggDashEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: GameSnapshot) => void;
  private onOpenModal: (type: string, tab?: string) => void;
  private sound = new SoundEngine();

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private skyColorTarget = new THREE.Color('#69c6fa');
  private fogColorTarget = new THREE.Color('#a6defd');
  private fog!: THREE.Fog;

  // Player state
  private save: SaveData;
  private playerRig!: CharacterRig;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 2;
  private playerVx = 0;
  private playerVy = 0;
  private playerVz = 0;
  private playerYaw = Math.PI; // Facing -Z toward Meadow
  private isGrounded = true;
  private coyoteTimer = 0;
  private walkAnimPhase = 0;
  private knockedDownSec = 0;
  private hitShake = 0;
  private isMounted = false;
  private isOnTreadmill = false;
  private treadmillStepTimer = 0;
  private camYaw = Math.PI; // Behind player looking -Z
  private camPitch = 0.36;
  private camDistance = 11.5;

  // Carried egg (single owner)
  private carriedEgg: OwnedEgg | null = null;
  private carriedMesh: THREE.Group | null = null;

  // Base & treadmill visual refs
  private baseGroup!: THREE.Group;
  private baseFloorMat!: THREE.MeshStandardMaterial;
  private baseFenceMat!: THREE.MeshStandardMaterial;
  private baseSignTex!: THREE.CanvasTexture;
  private baseSignMat!: THREE.MeshStandardMaterial;
  private baseTrimPillarMats: THREE.MeshStandardMaterial[] = [];
  private baseLanterns: THREE.Mesh[] = [];
  private shieldDome!: THREE.Mesh;
  private shieldActiveSec = 0;
  private shieldCooldownSec = 0;
  private treadmillBeltTex!: THREE.CanvasTexture;
  private treadmillBeltMat!: THREE.MeshStandardMaterial;
  private treadmillFrameMat!: THREE.MeshStandardMaterial;
  private treadmillRailMat!: THREE.MeshStandardMaterial;
  private treadmillScreenTex!: THREE.CanvasTexture;
  private treadmillScreenMat!: THREE.MeshStandardMaterial;
  private skyClouds: Array<{ mesh: THREE.Group; speed: number; baseY: number; phase: number }> = [];
  private cloudPlatforms: Array<{ x: number; y: number; z: number; rx: number; rz: number; mesh: THREE.Group }> = [];
  private goalArrowMeshes: THREE.Mesh[] = [];
  private goalArrowMat!: THREE.MeshStandardMaterial;
  private cloudCoins: Array<{ x: number; y: number; z: number; mesh: THREE.Mesh; respawnSec: number }> = [];
  private currentMountMeshId: string | null = null;
  private swayingTrees: Array<{ mesh: THREE.Group; phase: number; amp: number; z: number }> = [];
  private trailDotAccum = 0;
  private squashX = 1;
  private squashY = 1;
  private wasGrounded = true;
  private penPetVisuals: PenPetVisual[] = [];
  private hatchingMeshes = new Map<string, THREE.Group>();
  private safeLineMat!: THREE.MeshStandardMaterial;
  private stallPositions: Array<{ x: number; z: number; label: string; modal: string; tab?: string; color: string }> = [];

  // World entities
  private nests: WorldNest[] = [];
  private droppedEggs: DroppedEgg[] = [];
  private guardians: GuardianEntity[] = [];
  private rivals: RivalEntity[] = [];
  private particles: Particle[] = [];
  private particleGeoCache = new Map<string, THREE.BoxGeometry>();
  private particleMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private traps: BearTrapEntity[] = [];
  private zoneGroups: Array<{ zone: ZoneConfig; group: THREE.Group }> = [];

  // Timers & events
  private started = false;
  private paused = false;
  private elapsed = 0;
  private lastTime = 0;
  private snapshotAccum = 0;
  private autoSaveAccum = 0;
  private coinAccum = 0;
  private nestCycleSec = NEST_CYCLE_DAY_SEC;
  private isNight = false;
  private boostIncomeSec = 0;
  private boostSpeedSec = 0;
  private gearCooldowns: Record<string, number> = {};
  private invisibilitySec = 0;
  private speedCoilSec = 0;
  private jumpBootsSec = 0;
  private worldEvent: { name: string; remainingSec: number } | null = null;
  private worldEventCooldown = 95;
  private currentWeather: WeatherType = 'sunny';
  private weatherPoints!: THREE.Points;
  private weatherGeo!: THREE.BufferGeometry;
  private weatherMat!: THREE.PointsMaterial;
  private weatherPositions = new Float32Array(MAX_WEATHER_PARTICLES * 3);
  private skyStormActive = false;
  private skyStormTimer = SKY_STORM_CONFIG.intervalSec;
  private lightningTimer = 7;
  private lightningFlash = 0;
  private stormCrystals: StormCrystalEntity[] = [];
  private footstepAccum = 0;
  private crackAudioCooldown = 0;
  private announcements: Announcement[] = [];
  private coinPopups: Array<{ id: string; text: string; color: string; x: number; y: number; life: number }> = [];
  private hatchReveal: HatchRevealData | null = null;
  private offlineEarnings: { coins: number; awaySec: number } | null = null;
  private lastContextPrompt: ContextPrompt | null = null;
  private fps = 60;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private transactionLock = false;
  private lastTxAt = new Map<string, number>();
  private lastFishCastAt = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  private joyX = 0;
  private joyY = 0;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private camPointerId: number | null = null;

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: GameSnapshot) => void,
    onOpenModal: (type: string, tab?: string) => void
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onOpenModal = onOpenModal;

    const loaded = loadSave();
    this.save = loaded.data;
    if (loaded.offlineCoins > 0) {
      this.offlineEarnings = { coins: loaded.offlineCoins, awaySec: loaded.awaySec };
    }
    this.sound.setVolumes(
      this.save.customise.musicVolume,
      this.save.customise.sfxVolume,
      Boolean(this.save.customise.musicMuted),
      Boolean(this.save.customise.sfxMuted)
    );

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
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
    this.renderer.toneMappingExposure = 1.08;
    this.applyGraphicsQuality();
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#69c6fa');
    this.fog = new THREE.Fog('#a6defd', 52, 165);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.2, 240);

    this.setupLights();
    this.buildWorld();
    this.buildWeatherSystem();
    this.buildPlayer();
    this.buildRivals();
    this.rebuildPenPetVisuals();
    this.rebuildHatchingMeshes();
    this.refillAllNests(true);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.pushAnnouncement('Welcome to Egg Dash! Steal an egg from Meadow!', '#facc15');
    this.lastTime = performance.now();
    this.emitSnapshot();
    this.loop();
  }

  private applyGraphicsQuality(): void {
    const low = this.save.customise.graphicsQuality === 'low' || this.isSoftwareGl;
    this.renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !low;
  }

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight('#d6f2ff', '#5d8b48', 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff5db', 1.55);
    this.sunLight.position.set(28, 48, 22);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    const d = 44;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rim = new THREE.DirectionalLight('#7dd3fc', 0.4);
    rim.position.set(-22, 18, -32);
    this.scene.add(rim);
  }

  private buildWorld(): void {
    const maxAniso = this.isSoftwareGl ? 1 : Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    // Hub ground plaza (extends generously beyond playable bounds)
    const hubTex = createGroundTexture('#86d164', '#a7e37e', maxAniso);
    hubTex.repeat.set(12, 8);
    const hubGround = new THREE.Mesh(
      new THREE.BoxGeometry(150, 1, 88),
      new THREE.MeshStandardMaterial({ map: hubTex, roughness: 0.92 })
    );
    hubGround.position.set(0, -0.5, 16);
    hubGround.receiveShadow = true;
    this.scene.add(hubGround);

    // Boulevard path through hub
    const street = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.08, 42),
      new THREE.MeshStandardMaterial({ color: '#f2d9a5', roughness: 0.9 })
    );
    street.position.set(0, 0.02, -1);
    street.receiveShadow = true;
    this.scene.add(street);

    const crossStreet = new THREE.Mesh(
      new THREE.BoxGeometry(92, 0.08, 6),
      new THREE.MeshStandardMaterial({ color: '#e6c98e', roughness: 0.9 })
    );
    crossStreet.position.set(0, 0.03, 2);
    crossStreet.receiveShadow = true;
    this.scene.add(crossStreet);

    // Glowing Safe Line separating Hub from Zone 1 Meadow
    this.safeLineMat = new THREE.MeshStandardMaterial({
      color: '#4ade80',
      emissive: '#22c55e',
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const safeLine = new THREE.Mesh(new THREE.BoxGeometry(36, 0.14, 1.1), this.safeLineMat);
    safeLine.position.set(0, 0.05, HUB_SAFE_LINE_Z);
    this.scene.add(safeLine);

    // Safe Zone Arch
    this.buildArch(0, HUB_SAFE_LINE_Z, 'SAFE LINE', 'GUARDIANS STOP HERE', '#166534', '#4ade80', 18);

    // Player Base (center at x=0, z=12)
    this.buildPlayerBase();

    // Rival Bases along the hub street
    for (const r of RIVALS) {
      this.buildRivalBase(r);
    }

    // Hub Shop Stalls (clickable/walkable interactive spots)
    this.stallPositions = [
      { x: -13, z: -9, label: 'TRAIL SHOP', modal: 'shops', tab: 'trails', color: '#3b82f6' },
      { x: -21, z: -9, label: 'GEAR SHOP', modal: 'shops', tab: 'gear', color: '#f97316' },
      { x: 13, z: -9, label: 'MOUNTS', modal: 'shops', tab: 'mounts', color: '#a855f7' },
      { x: 21, z: -9, label: 'FUSE LAB', modal: 'fuse', color: '#ec4899' },
      { x: -13, z: -2, label: 'REBIRTH', modal: 'rebirth', color: '#eab308' },
      { x: 13, z: -2, label: 'INDEX', modal: 'index', color: '#14b8a6' },
      { x: -21, z: -2, label: 'WINTER PORTAL', modal: 'winter', color: '#38bdf8' },
      { x: 21, z: -2, label: 'BOSS ARENA', modal: 'boss', color: '#ef4444' },
      { x: -29, z: -2, label: 'FISHING', modal: 'fishing', color: '#06b6d4' },
      { x: 29, z: -2, label: 'ALIEN SHIP', modal: 'alien', color: '#8b5cf6' },
    ];
    for (const s of this.stallPositions) {
      this.buildShopStall(s.x, s.z, s.label, s.color);
    }

    // Soft fluffy 3D clouds drifting smoothly across the bright blue sky
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.96,
      metalness: 0,
      emissive: '#e0f2fe',
      emissiveIntensity: 0.14,
    });
    const puffGeo = new THREE.SphereGeometry(1, 12, 10);
    for (let i = 0; i < 22; i++) {
      const cloud = new THREE.Group();
      const puffs: Array<[number, number, number, number, number]> = [
        [0, 0, 0, 3.6, 2.0],
        [-2.8, -0.35, 0.3, 2.5, 1.5],
        [2.7, -0.3, -0.25, 2.6, 1.55],
        [-0.9, 1.05, 0.1, 2.3, 1.6],
        [1.15, 0.85, 0.25, 2.0, 1.4],
      ];
      for (const [px, py, pz, sx, sy] of puffs) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(px, py, pz);
        puff.scale.set(sx, sy, sx * 0.72);
        cloud.add(puff);
      }
      const scale = 0.8 + (i % 4) * 0.24;
      cloud.scale.setScalar(scale);
      const baseY = 18 + (i % 5) * 3.8;
      cloud.position.set(((i * 31) % 136) - 68, baseY, 18 - i * 28);
      this.scene.add(cloud);
      this.skyClouds.push({
        mesh: cloud,
        speed: 0.9 + (i % 4) * 0.38,
        baseY,
        phase: i * 1.17,
      });
    }

    // Jumpable bonus Cloud Platform course rising beside the hub street (Screen 3)
    const platMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.9,
      emissive: '#e0f2fe',
      emissiveIntensity: 0.16,
    });
    const coinGeo = new THREE.OctahedronGeometry(0.45, 0);
    const coinMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.65,
    });
    const cloudDefs: Array<[number, number, number, number, number]> = [
      [8.5, 1.5, -5.0, 2.7, 2.2],
      [11.8, 3.2, -9.0, 2.6, 2.1],
      [8.2, 5.0, -13.0, 2.7, 2.2],
      [3.8, 6.7, -15.5, 2.8, 2.3],
      [-1.5, 8.2, -16.0, 2.9, 2.3],
      [-6.5, 9.6, -13.5, 3.0, 2.4],
      [-9.5, 11.2, -9.0, 3.2, 2.6],
    ];
    for (let ci = 0; ci < cloudDefs.length; ci++) {
      const [cx, cy, cz, rx, rz] = cloudDefs[ci];
      const cg = new THREE.Group();
      const main = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), platMat);
      main.scale.set(rx, 0.75, rz);
      main.position.y = -0.35;
      cg.add(main);
      const puffL = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), platMat);
      puffL.scale.set(1.3, 0.72, 1.25);
      puffL.position.set(-rx * 0.52, -0.5, 0.25);
      const puffR = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), platMat);
      puffR.scale.set(1.3, 0.72, 1.25);
      puffR.position.set(rx * 0.52, -0.5, -0.2);
      cg.add(puffL, puffR);
      cg.position.set(cx, cy, cz);
      this.scene.add(cg);
      this.cloudPlatforms.push({ x: cx, y: cy, z: cz, rx, rz, mesh: cg });

      // Bonus floating coin orb above each cloud
      const orb = new THREE.Mesh(coinGeo, coinMat);
      orb.position.set(cx, cy + 1.35, cz);
      this.scene.add(orb);
      this.cloudCoins.push({ x: cx, y: cy + 1.35, z: cz, mesh: orb, respawnSec: 0 });
    }

    // Animated ground guide chevron arrows pointing toward the next egg or back to base
    this.goalArrowMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 0.65,
      roughness: 0.3,
    });
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.52);
    arrowShape.lineTo(0.46, -0.18);
    arrowShape.lineTo(0.24, -0.18);
    arrowShape.lineTo(0, 0.16);
    arrowShape.lineTo(-0.24, -0.18);
    arrowShape.lineTo(-0.46, -0.18);
    arrowShape.closePath();
    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, { depth: 0.08, bevelEnabled: false });
    arrowGeo.rotateX(-Math.PI / 2);
    for (let ai = 0; ai < 5; ai++) {
      const m = new THREE.Mesh(arrowGeo, this.goalArrowMat);
      m.position.set(0, 0.14, 0);
      m.visible = false;
      this.scene.add(m);
      this.goalArrowMeshes.push(m);
    }

    // Build all 13 zones along -Z
    for (const zone of ZONES) {
      this.buildZone(zone, maxAniso);
    }
  }

  private buildArch(x: number, z: number, title: string, subtitle: string, bg: string, accent: string, width = 14): void {
    const postMat = new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.85 });
    const lPost = new THREE.Mesh(new THREE.BoxGeometry(1.0, 6.2, 1.0), postMat);
    lPost.position.set(x - width / 2, 3.1, z);
    lPost.castShadow = true;
    const rPost = new THREE.Mesh(new THREE.BoxGeometry(1.0, 6.2, 1.0), postMat);
    rPost.position.set(x + width / 2, 3.1, z);
    rPost.castShadow = true;
    this.scene.add(lPost, rPost);

    const signTex = createSignTexture(title, subtitle, bg, accent);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.6, 2.6, 0.55),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 })
    );
    board.position.set(x, 6.6, z);
    this.scene.add(board);
  }

  private buildPlayerBase(): void {
    const g = new THREE.Group();
    g.position.set(HUB_BASE_X, 0, HUB_BASE_Z);
    this.baseGroup = g;

    this.baseFloorMat = new THREE.MeshStandardMaterial({
      color: getSwatchHex(this.save.customise.floorColorId, '#22c55e'),
      roughness: 0.82,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.18, 12.5), this.baseFloorMat);
    floor.position.set(0, 0.09, 0);
    floor.receiveShadow = true;
    g.add(floor);

    this.baseFenceMat = new THREE.MeshStandardMaterial({
      color: getSwatchHex(this.save.customise.fenceColorId, '#92400e'),
      roughness: 0.78,
    });
    // Back & side fences (front gate open facing the street at -Z)
    const backFence = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.1, 0.45), this.baseFenceMat);
    backFence.position.set(0, 0.55, 6.2);
    backFence.castShadow = true;
    const leftFence = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 12.6), this.baseFenceMat);
    leftFence.position.set(-5.2, 0.55, 0);
    leftFence.castShadow = true;
    const rightFence = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 12.6), this.baseFenceMat);
    rightFence.position.set(5.2, 0.55, 0);
    rightFence.castShadow = true;
    g.add(backFence, leftFence, rightFence);

    // Upgradeable corner pillars + glowing lanterns (visibly evolve with Pen Level)
    this.baseTrimPillarMats = [];
    this.baseLanterns = [];
    const pillarGeo = new THREE.BoxGeometry(0.85, 2.2, 0.85);
    const lanternGeo = new THREE.SphereGeometry(0.32, 10, 8);
    const corners: Array<[number, number]> = [
      [-5.25, -6.0],
      [5.25, -6.0],
      [-5.25, 6.2],
      [5.25, 6.2],
    ];
    for (const [cx, cz] of corners) {
      const pMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.5, metalness: 0.2 });
      const pillar = new THREE.Mesh(pillarGeo, pMat);
      pillar.position.set(cx, 1.1, cz);
      pillar.castShadow = true;
      g.add(pillar);
      this.baseTrimPillarMats.push(pMat);

      const lantern = new THREE.Mesh(
        lanternGeo,
        new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 0.7, roughness: 0.2 })
      );
      lantern.position.set(cx, 2.45, cz);
      g.add(lantern);
      this.baseLanterns.push(lantern);
    }

    // Base sign (dynamically updates with Pen Level & Slots)
    this.baseSignTex = createSignTexture(
      `BASE LV.${this.save.penLevel}`,
      `${getPenSlots(this.save.penLevel, this.save.rebirths)} SLOTS · AUTO $`,
      '#1e3a8a',
      '#facc15'
    );
    this.baseSignMat = new THREE.MeshStandardMaterial({ map: this.baseSignTex, roughness: 0.45 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.85, 0.35), this.baseSignMat);
    sign.position.set(0, 3.4, 6.2);
    g.add(sign);

    // Shield dome
    this.shieldDome = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 16, 12),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.24,
        emissive: '#0284c7',
        emissiveIntensity: 0.35,
        depthWrite: false,
      })
    );
    this.shieldDome.position.set(0, 1.2, 0);
    this.shieldDome.visible = false;
    g.add(this.shieldDome);

    this.scene.add(g);

    // Treadmill right beside player base (visibly upgrades with tier 1-10)
    const tmGroup = new THREE.Group();
    tmGroup.position.set(TREADMILL_X, 0, TREADMILL_Z);
    const curTm = TREADMILLS.find((t) => t.id === this.save.treadmillId) ?? TREADMILLS[0];
    this.treadmillFrameMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42, metalness: 0.55 });
    const tmFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 4.6), this.treadmillFrameMat);
    tmFrame.position.y = 0.21;
    tmFrame.castShadow = true;
    tmGroup.add(tmFrame);

    // Glowing side trim rails
    this.treadmillRailMat = new THREE.MeshStandardMaterial({
      color: curTm.color,
      emissive: curTm.color,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.45,
    });
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 4.5), this.treadmillRailMat);
    railL.position.set(-1.26, 0.45, 0);
    const railR = railL.clone();
    railR.position.x = 1.26;
    tmGroup.add(railL, railR);

    this.treadmillBeltTex = createTreadmillBeltTexture(curTm.color, 2);
    this.treadmillBeltMat = new THREE.MeshStandardMaterial({ map: this.treadmillBeltTex, roughness: 0.65 });
    const belt = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 4.1), this.treadmillBeltMat);
    belt.rotation.x = -Math.PI / 2;
    belt.position.y = 0.44;
    tmGroup.add(belt);

    const barL = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.7, 0.18),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7, roughness: 0.25 })
    );
    barL.position.set(-1.1, 1.0, -1.7);
    const barR = barL.clone();
    barR.position.x = 1.1;
    const tmTier = Math.max(1, TREADMILLS.findIndex((t) => t.id === curTm.id) + 1);
    this.treadmillScreenTex = createSignTexture(`LV.${tmTier} ${curTm.name.toUpperCase()}`, `+${formatShort(curTm.speedPerStep)} SPD/S`, '#0f172a', curTm.color);
    this.treadmillScreenMat = new THREE.MeshStandardMaterial({ map: this.treadmillScreenTex, roughness: 0.35 });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.25), this.treadmillScreenMat);
    screen.position.set(0, 1.85, -1.7);
    tmGroup.add(barL, barR, screen);
    this.scene.add(tmGroup);
  }

  private buildRivalBase(r: RivalConfig): void {
    const g = new THREE.Group();
    g.position.set(r.baseX, 0, r.baseZ);
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.16, 10.5),
      new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.78 })
    );
    floor.position.y = 0.08;
    floor.receiveShadow = true;
    g.add(floor);
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.9, 0.4),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.8 })
    );
    back.position.set(0, 0.45, 5.2);
    g.add(back);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 1.4, 0.3),
      new THREE.MeshStandardMaterial({ map: createSignTexture(r.name.toUpperCase(), r.style.toUpperCase(), '#1e293b', r.hatColor) })
    );
    sign.position.set(0, 2.7, 5.2);
    g.add(sign);
    this.scene.add(g);
  }

  private buildShopStall(x: number, z: number, label: string, color: string): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 1.3, 2.1),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 })
    );
    counter.position.y = 0.65;
    counter.castShadow = true;
    g.add(counter);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.6, 2.8),
      new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
    );
    roof.position.y = 3.2;
    roof.castShadow = true;
    g.add(roof);

    const postMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.6 });
    for (const px of [-1.9, 1.9]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.24), postMat);
      p.position.set(px, 2.1, -0.8);
      g.add(p);
    }

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.0, 0.22),
      new THREE.MeshStandardMaterial({ map: createSignTexture(label, 'OPEN', '#0f172a', '#fde047') })
    );
    board.position.set(0, 4.05, 0);
    g.add(board);

    // Glow pad in front of stall
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.3, 0.08, 16),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.3 })
    );
    pad.position.set(0, 0.04, 2.1);
    g.add(pad);

    this.scene.add(g);
  }

  private buildZone(zone: ZoneConfig, maxAniso: number): void {
    const group = new THREE.Group();
    const midZ = (zone.zStart + zone.zEnd) / 2;
    const len = zone.zStart - zone.zEnd;

    // Ground slab extends wide left/right to form a natural outdoor landscape
    const gTex = createGroundTexture(zone.groundColor, zone.accentColor, maxAniso);
    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(118, 1, len),
      new THREE.MeshStandardMaterial({ map: gTex, roughness: zone.hazard === 'ice' ? 0.18 : 0.88 })
    );
    ground.position.set(0, -0.5, midZ);
    ground.receiveShadow = true;
    group.add(ground);

    // Main runway path
    const path = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.06, len),
      new THREE.MeshStandardMaterial({ color: zone.pathColor, roughness: zone.hazard === 'lava' ? 0.35 : 0.85, emissive: zone.hazard === 'lava' ? '#ff4500' : '#000000', emissiveIntensity: zone.hazard === 'lava' ? 0.25 : 0 })
    );
    path.position.set(0, 0.02, midZ);
    path.receiveShadow = true;
    group.add(path);

    // Zone speed sign arch (now includes Biome 1 Meadow welcome sign!)
    if (zone.id === 1) {
      this.buildArch(0, zone.zStart - 1.5, '1. MEADOW', 'SPEED 0 · FREE', '#15803d', '#ffca28', 15);
    } else {
      this.buildArch(
        0,
        zone.zStart - 1.2,
        `${zone.id}. ${zone.name.toUpperCase()}`,
        `SPEED ${formatShort(zone.requiredSpeed)}`,
        '#1e293b',
        zone.accentColor,
        14
      );
    }

    if (zone.id === 1) {
      // Biome 1 Meadow — rounded green trees with golden-yellow fruits, daisies, and rolling green hills
      const treeCoords: Array<[number, number, number]> = [
        [-16.5, zone.zStart - 6, 1.08],
        [17.5, zone.zStart - 9, 0.96],
        [-21, midZ + 2, 1.18],
        [20, midZ - 1, 1.12],
        [-17, zone.zEnd + 8, 1.0],
        [18, zone.zEnd + 6, 1.2],
        [-25, midZ - 12, 0.92],
        [24, midZ + 12, 0.98],
      ];
      for (let ti = 0; ti < treeCoords.length; ti++) {
        const [tx, tz, sc] = treeCoords[ti];
        const tree = buildMeadowTree();
        tree.position.set(tx, 0, tz);
        tree.scale.setScalar(sc);
        group.add(tree);
        this.swayingTrees.push({ mesh: tree, phase: ti * 1.13, amp: 0.032, z: tz });
      }
      // Scatter cute white-and-yellow daisy & grass clumps along the meadow
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const fx = side * (7.2 + ((i * 5.3) % 14));
        const fz = zone.zStart - 3.5 - i * 2.4;
        const clump = buildMeadowFlowerClump();
        clump.position.set(fx, 0, fz);
        clump.rotation.y = i * 1.1;
        clump.scale.setScalar(0.85 + (i % 3) * 0.18);
        group.add(clump);
      }
      // Smooth rolling green hills framing the meadow horizon (matches reference Biome 1)
      const hillMat = new THREE.MeshStandardMaterial({ color: '#58b836', roughness: 0.94 });
      const hillLight = new THREE.MeshStandardMaterial({ color: '#6fd146', roughness: 0.92 });
      const hills: Array<[number, number, number, number]> = [
        [-42, midZ + 10, 18, 8.5],
        [-44, midZ - 10, 21, 10.5],
        [43, midZ + 8, 20, 9.2],
        [42, midZ - 12, 19, 11],
      ];
      hills.forEach(([hx, hz, r, h], idx) => {
        const hill = new THREE.Mesh(
          new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          idx % 2 === 0 ? hillMat : hillLight
        );
        hill.scale.set(1, h / r, 1.15);
        hill.position.set(hx, -0.4, hz);
        group.add(hill);
      });
    } else {
      // Unique biome scenery props matching ALL_biomes reference sheet
      for (let i = 0; i < 7; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const tx = side * (16 + ((i * 6.5) % 10));
        const tz = zone.zStart - 4.5 - i * 5.4;
        const prop = buildBiomeProp(zone.id);
        prop.position.set(tx, 0, tz);
        prop.rotation.y = i * 0.85;
        prop.scale.setScalar(0.9 + (i % 3) * 0.16);
        group.add(prop);
        if (zone.id !== 10 && zone.id !== 12 && zone.id !== 6 && zone.id !== 9) {
          this.swayingTrees.push({ mesh: prop, phase: zone.id * 0.9 + i * 0.7, amp: 0.024, z: tz });
        }
      }

      // Smooth biome hills/ridges framing the horizon
      const ridgeMat = new THREE.MeshStandardMaterial({ color: zone.groundColor, roughness: 0.94 });
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const side = sideIdx === 0 ? -1 : 1;
        const ridge = new THREE.Mesh(
          new THREE.SphereGeometry(18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          ridgeMat
        );
        ridge.scale.set(1.0, 0.42 + (zone.id % 3) * 0.1, 1.35);
        ridge.position.set(side * 44, -0.5, midZ);
        group.add(ridge);
      }
    }

    // 3 Egg Nests per zone
    const nestOffsets: Array<[number, number]> = [
      [-9.5, midZ + 8],
      [9.5, midZ],
      [-7.5, midZ - 10],
    ];
    nestOffsets.forEach(([nx, nz], idx) => {
      const nestMesh = buildNestMesh(zone.id === 5 ? '#7dd3fc' : zone.id === 6 ? '#451a03' : '#b07b42');
      nestMesh.position.set(nx, 0, nz);
      group.add(nestMesh);
      this.nests.push({
        id: `nest_${zone.id}_${idx}`,
        zone,
        x: nx,
        z: nz,
        mesh: nestMesh,
        egg: null,
        eggMesh: null,
      });
    });

    // Zone Guardian patrolling near center
    const rig = buildGuardianModel(zone);
    rig.group.position.set(0, 0, midZ - 2);
    group.add(rig.group);
    this.guardians.push({
      zone,
      rig,
      x: 0,
      z: midZ - 2,
      homeX: 0,
      homeZ: midZ - 2,
      state: 'patrol',
      alertTimer: 0,
      patrolAngle: zone.id * 1.1,
      frozenSec: 0,
      trappedSec: 0,
      attackTimer: 0,
      targetType: 'none',
    });

    this.scene.add(group);
    this.zoneGroups.push({ zone, group });
  }

  private buildPlayer(): void {
    const outfit = CHARACTER_OUTFITS.find((o) => o.id === this.save.customise.outfitId) ?? CHARACTER_OUTFITS[0];
    this.playerRig = buildCharacterRig(outfit.color, outfit.pants);
    applyCharacterHat(this.playerRig.hatAnchor, this.save.customise.hatId);
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.syncPlayerAppearance();
    this.scene.add(this.playerRig.group);
  }

  public syncPlayerAppearance(): void {
    if (!this.playerRig) return;
    const outfit = CHARACTER_OUTFITS.find((o) => o.id === this.save.customise.outfitId) ?? CHARACTER_OUTFITS[0];
    (this.playerRig.torsoMesh.material as THREE.MeshStandardMaterial).color.set(outfit.color);
    this.playerRig.legsMat.color.set(outfit.pants);
    applyCharacterHat(this.playerRig.hatAnchor, this.save.customise.hatId);
    const trail = TRAILS.find((t) => t.id === this.save.trailId);
    if (trail && trail.id !== 'none') {
      const tm = this.playerRig.trailMesh.material as THREE.MeshStandardMaterial;
      tm.color.set(trail.color);
      tm.emissive.set(trail.color);
      this.playerRig.trailMesh.visible = true;
    } else {
      this.playerRig.trailMesh.visible = false;
    }
    this.playerRig.batMesh.visible = this.save.equippedGearId === 'bat';
    if (this.currentMountMeshId !== this.save.mountId) {
      this.currentMountMeshId = this.save.mountId;
      const mCfg = MOUNTS.find((m) => m.id === this.save.mountId);
      rebuildMountMesh(this.playerRig.mountGroup, this.save.mountId, mCfg?.color ?? '#f97316');
    }
    this.playerRig.mountGroup.visible = this.isMounted && Boolean(this.save.mountId) && !this.carriedEgg;
    if (this.baseFloorMat) this.baseFloorMat.color.set(getSwatchHex(this.save.customise.floorColorId, '#22c55e'));
    if (this.baseFenceMat) this.baseFenceMat.color.set(getSwatchHex(this.save.customise.fenceColorId, '#92400e'));

    // Visible Base upgrade scaling & trim tiers
    if (this.baseGroup) {
      const baseScale = 1 + Math.min(0.28, (this.save.penLevel - 1) * 0.015);
      this.baseGroup.scale.set(baseScale, 1, baseScale);
      const pillarHex =
        this.save.penLevel >= 16
          ? '#facc15'
          : this.save.penLevel >= 11
            ? '#a855f7'
            : this.save.penLevel >= 6
              ? '#cbd5e1'
              : '#78350f';
      const pillarMetal = this.save.penLevel >= 6 ? 0.65 : 0.15;
      for (const pMat of this.baseTrimPillarMats) {
        pMat.color.set(pillarHex);
        pMat.metalness = pillarMetal;
        pMat.roughness = this.save.penLevel >= 6 ? 0.28 : 0.65;
      }
      const lanternVisible = this.save.penLevel >= 2 || this.save.baseUpgrades.autoCollectLevel > 0;
      const lanternScale = 0.85 + Math.min(0.75, this.save.baseUpgrades.autoCollectLevel * 0.08 + this.save.penLevel * 0.03);
      for (const lan of this.baseLanterns) {
        lan.visible = lanternVisible;
        lan.scale.setScalar(lanternScale);
      }
    }
    if (this.baseSignMat) {
      const nextSign = createSignTexture(
        `BASE LV.${this.save.penLevel}`,
        `${getPenSlots(this.save.penLevel, this.save.rebirths)} SLOTS · AUTO $`,
        this.save.penLevel >= 10 ? '#581c87' : '#1e3a8a',
        '#facc15'
      );
      if (this.baseSignTex) this.baseSignTex.dispose();
      this.baseSignTex = nextSign;
      this.baseSignMat.map = nextSign;
      this.baseSignMat.needsUpdate = true;
    }

    // Visible Treadmill upgrade evolution (1-10)
    const tmIdx = Math.max(0, TREADMILLS.findIndex((t) => t.id === this.save.treadmillId));
    const curTm = TREADMILLS[tmIdx] ?? TREADMILLS[0];
    if (this.treadmillBeltMat && this.treadmillBeltTex) {
      const nextTex = createTreadmillBeltTexture(curTm.color, 2);
      this.treadmillBeltTex.dispose();
      this.treadmillBeltTex = nextTex;
      this.treadmillBeltMat.map = nextTex;
      this.treadmillBeltMat.needsUpdate = true;
    }
    if (this.treadmillFrameMat) {
      this.treadmillFrameMat.color.set(tmIdx >= 7 ? '#0f172a' : tmIdx >= 4 ? '#475569' : '#334155');
      this.treadmillFrameMat.metalness = Math.min(0.9, 0.35 + tmIdx * 0.06);
      this.treadmillFrameMat.roughness = Math.max(0.18, 0.55 - tmIdx * 0.035);
    }
    if (this.treadmillRailMat) {
      this.treadmillRailMat.color.set(curTm.color);
      this.treadmillRailMat.emissive.set(curTm.color);
      this.treadmillRailMat.emissiveIntensity = 0.25 + tmIdx * 0.08;
    }
    if (this.treadmillScreenMat) {
      const nextScreen = createSignTexture(
        `LV.${tmIdx + 1} ${curTm.name.toUpperCase()}`,
        `+${formatShort(curTm.speedPerStep)} SPD/S`,
        '#0f172a',
        curTm.color
      );
      if (this.treadmillScreenTex) this.treadmillScreenTex.dispose();
      this.treadmillScreenTex = nextScreen;
      this.treadmillScreenMat.map = nextScreen;
      this.treadmillScreenMat.needsUpdate = true;
    }

    this.sound.setVolumes(
      this.save.customise.musicVolume,
      this.save.customise.sfxVolume,
      Boolean(this.save.customise.musicMuted),
      Boolean(this.save.customise.sfxMuted)
    );
    this.applyGraphicsQuality();
  }

  private buildRivals(): void {
    for (const cfg of RIVALS) {
      const rig = buildCharacterRig(cfg.color, '#334155');
      applyCharacterHat(rig.hatAnchor, 'cap');
      rig.group.position.set(cfg.baseX, 0, cfg.baseZ);
      this.scene.add(rig.group);
      this.rivals.push({
        cfg,
        rig,
        x: cfg.baseX,
        z: cfg.baseZ,
        vy: 0,
        state: 'idle',
        timer: 1.5 + Math.random() * 3,
        targetNestId: null,
        carriedEgg: null,
        carriedMesh: null,
        knockedSec: 0,
        petMeshes: [],
        speedStat: cfg.maxZone * 400,
      });
    }
  }

  private rollEggForZone(zone: ZoneConfig): { rarity: RarityId; size: EggSizeId; mutation: MutationId; petId: string } {
    const roll = Math.random() * 100;
    let acc = 0;
    let rarity: RarityId = 'common';
    for (const key of ['divine', 'secret', 'mythic', 'legendary', 'epic', 'rare', 'uncommon', 'common'] as RarityId[]) {
      acc += RARITIES[key].weight;
      if (roll < acc) {
        rarity = key;
        break;
      }
    }

    // Pick matching pet from zone (closest rarity slot)
    const petIdx =
      rarity === 'common'
        ? 0
        : rarity === 'uncommon'
          ? 1
          : rarity === 'rare'
            ? 2
            : rarity === 'epic'
              ? 3
              : 4;
    const petDef = zone.pets[Math.min(petIdx, zone.pets.length - 1)];

    // Size roll
    const sRoll = Math.random() * 100;
    let sAcc = 0;
    let size: EggSizeId = 'normal';
    for (const s of EGG_SIZES) {
      sAcc += s.chance;
      if (sRoll < sAcc) {
        size = s.id;
        break;
      }
    }

    // Natural mutation roll (boosted during Lucky Night & Sky Storm)
    const luckyMult = this.worldEvent?.name === 'Lucky Night' ? 3 : 1;
    const mRoll = Math.random() * 100;
    let mutation: MutationId = 'none';
    if (this.skyStormActive && Math.random() < SKY_STORM_CONFIG.thunderMutationBonus) {
      mutation = 'thunder';
    } else if (mRoll < MUTATIONS.rainbow.naturalChance * luckyMult) {
      mutation = 'rainbow';
    } else if (mRoll < (MUTATIONS.rainbow.naturalChance + MUTATIONS.gold.naturalChance) * luckyMult) {
      mutation = 'gold';
    } else if (
      mRoll <
      (MUTATIONS.rainbow.naturalChance + MUTATIONS.gold.naturalChance + MUTATIONS.silver.naturalChance) * luckyMult
    ) {
      mutation = 'silver';
    }

    return { rarity, size, mutation, petId: petDef.id };
  }

  private refillAllNests(silent = false): void {
    let rareFound = '';
    for (const nest of this.nests) {
      if (nest.eggMesh) {
        nest.mesh.remove(nest.eggMesh);
        nest.eggMesh = null;
      }
      const rolled = this.rollEggForZone(nest.zone);
      nest.egg = rolled;
      const mesh = buildEggMesh(nest.zone, rolled.rarity, rolled.size, rolled.mutation);
      mesh.position.set(0, 0.52, 0);
      // Add a soft glowing rarity halo ring at base of every nest egg
      const glowColor = rolled.mutation !== 'none' ? MUTATIONS[rolled.mutation].color : RARITIES[rolled.rarity].color;
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.06, 6, 20),
        new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.65 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.34;
      mesh.add(halo);
      mesh.userData.halo = halo;
      nest.mesh.add(mesh);
      nest.eggMesh = mesh;
      if (!silent && (rolled.rarity === 'legendary' || rolled.rarity === 'mythic' || rolled.rarity === 'secret' || rolled.rarity === 'divine' || rolled.mutation === 'rainbow')) {
        rareFound = `${MUTATIONS[rolled.mutation].id !== 'none' ? MUTATIONS[rolled.mutation].label + ' ' : ''}${RARITIES[rolled.rarity].label} Egg in ${nest.zone.name}!`;
      }
    }
    if (!silent) {
      this.pushAnnouncement(rareFound || 'All nests refilled with fresh eggs!', rareFound ? '#f59e0b' : '#4ade80');
    }
  }

  private rebuildPenPetVisuals(): void {
    for (const pv of this.penPetVisuals) {
      this.scene.remove(pv.mesh);
    }
    this.penPetVisuals = [];
    for (const pet of this.save.pets) {
      if (pet.state !== 'pen') continue;
      const def = PET_BY_ID[pet.petId];
      if (!def) continue;
      const mesh = buildPetModel(def.color, def.accentColor, def.archetype, pet.size, pet.mutation);
      const px = HUB_BASE_X + (Math.random() - 0.5) * 7.2;
      const pz = HUB_BASE_Z + (Math.random() - 0.5) * 7.5;
      mesh.position.set(px, 0.18, pz);
      this.scene.add(mesh);
      this.penPetVisuals.push({
        uid: pet.uid,
        mesh,
        x: px,
        z: pz,
        targetX: px,
        targetZ: pz,
        waitSec: Math.random() * 2,
      });
    }
  }

  private rebuildHatchingMeshes(): void {
    for (const m of this.hatchingMeshes.values()) {
      this.scene.remove(m);
    }
    this.hatchingMeshes.clear();
    this.save.hatchingEggs.forEach((egg, idx) => {
      const zone = ZONE_BY_ID[egg.zoneId] ?? ZONES[0];
      const mesh = buildEggMesh(zone, egg.rarity, egg.size, egg.mutation);
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      mesh.position.set(HUB_BASE_X - 3 + col * 2, 0.22, HUB_BASE_Z - 3.6 + row * 2.1);
      this.scene.add(mesh);
      this.hatchingMeshes.set(egg.uid, mesh);
    });
  }

  private spawnBurst(x: number, y: number, z: number, color: string, count = 12, scaleSize = 0.28): void {
    const low = this.save.customise.graphicsQuality === 'low';
    const maxParticles = low ? 28 : 68;
    if (this.particles.length >= maxParticles) return;
    const clamped = Math.min(low ? 5 : count, maxParticles - this.particles.length);
    if (clamped <= 0) return;
    const geoKey = scaleSize.toFixed(3);
    let geo = this.particleGeoCache.get(geoKey);
    if (!geo) {
      geo = new THREE.BoxGeometry(scaleSize, scaleSize, scaleSize);
      this.particleGeoCache.set(geoKey, geo);
    }
    let mat = this.particleMatCache.get(color);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.3 });
      this.particleMatCache.set(color, mat);
    }
    for (let i = 0; i < clamped; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      const ang = (Math.PI * 2 * i) / clamped + Math.random() * 0.4;
      const spd = 2.0 + Math.random() * 4.0;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 2.8 + Math.random() * 3.6,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
      });
    }
  }

  private disposeMeshTree(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m) m.dispose();
        }
      }
    });
  }

  private pushAnnouncement(text: string, color = '#facc15'): void {
    this.announcements.unshift({ id: generateUid('ann'), text, color, ts: Date.now() });
    if (this.announcements.length > 4) this.announcements.length = 4;
  }

  private pushCoinPopup(text: string, color = '#facc15'): void {
    this.coinPopups.push({
      id: generateUid('pop'),
      text,
      color,
      x: 42 + Math.random() * 16,
      y: 38 + Math.random() * 8,
      life: 1.0,
    });
    if (this.coinPopups.length > 8) this.coinPopups.shift();
  }

  private progressQuest(id: string, delta = 1): void {
    const q = this.save.quests.find((item) => item.id === id);
    if (!q || q.claimed) return;
    q.progress = Math.min(q.target, q.progress + delta);
  }

  private bindEvents(): void {
    const onKeyDown = (e: KeyboardEvent) => {
      this.keys[e.code] = true;
      if (!this.started || this.paused) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.jump();
      } else if (e.code === 'KeyE' || e.code === 'KeyF') {
        this.triggerContextAction();
      } else if (e.code === 'KeyQ') {
        this.useEquippedGear();
      } else if (e.code === 'KeyM') {
        this.toggleMount();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };
    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    const onWheel = (e: WheelEvent) => {
      this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.012, 6, 22);
    };
    const el = this.renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      this.sound.unlock();
      if (this.camPointerId === null) {
        this.camPointerId = e.pointerId;
        this.isDraggingCam = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!this.isDraggingCam || e.pointerId !== this.camPointerId) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const sens = 0.0065 * (this.save.customise.cameraSensitivity || 1);
      this.camYaw -= dx * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * 0.85, 0.14, 1.15);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === this.camPointerId) {
        this.camPointerId = null;
        this.isDraggingCam = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    el.addEventListener('wheel', onWheel, { passive: true });
    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }
  private cleanupListeners = () => {};

  // Public API for React HUD
  public startGame(): void {
    this.started = true;
    this.sound.unlock();
    this.emitSnapshot();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public playButton(): void {
    this.sound.unlock();
    this.sound.playButton();
  }

  public playBossHit(): void {
    this.sound.unlock();
    this.sound.playBossHit();
  }

  public setJoystick(x: number, y: number): void {
    this.joyX = THREE.MathUtils.clamp(x, -1, 1);
    this.joyY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public dragCamera(dx: number, dy: number): void {
    const sens = 0.0065 * (this.save.customise.cameraSensitivity || 1);
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * 0.85, 0.14, 1.15);
  }

  public jump(): void {
    if (!this.started || this.knockedDownSec > 0) return;
    if (this.isGrounded || this.coyoteTimer > 0) {
      const zone = getZoneAtZ(this.playerZ);
      const lowGrav = zone?.hazard === 'lowgrav';
      const boost = this.jumpBootsSec > 0 ? 1.48 : 1.0;
      this.playerVy = (lowGrav ? 13.5 : 11.4) * boost;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.squashX = 0.82;
      this.squashY = 1.24;
      this.spawnBurst(this.playerX, 0.16, this.playerZ, '#f8fafc', 7);
      this.sound.playJump();
    }
  }

  public returnToBase(): void {
    if (this.carriedEgg) {
      this.dropCarriedEgg(false);
    }
    this.playerX = HUB_BASE_X;
    this.playerY = 0.2;
    this.playerZ = 3;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.knockedDownSec = 0;
    this.pushAnnouncement('Returned to base!', '#38bdf8');
  }

  public toggleMount(): void {
    if (!this.save.mountId) {
      this.pushAnnouncement('Buy a Mount in the Mount Shop first!', '#f59e0b');
      return;
    }
    if (this.carriedEgg) {
      this.pushAnnouncement('Cannot mount while carrying an egg!', '#f97316');
      return;
    }
    this.isMounted = !this.isMounted;
    this.playerRig.mountGroup.visible = this.isMounted;
    this.sound.playGear();
  }

  public triggerContextAction(): void {
    if (!this.lastContextPrompt) return;
    const id = this.lastContextPrompt.actionId;
    if (id.startsWith('nest:')) {
      this.pickupFromNest(id.slice(5));
    } else if (id.startsWith('drop:')) {
      this.pickupDroppedEgg(id.slice(5));
    } else if (id === 'place_egg') {
      this.placeCarriedEggInBase();
    } else if (id.startsWith('stall:')) {
      const idx = Number(id.slice(6));
      const s = this.stallPositions[idx];
      if (s) this.onOpenModal(s.modal, s.tab);
    } else if (id === 'drop_carried') {
      this.dropCarriedEgg(true);
    }
  }

  private pickupFromNest(nestId: string): void {
    if (this.carriedEgg || this.knockedDownSec > 0) return;
    const penSlots = getPenSlots(this.save.penLevel, this.save.rebirths);
    if (this.save.pets.length + this.save.hatchingEggs.length >= penSlots) {
      this.pushAnnouncement('Pen is full! Upgrade Pen or sell a pet.', '#ef4444');
      return;
    }
    const nest = this.nests.find((n) => n.id === nestId);
    if (!nest || !nest.egg) return;
    const rolled = nest.egg;
    nest.egg = null;
    if (nest.eggMesh) {
      nest.mesh.remove(nest.eggMesh);
      nest.eggMesh = null;
    }

    const hatchTotal = RARITIES[rolled.rarity].hatchSec;
    this.carriedEgg = {
      uid: generateUid('egg'),
      zoneId: nest.zone.id,
      rarity: rolled.rarity,
      size: rolled.size,
      mutation: rolled.mutation,
      petId: rolled.petId,
      state: 'carried',
      hatchTotalSec: hatchTotal,
      hatchRemainingSec: hatchTotal,
      slotIndex: this.save.hatchingEggs.length,
      createdAt: Date.now(),
    };
    this.isMounted = false;
    this.playerRig.mountGroup.visible = false;
    this.attachCarriedMesh(nest.zone, rolled.rarity, rolled.size, rolled.mutation);
    this.sound.playPickup();
    this.spawnBurst(nest.x, 1.0, nest.z, RARITIES[rolled.rarity].color, 10);
    this.save.stats.eggsStolen += 1;
    this.progressQuest('steal_3', 1);

    // Alert zone guardian!
    const g = this.guardians.find((item) => item.zone.id === nest.zone.id);
    if (g && this.invisibilitySec <= 0) {
      g.state = 'alert';
      g.alertTimer = 0.45;
      g.targetType = 'player';
      g.rig.alertMark.visible = true;
      g.rig.eyeGlow.emissiveIntensity = 1.6;
      const alertDist = Math.hypot(g.x - this.playerX, g.z - this.playerZ);
      this.sound.playAlert(alertDist);
      this.pushAnnouncement(`${nest.zone.guardianName} spotted you! RUN to the Safe Line!`, '#ef4444');
    }
  }

  private pickupDroppedEgg(dropUid: string): void {
    if (this.carriedEgg || this.knockedDownSec > 0) return;
    const penSlots = getPenSlots(this.save.penLevel, this.save.rebirths);
    if (this.save.pets.length + this.save.hatchingEggs.length >= penSlots) {
      this.pushAnnouncement('Pen is full! Upgrade Pen or sell a pet.', '#ef4444');
      return;
    }
    const idx = this.droppedEggs.findIndex((d) => d.uid === dropUid);
    if (idx === -1) return;
    const d = this.droppedEggs.splice(idx, 1)[0];
    this.scene.remove(d.mesh);
    const zone = ZONE_BY_ID[d.zoneId] ?? ZONES[0];
    const hatchTotal = RARITIES[d.rarity].hatchSec;
    this.carriedEgg = {
      uid: d.uid,
      zoneId: d.zoneId,
      rarity: d.rarity,
      size: d.size,
      mutation: d.mutation,
      petId: d.petId,
      state: 'carried',
      hatchTotalSec: hatchTotal,
      hatchRemainingSec: hatchTotal,
      slotIndex: this.save.hatchingEggs.length,
      createdAt: Date.now(),
    };
    this.isMounted = false;
    this.playerRig.mountGroup.visible = false;
    this.attachCarriedMesh(zone, d.rarity, d.size, d.mutation);
    this.sound.playPickup();
  }

  private attachCarriedMesh(zone: ZoneConfig, rarity: RarityId, size: EggSizeId, mutation: MutationId): void {
    if (this.carriedMesh) {
      this.playerRig.eggAnchor.remove(this.carriedMesh);
    }
    this.carriedMesh = buildEggMesh(zone, rarity, size, mutation);
    this.carriedMesh.scale.multiplyScalar(0.88);
    this.playerRig.eggAnchor.add(this.carriedMesh);
  }

  public dropCarriedEgg(announce = true): void {
    if (!this.carriedEgg) return;
    const egg = this.carriedEgg;
    this.carriedEgg = null;
    if (this.carriedMesh) {
      this.playerRig.eggAnchor.remove(this.carriedMesh);
      this.carriedMesh = null;
    }
    const zone = ZONE_BY_ID[egg.zoneId] ?? ZONES[0];
    const mesh = buildEggMesh(zone, egg.rarity, egg.size, egg.mutation);
    mesh.position.set(this.playerX, 0.08, this.playerZ);
    this.scene.add(mesh);
    const originNest = this.nests.find((n) => n.zone.id === egg.zoneId && !n.egg);
    this.droppedEggs.push({
      uid: egg.uid,
      zoneId: egg.zoneId,
      rarity: egg.rarity,
      size: egg.size,
      mutation: egg.mutation,
      petId: egg.petId,
      x: this.playerX,
      z: this.playerZ,
      lifeSec: DROPPED_EGG_LIFETIME_SEC,
      originNestId: originNest?.id ?? `nest_${egg.zoneId}_0`,
      mesh,
    });
    this.sound.playDrop();
    if (announce) this.pushAnnouncement('Egg dropped! 15s before it returns to nest.', '#f97316');
  }

  private placeCarriedEggInBase(): void {
    if (!this.carriedEgg) return;
    const penSlots = getPenSlots(this.save.penLevel, this.save.rebirths);
    if (this.save.pets.length + this.save.hatchingEggs.length >= penSlots) {
      this.pushAnnouncement('Pen is full! Sell a pet or upgrade Pen.', '#ef4444');
      return;
    }
    const egg = this.carriedEgg;
    this.carriedEgg = null;
    if (this.carriedMesh) {
      this.playerRig.eggAnchor.remove(this.carriedMesh);
      this.carriedMesh = null;
    }
    egg.state = 'hatching';
    egg.slotIndex = this.save.hatchingEggs.length;
    this.save.hatchingEggs.push(egg);
    this.rebuildHatchingMeshes();
    this.sound.playPlace();
    this.spawnBurst(HUB_BASE_X, 1.0, HUB_BASE_Z, '#4ade80', 14);
    this.pushAnnouncement(`Egg placed! Hatching in ${Math.ceil(egg.hatchRemainingSec)}s.`, '#4ade80');
    writeSave(this.save);
  }

  public collectPenCoins(): void {
    // Income is now credited automatically every second; keep method safe as no-op for legacy callers
    if (this.save.pendingCoins > 0) {
      const amt = Math.floor(safeNum(this.save.pendingCoins));
      this.save.pendingCoins = 0;
      this.save.coins = safeNum(this.save.coins + amt);
      this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + amt);
      writeSave(this.save);
    }
  }

  private completeHatch(egg: OwnedEgg): void {
    const def = PET_BY_ID[egg.petId] ?? ZONES[0].pets[0];
    const income = computePetIncome({ petId: def.id, rarity: egg.rarity, size: egg.size, mutation: egg.mutation }, this.save.rebirths);
    const sellPrice = Math.max(15, Math.round(def.sellPrice * (SIZE_BY_ID[egg.size]?.incomeMult ?? 1)));
    const newPet: OwnedPet = {
      uid: generateUid('pet'),
      petId: def.id,
      zoneId: def.zoneId,
      rarity: egg.rarity,
      size: egg.size,
      mutation: egg.mutation,
      state: 'pen',
      locked: false,
      favorite: false,
      incomePerSec: income,
      sellPrice,
      acquiredAt: Date.now(),
    };
    this.save.pets.push(newPet);
    const isNew = !this.save.discoveredPets.includes(def.id);
    if (isNew) this.save.discoveredPets.push(def.id);
    this.save.stats.eggsHatched += 1;
    this.progressQuest('hatch_2', 1);

    const mesh = this.hatchingMeshes.get(egg.uid);
    if (mesh) {
      this.spawnBurst(mesh.position.x, 1.1, mesh.position.z, RARITIES[egg.rarity].color, 20);
      this.scene.remove(mesh);
      this.hatchingMeshes.delete(egg.uid);
    }
    this.rebuildPenPetVisuals();

    const tierMap: Record<RarityId, number> = {
      common: 0,
      uncommon: 1,
      rare: 2,
      epic: 3,
      legendary: 4,
      mythic: 5,
      secret: 6,
      divine: 7,
    };
    this.sound.playHatch(tierMap[egg.rarity]);

    this.hatchReveal = {
      petId: def.id,
      name: def.name,
      nameBn: def.nameBn,
      zoneId: def.zoneId,
      rarity: egg.rarity,
      size: egg.size,
      mutation: egg.mutation,
      incomePerSec: income,
      sellPrice,
      color: def.color,
      accentColor: def.accentColor,
      archetype: def.archetype,
      isNew,
    };
    writeSave(this.save);
  }

  public dismissHatchReveal(): void {
    this.hatchReveal = null;
    this.emitSnapshot();
  }

  public dismissOfflineEarnings(): void {
    this.offlineEarnings = null;
    this.emitSnapshot();
  }

  // Transaction-locked Economy & Shop Actions (blocks re-entry & rapid mobile double-taps)
  private spendCoins(cost: number): boolean {
    if (!Number.isFinite(cost) || cost < 0) return false;
    if (this.save.coins < cost) return false;
    this.save.coins = Math.max(0, safeNum(this.save.coins - cost));
    return true;
  }

  private runTx(fn: () => void, txKey?: string): void {
    if (this.transactionLock) return;
    if (txKey) {
      const now = Date.now();
      const prev = this.lastTxAt.get(txKey) ?? 0;
      if (now - prev < 350) return;
      this.lastTxAt.set(txKey, now);
    }
    this.transactionLock = true;
    try {
      fn();
      this.save.coins = Math.max(0, safeNum(this.save.coins));
      this.syncPlayerAppearance();
      writeSave(this.save);
      this.emitSnapshot();
    } finally {
      this.transactionLock = false;
    }
  }

  public buyOrEquipTreadmill(id: string): string {
    let msg = '';
    this.runTx(() => {
      const tm = TREADMILLS.find((t) => t.id === id);
      if (!tm) return;
      if (this.save.ownedTreadmills.includes(id)) {
        this.save.treadmillId = id;
        this.sound.playPurchase();
        msg = `Equipped ${tm.name} Treadmill`;
        return;
      }
      if (!this.spendCoins(tm.price)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      this.save.ownedTreadmills.push(id);
      this.save.treadmillId = id;
      this.sound.playPurchase();
      msg = `Bought ${tm.name} Treadmill!`;
    }, `tm:${id}`);
    return msg;
  }

  public buyOrEquipTrail(id: string): string {
    let msg = '';
    this.runTx(() => {
      const tr = TRAILS.find((t) => t.id === id);
      if (!tr) return;
      if (this.save.ownedTrails.includes(id)) {
        this.save.trailId = id;
        this.sound.playPurchase();
        msg = `Equipped ${tr.name} Trail`;
        return;
      }
      if (!this.spendCoins(tr.price)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      this.save.ownedTrails.push(id);
      this.save.trailId = id;
      this.sound.playPurchase();
      msg = `Bought ${tr.name} Trail!`;
    }, `tr:${id}`);
    return msg;
  }

  public buyOrEquipGear(id: string): string {
    let msg = '';
    this.runTx(() => {
      const g = GEAR_ITEMS.find((item) => item.id === id);
      if (!g) return;
      if (this.save.ownedGear.includes(id)) {
        this.save.equippedGearId = id;
        this.sound.playGear();
        msg = `Equipped ${g.name}`;
        return;
      }
      if (!this.spendCoins(g.price)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      this.save.ownedGear.push(id);
      this.save.equippedGearId = id;
      this.sound.playPurchase();
      msg = `Bought ${g.name}!`;
    }, `gear:${id}`);
    return msg;
  }

  public buyOrEquipMount(id: string): string {
    let msg = '';
    this.runTx(() => {
      const m = MOUNTS.find((item) => item.id === id);
      if (!m) return;
      if (this.save.ownedMounts.includes(id)) {
        this.save.mountId = id;
        this.isMounted = !this.carriedEgg;
        this.sound.playGear();
        msg = `Equipped ${m.name}`;
        return;
      }
      if (!this.spendCoins(m.price)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      this.save.ownedMounts.push(id);
      this.save.mountId = id;
      this.isMounted = !this.carriedEgg;
      this.sound.playPurchase();
      msg = `Bought ${m.name}!`;
    }, `mount:${id}`);
    return msg;
  }

  public buyOrEquipHat(id: string): string {
    let msg = '';
    this.runTx(() => {
      const h = CHARACTER_HATS.find((item) => item.id === id);
      if (!h) return;
      if (this.save.ownedHats.includes(id) || h.price === 0) {
        if (!this.save.ownedHats.includes(id)) this.save.ownedHats.push(id);
        this.save.customise.hatId = id;
        this.sound.playGear();
        msg = `Equipped ${h.label}`;
        return;
      }
      if (!this.spendCoins(h.price)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      this.save.ownedHats.push(id);
      this.save.customise.hatId = id;
      this.sound.playPurchase();
      msg = `Bought ${h.label}!`;
    }, `hat:${id}`);
    return msg;
  }

  public buyOrEquipOutfit(id: string): string {
    let msg = '';
    this.runTx(() => {
      const o = CHARACTER_OUTFITS.find((item) => item.id === id);
      if (!o) return;
      if (this.save.ownedOutfits.includes(id) || o.price === 0) {
        if (!this.save.ownedOutfits.includes(id)) this.save.ownedOutfits.push(id);
        this.save.customise.outfitId = id;
        this.sound.playGear();
        msg = `Equipped ${o.label}`;
        return;
      }
      if (!this.spendCoins(o.price)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      this.save.ownedOutfits.push(id);
      this.save.customise.outfitId = id;
      this.sound.playPurchase();
      msg = `Bought ${o.label}!`;
    }, `outfit:${id}`);
    return msg;
  }

  public buyOrEquipBaseColor(kind: 'floor' | 'fence', id: string): string {
    let msg = '';
    this.runTx(() => {
      const sw = COLOR_SWATCHES.find((c) => c.id === id);
      if (!sw) return;
      const ownedList = kind === 'floor' ? this.save.ownedFloorColors : this.save.ownedFenceColors;
      if (ownedList.includes(id) || sw.price === 0) {
        if (!ownedList.includes(id)) ownedList.push(id);
        if (kind === 'floor') this.save.customise.floorColorId = id;
        else this.save.customise.fenceColorId = id;
        this.sound.playGear();
        msg = `Applied ${sw.label} ${kind}`;
        return;
      }
      if (!this.spendCoins(sw.price)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      ownedList.push(id);
      if (kind === 'floor') this.save.customise.floorColorId = id;
      else this.save.customise.fenceColorId = id;
      this.sound.playPurchase();
      msg = `Bought ${sw.label} ${kind}!`;
    }, `color:${kind}:${id}`);
    return msg;
  }

  public upgradePenLevel(): string {
    let msg = '';
    this.runTx(() => {
      if (this.save.penLevel >= 20) {
        msg = 'Pen is at max level!';
        return;
      }
      const next = this.save.penLevel + 1;
      const cost = getPenLevelCost(next);
      if (!this.spendCoins(cost)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      this.save.penLevel = next;
      this.sound.playPurchase();
      this.spawnBurst(HUB_BASE_X, 2.2, HUB_BASE_Z, '#facc15', 18);
      msg = `Pen upgraded to Level ${next}!`;
    }, 'pen_up');
    return msg;
  }

  public buyBaseUpgrade(id: keyof SaveData['baseUpgrades']): string {
    let msg = '';
    this.runTx(() => {
      const def = BASE_UPGRADE_DEFS.find((d) => d.id === id);
      if (!def) return;
      const cur = this.save.baseUpgrades[id];
      if (cur >= def.maxLevel) {
        msg = 'Max level reached';
        return;
      }
      const cost = getBaseUpgradeCost(def.baseCost, def.mult, cur);
      if (!this.spendCoins(cost)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      this.save.baseUpgrades[id] = cur + 1;
      this.sound.playPurchase();
      msg = `${def.name} Lv.${cur + 1}!`;
    }, `upg:${id}`);
    return msg;
  }

  public activateBaseShield(): void {
    if (this.save.baseUpgrades.shieldLevel <= 0) {
      this.pushAnnouncement('Unlock Base Shield in Upgrades first!', '#f59e0b');
      return;
    }
    if (this.shieldCooldownSec > 0) return;
    const lvl = this.save.baseUpgrades.shieldLevel;
    const dur = BASE_SHIELD_DURATION_SEC + Math.max(0, lvl - 1) * 15;
    const cd = Math.max(90, BASE_SHIELD_COOLDOWN_SEC - Math.max(0, lvl - 1) * 25);
    this.shieldActiveSec = dur;
    this.shieldCooldownSec = cd;
    this.shieldDome.visible = true;
    this.sound.playGear();
    this.pushAnnouncement(`Base Shield active for ${dur}s!`, '#38bdf8');
  }

  public useEquippedGear(): void {
    if (!this.started || this.knockedDownSec > 0) return;
    const id = this.save.equippedGearId;
    if (!id) {
      this.pushAnnouncement('Equip Gear from the Gear Shop!', '#f59e0b');
      return;
    }
    const def = GEAR_ITEMS.find((g) => g.id === id);
    if (!def || (this.gearCooldowns[id] ?? 0) > 0) return;

    if (id === 'teleport_home' && this.carriedEgg) {
      this.pushAnnouncement('Cannot Teleport Home while carrying an egg!', '#ef4444');
      return;
    }

    this.gearCooldowns[id] = def.cooldownSec;
    this.sound.playGear();

    if (id === 'bat') {
      this.playerRig.rightArm.rotation.x = -2.2;
      let hitAny = false;
      for (const r of this.rivals) {
        if (Math.hypot(r.x - this.playerX, r.z - this.playerZ) < 6) {
          r.knockedSec = 2.6;
          r.state = 'knocked';
          hitAny = true;
          this.save.stats.rivalsBonked += 1;
          this.spawnBurst(r.x, 1.3, r.z, '#facc15', 14);
          if (r.carriedEgg) {
            const z = ZONE_BY_ID[r.carriedEgg.zoneId] ?? ZONES[0];
            const mesh = buildEggMesh(z, r.carriedEgg.rarity, r.carriedEgg.size, r.carriedEgg.mutation);
            mesh.position.set(r.x, 0.1, r.z);
            this.scene.add(mesh);
            this.droppedEggs.push({
              uid: generateUid('egg'),
              ...r.carriedEgg,
              x: r.x,
              z: r.z,
              lifeSec: DROPPED_EGG_LIFETIME_SEC,
              originNestId: r.targetNestId ?? `nest_${z.id}_0`,
              mesh,
            });
            r.carriedEgg = null;
            if (r.carriedMesh) {
              r.rig.eggAnchor.remove(r.carriedMesh);
              this.disposeMeshTree(r.carriedMesh);
              r.carriedMesh = null;
            }
          }
        }
      }
      this.pushAnnouncement(hitAny ? 'BONK! Rival knocked down!' : 'Swung Bonk Bat!', '#facc15');
    } else if (id === 'bear_trap') {
      const trap = new THREE.Mesh(
        new THREE.TorusGeometry(0.85, 0.16, 6, 10),
        new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.35 })
      );
      trap.rotation.x = Math.PI / 2;
      trap.position.set(this.playerX, 0.12, this.playerZ);
      this.scene.add(trap);
      this.traps.push({ x: this.playerX, z: this.playerZ, mesh: trap, lifeSec: 25 });
      this.pushAnnouncement('Bear Trap placed!', '#94a3b8');
    } else if (id === 'speed_coil') {
      this.speedCoilSec = 6;
      this.pushAnnouncement('Speed Coil active (+45% speed)!', '#06b6d4');
    } else if (id === 'jump_boots') {
      this.jumpBootsSec = 10;
      this.pushAnnouncement('Jump Boots boosted!', '#22c55e');
    } else if (id === 'smoke_bomb') {
      this.spawnBurst(this.playerX, 1.2, this.playerZ, '#e2e8f0', 18);
      for (const g of this.guardians) {
        if (g.targetType === 'player') {
          g.state = 'return';
          g.targetType = 'none';
          g.rig.alertMark.visible = false;
          g.rig.eyeGlow.emissiveIntensity = 0;
        }
      }
      this.pushAnnouncement('Poof! Guardian lost sight of you!', '#cbd5e1');
    } else if (id === 'freeze_ray') {
      let closest: GuardianEntity | null = null;
      let minDist = 28;
      for (const g of this.guardians) {
        const d = Math.hypot(g.x - this.playerX, g.z - this.playerZ);
        if (d < minDist) {
          minDist = d;
          closest = g;
        }
      }
      if (closest) {
        closest.frozenSec = 4.5;
        closest.rig.freezeBlock.visible = true;
        this.spawnBurst(closest.x, 1.6, closest.z, '#7dd3fc', 16);
        this.pushAnnouncement(`${closest.zone.guardianName} frozen for 4.5s!`, '#38bdf8');
      } else {
        this.pushAnnouncement('No guardian in range!', '#94a3b8');
      }
    } else if (id === 'invis_cloak') {
      this.invisibilitySec = 5;
      for (const g of this.guardians) {
        if (g.targetType === 'player') {
          g.state = 'return';
          g.targetType = 'none';
          g.rig.alertMark.visible = false;
          g.rig.eyeGlow.emissiveIntensity = 0;
        }
      }
      this.pushAnnouncement('Invisibility Cloak active for 5s!', '#c084fc');
    } else if (id === 'teleport_home') {
      this.returnToBase();
    }
    this.emitSnapshot();
  }

  public togglePetLock(uid: string): void {
    this.runTx(() => {
      const pet = this.save.pets.find((p) => p.uid === uid && p.state === 'pen');
      if (pet) pet.locked = !pet.locked;
    });
  }

  public sellPet(uid: string): void {
    this.runTx(() => {
      const idx = this.save.pets.findIndex((p) => p.uid === uid && p.state === 'pen');
      if (idx === -1) return;
      const pet = this.save.pets[idx];
      if (pet.locked) return;
      pet.state = 'sold';
      this.save.pets.splice(idx, 1);
      this.save.coins = safeNum(this.save.coins + pet.sellPrice);
      this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + pet.sellPrice);
      this.rebuildPenPetVisuals();
      this.sound.playCoin();
    }, `sell:${uid}`);
  }

  public fuseThreePets(petId: string): string {
    let msg = '';
    this.runTx(() => {
      const candidates = this.save.pets.filter((p) => p.state === 'pen' && !p.locked && p.petId === petId);
      if (candidates.length < 3) {
        msg = 'Need 3 unlocked identical pets';
        return;
      }
      const def = PET_BY_ID[petId];
      if (!def) return;
      const fee = FUSE_FEE_BY_ZONE(def.zoneId);
      if (!this.spendCoins(fee)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins for fuse fee';
        return;
      }
      const removed = new Set(candidates.slice(0, 3).map((p) => p.uid));
      for (const p of candidates.slice(0, 3)) p.state = 'fusing';
      this.save.pets = this.save.pets.filter((p) => !removed.has(p.uid));

      // Roll outcome based on FUSE_ODDS
      const r = Math.random() * 100;
      const ladder: RarityId[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'secret', 'divine'];
      const baseIdx = ladder.indexOf(def.rarity);
      let outIdx = baseIdx;
      if (r < 15) outIdx = Math.max(0, baseIdx - 1);
      else if (r < 65) outIdx = baseIdx;
      else if (r < 93) outIdx = Math.min(ladder.length - 1, baseIdx + 1);
      else outIdx = Math.min(ladder.length - 1, baseIdx + 2);
      const outRarity = ladder[outIdx];
      const zone = ZONE_BY_ID[def.zoneId] ?? ZONES[0];
      const targetPet = zone.pets[Math.min(outIdx, zone.pets.length - 1)];

      const newEgg: OwnedEgg = {
        uid: generateUid('egg'),
        zoneId: zone.id,
        rarity: outRarity,
        size: 'normal',
        mutation: Math.random() < 0.1 ? 'gold' : 'none',
        petId: targetPet.id,
        state: 'hatching',
        hatchTotalSec: RARITIES[outRarity].hatchSec,
        hatchRemainingSec: RARITIES[outRarity].hatchSec,
        slotIndex: this.save.hatchingEggs.length,
        createdAt: Date.now(),
      };
      this.save.hatchingEggs.push(newEgg);
      this.save.stats.petsFused += 1;
      this.rebuildPenPetVisuals();
      this.rebuildHatchingMeshes();
      this.sound.playPurchase();
      msg = `Fused into a ${RARITIES[outRarity].label} Egg!`;
    }, `fuse:${petId}`);
    return msg;
  }

  public performRebirth(): string {
    let msg = '';
    this.runTx(() => {
      const req = getRebirthRequirement(this.save.rebirths);
      if (this.save.coins < req.coins || this.save.speedStat < req.speed) {
        this.sound.playNotEnough();
        msg = 'Meet both coin and speed goals first';
        return;
      }
      this.save.rebirths += 1;
      this.save.coins = 50;
      this.save.speedStat = 10;
      this.save.treadmillId = 'basic';
      this.save.ownedTreadmills = ['basic'];
      this.save.trailId = 'none';
      this.save.ownedTrails = ['none'];
      for (const pet of this.save.pets) {
        pet.incomePerSec = computePetIncome(pet, this.save.rebirths);
      }
      this.sound.playRebirth();
      this.spawnBurst(this.playerX, 2, this.playerZ, '#facc15', 24);
      this.pushAnnouncement(`Rebirth #${this.save.rebirths}! Permanent +5% income & +1 pen slot!`, '#facc15');
      msg = `Rebirth #${this.save.rebirths} complete!`;
    }, 'rebirth');
    return msg;
  }

  public claimPetIndexReward(petId: string): void {
    this.runTx(() => {
      if (!this.save.discoveredPets.includes(petId) || this.save.claimedPetRewards.includes(petId)) return;
      const def = PET_BY_ID[petId];
      if (!def) return;
      const reward = Math.max(100, def.incomePerSec * 40);
      this.save.claimedPetRewards.push(petId);
      this.save.coins = safeNum(this.save.coins + reward);
      this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + reward);
      this.sound.playCoin();
    }, `idxp:${petId}`);
  }

  public claimZoneIndexReward(zoneId: number): void {
    this.runTx(() => {
      if (this.save.claimedZoneRewards.includes(zoneId)) return;
      const zone = ZONE_BY_ID[zoneId];
      if (!zone) return;
      if (!zone.pets.every((p) => this.save.discoveredPets.includes(p.id))) return;
      const reward = Math.round(1000 * Math.pow(7, zoneId - 1));
      this.save.claimedZoneRewards.push(zoneId);
      this.save.coins = safeNum(this.save.coins + reward);
      this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + reward);
      this.sound.playPurchase();
    }, `idxz:${zoneId}`);
  }

  public claimCalendarDay(): string {
    let msg = '';
    this.runTx(() => {
      const now = Date.now();
      if (now < this.save.highestSeenTime - 60_000) {
        this.sound.playNotEnough();
        msg = 'Device clock moved backwards';
        return;
      }
      if (this.save.lastCalendarClaimTime > 0 && now - this.save.lastCalendarClaimTime < 20 * 3600 * 1000) {
        this.sound.playNotEnough();
        msg = 'Come back tomorrow for next reward';
        return;
      }
      const nextDay = (this.save.calendarDay % CALENDAR_REWARDS.length) + 1;
      const reward = CALENDAR_REWARDS[nextDay - 1];
      this.save.calendarDay = nextDay;
      this.save.lastCalendarClaimTime = now;
      if (reward.kind === 'coins') {
        const gain = reward.amount ?? 0;
        this.save.coins = safeNum(this.save.coins + gain);
        this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + gain);
      } else if (reward.kind === 'speed') this.save.speedStat = safeNum(this.save.speedStat + (reward.amount ?? 0));
      else if (reward.kind === 'boost_income') this.boostIncomeSec += reward.amount ?? 900;
      else if (reward.kind === 'boost_speed') this.boostSpeedSec += reward.amount ?? 900;
      else if (reward.kind === 'potion') this.save.mutationPotions += reward.amount ?? 1;
      else if (reward.kind === 'trail' && !this.save.ownedTrails.includes('green')) this.save.ownedTrails.push('green');
      else if (reward.kind === 'skin') {
        if (!this.save.ownedFloorColors.includes('gold')) this.save.ownedFloorColors.push('gold');
        this.save.customise.floorColorId = 'gold';
        this.syncPlayerAppearance();
      } else if (reward.kind === 'mount' && !this.save.ownedMounts.includes('hoverboard')) {
        this.save.ownedMounts.push('hoverboard');
        this.save.mountId = 'hoverboard';
      } else if (reward.kind === 'egg') {
        const z = ZONE_BY_ID[reward.amount ?? 1] ?? ZONES[0];
        const rolled = this.rollEggForZone(z);
        const targetPetId =
          z.id === 3
            ? z.pets[Math.min(3, z.pets.length - 1)].id
            : z.id === 2
              ? z.pets[Math.min(2, z.pets.length - 1)].id
              : rolled.petId;
        this.save.hatchingEggs.push({
          uid: generateUid('egg'),
          zoneId: z.id,
          rarity: z.id === 3 ? 'epic' : z.id === 2 ? 'rare' : rolled.rarity,
          size: 'normal',
          mutation: 'none',
          petId: targetPetId,
          state: 'hatching',
          hatchTotalSec: 20,
          hatchRemainingSec: 20,
          slotIndex: this.save.hatchingEggs.length,
          createdAt: now,
        });
        this.rebuildHatchingMeshes();
      }
      this.sound.playHatch(nextDay >= 13 ? 5 : 2);
      this.spawnBurst(this.playerX, 1.8, this.playerZ, '#facc15', 16);
      msg = `Claimed Day ${nextDay}: ${reward.label}`;
    }, 'cal_claim');
    return msg;
  }

  // Developer-mode-only helpers
  public devAdvanceCalendarDay(): void {
    if (!import.meta.env.DEV) return;
    this.save.lastCalendarClaimTime = 0;
    this.emitSnapshot();
  }

  public devTriggerSkyStorm(): void {
    if (!import.meta.env.DEV) return;
    this.startSkyStorm();
    this.emitSnapshot();
  }

  // Mutation Potion & New World Event Actions
  public useMutationPotion(petUid: string, forcedMutation?: MutationId, chanceOverride?: number): string {
    let msg = '';
    this.runTx(() => {
      if (this.save.mutationPotions <= 0 && !forcedMutation) {
        this.sound.playNotEnough();
        msg = 'No Mutation Potions available';
        return;
      }
      const pet = this.save.pets.find((p) => p.uid === petUid && p.state === 'pen');
      if (!pet || pet.locked) {
        msg = 'Select an unlocked pet in your Pen';
        return;
      }
      if (!forcedMutation) {
        this.save.mutationPotions = Math.max(0, this.save.mutationPotions - 1);
      }
      const chance = chanceOverride ?? MUTATION_POTION_CONFIG.defaultSuccessChance;
      if (Math.random() * 100 < chance) {
        const pool = MUTATION_POTION_CONFIG.possibleMutations;
        const mut = forcedMutation ?? pool[Math.floor(Math.random() * pool.length)];
        pet.mutation = mut;
        pet.incomePerSec = computePetIncome(pet, this.save.rebirths);
        this.rebuildPenPetVisuals();
        this.sound.playHatch(4);
        msg = `Success! Pet gained ${MUTATIONS[mut].label} mutation!`;
      } else {
        this.sound.playNotEnough();
        msg = 'Potion fizzled — try again!';
      }
    }, `mutpot:${petUid}`);
    return msg;
  }

  public buyStormEgg(): string {
    let msg = '';
    this.runTx(() => {
      if (this.save.stormCrystals < SKY_STORM_CONFIG.stormEggCost) {
        this.sound.playNotEnough();
        msg = `Need ${SKY_STORM_CONFIG.stormEggCost} Storm Crystals`;
        return;
      }
      const penSlots = getPenSlots(this.save.penLevel, this.save.rebirths);
      if (this.save.pets.length + this.save.hatchingEggs.length >= penSlots) {
        this.sound.playNotEnough();
        msg = 'Pen is full!';
        return;
      }
      this.save.stormCrystals -= SKY_STORM_CONFIG.stormEggCost;
      const z = ZONES[Math.min(8, ZONES.length - 1)];
      const pDef = z.pets[Math.floor(Math.random() * z.pets.length)];
      this.save.hatchingEggs.push({
        uid: generateUid('egg'),
        zoneId: z.id,
        rarity: Math.random() < 0.35 ? 'legendary' : 'epic',
        size: Math.random() < 0.25 ? 'big' : 'normal',
        mutation: 'thunder',
        petId: pDef.id,
        state: 'hatching',
        hatchTotalSec: 18,
        hatchRemainingSec: 18,
        slotIndex: this.save.hatchingEggs.length,
        createdAt: Date.now(),
      });
      this.rebuildHatchingMeshes();
      this.sound.playPurchase();
      msg = 'Storm Egg added to your Pen!';
    }, 'storm_egg');
    return msg;
  }

  public buyThunderPotion(): string {
    let msg = '';
    this.runTx(() => {
      if (this.save.stormCrystals < SKY_STORM_CONFIG.thunderPotionCost) {
        this.sound.playNotEnough();
        msg = `Need ${SKY_STORM_CONFIG.thunderPotionCost} Storm Crystals`;
        return;
      }
      const target = this.save.pets.find((p) => p.state === 'pen' && !p.locked && p.mutation !== 'thunder');
      if (!target) {
        msg = 'Need an unlocked non-Thunder pet in Pen';
        return;
      }
      this.save.stormCrystals -= SKY_STORM_CONFIG.thunderPotionCost;
      if (Math.random() * 100 < SKY_STORM_CONFIG.thunderPotionChance) {
        target.mutation = 'thunder';
        target.incomePerSec = computePetIncome(target, this.save.rebirths);
        this.rebuildPenPetVisuals();
        this.sound.playHatch(5);
        msg = 'Success! Pet mutated into Thunder!';
      } else {
        this.sound.playNotEnough();
        msg = 'Thunder Potion fizzled!';
      }
    }, 'thunder_pot');
    return msg;
  }

  public mineCandy(): string {
    let msg = '';
    this.runTx(() => {
      const gain =
        WINTER_EVENT_CONFIG.candyMineMin +
        Math.floor(Math.random() * (WINTER_EVENT_CONFIG.candyMineMax - WINTER_EVENT_CONFIG.candyMineMin + 1));
      this.save.candy += gain;
      this.sound.playCrystal();
      msg = `Mined +${gain} Candy!`;
    }, 'mine_candy');
    return msg;
  }

  public convertCandyToBells(): string {
    let msg = '';
    this.runTx(() => {
      const rate = WINTER_EVENT_CONFIG.bellConvertRate;
      if (this.save.candy < rate) {
        this.sound.playNotEnough();
        msg = `Need ${rate} Candy for 1 Snow Bell`;
        return;
      }
      const bells = Math.floor(this.save.candy / rate);
      this.save.candy -= bells * rate;
      this.save.snowBells += bells;
      this.sound.playCoin();
      msg = `Converted into +${bells} Snow Bell${bells > 1 ? 's' : ''}!`;
    }, 'conv_bells');
    return msg;
  }

  public buyWinterEgg(): string {
    let msg = '';
    this.runTx(() => {
      if (this.save.snowBells < WINTER_EVENT_CONFIG.eggCostBells) {
        this.sound.playNotEnough();
        msg = `Need ${WINTER_EVENT_CONFIG.eggCostBells} Snow Bells`;
        return;
      }
      const penSlots = getPenSlots(this.save.penLevel, this.save.rebirths);
      if (this.save.pets.length + this.save.hatchingEggs.length >= penSlots) {
        msg = 'Pen is full!';
        return;
      }
      this.save.snowBells -= WINTER_EVENT_CONFIG.eggCostBells;
      const wPet = WINTER_EVENT_CONFIG.pets[Math.floor(Math.random() * WINTER_EVENT_CONFIG.pets.length)];
      this.save.hatchingEggs.push({
        uid: generateUid('egg'),
        zoneId: 5,
        rarity: wPet.rarity,
        size: 'normal',
        mutation: Math.random() < 0.35 ? 'frost' : 'none',
        petId: wPet.id,
        state: 'hatching',
        hatchTotalSec: 15,
        hatchRemainingSec: 15,
        slotIndex: this.save.hatchingEggs.length,
        createdAt: Date.now(),
      });
      this.rebuildHatchingMeshes();
      this.sound.playPurchase();
      msg = `Bought Winter Egg (${wPet.name})!`;
    }, 'winter_egg');
    return msg;
  }

  public buyCandyPotion(): string {
    let msg = '';
    this.runTx(() => {
      if (this.save.snowBells < WINTER_EVENT_CONFIG.candyPotionCost) {
        this.sound.playNotEnough();
        msg = `Need ${WINTER_EVENT_CONFIG.candyPotionCost} Snow Bells`;
        return;
      }
      const target = this.save.pets.find((p) => p.state === 'pen' && !p.locked && p.mutation !== 'candy');
      if (!target) {
        msg = 'Need an unlocked pet in Pen';
        return;
      }
      this.save.snowBells -= WINTER_EVENT_CONFIG.candyPotionCost;
      if (Math.random() * 100 < WINTER_EVENT_CONFIG.candyPotionChance) {
        target.mutation = 'candy';
        target.incomePerSec = computePetIncome(target, this.save.rebirths);
        this.rebuildPenPetVisuals();
        this.sound.playHatch(4);
        msg = 'Pet gained Candy mutation!';
      } else {
        this.sound.playNotEnough();
        msg = 'Candy Potion fizzled!';
      }
    }, 'candy_pot');
    return msg;
  }

  public claimBossVictory(): string {
    let msg = '';
    this.runTx(() => {
      const tokens =
        BOSS_ARENA_CONFIG.tokenRewardMin +
        Math.floor(Math.random() * (BOSS_ARENA_CONFIG.tokenRewardMax - BOSS_ARENA_CONFIG.tokenRewardMin + 1));
      this.save.bossTokens += tokens;
      this.save.bossWins += 1;
      this.save.coins = safeNum(this.save.coins + BOSS_ARENA_CONFIG.coinReward);
      this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + BOSS_ARENA_CONFIG.coinReward);
      this.sound.playHatch(5);
      msg = `Defeated ${BOSS_ARENA_CONFIG.name}! +${tokens} Tokens & +${formatShort(BOSS_ARENA_CONFIG.coinReward)} Coins!`;
    }, 'boss_win');
    return msg;
  }

  public buyBossShopItem(itemId: string): string {
    let msg = '';
    this.runTx(() => {
      const item = BOSS_ARENA_CONFIG.shopItems.find((s) => s.id === itemId);
      if (!item) return;
      if (this.save.bossTokens < item.costTokens) {
        this.sound.playNotEnough();
        msg = `Need ${item.costTokens} Boss Tokens`;
        return;
      }
      if (item.id === 'toxic_potion') {
        const target = this.save.pets.find((p) => p.state === 'pen' && !p.locked && p.mutation !== 'toxic');
        if (!target) {
          msg = 'Need an unlocked pet in Pen';
          return;
        }
        this.save.bossTokens -= item.costTokens;
        if (Math.random() * 100 < (item.chance ?? 60)) {
          target.mutation = 'toxic';
          target.incomePerSec = computePetIncome(target, this.save.rebirths);
          this.rebuildPenPetVisuals();
          this.sound.playHatch(5);
          msg = 'Success! Pet gained Toxic mutation!';
        } else {
          this.sound.playNotEnough();
          msg = 'Toxic Potion fizzled!';
        }
      } else if (item.id === 'boss_coins') {
        const gain = item.coins ?? 15000;
        this.save.bossTokens -= item.costTokens;
        this.save.coins = safeNum(this.save.coins + gain);
        this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + gain);
        this.sound.playPurchase();
        msg = `Got +${formatShort(gain)} Coins!`;
      } else if (item.id === 'boss_speed') {
        this.save.bossTokens -= item.costTokens;
        this.save.speedStat = safeNum(this.save.speedStat + (item.speed ?? 2500));
        this.sound.playPurchase();
        msg = `Got +${formatShort(item.speed ?? 2500)} Speed!`;
      }
    }, `boss_shop:${itemId}`);
    return msg;
  }

  public buyOrEquipRod(rodId: string): string {
    let msg = '';
    this.runTx(() => {
      const rod = FISHING_CONFIG.rods.find((r) => r.id === rodId);
      if (!rod) return;
      if (this.save.ownedRods.includes(rodId)) {
        this.save.equippedRodId = rodId;
        this.sound.playGear();
        msg = `Equipped ${rod.name}`;
        return;
      }
      if (!this.spendCoins(rod.price)) {
        this.sound.playNotEnough();
        msg = 'Not enough coins';
        return;
      }
      this.save.ownedRods.push(rodId);
      this.save.equippedRodId = rodId;
      this.sound.playPurchase();
      msg = `Bought ${rod.name}!`;
    }, `rod:${rodId}`);
    return msg;
  }

  public castFishingRod(): string {
    const nowMs = performance.now();
    if (nowMs - this.lastFishCastAt < FISHING_CONFIG.castCooldownSec * 1000) {
      return 'Reeling in line...';
    }
    let msg = '';
    this.runTx(() => {
      this.lastFishCastAt = nowMs;
      const rod = FISHING_CONFIG.rods.find((r) => r.id === this.save.equippedRodId) ?? FISHING_CONFIG.rods[0];
      const coins =
        FISHING_CONFIG.baseCoinCatchMin +
        Math.floor(Math.random() * (FISHING_CONFIG.baseCoinCatchMax - FISHING_CONFIG.baseCoinCatchMin));
      const zoneMult = 1 + Math.max(0, this.save.rebirths) * 0.5;
      const earnedCoins = Math.round(coins * zoneMult * (1 + rod.pearlBonus * 2));
      this.save.coins = safeNum(this.save.coins + earnedCoins);
      this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + earnedCoins);
      this.save.catchesCount += 1;
      const gotPearl = Math.random() < FISHING_CONFIG.pearlChance + rod.pearlBonus;
      const gotRelic = Math.random() < rod.relicChance;
      if (gotPearl) this.save.pearls += 1;
      if (gotRelic) this.save.relics += 1;
      this.sound.playFish();
      const parts = [`+${formatShort(earnedCoins)} Coins`];
      if (gotPearl) parts.push('+1 Pearl');
      if (gotRelic) parts.push('+1 Relic');
      msg = `Caught: ${parts.join(', ')}!`;
    }, 'cast_rod');
    return msg;
  }

  public buyPearlPotion(): string {
    let msg = '';
    this.runTx(() => {
      if (this.save.pearls < FISHING_CONFIG.pearlPotionCost) {
        this.sound.playNotEnough();
        msg = `Need ${FISHING_CONFIG.pearlPotionCost} Pearls`;
        return;
      }
      this.save.pearls -= FISHING_CONFIG.pearlPotionCost;
      this.save.mutationPotions += 1;
      this.sound.playPurchase();
      msg = 'Bought +1 Mutation Potion!';
    }, 'pearl_pot');
    return msg;
  }

  public repairAlienShip(useRelics: boolean): string {
    let msg = '';
    this.runTx(() => {
      if (this.save.alienShipRepaired) {
        msg = 'Alien Ship already repaired!';
        return;
      }
      if (useRelics) {
        if (this.save.relics < ALIEN_ZONE_CONFIG.repairRelicsCost || !this.spendCoins(ALIEN_ZONE_CONFIG.repairCoinCost)) {
          this.sound.playNotEnough();
          msg = `Need ${formatShort(ALIEN_ZONE_CONFIG.repairCoinCost)} Coins + ${ALIEN_ZONE_CONFIG.repairRelicsCost} Relics`;
          return;
        }
        this.save.relics -= ALIEN_ZONE_CONFIG.repairRelicsCost;
      } else {
        if (!this.spendCoins(ALIEN_ZONE_CONFIG.repairAltCoinCost)) {
          this.sound.playNotEnough();
          msg = `Need ${formatShort(ALIEN_ZONE_CONFIG.repairAltCoinCost)} Coins`;
          return;
        }
      }
      this.save.alienShipRepaired = true;
      this.sound.playRebirth();
      this.pushAnnouncement('Alien Ship repaired! Zone 14 Alien Orbit unlocked!', '#a855f7');
      msg = 'Alien Orbit unlocked!';
    }, 'alien_repair');
    return msg;
  }

  public buyAlienEgg(): string {
    let msg = '';
    this.runTx(() => {
      if (!this.save.alienShipRepaired) {
        this.sound.playNotEnough();
        msg = 'Repair the Alien Ship first!';
        return;
      }
      const penSlots = getPenSlots(this.save.penLevel, this.save.rebirths);
      if (this.save.pets.length + this.save.hatchingEggs.length >= penSlots) {
        msg = 'Pen is full!';
        return;
      }
      if (!this.spendCoins(ALIEN_ZONE_CONFIG.eggCoinCost)) {
        this.sound.playNotEnough();
        msg = `Need ${formatShort(ALIEN_ZONE_CONFIG.eggCoinCost)} Coins`;
        return;
      }
      const pDef = ALIEN_ZONE.pets[Math.floor(Math.random() * ALIEN_ZONE.pets.length)];
      this.save.hatchingEggs.push({
        uid: generateUid('egg'),
        zoneId: ALIEN_ZONE.id,
        rarity: pDef.rarity,
        size: Math.random() < 0.25 ? 'huge' : 'normal',
        mutation: Math.random() < 0.35 ? 'galaxy' : 'none',
        petId: pDef.id,
        state: 'hatching',
        hatchTotalSec: 25,
        hatchRemainingSec: 25,
        slotIndex: this.save.hatchingEggs.length,
        createdAt: Date.now(),
      });
      this.rebuildHatchingMeshes();
      this.sound.playPurchase();
      msg = `Bought Alien Egg (${pDef.name})!`;
    }, 'alien_egg');
    return msg;
  }

  public buyGalaxyPotion(): string {
    let msg = '';
    this.runTx(() => {
      if (!this.save.alienShipRepaired) {
        this.sound.playNotEnough();
        msg = 'Repair the Alien Ship first!';
        return;
      }
      const target = this.save.pets.find((p) => p.state === 'pen' && !p.locked && p.mutation !== 'galaxy');
      if (!target) {
        msg = 'Need an unlocked pet in Pen';
        return;
      }
      if (!this.spendCoins(ALIEN_ZONE_CONFIG.galaxyPotionCostCoins)) {
        this.sound.playNotEnough();
        msg = `Need ${formatShort(ALIEN_ZONE_CONFIG.galaxyPotionCostCoins)} Coins`;
        return;
      }
      if (Math.random() * 100 < ALIEN_ZONE_CONFIG.galaxyPotionChance) {
        target.mutation = 'galaxy';
        target.incomePerSec = computePetIncome(target, this.save.rebirths);
        this.rebuildPenPetVisuals();
        this.sound.playHatch(6);
        msg = 'Success! Pet mutated into Galaxy!';
      } else {
        this.sound.playNotEnough();
        msg = 'Galaxy Potion fizzled!';
      }
    }, 'alien_pot');
    return msg;
  }

  public executeBotTrade(playerPetUid: string, rivalId: string, rivalPetId: string): string {
    let msg = '';
    this.runTx(() => {
      const idx = this.save.pets.findIndex((p) => p.uid === playerPetUid && p.state === 'pen' && !p.locked);
      if (idx === -1) {
        msg = 'Select an unlocked pet from your Pen';
        return;
      }
      const bot = RIVALS.find((r) => r.id === rivalId);
      const def = PET_BY_ID[rivalPetId];
      if (!bot || !def) {
        msg = 'Invalid trade selection';
        return;
      }
      const [removed] = this.save.pets.splice(idx, 1);
      removed.state = 'trading';
      const newPet: OwnedPet = {
        uid: generateUid('pet'),
        petId: def.id,
        zoneId: def.zoneId,
        rarity: def.rarity,
        size: 'normal',
        mutation: Math.random() < 0.2 ? 'silver' : 'none',
        state: 'pen',
        locked: false,
        favorite: false,
        incomePerSec: 0,
        sellPrice: def.sellPrice,
        acquiredAt: Date.now(),
      };
      newPet.incomePerSec = computePetIncome(newPet, this.save.rebirths);
      this.save.pets.push(newPet);
      if (!this.save.discoveredPets.includes(def.id)) {
        this.save.discoveredPets.push(def.id);
      }
      this.rebuildPenPetVisuals();
      this.sound.playHatch(3);
      msg = `Traded with ${bot.name} for ${def.name}!`;
    }, `trade:${playerPetUid}:${rivalId}`);
    return msg;
  }

  public claimPlaytimeGift(minutes: number): void {
    this.runTx(() => {
      if (this.save.claimedPlaytimeGifts.includes(minutes)) return;
      if (this.save.playtimeSec < minutes * 60) return;
      const gift = PLAYTIME_GIFTS.find((g) => g.minutes === minutes);
      if (!gift) return;
      this.save.claimedPlaytimeGifts.push(minutes);
      this.save.coins = safeNum(this.save.coins + gift.coins);
      this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + gift.coins);
      this.save.speedStat = safeNum(this.save.speedStat + gift.speed);
      this.sound.playPurchase();
    }, `playgift:${minutes}`);
  }

  public spinDailyWheel(): string {
    let msg = '';
    this.runTx(() => {
      const now = Date.now();
      if (this.save.lastSpinTime > 0 && now - this.save.lastSpinTime < 20 * 3600 * 1000) {
        msg = 'Daily spin already used today';
        return;
      }
      const r = Math.random() * 100;
      let acc = 0;
      let picked = SPIN_REWARDS[0];
      for (const item of SPIN_REWARDS) {
        acc += item.chance;
        if (r < acc) {
          picked = item;
          break;
        }
      }
      this.save.lastSpinTime = now;
      if (picked.kind === 'coins') {
        this.save.coins = safeNum(this.save.coins + picked.amount);
        this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + picked.amount);
      } else if (picked.kind === 'speed') this.save.speedStat = safeNum(this.save.speedStat + picked.amount);
      else if (picked.kind === 'boost_income') this.boostIncomeSec += picked.amount;
      else if (picked.kind === 'boost_speed') this.boostSpeedSec += picked.amount;
      this.sound.playHatch(3);
      msg = `You spun: ${picked.label}!`;
    }, 'spin_wheel');
    return msg;
  }

  public claimQuest(id: string): void {
    this.runTx(() => {
      const q = this.save.quests.find((item) => item.id === id);
      const tpl = DAILY_QUEST_TEMPLATES.find((t) => t.id === id);
      if (!q || !tpl || q.claimed || q.progress < q.target) return;
      q.claimed = true;
      this.save.coins = safeNum(this.save.coins + tpl.rewardCoins);
      this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + tpl.rewardCoins);
      this.save.speedStat = safeNum(this.save.speedStat + tpl.rewardSpeed);
      this.sound.playPurchase();
    }, `quest:${id}`);
  }

  public redeemCode(raw: string): string {
    const code = raw.trim().toUpperCase();
    let msg = '';
    this.runTx(() => {
      if (!code || !REDEEM_CODES[code]) {
        msg = 'Invalid code';
        return;
      }
      if (this.save.usedCodes.includes(code)) {
        msg = 'Code already redeemed';
        return;
      }
      const reward = REDEEM_CODES[code];
      this.save.usedCodes.push(code);
      if (reward.coins) {
        this.save.coins = safeNum(this.save.coins + reward.coins);
        this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + reward.coins);
      }
      if (reward.speed) this.save.speedStat = safeNum(this.save.speedStat + reward.speed);
      this.sound.playPurchase();
      msg = `Redeemed: ${reward.label}!`;
    }, `code:${code}`);
    return msg;
  }

  public updateCustomise(partial: Partial<SaveData['customise']>): void {
    this.runTx(() => {
      this.save.customise = { ...this.save.customise, ...partial };
    });
  }

  public resetAllProgress(): void {
    this.save = clearSave();
    this.carriedEgg = null;
    if (this.carriedMesh) {
      this.playerRig.eggAnchor.remove(this.carriedMesh);
      this.disposeMeshTree(this.carriedMesh);
      this.carriedMesh = null;
    }
    this.returnToBase();
    this.rebuildPenPetVisuals();
    this.rebuildHatchingMeshes();
    this.syncPlayerAppearance();
    this.pushAnnouncement('Progress reset!', '#38bdf8');
    this.emitSnapshot();
  }

  public applyCloudSave(raw: unknown): boolean {
    const clean = sanitizeSave(raw);
    if (!clean) return false;
    this.save = clean;
    this.carriedEgg = null;
    if (this.carriedMesh) {
      this.playerRig.eggAnchor.remove(this.carriedMesh);
      this.disposeMeshTree(this.carriedMesh);
      this.carriedMesh = null;
    }
    writeSave(this.save);
    this.rebuildPenPetVisuals();
    this.rebuildHatchingMeshes();
    this.syncPlayerAppearance();
    this.pushAnnouncement('Cloud save loaded!', '#38bdf8');
    this.emitSnapshot();
    return true;
  }

  private getNextGoal(): { text: string; textBn: string; progress: number } {
    if (this.save.stats.eggsStolen === 0) {
      return { text: 'Steal an egg from Meadow', textBn: 'সবুজ মাঠ থেকে ডিম চুরি করুন', progress: 0 };
    }
    if (this.save.hatchingEggs.length > 0 && this.save.pets.length === 0) {
      const e = this.save.hatchingEggs[0];
      return {
        text: `Wait for your first egg (${Math.ceil(e.hatchRemainingSec)}s)`,
        textBn: `প্রথম ডিম ফুটতে বাকি (${Math.ceil(e.hatchRemainingSec)}s)`,
        progress: Math.max(0, 1 - e.hatchRemainingSec / Math.max(1, e.hatchTotalSec)),
      };
    }
    if (this.save.ownedTrails.length <= 1) {
      return {
        text: 'Buy Grey Trail (100 coins)',
        textBn: 'গ্রে ট্রেইল কিনুন (100 কয়েন)',
        progress: Math.min(1, this.save.coins / 100),
      };
    }
    const req = getRebirthRequirement(this.save.rebirths);
    if (this.save.speedStat < 500) {
      return {
        text: 'Train to 500 Speed for Mirror Lake',
        textBn: 'আয়না হ্রদের জন্য 500 গতি করুন',
        progress: Math.min(1, this.save.speedStat / 500),
      };
    }
    return {
      text: `Next Rebirth: ${formatShort(req.coins)} coins`,
      textBn: `পরবর্তী রিবর্থ: ${formatShort(req.coins)} কয়েন`,
      progress: Math.min(1, this.save.coins / req.coins),
    };
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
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

  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.fpsFrames++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.6) {
      this.fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    this.step(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private step(dt: number): void {
    this.elapsed += dt;
    if (!this.paused) {
      this.updateTimers(dt);
      this.updateWeatherAndSkyStorm(dt);
      this.updatePlayer(dt);
      this.updateGuardians(dt);
      this.updateRivals(dt);
      this.updateDroppedEggs(dt);
      this.updatePenPets(dt);
      this.updateParticles(dt);
    }
    this.updateAtmosphereAndCamera(dt);

    // Animate glowing spinning eggs in nests
    for (let ni = 0; ni < this.nests.length; ni++) {
      const n = this.nests[ni];
      if (n.eggMesh && Math.abs(n.z - this.playerZ) < 130) {
        n.eggMesh.rotation.y += dt * 1.1;
        n.eggMesh.position.y = 0.52 + Math.sin(this.elapsed * 2.9 + ni * 0.8) * 0.08;
        const halo = n.eggMesh.userData.halo as THREE.Mesh | undefined;
        if (halo) {
          const pulse = 0.92 + Math.sin(this.elapsed * 4 + ni) * 0.14;
          halo.scale.set(pulse, pulse, 1);
        }
        if (n.eggMesh.userData.isRainbow && n.eggMesh.userData.eggMat) {
          const mat = n.eggMesh.userData.eggMat as THREE.MeshStandardMaterial;
          mat.color.setHSL((this.elapsed * 0.5) % 1, 0.85, 0.6);
        }
      }
    }
    for (const [uid, mesh] of this.hatchingMeshes.entries()) {
      const egg = this.save.hatchingEggs.find((e) => e.uid === uid);
      if (!egg) continue;
      if (egg.hatchRemainingSec < 4) {
        mesh.rotation.z = Math.sin(this.elapsed * 22) * 0.22;
      } else {
        mesh.rotation.z = Math.sin(this.elapsed * 3) * 0.05;
      }
    }

    this.snapshotAccum += dt;
    if (this.snapshotAccum >= 0.14) {
      this.snapshotAccum = 0;
      this.emitSnapshot();
    }
  }

  private updateTimers(dt: number): void {
    if (this.started) {
      this.save.playtimeSec += dt;
    }
    if (this.save.protectionRemainingSec > 0) {
      this.save.protectionRemainingSec = Math.max(0, this.save.protectionRemainingSec - dt);
    }
    if (this.shieldActiveSec > 0) {
      this.shieldActiveSec = Math.max(0, this.shieldActiveSec - dt);
      this.shieldDome.visible = this.shieldActiveSec > 0;
    }
    if (this.shieldCooldownSec > 0) {
      this.shieldCooldownSec = Math.max(0, this.shieldCooldownSec - dt);
    }
    if (this.boostIncomeSec > 0) this.boostIncomeSec = Math.max(0, this.boostIncomeSec - dt);
    if (this.boostSpeedSec > 0) this.boostSpeedSec = Math.max(0, this.boostSpeedSec - dt);
    if (this.invisibilitySec > 0) this.invisibilitySec = Math.max(0, this.invisibilitySec - dt);
    if (this.speedCoilSec > 0) this.speedCoilSec = Math.max(0, this.speedCoilSec - dt);
    if (this.jumpBootsSec > 0) this.jumpBootsSec = Math.max(0, this.jumpBootsSec - dt);

    for (const k of Object.keys(this.gearCooldowns)) {
      this.gearCooldowns[k] = Math.max(0, this.gearCooldowns[k] - dt);
    }

    // Coin popups decay
    for (let i = this.coinPopups.length - 1; i >= 0; i--) {
      this.coinPopups[i].life -= dt * 1.1;
      this.coinPopups[i].y -= dt * 9;
      if (this.coinPopups[i].life <= 0) this.coinPopups.splice(i, 1);
    }

    // Auto Money: add all pet income directly into coins every second
    this.coinAccum += dt;
    if (this.coinAccum >= 1) {
      this.coinAccum -= 1;
      const income = Math.round(computeTotalIncomePerSec(this.save) * (this.boostIncomeSec > 0 ? 2 : 1));
      if (income > 0) {
        this.save.coins = safeNum(this.save.coins + income);
        this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + income);
        this.save.pendingCoins = 0;
        this.progressQuest('collect_1', 1);
        if (this.started && this.coinPopups.length < 5) {
          this.pushCoinPopup(`+${formatShort(income)}`, '#fde047');
        }
      }
    }

    // Advance hatching timers + egg cracking SFX when nearly hatched
    if (this.crackAudioCooldown > 0) this.crackAudioCooldown -= dt;
    const hatchSpeedMult = 1 + this.save.baseUpgrades.hatchSpeedLevel * 0.15;
    for (let i = this.save.hatchingEggs.length - 1; i >= 0; i--) {
      const egg = this.save.hatchingEggs[i];
      egg.hatchRemainingSec -= dt * hatchSpeedMult;
      if (egg.hatchRemainingSec > 0 && egg.hatchRemainingSec < 3.5 && this.crackAudioCooldown <= 0) {
        const dist = Math.hypot(this.playerX - HUB_BASE_X, this.playerZ - HUB_BASE_Z);
        this.sound.playEggCrack(dist);
        this.crackAudioCooldown = 0.95;
      }
      if (this.started && egg.hatchRemainingSec <= 0 && !this.hatchReveal) {
        this.save.hatchingEggs.splice(i, 1);
        this.completeHatch(egg);
        break;
      }
    }

    // Nest 5-min day / 20s night refill cycle
    this.nestCycleSec -= dt;
    if (this.nestCycleSec <= 0) {
      if (!this.isNight) {
        this.isNight = true;
        this.nestCycleSec = NEST_CYCLE_NIGHT_SEC;
        this.pushAnnouncement('Nightfall! Nests close for 20s — train your Speed!', '#818cf8');
      } else {
        this.isNight = false;
        this.nestCycleSec = NEST_CYCLE_DAY_SEC;
        this.refillAllNests(false);
      }
    }

    // Rotating mini world event (Lucky Night)
    if (this.worldEvent) {
      this.worldEvent.remainingSec -= dt;
      if (this.worldEvent.remainingSec <= 0) {
        this.worldEvent = null;
        this.worldEventCooldown = 140;
      }
    } else {
      this.worldEventCooldown -= dt;
      if (this.worldEventCooldown <= 0 && !this.skyStormActive) {
        this.worldEvent = { name: 'Lucky Night', remainingSec: 45 };
        this.pushAnnouncement('Lucky Night started! 3x natural mutation chance!', '#a855f7');
      }
    }

    // Auto-save every 30s
    this.autoSaveAccum += dt;
    if (this.autoSaveAccum >= 30) {
      this.autoSaveAccum = 0;
      writeSave(this.save);
    }

    // Trap expiry
    for (let i = this.traps.length - 1; i >= 0; i--) {
      this.traps[i].lifeSec -= dt;
      if (this.traps[i].lifeSec <= 0) {
        this.scene.remove(this.traps[i].mesh);
        this.disposeMeshTree(this.traps[i].mesh);
        this.traps.splice(i, 1);
      }
    }
  }

  private updatePlayer(dt: number): void {
    if (this.knockedDownSec > 0) {
      this.knockedDownSec = Math.max(0, this.knockedDownSec - dt);
      this.playerVy -= 28 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.isGrounded = true;
      }
      this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.body.rotation.z = THREE.MathUtils.lerp(this.playerRig.body.rotation.z, Math.PI * 0.48, dt * 10);
      this.playerRig.body.position.y = 0.25;
      return;
    } else {
      this.playerRig.body.rotation.z = THREE.MathUtils.damp(this.playerRig.body.rotation.z, 0, 12, dt);
      this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, 0, 12, dt);
    }

    // Read input relative to camera yaw
    let ix = this.joyX;
    let iy = this.joyY;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) iy += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) iy -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;

    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    const forwardX = -Math.sin(this.camYaw);
    const forwardZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    const dirX = forwardX * iy + rightX * ix;
    const dirZ = forwardZ * iy + rightZ * ix;

    let moveSpeed = computeMovementSpeed(this.save.speedStat);
    moveSpeed *= 1 + getTrailMoveBonus(this.save.trailId);
    if (this.speedCoilSec > 0) moveSpeed *= 1.45;
    if (this.isMounted && this.save.mountId) {
      const m = MOUNTS.find((item) => item.id === this.save.mountId);
      if (m) moveSpeed *= 1 + m.speedBonus;
    }
    if (this.carriedEgg) {
      const slow = SIZE_BY_ID[this.carriedEgg.size]?.weightSlow ?? 0.08;
      const carryReduction = Math.min(0.7, this.save.baseUpgrades.carryStrengthLevel * 0.1);
      moveSpeed *= Math.max(0.58, 1 - slow * (1 - carryReduction));
    }

    // Zone hazards
    const zone = getZoneAtZ(this.playerZ);
    let accel = 18;
    let grav = 28;
    if (zone) {
      if (zone.hazard === 'mud' || zone.hazard === 'water' || zone.hazard === 'sand') {
        moveSpeed *= 0.88;
      } else if (zone.hazard === 'ice') {
        accel = 3.8;
      } else if (zone.hazard === 'wind') {
        this.playerVx += Math.sin(this.elapsed * 0.9) * 3.5 * dt;
      } else if (zone.hazard === 'lowgrav') {
        grav = 14.5;
      } else if (zone.hazard === 'lava' && Math.abs(this.playerX) < 5.5 && this.isGrounded) {
        this.playerVy = 6.2;
        this.isGrounded = false;
      }
    }

    if (this.started && len > 0.05) {
      this.playerVx = THREE.MathUtils.damp(this.playerVx, dirX * moveSpeed, accel, dt);
      this.playerVz = THREE.MathUtils.damp(this.playerVz, dirZ * moveSpeed, accel, dt);
      const targetYaw = Math.atan2(dirX, dirZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 12);
    } else {
      this.playerVx = THREE.MathUtils.damp(this.playerVx, 0, accel, dt);
      this.playerVz = THREE.MathUtils.damp(this.playerVz, 0, accel, dt);
    }

    this.playerX += this.playerVx * dt;
    this.playerZ += this.playerVz * dt;
    // Keep within natural outdoor route bounds
    this.playerX = THREE.MathUtils.clamp(this.playerX, -38, 42);
    this.playerZ = THREE.MathUtils.clamp(this.playerZ, -565, 32);

    // Vertical physics + jumpable Cloud Platforms + coyote time
    if (this.isGrounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    const prevY = this.playerY;
    this.playerVy -= grav * dt;
    this.playerY += this.playerVy * dt;

    let landedOnSurface = false;
    // Check top-surface collision on floating cloud platforms when descending
    if (this.playerVy <= 0) {
      for (const cp of this.cloudPlatforms) {
        const dx = this.playerX - cp.x;
        const dz = this.playerZ - cp.z;
        if (Math.abs(dx) <= cp.rx * 0.92 && Math.abs(dz) <= cp.rz * 0.92) {
          if (prevY >= cp.y - 0.35 && this.playerY <= cp.y) {
            this.playerY = cp.y;
            this.playerVy = 0;
            this.isGrounded = true;
            landedOnSurface = true;
            break;
          }
        }
      }
    }

    if (!landedOnSurface && this.playerY <= 0) {
      this.playerY = 0;
      this.playerVy = 0;
      this.isGrounded = true;
      landedOnSurface = true;
    }

    if (landedOnSurface && !this.wasGrounded) {
      // Landing squash + dust puff
      this.squashX = 1.28;
      this.squashY = 0.72;
      this.spawnBurst(this.playerX, this.playerY + 0.14, this.playerZ, '#f8fafc', 8);
    }
    if (!landedOnSurface) {
      this.isGrounded = false;
    }
    this.wasGrounded = this.isGrounded;

    // Collect & respawn floating bonus coins above the sky cloud course
    for (let ci = 0; ci < this.cloudCoins.length; ci++) {
      const cc = this.cloudCoins[ci];
      if (cc.respawnSec > 0) {
        cc.respawnSec = Math.max(0, cc.respawnSec - dt);
        cc.mesh.visible = cc.respawnSec <= 0;
        continue;
      }
      cc.mesh.visible = true;
      cc.mesh.rotation.y += dt * 2.8;
      cc.mesh.position.y = cc.y + Math.sin(this.elapsed * 3.5 + ci) * 0.22;
      if (
        Math.hypot(this.playerX - cc.x, this.playerZ - cc.z) < 1.85 &&
        Math.abs(this.playerY + 1.0 - cc.y) < 1.9
      ) {
        cc.respawnSec = 18;
        cc.mesh.visible = false;
        const coinBonus = Math.max(50, Math.round(computeTotalIncomePerSec(this.save) * 4 + (ci + 1) * 35));
        const spdBonus = (ci + 1) * 6;
        this.save.coins = safeNum(this.save.coins + coinBonus);
        this.save.totalCoinsEarned = safeNum(this.save.totalCoinsEarned + coinBonus);
        this.save.speedStat = safeNum(this.save.speedStat + spdBonus);
        this.sound.playCoin();
        this.spawnBurst(cc.x, cc.y, cc.z, '#fde047', 10);
        this.pushCoinPopup(`+${formatShort(coinBonus)}`, '#fde047');
      }
    }

    // Smoothly relax squash & stretch back to normal
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    this.playerRig.body.scale.set(this.squashX, this.squashY, this.squashX);

    // Treadmill stepping (+1 step every 1 second while standing on it)
    const onTM = Math.abs(this.playerX - TREADMILL_X) < 1.8 && Math.abs(this.playerZ - TREADMILL_Z) < 2.6;
    this.isOnTreadmill = onTM;
    const tmTierIdx = Math.max(0, TREADMILLS.findIndex((t) => t.id === this.save.treadmillId));
    this.treadmillBeltTex.offset.y -= dt * (1.4 + tmTierIdx * 0.45);
    if (onTM && this.started) {
      this.treadmillStepTimer += dt;
      if (this.treadmillStepTimer >= 1.0) {
        this.treadmillStepTimer -= 1.0;
        const tm = TREADMILLS.find((t) => t.id === this.save.treadmillId) ?? TREADMILLS[0];
        const tr = TRAILS.find((t) => t.id === this.save.trailId) ?? TRAILS[0];
        const gain = Math.round(tm.speedPerStep * tr.multiplier * (this.boostSpeedSec > 0 ? 2 : 1));
        this.save.speedStat = safeNum(this.save.speedStat + gain);
        this.save.stats.treadmillSteps += 1;
        this.progressQuest('train_20', 1);
        this.sound.playStep();
        this.pushCoinPopup(`+${formatShort(gain)} SPD`, '#38bdf8');
      }
    } else {
      this.treadmillStepTimer = 0;
    }

    // Smooth run cycle: leaning forward, swinging arms, faster steps, footstep dust & colored trail
    const horizSpd = Math.hypot(this.playerVx, this.playerVz);
    const runRatio = Math.min(1, horizSpd / 22);
    if (!this.isGrounded) {
      // Distinct mid-air Jump pose (arms raised, legs staggered like animations.png)
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, -2.55, 16, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, -2.55, 16, dt);
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0.55, 16, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, -0.35, 16, dt);
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, -0.06, 10, dt);
      this.playerRig.body.rotation.z = THREE.MathUtils.damp(this.playerRig.body.rotation.z, 0, 10, dt);
    } else if (horizSpd > 0.6 || onTM) {
      this.walkAnimPhase += dt * (onTM ? 13 : 7 + Math.min(15, horizSpd * 0.82));
      const swingAmp = 0.65 + runRatio * 0.45;
      const swing = Math.sin(this.walkAnimPhase) * swingAmp;
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = this.carriedEgg ? -2.85 + Math.sin(this.walkAnimPhase) * 0.08 : -swing * 0.95;
      this.playerRig.rightArm.rotation.x = this.carriedEgg ? -2.85 - Math.sin(this.walkAnimPhase) * 0.08 : swing * 0.95;
      this.playerRig.body.position.y = Math.abs(Math.sin(this.walkAnimPhase)) * (0.12 + runRatio * 0.08);
      // Forward sprint lean + subtle side sway
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0.1 + runRatio * 0.24, 10, dt);
      this.playerRig.body.rotation.z = Math.sin(this.walkAnimPhase) * (0.04 + runRatio * 0.03);

      if (this.started && this.isGrounded && !onTM) {
        this.footstepAccum += dt;
        const stepGap = Math.max(0.18, 0.4 - Math.min(0.2, horizSpd * 0.01));
        if (this.footstepAccum >= stepGap) {
          this.footstepAccum = 0;
          this.sound.playFootstep(this.getSurfaceSound(zone?.id ?? 0));
          // Small soft footstep dust puff behind player
          this.spawnBurst(
            this.playerX - Math.sin(this.playerYaw) * 0.45,
            0.1,
            this.playerZ - Math.cos(this.playerYaw) * 0.45,
            '#f1f5f9',
            runRatio > 0.55 ? 3 : 2,
            0.18
          );
        }
        // Colored trail sparkles matching equipped trail
        if (this.save.trailId && this.save.trailId !== 'none') {
          this.trailDotAccum += dt;
          if (this.trailDotAccum >= Math.max(0.06, 0.14 - runRatio * 0.07)) {
            this.trailDotAccum = 0;
            const tr = TRAILS.find((t) => t.id === this.save.trailId);
            if (tr) {
              this.spawnBurst(
                this.playerX - Math.sin(this.playerYaw) * 0.75 + (Math.random() - 0.5) * 0.4,
                0.55 + Math.random() * 0.4,
                this.playerZ - Math.cos(this.playerYaw) * 0.75 + (Math.random() - 0.5) * 0.4,
                tr.color,
                1,
                0.2
              );
            }
          }
        }
      }
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, this.carriedEgg ? -2.85 : 0, 12, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, this.carriedEgg ? -2.85 : 0, 12, dt);
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0, 10, dt);
      this.playerRig.body.rotation.z = THREE.MathUtils.damp(this.playerRig.body.rotation.z, 0, 10, dt);
      this.playerRig.body.position.y = Math.sin(this.elapsed * 3) * 0.04;
    }

    // Heavy egg wobble overhead (scales with egg weight & running speed)
    if (this.carriedMesh) {
      const weight = SIZE_BY_ID[this.carriedEgg?.size ?? 'normal']?.weightSlow ?? 0.08;
      const wobAmp = 0.08 + weight * 0.45 + runRatio * 0.06;
      this.carriedMesh.rotation.z = Math.sin(this.elapsed * (6.2 + runRatio * 4)) * wobAmp;
      this.carriedMesh.rotation.x = Math.cos(this.elapsed * (4.5 + runRatio * 2)) * (wobAmp * 0.45);
    }

    // Invisibility opacity
    this.playerRig.group.visible = this.invisibilitySec <= 0 || Math.floor(this.elapsed * 12) % 2 === 0;
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerYaw;

    // Auto-place egg if player runs right into their base pen!
    if (
      this.carriedEgg &&
      Math.abs(this.playerX - HUB_BASE_X) < 5.0 &&
      Math.abs(this.playerZ - HUB_BASE_Z) < 6.0
    ) {
      this.placeCarriedEggInBase();
    }

    // Update ground arrows pointing to nearest egg nest (yellow) or back to Base (green)
    this.updateGoalArrows();

    // Build context prompt near interactive objects
    this.updateContextPrompt();
  }

  private updateGoalArrows(): void {
    if (!this.started || this.goalArrowMeshes.length === 0) {
      for (const m of this.goalArrowMeshes) m.visible = false;
      return;
    }
    let tx = HUB_BASE_X;
    let tz = HUB_BASE_Z;
    let hasTarget = false;
    if (this.carriedEgg) {
      hasTarget = true;
      this.goalArrowMat.color.set('#4ade80');
      this.goalArrowMat.emissive.set('#16a34a');
    } else if (!this.isNight) {
      let bestDist = Infinity;
      for (const n of this.nests) {
        if (!n.egg) continue;
        const d = Math.hypot(n.x - this.playerX, n.z - this.playerZ);
        if (d < bestDist) {
          bestDist = d;
          tx = n.x;
          tz = n.z;
          hasTarget = true;
        }
      }
      this.goalArrowMat.color.set('#fde047');
      this.goalArrowMat.emissive.set('#f59e0b');
    }
    const dx = tx - this.playerX;
    const dz = tz - this.playerZ;
    const dist = Math.hypot(dx, dz);
    if (!hasTarget || dist < 4.5) {
      for (const m of this.goalArrowMeshes) m.visible = false;
      return;
    }
    const ux = dx / dist;
    const uz = dz / dist;
    const yaw = Math.atan2(ux, uz);
    const maxReach = Math.min(dist - 1.8, 12.5);
    const slide = (this.elapsed * 3.2) % 2.2;
    for (let i = 0; i < this.goalArrowMeshes.length; i++) {
      const m = this.goalArrowMeshes[i];
      const stepDist = 2.0 + i * 2.2 + slide;
      if (stepDist > maxReach) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(this.playerX + ux * stepDist, 0.14, this.playerZ + uz * stepDist);
      m.rotation.y = yaw;
      const pulse = 0.85 + Math.sin(this.elapsed * 6 - i * 0.9) * 0.18;
      m.scale.set(pulse, 1, pulse);
    }
  }

  private updateContextPrompt(): void {
    // Dropped eggs nearby
    if (!this.carriedEgg) {
      for (const d of this.droppedEggs) {
        if (Math.hypot(d.x - this.playerX, d.z - this.playerZ) < 3.6) {
          this.lastContextPrompt = {
            label: `Grab Dropped ${RARITIES[d.rarity].label}`,
            sublabel: `${Math.ceil(d.lifeSec)}s left`,
            actionId: `drop:${d.uid}`,
            keyHint: 'E',
            color: RARITIES[d.rarity].color,
          };
          return;
        }
      }
      // Zone nests
      if (!this.isNight) {
        for (const n of this.nests) {
          if (n.egg && Math.hypot(n.x - this.playerX, n.z - this.playerZ) < 4.2) {
            const mut = n.egg.mutation !== 'none' ? `${MUTATIONS[n.egg.mutation].label} ` : '';
            this.lastContextPrompt = {
              label: `Grab ${mut}${RARITIES[n.egg.rarity].label} Egg`,
              sublabel: `${SIZE_BY_ID[n.egg.size].label} · ${n.zone.name}`,
              actionId: `nest:${n.id}`,
              keyHint: 'E',
              color: RARITIES[n.egg.rarity].color,
            };
            return;
          }
        }
      }
    } else if (Math.abs(this.playerX - HUB_BASE_X) < 7 && Math.abs(this.playerZ - HUB_BASE_Z) < 8) {
      this.lastContextPrompt = {
        label: 'Place Egg in Pen',
        actionId: 'place_egg',
        keyHint: 'E',
        color: '#22c55e',
      };
      return;
    }

    // Hub shop stalls
    for (let i = 0; i < this.stallPositions.length; i++) {
      const s = this.stallPositions[i];
      if (Math.hypot(this.playerX - s.x, this.playerZ - (s.z + 2.1)) < 3.4) {
        this.lastContextPrompt = {
          label: `Open ${s.label}`,
          actionId: `stall:${i}`,
          keyHint: 'E',
          color: s.color,
        };
        return;
      }
    }

    if (this.carriedEgg) {
      this.lastContextPrompt = {
        label: 'Drop Egg',
        actionId: 'drop_carried',
        keyHint: 'E',
        color: '#f97316',
      };
      return;
    }

    this.lastContextPrompt = null;
  }

  private updateGuardians(dt: number): void {
    let anyChasing = false;
    for (const g of this.guardians) {
      if (g.frozenSec > 0) {
        g.frozenSec = Math.max(0, g.frozenSec - dt);
        g.rig.freezeBlock.visible = g.frozenSec > 0;
        continue;
      }
      if (g.trappedSec > 0) {
        g.trappedSec = Math.max(0, g.trappedSec - dt);
        continue;
      }

      // Check bear traps
      for (let i = this.traps.length - 1; i >= 0; i--) {
        if (Math.hypot(this.traps[i].x - g.x, this.traps[i].z - g.z) < 1.8) {
          g.trappedSec = 3.0;
          this.scene.remove(this.traps[i].mesh);
          this.disposeMeshTree(this.traps[i].mesh);
          this.traps.splice(i, 1);
          this.pushAnnouncement(`${g.zone.guardianName} caught in Bear Trap!`, '#38bdf8');
          break;
        }
      }

      if (g.state === 'patrol') {
        g.patrolAngle += dt * 0.55;
        const tx = g.homeX + Math.cos(g.patrolAngle) * 8.5;
        const tz = g.homeZ + Math.sin(g.patrolAngle) * 9.5;
        this.moveGuardianToward(g, tx, tz, g.zone.guardianSpeed * 0.35, dt);
        g.rig.alertMark.visible = false;
        g.rig.eyeGlow.emissiveIntensity = 0;
        // Gentle idle/patrol animation for articulated guardians
        if (g.rig.leftWing && g.rig.rightWing) {
          g.rig.leftWing.rotation.z = -0.1 + Math.sin(this.elapsed * 4.5 + g.zone.id) * 0.08;
          g.rig.rightWing.rotation.z = 0.1 - Math.sin(this.elapsed * 4.5 + g.zone.id) * 0.08;
        }
        if (g.rig.head) {
          g.rig.head.rotation.x = Math.sin(this.elapsed * 5 + g.zone.id) * 0.08;
          g.rig.head.rotation.z = 0;
        }
        if (g.rig.tail) {
          g.rig.tail.rotation.y = Math.sin(this.elapsed * 5.2 + g.zone.id) * 0.16;
        }
        if (g.rig.beakLower) {
          g.rig.beakLower.rotation.x = Math.PI / 2 + 0.06;
        }
        g.rig.body.position.y = Math.abs(Math.sin(this.elapsed * 5.5 + g.zone.id)) * 0.08;
      } else if (g.state === 'alert') {
        g.alertTimer -= dt;
        g.rig.alertMark.visible = true;
        g.rig.alertMark.position.y = 3.38 + Math.abs(Math.sin(this.elapsed * 18)) * 0.32;
        g.rig.eyeGlow.emissiveIntensity = 1.8;
        // Startled alert spread-wings & squawk pose
        if (g.rig.leftWing && g.rig.rightWing) {
          g.rig.leftWing.rotation.z = -0.85;
          g.rig.rightWing.rotation.z = 0.85;
        }
        if (g.rig.head) {
          g.rig.head.rotation.x = -0.25;
        }
        if (g.rig.beakLower) {
          g.rig.beakLower.rotation.x = Math.PI / 2 + 0.42;
        }
        g.rig.body.position.y = Math.abs(Math.sin(this.elapsed * 18)) * 0.25;
        if (g.alertTimer <= 0) {
          g.state = 'chase';
          const dist = Math.hypot(g.x - this.playerX, g.z - this.playerZ);
          this.sound.playRoar(dist, g.zone.guardianArchetype);
        }
      } else if (g.state === 'chase') {
        anyChasing = true;
        // Stop at safe line!
        if (this.playerZ >= HUB_SAFE_LINE_Z || this.invisibilitySec > 0 || !this.carriedEgg) {
          g.state = 'return';
          g.targetType = 'none';
          g.rig.alertMark.visible = false;
          g.rig.eyeGlow.emissiveIntensity = 0;
          continue;
        }
        // Keep guardian inside route corridor
        const targetZ = Math.min(HUB_SAFE_LINE_Z - 1.2, this.playerZ);
        this.moveGuardianToward(g, this.playerX, targetZ, g.zone.guardianSpeed, dt);
        // Furious flapping & forward-leaning chase animation
        if (g.rig.leftWing && g.rig.rightWing) {
          const flap = Math.sin(this.elapsed * 26) * 0.65;
          g.rig.leftWing.rotation.z = -0.55 - flap;
          g.rig.rightWing.rotation.z = 0.55 + flap;
        }
        if (g.rig.head) {
          g.rig.head.rotation.x = 0.26 + Math.sin(this.elapsed * 22) * 0.08;
        }
        if (g.rig.tail) {
          g.rig.tail.rotation.y = Math.sin(this.elapsed * 16) * 0.28;
        }
        if (g.rig.beakLower) {
          g.rig.beakLower.rotation.x = Math.PI / 2 + 0.34 + Math.abs(Math.sin(this.elapsed * 18)) * 0.16;
        }
        g.rig.body.position.y = Math.abs(Math.sin(this.elapsed * 16)) * 0.22;

        const dist = Math.hypot(g.x - this.playerX, g.z - this.playerZ);
        if (dist < 2.2 && this.playerY < 1.8) {
          // Player knocked down! Lose carried egg & trigger attack lunge
          this.knockedDownSec = 1.3;
          this.hitShake = 0.75;
          this.save.stats.timesCaught += 1;
          this.sound.playHit();
          if (this.save.customise.vibration && navigator.vibrate) {
            navigator.vibrate([120, 60, 120]);
          }
          this.dropCarriedEgg(false);
          this.pushAnnouncement(`Caught by ${g.zone.guardianName}! Egg dropped!`, '#ef4444');
          g.attackTimer = 0.48;
          g.state = 'return';
          g.targetType = 'none';
          g.rig.alertMark.visible = false;
          g.rig.eyeGlow.emissiveIntensity = 0;
        }
      } else if (g.state === 'return') {
        const dist = this.moveGuardianToward(g, g.homeX, g.homeZ, g.zone.guardianSpeed * 0.75, dt);
        g.rig.eyeGlow.emissiveIntensity = 0;
        if (g.attackTimer > 0) {
          g.attackTimer = Math.max(0, g.attackTimer - dt);
          // Sharp peck/lunge attack follow-through
          if (g.rig.head) g.rig.head.rotation.x = 0.62;
          if (g.rig.leftWing && g.rig.rightWing) {
            g.rig.leftWing.rotation.z = -1.0;
            g.rig.rightWing.rotation.z = 1.0;
          }
          if (g.rig.beakLower) g.rig.beakLower.rotation.x = Math.PI / 2 + 0.5;
        } else {
          if (g.rig.head) g.rig.head.rotation.x = THREE.MathUtils.damp(g.rig.head.rotation.x, 0, 10, dt);
          if (g.rig.leftWing && g.rig.rightWing) {
            g.rig.leftWing.rotation.z = THREE.MathUtils.damp(g.rig.leftWing.rotation.z, -0.1, 8, dt);
            g.rig.rightWing.rotation.z = THREE.MathUtils.damp(g.rig.rightWing.rotation.z, 0.1, 8, dt);
          }
          if (g.rig.beakLower) g.rig.beakLower.rotation.x = Math.PI / 2 + 0.06;
        }
        g.rig.body.position.y = Math.abs(Math.sin(this.elapsed * 9 + g.zone.id)) * 0.1;
        if (dist < 1.0) g.state = 'patrol';
      }

      g.rig.group.position.set(g.x, 0, g.z);
    }

    const activeZone = getZoneAtZ(this.playerZ) ?? ZONES[0];
    this.sound.setZoneMusic(activeZone.musicBaseHz, anyChasing, activeZone.id);
    this.safeLineMat.emissiveIntensity = anyChasing ? 1.25 : 0.4;
  }

  private moveGuardianToward(g: GuardianEntity, tx: number, tz: number, speed: number, dt: number): number {
    const dx = tx - g.x;
    const dz = tz - g.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.1) {
      g.x += (dx / dist) * speed * dt;
      g.z += (dz / dist) * speed * dt;
      g.rig.group.rotation.y = Math.atan2(dx, dz);
      const swing = Math.sin(this.elapsed * 12) * 0.5;
      g.rig.leftLeg.rotation.x = swing;
      g.rig.rightLeg.rotation.x = -swing;
    }
    return dist;
  }

  private updateRivals(dt: number): void {
    for (const r of this.rivals) {
      if (r.knockedSec > 0) {
        r.knockedSec -= dt;
        r.rig.body.rotation.z = Math.PI * 0.46;
        if (r.knockedSec <= 0) {
          r.rig.body.rotation.z = 0;
          r.state = 'idle';
          r.timer = 1.2;
        }
        continue;
      }

      // Check bear traps on rivals (promises "holds guardians or rivals for 3s")
      for (let i = this.traps.length - 1; i >= 0; i--) {
        if (Math.hypot(this.traps[i].x - r.x, this.traps[i].z - r.z) < 1.6) {
          r.knockedSec = 3.0;
          r.state = 'knocked';
          this.scene.remove(this.traps[i].mesh);
          this.disposeMeshTree(this.traps[i].mesh);
          this.traps.splice(i, 1);
          if (r.carriedEgg) {
            const z = ZONE_BY_ID[r.carriedEgg.zoneId] ?? ZONES[0];
            const mesh = buildEggMesh(z, r.carriedEgg.rarity, r.carriedEgg.size, r.carriedEgg.mutation);
            mesh.position.set(r.x, 0.1, r.z);
            this.scene.add(mesh);
            this.droppedEggs.push({
              uid: generateUid('egg'),
              ...r.carriedEgg,
              x: r.x,
              z: r.z,
              lifeSec: DROPPED_EGG_LIFETIME_SEC,
              originNestId: r.targetNestId ?? `nest_${z.id}_0`,
              mesh,
            });
            r.carriedEgg = null;
            if (r.carriedMesh) {
              r.rig.eggAnchor.remove(r.carriedMesh);
              this.disposeMeshTree(r.carriedMesh);
              r.carriedMesh = null;
            }
          }
          this.pushAnnouncement(`${r.cfg.name} caught in Bear Trap!`, '#38bdf8');
          break;
        }
      }
      if (r.knockedSec > 0) continue;

      if (r.state === 'idle') {
        r.rig.leftLeg.rotation.x = THREE.MathUtils.damp(r.rig.leftLeg.rotation.x, 0, 10, dt);
        r.rig.rightLeg.rotation.x = THREE.MathUtils.damp(r.rig.rightLeg.rotation.x, 0, 10, dt);
        r.timer -= dt;
        if (r.timer <= 0) {
          // Pick a nest from rival's zone range
          const avail = this.nests.filter((n) => n.zone.id <= r.cfg.maxZone && n.egg);
          if (avail.length > 0 && !this.isNight) {
            const pick = avail[Math.floor(Math.random() * avail.length)];
            r.targetNestId = pick.id;
            r.state = 'go_nest';
          } else {
            r.timer = 3;
          }
        }
      } else if (r.state === 'go_nest') {
        const nest = this.nests.find((n) => n.id === r.targetNestId);
        if (!nest || !nest.egg) {
          r.state = 'idle';
          r.timer = 1.5;
          continue;
        }
        const dist = this.moveRivalToward(r, nest.x, nest.z, r.cfg.baseSpeed, dt);
        if (dist < 1.5) {
          r.carriedEgg = { zoneId: nest.zone.id, ...nest.egg };
          nest.egg = null;
          if (nest.eggMesh) {
            nest.mesh.remove(nest.eggMesh);
            nest.eggMesh = null;
          }
          r.carriedMesh = buildEggMesh(nest.zone, r.carriedEgg.rarity, r.carriedEgg.size, r.carriedEgg.mutation);
          r.carriedMesh.scale.multiplyScalar(0.8);
          r.rig.eggAnchor.add(r.carriedMesh);
          r.state = 'carry_home';
          if (Math.random() < 0.35) {
            this.pushAnnouncement(`${r.cfg.name} stole a ${RARITIES[r.carriedEgg.rarity].label} Egg!`, r.cfg.color);
          }
        }
      } else if (r.state === 'carry_home') {
        const dist = this.moveRivalToward(r, r.cfg.baseX, r.cfg.baseZ, r.cfg.baseSpeed * 0.9, dt);
        if (dist < 2.2) {
          if (r.carriedMesh) {
            r.rig.eggAnchor.remove(r.carriedMesh);
            r.carriedMesh = null;
          }
          if (r.carriedEgg && r.petMeshes.length < 4) {
            const pDef = PET_BY_ID[r.carriedEgg.petId];
            if (pDef) {
              const pm = buildPetModel(pDef.color, pDef.accentColor, pDef.archetype, 'normal', r.carriedEgg.mutation);
              pm.position.set(r.cfg.baseX + (Math.random() - 0.5) * 5, 0.16, r.cfg.baseZ + (Math.random() - 0.5) * 6);
              this.scene.add(pm);
              r.petMeshes.push(pm);
            }
          }
          r.carriedEgg = null;
          r.state = 'idle';
          r.timer = 4 + Math.random() * 5;
        }
      }
      r.rig.group.position.set(r.x, 0, r.z);
    }
  }

  private moveRivalToward(r: RivalEntity, tx: number, tz: number, speed: number, dt: number): number {
    const dx = tx - r.x;
    const dz = tz - r.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.1) {
      r.x += (dx / dist) * speed * dt;
      r.z += (dz / dist) * speed * dt;
      r.rig.group.rotation.y = Math.atan2(dx, dz);
      const swing = Math.sin(this.elapsed * 10 + r.cfg.baseX) * 0.6;
      r.rig.leftLeg.rotation.x = swing;
      r.rig.rightLeg.rotation.x = -swing;
    }
    return dist;
  }

  private updateDroppedEggs(dt: number): void {
    for (let i = this.droppedEggs.length - 1; i >= 0; i--) {
      const d = this.droppedEggs[i];
      d.lifeSec -= dt;
      d.mesh.rotation.y += dt * 1.5;
      if (d.lifeSec <= 0) {
        this.scene.remove(d.mesh);
        this.disposeMeshTree(d.mesh);
        this.droppedEggs.splice(i, 1);
        const nest =
          this.nests.find((n) => n.id === d.originNestId && !n.egg) ??
          this.nests.find((n) => n.zone.id === d.zoneId && !n.egg);
        if (nest) {
          nest.egg = { rarity: d.rarity, size: d.size, mutation: d.mutation, petId: d.petId };
          const em = buildEggMesh(nest.zone, d.rarity, d.size, d.mutation);
          em.position.set(0, 0.52, 0);
          const glowColor = d.mutation !== 'none' ? MUTATIONS[d.mutation].color : RARITIES[d.rarity].color;
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.68, 0.06, 6, 20),
            new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.65 })
          );
          halo.rotation.x = Math.PI / 2;
          halo.position.y = -0.34;
          em.add(halo);
          em.userData.halo = halo;
          nest.mesh.add(em);
          nest.eggMesh = em;
        }
      }
    }
  }

  private updatePenPets(dt: number): void {
    for (const pv of this.penPetVisuals) {
      pv.waitSec -= dt;
      const dx = pv.targetX - pv.x;
      const dz = pv.targetZ - pv.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        pv.x += (dx / dist) * 1.8 * dt;
        pv.z += (dz / dist) * 1.8 * dt;
        pv.mesh.rotation.y = Math.atan2(dx, dz);
        pv.mesh.position.y = 0.18 + Math.abs(Math.sin(this.elapsed * 8 + pv.x)) * 0.14;
      } else {
        pv.mesh.position.y = 0.18;
        if (pv.waitSec <= 0) {
          pv.targetX = HUB_BASE_X + (Math.random() - 0.5) * 7.6;
          pv.targetZ = HUB_BASE_Z + (Math.random() - 0.5) * 7.6;
          pv.waitSec = 1.5 + Math.random() * 2.5;
        }
      }
      pv.mesh.position.x = pv.x;
      pv.mesh.position.z = pv.z;
      if (pv.mesh.userData.isRainbow && pv.mesh.userData.bodyMat) {
        (pv.mesh.userData.bodyMat as THREE.MeshStandardMaterial).color.setHSL((this.elapsed * 0.4) % 1, 0.85, 0.62);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(1 - p.life / p.maxLife);
    }
  }

  private getSurfaceSound(zoneId: number): SurfaceSound {
    if (zoneId === 2 || zoneId === 7) return 'water';
    if (zoneId === 3) return 'sand';
    if (zoneId === 5) return 'snow';
    if (zoneId === 6) return 'lava';
    if (zoneId === 8 || zoneId === 10 || zoneId === 13) return 'stone';
    if (zoneId === 9 || zoneId === 11 || zoneId === 12 || zoneId === 14) return 'magic';
    return 'grass';
  }

  private buildWeatherSystem(): void {
    for (let i = 0; i < MAX_WEATHER_PARTICLES; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 60;
      this.weatherPositions[i * 3 + 1] = Math.random() * 26;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    this.weatherMat = new THREE.PointsMaterial({
      color: '#fff5b8',
      size: 0.25,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(this.weatherGeo, this.weatherMat);
    this.weatherPoints.frustumCulled = false;
    this.scene.add(this.weatherPoints);
  }

  private startSkyStorm(): void {
    this.skyStormActive = true;
    this.skyStormTimer = SKY_STORM_CONFIG.durationSec;
    this.lightningTimer = SKY_STORM_CONFIG.lightningMinSec;
    this.worldEvent = { name: 'Sky Storm', remainingSec: SKY_STORM_CONFIG.durationSec };
    this.sound.playThunder();
    this.pushAnnouncement('SKY STORM! Collect falling Storm Crystals & Thunder Eggs!', '#38bdf8');
    // Spawn initial falling crystals
    for (let i = 0; i < SKY_STORM_CONFIG.crystalSpawnCount; i++) {
      this.spawnStormCrystal();
    }
  }

  private spawnStormCrystal(): void {
    if (this.stormCrystals.length >= 10) return;
    const mat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#7dd3fc',
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.6,
    });
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), mat);
    const x = THREE.MathUtils.clamp(this.playerX + (Math.random() - 0.5) * 28, -28, 28);
    const z = THREE.MathUtils.clamp(this.playerZ + (Math.random() - 0.5) * 28, -500, 20);
    const y = 20 + Math.random() * 10;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.stormCrystals.push({
      uid: generateUid('cry'),
      mesh,
      x,
      y,
      z,
      vy: -7.5,
      landed: false,
      lifeSec: 65,
    });
  }

  private updateWeatherAndSkyStorm(dt: number): void {
    const zone = getZoneAtZ(this.playerZ);
    const nextWeather: WeatherType = this.skyStormActive
      ? 'thunderstorm'
      : (ZONE_WEATHER_MAP[zone?.id ?? 0] ?? 'sunny');
    this.currentWeather = nextWeather;

    const preset = WEATHER_PRESETS[nextWeather];
    const isLow = this.save.customise.graphicsQuality === 'low' || this.isSoftwareGl;
    const activeCount = isLow ? preset.countLow : preset.countHigh;
    this.weatherGeo.setDrawRange(0, activeCount);
    this.weatherMat.color.set(preset.particleColor);
    this.weatherMat.size = preset.particleSize;
    this.weatherMat.opacity = nextWeather === 'sunny' ? 0.35 : 0.72;

    const attr = this.weatherGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < activeCount; i++) {
      let x = this.weatherPositions[i * 3];
      let y = this.weatherPositions[i * 3 + 1];
      let z = this.weatherPositions[i * 3 + 2];
      x += preset.driftX * dt;
      y -= preset.fallSpeed * dt;
      if (y < 0.2 || Math.abs(x - this.playerX) > 34 || Math.abs(z - this.playerZ) > 34) {
        x = this.playerX + (Math.random() - 0.5) * 58;
        y = 18 + Math.random() * 12;
        z = this.playerZ + (Math.random() - 0.5) * 58;
      }
      this.weatherPositions[i * 3] = x;
      this.weatherPositions[i * 3 + 1] = y;
      this.weatherPositions[i * 3 + 2] = z;
    }
    attr.needsUpdate = true;

    // Sky Storm cycle (every 30 min for 5 min)
    this.skyStormTimer -= dt;
    if (this.skyStormActive) {
      if (this.worldEvent?.name === 'Sky Storm') {
        this.worldEvent.remainingSec = Math.max(0, Math.ceil(this.skyStormTimer));
      }
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer =
          SKY_STORM_CONFIG.lightningMinSec +
          Math.random() * (SKY_STORM_CONFIG.lightningMaxSec - SKY_STORM_CONFIG.lightningMinSec);
        this.sound.playThunder();
        if (Math.random() < 0.75) this.spawnStormCrystal();
      }
      if (this.skyStormTimer <= 0) {
        this.skyStormActive = false;
        this.skyStormTimer = SKY_STORM_CONFIG.intervalSec;
        if (this.worldEvent?.name === 'Sky Storm') this.worldEvent = null;
        this.pushAnnouncement('Sky Storm ended. Clear skies ahead!', '#4ade80');
      }
    } else if (this.skyStormTimer <= 0) {
      this.startSkyStorm();
    }

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    }

    // Update falling/landed Storm Crystals
    for (let i = this.stormCrystals.length - 1; i >= 0; i--) {
      const c = this.stormCrystals[i];
      c.lifeSec -= dt;
      if (!c.landed) {
        c.y += c.vy * dt;
        if (c.y <= 0.85) {
          c.y = 0.85;
          c.landed = true;
          this.spawnBurst(c.x, 0.9, c.z, '#7dd3fc', 8);
        }
      }
      c.mesh.position.set(c.x, c.y + (c.landed ? Math.sin(this.elapsed * 4 + i) * 0.2 : 0), c.z);
      c.mesh.rotation.y += dt * 2.2;
      c.mesh.rotation.x += dt * 0.8;

      if (c.landed && Math.hypot(c.x - this.playerX, c.z - this.playerZ) < 3.4) {
        this.save.stormCrystals += SKY_STORM_CONFIG.crystalValue;
        this.sound.playCrystal();
        this.pushCoinPopup(`+${SKY_STORM_CONFIG.crystalValue} Crystal`, '#38bdf8');
        this.spawnBurst(c.x, 1.0, c.z, '#38bdf8', 10);
        this.scene.remove(c.mesh);
        this.disposeMeshTree(c.mesh);
        this.stormCrystals.splice(i, 1);
        continue;
      }
      if (c.lifeSec <= 0) {
        this.scene.remove(c.mesh);
        this.disposeMeshTree(c.mesh);
        this.stormCrystals.splice(i, 1);
      }
    }
  }

  private updateAtmosphereAndCamera(dt: number): void {
    // Gently drift soft puffy 3D clouds across the sky
    for (const c of this.skyClouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 78) c.mesh.position.x = -78;
      c.mesh.position.y = c.baseY + Math.sin(this.elapsed * 0.55 + c.phase) * 0.45;
    }

    const zone = getZoneAtZ(this.playerZ);
    const preset = WEATHER_PRESETS[this.currentWeather];
    // Day/night arc smoothly linked to the 5-minute nest reset cycle
    const dayPhase = this.isNight ? 0 : Math.max(0.25, Math.sin((this.nestCycleSec / NEST_CYCLE_DAY_SEC) * Math.PI));
    const targetSun = (this.isNight ? 0.6 : 1.05 + dayPhase * 0.55) * preset.lightMult + this.lightningFlash * 2.4;

    if (this.lightningFlash > 0.3) {
      this.skyColorTarget.set('#dbeafe');
      this.fogColorTarget.set('#93c5fd');
    } else if (this.skyStormActive) {
      this.skyColorTarget.set('#334155');
      this.fogColorTarget.set('#475569');
    } else if (this.isNight) {
      this.skyColorTarget.set('#1e2956');
      this.fogColorTarget.set('#283668');
    } else if (zone) {
      this.skyColorTarget.set(zone.skyColor);
      this.fogColorTarget.set(zone.fogColor);
    } else {
      this.skyColorTarget.set('#69c6fa');
      this.fogColorTarget.set('#a6defd');
    }
    this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, targetSun, 3, dt);
    _colorA.copy(this.scene.background as THREE.Color).lerp(this.skyColorTarget, dt * 2.4);
    (this.scene.background as THREE.Color).copy(_colorA);
    _colorB.copy(this.fog.color).lerp(this.fogColorTarget, dt * 2.4);
    this.fog.color.copy(_colorB);
    // Keep fog gentle so guardians remain readable
    this.fog.near = THREE.MathUtils.damp(this.fog.near, preset.fogNear, 2, dt);
    this.fog.far = THREE.MathUtils.damp(this.fog.far, preset.fogFar, 2, dt);

    // Shadow camera follows player smoothly (sun arc follows 5-min nest cycle)
    const arcX = this.isNight ? -22 : Math.cos((this.nestCycleSec / NEST_CYCLE_DAY_SEC) * Math.PI) * 32;
    this.sunLight.position.set(this.playerX + arcX, 26 + dayPhase * 24, this.playerZ + 20);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ);

    // Third-person follow camera (or scenic orbit before clicking Play)
    if (!this.started) {
      const ang = this.elapsed * 0.22;
      this.camera.position.set(Math.sin(ang) * 18, 9.5, 4 + Math.cos(ang) * 16);
      this.camera.lookAt(0, 2.2, -12);
      return;
    }

    // Gently sway nearby trees in the breeze
    for (const st of this.swayingTrees) {
      if (Math.abs(st.z - this.playerZ) < 120) {
        st.mesh.rotation.z = Math.sin(this.elapsed * 1.45 + st.phase) * st.amp;
      }
    }

    const spd = Math.hypot(this.playerVx, this.playerVz);
    // Slight dynamic camera zoom-out at high speed for exhilarating sprint feel
    const dynDist = this.camDistance + Math.min(4.2, spd * 0.15);
    const horizDist = Math.cos(this.camPitch) * dynDist;
    const vertDist = Math.sin(this.camPitch) * dynDist;
    _v1.set(
      this.playerX + Math.sin(this.camYaw) * horizDist,
      this.playerY + 2.2 + vertDist,
      this.playerZ + Math.cos(this.camYaw) * horizDist
    );
    if (this.hitShake > 0) {
      this.hitShake = Math.max(0, this.hitShake - dt * 2.2);
      _v1.x += (Math.random() - 0.5) * this.hitShake * 1.4;
      _v1.y += (Math.random() - 0.5) * this.hitShake * 1.4;
    }
    this.camera.position.lerp(_v1, 1 - Math.exp(-10 * dt));
    _camTarget.set(this.playerX, this.playerY + 2.1, this.playerZ);
    this.camera.lookAt(_camTarget);

    // Dynamic FOV boost when running fast
    const targetFov = 58 + Math.min(14, spd * 0.42);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    // Distance-cull far zones for 30+ FPS on low-end Android phones
    for (const zg of this.zoneGroups) {
      const distZ = Math.abs((zg.zone.zStart + zg.zone.zEnd) / 2 - this.playerZ);
      zg.group.visible = distZ < 155;
    }
  }

  private emitSnapshot(): void {
    const zone = getZoneAtZ(this.playerZ);
    const chasing = this.guardians.find((g) => g.state === 'chase' || g.state === 'alert');
    const minimapEntities: MinimapEntity[] = [
      { id: 'player', x: this.playerX, z: this.playerZ, color: '#ffffff', kind: 'player' },
      { id: 'base', x: HUB_BASE_X, z: HUB_BASE_Z, color: '#22c55e', kind: 'base' },
    ];
    for (const r of this.rivals) {
      minimapEntities.push({ id: r.cfg.id, x: r.x, z: r.z, color: r.cfg.color, kind: 'rival' });
    }
    for (const g of this.guardians) {
      if (Math.abs(g.z - this.playerZ) < 110) {
        minimapEntities.push({ id: `g_${g.zone.id}`, x: g.x, z: g.z, color: '#ef4444', kind: 'guardian' });
      }
    }

    this.onSnapshot({
      started: this.started,
      coins: this.save.coins,
      incomePerSec: computeTotalIncomePerSec(this.save) * (this.boostIncomeSec > 0 ? 2 : 1),
      pendingCoins: this.save.pendingCoins,
      speedStat: this.save.speedStat,
      moveSpeed: computeMovementSpeed(this.save.speedStat),
      rebirths: this.save.rebirths,
      penLevel: this.save.penLevel,
      penSlots: getPenSlots(this.save.penLevel, this.save.rebirths),
      petCount: this.save.pets.length,
      hatchingCount: this.save.hatchingEggs.length,
      currentZoneId: zone?.id ?? 0,
      currentZoneName: zone?.name ?? 'Spawn Hub',
      currentZoneNameBn: zone?.nameBn ?? 'স্পন হাব',
      requiredSpeed: zone?.requiredSpeed ?? 0,
      isNight: this.isNight,
      nightTimerSec: Math.ceil(this.nestCycleSec),
      carriedEgg: this.carriedEgg
        ? {
            zoneId: this.carriedEgg.zoneId,
            rarity: this.carriedEgg.rarity,
            size: this.carriedEgg.size,
            mutation: this.carriedEgg.mutation,
            weightSlow: SIZE_BY_ID[this.carriedEgg.size]?.weightSlow ?? 0.08,
          }
        : null,
      chasedBy: chasing ? chasing.zone.guardianName : null,
      isOnTreadmill: this.isOnTreadmill,
      isMounted: this.isMounted,
      shieldActiveSec: Math.ceil(this.shieldActiveSec),
      shieldCooldownSec: Math.ceil(this.shieldCooldownSec),
      protectionRemainingSec: Math.ceil(this.save.protectionRemainingSec),
      boostIncomeSec: Math.ceil(this.boostIncomeSec),
      boostSpeedSec: Math.ceil(this.boostSpeedSec),
      worldEvent: this.worldEvent ? { ...this.worldEvent } : null,
      gearCooldowns: { ...this.gearCooldowns },
      activeEffects: {
        invisibilitySec: Math.ceil(this.invisibilitySec),
        speedCoilSec: Math.ceil(this.speedCoilSec),
        jumpBootsSec: Math.ceil(this.jumpBootsSec),
      },
      playerPos: { x: this.playerX, z: this.playerZ },
      minimapEntities,
      contextPrompt: this.lastContextPrompt,
      announcements: [...this.announcements],
      nextGoal: this.getNextGoal(),
      hatchReveal: this.hatchReveal,
      offlineEarnings: this.offlineEarnings,
      saveData: {
        ...this.save,
        pets: [...this.save.pets],
        hatchingEggs: [...this.save.hatchingEggs],
        quests: this.save.quests.map((q) => ({ ...q })),
        customise: { ...this.save.customise },
      },
      coinPopups: this.coinPopups.map((p) => ({ id: p.id, text: p.text, color: p.color, x: p.x, y: p.y })),
      knockedDownSec: this.knockedDownSec,
      fps: this.fps,
      weather: this.currentWeather,
      skyStorm: {
        active: this.skyStormActive,
        remainingSec: this.skyStormActive ? Math.max(0, Math.ceil(this.skyStormTimer)) : 0,
        nextInSec: this.skyStormActive ? 0 : Math.max(0, Math.ceil(this.skyStormTimer)),
      },
      nextDailyClaimSec:
        this.save.lastCalendarClaimTime > 0
          ? Math.max(0, Math.ceil((this.save.lastCalendarClaimTime + 20 * 3600 * 1000 - Date.now()) / 1000))
          : 0,
      speedRatio: Math.min(1, Math.hypot(this.playerVx, this.playerVz) / 22),
      guardDanger: (() => {
        let danger = 0;
        for (const g of this.guardians) {
          const dist = Math.hypot(g.x - this.playerX, g.z - this.playerZ);
          if (g.state === 'chase' || g.state === 'alert') {
            danger = Math.max(danger, Math.max(0, Math.min(1, 1 - (dist - 3) / 25)));
          } else if (this.carriedEgg && dist < 14) {
            danger = Math.max(danger, Math.max(0, (1 - dist / 14) * 0.55));
          }
        }
        return danger;
      })(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    writeSave(this.save);
    this.sound.dispose();
    for (const geo of this.particleGeoCache.values()) geo.dispose();
    this.particleGeoCache.clear();
    for (const mat of this.particleMatCache.values()) mat.dispose();
    this.particleMatCache.clear();
    this.baseSignTex?.dispose();
    this.treadmillBeltTex?.dispose();
    this.treadmillScreenTex?.dispose();
    this.weatherGeo?.dispose();
    this.weatherMat?.dispose();
    this.goalArrowMeshes[0]?.geometry?.dispose();
    this.goalArrowMat?.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
