import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SoundEngine } from './audio';
import { CUTSCENE_SCRIPTS, CutsceneKind, CutsceneLine } from './cutscenes';
import { CHAPTERS } from './levels';
import {
  createBrazierMesh,
  createBriarBarrierMesh,
  createChandelierMesh,
  createCheckpointLantern,
  createChimeBellMesh,
  createCrateMesh,
  createExitDoorMesh,
  createFuseCoreMesh,
  createFuseSocketMesh,
  createGateAssembly,
  createGearWheelMesh,
  createGothicWindow,
  createHideawayMesh,
  createKeyMesh,
  createLeverMesh,
  createMirrorBustMesh,
  createMonster,
  createPipeValveMesh,
  createPressurePlateMesh,
  createPropShardMesh,
  createProtagonist,
  createSteamVentMesh,
  createTablePropMesh,
  createBossClockSetpiece,
  createBossRoomThemeProps,
  createTimeKeeperMesh,
  createTimeStrikeZoneMesh,
  createWallClockMesh,
  createWallSconceMesh,
  GasPuff,
  getRomanClockTexture,
  MonsterRig,
  ProtagonistRig,
  TimeKeeperRig,
} from './models';
import { createMaterialLibrary, MaterialLibrary } from './textures';
import {
  CharacterId,
  GamePhase,
  HideawayDef,
  HudSnapshot,
  InputState,
  MonsterAlertState,
  MonsterVariant,
  PlatformDef,
  SavedProgress,
  TablePropKind,
  TimeKeeperBossDef,
  WorldDef,
} from './types';

interface RuntimePlatform {
  def: PlatformDef;
  mesh: THREE.Object3D;
  curX: number;
  curY: number;
  curZ: number;
  prevX: number;
  prevY: number;
  d: number;
  driveGears?: THREE.Object3D[];
}

interface RuntimeCrate {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  mesh: THREE.Group;
  wheels: THREE.Object3D[];
}

interface RuntimeLever {
  id: string;
  x: number;
  y: number;
  z: number;
  targetId: string;
  label: string;
  activated: boolean;
  timedDuration?: number;
  remainingTime?: number;
  toggleGroup?: string;
  shutoffVentIds?: string[];
  armPivot: THREE.Group;
  cog: THREE.Group;
  indicator: THREE.Mesh;
}

interface RuntimeGate {
  id: string;
  x: number;
  yClosed: number;
  yOpen: number;
  curY: number;
  w: number;
  h: number;
  requiredLevers: string[];
  requiresPlateId?: string;
  requiresPlateIds: string[];
  invertPlate: boolean;
  invertedByLeverId?: string;
  requiresKeyId?: string;
  requiresPuzzleId?: string;
  unlockedByKey: boolean;
  portcullis: THREE.Group;
  pulleyL: THREE.Group;
  pulleyR: THREE.Group;
  chainL: THREE.Mesh;
  chainR: THREE.Mesh;
  counterweight: THREE.Group;
  lockCylinder: THREE.Group | null;
  indicators: THREE.Mesh[];
}

interface RuntimePlate {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  pressed: boolean;
  plateTop: THREE.Group;
  indicator: THREE.Mesh;
}

interface RuntimeSteamVent {
  id: string;
  x: number;
  y: number;
  z: number;
  direction: 'up' | 'left' | 'right';
  length: number;
  period: number;
  activeDuration: number;
  phaseOffset: number;
  shutoffPuzzleId?: string;
  active: boolean;
  puffs: GasPuff[];
  warningSeep: THREE.Mesh;
}

interface RuntimeBrazier {
  id: string;
  puzzleId: string;
  x: number;
  y: number;
  z: number;
  label: string;
  lit: boolean;
  flame: THREE.Group;
  emberCore: THREE.Mesh;
  lightAnchor: LocalLightAnchor;
}

interface RuntimeBriar {
  id: string;
  x: number;
  y: number;
  h: number;
  d: number;
  burned: boolean;
  burning: boolean;
  burnProgress: number;
  solidGroup: THREE.Group;
  burnedGroup: THREE.Group;
  burnFlamesGroup: THREE.Group;
  vineMat: THREE.MeshStandardMaterial;
  burnLightAnchor: LocalLightAnchor;
}

interface RuntimePipeValve {
  id: string;
  puzzleId: string;
  x: number;
  y: number;
  z: number;
  label: string;
  toggles: number[];
  spinAngle: number;
  targetSpin: number;
  wheelPivot: THREE.Group;
  bulbs: THREE.Mesh[];
}

interface RuntimeChimeBell {
  id: string;
  puzzleId: string;
  bellIndex: number;
  x: number;
  y: number;
  z: number;
  label: string;
  swingAngle: number;
  swingVel: number;
  bellPivot: THREE.Group;
}

interface RuntimeMirrorBust {
  id: string;
  puzzleId: string;
  x: number;
  y: number;
  z: number;
  dir: number;
  targetDir: number;
  curAngle: number;
  label: string;
  bustPivot: THREE.Group;
  ring: THREE.Mesh;
  beamCone: THREE.Mesh;
}

interface RuntimeFuseCore {
  id: string;
  puzzleId: string;
  homeX: number;
  homeY: number;
  homeZ: number;
  label: string;
  status: 'world' | 'carried' | 'slotted';
  mesh: THREE.Group;
  lightAnchor: LocalLightAnchor;
}

interface RuntimeFuseSocket {
  id: string;
  puzzleId: string;
  x: number;
  y: number;
  z: number;
  label: string;
  filledCoreId: string | null;
  statusBulb: THREE.Mesh;
  insertedCore: THREE.Group;
  lightAnchor: LocalLightAnchor;
}

interface RuntimeKey {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  collected: boolean;
  mesh: THREE.Group;
  lightAnchor: LocalLightAnchor;
}

interface RuntimeCheckpoint {
  id: string;
  x: number;
  y: number;
  z: number;
  zoneName: string;
  lit: boolean;
  flame: THREE.Group;
  lightAnchor: LocalLightAnchor;
}

interface RuntimeMonster {
  id: string;
  name: string;
  variant: MonsterVariant;
  x: number;
  y: number;
  z: number;
  baseZ: number;
  yaw: number;
  patrolMinX: number;
  patrolMaxX: number;
  patrolDir: number;
  speed: number;
  huntSpeed: number;
  sightRange: number;
  hearingRange: number;
  state: MonsterAlertState;
  stateTimer: number;
  targetX: number;
  targetZ: number;
  walkCycle: number;
  lastStepSign: number;
  baseLanternHex: number;
  alertColorHex: number;
  glowAnchor: LocalLightAnchor;
  rig: MonsterRig;
  actionState: 'NONE' | 'APPROACH_TABLE' | 'REACHING_UNDER' | 'REACHING_TOP' | 'JUMP_CATCH' | 'GIVE_UP';
  reachTimer: number;
  reachDuration: number;
  reachMode: 'UNDER' | 'TOP';
  reachHideaway: HideawayDef | null;
  reachEdgeX: number;
  reachEdgeZ: number;
  reachSwipeX: number;
  reachSwipeZ: number;
  reachGrabbed: boolean;
  reachCooldown: number;
  jumpStartY: number;
  stuckTimer: number;
  giveUpCooldown: number;
  hasYelledThisChase: boolean;
  sawPlayerRecentlyTimer: number;
  sawPlayerEnterTableId: string | null;
  sawPlayerEnterTableTimer: number;
  roamTimer: number;
  roamPauseTimer: number;
  roamZTarget: number;
  noiseLookX: number;
  noiseLookZ: number;
  heardLoudNoiseTimer: number;
  duckAmount: number;
  baseScaleY: number;
  avoidDirZ: number;
  avoidTimer: number;
}

interface RuntimeTableProp {
  kind: TablePropKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  tiltAngle: number;
  tiltTarget: number;
  tiltDirX: number;
  tiltDirZ: number;
  radius: number;
  height: number;
  state: 'standing' | 'tipped' | 'broken';
  falling: boolean;
  fallPeakY: number;
  breakable: boolean;
  shatterKind: 'ceramic' | 'glass';
  group: THREE.Group;
  tiltPivot: THREE.Group;
  flame?: THREE.Group;
  lightAnchor?: LocalLightAnchor;
}

interface RuntimeShard {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  age: number;
  mesh: THREE.Mesh;
}

interface LocalLightAnchor {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
  decay: number;
  active: boolean;
}

interface SolidBox {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
  z1: number;
  z2: number;
  platform?: RuntimePlatform;
  isGate?: boolean;
  noClimb?: boolean;
}

interface CheckpointSnapshot {
  checkpointId: string;
  x: number;
  y: number;
  z: number;
  zoneName: string;
  collectedKeys: string[];
  activatedLevers: string[];
  unlockedGates: string[];
  solvedPuzzles: string[];
  burnedBriars: string[];
  litBraziers: string[];
  pipePuzzleStates: Record<string, boolean[]>;
  bustDirs: Array<{ id: string; dir: number }>;
  filledSockets: Array<{ socketId: string; coreId: string }>;
  carriedFuseId: string | null;
  crates: Array<{ id: string; x: number; y: number; z: number }>;
  tableProps: Array<{
    x: number;
    y: number;
    z: number;
    state: 'standing' | 'tipped' | 'broken';
    tiltAngle: number;
    tiltTarget: number;
    tiltDirX: number;
    tiltDirZ: number;
  }>;
}

const STORAGE_KEY = 'ln4_clockwork_belfry_continuous_v3';

export function loadSavedProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      const rawIdx = typeof parsed.chapterIndex === 'number' ? parsed.chapterIndex : 0;
      const chapterIndex = Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(rawIdx)));
      const rawUnlocked =
        typeof parsed.unlockedChapterIndex === 'number' ? parsed.unlockedChapterIndex : chapterIndex;
      const unlockedChapterIndex = Math.max(
        chapterIndex,
        Math.min(CHAPTERS.length - 1, Math.floor(rawUnlocked))
      );
      const cpId = typeof parsed.checkpointId === 'string' ? parsed.checkpointId : null;
      const unlockedCpSet = new Set<string>();
      if (Array.isArray(parsed.unlockedCheckpointIds)) {
        for (const id of parsed.unlockedCheckpointIds) {
          if (typeof id === 'string') unlockedCpSet.add(id);
        }
      } else {
        // Legacy save migration: unlock checkpoints from prior chapters and up to current checkpoint
        for (let ci = 0; ci < unlockedChapterIndex; ci++) {
          CHAPTERS[ci].checkpoints.forEach((c) => unlockedCpSet.add(c.id));
        }
        const curCh = CHAPTERS[chapterIndex];
        if (curCh) {
          const foundIdx = cpId ? curCh.checkpoints.findIndex((c) => c.id === cpId) : 0;
          const upTo = Math.max(0, foundIdx);
          for (let i = 0; i <= upTo && i < curCh.checkpoints.length; i++) {
            unlockedCpSet.add(curCh.checkpoints[i].id);
          }
        }
      }
      if (CHAPTERS[0]?.checkpoints[0]) {
        unlockedCpSet.add(CHAPTERS[0].checkpoints[0].id);
      }
      const validCharacters: CharacterId[] = ['mote', 'vesper', 'clive', 'ash'];
      const selectedCharacter: CharacterId =
        typeof parsed.selectedCharacter === 'string' &&
        validCharacters.includes(parsed.selectedCharacter as CharacterId)
          ? (parsed.selectedCharacter as CharacterId)
          : 'mote';
      return {
        chapterIndex,
        unlockedChapterIndex,
        checkpointId: cpId,
        unlockedCheckpointIds: Array.from(unlockedCpSet),
        selectedCharacter,
        nomesFoundIds: Array.isArray(parsed.nomesFoundIds) ? parsed.nomesFoundIds : [],
        collectedKeys: Array.isArray(parsed.collectedKeys) ? parsed.collectedKeys : [],
        activatedLevers: Array.isArray(parsed.activatedLevers) ? parsed.activatedLevers : [],
        unlockedGates: Array.isArray(parsed.unlockedGates) ? parsed.unlockedGates : [],
        solvedPuzzles: Array.isArray(parsed.solvedPuzzles) ? parsed.solvedPuzzles : [],
        burnedBriars: Array.isArray(parsed.burnedBriars) ? parsed.burnedBriars : [],
        filledSockets: Array.isArray(parsed.filledSockets) ? parsed.filledSockets : [],
        elapsedSeconds: typeof parsed.elapsedSeconds === 'number' ? parsed.elapsedSeconds : 0,
        totalDeaths: typeof parsed.totalDeaths === 'number' ? parsed.totalDeaths : 0,
        bestTimeSeconds: typeof parsed.bestTimeSeconds === 'number' ? parsed.bestTimeSeconds : null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    chapterIndex: 0,
    unlockedChapterIndex: 0,
    checkpointId: null,
    unlockedCheckpointIds: CHAPTERS[0]?.checkpoints[0] ? [CHAPTERS[0].checkpoints[0].id] : [],
    selectedCharacter: 'mote',
    nomesFoundIds: [],
    collectedKeys: [],
    activatedLevers: [],
    unlockedGates: [],
    solvedPuzzles: [],
    burnedBriars: [],
    filledSockets: [],
    elapsedSeconds: 0,
    totalDeaths: 0,
    bestTimeSeconds: null,
  };
}

export function saveProgress(progress: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

export class NightmareEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private sound = new SoundEngine();

  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private mats!: MaterialLibrary;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;

  private levelGroup = new THREE.Group();
  private dustPoints: THREE.Points | null = null;
  private swingLights: Array<{ group: THREE.Object3D; phase: number }> = [];
  private swingChandeliers: Array<{
    holder: THREE.Group;
    pivotX: number;
    pivotY: number;
    pivotZ: number;
    armLength: number;
    angle: number;
    angVel: number;
    phase: number;
  }> = [];
  private activeChandelier: {
    holder: THREE.Group;
    pivotX: number;
    pivotY: number;
    pivotZ: number;
    armLength: number;
    angle: number;
    angVel: number;
    phase: number;
  } | null = null;
  private chandCooldown = 0;
  private decorClocks: Array<{
    hourHand: THREE.Object3D;
    minuteHand: THREE.Object3D;
    pendulum?: THREE.Object3D;
    speed: number;
    phase: number;
  }> = [];
  private bossClockSetpiece: {
    group: THREE.Group;
    wallHourHand: THREE.Object3D;
    wallMinuteHand: THREE.Object3D;
    floorHourHand: THREE.Object3D;
    floorMinuteHand: THREE.Object3D;
    pendulum: THREE.Group;
    gearL: THREE.Group;
    gearR: THREE.Group;
  } | null = null;
  private bossRoomThemes: Array<{
    group: THREE.Group;
    pendulums: THREE.Object3D[];
    gears: THREE.Object3D[];
  }> = [];
  private clockTickTimer = 0;
  private clockTickAccent = false;
  private wallCogs: Array<{ mesh: THREE.Object3D; speed: number }> = [];
  private wallPendulums: Array<{ mesh: THREE.Object3D; phase: number; amp: number; speed: number }> = [];
  private sconceFlames: Array<{
    flame: THREE.Object3D;
    lightAnchor?: LocalLightAnchor;
    phase: number;
    baseIntensity: number;
  }> = [];
  private localLights: LocalLightAnchor[] = [];
  private pointLightPool: THREE.PointLight[] = [];
  private monsterLanternPool: THREE.PointLight[] = [];
  private keyDir: THREE.DirectionalLight | null = null;
  private fogObj: THREE.FogExp2 | null = null;
  private skyMatRef: THREE.MeshBasicMaterial | null = null;
  private moonMesh: THREE.Mesh | null = null;
  private moonHalo: THREE.Mesh | null = null;
  private readonly _tmpColor = new THREE.Color();
  private readonly _tmpVecA = new THREE.Vector3();
  private readonly _tmpVecB = new THREE.Vector3();
  private frameCounter = 0;
  private lastLightCamX = -9999;
  private activeCutscene: {
    kind: CutsceneKind;
    lines: CutsceneLine[];
    index: number;
    timer: number;
    onDone: () => void;
  } | null = null;
  private lastHudSignature = '';

  private phase: GamePhase = 'TITLE';
  private progress: SavedProgress = loadSavedProgress();
  private selectedCharacter: CharacterId = this.progress.selectedCharacter ?? 'mote';

  // Player 3D state
  private playerRig!: ProtagonistRig;
  private px = 0;
  private py = 0;
  private pz = 0.8;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private yaw = 0;
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private isClimbing = false;
  private activeLadderId: string | null = null;
  private ladderCooldown = 0;
  private climbCycle = 0;
  private lastClimbStepSign = 1;
  private isMantling = false;
  private mantleTimer = 0;
  private mantleDuration = 0.78;
  private mantleStartX = 0;
  private mantleStartY = 0;
  private mantleStartZ = 0;
  private mantleTargetX = 0;
  private mantleTargetY = 0;
  private mantleTargetZ = 0;
  private isCrouching = false;
  private isHidden = false;
  private isPushingCrate = false;
  private pushCrateYaw = 0;
  private wasHidden = false;
  private wasSprinting = false;
  private isWalkingLoud = false;
  private isRunningLoud = false;
  private loudImpactTimer = 0;
  private prevUnderTableId: string | null = null;
  private lighterOn = true;
  private stamina = 100;
  private walkCycle = 0;
  private caughtTimer = 0;
  private caughtDuration = 2.45;
  private deathFade = 0;
  private respawnFadeTimer = 0;
  private grabbingMonster: RuntimeMonster | null = null;
  private grabStartX = 0;
  private grabStartY = 0;
  private grabStartZ = 0;
  private killImpactPlayed = false;

  private currentChapterIndex = 0;
  private get world(): WorldDef {
    return CHAPTERS[this.currentChapterIndex] ?? CHAPTERS[0];
  }

  // Checkpoint & world progress
  private activeCheckpointId = CHAPTERS[0].checkpoints[0].id;
  private checkpointX = CHAPTERS[0].spawn.x;
  private checkpointY = CHAPTERS[0].spawn.y;
  private checkpointZ = CHAPTERS[0].spawn.z;
  private currentZoneName = CHAPTERS[0].checkpoints[0].zoneName;
  private checkpointNotice: string | null = null;
  private checkpointNoticeTimer = 0;
  private checkpointSnapshot: CheckpointSnapshot | null = null;

  private deaths = 0;
  private elapsedSeconds = 0;
  private clock = new THREE.Clock();
  private simTime = 0;
  private hudEmitAccum = 0;

  // Runtime entities
  private platforms: RuntimePlatform[] = [];
  private crates: RuntimeCrate[] = [];
  private levers: RuntimeLever[] = [];
  private gates: RuntimeGate[] = [];
  private plates: RuntimePlate[] = [];
  private steamVents: RuntimeSteamVent[] = [];
  private braziers: RuntimeBrazier[] = [];
  private briars: RuntimeBriar[] = [];
  private pipeValves: RuntimePipeValve[] = [];
  private pipePuzzleStates: Record<string, boolean[]> = {};
  private chimeBells: RuntimeChimeBell[] = [];
  private chimeProgress: Record<string, number> = {};
  private mirrorBusts: RuntimeMirrorBust[] = [];
  private fuseCores: RuntimeFuseCore[] = [];
  private fuseSockets: RuntimeFuseSocket[] = [];
  private carriedFuseId: string | null = null;
  private solvedPuzzles = new Set<string>();
  private keys: RuntimeKey[] = [];
  private checkpoints: RuntimeCheckpoint[] = [];
  private monsters: RuntimeMonster[] = [];
  private boss: {
    def: TimeKeeperBossDef;
    rig: TimeKeeperRig;
    x: number;
    y: number;
    z: number;
    facing: number;
    hp: number;
    maxHp: number;
    melts: number;
    currentRoom: number;
    energy: number;
    maxEnergy: number;
    tiredTimer: number;
    meltTimer: number;
    meltSparkTimer: number;
    vy: number;
    lungeVx: number;
    awaitingNextRoom: boolean;
    thirdWaveDelay: number;
    dropWarningRing: THREE.Mesh;
    dropWarningMat: THREE.MeshBasicMaterial;
    burnJetGroup: THREE.Group;
    gearProjectiles: Array<{
      mesh: THREE.Object3D;
      active: boolean;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
    }>;
    detachedHead: {
      group: THREE.Group;
      active: boolean;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      rx: number;
      rz: number;
    } | null;
    active: boolean;
    defeated: boolean;
    state:
      | 'IDLE'
      | 'DROP_IN'
      | 'STALK'
      | 'WINDUP'
      | 'SLAM'
      | 'SWEEP_WINDUP'
      | 'SWEEP'
      | 'STRIKE_CAST'
      | 'LUNGE_WINDUP'
      | 'LUNGE'
      | 'GEAR_THROW'
      | 'TIRED'
      | 'MELTING'
      | 'STUNNED'
      | 'DEFEATED';
    stateTimer: number;
    attackCooldown: number;
    walkCycle: number;
    shockwaveActive: boolean;
    shockwaveRadius: number;
    secondaryDelay: number;
    secondaryActive: boolean;
    secondaryRadius: number;
    sweepAngle: number;
    lastAttackKind: number;
    comboMode: 'none' | 'double_slam' | 'slam_sweep' | 'quake_bolts' | 'lunge_gears' | 'frenzy';
    strikeZones: Array<{
      group: THREE.Group;
      outerRing: THREE.Mesh;
      innerFill: THREE.Mesh;
      beam: THREE.Mesh;
      outerMat: THREE.MeshBasicMaterial;
      innerMat: THREE.MeshBasicMaterial;
      beamMat: THREE.MeshBasicMaterial;
      active: boolean;
      detonated: boolean;
      timer: number;
      maxTimer: number;
      x: number;
      z: number;
    }>;
    defeatTimer: number;
    hitFlashTimer: number;
    burstDone: boolean;
  } | null = null;
  private tableProps: RuntimeTableProp[] = [];
  private propShards: RuntimeShard[] = [];
  private exitDoor: { group: THREE.Group; doorLeaf: THREE.Mesh } | null = null;
  private chapterDisposables: Array<{ dispose: () => void }> = [];
  private staticSolids: SolidBox[] = [];
  private pillarSolidBoxes: SolidBox[] = [];
  private movingSolidBoxes: Array<{ plat: RuntimePlatform; box: SolidBox }> = [];
  private gateSolidBoxes: Array<{ gate: RuntimeGate; box: SolidBox }> = [];
  private briarSolidBoxes: Array<{ briar: RuntimeBriar; box: SolidBox }> = [];
  private crateSolidBoxes: Array<{ crate: RuntimeCrate; box: SolidBox }> = [];
  private solidsWorkBuf: SolidBox[] = [];

  // Camera
  private camX = 0;
  private camY = 2.4;
  private camZ = 9.8;
  private lookX = 0;
  private lookY = 1.9;
  private lookZ = 0;
  private lookAheadX = 0.8;
  private camShake = 0;
  private hitStopTimer = 0;
  private enterTransition: {
    phase: 'FADE_OUT' | 'FADE_IN';
    timer: number;
    onDark: () => void;
  } | null = null;

  // Input
  private input: InputState = {
    left: false,
    right: false,
    inward: false,
    outward: false,
    jumpPressed: false,
    crouch: false,
    sprint: false,
    interactPressed: false,
    interactHeld: false,
    lighterPressed: false,
  };

  private resizeObserver: ResizeObserver | null = null;
  private resizeTimerId: number | null = null;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.initRenderer();
  }

  private initRenderer(): void {
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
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
    this.isSoftwareGl = isSoftwareGl;

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.emitHud('WebGL rendering is unavailable in this browser context.');
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    const pixelRatio = 1;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    const aspect = width / height;
    const initFov = aspect < 1.35 ? THREE.MathUtils.clamp((44 / Math.max(0.45, aspect)) * 1.1, 44, 72) : 44;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(initFov, aspect, 0.2, 120);
    this.camera.position.set(0, 2.5, 9.8);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    this.mats = createMaterialLibrary(this.renderer);
    this.scene.add(this.levelGroup);

    this.playerRig = createProtagonist(this.mats, this.selectedCharacter);
    this.scene.add(this.playerRig.root);

    this.buildWorld(false);

    // Direct WebGL rendering (no heavy multi-pass bloom composer) keeps frame pacing smooth everywhere
    this.composer = null;
    this.bloomPass = null;
    if (!isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.emitHud();
    this.clock.start();
    this.scheduleNextTick();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.emitHud('Graphics context paused. Reload to resume.');
  };

  private handleOrientationChange = (): void => {
    this.handleResize();
    if (this.resizeTimerId !== null) window.clearTimeout(this.resizeTimerId);
    this.resizeTimerId = window.setTimeout(() => {
      this.resizeTimerId = null;
      this.handleResize();
    }, 180);
  };

  private handleResize = (): void => {
    if (this.disposed || !this.renderer) return;
    const width = Math.max(1, this.container.clientWidth || window.visualViewport?.width || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.visualViewport?.height || window.innerHeight);
    const pr = 1;
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1.35 ? THREE.MathUtils.clamp((44 / Math.max(0.45, aspect)) * 1.1, 44, 72) : 44;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(pr);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (this.phase === 'CUTSCENE') {
      if ((code === 'Space' || code === 'KeyE' || code === 'Enter') && !e.repeat) {
        this.sound.unlock();
        this.advanceCutscene();
      } else if (code === 'Escape' && !e.repeat) {
        this.skipCutscene();
      }
      return;
    }

    if (code === 'Escape') {
      if (this.phase === 'PLAYING') {
        this.setPhase('PAUSED');
      } else if (this.phase === 'PAUSED') {
        this.setPhase('PLAYING');
      }
      return;
    }

    if (this.phase !== 'PLAYING') return;
    this.sound.unlock();

    if ((e.ctrlKey || e.metaKey) && ['KeyS', 'KeyD', 'KeyA', 'KeyF', 'KeyE'].includes(code)) {
      e.preventDefault();
    }

    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = true;
    if (code === 'KeyW' || code === 'ArrowUp') this.input.inward = true;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.outward = true;
    if (code === 'KeyC' && !e.repeat) {
      this.toggleCrouch();
    }
    if ((code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
      this.toggleRun();
    }
    if (code === 'Space' && !e.repeat) {
      this.input.jumpPressed = true;
    }
    if (code === 'KeyE') {
      if (!e.repeat) this.input.interactPressed = true;
      this.input.interactHeld = true;
    }
    if (code === 'KeyF' && !e.repeat) {
      this.input.lighterPressed = true;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = false;
    if (code === 'KeyW' || code === 'ArrowUp') this.input.inward = false;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.outward = false;
    if (code === 'KeyE') this.input.interactHeld = false;
  };

  public toggleRun(): void {
    this.sound.unlock();
    const next = !this.input.sprint;
    this.input.sprint = next;
    if (next) this.input.crouch = false;
    this.emitHud();
  }

  public toggleCrouch(): void {
    this.sound.unlock();
    const next = !this.input.crouch;
    this.input.crouch = next;
    if (next) this.input.sprint = false;
    this.emitHud();
  }

  public setTouchControl(action: keyof InputState, active: boolean): void {
    this.sound.unlock();
    if (action === 'jumpPressed' || action === 'interactPressed' || action === 'lighterPressed') {
      if (active) this.input[action] = true;
    } else if (action === 'sprint') {
      if (active) this.toggleRun();
    } else if (action === 'crouch') {
      if (active) this.toggleCrouch();
    } else {
      this.input[action] = active;
    }
  }

  private beginEnterTransition(onDark: () => void): void {
    if (this.enterTransition) return;
    this.clearTransientInputs();
    this.enterTransition = { phase: 'FADE_OUT', timer: 0, onDark };
    this.deathFade = 0;
    this.emitHud();
  }

  public startNewGame(): void {
    this.sound.unlock();
    this.beginEnterTransition(() => {
      const keepUnlocked = Math.max(
        this.progress.unlockedChapterIndex ?? 0,
        this.progress.chapterIndex ?? 0
      );
      const keepCheckpoints = new Set<string>(this.progress.unlockedCheckpointIds ?? []);
      if (CHAPTERS[0]?.checkpoints[0]) keepCheckpoints.add(CHAPTERS[0].checkpoints[0].id);
      this.currentChapterIndex = 0;
      this.progress = {
        chapterIndex: 0,
        unlockedChapterIndex: keepUnlocked,
        checkpointId: CHAPTERS[0].checkpoints[0].id,
        unlockedCheckpointIds: Array.from(keepCheckpoints),
        selectedCharacter: this.selectedCharacter,
        nomesFoundIds: [],
        collectedKeys: [],
        activatedLevers: [],
        unlockedGates: [],
        solvedPuzzles: [],
        burnedBriars: [],
        filledSockets: [],
        elapsedSeconds: 0,
        totalDeaths: 0,
        bestTimeSeconds: this.progress.bestTimeSeconds,
      };
      saveProgress(this.progress);
      this.deaths = 0;
      this.elapsedSeconds = 0;
      this.respawnFadeTimer = 0;
      this.buildWorld(false);
      this.px = -14.8;
      this.py = 0.08;
      this.pz = 0.8;
      this.yaw = Math.PI; // Facing left toward the locked outer gates
      this.lighterOn = true;
      this.startCutscene('opening', () => {
        this.yaw = 0; // Turn toward the tower doorway
        this.checkpointNotice = 'Find another way out of the clock tower';
        this.checkpointNoticeTimer = 3.8;
        this.setPhase('PLAYING');
      });
    });
  }

  public startCutscene(kind: CutsceneKind, onDone: () => void): void {
    const lines = CUTSCENE_SCRIPTS[kind];
    if (!lines || lines.length === 0) {
      onDone();
      return;
    }
    this.activeCutscene = { kind, lines, index: 0, timer: 0, onDone };
    this.clearTransientInputs();
    this.phase = 'CUTSCENE';
    this.emitHud();
  }

  public advanceCutscene(): void {
    const cs = this.activeCutscene;
    if (!cs) return;
    if (cs.index < cs.lines.length - 1) {
      cs.index += 1;
      cs.timer = 0;
      this.sound.playInteract('key');
      this.emitHud();
    } else {
      this.skipCutscene();
    }
  }

  public skipCutscene(): void {
    const cs = this.activeCutscene;
    if (!cs) return;
    this.activeCutscene = null;
    cs.onDone();
    this.emitHud();
  }

  public startChapter(chapterIndex: number, checkpointId?: string): void {
    this.sound.unlock();
    const clamped = Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(chapterIndex)));
    const saved = loadSavedProgress();
    const unlocked = Math.max(saved.unlockedChapterIndex ?? 0, saved.chapterIndex ?? 0);
    if (clamped > unlocked) return;
    const ch = CHAPTERS[clamped];
    const targetCp =
      (checkpointId && ch.checkpoints.find((cp) => cp.id === checkpointId)) ||
      ch.checkpoints[0];
    const unlockedCpSet = new Set<string>(saved.unlockedCheckpointIds ?? []);
    if (ch.checkpoints[0]) unlockedCpSet.add(ch.checkpoints[0].id);
    if (checkpointId && !unlockedCpSet.has(targetCp.id)) return;
    unlockedCpSet.add(targetCp.id);
    this.beginEnterTransition(() => {
      this.currentChapterIndex = clamped;
      this.progress = {
        ...saved,
        chapterIndex: clamped,
        unlockedChapterIndex: unlocked,
        checkpointId: targetCp.id,
        unlockedCheckpointIds: Array.from(unlockedCpSet),
        collectedKeys: [],
        activatedLevers: [],
        unlockedGates: [],
        solvedPuzzles: [],
        burnedBriars: [],
        filledSockets: [],
      };
      saveProgress(this.progress);
      this.deaths = this.progress.totalDeaths;
      this.elapsedSeconds = this.progress.elapsedSeconds;
      this.respawnFadeTimer = 0;
      this.buildWorld(Boolean(checkpointId));
      this.checkpointNotice = `${this.world.chapterTitle} · ${targetCp.zoneName}`;
      this.checkpointNoticeTimer = 3.5;
      this.setPhase('PLAYING');
    });
  }

  public continueGame(): void {
    this.sound.unlock();
    this.beginEnterTransition(() => {
      this.progress = loadSavedProgress();
      this.currentChapterIndex = Math.max(
        0,
        Math.min(CHAPTERS.length - 1, this.progress.chapterIndex ?? 0)
      );
      this.deaths = this.progress.totalDeaths;
      this.elapsedSeconds = this.progress.elapsedSeconds;
      this.respawnFadeTimer = 0;
      this.buildWorld(true);
      this.checkpointNotice = this.world.chapterTitle;
      this.checkpointNoticeTimer = 3.0;
      this.setPhase('PLAYING');
    });
  }

  public restartCheckpoint(): void {
    this.sound.unlock();
    this.respawnAtCheckpoint();
    this.setPhase('PLAYING');
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    this.clearTransientInputs();
    this.emitHud();
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    return next;
  }

  public setCharacter(characterId: CharacterId): void {
    if (this.selectedCharacter === characterId && this.playerRig) return;
    this.selectedCharacter = characterId;
    this.progress.selectedCharacter = characterId;
    saveProgress(this.progress);
    if (this.scene && this.mats) {
      const prevRoot = this.playerRig?.root;
      const nextRig = createProtagonist(this.mats, characterId);
      if (prevRoot) {
        nextRig.root.position.copy(prevRoot.position);
        nextRig.root.rotation.copy(prevRoot.rotation);
        nextRig.root.scale.copy(prevRoot.scale);
        nextRig.root.visible = prevRoot.visible;
        this.scene.remove(prevRoot);
      }
      this.playerRig = nextRig;
      this.scene.add(nextRig.root);
    }
    this.emitHud();
  }

  private clearTransientInputs(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.inward = false;
    this.input.outward = false;
    this.input.crouch = false;
    this.input.sprint = false;
    this.input.jumpPressed = false;
    this.input.interactPressed = false;
    this.input.interactHeld = false;
    this.input.lighterPressed = false;
  }

  private clearLevelScene(): void {
    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }
    this.chapterDisposables.forEach((d) => d.dispose());
    this.chapterDisposables = [];
    this.platforms = [];
    this.crates = [];
    this.levers = [];
    this.gates = [];
    this.plates = [];
    this.steamVents = [];
    this.braziers = [];
    this.briars = [];
    this.pipeValves = [];
    this.pipePuzzleStates = {};
    this.chimeBells = [];
    this.chimeProgress = {};
    this.mirrorBusts = [];
    this.fuseCores = [];
    this.fuseSockets = [];
    this.carriedFuseId = null;
    this.solvedPuzzles.clear();
    this.keys = [];
    this.checkpoints = [];
    this.monsters = [];
    this.boss = null;
    this.tableProps = [];
    this.propShards = [];
    this.swingLights = [];
    this.swingChandeliers = [];
    this.activeChandelier = null;
    this.chandCooldown = 0;
    this.decorClocks = [];
    this.bossClockSetpiece = null;
    this.bossRoomThemes = [];
    this.wallCogs = [];
    this.wallPendulums = [];
    this.sconceFlames = [];
    this.localLights = [];
    this.pointLightPool = [];
    this.monsterLanternPool = [];
    this.staticSolids = [];
    this.pillarSolidBoxes = [];
    this.movingSolidBoxes = [];
    this.gateSolidBoxes = [];
    this.briarSolidBoxes = [];
    this.crateSolidBoxes = [];
    this.solidsWorkBuf = [];
    this.keyDir = null;
    this.moonMesh = null;
    this.moonHalo = null;
    this.dustPoints = null;
    this.exitDoor = null;
  }

  private isPuzzleSolved(puzzleId?: string): boolean {
    return !puzzleId || this.solvedPuzzles.has(puzzleId);
  }

  private syncPipeValveVisuals(puzzleId: string): void {
    const state = this.pipePuzzleStates[puzzleId] ?? [];
    for (const pv of this.pipeValves) {
      if (pv.puzzleId !== puzzleId) continue;
      pv.bulbs.forEach((bulb, idx) => {
        const on = Boolean(state[idx]);
        const mat = bulb.material as THREE.MeshStandardMaterial;
        mat.color.setHex(on ? 0x4ae070 : 0xcc3328);
        mat.emissive.setHex(on ? 0x22b84a : 0xcc2218);
      });
    }
    if (state.length > 0 && state.every(Boolean)) {
      this.solvedPuzzles.add(puzzleId);
    }
  }

  private syncMirrorBustVisuals(mb: RuntimeMirrorBust): void {
    const aligned = mb.dir === mb.targetDir;
    const ringMat = mb.ring.material as THREE.MeshStandardMaterial;
    ringMat.color.setHex(aligned ? 0x63d471 : 0xd99b38);
    ringMat.emissive.setHex(aligned ? 0x2ba844 : 0xb56d18);
    const beamMat = mb.beamCone.material as THREE.MeshBasicMaterial;
    beamMat.color.setHex(aligned ? 0x8dffaa : 0xffdf99);
    beamMat.opacity = aligned ? 0.34 : 0.2;
  }

  private syncFuseSocketVisuals(fs: RuntimeFuseSocket): void {
    const filled = Boolean(fs.filledCoreId);
    fs.insertedCore.visible = filled;
    fs.lightAnchor.active = filled;
    fs.lightAnchor.intensity = filled ? 1.8 : 0;
    const mat = fs.statusBulb.material as THREE.MeshStandardMaterial;
    mat.color.setHex(filled ? 0x4ae070 : 0xcc3328);
    mat.emissive.setHex(filled ? 0x22b84a : 0xcc2218);
  }

  private syncFuseCoreVisuals(fc: RuntimeFuseCore): void {
    const visible = fc.status !== 'slotted';
    fc.mesh.visible = visible;
    fc.lightAnchor.active = visible;
    fc.lightAnchor.intensity = visible ? 1.55 : 0;
    if (fc.status === 'world') {
      fc.mesh.position.set(fc.homeX, fc.homeY, fc.homeZ);
      fc.mesh.rotation.set(0, 0, 0);
      fc.lightAnchor.x = fc.homeX;
      fc.lightAnchor.y = fc.homeY + 0.3;
      fc.lightAnchor.z = fc.homeZ + 0.1;
    }
  }

  private buildWorld(restoreFromSave: boolean): void {
    this.clearLevelScene();
    const world = this.world;
    if (restoreFromSave && Array.isArray(this.progress.solvedPuzzles)) {
      this.progress.solvedPuzzles.forEach((pid) => this.solvedPuzzles.add(pid));
    }
    const atmo = world.atmosphere;

    this.scene.background = new THREE.Color(atmo.fogColor);
    this.fogObj = new THREE.FogExp2(atmo.fogColor, atmo.fogDensity);
    this.scene.fog = this.fogObj;

    const hemi = new THREE.HemisphereLight(atmo.windowRimColor, 0x090604, 0.25);
    this.levelGroup.add(hemi);

    const keyDir = new THREE.DirectionalLight(atmo.moonColor, 0.48);
    keyDir.position.set(10, 22, 14);
    if (!this.isSoftwareGl) {
      keyDir.castShadow = true;
      keyDir.shadow.mapSize.set(512, 512);
      keyDir.shadow.camera.near = 2;
      keyDir.shadow.camera.far = 42;
      keyDir.shadow.camera.left = -12;
      keyDir.shadow.camera.right = 12;
      keyDir.shadow.camera.top = 10;
      keyDir.shadow.camera.bottom = -7;
      keyDir.shadow.bias = -0.0006;
      keyDir.shadow.normalBias = 0.02;
    }
    this.levelGroup.add(keyDir);
    this.levelGroup.add(keyDir.target);
    this.keyDir = keyDir;

    // Pooled dynamic local PointLights (kept lean for smooth shader performance)
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xff9b3a, 0, 11.5, 1.6);
      this.levelGroup.add(pl);
      this.pointLightPool.push(pl);
    }

    // Pooled Monster Omnidirectional Lantern PointLights
    for (let i = 0; i < 2; i++) {
      const lp = new THREE.PointLight(0xffcb78, 0, 13.5, 1.35);
      this.levelGroup.add(lp);
      this.monsterLanternPool.push(lp);
    }

    const rimDir = new THREE.DirectionalLight(0xc28340, 0.14);
    rimDir.position.set(-20, 8, -12);
    this.levelGroup.add(rimDir);

    const span = world.bounds.maxX - world.bounds.minX + 20;
    const centerX = (world.bounds.minX + world.bounds.maxX) * 0.5;

    // Window-cutout back wall bay (10m wide with gothic arch hole so exterior 3D world is visible through glass)
    const bayShape = new THREE.Shape();
    bayShape.moveTo(-5.05, -5.5);
    bayShape.lineTo(5.05, -5.5);
    bayShape.lineTo(5.05, 14.5);
    bayShape.lineTo(-5.05, 14.5);
    bayShape.closePath();

    const winHole = new THREE.Path();
    winHole.moveTo(-1.32, 1.98);
    winHole.lineTo(-1.32, 7.18);
    winHole.absarc(0, 7.18, 1.32, Math.PI, 0, true);
    winHole.lineTo(1.32, 1.98);
    winHole.closePath();
    bayShape.holes.push(winHole);

    const backBayGeo = new THREE.ShapeGeometry(bayShape, 12);
    const uvAttr = backBayGeo.getAttribute('uv');
    const posAttr = backBayGeo.getAttribute('position');
    if (uvAttr && posAttr) {
      for (let i = 0; i < posAttr.count; i++) {
        uvAttr.setXY(i, (posAttr.getX(i) + 5.05) * 0.12, (posAttr.getY(i) + 5.5) * 0.12);
      }
      uvAttr.needsUpdate = true;
    }

    const baseboardGeo = new THREE.BoxGeometry(span, 1.3, 0.16);
    const moldingGeo = new THREE.BoxGeometry(span, 0.14, 0.24);
    const pillarGeo = new THREE.BoxGeometry(0.88, 16, 1.04);
    const capGeo = new THREE.BoxGeometry(1.16, 0.36, 1.24);
    const beamGeo = new THREE.BoxGeometry(span, 0.65, 11.4);
    const fgBeamGeo = new THREE.BoxGeometry(0.38, 12, 0.38);
    const endWallGeo = new THREE.BoxGeometry(0.65, 20, 14.5);
    const pipeGeo = new THREE.CylinderGeometry(0.11, 0.11, span, 8);
    pipeGeo.rotateZ(Math.PI / 2);
    this.chapterDisposables.push(
      backBayGeo,
      baseboardGeo,
      moldingGeo,
      pillarGeo,
      capGeo,
      beamGeo,
      fgBeamGeo,
      endWallGeo,
      pipeGeo
    );

    const isOutdoorX = (x: number): boolean =>
      Boolean(world.outdoorZones?.some((oz) => x >= oz.minX && x <= oz.maxX));

    const outdoorSorted = [...(world.outdoorZones ?? [])].sort((a, b) => a.minX - b.minX);
    const indoorSpans: Array<[number, number]> = [];
    let curStart = world.bounds.minX - 10;
    const spanEnd = world.bounds.maxX + 10;
    for (const oz of outdoorSorted) {
      if (oz.minX > curStart + 0.25) {
        indoorSpans.push([curStart, Math.min(spanEnd, oz.minX)]);
      }
      curStart = Math.max(curStart, oz.maxX);
    }
    if (curStart < spanEnd - 0.25) {
      indoorSpans.push([curStart, spanEnd]);
    }

    const bayPositions: number[] = [];
    for (let px = world.bounds.minX - 12; px <= world.bounds.maxX + 2; px += 10) {
      bayPositions.push(px + 5.0);
    }
    const indoorBays = bayPositions.filter((bx) => !isOutdoorX(bx));
    const outdoorBays = bayPositions.filter((bx) => isOutdoorX(bx));
    const dummy = new THREE.Object3D();

    const chapterIdx = this.currentChapterIndex;
    let backWallMat: THREE.Material = this.mats.wallpaper;
    let dadoMat: THREE.Material = this.mats.woodDark;
    let railMat: THREE.Material = this.mats.wood;
    let beamMat: THREE.Material = this.mats.woodDark;
    let pillarMat: THREE.Material = this.mats.stone;

    if (chapterIdx === 0) {
      const diningWall = this.mats.wallpaper.clone();
      diningWall.color.setHex(0xb86654);
      this.chapterDisposables.push(diningWall);
      backWallMat = diningWall;
    } else if (chapterIdx === 1) {
      const sculleryWall = this.mats.stone.clone();
      sculleryWall.color.setHex(0x889399);
      this.chapterDisposables.push(sculleryWall);
      backWallMat = sculleryWall;
      dadoMat = this.mats.iron;
      railMat = this.mats.brass;
      beamMat = this.mats.iron;
      pillarMat = this.mats.iron;
    } else if (chapterIdx === 2) {
      const belfryWall = this.mats.stone.clone();
      belfryWall.color.setHex(0x7c8ca8);
      this.chapterDisposables.push(belfryWall);
      backWallMat = belfryWall;
      dadoMat = this.mats.iron;
      railMat = this.mats.brass;
      beamMat = this.mats.iron;
    } else if (chapterIdx === 3) {
      const archiveWall = this.mats.wallpaper.clone();
      archiveWall.color.setHex(0xa87ec2);
      this.chapterDisposables.push(archiveWall);
      backWallMat = archiveWall;
      railMat = this.mats.brass;
    } else if (chapterIdx === 4) {
      const glassWall = new THREE.MeshStandardMaterial({
        color: 0x3b6e6a,
        roughness: 0.25,
        metalness: 0.14,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });
      this.chapterDisposables.push(glassWall);
      backWallMat = glassWall;
      dadoMat = this.mats.stone;
      railMat = this.mats.iron;
      beamMat = this.mats.iron;
      pillarMat = this.mats.iron;
    } else if (chapterIdx === 5) {
      const spireWall = this.mats.stone.clone();
      spireWall.color.setHex(0x6c7fa6);
      this.chapterDisposables.push(spireWall);
      backWallMat = spireWall;
      dadoMat = this.mats.stone;
      railMat = this.mats.brass;
      beamMat = this.mats.iron;
    }

    if (indoorBays.length > 0) {
      const backWallInst = new THREE.InstancedMesh(backBayGeo, backWallMat, indoorBays.length);
      backWallInst.receiveShadow = chapterIdx !== 4;
      indoorBays.forEach((bx, idx) => {
        dummy.position.set(bx, 0, -4.45);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        backWallInst.setMatrixAt(idx, dummy.matrix);
      });
      backWallInst.instanceMatrix.needsUpdate = true;
      this.levelGroup.add(backWallInst);
    }

    // Outdoor courtyard stone balustrade & wrought-iron fence along open-air puzzle zones
    // In Act I, keep behind the locked gates (x < -19.2) completely open — no fence, walls, or roof!
    const fenceBays = outdoorBays.filter((bx) => !(chapterIdx === 0 && bx < -2.8));
    if (fenceBays.length > 0) {
      const curbGeo = new THREE.BoxGeometry(10.0, 0.48, 0.42);
      const railGeo = new THREE.BoxGeometry(10.0, 0.07, 0.09);
      const picketGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.12, 6);
      const pierGeo = new THREE.BoxGeometry(0.56, 1.72, 0.56);
      this.chapterDisposables.push(curbGeo, railGeo, picketGeo, pierGeo);

      const curbInst = new THREE.InstancedMesh(curbGeo, this.mats.stone, fenceBays.length);
      const topRailInst = new THREE.InstancedMesh(railGeo, this.mats.iron, fenceBays.length);
      const midRailInst = new THREE.InstancedMesh(railGeo, this.mats.iron, fenceBays.length);
      const pierInst = new THREE.InstancedMesh(pierGeo, this.mats.stone, fenceBays.length);
      const picketsPerBay = 8;
      const picketInst = new THREE.InstancedMesh(
        picketGeo,
        this.mats.iron,
        fenceBays.length * picketsPerBay
      );
      curbInst.receiveShadow = true;

      fenceBays.forEach((bx, idx) => {
        dummy.position.set(bx, 0.24, -4.45);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        curbInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(bx, 1.52, -4.45);
        dummy.updateMatrix();
        topRailInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(bx, 0.96, -4.45);
        dummy.updateMatrix();
        midRailInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(bx - 5.0, 0.86, -4.45);
        dummy.updateMatrix();
        pierInst.setMatrixAt(idx, dummy.matrix);

        for (let p = 0; p < picketsPerBay; p++) {
          const pxOffset = -4.375 + p * 1.25;
          dummy.position.set(bx + pxOffset, 1.0, -4.45);
          dummy.updateMatrix();
          picketInst.setMatrixAt(idx * picketsPerBay + p, dummy.matrix);
        }
      });

      curbInst.instanceMatrix.needsUpdate = true;
      topRailInst.instanceMatrix.needsUpdate = true;
      midRailInst.instanceMatrix.needsUpdate = true;
      pierInst.instanceMatrix.needsUpdate = true;
      picketInst.instanceMatrix.needsUpdate = true;
      this.levelGroup.add(curbInst, topRailInst, midRailInst, pierInst, picketInst);
    }

    // Act I courtyard rear balustrade strictly inside [-19.2 .. -3.0] so nothing extends behind the gates
    if (chapterIdx === 0) {
      const cyCurbGeo = new THREE.BoxGeometry(16.2, 0.48, 0.42);
      const cyRailGeo = new THREE.BoxGeometry(16.2, 0.07, 0.09);
      const cyPicketGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.12, 6);
      const cyPierGeo = new THREE.BoxGeometry(0.56, 1.72, 0.56);
      this.chapterDisposables.push(cyCurbGeo, cyRailGeo, cyPicketGeo, cyPierGeo);
      const cyCurb = new THREE.Mesh(cyCurbGeo, this.mats.stone);
      cyCurb.position.set(-11.1, 0.24, -4.45);
      cyCurb.receiveShadow = true;
      const cyTop = new THREE.Mesh(cyRailGeo, this.mats.iron);
      cyTop.position.set(-11.1, 1.52, -4.45);
      const cyMid = new THREE.Mesh(cyRailGeo, this.mats.iron);
      cyMid.position.set(-11.1, 0.96, -4.45);
      this.levelGroup.add(cyCurb, cyTop, cyMid);
      for (const px of [-19.0, -11.1, -3.2]) {
        const pier = new THREE.Mesh(cyPierGeo, this.mats.stone);
        pier.position.set(px, 0.86, -4.45);
        this.levelGroup.add(pier);
        this.pillarSolidBoxes.push({
          x1: px - 0.34,
          x2: px + 0.34,
          y1: 0,
          y2: 2.2,
          z1: -4.78,
          z2: -4.12,
          noClimb: true,
        });
      }
      const cyPickets = new THREE.InstancedMesh(cyPicketGeo, this.mats.iron, 13);
      for (let i = 0; i < 13; i++) {
        dummy.position.set(-18.2 + i * 1.18, 1.0, -4.45);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        cyPickets.setMatrixAt(i, dummy.matrix);
      }
      cyPickets.instanceMatrix.needsUpdate = true;
      this.levelGroup.add(cyPickets);
    }

    // Solid Architectural Left & Right End Walls enclosing the chapter
    // In Act I, the west side opens into locked iron courtyard gates showing the outside world!
    if (chapterIdx !== 0) {
      const leftEndWall = new THREE.Mesh(endWallGeo, this.mats.stone);
      leftEndWall.position.set(world.bounds.minX - 0.25, 4.5, 0.85);
      leftEndWall.receiveShadow = true;
      this.levelGroup.add(leftEndWall);

      // Matching Entrance Door on the left wall showing the doorway you stepped through from the previous act
      const entryDoorY = Math.max(0, Math.round((world.spawn.y - 0.1) * 2) / 2);
      const entryDoorX = world.bounds.minX + 0.34;
      const entryDoorZ = world.spawn.z;
      const entryDoor = createExitDoorMesh(this.mats);
      entryDoor.group.position.set(entryDoorX, entryDoorY, entryDoorZ);
      entryDoor.group.rotation.y = Math.PI / 2;
      // Leave the door slightly ajar with a dark threshold backing behind it so it reads clearly as the passage in
      entryDoor.doorLeaf.rotation.y = -0.22;
      const backVoidGeo = new THREE.PlaneGeometry(1.56, 2.62);
      const backVoidMat = new THREE.MeshBasicMaterial({ color: 0x050406 });
      const backVoid = new THREE.Mesh(backVoidGeo, backVoidMat);
      backVoid.position.set(0, 1.32, -0.18);
      entryDoor.group.add(backVoid);
      this.chapterDisposables.push(backVoidGeo, backVoidMat);
      this.levelGroup.add(entryDoor.group);

      this.localLights.push({
        x: entryDoorX + 0.78,
        y: entryDoorY + 3.05,
        z: entryDoorZ,
        color: 0xffb854,
        intensity: 3.1,
        distance: 8.5,
        decay: 1.5,
        active: true,
      });

      this.pillarSolidBoxes.push(
        {
          x1: entryDoorX - 0.35,
          x2: entryDoorX + 0.35,
          y1: entryDoorY,
          y2: entryDoorY + 2.75,
          z1: entryDoorZ - 1.08,
          z2: entryDoorZ - 0.76,
          noClimb: true,
        },
        {
          x1: entryDoorX - 0.35,
          x2: entryDoorX + 0.35,
          y1: entryDoorY,
          y2: entryDoorY + 2.75,
          z1: entryDoorZ + 0.76,
          z2: entryDoorZ + 1.08,
          noClimb: true,
        }
      );
    } else {
      // Tall Locked Outer Iron Gates at x = -19.2 looking out at the moonlit road & trees
      const outerGateGroup = new THREE.Group();
      const gateX = -19.2;
      const pierGeo = new THREE.BoxGeometry(1.35, 6.8, 1.35);
      const pierCapGeo = new THREE.BoxGeometry(1.65, 0.45, 1.65);
      const barGeo = new THREE.CylinderGeometry(0.065, 0.065, 6.4, 6);
      const spearGeo = new THREE.ConeGeometry(0.11, 0.42, 4);
      const railGeo = new THREE.BoxGeometry(0.16, 0.22, 8.6);
      const lockMat = new THREE.MeshStandardMaterial({ color: 0xc99c42, metalness: 0.78, roughness: 0.3 });
      this.chapterDisposables.push(pierGeo, pierCapGeo, barGeo, spearGeo, railGeo, lockMat);

      for (const pz of [-3.6, 5.0]) {
        const pier = new THREE.Mesh(pierGeo, this.mats.stone);
        pier.position.set(gateX, 3.4, pz);
        const cap = new THREE.Mesh(pierCapGeo, this.mats.stone);
        cap.position.set(gateX, 6.9, pz);
        const globe = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xd9ecff })
        );
        globe.position.set(gateX, 7.38, pz);
        outerGateGroup.add(pier, cap, globe);
        this.pillarSolidBoxes.push({
          x1: gateX - 0.72,
          x2: gateX + 0.72,
          y1: 0,
          y2: 7.4,
          z1: pz - 0.72,
          z2: pz + 0.72,
          noClimb: true,
        });
      }

      for (let gz = -2.95; gz <= 4.35; gz += 0.48) {
        const bar = new THREE.Mesh(barGeo, this.mats.iron);
        bar.position.set(gateX, 3.2, gz);
        const spear = new THREE.Mesh(spearGeo, this.mats.iron);
        spear.position.set(gateX, 6.58, gz);
        outerGateGroup.add(bar, spear);
      }
      for (const ry of [0.85, 3.1, 5.45]) {
        const rail = new THREE.Mesh(railGeo, this.mats.iron);
        rail.position.set(gateX, ry, 0.7);
        outerGateGroup.add(rail);
      }

      // Wrapped chain & heavy brass padlock sealing the outer gate from outside
      const chainGeo = new THREE.TorusGeometry(0.26, 0.045, 6, 12);
      const padlockGeo = new THREE.BoxGeometry(0.32, 0.38, 0.16);
      const shackleGeo = new THREE.TorusGeometry(0.11, 0.032, 6, 10, Math.PI);
      this.chapterDisposables.push(chainGeo, padlockGeo, shackleGeo);
      const chainL = new THREE.Mesh(chainGeo, this.mats.iron);
      chainL.position.set(gateX + 0.12, 1.35, 0.75);
      chainL.rotation.y = Math.PI / 2;
      const padlock = new THREE.Mesh(padlockGeo, lockMat);
      padlock.position.set(gateX + 0.22, 1.15, 0.75);
      const shackle = new THREE.Mesh(shackleGeo, this.mats.iron);
      shackle.position.set(gateX + 0.22, 1.36, 0.75);
      outerGateGroup.add(chainL, padlock, shackle);

      // Rolling moonlit grass hill sloping UP toward the tower gate (highest at x = -19.2)
      const grassCanvas = document.createElement('canvas');
      grassCanvas.width = 256;
      grassCanvas.height = 256;
      const gctx = grassCanvas.getContext('2d')!;
      gctx.fillStyle = '#203b1d';
      gctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 650; i++) {
        const gx = (i * 73) % 256;
        const gy = (i * 137) % 256;
        gctx.fillStyle = i % 3 === 0 ? '#2f5728' : i % 3 === 1 ? '#182e16' : '#3a6831';
        gctx.fillRect(gx, gy, 3, 7);
      }
      const grassTex = new THREE.CanvasTexture(grassCanvas);
      grassTex.wrapS = THREE.RepeatWrapping;
      grassTex.wrapT = THREE.RepeatWrapping;
      grassTex.repeat.set(9, 9);

      const getOutsideHillY = (wx: number, wz: number): number => {
        const dist = Math.max(0, gateX - wx);
        const t = Math.min(1, dist / 34.0);
        // Crest meets the courtyard gate cleanly at y = -0.02 and slopes down ~8.2m westward
        const mainSlope = -Math.pow(t, 1.18) * 8.2;
        const roll = Math.sin(wz * 0.14 + dist * 0.08) * 0.55 * t;
        return -0.02 + mainSlope + roll;
      };

      const hillW = 36;
      const hillD = 14.5;
      const hillCenterX = gateX - hillW * 0.5;
      const hillCenterZ = 0.7;
      const grassGeo = new THREE.PlaneGeometry(hillW, hillD, 28, 12);
      grassGeo.rotateX(-Math.PI / 2);
      const posAttr = grassGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        posAttr.setY(i, getOutsideHillY(hillCenterX + vx, hillCenterZ + vz));
      }
      posAttr.needsUpdate = true;
      grassGeo.computeVertexNormals();

      const grassMat = new THREE.MeshStandardMaterial({
        map: grassTex,
        color: 0xffffff,
        emissive: 0x0e2410,
        emissiveIntensity: 0.42,
        roughness: 0.96,
        metalness: 0.02,
      });
      const grassHill = new THREE.Mesh(grassGeo, grassMat);
      grassHill.position.set(hillCenterX, 0, hillCenterZ);
      grassHill.receiveShadow = true;
      outerGateGroup.add(grassHill);

      // Dark earth skirt under the gate edge so the hilltop looks grounded and solid
      const earthGeo = new THREE.BoxGeometry(0.6, 5.0, hillD);
      const earthMat = new THREE.MeshStandardMaterial({ color: 0x162415, roughness: 1.0 });
      const earthSkirt = new THREE.Mesh(earthGeo, earthMat);
      earthSkirt.position.set(gateX - 0.3, -2.52, hillCenterZ);
      outerGateGroup.add(earthSkirt);

      const tuftGeo = new THREE.ConeGeometry(0.18, 0.58, 4);
      const tuftMat = new THREE.MeshStandardMaterial({
        color: 0x3b6b33,
        emissive: 0x102912,
        emissiveIntensity: 0.34,
        roughness: 0.95,
      });
      const tuftCount = 54;
      const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
      for (let i = 0; i < tuftCount; i++) {
        const fx = gateX - 0.9 - ((i * 5.17) % 26.0);
        const fz = -5.2 + ((i * 3.73) % 11.4);
        const fy = getOutsideHillY(fx, fz);
        dummy.position.set(fx, fy + 0.22, fz);
        dummy.rotation.set(0, i * 0.7, ((i % 3) - 1) * 0.14);
        const s = 0.76 + (i % 4) * 0.2;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        tuftInst.setMatrixAt(i, dummy.matrix);
      }
      tuftInst.instanceMatrix.needsUpdate = true;
      outerGateGroup.add(tuftInst);

      const treeTrunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 6.5, 6);
      const treeCrownGeo = new THREE.ConeGeometry(2.2, 6.2, 6);
      const treeMat = new THREE.MeshBasicMaterial({ color: 0x0d1a11 });
      this.chapterDisposables.push(
        grassTex,
        grassGeo,
        grassMat,
        earthGeo,
        earthMat,
        tuftGeo,
        tuftMat,
        treeTrunkGeo,
        treeCrownGeo,
        treeMat
      );
      const outsideTrees = [
        [-24.2, -3.5], [-29.0, 3.0], [-34.0, -2.5], [-39.5, 2.2], [-27.5, -5.2],
      ];
      for (const [tx, tz] of outsideTrees) {
        const ty = getOutsideHillY(tx, tz);
        const trunk = new THREE.Mesh(treeTrunkGeo, treeMat);
        trunk.position.set(tx, ty + 3.0, tz);
        const crown = new THREE.Mesh(treeCrownGeo, treeMat);
        crown.position.set(tx, ty + 7.6, tz);
        outerGateGroup.add(trunk, crown);
      }

      // Grand Stone Clock-Tower Entrance Arch at x = -3.0 separating courtyard from interior
      const archPillarGeo = new THREE.BoxGeometry(1.15, 7.8, 1.45);
      const archPlinthGeo = new THREE.BoxGeometry(1.48, 0.58, 1.78);
      const archCapGeo = new THREE.BoxGeometry(1.44, 0.42, 1.72);
      const archTopGeo = new THREE.BoxGeometry(1.3, 2.6, 11.4);
      this.chapterDisposables.push(archPillarGeo, archPlinthGeo, archCapGeo, archTopGeo);
      const archW = new THREE.Mesh(archPillarGeo, this.mats.stone);
      archW.position.set(-3.1, 3.9, -3.5);
      const archWPlinth = new THREE.Mesh(archPlinthGeo, this.mats.stone);
      archWPlinth.position.set(-3.1, 0.29, -3.5);
      const archWCap = new THREE.Mesh(archCapGeo, this.mats.stone);
      archWCap.position.set(-3.1, 5.8, -3.5);
      const archE = new THREE.Mesh(archPillarGeo, this.mats.stone);
      archE.position.set(-3.1, 3.9, 5.1);
      const archEPlinth = new THREE.Mesh(archPlinthGeo, this.mats.stone);
      archEPlinth.position.set(-3.1, 0.29, 5.1);
      const archECap = new THREE.Mesh(archCapGeo, this.mats.stone);
      archECap.position.set(-3.1, 5.8, 5.1);
      const archHeader = new THREE.Mesh(archTopGeo, this.mats.stone);
      archHeader.position.set(-3.1, 7.1, 0.8);
      const entryClock = createWallClockMesh(this.mats, 1.0, false);
      entryClock.group.rotation.y = -Math.PI / 2;
      entryClock.group.position.set(-3.82, 7.05, 0.8);
      const innerEntryClock = createWallClockMesh(this.mats, 0.72, false);
      innerEntryClock.group.rotation.y = Math.PI / 2;
      innerEntryClock.group.position.set(-2.38, 6.62, 0.8);
      this.wallCogs.push(
        { mesh: entryClock.hourHand, speed: -0.14 },
        { mesh: entryClock.minuteHand, speed: -0.75 },
        { mesh: innerEntryClock.hourHand, speed: -0.14 },
        { mesh: innerEntryClock.minuteHand, speed: -0.75 }
      );
      outerGateGroup.add(
        archW,
        archWPlinth,
        archWCap,
        archE,
        archEPlinth,
        archECap,
        archHeader,
        entryClock.group,
        innerEntryClock.group
      );
      for (const az of [-3.5, 5.1]) {
        this.pillarSolidBoxes.push({
          x1: -3.1 - 0.68,
          x2: -3.1 + 0.68,
          y1: 0,
          y2: 8.2,
          z1: az - 0.82,
          z2: az + 0.82,
          noClimb: true,
        });
      }

      this.levelGroup.add(outerGateGroup);
    }

    const rightEndWall = new THREE.Mesh(endWallGeo, this.mats.stone);
    rightEndWall.position.set(world.bounds.maxX + 0.32, 4.5, 0.85);
    rightEndWall.receiveShadow = true;
    this.levelGroup.add(rightEndWall);

    // 3D Exterior Nightscape visible through the Gothic Windows & Outdoors
    const skyGeo = new THREE.PlaneGeometry(span + 120, 48);
    const skyMat = new THREE.MeshBasicMaterial({ color: atmo.skyColor, fog: false });
    this.skyMatRef = skyMat;
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.set(centerX, 11, -44);
    this.chapterDisposables.push(skyGeo, skyMat);
    this.levelGroup.add(skyMesh);

    const moonGeo = new THREE.CircleGeometry(5.6, 28);
    const moonMat = new THREE.MeshBasicMaterial({ color: atmo.moonColor, fog: false });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(centerX + span * 0.14, 13.5, -40);
    const haloGeo = new THREE.CircleGeometry(10.5, 28);
    const haloMat = new THREE.MeshBasicMaterial({
      color: atmo.moonColor,
      transparent: true,
      opacity: 0.14,
      fog: false,
      depthWrite: false,
    });
    const moonHalo = new THREE.Mesh(haloGeo, haloMat);
    moonHalo.position.set(centerX + span * 0.14, 13.5, -40.2);
    this.moonMesh = moonMesh;
    this.moonHalo = moonHalo;
    this.chapterDisposables.push(moonGeo, moonMat, haloGeo, haloMat);
    this.levelGroup.add(moonMesh, moonHalo);

    const starCount = 320;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = world.bounds.minX - 40 + ((i * 7919) % Math.max(40, Math.round(span + 80)));
      starPos[i * 3 + 1] = 2.5 + ((i * 104729) % 240) * 0.1;
      starPos[i * 3 + 2] = -38.5;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xdbe7ff,
      size: 0.16,
      transparent: true,
      opacity: 0.65,
      fog: false,
      depthWrite: false,
    });
    this.chapterDisposables.push(starGeo, starMat);
    this.levelGroup.add(new THREE.Points(starGeo, starMat));

    // Distant silhouetted towers, spires, gable roofs & tiny warm dormer windows
    const towerCount = Math.max(12, Math.floor(span / 11));
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const spireGeo = new THREE.ConeGeometry(0.65, 1, 4);
    const dormerGeo = new THREE.PlaneGeometry(0.42, 0.72);
    const silMat = new THREE.MeshBasicMaterial({ color: 0x090c14 });
    const dormerMat = new THREE.MeshBasicMaterial({ color: 0xd89a45, fog: false });
    const towerInst = new THREE.InstancedMesh(towerGeo, silMat, towerCount);
    const spireInst = new THREE.InstancedMesh(spireGeo, silMat, towerCount);
    const dormerInst = new THREE.InstancedMesh(dormerGeo, dormerMat, towerCount * 2);
    for (let i = 0; i < towerCount; i++) {
      const tx = world.bounds.minX - 24 + (i / towerCount) * (span + 48);
      const tz = -18 - (i % 4) * 3.2;
      const tw = 3.8 + (i % 3) * 2.1;
      const th = 12 + ((i * 7) % 13);
      const hideWestTower = chapterIdx === 0 && tx < -8;
      dummy.position.set(tx, th * 0.5 - 3.5, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(hideWestTower ? 0 : tw, hideWestTower ? 0 : th, hideWestTower ? 0 : 2.5);
      dummy.updateMatrix();
      towerInst.setMatrixAt(i, dummy.matrix);

      const sh = 4.2 + (i % 4) * 1.9;
      dummy.position.set(tx, th - 3.5 + sh * 0.5, tz);
      dummy.rotation.set(0, Math.PI / 4, 0);
      dummy.scale.set(hideWestTower ? 0 : tw * 0.88, hideWestTower ? 0 : sh, hideWestTower ? 0 : tw * 0.88);
      dummy.updateMatrix();
      spireInst.setMatrixAt(i, dummy.matrix);

      for (let d = 0; d < 2; d++) {
        dummy.position.set(tx + (d === 0 ? -0.65 : 0.65), 3.6 + ((i + d) % 4) * 1.4, tz + 1.32);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(hideWestTower ? 0 : 1, hideWestTower ? 0 : 1, hideWestTower ? 0 : 1);
        dummy.updateMatrix();
        dormerInst.setMatrixAt(i * 2 + d, dummy.matrix);
      }
    }
    towerInst.instanceMatrix.needsUpdate = true;
    spireInst.instanceMatrix.needsUpdate = true;
    dormerInst.instanceMatrix.needsUpdate = true;
    this.chapterDisposables.push(towerGeo, spireGeo, dormerGeo, silMat, dormerMat);
    this.levelGroup.add(towerInst, spireInst, dormerInst);

    // Midground bare trees & iron courtyard railings directly outside the glass (z = -6..-9)
    const treeCount = Math.max(10, Math.floor(span / 13));
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.34, 9.5, 6);
    const branchGeo = new THREE.CylinderGeometry(0.05, 0.14, 4.2, 5);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.96 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, treeMat, treeCount);
    const branchInst = new THREE.InstancedMesh(branchGeo, treeMat, treeCount * 2);
    for (let i = 0; i < treeCount; i++) {
      const rx = world.bounds.minX - 6 + i * 13.5 + ((i % 3) - 1) * 1.5;
      const rz = -6.8 - (i % 3) * 1.4;
      dummy.position.set(rx, 3.6, rz);
      dummy.rotation.set(0, 0, ((i % 5) - 2) * 0.04);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      for (let b = 0; b < 2; b++) {
        const dir = b === 0 ? -1 : 1;
        dummy.position.set(rx + dir * 1.1, 6.1 + b * 0.8, rz);
        dummy.rotation.set(0, 0, dir * -0.78);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        branchInst.setMatrixAt(i * 2 + b, dummy.matrix);
      }
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    branchInst.instanceMatrix.needsUpdate = true;
    this.chapterDisposables.push(trunkGeo, branchGeo, treeMat);
    this.levelGroup.add(trunkInst, branchInst);

    indoorSpans.forEach(([segMin, segMax]) => {
      const segW = segMax - segMin;
      const segCenter = (segMin + segMax) * 0.5;

      const sBaseGeo = new THREE.BoxGeometry(segW, 1.3, 0.16);
      const sMoldGeo = new THREE.BoxGeometry(segW, 0.14, 0.24);
      const sPipeGeo = new THREE.CylinderGeometry(0.11, 0.11, segW, 8);
      sPipeGeo.rotateZ(Math.PI / 2);
      const sBeamGeo = new THREE.BoxGeometry(segW, 0.65, 11.4);
      this.chapterDisposables.push(sBaseGeo, sMoldGeo, sPipeGeo, sBeamGeo);

      const baseboard = new THREE.Mesh(sBaseGeo, dadoMat);
      baseboard.position.set(segCenter, 0.65, -4.35);
      baseboard.receiveShadow = true;
      this.levelGroup.add(baseboard);

      const chairRail = new THREE.Mesh(sMoldGeo, railMat);
      chairRail.position.set(segCenter, 1.32, -4.31);
      this.levelGroup.add(chairRail);

      const wallPipe = new THREE.Mesh(sPipeGeo, chapterIdx === 1 ? this.mats.brass : this.mats.iron);
      wallPipe.position.set(segCenter, 1.68, -4.23);
      this.levelGroup.add(wallPipe);

      if (chapterIdx === 1) {
        const upperPipe = new THREE.Mesh(sPipeGeo, this.mats.iron);
        upperPipe.position.set(segCenter, 6.45, -4.18);
        this.levelGroup.add(upperPipe);
      }

      const ceilingBeam = new THREE.Mesh(sBeamGeo, beamMat);
      ceilingBeam.position.set(segCenter, 7.8, 0.85);
      this.levelGroup.add(ceilingBeam);
    });

    // Wing-Specific Architectural Backdrop Details (kept strictly at z <= -4.05 behind walkable space)
    if (indoorBays.length > 0) {
      // Reserve exclusive unobstructed indoor bay-side slots for animated wall clocks
      // so NO boiler, bookcase, fern, bell, duplicate clock, gatehouse, or cabinet ever covers a clock.
      const isSlotObstructed = (x: number): boolean => {
        if (x <= world.bounds.minX + 3.0 || x >= world.bounds.maxX - 3.0) return true;
        if (isOutdoorX(x) || isOutdoorX(x - 2.2) || isOutdoorX(x + 2.2)) return true;
        if (world.gates.some((g) => Math.abs(g.x - x) < 3.4)) return true;
        if (world.hideaways.some((h) => h.kind === 'cabinet' && Math.abs(h.x - x) < 2.9)) return true;
        return false;
      };

      type ClockSlot = { bayX: number; side: -1 | 1; x: number; y: number; z: number; scale: number };
      const clockCandidates: ClockSlot[] = [];
      const slotOffset = chapterIdx === 4 ? 2.58 : 2.94;
      for (const bx of indoorBays) {
        for (const side of [-1, 1] as Array<-1 | 1>) {
          const cx = bx + side * slotOffset;
          if (isSlotObstructed(cx)) continue;
          clockCandidates.push({
            bayX: bx,
            side,
            x: cx,
            y: 4.95,
            z: chapterIdx === 4 ? -3.96 : -4.06,
            scale: 0.85,
          });
        }
      }

      const claimedClockSlots = new Set<string>();
      const placedClocks: ClockSlot[] = [];
      const pickClockSlot = (targetX: number): ClockSlot | null => {
        let best: ClockSlot | null = null;
        let bestDist = Infinity;
        for (const slot of clockCandidates) {
          if (placedClocks.some((p) => Math.abs(p.x - slot.x) < 10.0)) continue;
          const d = Math.abs(slot.x - targetX);
          if (d < bestDist) {
            bestDist = d;
            best = slot;
          }
        }
        return best;
      };

      if (chapterIdx !== 0) {
        const firstSlot = pickClockSlot(world.spawn.x + 14.0);
        if (firstSlot) {
          placedClocks.push(firstSlot);
          claimedClockSlots.add(`${firstSlot.bayX}:${firstSlot.side}`);
        }
        if (span > 90 && chapterIdx !== 2) {
          const midSlot = pickClockSlot(world.spawn.x + span * 0.52);
          if (midSlot) {
            placedClocks.push(midSlot);
            claimedClockSlots.add(`${midSlot.bayX}:${midSlot.side}`);
          }
        }
      }

      const isClockClaimed = (bx: number, side: -1 | 1): boolean =>
        claimedClockSlots.has(`${bx}:${side}`);

      if (chapterIdx === 0) {
        // Act I · Dining Hall: Gilt-framed antique clock face paintings (skip slots blocked by gates/cabinets)
        const frameGeo = new THREE.BoxGeometry(1.78, 1.78, 0.14);
        const canvasGeo = new THREE.PlaneGeometry(1.44, 1.44);
        const bezelRingGeo = new THREE.TorusGeometry(0.68, 0.048, 8, 28);
        const hearthGeo = new THREE.BoxGeometry(2.15, 2.4, 0.36);
        const emberGeo = new THREE.BoxGeometry(1.18, 0.92, 0.18);
        const clockPicTex = getRomanClockTexture();
        const clockPicMat = new THREE.MeshStandardMaterial({
          map: clockPicTex,
          color: 0xe8dfd0,
          emissive: 0x3b2c1a,
          emissiveMap: clockPicTex,
          emissiveIntensity: 0.44,
          roughness: 0.52,
          metalness: 0.08,
        });
        const emberMat = new THREE.MeshBasicMaterial({ color: 0xd9561e });
        this.chapterDisposables.push(
          frameGeo,
          canvasGeo,
          bezelRingGeo,
          hearthGeo,
          emberGeo,
          clockPicMat,
          emberMat
        );

        const visibleClockPics: Array<{ x: number; tilt: number }> = [];
        indoorBays.forEach((bx) => {
          ([-1, 1] as Array<-1 | 1>).forEach((side) => {
            const px = bx + side * 2.92;
            if (isSlotObstructed(px)) return;
            visibleClockPics.push({ x: px, tilt: side === -1 ? 0.036 : -0.036 });
          });
        });

        const frames = new THREE.InstancedMesh(frameGeo, this.mats.brass, Math.max(1, visibleClockPics.length));
        const canvases = new THREE.InstancedMesh(canvasGeo, clockPicMat, Math.max(1, visibleClockPics.length));
        const bezels = new THREE.InstancedMesh(bezelRingGeo, this.mats.iron, Math.max(1, visibleClockPics.length));
        const hearths = new THREE.InstancedMesh(hearthGeo, this.mats.stone, indoorBays.length);
        const embers = new THREE.InstancedMesh(emberGeo, emberMat, indoorBays.length);

        if (visibleClockPics.length === 0) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          frames.setMatrixAt(0, dummy.matrix);
          canvases.setMatrixAt(0, dummy.matrix);
          bezels.setMatrixAt(0, dummy.matrix);
        } else {
          visibleClockPics.forEach((pic, i) => {
            dummy.position.set(pic.x, 4.15, -4.2);
            dummy.rotation.set(0, 0, pic.tilt);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            frames.setMatrixAt(i, dummy.matrix);

            dummy.position.set(pic.x, 4.15, -4.11);
            dummy.updateMatrix();
            canvases.setMatrixAt(i, dummy.matrix);

            dummy.position.set(pic.x, 4.15, -4.08);
            dummy.updateMatrix();
            bezels.setMatrixAt(i, dummy.matrix);
          });
        }

        indoorBays.forEach((bx, idx) => {
          dummy.position.set(bx, 1.2, -4.24);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          hearths.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(bx, 0.65, -4.16);
          dummy.updateMatrix();
          embers.setMatrixAt(idx, dummy.matrix);
        });
        frames.instanceMatrix.needsUpdate = true;
        canvases.instanceMatrix.needsUpdate = true;
        bezels.instanceMatrix.needsUpdate = true;
        hearths.instanceMatrix.needsUpdate = true;
        embers.instanceMatrix.needsUpdate = true;
        this.levelGroup.add(frames, canvases, bezels, hearths, embers);
      } else if (chapterIdx === 1) {
        // Act II · Scullery & Boilers: Vertical riveted boiler tanks, brass pressure gauges & copper stills
        const tankGeo = new THREE.CylinderGeometry(0.76, 0.76, 4.6, 12);
        const collarGeo = new THREE.CylinderGeometry(0.82, 0.82, 0.18, 12);
        const gaugeGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.1, 12);
        gaugeGeo.rotateX(Math.PI / 2);
        const dialMat = new THREE.MeshBasicMaterial({ color: 0xe6d6b8 });
        this.chapterDisposables.push(tankGeo, collarGeo, gaugeGeo, dialMat);

        const boilerXs: number[] = [];
        indoorBays.forEach((bx) => {
          ([-1, 1] as Array<-1 | 1>).forEach((side) => {
            if (isClockClaimed(bx, side)) return;
            boilerXs.push(bx + side * 2.94);
          });
        });

        if (boilerXs.length > 0) {
          const tanks = new THREE.InstancedMesh(tankGeo, this.mats.iron, boilerXs.length);
          const collars = new THREE.InstancedMesh(collarGeo, this.mats.brass, boilerXs.length);
          const gauges = new THREE.InstancedMesh(gaugeGeo, dialMat, boilerXs.length);

          boilerXs.forEach((tx, i) => {
            dummy.position.set(tx, 2.35, -4.34);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 0.42);
            dummy.updateMatrix();
            tanks.setMatrixAt(i, dummy.matrix);

            dummy.position.set(tx, 3.8, -4.34);
            dummy.updateMatrix();
            collars.setMatrixAt(i, dummy.matrix);

            dummy.position.set(tx, 2.7, -4.01);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            gauges.setMatrixAt(i, dummy.matrix);
          });
          tanks.instanceMatrix.needsUpdate = true;
          collars.instanceMatrix.needsUpdate = true;
          gauges.instanceMatrix.needsUpdate = true;
          this.levelGroup.add(tanks, collars, gauges);
        }
      } else if (chapterIdx === 2) {
        // Act III · Clockwork Belfry: Roman clockfaces, rotating bronze gears & swinging pendulums
        const faceRimGeo = new THREE.TorusGeometry(0.95, 0.11, 8, 24);
        const faceDiscGeo = new THREE.CircleGeometry(0.9, 28);
        const handGeo = new THREE.BoxGeometry(0.08, 0.68, 0.06);
        const pendRodGeo = new THREE.BoxGeometry(0.09, 3.1, 0.08);
        const pendBobGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.12, 18);
        pendBobGeo.rotateX(Math.PI / 2);
        const dialTex = getRomanClockTexture();
        const faceMat = new THREE.MeshStandardMaterial({
          map: dialTex,
          color: 0xf4e4be,
          emissive: 0x8a5d20,
          emissiveMap: dialTex,
          emissiveIntensity: 0.38,
          roughness: 0.46,
        });
        this.chapterDisposables.push(faceRimGeo, faceDiscGeo, handGeo, pendRodGeo, pendBobGeo, faceMat);

        indoorBays.forEach((bx, idx) => {
          ([-1, 1] as Array<-1 | 1>).forEach((side, subIdx) => {
            if (isClockClaimed(bx, side)) return;
            const cx = bx + side * 2.94;
            if (isSlotObstructed(cx)) return;
            const rim = new THREE.Mesh(faceRimGeo, this.mats.brass);
            rim.position.set(cx, 4.75, -4.18);
            const disc = new THREE.Mesh(faceDiscGeo, faceMat);
            disc.position.set(cx, 4.75, -4.2);
            const hand = new THREE.Mesh(handGeo, this.mats.iron);
            hand.position.set(cx, 4.75, -4.14);
            this.levelGroup.add(rim, disc, hand);
            this.wallCogs.push({ mesh: hand, speed: subIdx === 0 ? 0.55 : -0.85 });

            if ((idx + subIdx) % 2 === 0) {
              const cog = createGearWheelMesh(1.05, this.mats);
              cog.rotation.x = 0;
              cog.scale.set(1, 1, 0.14);
              cog.position.set(cx, 2.35, -4.28);
              this.levelGroup.add(cog);
              this.wallCogs.push({ mesh: cog, speed: 0.42 * (subIdx === 0 ? 1 : -1) });
            } else {
              const pendGroup = new THREE.Group();
              pendGroup.position.set(cx, 3.8, -4.22);
              const rod = new THREE.Mesh(pendRodGeo, this.mats.brass);
              rod.position.y = -1.55;
              const bob = new THREE.Mesh(pendBobGeo, this.mats.brass);
              bob.position.y = -2.95;
              pendGroup.add(rod, bob);
              this.levelGroup.add(pendGroup);
              this.wallPendulums.push({ mesh: pendGroup, phase: idx * 0.9, amp: 0.18, speed: 1.85 });
            }
          });
        });
      } else if (chapterIdx === 3) {
        // Act IV · Dollmaker's Archive: Floor-to-ceiling library bookcases & porcelain doll vitrines
        const caseGeo = new THREE.BoxGeometry(2.35, 5.4, 0.36);
        const shelfGeo = new THREE.BoxGeometry(2.15, 0.1, 0.38);
        const bookRowGeo = new THREE.BoxGeometry(2.02, 0.62, 0.28);
        const vitrineGlowGeo = new THREE.PlaneGeometry(1.1, 1.4);
        const bookMat = new THREE.MeshStandardMaterial({ color: 0x3b222a, roughness: 0.85 });
        const vitrineMat = new THREE.MeshBasicMaterial({ color: 0x5c4c78 });
        this.chapterDisposables.push(caseGeo, shelfGeo, bookRowGeo, vitrineGlowGeo, bookMat, vitrineMat);

        const caseXs: number[] = [];
        indoorBays.forEach((bx) => {
          ([-1, 1] as Array<-1 | 1>).forEach((side) => {
            if (isClockClaimed(bx, side)) return;
            caseXs.push(bx + side * 2.94);
          });
        });

        const cases = new THREE.InstancedMesh(caseGeo, this.mats.woodDark, Math.max(1, caseXs.length));
        const shelves = new THREE.InstancedMesh(shelfGeo, this.mats.wood, Math.max(1, caseXs.length * 4));
        const books = new THREE.InstancedMesh(bookRowGeo, bookMat, Math.max(1, caseXs.length * 4));
        const vitrines = new THREE.InstancedMesh(vitrineGlowGeo, vitrineMat, indoorBays.length);

        caseXs.forEach((cx, ci) => {
          dummy.position.set(cx, 2.7, -4.24);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          cases.setMatrixAt(ci, dummy.matrix);

          for (let s = 0; s < 4; s++) {
            const si = ci * 4 + s;
            const sy = 1.0 + s * 1.15;
            dummy.position.set(cx, sy, -4.18);
            dummy.updateMatrix();
            shelves.setMatrixAt(si, dummy.matrix);

            dummy.position.set(cx, sy + 0.36, -4.16);
            dummy.updateMatrix();
            books.setMatrixAt(si, dummy.matrix);
          }
        });
        indoorBays.forEach((bx, idx) => {
          dummy.position.set(bx, 2.95, -4.28);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          vitrines.setMatrixAt(idx, dummy.matrix);
        });
        cases.instanceMatrix.needsUpdate = true;
        shelves.instanceMatrix.needsUpdate = true;
        books.instanceMatrix.needsUpdate = true;
        vitrines.instanceMatrix.needsUpdate = true;
        this.levelGroup.add(cases, shelves, books, vitrines);
      } else if (chapterIdx === 4) {
        // Act V · Pale Conservatory: Glasshouse iron mullions & hanging fern clusters
        const vBarGeo = new THREE.BoxGeometry(0.14, 7.6, 0.18);
        const hBarGeo = new THREE.BoxGeometry(10.0, 0.14, 0.18);
        const potGeo = new THREE.CylinderGeometry(0.45, 0.32, 0.72, 8);
        const fernGeo = new THREE.DodecahedronGeometry(0.78, 0);
        const fernMat = new THREE.MeshStandardMaterial({ color: 0x1e4036, roughness: 0.92 });
        this.chapterDisposables.push(vBarGeo, hBarGeo, potGeo, fernGeo, fernMat);

        const fernSlotList: Array<{ x: number; side: -1 | 1 }> = [];
        indoorBays.forEach((bx) => {
          ([-1, 1] as Array<-1 | 1>).forEach((side) => {
            if (isClockClaimed(bx, side)) return;
            fernSlotList.push({ x: bx + side * 2.94, side });
          });
        });

        const vBars = new THREE.InstancedMesh(vBarGeo, this.mats.iron, indoorBays.length * 4);
        const hBars = new THREE.InstancedMesh(hBarGeo, this.mats.iron, indoorBays.length * 3);
        const pots = new THREE.InstancedMesh(potGeo, this.mats.stone, Math.max(1, fernSlotList.length));
        const ferns = new THREE.InstancedMesh(fernGeo, fernMat, Math.max(1, fernSlotList.length * 2));

        indoorBays.forEach((bx, idx) => {
          [-3.8, -1.35, 1.35, 3.8].forEach((mx, mIdx) => {
            dummy.position.set(bx + mx, 3.8, -4.38);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            vBars.setMatrixAt(idx * 4 + mIdx, dummy.matrix);
          });
          [2.2, 4.4, 6.6].forEach((hy, hIdx) => {
            dummy.position.set(bx, hy, -4.38);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            hBars.setMatrixAt(idx * 3 + hIdx, dummy.matrix);
          });
        });
        fernSlotList.forEach((slot, fi) => {
          dummy.position.set(slot.x, 1.65, -4.16);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          pots.setMatrixAt(fi, dummy.matrix);

          dummy.position.set(slot.x, 2.35, -4.12);
          dummy.scale.set(1.25, 0.85, 0.75);
          dummy.updateMatrix();
          ferns.setMatrixAt(fi * 2, dummy.matrix);

          dummy.position.set(slot.x + (slot.side === -1 ? 0.35 : -0.35), 5.6, -4.2);
          dummy.scale.set(1.05, 1.25, 0.65);
          dummy.updateMatrix();
          ferns.setMatrixAt(fi * 2 + 1, dummy.matrix);
        });
        vBars.instanceMatrix.needsUpdate = true;
        hBars.instanceMatrix.needsUpdate = true;
        pots.instanceMatrix.needsUpdate = true;
        ferns.instanceMatrix.needsUpdate = true;
        this.levelGroup.add(vBars, hBars, pots, ferns);
      } else if (chapterIdx === 5) {
        // Act VI · Grand Spire: Suspended bronze sanctuary bells along the spire rafters
        const bellSkirtGeo = new THREE.CylinderGeometry(0.45, 0.82, 1.15, 14);
        const bellCrownGeo = new THREE.CylinderGeometry(0.18, 0.45, 0.25, 10);
        this.chapterDisposables.push(bellSkirtGeo, bellCrownGeo);

        indoorBays.forEach((bx, idx) => {
          ([-1, 1] as Array<-1 | 1>).forEach((side, subIdx) => {
            if (isClockClaimed(bx, side)) return;
            const bellPivot = new THREE.Group();
            bellPivot.position.set(bx + side * 2.94, 6.2, -4.14);
            const skirt = new THREE.Mesh(bellSkirtGeo, this.mats.brass);
            skirt.position.y = -0.8;
            const crown = new THREE.Mesh(bellCrownGeo, this.mats.iron);
            crown.position.y = -0.15;
            bellPivot.add(skirt, crown);
            this.levelGroup.add(bellPivot);
            this.wallPendulums.push({
              mesh: bellPivot,
              phase: idx * 1.1 + subIdx * 0.6,
              amp: 0.08,
              speed: 1.25,
            });
          });
        });
      }

      // Mount the reserved unobstructed animated 3D wall clocks cleanly in front of the open wall bay
      placedClocks.forEach((slot, idx) => {
        const wallClock = createWallClockMesh(this.mats, slot.scale, true);
        wallClock.group.position.set(slot.x, slot.y, slot.z);
        this.levelGroup.add(wallClock.group);
        this.decorClocks.push({
          hourHand: wallClock.hourHand,
          minuteHand: wallClock.minuteHand,
          pendulum: wallClock.pendulum,
          speed: idx === 0 ? 0.72 + chapterIdx * 0.08 : 0.95,
          phase: chapterIdx * 0.7 + idx * 1.4,
        });
      });
    }

    // Act VI Moonlit Pier Seaward Details (outdoor water shimmer + dock pilings)
    if (chapterIdx === 5 && outdoorBays.length > 0) {
      const seaW = span + 60;
      const seaGeo = new THREE.PlaneGeometry(seaW, 44);
      seaGeo.rotateX(-Math.PI / 2);
      const seaMat = new THREE.MeshStandardMaterial({
        color: 0x0b1a2b,
        roughness: 0.16,
        metalness: 0.78,
      });
      const seaMesh = new THREE.Mesh(seaGeo, seaMat);
      seaMesh.position.set(centerX + 40, -2.15, -14);
      this.chapterDisposables.push(seaGeo, seaMat);
      this.levelGroup.add(seaMesh);

      const pilingGeo = new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8);
      this.chapterDisposables.push(pilingGeo);
      const pierBays = outdoorBays.filter((bx) => bx >= 140);
      if (pierBays.length > 0) {
        const pilings = new THREE.InstancedMesh(pilingGeo, this.mats.woodDark, pierBays.length * 2);
        pierBays.forEach((bx, idx) => {
          [-3.2, 2.2].forEach((ox, subIdx) => {
            dummy.position.set(bx + ox, -0.35, -4.65);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            pilings.setMatrixAt(idx * 2 + subIdx, dummy.matrix);
          });
        });
        pilings.instanceMatrix.needsUpdate = true;
        this.levelGroup.add(pilings);
      }
    }

    // Upgraded architectural details for indoor pillars (plinths, flutes, collars, abacus capitals)
    const pilPlinthGeo = new THREE.BoxGeometry(1.18, 0.52, 1.32);
    const pilBaseRingGeo = new THREE.BoxGeometry(1.04, 0.16, 1.18);
    const pilFluteGeo = new THREE.BoxGeometry(0.11, 5.2, 0.07);
    const pilBrassBandGeo = new THREE.BoxGeometry(0.96, 0.12, 1.12);
    const pilAbacusGeo = new THREE.BoxGeometry(1.34, 0.16, 1.38);

    // Upgraded realistic Victorian wrought-iron courtyard streetlamp geometries
    const lampStonePlinthGeo = new THREE.CylinderGeometry(0.24, 0.31, 0.42, 8);
    const lampBaseConeGeo = new THREE.CylinderGeometry(0.13, 0.22, 0.56, 10);
    const lampPostGeo = new THREE.CylinderGeometry(0.052, 0.088, 3.05, 12);
    const lampCollarGeo = new THREE.TorusGeometry(0.095, 0.024, 8, 16);
    lampCollarGeo.rotateX(Math.PI / 2);
    const lampScrollCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.22, 0.0),
      new THREE.Vector3(0, 3.55, 0.18),
      new THREE.Vector3(0, 3.74, 0.42),
      new THREE.Vector3(0, 3.56, 0.56),
    ]);
    const lampScrollArmGeo = new THREE.TubeGeometry(lampScrollCurve, 14, 0.032, 8, false);
    const lampBraceCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.86, 0.06),
      new THREE.Vector3(0, 3.16, 0.18),
      new THREE.Vector3(0, 3.24, 0.36),
      new THREE.Vector3(0, 3.48, 0.42),
    ]);
    const lampBraceGeo = new THREE.TubeGeometry(lampBraceCurve, 10, 0.018, 6, false);
    const lampCageTopGeo = new THREE.ConeGeometry(0.26, 0.24, 6);
    const lampCageBaseGeo = new THREE.CylinderGeometry(0.12, 0.05, 0.14, 6);
    const lampFinialGeo = new THREE.SphereGeometry(0.045, 8, 6);
    const lampGlassCageGeo = new THREE.CylinderGeometry(0.2, 0.13, 0.36, 6);
    const lampStrutGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.38, 6);
    const lampMantleGeo = new THREE.SphereGeometry(0.075, 10, 8);
    const lampGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffdfab,
      transparent: true,
      opacity: 0.42,
      roughness: 0.12,
      metalness: 0.05,
    });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd07a });
    this.chapterDisposables.push(
      pilPlinthGeo,
      pilBaseRingGeo,
      pilFluteGeo,
      pilBrassBandGeo,
      pilAbacusGeo,
      lampStonePlinthGeo,
      lampBaseConeGeo,
      lampPostGeo,
      lampCollarGeo,
      lampScrollArmGeo,
      lampBraceGeo,
      lampCageTopGeo,
      lampCageBaseGeo,
      lampFinialGeo,
      lampGlassCageGeo,
      lampStrutGeo,
      lampMantleGeo,
      lampGlassMat,
      lampGlowMat
    );

    let pillarIdx = 0;
    for (let px = world.bounds.minX - 2; px <= world.bounds.maxX + 2; px += 10) {
      const outdoorPillar = isOutdoorX(px);
      if (!outdoorPillar) {
        const pillarGroup = new THREE.Group();
        pillarGroup.position.set(px, 0, -4.0);

        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(0, 3.5, 0);
        pillar.receiveShadow = true;
        pillar.castShadow = false;
        pillarGroup.add(pillar);

        const plinth = new THREE.Mesh(pilPlinthGeo, pillarMat);
        plinth.position.set(0, 0.26, 0.02);
        const baseRing = new THREE.Mesh(pilBaseRingGeo, this.mats.brass);
        baseRing.position.set(0, 0.58, 0.02);
        const midBand = new THREE.Mesh(pilBrassBandGeo, this.mats.brass);
        midBand.position.set(0, 3.25, 0.02);
        const pilCap = new THREE.Mesh(capGeo, pillarMat);
        pilCap.position.set(0, 6.2, 0.04);
        const abacus = new THREE.Mesh(pilAbacusGeo, pillarMat);
        abacus.position.set(0, 6.46, 0.05);
        pillarGroup.add(plinth, baseRing, midBand, pilCap, abacus);

        for (const fx of [-0.26, 0, 0.26]) {
          const flute = new THREE.Mesh(pilFluteGeo, pillarMat);
          flute.position.set(fx, 3.35, 0.54);
          pillarGroup.add(flute);
        }

        this.levelGroup.add(pillarGroup);

        // Solid AABB collider so player & monsters cannot walk through pillars
        this.pillarSolidBoxes.push({
          x1: px - 0.56,
          x2: px + 0.56,
          y1: 0,
          y2: 12.0,
          z1: -4.65,
          z2: -3.38,
          noClimb: true,
        });

        // Alternating brass wall sconces with pooled warm flickering firelight
        if (pillarIdx % 2 === 0) {
          const sconce = createWallSconceMesh(this.mats);
          sconce.group.position.set(px, 2.55, -3.42);
          this.levelGroup.add(sconce.group);
          const sAnchor: LocalLightAnchor = {
            x: px,
            y: 2.9,
            z: -2.92,
            color: 0xff9b3a,
            intensity: 2.0,
            distance: 6.8,
            decay: 1.65,
            active: true,
          };
          this.localLights.push(sAnchor);
          this.sconceFlames.push({
            flame: sconce.flame,
            lightAnchor: sAnchor,
            phase: pillarIdx * 1.7,
            baseIntensity: 2.0,
          });
        }
      } else if (pillarIdx % 2 === 0) {
        // Ornate Victorian wrought-iron courtyard streetlamp with scroll arm & hexagonal glass lantern
        const lampGroup = new THREE.Group();
        lampGroup.position.set(px, 0, -4.12);

        const stonePlinth = new THREE.Mesh(lampStonePlinthGeo, this.mats.stone);
        stonePlinth.position.y = 0.21;
        const baseCone = new THREE.Mesh(lampBaseConeGeo, this.mats.iron);
        baseCone.position.y = 0.7;
        const post = new THREE.Mesh(lampPostGeo, this.mats.iron);
        post.position.y = 2.15;
        const lowerCollar = new THREE.Mesh(lampCollarGeo, this.mats.brass);
        lowerCollar.position.y = 1.02;
        const midCollar = new THREE.Mesh(lampCollarGeo, this.mats.brass);
        midCollar.position.y = 2.45;
        const scrollArm = new THREE.Mesh(lampScrollArmGeo, this.mats.iron);
        const scrollBrace = new THREE.Mesh(lampBraceGeo, this.mats.iron);

        const lanternGroup = new THREE.Group();
        lanternGroup.position.set(0, 3.28, 0.56);
        const glassCage = new THREE.Mesh(lampGlassCageGeo, lampGlassMat);
        const roof = new THREE.Mesh(lampCageTopGeo, this.mats.brass);
        roof.position.y = 0.28;
        const finial = new THREE.Mesh(lampFinialGeo, this.mats.brass);
        finial.position.y = 0.43;
        const lowerDish = new THREE.Mesh(lampCageBaseGeo, this.mats.iron);
        lowerDish.position.y = -0.23;
        const mantle = new THREE.Mesh(lampMantleGeo, lampGlowMat);
        mantle.position.y = 0.02;
        lanternGroup.add(glassCage, roof, finial, lowerDish, mantle);

        for (let si = 0; si < 6; si++) {
          const ang = (si / 6) * Math.PI * 2;
          const strut = new THREE.Mesh(lampStrutGeo, this.mats.iron);
          strut.position.set(Math.cos(ang) * 0.175, 0, Math.sin(ang) * 0.175);
          strut.rotation.z = -Math.cos(ang) * 0.18;
          strut.rotation.x = Math.sin(ang) * 0.18;
          lanternGroup.add(strut);
        }

        lampGroup.add(stonePlinth, baseCone, post, lowerCollar, midCollar, scrollArm, scrollBrace, lanternGroup);
        this.levelGroup.add(lampGroup);

        // Solid AABB collider around streetlamp post
        this.pillarSolidBoxes.push({
          x1: px - 0.34,
          x2: px + 0.34,
          y1: 0,
          y2: 4.1,
          z1: -4.46,
          z2: -3.78,
          noClimb: true,
        });

        const lAnchor: LocalLightAnchor = {
          x: px,
          y: 3.26,
          z: -3.52,
          color: 0xffaa4c,
          intensity: 2.35,
          distance: 8.6,
          decay: 1.55,
          active: true,
        };
        this.localLights.push(lAnchor);
        this.sconceFlames.push({
          flame: mantle,
          lightAnchor: lAnchor,
          phase: pillarIdx * 1.4,
          baseIntensity: 2.35,
        });
      }
      pillarIdx++;

      if (!isOutdoorX(px + 5.0)) {
        const win = createGothicWindow(this.mats);
        win.position.set(px + 5.0, 4.6, -4.29);
        this.levelGroup.add(win);
      }
    }

    for (let fx = world.bounds.minX + 5; fx <= world.bounds.maxX; fx += 19) {
      if (isOutdoorX(fx)) continue;
      const fgPost = new THREE.Mesh(fgBeamGeo, this.mats.woodDark);
      fgPost.position.set(fx, 4.0, 6.45);
      this.levelGroup.add(fgPost);

      const fgBracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 1.8), this.mats.woodDark);
      fgBracket.position.set(fx, 6.8, 5.65);
      this.chapterDisposables.push(fgBracket.geometry);
      this.levelGroup.add(fgBracket);
    }

    // Chandeliers with warm flame flicker outdoors suppressed (moonlit ambient outside)
    world.decorLights.forEach((dl, idx) => {
      const outdoorLight = isOutdoorX(dl.x);
      const holder = new THREE.Group();
      holder.position.set(dl.x, dl.y, dl.z);
      const isWarmFire = (dl.color & 0xff0000) >= 0xd00000;
      const baseInt = dl.intensity * (outdoorLight ? 0.28 : isWarmFire ? 0.32 : 0.36);
      const dAnchor: LocalLightAnchor = {
        x: dl.x,
        y: dl.y - 0.7,
        z: dl.z + 0.5,
        color: outdoorLight && isWarmFire ? atmo.moonColor : dl.color,
        intensity: baseInt,
        distance: dl.distance * (outdoorLight ? 0.95 : 0.82),
        decay: 1.65,
        active: true,
      };
      this.localLights.push(dAnchor);

      if (dl.swing && !outdoorLight) {
        const chand = createChandelierMesh(this.mats);
        // Hang slightly lower so jumping from the floor lets Mote catch and swing on the iron ring
        const ringY = Math.max(3.55, Math.min(4.05, dl.y - 1.85));
        const armLength = Math.max(1.6, dl.y - ringY);
        chand.group.position.y = -armLength;
        holder.add(chand.group);
        this.swingLights.push({ group: holder, phase: idx * 1.1 });
        this.swingChandeliers.push({
          holder,
          pivotX: dl.x,
          pivotY: dl.y,
          pivotZ: dl.z,
          armLength,
          angle: 0,
          angVel: 0,
          phase: idx * 1.1,
        });
        chand.flames.forEach((cf, cIdx) => {
          this.sconceFlames.push({
            flame: cf,
            lightAnchor: cIdx === 0 ? dAnchor : undefined,
            phase: idx * 1.3 + cIdx * 0.9,
            baseIntensity: baseInt,
          });
        });
      }
      this.levelGroup.add(holder);
    });

    // Platforms
    world.platforms.forEach((p) => {
      const depth = p.d ?? 6.8;
      const pz = p.z ?? 0.65;
      const mat =
        p.material === 'wood'
          ? depth > 4
            ? this.mats.woodFloor
            : this.mats.wood
          : p.material === 'iron'
            ? this.mats.iron
            : p.material === 'brass'
              ? this.mats.brass
              : this.mats.stone;

      let mesh: THREE.Object3D;
      let driveGears: THREE.Object3D[] | undefined;
      if (p.isGear) {
        const rawRadius = p.gearRadius ?? 1.7;
        const maxVisualRadius = Math.min(p.w, depth) * 0.49;
        const outerExtent = rawRadius + 0.33;
        const xzScale = Math.min(1, maxVisualRadius / outerExtent);
        const gear = createGearWheelMesh(rawRadius, this.mats);
        gear.rotation.x = Math.PI / 2;
        gear.scale.set(xzScale, xzScale, 0.11);
        gear.position.y = -p.h * 0.22;

        const capGeo = new THREE.BoxGeometry(p.w, p.h * 0.52, depth);
        const hubGeo = new THREE.CylinderGeometry(
          Math.min(p.w, depth) * 0.28,
          Math.min(p.w, depth) * 0.34,
          p.h * 0.42,
          16
        );
        this.chapterDisposables.push(capGeo, hubGeo);

        const cap = new THREE.Mesh(capGeo, this.mats.brass);
        cap.position.y = p.h * 0.24;
        cap.castShadow = true;
        cap.receiveShadow = true;

        const baseHub = new THREE.Mesh(hubGeo, this.mats.iron);
        baseHub.position.y = -p.h * 0.28;
        baseHub.castShadow = true;
        baseHub.receiveShadow = true;

        const wrap = new THREE.Group();
        wrap.add(gear, cap, baseHub);
        wrap.position.set(p.x, p.y, pz);
        mesh = wrap;
      } else if (p.isMoving) {
        // Gear-driven mechanical carriage platform with rotating drive gears and guide rail track
        const wrap = new THREE.Group();
        const geo = new THREE.BoxGeometry(p.w, p.h, depth);
        const rimGeo = new THREE.BoxGeometry(p.w + 0.16, p.h * 0.34, depth + 0.12);
        this.chapterDisposables.push(geo, rimGeo);

        const deck = new THREE.Mesh(geo, mat);
        deck.castShadow = true;
        deck.receiveShadow = true;
        const rim = new THREE.Mesh(rimGeo, this.mats.brass);
        rim.position.y = -p.h * 0.24;
        wrap.add(deck, rim);

        const gearRadius = Math.max(0.48, Math.min(0.82, Math.min(p.w, depth) * 0.26));
        const gL = createGearWheelMesh(gearRadius, this.mats);
        gL.scale.set(1, 1, 0.18);
        gL.position.set(-p.w * 0.28, -p.h * 0.62, -depth * 0.38);
        const gR = createGearWheelMesh(gearRadius, this.mats);
        gR.scale.set(1, 1, 0.18);
        gR.position.set(p.w * 0.28, -p.h * 0.62, -depth * 0.38);
        const gFront = createGearWheelMesh(gearRadius * 0.82, this.mats);
        gFront.scale.set(1, 1, 0.15);
        gFront.position.set(0, -p.h * 0.56, depth * 0.48);
        wrap.add(gL, gR, gFront);
        driveGears = [gL, gR, gFront];

        // Stationary guide track showing the gear rail pushing up/down or side-to-side
        const range = p.moveRange ?? 1.5;
        const railLen = range * 2 + (p.moveAxis === 'x' ? p.w * 0.85 : p.h + 1.8);
        const railGeo =
          p.moveAxis === 'x'
            ? new THREE.BoxGeometry(railLen, 0.22, 0.22)
            : new THREE.BoxGeometry(0.24, railLen, 0.24);
        this.chapterDisposables.push(railGeo);
        const rail = new THREE.Mesh(railGeo, this.mats.iron);
        rail.position.set(p.x, p.y - (p.moveAxis === 'x' ? p.h * 0.68 : 0.45), pz - depth * 0.52);
        this.levelGroup.add(rail);

        // End-cap brass collars on guide rail
        const capGeo = new THREE.BoxGeometry(0.38, 0.38, 0.34);
        this.chapterDisposables.push(capGeo);
        [-1, 1].forEach((dir) => {
          const capEnd = new THREE.Mesh(capGeo, this.mats.brass);
          if (p.moveAxis === 'x') {
            capEnd.position.set(p.x + dir * (railLen * 0.5), rail.position.y, rail.position.z);
          } else {
            capEnd.position.set(p.x, rail.position.y + dir * (railLen * 0.5), rail.position.z);
          }
          this.levelGroup.add(capEnd);
        });

        wrap.position.set(p.x, p.y, pz);
        mesh = wrap;
      } else {
        const geo = new THREE.BoxGeometry(p.w, p.h, depth);
        this.chapterDisposables.push(geo);
        const m = new THREE.Mesh(geo, mat);
        m.position.set(p.x, p.y, pz);
        m.castShadow = true;
        m.receiveShadow = true;
        mesh = m;

        // Add architectural support brackets under indoor shelves, or vertical iron stilts outdoors
        if (!p.isMoving && !p.requiresPuzzleId && p.y > 1.2) {
          if (isOutdoorX(p.x)) {
            const topUnderY = p.y - p.h * 0.5;
            const postH = Math.max(0.5, topUnderY);
            const postGeo = new THREE.BoxGeometry(0.24, postH, 0.24);
            this.chapterDisposables.push(postGeo);
            [-p.w * 0.38, p.w * 0.38].forEach((bx) => {
              const post = new THREE.Mesh(postGeo, this.mats.iron);
              post.position.set(p.x + bx, topUnderY - postH * 0.5, pz - depth * 0.36);
              post.castShadow = true;
              this.levelGroup.add(post);
            });
          } else {
            const wallAnchorZ = -4.42;
            const shelfAttachZ = pz - depth * 0.28;
            const braceLen = Math.max(0.85, shelfAttachZ - wallAnchorZ);
            const bracketGeo = new THREE.BoxGeometry(0.24, 0.48, braceLen);
            this.chapterDisposables.push(bracketGeo);
            [-p.w * 0.36, p.w * 0.36].forEach((bx) => {
              const br = new THREE.Mesh(bracketGeo, this.mats.iron);
              br.position.set(p.x + bx, p.y - p.h * 0.5 - 0.22, (wallAnchorZ + shelfAttachZ) * 0.5);
              br.castShadow = true;
              this.levelGroup.add(br);
            });
          }
        }
      }

      const initX =
        p.requiresPuzzleId && !this.isPuzzleSolved(p.requiresPuzzleId)
          ? p.x + (p.bridgeOffsetX ?? 0)
          : p.x;
      const initY =
        p.requiresPuzzleId && !this.isPuzzleSolved(p.requiresPuzzleId)
          ? p.y + (p.bridgeOffsetY ?? 0)
          : p.y;
      mesh.position.set(initX, initY, pz);
      this.levelGroup.add(mesh);
      this.platforms.push({
        def: p,
        mesh,
        curX: initX,
        curY: initY,
        curZ: pz,
        prevX: initX,
        prevY: initY,
        d: depth,
        driveGears,
      });
    });

    // Ladders & Chains
    world.ladders.forEach((lad) => {
      const height = lad.yTop - lad.yBottom;
      const lz = lad.z ?? -0.1;
      const g = new THREE.Group();
      g.position.set(lad.x, lad.yBottom, lz);
      if (lad.kind === 'chain') {
        const linkGeo = new THREE.TorusGeometry(0.11, 0.032, 6, 10);
        this.chapterDisposables.push(linkGeo);
        const count = Math.max(4, Math.floor(height / 0.28));
        for (let i = 0; i < count; i++) {
          const link = new THREE.Mesh(linkGeo, this.mats.iron);
          link.position.y = 0.16 + i * 0.28;
          link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
          g.add(link);
        }
      } else {
        const railGeo = new THREE.BoxGeometry(0.08, height, 0.08);
        const rungGeo = new THREE.BoxGeometry(0.55, 0.06, 0.06);
        this.chapterDisposables.push(railGeo, rungGeo);
        const rL = new THREE.Mesh(railGeo, this.mats.woodDark);
        rL.position.set(-0.26, height / 2, 0);
        const rR = rL.clone();
        rR.position.x = 0.26;
        g.add(rL, rR);
        const rungs = Math.floor(height / 0.42);
        for (let i = 0; i < rungs; i++) {
          const rung = new THREE.Mesh(rungGeo, this.mats.wood);
          rung.position.set(0, 0.25 + i * 0.42, 0);
          g.add(rung);
        }
      }
      this.levelGroup.add(g);
    });

    // Hideaways & Interactive Tabletop Props
    const spawnTableProp = (kind: TablePropKind, x: number, y: number, z: number) => {
      const built = createTablePropMesh(kind, this.mats);
      built.group.position.set(x, y, z);
      this.levelGroup.add(built.group);
      let lightAnchor: LocalLightAnchor | undefined;
      if (kind === 'candlestick') {
        lightAnchor = {
          x,
          y: y + 0.62,
          z: z + 0.12,
          color: 0xff9b3a,
          intensity: 1.15,
          distance: 4.2,
          decay: 1.75,
          active: true,
        };
        this.localLights.push(lightAnchor);
      }
      this.tableProps.push({
        kind,
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        tiltAngle: 0,
        tiltTarget: 0,
        tiltDirX: 1,
        tiltDirZ: 0,
        radius: built.radius,
        height: built.height,
        state: 'standing',
        falling: false,
        fallPeakY: y,
        breakable: kind !== 'candlestick',
        shatterKind: kind === 'bottle' ? 'glass' : 'ceramic',
        group: built.group,
        tiltPivot: built.tiltPivot,
        flame: built.flame,
        lightAnchor,
      });
    };

    world.hideaways.forEach((h) => {
      const hz = h.z ?? -0.35;
      const hd = h.d ?? 2.6;
      const mesh = createHideawayMesh(h.w, h.h, hd, h.kind, this.mats);
      mesh.position.set(h.x, h.y, hz);
      this.levelGroup.add(mesh);

      if (h.kind === 'table') {
        const topY = h.y + h.h + 0.24;
        spawnTableProp('plate', h.x - h.w * 0.26, topY, hz + 0.3);
        spawnTableProp('bottle', h.x - h.w * 0.1, topY, hz - 0.25);
        spawnTableProp('candlestick', h.x + 0.12, topY, hz + 0.12);
        spawnTableProp('mug', h.x + h.w * 0.22, topY, hz - 0.18);
        spawnTableProp('teapot', h.x + h.w * 0.31, topY, hz + 0.28);
      }
    });

    // Extra props on Act I dining sideboard & trestle
    if (this.currentChapterIndex === 0) {
      spawnTableProp('bottle', 15.8, 2.225, -0.45);
      spawnTableProp('plate', 18.4, 2.225, -0.2);
      spawnTableProp('mug', 25.8, 3.74, -0.35);
      spawnTableProp('bottle', 29.0, 3.74, -0.55);
    }

    // Crates
    world.crates.forEach((c) => {
      const cz = c.z ?? 0.1;
      const built = createCrateMesh(c.size, c.kind, this.mats);
      built.group.position.set(c.x, c.y, cz);
      this.levelGroup.add(built.group);
      this.crates.push({
        id: c.id,
        x: c.x,
        y: c.y,
        z: cz,
        vx: 0,
        vy: 0,
        vz: 0,
        size: c.size,
        mesh: built.group,
        wheels: built.wheels,
      });
    });

    // Helper for brass conduit pipes connecting puzzles cleanly to their target gates
    const addConduit = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
      const a = new THREE.Vector3(x1, y1, z1);
      const b = new THREE.Vector3(x2, y2, z2);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b);
      if (len < 0.05) return;
      const pipeGeo = new THREE.CylinderGeometry(0.048, 0.048, len, 8);
      this.chapterDisposables.push(pipeGeo);
      const pipe = new THREE.Mesh(pipeGeo, this.mats.brass);
      pipe.position.copy(mid);
      pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      this.levelGroup.add(pipe);
    };

    // Pressure Plates (recessed spring mechanism + brass floor conduit to target gate)
    world.plates.forEach((pl) => {
      const pz = pl.z ?? 0.2;
      const pd = pl.d ?? 2.2;
      const built = createPressurePlateMesh(pl.w, pd, this.mats);
      built.group.position.set(pl.x, pl.y, pz);
      this.levelGroup.add(built.group);
      this.plates.push({
        id: pl.id,
        x: pl.x,
        y: pl.y,
        z: pz,
        w: pl.w,
        d: pd,
        pressed: false,
        plateTop: built.plateTop,
        indicator: built.indicator,
      });

      const targetGate = world.gates.find((g) => g.id === pl.targetGateId);
      if (targetGate) {
        addConduit(pl.x, pl.y + 0.05, pz - pd * 0.45, pl.x, pl.y + 0.05, -3.75);
        addConduit(pl.x, pl.y + 0.05, -3.75, targetGate.x, targetGate.yClosed + 0.05, -3.75);
      }
    });

    // Levers + Brass Control Conduits to target Gate or Powered Platform
    world.levers.forEach((lv) => {
      const lz = lv.z ?? -0.5;
      const built = createLeverMesh(this.mats);
      built.group.position.set(lv.x, lv.y, lz);
      this.levelGroup.add(built.group);
      const activated =
        !lv.timedDuration && restoreFromSave && this.progress.activatedLevers.includes(lv.id);
      if (activated) {
        (built.indicator.material as THREE.MeshBasicMaterial).color.setHex(0x63d471);
        built.armPivot.rotation.z = -0.55;
        built.cog.rotation.z = -0.55 * 2.2;
      }
      this.levers.push({
        id: lv.id,
        x: lv.x,
        y: lv.y,
        z: lz,
        targetId: lv.targetId,
        label: lv.label,
        activated,
        timedDuration: lv.timedDuration,
        remainingTime: 0,
        toggleGroup: lv.toggleGroup,
        shutoffVentIds: lv.shutoffVentIds,
        armPivot: built.armPivot,
        cog: built.cog,
        indicator: built.indicator,
      });

      const targetGate = world.gates.find((g) => g.id === lv.targetId);
      if (targetGate) {
        if (isOutdoorX(lv.x)) {
          addConduit(lv.x, lv.y + 0.15, lz, lv.x, 0.08, -4.08);
          addConduit(lv.x, 0.08, -4.08, targetGate.x, targetGate.yClosed + 0.08, -4.08);
        } else {
          addConduit(lv.x, lv.y + 0.25, lz, lv.x, lv.y + 0.25, -4.12);
          addConduit(lv.x, lv.y + 0.25, -4.12, targetGate.x, targetGate.yClosed + targetGate.h + 0.4, -4.12);
        }
      }
      const targetPlat = world.platforms.find((p) => p.requiresLeverId === lv.id);
      if (targetPlat) {
        if (isOutdoorX(lv.x)) {
          addConduit(lv.x, lv.y + 0.15, lz, lv.x, 0.08, -4.12);
          addConduit(lv.x, 0.08, -4.12, targetPlat.x, Math.max(0.08, targetPlat.y + 0.1), -4.12);
        } else {
          addConduit(lv.x, lv.y + 0.25, lz, lv.x, lv.y + 0.25, -4.18);
          addConduit(lv.x, lv.y + 0.25, -4.18, targetPlat.x, targetPlat.y + 0.2, -4.18);
        }
      }
      if (lv.shutoffVentIds && lv.shutoffVentIds.length > 0) {
        lv.shutoffVentIds.forEach((svId) => {
          const sv = world.steamVents.find((v) => v.id === svId);
          if (!sv) return;
          addConduit(lv.x, lv.y + 0.14, lz, lv.x, sv.y + 0.06, -3.9);
          addConduit(lv.x, sv.y + 0.06, -3.9, sv.x, sv.y + 0.06, -3.9);
          addConduit(sv.x, sv.y + 0.06, -3.9, sv.x, sv.y + 0.06, sv.z ?? 0.2);
        });
      }
    });

    // Mechanical Portcullis Gatehouses (pillars, guide tracks, bars, pulleys, chains, counterweight, lock)
    world.gates.forEach((gt) => {
      const plateIds =
        gt.requiresPlateIds && gt.requiresPlateIds.length > 0
          ? gt.requiresPlateIds
          : gt.requiresPlateId
            ? [gt.requiresPlateId]
            : [];
      const reqCount =
        gt.requiredLevers.length +
        plateIds.length +
        (gt.requiresKeyId ? 1 : 0) +
        (gt.requiresPuzzleId ? 1 : 0);
      const built = createGateAssembly(gt.w, gt.h, this.mats, reqCount, Boolean(gt.requiresKeyId));
      built.group.position.set(gt.x, gt.yClosed, 0);
      this.levelGroup.add(built.group);

      const unlockedByKey =
        !gt.requiresKeyId ||
        (restoreFromSave && this.progress.unlockedGates.includes(gt.id));

      this.gates.push({
        id: gt.id,
        x: gt.x,
        yClosed: gt.yClosed,
        yOpen: gt.yOpen,
        curY: gt.yClosed,
        w: gt.w,
        h: gt.h,
        requiredLevers: gt.requiredLevers,
        requiresPlateId: gt.requiresPlateId,
        requiresPlateIds: plateIds,
        invertPlate: Boolean(gt.invertPlate),
        invertedByLeverId: gt.invertedByLeverId,
        requiresKeyId: gt.requiresKeyId,
        requiresPuzzleId: gt.requiresPuzzleId,
        unlockedByKey,
        portcullis: built.portcullis,
        pulleyL: built.pulleyL,
        pulleyR: built.pulleyR,
        chainL: built.chainL,
        chainR: built.chainR,
        counterweight: built.counterweight,
        lockCylinder: built.lockCylinder,
        indicators: built.indicators,
      });
    });

    // Toxic Gas Vents (floor grates shooting billowing green gas plumes)
    world.steamVents.forEach((sv) => {
      const sz = sv.z ?? 0.2;
      const built = createSteamVentMesh(sv.direction, sv.length, this.mats);
      built.group.position.set(sv.x, sv.y + 0.02, sz);
      this.levelGroup.add(built.group);
      this.steamVents.push({
        ...sv,
        z: sz,
        active: false,
        puffs: built.puffs,
        warningSeep: built.warningSeep,
      });
    });

    const connectPuzzleConduit = (px: number, py: number, pz: number, puzzleId: string) => {
      const targetGate = world.gates.find((g) => g.requiresPuzzleId === puzzleId);
      if (targetGate) {
        addConduit(px, py + 0.08, pz, px, py + 0.08, -3.92);
        addConduit(px, py + 0.08, -3.92, targetGate.x, targetGate.yClosed + 0.08, -3.92);
      }
      const targetPlat = world.platforms.find((p) => p.requiresPuzzleId === puzzleId);
      if (targetPlat) {
        addConduit(px, py + 0.08, pz, px, 0.08, -3.96);
        addConduit(px, 0.08, -3.96, targetPlat.x, Math.max(0.08, targetPlat.y), -3.96);
      }
    };

    // Hearth / Furnace / Beacon Braziers (lit with Lighter)
    (world.braziers ?? []).forEach((bz) => {
      const bzz = bz.z ?? -0.5;
      const built = createBrazierMesh(this.mats);
      built.group.position.set(bz.x, bz.y, bzz);
      this.levelGroup.add(built.group);
      const lit = this.isPuzzleSolved(bz.puzzleId);
      built.flame.visible = lit;
      const lightAnchor: LocalLightAnchor = {
        x: bz.x,
        y: bz.y + 1.45,
        z: bzz + 0.15,
        color: 0xff8228,
        intensity: lit ? 2.6 : 0,
        distance: 6.5,
        decay: 1.65,
        active: lit,
      };
      this.localLights.push(lightAnchor);
      this.braziers.push({
        id: bz.id,
        puzzleId: bz.puzzleId,
        x: bz.x,
        y: bz.y,
        z: bzz,
        label: bz.label,
        lit,
        flame: built.flame,
        emberCore: built.emberCore,
        lightAnchor,
      });
      connectPuzzleConduit(bz.x, bz.y, bzz, bz.puzzleId);
    });

    // Burnable Thorny Briar Walls
    const savedBurnedBriars = new Set(restoreFromSave ? (this.progress.burnedBriars ?? []) : []);
    (world.briars ?? []).forEach((br) => {
      const bh = br.h ?? 3.8;
      const bd = br.d ?? 10.6;
      const built = createBriarBarrierMesh(bh, bd, this.mats);
      const bzz = br.z ?? 0.85;
      built.group.position.set(br.x, br.y, bzz);
      this.levelGroup.add(built.group);
      const burned = savedBurnedBriars.has(br.id);
      built.solidGroup.visible = !burned;
      built.burnedGroup.visible = burned;
      built.burnFlamesGroup.visible = false;
      const burnLightAnchor: LocalLightAnchor = {
        x: br.x,
        y: br.y + 1.8,
        z: bzz,
        color: 0xff6b22,
        intensity: 0,
        distance: 13,
        decay: 1.5,
        active: false,
      };
      this.localLights.push(burnLightAnchor);
      this.briars.push({
        id: br.id,
        x: br.x,
        y: br.y,
        h: bh,
        d: bd,
        burned,
        burning: false,
        burnProgress: burned ? 1 : 0,
        solidGroup: built.solidGroup,
        burnedGroup: built.burnedGroup,
        burnFlamesGroup: built.burnFlamesGroup,
        vineMat: built.vineMat,
        burnLightAnchor,
      });
    });

    // Coupled 3-Wheel Boiler Pipe Valves
    Object.entries(world.pipeInitialStates ?? {}).forEach(([pid, arr]) => {
      this.pipePuzzleStates[pid] = this.isPuzzleSolved(pid) ? arr.map(() => true) : [...arr];
    });
    (world.pipeValves ?? []).forEach((pv) => {
      const pvz = pv.z ?? -0.5;
      const built = createPipeValveMesh(this.mats);
      built.group.position.set(pv.x, pv.y, pvz);
      this.levelGroup.add(built.group);
      this.pipeValves.push({
        id: pv.id,
        puzzleId: pv.puzzleId,
        x: pv.x,
        y: pv.y,
        z: pvz,
        label: pv.label,
        toggles: pv.toggles,
        spinAngle: 0,
        targetSpin: 0,
        wheelPivot: built.wheelPivot,
        bulbs: built.bulbs,
      });
      connectPuzzleConduit(pv.x, pv.y, pvz, pv.puzzleId);
    });
    Object.keys(this.pipePuzzleStates).forEach((pid) => this.syncPipeValveVisuals(pid));

    // Tuned Musical Chime Bells
    (world.chimeBells ?? []).forEach((cb) => {
      const cbz = cb.z ?? -0.5;
      const built = createChimeBellMesh(cb.bellIndex, this.mats);
      built.group.position.set(cb.x, cb.y, cbz);
      this.levelGroup.add(built.group);
      this.chimeBells.push({
        id: cb.id,
        puzzleId: cb.puzzleId,
        bellIndex: cb.bellIndex,
        x: cb.x,
        y: cb.y,
        z: cbz,
        label: cb.label,
        swingAngle: 0,
        swingVel: 0,
        bellPivot: built.bellPivot,
      });
      connectPuzzleConduit(cb.x, cb.y, cbz, cb.puzzleId);
    });

    // Rotating Porcelain Mirror Busts
    (world.mirrorBusts ?? []).forEach((mb) => {
      const mbz = mb.z ?? -0.5;
      const built = createMirrorBustMesh(this.mats);
      built.group.position.set(mb.x, mb.y, mbz);
      this.levelGroup.add(built.group);
      const dir = this.isPuzzleSolved(mb.puzzleId) ? mb.targetDir : mb.initialDir;
      const angle = -dir * (Math.PI * 0.5);
      built.bustPivot.rotation.y = angle;
      const runtimeBust: RuntimeMirrorBust = {
        id: mb.id,
        puzzleId: mb.puzzleId,
        x: mb.x,
        y: mb.y,
        z: mbz,
        dir,
        targetDir: mb.targetDir,
        curAngle: angle,
        label: mb.label,
        bustPivot: built.bustPivot,
        ring: built.ring,
        beamCone: built.beamCone,
      };
      this.syncMirrorBustVisuals(runtimeBust);
      this.mirrorBusts.push(runtimeBust);
      connectPuzzleConduit(mb.x, mb.y, mbz, mb.puzzleId);
    });

    // Carryable Boiler Fuse Cores & Fuse Sockets
    const savedFilledSockets = restoreFromSave ? (this.progress.filledSockets ?? []) : [];
    const filledSocketMap = new Map(savedFilledSockets.map((s) => [s.socketId, s.coreId]));
    const slottedCoreIds = new Set<string>();
    (world.fuseSockets ?? []).forEach((fs) => {
      const fsz = fs.z ?? -0.65;
      const built = createFuseSocketMesh(this.mats);
      built.group.position.set(fs.x, fs.y, fsz);
      this.levelGroup.add(built.group);
      const savedCoreId = filledSocketMap.get(fs.id) ?? (this.isPuzzleSolved(fs.puzzleId) ? `solved_${fs.id}` : null);
      if (savedCoreId) slottedCoreIds.add(savedCoreId);
      const lightAnchor: LocalLightAnchor = {
        x: fs.x,
        y: fs.y + 1.15,
        z: fsz + 0.35,
        color: 0xffb347,
        intensity: savedCoreId ? 1.8 : 0,
        distance: 4.5,
        decay: 1.8,
        active: Boolean(savedCoreId),
      };
      this.localLights.push(lightAnchor);
      const runtimeSocket: RuntimeFuseSocket = {
        id: fs.id,
        puzzleId: fs.puzzleId,
        x: fs.x,
        y: fs.y,
        z: fsz,
        label: fs.label,
        filledCoreId: savedCoreId,
        statusBulb: built.statusBulb,
        insertedCore: built.insertedCore,
        lightAnchor,
      };
      this.syncFuseSocketVisuals(runtimeSocket);
      this.fuseSockets.push(runtimeSocket);
      connectPuzzleConduit(fs.x, fs.y, fsz, fs.puzzleId);
    });

    (world.fuseCores ?? []).forEach((fc) => {
      const fcz = fc.z ?? -0.4;
      const built = createFuseCoreMesh(this.mats);
      built.group.position.set(fc.x, fc.y, fcz);
      this.levelGroup.add(built.group);
      const alreadySlotted = slottedCoreIds.has(fc.id) || this.isPuzzleSolved(fc.puzzleId);
      const lightAnchor: LocalLightAnchor = {
        x: fc.x,
        y: fc.y + 0.3,
        z: fcz + 0.1,
        color: 0xffaa3b,
        intensity: alreadySlotted ? 0 : 1.55,
        distance: 3.8,
        decay: 1.85,
        active: !alreadySlotted,
      };
      this.localLights.push(lightAnchor);
      const runtimeCore: RuntimeFuseCore = {
        id: fc.id,
        puzzleId: fc.puzzleId,
        homeX: fc.x,
        homeY: fc.y,
        homeZ: fcz,
        label: fc.label,
        status: alreadySlotted ? 'slotted' : 'world',
        mesh: built.group,
        lightAnchor,
      };
      this.syncFuseCoreVisuals(runtimeCore);
      this.fuseCores.push(runtimeCore);
    });

    // Keys (rest flat on surfaces in hidden corners)
    world.keys.forEach((k) => {
      const mesh = createKeyMesh(this.mats);
      const kz = k.z ?? 0;
      mesh.position.set(k.x, k.y, kz);
      mesh.rotation.y = (Math.abs(k.x) * 1.37) % (Math.PI * 2);
      const collected = restoreFromSave && this.progress.collectedKeys.includes(k.id);
      mesh.visible = !collected;
      this.levelGroup.add(mesh);
      const lightAnchor: LocalLightAnchor = {
        x: k.x,
        y: k.y + 0.14,
        z: kz + 0.12,
        color: 0xffd27d,
        intensity: collected ? 0 : 0.34,
        distance: 2.3,
        decay: 2.0,
        active: !collected,
      };
      this.localLights.push(lightAnchor);
      this.keys.push({
        id: k.id,
        x: k.x,
        y: k.y,
        z: kz,
        label: k.label,
        collected,
        mesh,
        lightAnchor,
      });
    });

    // Checkpoints (Lantern posts)
    const savedCpId = restoreFromSave ? this.progress.checkpointId : world.checkpoints[0].id;
    let cpIndexReached = 0;
    world.checkpoints.forEach((cp, idx) => {
      if (cp.id === savedCpId) cpIndexReached = idx;
    });

    world.checkpoints.forEach((cp, idx) => {
      const built = createCheckpointLantern(this.mats);
      const cz = cp.z ?? -3.2;
      const lanternZ = Math.min(-1.4, cz - 0.8);
      built.group.position.set(cp.x, cp.y, lanternZ);
      this.levelGroup.add(built.group);

      const lit = idx <= cpIndexReached;
      built.flame.visible = lit;

      const lightAnchor: LocalLightAnchor = {
        x: cp.x + 0.26,
        y: cp.y + 0.98,
        z: lanternZ + 0.28,
        color: 0xff9c3b,
        intensity: lit ? 2.8 : 0,
        distance: 7.2,
        decay: 1.65,
        active: lit,
      };
      this.localLights.push(lightAnchor);

      this.checkpoints.push({
        id: cp.id,
        x: cp.x,
        y: cp.y,
        z: cp.z ?? 0.6,
        zoneName: cp.zoneName,
        lit,
        flame: built.flame,
        lightAnchor,
      });
    });

    const startCp = this.checkpoints[cpIndexReached] ?? this.checkpoints[0];
    this.activeCheckpointId = startCp.id;
    this.checkpointX = startCp.x;
    this.checkpointY = startCp.y + 0.08;
    this.checkpointZ = startCp.z;
    this.currentZoneName = startCp.zoneName;

    // Exit Door mounted flush against the Right Wall
    this.exitDoor = createExitDoorMesh(this.mats);
    this.exitDoor.group.position.set(world.exit.x, world.exit.y, world.exit.z);
    this.exitDoor.group.rotation.y = -Math.PI / 2;
    this.levelGroup.add(this.exitDoor.group);
    this.localLights.push({
      x: world.exit.x - 0.72,
      y: world.exit.y + 3.05,
      z: world.exit.z,
      color: 0xffb854,
      intensity: 3.4,
      distance: 8.5,
      decay: 1.5,
      active: true,
    });

    // Monsters
    world.monsters.forEach((m) => {
      const rig = createMonster(m.variant, this.mats, false, m.id);
      rig.root.traverse((obj) => {
        obj.frustumCulled = false;
      });
      const mz = Math.max(1.56, m.z ?? 1.56);
      rig.root.position.set(m.x, m.y, mz);
      this.levelGroup.add(rig.root);
      const baseLanternHex = m.variant === 'pale_matron' ? 0xffb27d : 0xffaa52;
      const glowAnchor: LocalLightAnchor = {
        x: m.x,
        y: m.y + 1.1,
        z: mz,
        color: baseLanternHex,
        intensity: 0,
        distance: 3.6,
        decay: 1.85,
        active: false,
      };
      this.localLights.push(glowAnchor);
      this.monsters.push({
        id: m.id,
        name: m.name,
        variant: m.variant,
        x: m.x,
        y: m.y,
        z: mz,
        baseZ: mz,
        yaw: Math.PI,
        patrolMinX: m.patrolMinX,
        patrolMaxX: m.patrolMaxX,
        patrolDir: -1,
        speed: m.speed,
        huntSpeed: m.huntSpeed,
        sightRange: m.sightRange,
        hearingRange: m.hearingRange,
        state: 'PATROL',
        stateTimer: 0,
        targetX: m.patrolMinX,
        targetZ: mz,
        walkCycle: 0,
        lastStepSign: 1,
        baseLanternHex,
        alertColorHex: baseLanternHex,
        glowAnchor,
        rig,
        actionState: 'NONE',
        reachTimer: 0,
        reachDuration: 1.4,
        reachMode: 'UNDER',
        reachHideaway: null,
        reachEdgeX: m.x,
        reachEdgeZ: mz,
        reachSwipeX: m.x,
        reachSwipeZ: mz,
        reachGrabbed: false,
        reachCooldown: 0,
        jumpStartY: m.y,
        stuckTimer: 0,
        giveUpCooldown: 0,
        hasYelledThisChase: false,
        sawPlayerRecentlyTimer: 0,
        sawPlayerEnterTableId: null,
        sawPlayerEnterTableTimer: 0,
        roamTimer: 4 + Math.random() * 6,
        roamPauseTimer: 0,
        roamZTarget: mz,
        noiseLookX: m.x,
        noiseLookZ: mz,
        heardLoudNoiseTimer: 0,
        duckAmount: 0,
        baseScaleY: rig.torsoPivot.scale.y,
        avoidDirZ: 0,
        avoidTimer: 0,
      });
    });

    // Final Boss: The Time Keeper (Act VI finale) + 10 uniquely themed chase chambers
    if (world.boss) {
      const bdef = world.boss;
      // Build 10 visually distinct chambers (Rooms I–X) along East X
      this.bossRoomThemes = [];
      for (let ri = 0; ri < 10; ri++) {
        const roomCenterX = 262.0 + ri * 22.0 + 11.0;
        const theme = createBossRoomThemeProps(ri, this.mats);
        theme.group.position.set(roomCenterX, 0, 0);
        this.levelGroup.add(theme.group);
        this.bossRoomThemes.push(theme);
        if (ri === 3) {
          for (const bx of [-6.0, 6.0]) {
            this.pillarSolidBoxes.push({
              x1: roomCenterX + bx - 0.6,
              x2: roomCenterX + bx + 0.6,
              y1: 0,
              y2: 8.6,
              z1: -3.72,
              z2: -2.68,
              noClimb: true,
            });
          }
        } else if (ri === 7) {
          for (const px of [-7.2, -2.8, 2.9, 7.4]) {
            this.pillarSolidBoxes.push({
              x1: roomCenterX + px - 0.58,
              x2: roomCenterX + px + 0.58,
              y1: 0,
              y2: 8.2,
              z1: -3.7,
              z2: -2.6,
              noClimb: true,
            });
          }
        }
      }

      const clockSet = createBossClockSetpiece(this.mats);
      clockSet.group.position.set(262.0 + 11.0, 0, 0.85);
      this.levelGroup.add(clockSet.group);
      this.bossClockSetpiece = clockSet;

      const rig = createTimeKeeperMesh(this.mats);
      const bz = bdef.z ?? 0.85;
      const alreadyDefeated = this.isPuzzleSolved(bdef.puzzleId);
      rig.root.position.set(bdef.x, bdef.y, bz);
      rig.root.rotation.y = Math.PI;
      rig.root.visible = !alreadyDefeated;
      this.levelGroup.add(rig.root);

      // Pulsing floor warning ring for sky-drop entrances into each new room
      const dropWarningMat = new THREE.MeshBasicMaterial({
        color: 0xff3b1f,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const dropWarningRing = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 2.35, 32),
        dropWarningMat
      );
      dropWarningRing.rotation.x = -Math.PI / 2;
      dropWarningRing.position.set(bdef.x, 0.08, bz);
      dropWarningRing.visible = false;
      this.levelGroup.add(dropWarningRing);

      // Multi-layered roaring flame jet aimed down +Z via lookAt(headPos) + impact fireball & streaming embers
      const burnJetGroup = new THREE.Group();
      const jetCrimsonMat = new THREE.MeshBasicMaterial({
        color: 0xd92808,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      });
      const jetOuterMat = new THREE.MeshBasicMaterial({
        color: 0xff6e14,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      });
      const jetInnerMat = new THREE.MeshBasicMaterial({
        color: 0xfff08a,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });
      // Cones oriented with tip at lighter (z=0) flaring out onto his wooden face (z=1.0)
      const jetShroud = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.0, 12, 1, true), jetCrimsonMat);
      jetShroud.rotation.x = -Math.PI / 2;
      jetShroud.position.z = 0.52;
      const jetOuter = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.96, 10, 1, true), jetOuterMat);
      jetOuter.rotation.x = -Math.PI / 2;
      jetOuter.position.z = 0.49;
      const jetInner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.86, 8), jetInnerMat);
      jetInner.rotation.x = -Math.PI / 2;
      jetInner.position.z = 0.44;
      const impactOrb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), jetInnerMat);
      impactOrb.position.z = 0.96;
      const impactHalo = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), jetOuterMat);
      impactHalo.position.z = 0.96;
      const emberGeo = new THREE.SphereGeometry(0.065, 6, 6);
      const embers: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const em = new THREE.Mesh(emberGeo, i % 2 === 0 ? jetInnerMat : jetOuterMat);
        em.position.z = (i + 1) / 6;
        burnJetGroup.add(em);
        embers.push(em);
      }
      burnJetGroup.userData.jetShroud = jetShroud;
      burnJetGroup.userData.jetOuter = jetOuter;
      burnJetGroup.userData.jetInner = jetInner;
      burnJetGroup.userData.impactOrb = impactOrb;
      burnJetGroup.userData.impactHalo = impactHalo;
      burnJetGroup.userData.embers = embers;
      burnJetGroup.add(jetShroud, jetOuter, jetInner, impactOrb, impactHalo);
      burnJetGroup.visible = false;
      this.levelGroup.add(burnJetGroup);

      // Reusable spinning brass gear projectiles (Room VI, IX, X)
      const gearProjectiles = [0, 1, 2, 3, 4].map(() => {
        const gMesh = createGearWheelMesh(0.56, this.mats);
        gMesh.scale.z = 0.34;
        gMesh.visible = false;
        this.levelGroup.add(gMesh);
        return {
          mesh: gMesh,
          active: false,
          x: 0,
          y: 0.56,
          z: bz,
          vx: 0,
          vy: 0,
        };
      });

      const strikeZones = [0, 1, 2, 3, 4].map(() => {
        const z = createTimeStrikeZoneMesh();
        this.levelGroup.add(z.group);
        return {
          ...z,
          active: false,
          detonated: false,
          timer: 0,
          maxTimer: 0.85,
          x: bdef.x,
          z: bz,
        };
      });
      this.boss = {
        def: bdef,
        rig,
        x: bdef.x,
        y: bdef.y,
        z: bz,
        facing: -1,
        hp: alreadyDefeated ? 0 : bdef.maxHp,
        maxHp: bdef.maxHp,
        melts: alreadyDefeated ? bdef.maxHp : 0,
        currentRoom: 0,
        energy: 8.5,
        maxEnergy: 8.5,
        tiredTimer: 0,
        meltTimer: 0,
        meltSparkTimer: 0,
        vy: 0,
        lungeVx: 0,
        awaitingNextRoom: false,
        thirdWaveDelay: 0,
        dropWarningRing,
        dropWarningMat,
        burnJetGroup,
        gearProjectiles,
        detachedHead: null,
        active: false,
        defeated: alreadyDefeated,
        state: alreadyDefeated ? 'DEFEATED' : 'IDLE',
        stateTimer: 0,
        attackCooldown: 1.6,
        walkCycle: 0,
        shockwaveActive: false,
        shockwaveRadius: 0,
        secondaryDelay: 0,
        secondaryActive: false,
        secondaryRadius: 0,
        sweepAngle: 0,
        lastAttackKind: -1,
        comboMode: 'none',
        strikeZones,
        defeatTimer: 0,
        hitFlashTimer: 0,
        burstDone: alreadyDefeated,
      };
    }

    // Pre-build cached collider lists so getSolidBoxes() never allocates per frame
    this.initColliderCaches();

    // Dust motes spanning full world (lean count for smooth GPU throughput)
    const dustCount = 100;
    const positions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      positions[i * 3] = world.bounds.minX + Math.random() * span;
      positions[i * 3 + 1] = -2 + Math.random() * 10;
      positions[i * 3 + 2] = -3.8 + Math.random() * 9.5;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xf7dca8,
      size: 0.055,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.chapterDisposables.push(dustGeo, dustMat);
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.levelGroup.add(this.dustPoints);

    this.checkpointSnapshot = this.captureCheckpointSnapshot();
    this.respawnAtCheckpoint();
    this.lookAheadX = 0.8;
    this.camX = this.px + this.lookAheadX;
    this.camY = this.py + 2.15;
    this.camZ = 9.6;
    this.lookX = this.px + 0.3;
    this.lookY = this.py + 1.65;
    this.lookZ = this.pz * 0.25;
    this.camera.position.set(this.camX, this.camY, this.camZ);
    this.camera.lookAt(this.lookX, this.lookY, this.lookZ);

    this.emitHud();
  }

  private captureCheckpointSnapshot(): CheckpointSnapshot {
    const pipeCopy: Record<string, boolean[]> = {};
    Object.entries(this.pipePuzzleStates).forEach(([k, v]) => {
      pipeCopy[k] = [...v];
    });
    return {
      checkpointId: this.activeCheckpointId,
      x: this.checkpointX,
      y: this.checkpointY,
      z: this.checkpointZ,
      zoneName: this.currentZoneName,
      collectedKeys: this.keys.filter((k) => k.collected).map((k) => k.id),
      activatedLevers: this.levers
        .filter((lv) => lv.activated && !lv.timedDuration)
        .map((lv) => lv.id),
      unlockedGates: this.gates
        .filter((g) => g.unlockedByKey && g.requiresKeyId)
        .map((g) => g.id),
      solvedPuzzles: Array.from(this.solvedPuzzles),
      burnedBriars: this.briars.filter((b) => b.burned).map((b) => b.id),
      litBraziers: this.braziers.filter((b) => b.lit).map((b) => b.id),
      pipePuzzleStates: pipeCopy,
      bustDirs: this.mirrorBusts.map((b) => ({ id: b.id, dir: b.dir })),
      filledSockets: this.fuseSockets
        .filter((s) => s.filledCoreId !== null)
        .map((s) => ({ socketId: s.id, coreId: s.filledCoreId! })),
      carriedFuseId: this.carriedFuseId,
      crates: this.crates.map((c) => ({ id: c.id, x: c.x, y: c.y, z: c.z })),
      tableProps: this.tableProps.map((p) => ({
        x: p.x,
        y: p.y,
        z: p.z,
        state: p.state,
        tiltAngle: p.tiltAngle,
        tiltTarget: p.tiltTarget,
        tiltDirX: p.tiltDirX,
        tiltDirZ: p.tiltDirZ,
      })),
    };
  }

  private restoreCheckpointSnapshot(): void {
    const snap = this.checkpointSnapshot;
    if (!snap) return;

    this.activeCheckpointId = snap.checkpointId;
    this.checkpointX = snap.x;
    this.checkpointY = snap.y;
    this.checkpointZ = snap.z;
    this.currentZoneName = snap.zoneName;

    this.solvedPuzzles = new Set(snap.solvedPuzzles);
    this.chimeProgress = {};
    const burnedSet = new Set(snap.burnedBriars);
    this.briars.forEach((br) => {
      br.burned = burnedSet.has(br.id);
      br.burning = false;
      br.burnProgress = br.burned ? 1 : 0;
      br.solidGroup.visible = !br.burned;
      br.solidGroup.scale.set(1, 1, 1);
      br.solidGroup.position.x = 0;
      br.burnedGroup.visible = br.burned;
      br.burnFlamesGroup.visible = false;
      br.vineMat.emissive.setHex(0x000000);
      br.vineMat.emissiveIntensity = 0;
      br.burnLightAnchor.active = false;
      br.burnLightAnchor.intensity = 0;
    });
    const litBrazierSet = new Set(snap.litBraziers);
    this.braziers.forEach((bz) => {
      bz.lit = litBrazierSet.has(bz.id);
      bz.flame.visible = bz.lit;
      bz.lightAnchor.active = bz.lit;
      bz.lightAnchor.intensity = bz.lit ? 2.6 : 0;
    });
    Object.entries(snap.pipePuzzleStates).forEach(([pid, arr]) => {
      this.pipePuzzleStates[pid] = [...arr];
      this.syncPipeValveVisuals(pid);
    });
    const bustMap = new Map(snap.bustDirs.map((b) => [b.id, b.dir]));
    this.mirrorBusts.forEach((mb) => {
      mb.dir = bustMap.get(mb.id) ?? mb.dir;
      mb.curAngle = -mb.dir * (Math.PI * 0.5);
      mb.bustPivot.rotation.y = mb.curAngle;
      this.syncMirrorBustVisuals(mb);
    });
    this.carriedFuseId = snap.carriedFuseId;
    const filledSocketSnap = new Map(snap.filledSockets.map((s) => [s.socketId, s.coreId]));
    const slottedSnapIds = new Set(snap.filledSockets.map((s) => s.coreId));
    this.fuseSockets.forEach((fs) => {
      fs.filledCoreId = filledSocketSnap.get(fs.id) ?? null;
      this.syncFuseSocketVisuals(fs);
    });
    this.fuseCores.forEach((fc) => {
      fc.status = slottedSnapIds.has(fc.id) || this.isPuzzleSolved(fc.puzzleId)
        ? 'slotted'
        : snap.carriedFuseId === fc.id
          ? 'carried'
          : 'world';
      this.syncFuseCoreVisuals(fc);
    });

    const keySet = new Set(snap.collectedKeys);
    this.keys.forEach((k) => {
      const collected = keySet.has(k.id);
      k.collected = collected;
      k.mesh.visible = !collected;
      k.lightAnchor.active = !collected;
      k.lightAnchor.intensity = collected ? 0 : 0.34;
    });

    const leverSet = new Set(snap.activatedLevers);
    this.levers.forEach((lv) => {
      const active = !lv.timedDuration && leverSet.has(lv.id);
      lv.activated = active;
      lv.remainingTime = 0;
      (lv.indicator.material as THREE.MeshBasicMaterial).color.setHex(active ? 0x63d471 : 0xb53c2e);
      const rot = active ? -0.55 : 0.55;
      lv.armPivot.rotation.z = rot;
      lv.cog.rotation.z = rot * 2.2;
    });

    this.platforms.forEach((p) => {
      if (p.def.requiresPuzzleId) {
        const solved = this.isPuzzleSolved(p.def.requiresPuzzleId);
        p.curX = solved ? p.def.x : p.def.x + (p.def.bridgeOffsetX ?? 0);
        p.curY = solved ? p.def.y : p.def.y + (p.def.bridgeOffsetY ?? 0);
        p.curZ = p.def.z ?? 0;
        p.prevX = p.curX;
        p.prevY = p.curY;
        p.mesh.position.set(p.curX, p.curY, p.curZ);
      } else if (p.def.isMoving && p.def.requiresLeverId && !leverSet.has(p.def.requiresLeverId)) {
        p.curX = p.def.x;
        p.curY = p.def.y;
        p.curZ = p.def.z ?? 0;
        p.prevX = p.def.x;
        p.prevY = p.def.y;
        p.mesh.position.set(p.curX, p.curY, p.curZ);
      }
    });

    snap.crates.forEach((sc, idx) => {
      const c = this.crates[idx];
      if (!c) return;
      c.x = sc.x;
      c.y = sc.y;
      c.z = sc.z;
      c.vx = 0;
      c.vy = 0;
      c.vz = 0;
      c.mesh.position.set(c.x, c.y, c.z);
    });

    this.plates.forEach((pl) => {
      let pressed = false;
      for (const c of this.crates) {
        if (
          Math.abs(c.x - pl.x) < pl.w * 0.5 + c.size * 0.25 &&
          Math.abs(c.z - pl.z) < pl.d * 0.5 + c.size * 0.25 &&
          Math.abs(c.y - pl.y) < 0.25
        ) {
          pressed = true;
          break;
        }
      }
      pl.pressed = pressed;
      pl.plateTop.position.y = pressed ? 0.015 : 0.08;
      (pl.indicator.material as THREE.MeshBasicMaterial).color.setHex(pressed ? 0x63d471 : 0xb53c2e);
    });

    const unlockedGateSet = new Set(snap.unlockedGates);
    this.gates.forEach((g) => {
      g.unlockedByKey = !g.requiresKeyId || unlockedGateSet.has(g.id);
      const leverStatuses = g.requiredLevers.map((lid) => leverSet.has(lid));
      const plateStates = g.requiresPlateIds.map((pid) =>
        Boolean(this.plates.find((p) => p.id === pid)?.pressed)
      );
      const isInverted =
        g.invertPlate !==
        Boolean(g.invertedByLeverId && leverSet.has(g.invertedByLeverId));
      const plateOk =
        g.requiresPlateIds.length === 0
          ? true
          : isInverted
            ? plateStates.every((s) => !s)
            : plateStates.every(Boolean);
      const keyOk = !g.requiresKeyId || g.unlockedByKey;
      const puzzleOk = this.isPuzzleSolved(g.requiresPuzzleId);
      const bossGateOverride = this.getBossGateOpenState(g.id);
      const isOpen =
        bossGateOverride !== null
          ? bossGateOverride
          : leverStatuses.every(Boolean) && plateOk && keyOk && puzzleOk;
      g.curY = isOpen ? g.yOpen : g.yClosed;

      const statuses = [...leverStatuses];
      plateStates.forEach((s) => statuses.push(isInverted ? !s : s));
      if (g.requiresKeyId) statuses.push(keyOk);
      if (g.requiresPuzzleId) statuses.push(puzzleOk);
      g.indicators.forEach((ind, idx) => {
        (ind.material as THREE.MeshBasicMaterial).color.setHex(statuses[idx] ? 0x63d471 : 0xb53c2e);
      });
      if (g.lockCylinder) {
        g.lockCylinder.rotation.x = keyOk ? Math.PI * 0.5 : 0;
      }

      const rawLift = g.curY - g.yClosed;
      const visualLift = Math.min(rawLift, Math.max(0.25, g.h - 0.38));
      const travel = Math.max(0.1, g.yOpen - g.yClosed);
      const openFrac = THREE.MathUtils.clamp(rawLift / travel, 0, 1);
      g.portcullis.visible = true;
      g.portcullis.position.y = visualLift;
      g.pulleyL.rotation.z = -openFrac * Math.PI * 3.5;
      g.pulleyR.rotation.z = -openFrac * Math.PI * 3.5;
      const portTop = visualLift + g.h - 0.08;
      const pulleyY = g.h + 0.52;
      const chainLen = Math.max(0.14, Math.abs(pulleyY - portTop));
      const chainMidY = (portTop + pulleyY) * 0.5;
      g.chainL.scale.y = chainLen;
      g.chainL.position.y = chainMidY;
      g.chainR.scale.y = chainLen;
      g.chainR.position.y = chainMidY;
      g.counterweight.position.y = g.h + 0.15 - openFrac * (g.h * 0.72);
    });

    if (this.exitDoor) {
      const ex = this.world.exit;
      const gateReady =
        !ex.requiresGateId ||
        (this.gates.find((g) => g.id === ex.requiresGateId)?.curY ?? 0) > 1.2;
      const keyReady = !ex.requiresKeyId || keySet.has(ex.requiresKeyId);
      this.exitDoor.doorLeaf.rotation.y = gateReady && keyReady ? -1.3 : 0;
    }

    while (this.propShards.length > 0) {
      const sh = this.propShards.pop();
      if (sh) this.levelGroup.remove(sh.mesh);
    }

    snap.tableProps.forEach((sp, idx) => {
      const p = this.tableProps[idx];
      if (!p) return;
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.falling = false;
      p.fallPeakY = sp.y;
      p.state = sp.state;
      p.tiltAngle = sp.tiltAngle;
      p.tiltTarget = sp.tiltTarget;
      p.tiltDirX = sp.tiltDirX;
      p.tiltDirZ = sp.tiltDirZ;
      p.group.visible = p.state !== 'broken';
      p.group.position.set(p.x, p.y, p.z);
      p.group.rotation.y = Math.atan2(-p.tiltDirZ, p.tiltDirX);
      p.tiltPivot.rotation.set(0, 0, -p.tiltAngle);
      p.tiltPivot.position.y = p.radius * 0.65 * Math.sin(p.tiltAngle);
      if (p.flame) p.flame.visible = p.state === 'standing';
      if (p.lightAnchor) {
        p.lightAnchor.active = p.state === 'standing';
        p.lightAnchor.intensity = p.state === 'standing' ? 1.15 : 0;
      }
    });
  }

  private respawnAtCheckpoint(): void {
    this.restoreCheckpointSnapshot();
    this.px = this.checkpointX;
    this.py = this.checkpointY;
    this.pz = this.checkpointZ;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.yaw = 0;
    this.grounded = false;
    this.isClimbing = false;
    this.activeLadderId = null;
    this.ladderCooldown = 0;
    this.activeChandelier = null;
    this.chandCooldown = 0;
    this.isMantling = false;
    this.mantleDuration = 0.78;
    this.isCrouching = false;
    this.isHidden = false;
    this.isPushingCrate = false;
    this.wasHidden = false;
    this.wasSprinting = false;
    this.isWalkingLoud = false;
    this.isRunningLoud = false;
    this.loudImpactTimer = 0;
    this.prevUnderTableId = null;
    this.lighterOn = true;
    this.stamina = 100;
    this.grabbingMonster = null;
    this.killImpactPlayed = false;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.set(0, 0, 0);
    this.playerRig.contactShadow.visible = true;
    this.playerRig.bodyPivot.position.set(0, 0, 0);
    this.playerRig.bodyPivot.rotation.set(0, 0, 0);
    this.playerRig.bodyPivot.scale.set(1, 1, 1);
    this.playerRig.torsoGroup.rotation.set(0, 0, 0);
    this.playerRig.headGroup.rotation.set(0, 0, 0);
    this.playerRig.leftHip.rotation.set(0, 0, 0);
    this.playerRig.rightHip.rotation.set(0, 0, 0);
    this.playerRig.leftKnee.rotation.set(0, 0, 0);
    this.playerRig.rightKnee.rotation.set(0, 0, 0);
    this.playerRig.leftShoulder.rotation.set(0, 0, 0);
    this.playerRig.leftElbow.rotation.set(0, 0, 0.15);
    this.playerRig.rightShoulder.rotation.set(0, 0, 0.28);
    this.playerRig.rightElbow.rotation.set(0, 0, 0.9);
    this.playerRig.lighterGroup.visible = true;

    this.monsters.forEach((m, i) => {
      const def = this.world.monsters[i];
      if (def) {
        m.x = Math.abs(def.x - this.px) < 4.5 ? def.patrolMaxX : def.x;
        m.y = def.y;
        m.z = m.baseZ;
        m.patrolDir = -1;
        m.rig.root.visible = true;
        m.state = 'PATROL';
        m.stateTimer = 0;
        m.actionState = 'NONE';
        m.reachTimer = 0;
        m.reachHideaway = null;
        m.reachGrabbed = false;
        m.reachCooldown = 0;
        m.jumpStartY = m.y;
        m.stuckTimer = 0;
        m.giveUpCooldown = 0;
        m.hasYelledThisChase = false;
        m.sawPlayerRecentlyTimer = 0;
        m.sawPlayerEnterTableId = null;
        m.sawPlayerEnterTableTimer = 0;
        m.roamTimer = 4 + Math.random() * 6;
        m.roamPauseTimer = 0;
        m.roamZTarget = m.baseZ;
        m.noiseLookX = def.x;
        m.noiseLookZ = m.baseZ;
        m.heardLoudNoiseTimer = 0;
        m.duckAmount = 0;
        m.avoidDirZ = 0;
        m.avoidTimer = 0;
        m.rig.root.position.set(m.x, m.y, m.z);
        m.rig.torsoPivot.position.set(0, 0, 0);
        m.rig.torsoPivot.rotation.set(0, 0, 0);
        m.rig.torsoPivot.scale.y = m.baseScaleY;
        m.rig.headGroup.rotation.set(0, 0, 0);
        m.rig.leftHip.rotation.set(0, 0, 0);
        m.rig.rightHip.rotation.set(0, 0, 0);
        m.rig.leftKnee.rotation.set(0, 0, 0);
        m.rig.rightKnee.rotation.set(0, 0, 0);
        m.rig.leftShoulder.rotation.set(0, 0, 0);
        m.rig.leftElbow.rotation.set(0, 0, 0);
        m.rig.rightShoulder.rotation.set(0, 0, 0);
        m.rig.rightElbow.rotation.set(0, 0, 0);
      }
    });

    this.camShake = 0;
    this.hitStopTimer = 0;

    if (this.boss && !this.boss.defeated) {
      const b = this.boss;
      const roomMinX = 262.0 + b.currentRoom * 22.0;
      const roomMaxX = roomMinX + 22.0;
      if (b.detachedHead) {
        this.levelGroup.remove(b.detachedHead.group);
        b.detachedHead = null;
      }
      // Keep progress of rooms already burned; never skip the player ahead of their room
      if (b.melts > 0) {
        for (let r = 1; r <= b.melts; r++) {
          this.solvedPuzzles.add(`boss_room_${r}`);
        }
        if (b.melts > b.currentRoom) {
          // Player already burned him in this room — leave east gate open so they walk through
          this.px = roomMinX + 17.5;
          this.py = 0.08;
          this.pz = 0.6;
          b.x = roomMinX + 11.0;
          b.active = true;
          b.state = 'STUNNED';
          b.awaitingNextRoom = true;
        } else {
          this.px = roomMinX + 2.5;
          this.py = 0.08;
          this.pz = 0.6;
          b.x = roomMaxX - 4.8;
          b.active = true;
          b.state = 'STALK';
          b.awaitingNextRoom = false;
        }
        this.hideStageMonstersForBoss();
      } else {
        b.x = b.def.x;
        b.active = false;
        b.state = 'IDLE';
        b.awaitingNextRoom = false;
        this.monsters.forEach((m) => {
          m.rig.root.visible = true;
        });
      }
      if (this.bossClockSetpiece) {
        this.bossClockSetpiece.group.position.x = roomMinX + 11.0;
      }
      b.y = b.def.y;
      b.z = b.def.z ?? 0.85;
      b.facing = -1;
      b.hp = Math.max(1, b.maxHp - b.melts);
      b.maxEnergy = Math.max(6.2, 8.8 - b.melts * 0.22);
      b.energy = b.maxEnergy;
      b.tiredTimer = 0;
      b.meltTimer = 0;
      b.meltSparkTimer = 0;
      b.vy = 0;
      b.lungeVx = 0;
      b.thirdWaveDelay = 0;
      b.dropWarningRing.visible = false;
      b.dropWarningMat.opacity = 0;
      b.burnJetGroup.visible = false;
      b.gearProjectiles.forEach((gp) => {
        gp.active = false;
        gp.mesh.visible = false;
      });
      b.stateTimer = 0;
      b.attackCooldown = 1.4;
      b.walkCycle = 0;
      b.shockwaveActive = false;
      b.shockwaveRadius = 0;
      b.secondaryDelay = 0;
      b.secondaryActive = false;
      b.secondaryRadius = 0;
      b.sweepAngle = 0;
      b.comboMode = 'none';
      b.hitFlashTimer = 0;
      b.burstDone = false;
      b.rig.root.visible = true;
      b.rig.root.position.set(b.x, b.y, b.z);
      b.rig.root.rotation.set(0, Math.PI, 0);
      b.rig.torsoPivot.position.set(0, 1.35, 0);
      b.rig.torsoPivot.rotation.set(0, 0, 0);
      b.rig.headGroup.visible = true;
      b.rig.neckGlow.visible = false;
      b.rig.meltFlame.visible = b.melts > 0;
      b.rig.leftLeg.rotation.set(0, 0, 0);
      b.rig.rightLeg.rotation.set(0, 0, 0);
      b.rig.leftShoulder.rotation.set(0, 0, 0);
      b.rig.rightShoulder.rotation.set(0, 0, 0);
      this.applyBossMeltVisuals(b);
      (b.rig.telegraphHalo.material as THREE.MeshBasicMaterial).opacity = 0;
      (b.rig.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = 0;
      b.rig.shockwaveRing.scale.setScalar(1);
      (b.rig.secondaryRing.material as THREE.MeshBasicMaterial).opacity = 0;
      b.rig.secondaryRing.scale.setScalar(1);
      b.rig.sweepBeam.visible = false;
      b.rig.sweepBeamMat.opacity = 0;
      b.strikeZones.forEach((sz) => {
        sz.active = false;
        sz.detonated = false;
        sz.timer = 0;
        sz.group.visible = false;
        sz.outerMat.opacity = 0;
        sz.innerMat.opacity = 0;
        sz.beamMat.opacity = 0;
      });
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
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

  private tick = (): void => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    // Smooth cinematic fade-out (from Title) -> load stage/checkpoint -> fade-in (in game)
    if (this.enterTransition) {
      this.enterTransition.timer += dt;
      if (this.enterTransition.phase === 'FADE_OUT') {
        const dur = 0.42;
        this.deathFade = Math.min(1, this.enterTransition.timer / dur);
        if (this.enterTransition.timer >= dur) {
          const cb = this.enterTransition.onDark;
          this.enterTransition.phase = 'FADE_IN';
          this.enterTransition.timer = 0;
          cb();
          this.deathFade = 1;
        }
      } else {
        const dur = 0.78;
        this.deathFade = Math.max(0, 1 - this.enterTransition.timer / dur);
        if (this.enterTransition.timer >= dur) {
          this.deathFade = 0;
          this.enterTransition = null;
        }
      }
    }

    if (this.phase === 'PLAYING') {
      this.elapsedSeconds += dt;
      this.simTime += dt;
      if (!this.enterTransition) {
        if (this.respawnFadeTimer > 0) {
          this.respawnFadeTimer = Math.max(0, this.respawnFadeTimer - dt);
          this.deathFade = this.respawnFadeTimer / 0.72;
        } else {
          this.deathFade = 0;
        }
      }
      if (this.checkpointNoticeTimer > 0) {
        this.checkpointNoticeTimer -= dt;
        if (this.checkpointNoticeTimer <= 0) {
          this.checkpointNotice = null;
        }
      }
      this.updateZoneAtmosphere(dt);
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
        this.updateCamera(dt);
      } else {
        this.updateWorld(dt);
        if (!this.enterTransition || this.enterTransition.phase === 'FADE_IN') {
          this.updatePlayer(dt);
        }
        const bossEngagedOrDown = Boolean(this.boss && (this.boss.active || this.boss.defeated));
        if (!bossEngagedOrDown) {
          this.updateMonsters(dt);
        }
        this.updateBoss(dt);
        this.updateCamera(dt);
      }
    } else if (this.phase === 'CAUGHT') {
      this.simTime += dt;
      this.caughtTimer = Math.max(0, this.caughtTimer - dt);
      this.updateCaughtSequence(dt);
      this.updateCamera(dt);
      if (this.caughtTimer <= 0) {
        this.respawnAtCheckpoint();
        this.respawnFadeTimer = 0.72;
        this.deathFade = 1;
        this.setPhase('PLAYING');
      }
    } else if (this.phase === 'CUTSCENE' && this.activeCutscene) {
      this.simTime += dt;
      this.activeCutscene.timer += dt;
      this.updateCutsceneCamera(dt);
      this.updateWorld(dt);
    } else if (this.phase === 'TITLE') {
      this.simTime += dt;
      this.updateWorld(dt);
      // Showcase the black-sweater + black-cap player character on the right side
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = -0.35 + Math.sin(this.simTime * 0.5) * 0.14;
      this.playerRig.bodyPivot.position.y = Math.sin(this.simTime * 2.1) * 0.015;
      this.playerRig.headGroup.rotation.z = Math.sin(this.simTime * 1.4) * 0.03;
      this.camX = this.px - 1.35 + Math.sin(this.simTime * 0.15) * 0.12;
      this.camY = this.py + 1.18;
      this.camera.position.set(this.camX, this.camY, this.pz + 3.45);
      this.camera.lookAt(this.px - 0.85, this.py + 0.72, this.pz);
    }

    this.frameCounter++;
    this.animateDecor(dt);
    if (this.frameCounter % 2 === 0 || Math.abs(this.camX - this.lastLightCamX) > 1.2) {
      this.lastLightCamX = this.camX;
      this.updatePooledLights();
    }
    if (this.keyDir) {
      this.keyDir.position.set(this.camX + 10, 22, 14);
      this.keyDir.target.position.set(this.camX, 0, 0);
      this.keyDir.target.updateMatrixWorld();
    }
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.phase === 'CAUGHT' || this.respawnFadeTimer > 0 || this.enterTransition !== null) {
      this.hudEmitAccum = 0;
      this.emitHud();
    } else if (this.hudEmitAccum >= 0.16) {
      this.hudEmitAccum = 0;
      if (this.phase === 'PLAYING' || this.phase === 'CUTSCENE') {
        this.emitHud();
      }
    }

    this.scheduleNextTick();
  };

  private updateZoneAtmosphere(dt: number): void {
    const targetHex = this.world.atmosphere.fogColor;
    this._tmpColor.setHex(targetHex);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(this._tmpColor, dt * 1.5);
    }
    if (this.fogObj) {
      this.fogObj.color.lerp(this._tmpColor, dt * 1.5);
    }
    let activeZone = this.world.checkpoints[0]?.zoneName ?? this.world.chapterTitle;
    let bestDist = Infinity;
    for (const cp of this.checkpoints) {
      if (this.px >= cp.x - 4) {
        activeZone = cp.zoneName;
        bestDist = 0;
      } else if (bestDist > 0 && Math.abs(this.px - cp.x) < bestDist) {
        bestDist = Math.abs(this.px - cp.x);
        activeZone = cp.zoneName;
      }
    }
    this.currentZoneName = activeZone;
  }

  private animateDecor(dt: number): void {
    // Swing chandeliers gently when idle; active chandelier uses player pendulum physics
    this.swingChandeliers.forEach((sc) => {
      if (this.activeChandelier === sc) {
        sc.holder.rotation.z = sc.angle;
      } else {
        const idleTarget = Math.sin(this.simTime * 1.1 + sc.phase) * 0.05;
        sc.angVel += (idleTarget - sc.angle) * 14 * dt;
        sc.angVel *= Math.exp(-3.5 * dt);
        sc.angle += sc.angVel * dt;
        sc.holder.rotation.z = sc.angle;
      }
    });
    // Decor clocks in every chapter
    this.decorClocks.forEach((ck) => {
      ck.minuteHand.rotation.z -= dt * ck.speed;
      ck.hourHand.rotation.z -= dt * ck.speed * 0.085;
      if (ck.pendulum) {
        ck.pendulum.rotation.z = Math.sin(this.simTime * 2.1 + ck.phase) * 0.24;
      }
    });
    // Boss arena giant clockwork setpiece (speeds up as The Time Keeper loses HP!)
    if (this.bossClockSetpiece) {
      const bSpeed =
        this.boss && !this.boss.defeated
          ? this.boss.active
            ? 1.4 + (this.boss.maxHp - this.boss.hp) * 0.7
            : 0.65
          : 0.2;
      this.bossClockSetpiece.wallMinuteHand.rotation.z -= dt * 0.75 * bSpeed;
      this.bossClockSetpiece.wallHourHand.rotation.z -= dt * 0.08 * bSpeed;
      this.bossClockSetpiece.floorMinuteHand.rotation.y -= dt * 0.35 * bSpeed;
      this.bossClockSetpiece.floorHourHand.rotation.y -= dt * 0.06 * bSpeed;
      this.bossClockSetpiece.pendulum.rotation.z = Math.sin(this.simTime * 1.9 * bSpeed) * 0.34;
      this.bossClockSetpiece.gearL.rotation.z += dt * 0.38 * bSpeed;
      this.bossClockSetpiece.gearR.rotation.z -= dt * 0.42 * bSpeed;
    }
    // Subtle ambient clock tick pulse during gameplay (louder & faster during The Time Keeper fight)
    if (this.phase === 'PLAYING') {
      const inBoss = Boolean(this.boss && this.boss.active && !this.boss.defeated);
      const interval = inBoss ? Math.max(0.42, 0.78 - (this.boss!.maxHp - this.boss!.hp) * 0.14) : 1.0;
      this.clockTickTimer -= dt;
      if (this.clockTickTimer <= 0) {
        this.clockTickTimer = interval;
        this.clockTickAccent = !this.clockTickAccent;
        this.sound.playClockTick(this.clockTickAccent, inBoss ? 0.075 : 0.028);
      }
    }
    this.wallCogs.forEach((wc) => {
      wc.mesh.rotation.z += dt * wc.speed;
    });
    this.wallPendulums.forEach((wp) => {
      wp.mesh.rotation.z = Math.sin(this.simTime * wp.speed + wp.phase) * wp.amp;
    });

    // Dramatic roaring flame & vine-collapse animation when burning thorny briars
    this.briars.forEach((br, idx) => {
      if (!br.burning) return;
      br.burnProgress = Math.min(1, br.burnProgress + dt / 1.15);
      const t = br.burnProgress;

      // Flames roar tall quickly, flicker violently, then taper as the vines vanish
      const flare = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
      const flameH = Math.max(0.08, 0.45 + flare * 2.15 + Math.sin(this.simTime * 28 + idx) * 0.24);
      const flameW = 0.8 + flare * 0.55;
      br.burnFlamesGroup.visible = true;
      br.burnFlamesGroup.scale.set(flameW, flameH, 1);
      br.burnFlamesGroup.position.x = Math.sin(this.simTime * 22 + idx) * 0.08;
      br.burnFlamesGroup.children.forEach((fl, fi) => {
        const flicker = 0.86 + Math.sin(this.simTime * 24 + fi * 1.4) * 0.24;
        fl.scale.y = flicker;
        fl.rotation.z = Math.sin(this.simTime * 16 + fi * 0.9) * 0.14;
      });

      // Vines glow red-hot, shudder, and melt smoothly down into blackened ash
      br.vineMat.emissive.setHex(0xff4a10);
      br.vineMat.emissiveIntensity = flare * 1.85;
      br.solidGroup.position.x = Math.sin(this.simTime * 46 + idx) * 0.06 * flare;
      const shrinkT = Math.max(0, (t - 0.2) / 0.8);
      br.solidGroup.scale.y = Math.max(0.04, 1 - shrinkT * shrinkT * 0.96);
      if (t >= 0.45) {
        br.burnedGroup.visible = true;
      }

      br.burnLightAnchor.active = true;
      br.burnLightAnchor.intensity = flare * (7.5 + Math.sin(this.simTime * 30 + idx) * 1.4);

      if (t >= 1) {
        br.burning = false;
        br.burned = true;
        br.solidGroup.visible = false;
        br.solidGroup.scale.y = 1;
        br.solidGroup.position.x = 0;
        br.burnFlamesGroup.visible = false;
        br.burnedGroup.visible = true;
        br.vineMat.emissive.setHex(0x000000);
        br.vineMat.emissiveIntensity = 0;
        br.burnLightAnchor.active = false;
        br.burnLightAnchor.intensity = 0;
      }
    });

    this.sconceFlames.forEach((sf) => {
      const sway = Math.sin(this.simTime * 11 + sf.phase) * 0.08 + Math.cos(this.simTime * 19 + sf.phase) * 0.05;
      const fy = 0.92 + Math.sin(this.simTime * 18 + sf.phase) * 0.16 + Math.cos(this.simTime * 29 + sf.phase) * 0.07;
      const fx = 1.0 - (fy - 0.92) * 0.25;
      sf.flame.scale.set(fx, fy, fx);
      sf.flame.rotation.z = sway;
      if (sf.lightAnchor) {
        sf.lightAnchor.intensity =
          sf.baseIntensity +
          Math.sin(this.simTime * 16 + sf.phase) * 0.2 +
          Math.cos(this.simTime * 27 + sf.phase) * 0.1;
      }
    });

    this.checkpoints.forEach((cp, idx) => {
      if (cp.lit) {
        const fy = 0.92 + Math.sin(this.simTime * 17 + idx) * 0.15 + Math.cos(this.simTime * 26 + idx) * 0.07;
        cp.flame.scale.set(1, fy, 1);
        cp.flame.rotation.z = Math.sin(this.simTime * 12 + idx) * 0.08;
        cp.lightAnchor.intensity =
          2.8 + Math.sin(this.simTime * 15 + idx) * 0.25 + Math.cos(this.simTime * 24 + idx) * 0.14;
      }
    });

    this.braziers.forEach((bz, idx) => {
      if (bz.lit) {
        const fy = 0.96 + Math.sin(this.simTime * 19 + idx) * 0.16 + Math.cos(this.simTime * 28 + idx) * 0.08;
        bz.flame.scale.set(1, fy, 1);
        bz.flame.rotation.z = Math.sin(this.simTime * 13 + idx) * 0.09;
        bz.lightAnchor.intensity = 2.6 + Math.sin(this.simTime * 16 + idx) * 0.25;
      }
    });

    this.pipeValves.forEach((pv) => {
      pv.spinAngle = THREE.MathUtils.damp(pv.spinAngle, pv.targetSpin, 9, dt);
      pv.wheelPivot.rotation.z = pv.spinAngle;
    });

    this.chimeBells.forEach((cb) => {
      cb.swingVel += -cb.swingAngle * 22 * dt;
      cb.swingVel *= Math.exp(-3.2 * dt);
      cb.swingAngle += cb.swingVel * dt;
      cb.bellPivot.rotation.z = cb.swingAngle;
    });

    this.mirrorBusts.forEach((mb) => {
      const targetAngle = -mb.dir * (Math.PI * 0.5);
      let diff = targetAngle - mb.curAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      mb.curAngle += diff * Math.min(1, dt * 11);
      mb.bustPivot.rotation.y = mb.curAngle;
    });

    this.fuseCores.forEach((fc, idx) => {
      if (fc.status === 'carried') {
        const backAngle = this.playerRig.root.rotation.y;
        const backDist = this.isCrouching ? 0.28 : 0.24;
        const backHeight = this.isCrouching ? 0.34 : 0.58;
        fc.mesh.position.set(
          this.px - Math.cos(backAngle) * backDist,
          this.py + backHeight,
          this.pz + Math.sin(backAngle) * backDist
        );
        fc.mesh.rotation.set(0, backAngle, 0.24);
        fc.lightAnchor.x = fc.mesh.position.x;
        fc.lightAnchor.y = fc.mesh.position.y + 0.16;
        fc.lightAnchor.z = fc.mesh.position.z;
      } else if (fc.status === 'world') {
        fc.mesh.position.y = fc.homeY + Math.sin(this.simTime * 2.6 + idx) * 0.03;
        fc.lightAnchor.intensity = 1.45 + Math.sin(this.simTime * 4.2 + idx) * 0.25;
      }
    });

    if (this.dustPoints && this.frameCounter % 3 === 0) {
      const posAttr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < posAttr.count; i++) {
        const idx = i * 3 + 1;
        let y = arr[idx] + dt * 3 * (0.08 + (i % 5) * 0.015);
        if (y > 8) y = -2;
        arr[idx] = y;
      }
      posAttr.needsUpdate = true;
    }

    this.keys.forEach((k) => {
      if (!k.collected) {
        k.mesh.position.y = k.y;
      }
    });

    const handsFreeClimb = this.isClimbing || this.isMantling;
    this.playerRig.lighterGroup.visible = !handsFreeClimb;
    this.playerRig.lighterLight.intensity = this.lighterOn
      ? (handsFreeClimb ? 1.15 : 2.6) +
        Math.sin(this.simTime * 23) * 0.22 +
        Math.cos(this.simTime * 16) * 0.14 +
        Math.sin(this.simTime * 37) * 0.08
      : 0;
    this.playerRig.lighterLight.position.set(
      0.24 + Math.sin(this.simTime * 18) * 0.025,
      -0.02 + Math.cos(this.simTime * 21) * 0.02,
      0.08
    );
    this.playerRig.flameMesh.visible = this.lighterOn && !handsFreeClimb;
    this.playerRig.flameHalo.visible = this.lighterOn && !handsFreeClimb;
    if (this.lighterOn && !handsFreeClimb) {
      const sy = 0.92 + Math.sin(this.simTime * 22) * 0.19 + Math.cos(this.simTime * 31) * 0.08;
      const sx = 1.0 - (sy - 0.92) * 0.22;
      this.playerRig.flameMesh.scale.set(sx, sy, sx);
      this.playerRig.flameMesh.rotation.z =
        THREE.MathUtils.clamp(-this.pvx * 0.055, -0.22, 0.22) + Math.sin(this.simTime * 14) * 0.09;
      this.playerRig.flameHalo.scale.setScalar(0.95 + Math.sin(this.simTime * 19) * 0.14);
    }
  }

  private updateWorld(dt: number): void {
    this.levers.forEach((lv) => {
      if (lv.activated && lv.timedDuration && lv.remainingTime !== undefined) {
        lv.remainingTime -= dt;
        if (lv.remainingTime <= 0) {
          lv.activated = false;
          lv.remainingTime = 0;
          (lv.indicator.material as THREE.MeshBasicMaterial).color.setHex(0xb53c2e);
          this.sound.playInteract('lever');
        }
      }
      const targetRot = lv.activated ? -0.55 : 0.55;
      lv.armPivot.rotation.z = THREE.MathUtils.damp(lv.armPivot.rotation.z, targetRot, 10, dt);
      lv.cog.rotation.z = lv.armPivot.rotation.z * 2.2;
    });

    this.platforms.forEach((p) => {
      p.prevX = p.curX;
      p.prevY = p.curY;
      if (p.def.requiresPuzzleId) {
        const solved = this.isPuzzleSolved(p.def.requiresPuzzleId);
        const targetX = solved ? p.def.x : p.def.x + (p.def.bridgeOffsetX ?? 0);
        const targetY = solved ? p.def.y : p.def.y + (p.def.bridgeOffsetY ?? 0);
        p.curX = THREE.MathUtils.damp(p.curX, targetX, 3.6, dt);
        p.curY = THREE.MathUtils.damp(p.curY, targetY, 3.6, dt);
        p.mesh.position.set(p.curX, p.curY, p.curZ);
      } else if (p.def.isMoving) {
        const powered =
          !p.def.requiresLeverId ||
          Boolean(this.levers.find((lv) => lv.id === p.def.requiresLeverId)?.activated);
        if (powered) {
          const phase = p.def.movePhase ?? 0;
          const speed = p.def.moveSpeed ?? 1;
          const range = p.def.moveRange ?? 1.5;
          const offset = Math.sin(this.simTime * speed + phase) * range;
          if (p.def.moveAxis === 'x') {
            p.curX = p.def.x + offset;
          } else {
            p.curY = p.def.y + offset;
          }
          p.mesh.position.set(p.curX, p.curY, p.curZ);
          if (p.def.isGear && p.mesh.children[0]) {
            p.mesh.children[0].rotation.z += dt * speed * 0.9;
          }
          if (p.driveGears && p.driveGears.length > 0) {
            const deltaMove =
              p.def.moveAxis === 'x' ? p.curX - p.prevX : p.curY - p.prevY;
            const rotDelta = deltaMove * 2.1 + dt * 0.25;
            p.driveGears.forEach((dg, gi) => {
              dg.rotation.z += gi % 2 === 0 ? rotDelta : -rotDelta;
            });
          }
        }
      }
    });

    this.steamVents.forEach((sv) => {
      const shutOff =
        this.levers.some((lv) => lv.activated && Boolean(lv.shutoffVentIds?.includes(sv.id))) ||
        Boolean(sv.shutoffPuzzleId && this.isPuzzleSolved(sv.shutoffPuzzleId));
      const seepMat = sv.warningSeep.material as THREE.MeshBasicMaterial;
      if (shutOff) {
        sv.active = false;
        sv.warningSeep.visible = false;
        seepMat.opacity = 0;
        sv.puffs.forEach((pf) => {
          pf.mesh.visible = false;
          pf.mat.opacity = 0;
        });
        return;
      }
      const t = (this.simTime + sv.phaseOffset) % sv.period;
      sv.active = t < sv.activeDuration;
      const warning = !sv.active && t >= sv.period - 0.65;
      sv.warningSeep.visible = warning || sv.active;
      if (sv.active) {
        seepMat.opacity = 0.28 + Math.sin(this.simTime * 18) * 0.08;
        sv.warningSeep.scale.setScalar(1.0 + Math.sin(this.simTime * 14) * 0.14);
      } else if (warning) {
        const wProg = (t - (sv.period - 0.65)) / 0.65;
        seepMat.opacity = 0.08 + wProg * 0.26;
        sv.warningSeep.scale.setScalar(0.55 + wProg * 0.48);
      } else {
        seepMat.opacity = 0;
      }

      sv.puffs.forEach((pf) => {
        if (!sv.active && !warning) {
          pf.mesh.visible = false;
          pf.mat.opacity = 0;
          return;
        }
        const speed = sv.active ? 1.55 : 0.48;
        const life = (this.simTime * speed + pf.phase) % 1;
        const maxH = sv.active ? sv.length : 0.55;
        const riseY = life * maxH;
        const swirl = Math.sin(this.simTime * 4.5 + pf.phase * 12) * 0.12;
        pf.mesh.visible = true;
        pf.mesh.position.set(
          pf.driftX * life * (sv.active ? 1.15 : 0.65) + swirl,
          riseY,
          pf.driftZ * life * (sv.active ? 1.15 : 0.65)
        );
        pf.mesh.rotation.set(
          this.simTime * 1.4 + pf.phase * 6,
          this.simTime * 1.8 + pf.phase * 8,
          0
        );
        const s = pf.baseScale * (sv.active ? 0.52 + life * 1.48 : 0.36 + life * 0.52);
        pf.mesh.scale.setScalar(s);
        const fade = Math.sin(life * Math.PI);
        pf.mat.opacity = (sv.active ? 0.48 : 0.18) * fade;
      });

      if (sv.active && this.phase === 'PLAYING') {
        const sDist = Math.hypot(this.px - sv.x, this.pz - sv.z);
        if (sDist < 14) {
          this.sound.playSteamHiss(sDist / 14);
        }
      }
    });

    this.plates.forEach((pl) => {
      let pressed = false;
      if (
        Math.abs(this.px - pl.x) < pl.w * 0.5 &&
        Math.abs(this.pz - pl.z) < pl.d * 0.5 &&
        Math.abs(this.py - pl.y) < 0.25
      ) {
        pressed = true;
      }
      for (const c of this.crates) {
        if (
          Math.abs(c.x - pl.x) < pl.w * 0.5 + c.size * 0.25 &&
          Math.abs(c.z - pl.z) < pl.d * 0.5 + c.size * 0.25 &&
          Math.abs(c.y - pl.y) < 0.25
        ) {
          pressed = true;
          break;
        }
      }
      if (pressed !== pl.pressed && this.phase === 'PLAYING') {
        this.sound.playPlateClick(pressed);
      }
      pl.pressed = pressed;
      pl.plateTop.position.y = THREE.MathUtils.damp(
        pl.plateTop.position.y,
        pressed ? 0.015 : 0.08,
        12,
        dt
      );
      (pl.indicator.material as THREE.MeshBasicMaterial).color.setHex(pressed ? 0x63d471 : 0xb53c2e);
    });

    this.gates.forEach((g) => {
      const leverStatuses = g.requiredLevers.map((lid) =>
        Boolean(this.levers.find((lv) => lv.id === lid)?.activated)
      );
      const leversOk = leverStatuses.every(Boolean);
      const plateStates = g.requiresPlateIds.map((pid) =>
        Boolean(this.plates.find((p) => p.id === pid)?.pressed)
      );
      const isInverted =
        g.invertPlate !==
        Boolean(
          g.invertedByLeverId &&
            this.levers.find((lv) => lv.id === g.invertedByLeverId)?.activated
        );
      const plateOk =
        g.requiresPlateIds.length === 0
          ? true
          : isInverted
            ? plateStates.every((s) => !s)
            : plateStates.every(Boolean);
      const keyOk = !g.requiresKeyId || g.unlockedByKey;
      const puzzleOk = this.isPuzzleSolved(g.requiresPuzzleId);

      // Light up individual mechanical lock indicator lamps on the gatehouse jamb
      const statuses: boolean[] = [...leverStatuses];
      plateStates.forEach((s) => statuses.push(isInverted ? !s : s));
      if (g.requiresKeyId) statuses.push(keyOk);
      if (g.requiresPuzzleId) statuses.push(puzzleOk);
      g.indicators.forEach((ind, idx) => {
        const ok = statuses[idx] ?? false;
        (ind.material as THREE.MeshBasicMaterial).color.setHex(ok ? 0x63d471 : 0xb53c2e);
      });

      if (g.lockCylinder) {
        g.lockCylinder.rotation.x = THREE.MathUtils.damp(
          g.lockCylinder.rotation.x,
          keyOk ? Math.PI * 0.5 : 0,
          10,
          dt
        );
      }

      const bossGateOverride = this.getBossGateOpenState(g.id);
      const isOpen =
        bossGateOverride !== null ? bossGateOverride : leversOk && plateOk && keyOk && puzzleOk;
      const targetY = isOpen ? g.yOpen : g.yClosed;
      if (Math.abs(g.curY - targetY) > 0.08 && this.phase === 'PLAYING' && Math.abs(this.px - g.x) < 18) {
        this.sound.playGateMechanism();
      }
      g.curY = THREE.MathUtils.damp(g.curY, targetY, bossGateOverride !== null ? 9.5 : 4.2, dt);

      const rawLift = g.curY - g.yClosed;
      const visualLift = Math.min(rawLift, Math.max(0.25, g.h - 0.38));
      const travel = Math.max(0.1, g.yOpen - g.yClosed);
      const openFrac = THREE.MathUtils.clamp(rawLift / travel, 0, 1);

      g.portcullis.visible = true;
      g.portcullis.position.y = visualLift;
      g.pulleyL.rotation.z = -openFrac * Math.PI * 3.5;
      g.pulleyR.rotation.z = -openFrac * Math.PI * 3.5;

      // Dynamically connect hoist chains from top of moving portcullis to overhead pulley axles
      const portTop = visualLift + g.h - 0.08;
      const pulleyY = g.h + 0.52;
      const chainLen = Math.max(0.14, Math.abs(pulleyY - portTop));
      const chainMidY = (portTop + pulleyY) * 0.5;
      g.chainL.scale.y = chainLen;
      g.chainL.position.y = chainMidY;
      g.chainR.scale.y = chainLen;
      g.chainR.position.y = chainMidY;

      // Heavy iron counterweight physically drops as the portcullis lifts
      g.counterweight.position.y = g.h + 0.15 - openFrac * (g.h * 0.72);
    });

    if (this.exitDoor) {
      const ex = this.world.exit;
      const gateReady =
        !ex.requiresGateId ||
        (this.gates.find((g) => g.id === ex.requiresGateId)?.curY ?? 0) > 1.2;
      const keyReady =
        !ex.requiresKeyId || Boolean(this.keys.find((k) => k.id === ex.requiresKeyId)?.collected);
      const doorUnlocked = gateReady && keyReady;
      this.exitDoor.doorLeaf.rotation.y = THREE.MathUtils.damp(
        this.exitDoor.doorLeaf.rotation.y,
        doorUnlocked ? -1.3 : 0,
        5.5,
        dt
      );
    }

    this.updateTableProps(dt);
    this.updateShards(dt);
  }

  private alertMonstersAt(x: number, z: number, radiusScale: number, isLoudBreak = false): void {
    for (const m of this.monsters) {
      const dist = Math.hypot(x - m.x, z - m.z);
      const minHear = isLoudBreak ? 18.5 : 13.0;
      const hearDist = Math.max(minHear, m.hearingRange * radiusScale);
      if (dist < hearDist && !this.isBlockedByUnburnedBriar(m.x, x, m.y, 2.6)) {
        m.targetX = x;
        m.targetZ = Math.max(1.5, z);
        m.noiseLookX = x;
        m.noiseLookZ = z;
        m.heardLoudNoiseTimer = isLoudBreak ? 6.0 : 4.2;
        m.roamPauseTimer = 0;
        m.giveUpCooldown = 0;
        if (m.actionState === 'GIVE_UP') {
          m.actionState = 'NONE';
          m.reachTimer = 0;
        }
        if (isLoudBreak && dist < 9.5 && Math.abs(this.py - m.y) < 3.6) {
          if (m.state !== 'HUNTING' && !m.hasYelledThisChase) {
            m.hasYelledThisChase = true;
            this.sound.playMonsterYell(m.variant);
          }
          m.state = 'HUNTING';
          m.stateTimer = 4.2;
        } else if (m.state === 'PATROL' || m.state === 'SUSPICIOUS') {
          m.state = 'SUSPICIOUS';
          m.stateTimer = isLoudBreak ? 6.5 : 4.8;
        } else if (m.state === 'HUNTING') {
          m.stateTimer = Math.max(m.stateTimer, 3.8);
        }
      }
    }
  }

  private breakTableProp(p: RuntimeTableProp, pushX: number, pushZ: number): void {
    if (p.state === 'broken') return;
    p.state = 'broken';
    p.group.visible = false;
    this.sound.playBreak(p.shatterKind);
    this.alertMonstersAt(p.x, p.z, 2.85, true);

    // Trim oldest shards if needed
    while (this.propShards.length > 36) {
      const old = this.propShards.shift();
      if (old) this.levelGroup.remove(old.mesh);
    }

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.random() * 0.6;
      const speed = 1.2 + Math.random() * 1.9;
      const shardMesh = createPropShardMesh(p.shatterKind, this.mats);
      shardMesh.position.set(p.x, p.y + 0.08, p.z);
      this.levelGroup.add(shardMesh);
      this.propShards.push({
        x: p.x + Math.cos(angle) * 0.06,
        y: p.y + 0.08,
        z: p.z + Math.sin(angle) * 0.06,
        vx: Math.cos(angle) * speed + pushX * 0.9,
        vy: 1.8 + Math.random() * 2.2,
        vz: Math.sin(angle) * speed + pushZ * 0.9,
        rx: (Math.random() - 0.5) * 14,
        ry: (Math.random() - 0.5) * 14,
        rz: (Math.random() - 0.5) * 14,
        age: 0,
        mesh: shardMesh,
      });
    }
  }

  private updateTableProps(dt: number): void {
    const solids = this.getSolidBoxes(false);
    const pHalf = 0.26;
    const pHeight = this.isCrouching ? 0.62 : 1.15;
    const playerHorizSpeed = Math.hypot(this.pvx, this.pvz);

    for (const p of this.tableProps) {
      if (p.state === 'broken') continue;

      if (p.flame && p.state === 'standing') {
        const fy = 0.92 + Math.sin(this.simTime * 20 + p.x) * 0.16 + Math.cos(this.simTime * 31 + p.z) * 0.08;
        p.flame.scale.set(1, fy, 1);
        p.flame.rotation.z = Math.sin(this.simTime * 13 + p.x) * 0.09;
        if (p.lightAnchor) {
          p.lightAnchor.intensity = 1.15 + Math.sin(this.simTime * 18 + p.x) * 0.16 + Math.cos(this.simTime * 27) * 0.08;
        }
      }

      if (this.phase === 'PLAYING') {
        const dx = p.x - this.px;
        const dz = p.z - this.pz;
        const dist = Math.hypot(dx, dz);
        const vertOverlap =
          this.py <= p.y + p.height + 0.16 && this.py + pHeight >= p.y - 0.06;

        if (dist < p.radius + pHalf + 0.08 && vertOverlap) {
          const len = Math.max(0.01, dist);
          const pushX = dx / len;
          const pushZ = dz / len;

          // Only break on the table if stomped down from above while resting on a surface (never mid-air!)
          const landedFromAbove =
            !p.falling &&
            this.pvy < -2.4 &&
            this.py >= p.y + p.height * 0.28 &&
            dist < p.radius + pHalf;

          if (p.breakable && landedFromAbove) {
            this.breakTableProp(p, pushX * 1.4, pushZ * 1.4);
            continue;
          }

          if (p.state === 'standing') {
            p.state = 'tipped';
            p.tiltDirX = pushX;
            p.tiltDirZ = pushZ;
            p.tiltTarget = Math.PI * 0.48;
            p.vx = pushX * (2.2 + Math.min(2.2, playerHorizSpeed * 0.48));
            p.vz = pushZ * (2.2 + Math.min(2.2, playerHorizSpeed * 0.48));
            if (p.flame) p.flame.visible = false;
            if (p.lightAnchor) p.lightAnchor.active = false;
            this.sound.playBreak('tip');
            if (!this.isCrouching) {
              this.alertMonstersAt(p.x, p.z, 1.35, false);
            }
          } else if (!p.falling) {
            p.vx = pushX * Math.max(1.85, playerHorizSpeed * 0.65);
            p.vz = pushZ * Math.max(1.85, playerHorizSpeed * 0.65);
          }
        }
      }

      // Slide, tumble off table edges, and shatter strictly upon hitting ground below
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const dampRate = p.falling ? 1.4 : 6.2;
      p.vx = THREE.MathUtils.damp(p.vx, 0, dampRate, dt);
      p.vz = THREE.MathUtils.damp(p.vz, 0, dampRate, dt);

      const supportMargin = p.falling ? 0.08 : 0.14;
      let supportY = -10;
      for (const s of solids) {
        if (
          p.x >= s.x1 - 0.02 &&
          p.x <= s.x2 + 0.02 &&
          p.z >= s.z1 - 0.02 &&
          p.z <= s.z2 + 0.02 &&
          s.y2 <= p.y + supportMargin
        ) {
          if (s.y2 > supportY) supportY = s.y2;
        }
      }

      if (p.y > supportY + 0.015) {
        if (!p.falling) {
          p.falling = true;
          p.fallPeakY = p.y;
        } else {
          p.fallPeakY = Math.max(p.fallPeakY, p.y);
        }
        p.vy -= 22 * dt;
        p.y += p.vy * dt;
        p.tiltPivot.rotation.x += dt * 7.5;
        if (p.state === 'standing') {
          p.state = 'tipped';
          p.tiltTarget = Math.PI * 0.48;
          if (p.flame) p.flame.visible = false;
          if (p.lightAnchor) p.lightAnchor.active = false;
        }
        if (p.y <= supportY) {
          p.y = supportY;
          const dropHeight = p.fallPeakY - supportY;
          if (p.breakable && (p.vy < -2.2 || dropHeight > 0.45)) {
            this.breakTableProp(p, p.vx, p.vz);
            continue;
          }
          p.falling = false;
          p.fallPeakY = supportY;
          if (p.vy < -2.2) {
            this.sound.playBreak('tip');
            p.vy = -p.vy * 0.22;
          } else {
            p.vy = 0;
          }
        }
      } else {
        p.y = supportY;
        p.vy = 0;
        p.falling = false;
        p.fallPeakY = supportY;
      }

      p.tiltAngle = THREE.MathUtils.damp(p.tiltAngle, p.tiltTarget, 11, dt);
      p.group.position.set(p.x, p.y, p.z);
      p.group.rotation.y = Math.atan2(-p.tiltDirZ, p.tiltDirX);
      p.tiltPivot.rotation.z = -p.tiltAngle;
      p.tiltPivot.position.y = p.radius * 0.65 * Math.sin(p.tiltAngle);
    }
  }

  private updateShards(dt: number): void {
    const solids = this.getSolidBoxes(false);
    for (const sh of this.propShards) {
      sh.age += dt;
      sh.x += sh.vx * dt;
      sh.z += sh.vz * dt;
      sh.vy -= 22 * dt;
      sh.y += sh.vy * dt;

      let supportY = -10;
      for (const s of solids) {
        if (sh.x >= s.x1 && sh.x <= s.x2 && sh.z >= s.z1 && sh.z <= s.z2 && s.y2 <= sh.y + 0.25) {
          if (s.y2 > supportY) supportY = s.y2;
        }
      }

      if (sh.y <= supportY + 0.02) {
        sh.y = supportY + 0.02;
        if (sh.vy < -1.2) {
          sh.vy = -sh.vy * 0.28;
          sh.vx *= 0.55;
          sh.vz *= 0.55;
        } else {
          sh.vy = 0;
          sh.vx = THREE.MathUtils.damp(sh.vx, 0, 10, dt);
          sh.vz = THREE.MathUtils.damp(sh.vz, 0, 10, dt);
        }
      } else {
        sh.mesh.rotation.x += sh.rx * dt;
        sh.mesh.rotation.y += sh.ry * dt;
        sh.mesh.rotation.z += sh.rz * dt;
      }

      sh.mesh.position.set(sh.x, sh.y, sh.z);
    }
  }

  private initColliderCaches(): void {
    this.staticSolids = [...this.pillarSolidBoxes];
    this.movingSolidBoxes = [];
    this.gateSolidBoxes = [];
    this.briarSolidBoxes = [];
    this.crateSolidBoxes = [];

    for (const p of this.platforms) {
      const box: SolidBox = {
        x1: p.curX - p.def.w / 2,
        x2: p.curX + p.def.w / 2,
        y1: p.curY - p.def.h / 2,
        y2: p.curY + p.def.h / 2,
        z1: p.curZ - p.d / 2,
        z2: p.curZ + p.d / 2,
        platform: p,
      };
      if (p.def.isMoving || p.def.requiresPuzzleId) {
        this.movingSolidBoxes.push({ plat: p, box });
      } else {
        this.staticSolids.push(box);
      }
    }

    for (const h of this.world.hideaways) {
      const hz = h.z ?? -0.35;
      const hd = h.d ?? 2.6;
      if (h.kind === 'table') {
        this.staticSolids.push({
          x1: h.x - h.w / 2,
          x2: h.x + h.w / 2,
          y1: h.y + h.h,
          y2: h.y + h.h + 0.24,
          z1: hz - hd / 2,
          z2: hz + hd / 2,
        });
        const legHalf = 0.13;
        const legOffsets = [
          [-h.w / 2 + 0.22, hd / 2 - 0.22],
          [h.w / 2 - 0.22, hd / 2 - 0.22],
          [-h.w / 2 + 0.22, -hd / 2 + 0.22],
          [h.w / 2 - 0.22, -hd / 2 + 0.22],
        ];
        legOffsets.forEach(([lx, lz]) => {
          this.staticSolids.push({
            x1: h.x + lx - legHalf,
            x2: h.x + lx + legHalf,
            y1: h.y,
            y2: h.y + h.h,
            z1: hz + lz - legHalf,
            z2: hz + lz + legHalf,
            noClimb: true,
          });
        });
      } else if (h.kind === 'cabinet') {
        this.staticSolids.push(
          {
            x1: h.x - h.w / 2,
            x2: h.x + h.w / 2,
            y1: h.y + h.h,
            y2: h.y + h.h + 1.66,
            z1: hz - hd / 2,
            z2: hz + hd / 2,
          },
          {
            x1: h.x - h.w / 2,
            x2: h.x + h.w / 2,
            y1: h.y,
            y2: h.y + h.h + 1.5,
            z1: hz - hd / 2,
            z2: hz - hd / 2 + 0.25,
            noClimb: true,
          },
          {
            x1: h.x - h.w / 2,
            x2: h.x - h.w / 2 + 0.24,
            y1: h.y,
            y2: h.y + h.h,
            z1: hz - hd / 2,
            z2: hz + hd / 2,
            noClimb: true,
          },
          {
            x1: h.x + h.w / 2 - 0.24,
            x2: h.x + h.w / 2,
            y1: h.y,
            y2: h.y + h.h,
            z1: hz - hd / 2,
            z2: hz + hd / 2,
            noClimb: true,
          }
        );
      } else {
        this.staticSolids.push(
          {
            x1: h.x - h.w / 2,
            x2: h.x + h.w / 2,
            y1: h.y + h.h,
            y2: h.y + h.h + 0.35,
            z1: hz - hd / 2,
            z2: hz + hd / 2,
          },
          {
            x1: h.x - h.w / 2,
            x2: h.x - h.w / 2 + 0.32,
            y1: h.y,
            y2: h.y + h.h,
            z1: hz - hd / 2,
            z2: hz + hd / 2,
            noClimb: true,
          },
          {
            x1: h.x + h.w / 2 - 0.32,
            x2: h.x + h.w / 2,
            y1: h.y,
            y2: h.y + h.h,
            z1: hz - hd / 2,
            z2: hz + hd / 2,
            noClimb: true,
          }
        );
      }
    }

    this.staticSolids.push(
      {
        x1: this.world.exit.x - 0.35,
        x2: this.world.exit.x + 0.35,
        y1: this.world.exit.y,
        y2: this.world.exit.y + 2.7,
        z1: this.world.exit.z - 1.07,
        z2: this.world.exit.z - 0.77,
        noClimb: true,
      },
      {
        x1: this.world.exit.x - 0.35,
        x2: this.world.exit.x + 0.35,
        y1: this.world.exit.y,
        y2: this.world.exit.y + 2.7,
        z1: this.world.exit.z + 0.77,
        z2: this.world.exit.z + 1.07,
        noClimb: true,
      }
    );

    for (const g of this.gates) {
      // Solid gatehouse bulkhead wall above the doorway arch so nothing can pass or see through above the gate
      this.staticSolids.push({
        x1: g.x - g.w * 0.4,
        x2: g.x + g.w * 0.4,
        y1: g.yClosed + g.h,
        y2: 9.0,
        z1: -6.5,
        z2: 7.5,
        noClimb: true,
      });
      this.gateSolidBoxes.push({
        gate: g,
        box: {
          x1: g.x - g.w / 2,
          x2: g.x + g.w / 2,
          y1: g.curY,
          y2: g.curY + g.h,
          z1: -6.5,
          z2: 7.5,
          isGate: true,
        },
      });
    }

    for (const br of this.briars) {
      this.briarSolidBoxes.push({
        briar: br,
        box: {
          x1: br.x - 0.68,
          x2: br.x + 0.68,
          y1: br.y,
          y2: br.y + br.h,
          z1: -6.5,
          z2: 7.5,
          isGate: true,
          noClimb: true,
        },
      });
    }

    for (const c of this.crates) {
      this.crateSolidBoxes.push({
        crate: c,
        box: {
          x1: c.x - c.size / 2,
          x2: c.x + c.size / 2,
          y1: c.y,
          y2: c.y + c.size,
          z1: c.z - c.size / 2,
          z2: c.z + c.size / 2,
        },
      });
    }
  }

  private getSolidBoxes(includeCrates = true): SolidBox[] {
    const boxes = this.solidsWorkBuf;
    boxes.length = 0;

    for (let i = 0; i < this.staticSolids.length; i++) {
      boxes.push(this.staticSolids[i]);
    }

    for (let i = 0; i < this.movingSolidBoxes.length; i++) {
      const entry = this.movingSolidBoxes[i];
      const p = entry.plat;
      const b = entry.box;
      b.x1 = p.curX - p.def.w / 2;
      b.x2 = p.curX + p.def.w / 2;
      b.y1 = p.curY - p.def.h / 2;
      b.y2 = p.curY + p.def.h / 2;
      boxes.push(b);
    }

    for (let i = 0; i < this.gateSolidBoxes.length; i++) {
      const entry = this.gateSolidBoxes[i];
      if (entry.gate.curY < entry.gate.yClosed + entry.gate.h - 0.55) {
        entry.box.y1 = entry.gate.curY;
        entry.box.y2 = entry.gate.curY + entry.gate.h;
        boxes.push(entry.box);
      }
    }

    for (let i = 0; i < this.briarSolidBoxes.length; i++) {
      const entry = this.briarSolidBoxes[i];
      if (!entry.briar.burned) {
        boxes.push(entry.box);
      }
    }

    if (includeCrates) {
      for (let i = 0; i < this.crateSolidBoxes.length; i++) {
        const entry = this.crateSolidBoxes[i];
        const c = entry.crate;
        const b = entry.box;
        b.x1 = c.x - c.size / 2;
        b.x2 = c.x + c.size / 2;
        b.y1 = c.y;
        b.y2 = c.y + c.size;
        b.z1 = c.z - c.size / 2;
        b.z2 = c.z + c.size / 2;
        boxes.push(b);
      }
    }

    return boxes;
  }

  private updatePooledLights(): void {
    const poolCount = this.pointLightPool.length;
    if (poolCount > 0) {
      const bestIdx = [-1, -1, -1, -1];
      const bestDist = [1e9, 1e9, 1e9, 1e9];
      const maxRangeSq = 24 * 24;

      for (let i = 0; i < this.localLights.length; i++) {
        const l = this.localLights[i];
        if (!l.active || l.intensity <= 0.01) continue;
        const dx = l.x - this.camX;
        const dy = l.y - this.camY;
        const distSq = dx * dx + dy * dy;
        if (distSq > maxRangeSq) continue;

        for (let slot = 0; slot < poolCount; slot++) {
          if (distSq < bestDist[slot]) {
            for (let shift = poolCount - 1; shift > slot; shift--) {
              bestDist[shift] = bestDist[shift - 1];
              bestIdx[shift] = bestIdx[shift - 1];
            }
            bestDist[slot] = distSq;
            bestIdx[slot] = i;
            break;
          }
        }
      }

      for (let slot = 0; slot < poolCount; slot++) {
        const pl = this.pointLightPool[slot];
        const idx = bestIdx[slot];
        if (idx >= 0) {
          const src = this.localLights[idx];
          pl.position.set(src.x, src.y, src.z);
          pl.color.setHex(src.color);
          pl.intensity = src.intensity;
          pl.distance = src.distance;
          pl.decay = src.decay;
        } else {
          pl.intensity = 0;
        }
      }
    }

    const lanternCount = this.monsterLanternPool.length;
    if (lanternCount > 0) {
      const nearbyMonsters = this.monsters
        .filter((m) => Math.abs(m.x - this.camX) <= 28)
        .sort((a, b) => Math.abs(a.x - this.camX) - Math.abs(b.x - this.camX));

      const activeCount = Math.min(lanternCount, nearbyMonsters.length);
      for (let i = 0; i < activeCount; i++) {
        const m = nearbyMonsters[i];
        const lp = this.monsterLanternPool[i];
        m.rig.root.updateMatrixWorld(true);
        m.rig.lanternPivot.localToWorld(this._tmpVecA.set(0, -0.34, 0));
        lp.position.copy(this._tmpVecA);

        const flicker =
          1 +
          Math.sin(this.simTime * 15 + m.x * 1.7) * 0.08 +
          Math.cos(this.simTime * 27 + m.z * 2.3) * 0.05;
        lp.color.setHex(0xffd288);
        lp.intensity = (m.state === 'HUNTING' ? 10.8 : 9.2) * flicker;
      }
      for (let slot = activeCount; slot < lanternCount; slot++) {
        this.monsterLanternPool[slot].intensity = 0;
      }
    }
  }

  private updatePlayer(dt: number): void {
    // Cinematic multi-phase burning animation: boy braces close, blasts a roaring flame jet straight from his lighter onto the wooden face!
    if (this.boss && this.boss.active && !this.boss.defeated && this.boss.state === 'MELTING') {
      this.lighterOn = true;
      this.pvx = 0;
      this.pvz = 0;
      this.pvy = 0;
      const b = this.boss;
      const burnProg = THREE.MathUtils.clamp(1 - b.meltTimer / 2.35, 0, 1);
      const isFinaleRecoil = burnProg > 0.84;
      const headPos = this._tmpVecA;
      b.rig.headGroup.getWorldPosition(headPos);
      const standSide = this.px <= headPos.x ? -1 : 1;
      const standDist = isFinaleRecoil ? 2.05 : 1.56;
      const targetStandX = headPos.x + standSide * standDist;
      this.px = THREE.MathUtils.damp(this.px, targetStandX, isFinaleRecoil ? 9 : 6.5, dt);
      this.pz = THREE.MathUtils.damp(this.pz, headPos.z + 0.12, 8, dt);
      this.py = THREE.MathUtils.damp(this.py, 0.02, 10, dt);
      this.yaw = standSide < 0 ? 0 : Math.PI;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.yaw;

      // Boy leans hard forward with trembling outstretched lighter arm, then whips back on the blast finale
      const tremble = Math.sin(this.simTime * 46) * 0.045;
      this.playerRig.bodyPivot.position.y = THREE.MathUtils.damp(
        this.playerRig.bodyPivot.position.y,
        isFinaleRecoil ? -0.14 : -0.3 + Math.sin(this.simTime * 22) * 0.025,
        14,
        dt
      );
      this.playerRig.torsoGroup.rotation.z = THREE.MathUtils.damp(
        this.playerRig.torsoGroup.rotation.z,
        isFinaleRecoil ? 0.22 : -0.62 + tremble,
        15,
        dt
      );
      this.playerRig.headGroup.rotation.z = THREE.MathUtils.damp(
        this.playerRig.headGroup.rotation.z,
        isFinaleRecoil ? -0.1 : 0.42,
        14,
        dt
      );
      this.playerRig.leftHip.rotation.z = THREE.MathUtils.damp(this.playerRig.leftHip.rotation.z, 0.96, 14, dt);
      this.playerRig.rightHip.rotation.z = THREE.MathUtils.damp(this.playerRig.rightHip.rotation.z, 0.56, 14, dt);
      this.playerRig.leftKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.leftKnee.rotation.z, -1.38, 14, dt);
      this.playerRig.rightKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.rightKnee.rotation.z, -1.48, 14, dt);
      this.playerRig.leftShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.leftShoulder.rotation.z, isFinaleRecoil ? -0.3 : 0.52, 14, dt);
      this.playerRig.leftElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.leftElbow.rotation.z, 0.72, 14, dt);
      this.playerRig.rightShoulder.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightShoulder.rotation.z,
        isFinaleRecoil ? 0.35 : 1.38 + tremble * 1.8,
        18,
        dt
      );
      this.playerRig.rightElbow.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightElbow.rotation.z,
        isFinaleRecoil ? 0.8 : 0.14,
        18,
        dt
      );

      // Update world matrices so jet originates EXACTLY from the lighter flame in the boy's hand
      this.playerRig.root.updateMatrixWorld(true);
      const jetOrigin = this._tmpVecB;
      this.playerRig.flameMesh.getWorldPosition(jetOrigin);
      const jetDist = Math.max(0.45, jetOrigin.distanceTo(headPos));

      const jet = b.burnJetGroup;
      jet.visible = !isFinaleRecoil;
      jet.position.copy(jetOrigin);
      jet.lookAt(headPos);
      const ramp = Math.min(1, burnProg / 0.14);
      const pulse = (0.9 + Math.sin(this.simTime * 52) * 0.24) * ramp;
      jet.scale.set(pulse, pulse, jetDist);

      const impactOrb = jet.userData.impactOrb as THREE.Mesh | undefined;
      const impactHalo = jet.userData.impactHalo as THREE.Mesh | undefined;
      if (impactOrb && impactHalo) {
        const orbS = 0.75 + Math.sin(this.simTime * 44) * 0.32 + ramp * 0.45;
        impactOrb.scale.set(orbS / Math.max(0.3, pulse), orbS / Math.max(0.3, pulse), orbS / Math.max(0.3, jetDist));
        impactHalo.scale.copy(impactOrb.scale).multiplyScalar(1.15);
      }
      const embers = jet.userData.embers as THREE.Mesh[] | undefined;
      if (embers) {
        embers.forEach((em, idx) => {
          const t = (this.simTime * 4.2 + idx / embers.length) % 1;
          const spread = 0.1 + t * 0.48;
          em.position.set(
            Math.sin(this.simTime * 24 + idx * 1.9) * spread,
            Math.cos(this.simTime * 21 + idx * 2.3) * spread,
            t
          );
          em.scale.setScalar((1 - t * 0.4) * 1.15);
        });
      }

      // Flare the player's lighter violently so the entire boss room flashes orange with firelight!
      this.playerRig.lighterLight.intensity = 12.5 + Math.sin(this.simTime * 48) * 3.5;
      this.playerRig.lighterLight.distance = 16;
      return;
    }

    if (this.input.lighterPressed) {
      this.input.lighterPressed = false;
      this.lighterOn = !this.lighterOn;
      this.sound.playLighter(this.lighterOn);
    }

    this.ladderCooldown = Math.max(0, this.ladderCooldown - dt);
    this.chandCooldown = Math.max(0, this.chandCooldown - dt);
    this.loudImpactTimer = Math.max(0, this.loudImpactTimer - dt);

    const matchLadder = (l: (typeof this.world.ladders)[number]) =>
      Math.abs(this.px - l.x) < 0.78 &&
      Math.abs(this.pz - (l.z ?? -0.1)) < 0.98 &&
      this.py >= l.yBottom - 0.35 &&
      this.py <= l.yTop + 0.35;

    let ladder =
      this.isClimbing && this.activeLadderId
        ? this.world.ladders.find((l) => l.id === this.activeLadderId && matchLadder(l))
        : undefined;
    if (!ladder && !this.isClimbing) {
      ladder = this.world.ladders.find(matchLadder);
    }

    if (
      !this.isMantling &&
      this.ladderCooldown <= 0 &&
      ladder &&
      (this.isClimbing ||
        (this.input.inward && this.py < ladder.yTop - 0.05) ||
        (this.input.outward && !this.grounded && this.py > ladder.yBottom + 0.05))
    ) {
      this.isClimbing = true;
      this.activeLadderId = ladder.id;
      this.yaw = Math.PI / 2;
      this.px = THREE.MathUtils.damp(this.px, ladder.x, 14, dt);
      this.pz = THREE.MathUtils.damp(this.pz, ladder.z ?? -0.1, 14, dt);
      this.pvy = 0;
    } else if (!ladder) {
      this.isClimbing = false;
      this.activeLadderId = null;
    }

    // Keep player crouched until their full collider radius (0.26 + 0.04 margin) clears cover
    // so standing up right at a table/planter/cabinet edge never clips the top and teleports sideways.
    const underHideaway = this.world.hideaways.find((h) => {
      const hz = h.z ?? -0.35;
      const hd = h.d ?? 2.6;
      return (
        Math.abs(this.px - h.x) <= h.w * 0.5 + 0.3 &&
        Math.abs(this.pz - hz) <= hd * 0.5 + 0.3 &&
        this.py >= h.y - 0.15 &&
        this.py < h.y + h.h - 0.05
      );
    });

    const wasCrouching = this.isCrouching;
    const wantsCrouch = this.input.crouch || Boolean(underHideaway);
    this.isCrouching = wantsCrouch && !this.isClimbing && !this.isMantling;
    if (this.isCrouching) {
      this.loudImpactTimer = 0;
      this.isWalkingLoud = false;
      this.isRunningLoud = false;
    }
    if (wasCrouching !== this.isCrouching && this.grounded) {
      this.sound.playClothRustle();
    }
    this.isHidden = Boolean(underHideaway && this.isCrouching);

    const pHalf = 0.26;
    const pHeight = this.isCrouching ? 0.62 : 1.15;

    const moveX = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const moveZ = (this.input.outward ? 1 : 0) - (this.input.inward ? 1 : 0);
    const moveLen = Math.hypot(moveX, moveZ);
    const dirX = moveLen > 0 ? moveX / moveLen : 0;
    const dirZ = moveLen > 0 ? moveZ / moveLen : 0;

    const wantsSprint =
      this.input.sprint && !this.isCrouching && !this.isClimbing && moveLen > 0 && this.stamina > 2;
    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 28);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 20);
    }

    const baseSpeed = this.isCrouching ? 2.45 : wantsSprint ? 5.65 : 3.95;

    this.isPushingCrate = false;

    if (this.activeChandelier) {
      const sc = this.activeChandelier;
      const pump = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      sc.angVel += -Math.sin(sc.angle) * 14.2 * dt + pump * 3.8 * dt;
      sc.angVel *= Math.exp(-0.55 * dt);
      sc.angle = THREE.MathUtils.clamp(sc.angle + sc.angVel * dt, -0.92, 0.92);
      if (Math.abs(sc.angle) >= 0.91 && Math.sign(sc.angVel) === Math.sign(sc.angle)) {
        sc.angVel *= -0.15;
      }

      const ringX = sc.pivotX + Math.sin(sc.angle) * sc.armLength;
      const ringY = sc.pivotY - Math.cos(sc.angle) * sc.armLength;
      this.px = ringX;
      this.py = ringY - 1.12;
      this.pz = THREE.MathUtils.damp(this.pz, sc.pivotZ, 12, dt);
      this.pvx = 0;
      this.pvy = 0;
      this.pvz = 0;
      this.grounded = false;
      this.isCrouching = false;
      this.isClimbing = false;
      if (pump !== 0) this.yaw = pump > 0 ? 0 : Math.PI;
      else if (Math.abs(sc.angVel) > 0.2) this.yaw = sc.angVel > 0 ? 0 : Math.PI;

      if (this.input.jumpPressed) {
        this.input.jumpPressed = false;
        const tangVx = Math.cos(sc.angle) * sc.angVel * sc.armLength;
        this.activeChandelier = null;
        this.chandCooldown = 0.45;
        this.pvx = THREE.MathUtils.clamp(tangVx * 1.35 + pump * 3.4, -9.5, 9.5);
        this.pvy = 8.9;
        this.sound.playInteract('jump');
      } else if (this.input.crouch || this.input.outward) {
        this.activeChandelier = null;
        this.chandCooldown = 0.45;
        this.pvy = -1.5;
      }
    } else if (this.isMantling) {
      this.mantleTimer += dt;
      const t = Math.min(1, this.mantleTimer / this.mantleDuration);
      // Phase 1 (0..0.36): catch ledge & dangle/kick; Phase 2 (0.36..0.78): heave up; Phase 3: push & stand
      const yPhase = t < 0.36 ? (t / 0.36) * 0.22 : 0.22 + ((t - 0.36) / 0.64) * 0.78;
      const yEase = 1 - Math.pow(1 - yPhase, 2);
      const xzRaw = Math.max(0, (t - 0.34) / 0.66);
      const xzEase = xzRaw * xzRaw * (3 - 2 * xzRaw);

      this.px = THREE.MathUtils.lerp(this.mantleStartX, this.mantleTargetX, xzEase);
      this.py = THREE.MathUtils.lerp(this.mantleStartY, this.mantleTargetY, yEase);
      this.pz = THREE.MathUtils.lerp(this.mantleStartZ, this.mantleTargetZ, xzEase);
      this.pvx = 0;
      this.pvy = 0;
      this.pvz = 0;

      if (t >= 1) {
        this.isMantling = false;
        this.grounded = true;
      }
    } else if (this.isClimbing && ladder) {
      const climbDir = (this.input.inward ? 1 : 0) - (this.input.outward ? 1 : 0);
      const climbSolids = this.getSolidBoxes(true);
      const prevClimbY = this.py;
      const lz = ladder.z ?? -0.1;
      this.py += climbDir * 3.2 * dt;
      if (Math.abs(climbDir) > 0.05) {
        this.climbCycle += climbDir * dt * 8.5;
        const sign = Math.sin(this.climbCycle) >= 0 ? 1 : -1;
        if (sign !== this.lastClimbStepSign) {
          this.lastClimbStepSign = sign;
          this.sound.playClimb('ladder');
        }
      }
      this.pvx = 0;
      this.pvz = 0;
      this.isWalkingLoud = false;
      this.isRunningLoud = false;

      // Prevent climbing through ANY solid floor or overhead ceiling slab directly in the ladder shaft,
      // without colliding sideways or vertically against platforms that sit behind a front-mounted ladder.
      for (const s of climbSolids) {
        if (lz > s.z2 - 0.04 || lz < s.z1 + 0.04) continue;
        if (Math.abs(s.y2 - ladder.yTop) <= 0.35 && (ladder.x < s.x1 + 0.04 || ladder.x > s.x2 - 0.04)) {
          continue;
        }
        if (ladder.x + 0.18 > s.x1 && ladder.x - 0.18 < s.x2) {
          if (climbDir > 0 && prevClimbY + pHeight <= s.y1 + 0.25 && this.py + pHeight > s.y1) {
            this.py = s.y1 - pHeight;
          } else if (climbDir < 0 && prevClimbY >= s.y2 - 0.25 && this.py <= s.y2) {
            this.py = s.y2;
            this.isClimbing = false;
            this.activeLadderId = null;
            this.grounded = true;
            this.ladderCooldown = 0.2;
          }
        }
      }

      // Near top of ladder: smoothly mantle onto the upper deck from t = 0 (no sudden position pop)
      if (climbDir > 0 && this.py >= ladder.yTop - 0.16) {
        let landing: SolidBox | null = null;
        let bestDist = Infinity;
        for (const s of climbSolids) {
          if (s.isGate || s.noClimb) continue;
          if (Math.abs(s.y2 - ladder.yTop) > 0.36) continue;
          const nearX = Math.max(0, s.x1 - ladder.x, ladder.x - s.x2);
          const nearZ = Math.max(0, s.z1 - lz, lz - s.z2);
          const dRim = Math.hypot(nearX, nearZ) + (s.platform ? 0 : 0.4);
          if (Math.hypot(nearX, nearZ) < 1.35 && dRim < bestDist) {
            bestDist = dRim;
            landing = s;
          }
        }
        if (landing) {
          const targetX = THREE.MathUtils.clamp(ladder.x, landing.x1 + 0.34, landing.x2 - 0.34);
          const targetZ = THREE.MathUtils.clamp(lz, landing.z1 + 0.34, landing.z2 - 0.34);
          this.isClimbing = false;
          this.activeLadderId = null;
          this.isMantling = true;
          this.mantleTimer = 0;
          this.mantleDuration = 0.42;
          this.mantleStartX = this.px;
          this.mantleStartY = this.py;
          this.mantleStartZ = this.pz;
          this.mantleTargetX = targetX;
          this.mantleTargetY = landing.y2;
          this.mantleTargetZ = targetZ;
          this.yaw = Math.atan2(-(targetZ - this.pz), targetX - this.px);
          this.sound.playClimb('ledge');
        } else if (this.py >= ladder.yTop) {
          this.py = ladder.yTop;
          this.isClimbing = false;
          this.activeLadderId = null;
          this.ladderCooldown = 0.2;
        }
      } else if (this.py <= ladder.yBottom && this.input.outward) {
        this.py = ladder.yBottom;
        this.isClimbing = false;
        this.activeLadderId = null;
        this.grounded = true;
        this.ladderCooldown = 0.2;
      }
      if (this.input.jumpPressed) {
        this.input.jumpPressed = false;
        this.isClimbing = false;
        this.activeLadderId = null;
        this.ladderCooldown = 0.28;
        this.pvy = 8.4;
        this.pvx = moveX * 3.8;
        this.sound.playInteract('jump');
      }
    } else {
      const targetVx = dirX * baseSpeed;
      const targetVz = dirZ * (baseSpeed * 0.88);
      this.pvx = THREE.MathUtils.damp(this.pvx, targetVx, this.grounded ? 18 : 9, dt);
      this.pvz = THREE.MathUtils.damp(this.pvz, targetVz, this.grounded ? 18 : 9, dt);

      if (moveLen > 0.05) {
        this.yaw = Math.atan2(-dirZ, dirX);
      }

      if (this.grounded) {
        this.coyoteTimer = 0.11;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      if (this.input.jumpPressed) {
        this.jumpBuffer = 0.12;
        this.input.jumpPressed = false;
      } else {
        this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
      }

      if (this.jumpBuffer > 0 && this.coyoteTimer > 0 && !underHideaway) {
        this.pvy = 9.85;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBuffer = 0;
        this.sound.playInteract('jump');
      }

      this.pvy -= 22.0 * dt;
      this.pvy = Math.max(-18, this.pvy);

      const nextX = this.px + this.pvx * dt;
      let nextZ = this.pz + this.pvz * dt;
      const worldSolids = this.getSolidBoxes(false);

      // Push/Pull crates in X & Z
      for (const c of this.crates) {
        const nearY = this.py < c.y + c.size - 0.1 && this.py + pHeight > c.y + 0.05;
        if (!nearY) continue;
        const dx = nextX - c.x;
        const dz = nextZ - c.z;
        const minGap = pHalf + c.size * 0.5;
        if (Math.abs(dx) < minGap + 0.06 && Math.abs(dz) < minGap + 0.06) {
          if (moveLen > 0.08 && this.grounded) {
            this.isPushingCrate = true;
            this.pushCrateYaw = Math.atan2(-(c.z - this.pz), c.x - this.px);
          }
          if (Math.abs(dx) < minGap && Math.abs(dz) < minGap) {
            if (Math.abs(dx) > Math.abs(dz)) {
              c.vx = (dx > 0 ? -1 : 1) * 2.1;
            } else {
              c.vz = (dz > 0 ? -1 : 1) * 1.9;
            }
          }
        } else if (
          this.input.interactHeld &&
          Math.hypot(dx, dz) < minGap + 0.65 &&
          moveLen > 0.1
        ) {
          c.vx = dirX * 2.0;
          c.vz = dirZ * 1.8;
          if (this.grounded) {
            this.isPushingCrate = true;
            this.pushCrateYaw = Math.atan2(-(c.z - this.pz), c.x - this.px);
          }
        }
      }
      if (this.isPushingCrate) {
        this.yaw = this.pushCrateYaw;
      }

      // Update crates with full solid collisions
      let anyCrateMoving = false;
      for (const c of this.crates) {
        if (Math.hypot(c.vx, c.vz) > 0.35 && Math.abs(this.px - c.x) < 2.2) {
          anyCrateMoving = true;
        }
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        c.vx = THREE.MathUtils.damp(c.vx, 0, 14, dt);
        c.vz = THREE.MathUtils.damp(c.vz, 0, 14, dt);
        c.z = THREE.MathUtils.clamp(c.z, this.world.bounds.minZ + 0.6, this.world.bounds.maxZ - 0.6);

        for (const s of worldSolids) {
          if (
            c.y + c.size > s.y1 + 0.05 &&
            c.y < s.y2 - 0.05 &&
            c.z + c.size * 0.45 > s.z1 &&
            c.z - c.size * 0.45 < s.z2
          ) {
            if (c.x + c.size * 0.5 > s.x1 && c.x - c.size * 0.5 < s.x2) {
              if (c.x < (s.x1 + s.x2) * 0.5) c.x = s.x1 - c.size * 0.5;
              else c.x = s.x2 + c.size * 0.5;
            }
          }
        }

        c.vy -= 22 * dt;
        c.y += c.vy * dt;
        for (const s of worldSolids) {
          if (
            c.x + c.size * 0.45 > s.x1 &&
            c.x - c.size * 0.45 < s.x2 &&
            c.z + c.size * 0.45 > s.z1 &&
            c.z - c.size * 0.45 < s.z2
          ) {
            if (c.y <= s.y2 && c.y >= s.y2 - 0.6 && c.vy <= 0) {
              c.y = s.y2;
              c.vy = 0;
            }
          }
        }
        c.mesh.position.set(c.x, c.y, c.z);
        if (c.wheels.length > 0 && Math.abs(c.vx) > 0.02) {
          const rotDelta = -(c.vx * dt) / 0.16;
          c.wheels.forEach((w) => {
            w.rotation.z += rotDelta;
          });
        }
      }
      if (anyCrateMoving) {
        this.sound.playCrateScrape();
      }

      nextZ = THREE.MathUtils.clamp(nextZ, this.world.bounds.minZ, this.world.bounds.maxZ);

      // Resolve player X and Z against solids (including monster bodies as solid obstacles!)
      const allSolids = this.getSolidBoxes(true);
      this.px = THREE.MathUtils.clamp(nextX, this.world.bounds.minX + 0.5, this.world.bounds.maxX - 0.5);
      // Keep player firmly locked inside the active boss chamber while both gates are sealed!
      if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.awaitingNextRoom) {
        const bMin = 262.0 + this.boss.currentRoom * 22.0 + 0.92;
        const bMax = 262.0 + (this.boss.currentRoom + 1) * 22.0 - 0.92;
        this.px = THREE.MathUtils.clamp(this.px, bMin, bMax);
      }

      for (const s of allSolids) {
        if (
          this.py + pHeight > s.y1 + 0.06 &&
          this.py < s.y2 - 0.06 &&
          this.pz + pHalf > s.z1 + 0.04 &&
          this.pz - pHalf < s.z2 - 0.04
        ) {
          if (this.px + pHalf > s.x1 && this.px - pHalf < s.x2) {
            // For low overhangs (tabletops/planters), push out along the smallest penetration axis
            // so exiting out the front/back edge never teleports the player horizontally to the side!
            const penX = Math.min(this.px + pHalf - s.x1, s.x2 - (this.px - pHalf));
            const penZ = Math.min(this.pz + pHalf - s.z1, s.z2 - (this.pz - pHalf));
            if (s.y1 >= this.py + 0.45 && penZ < penX) {
              if (this.pz < (s.z1 + s.z2) * 0.5) nextZ = s.z1 - pHalf;
              else nextZ = s.z2 + pHalf;
              this.pvz = 0;
              continue;
            }
            const refCenterX = s.platform ? s.platform.prevX : (s.x1 + s.x2) * 0.5;
            if (this.px < refCenterX) this.px = s.x1 - pHalf;
            else this.px = s.x2 + pHalf;
            this.pvx = 0;
          }
        }
      }

      this.pz = nextZ;
      for (const s of allSolids) {
        if (
          this.py + pHeight > s.y1 + 0.06 &&
          this.py < s.y2 - 0.06 &&
          this.px + pHalf > s.x1 + 0.04 &&
          this.px - pHalf < s.x2 - 0.04
        ) {
          if (this.pz + pHalf > s.z1 && this.pz - pHalf < s.z2) {
            if (this.pz < (s.z1 + s.z2) * 0.5) this.pz = s.z1 - pHalf;
            else this.pz = s.z2 + pHalf;
            this.pvz = 0;
          }
        }
      }

      // Catch & swing on nearby hanging chandeliers while airborne!
      if (!this.grounded && !this.isClimbing && !this.isMantling && this.chandCooldown <= 0) {
        for (const sc of this.swingChandeliers) {
          const ringX = sc.pivotX + Math.sin(sc.angle) * sc.armLength;
          const ringY = sc.pivotY - Math.cos(sc.angle) * sc.armLength;
          if (
            Math.abs(this.px - ringX) < 1.32 &&
            Math.abs(this.pz - sc.pivotZ) < 1.65 &&
            this.py + 1.15 >= ringY - 0.85 &&
            this.py + 0.55 <= ringY + 0.65
          ) {
            this.activeChandelier = sc;
            sc.angVel += THREE.MathUtils.clamp(this.pvx * 0.42, -2.6, 2.6);
            this.pvx = 0;
            this.pvy = 0;
            this.pvz = 0;
            this.sound.playClimb('ladder');
            break;
          }
        }
      }

      // Resolve player Y
      const prevY = this.py;
      const wasGrounded = this.grounded;
      const preImpactVy = this.pvy;
      this.py += this.pvy * dt;
      this.grounded = false;
      let standingPlatform: RuntimePlatform | undefined;

      for (const s of allSolids) {
        if (
          this.px + pHalf > s.x1 + 0.04 &&
          this.px - pHalf < s.x2 - 0.04 &&
          this.pz + pHalf > s.z1 + 0.04 &&
          this.pz - pHalf < s.z2 - 0.04
        ) {
          const prevTop = s.platform ? s.platform.prevY + s.platform.def.h / 2 : s.y2;
          const prevBot = s.platform ? s.platform.prevY - s.platform.def.h / 2 : s.y1;
          const minTop = Math.min(s.y2, prevTop);
          const maxBot = Math.max(s.y1, prevBot);
          if (this.pvy <= 0 && prevY >= minTop - 0.3 && this.py <= s.y2) {
            this.py = s.y2;
            this.pvy = 0;
            this.grounded = true;
            standingPlatform = s.platform;
          } else if (
            s.platform?.def.isMoving &&
            this.py < s.y2 &&
            this.py > s.y1 &&
            prevY >= prevTop - 0.42
          ) {
            this.py = s.y2;
            this.pvy = Math.max(0, this.pvy);
            this.grounded = true;
            standingPlatform = s.platform;
          } else if (this.pvy > 0 && prevY + pHeight <= maxBot + 0.3 && this.py + pHeight > s.y1) {
            this.py = s.y1 - pHeight;
            this.pvy = 0;
          }
        }
      }

      if (!wasGrounded && this.grounded && preImpactVy < -3.0) {
        this.sound.playLand(Math.abs(preImpactVy));
        if (!this.isCrouching && preImpactVy < -3.8) {
          this.loudImpactTimer = 0.38;
          this.alertMonstersAt(this.px, this.pz, 1.9, false);
        }
      }

      if (standingPlatform && standingPlatform.def.isMoving) {
        this.px += standingPlatform.curX - standingPlatform.prevX;
        this.py += standingPlatform.curY - standingPlatform.prevY;
        // Post-carry depenetration so a sliding gear never carries the player inside another block
        for (const s of allSolids) {
          if (s.platform === standingPlatform) continue;
          if (
            this.py + pHeight > s.y1 + 0.06 &&
            this.py < s.y2 - 0.06 &&
            this.pz + pHalf > s.z1 + 0.04 &&
            this.pz - pHalf < s.z2 - 0.04 &&
            this.px + pHalf > s.x1 &&
            this.px - pHalf < s.x2
          ) {
            if (this.px < (s.x1 + s.x2) * 0.5) this.px = s.x1 - pHalf;
            else this.px = s.x2 + pHalf;
          }
        }
      }

      const horizSpeed = Math.hypot(this.pvx, this.pvz);
      if (this.grounded && horizSpeed > 0.4) {
        this.sound.playFootstep(this.isCrouching, wantsSprint);
      }
      const isRunningNow = this.grounded && wantsSprint && horizSpeed > 2.2;
      this.isWalkingLoud = this.grounded && !this.isCrouching && horizSpeed > 3.1;
      this.isRunningLoud = isRunningNow && horizSpeed > 3.85;
      if (isRunningNow) {
        this.sound.playPlayerBreathing(this.stamina / 100);
      } else if (this.wasSprinting && !isRunningNow && this.stamina < 88) {
        this.sound.playPlayerExhale();
      }
      this.wasSprinting = isRunningNow;

      // Ledge-grab & edge-climb when jumping against any climbable edge
      if (!this.grounded && !this.isClimbing && this.pvy < 5.2 && !underHideaway) {
        for (const s of allSolids) {
          if (s.isGate || s.noClimb) continue;
          const topY = s.y2;
          if (topY < this.py + 0.12 || topY > this.py + 1.18) continue;

          let hitEdge = false;
          let targetX = this.px;
          let targetZ = this.pz;

          if (this.pz + pHalf > s.z1 + 0.04 && this.pz - pHalf < s.z2 - 0.04) {
            if (Math.abs(this.px + pHalf - s.x1) < 0.24 && (this.input.right || this.pvx > 0.2)) {
              hitEdge = true;
              targetX = Math.min(s.x2 - 0.28, s.x1 + 0.34);
            } else if (
              Math.abs(this.px - pHalf - s.x2) < 0.24 &&
              (this.input.left || this.pvx < -0.2)
            ) {
              hitEdge = true;
              targetX = Math.max(s.x1 + 0.28, s.x2 - 0.34);
            }
          }

          if (!hitEdge && this.px + pHalf > s.x1 + 0.04 && this.px - pHalf < s.x2 - 0.04) {
            if (Math.abs(this.pz - pHalf - s.z2) < 0.24 && (this.input.inward || this.pvz < -0.2)) {
              hitEdge = true;
              targetZ = Math.max(s.z1 + 0.28, s.z2 - 0.34);
            } else if (
              Math.abs(this.pz + pHalf - s.z1) < 0.24 &&
              (this.input.outward || this.pvz > 0.2)
            ) {
              hitEdge = true;
              targetZ = Math.min(s.z2 - 0.28, s.z1 + 0.34);
            }
          }

          if (hitEdge) {
            const blocked = allSolids.some(
              (b) =>
                b !== s &&
                targetX + 0.18 > b.x1 &&
                targetX - 0.18 < b.x2 &&
                targetZ + 0.18 > b.z1 &&
                targetZ - 0.18 < b.z2 &&
                topY + 0.9 > b.y1 + 0.05 &&
                topY + 0.1 < b.y2 - 0.05
            );
            if (!blocked) {
              this.isMantling = true;
              this.mantleTimer = 0;
              this.mantleDuration = 0.78;
              this.mantleStartX = this.px;
              this.mantleStartY = this.py;
              this.mantleStartZ = this.pz;
              this.mantleTargetX = targetX;
              this.mantleTargetY = topY;
              this.mantleTargetZ = targetZ;
              this.pvx = 0;
              this.pvy = 0;
              this.pvz = 0;
              this.yaw = Math.atan2(-(targetZ - this.pz), targetX - this.px);
              this.sound.playClimb('ledge');
              break;
            }
          }
        }
      }
    }

    // Checkpoints: ignite lantern on pass & lock in checkpoint snapshot
    for (const cp of this.checkpoints) {
      if (!cp.lit && Math.abs(this.px - cp.x) < 1.8 && Math.abs(this.py - cp.y) < 1.8) {
        cp.lit = true;
        cp.flame.visible = true;
        cp.lightAnchor.active = true;
        cp.lightAnchor.intensity = 2.8;
        this.activeCheckpointId = cp.id;
        const unlockedSet = new Set<string>(this.progress.unlockedCheckpointIds ?? []);
        unlockedSet.add(cp.id);
        this.progress.unlockedCheckpointIds = Array.from(unlockedSet);
        this.checkpointX = cp.x;
        this.checkpointY = cp.y + 0.08;
        this.checkpointZ = cp.z;
        this.checkpointNotice = `Checkpoint · ${cp.zoneName}`;
        this.checkpointNoticeTimer = 3.0;
        this.sound.playInteract('key');
        this.checkpointSnapshot = this.captureCheckpointSnapshot();
        this.saveCurrentProgress();
      }
    }

    // Collectibles: Keys (kept in runtime until next checkpoint; erased if you die first)
    for (const k of this.keys) {
      if (
        !k.collected &&
        Math.hypot(this.px - k.x, this.pz - k.z) < 1.25 &&
        Math.abs(this.py + 0.35 - k.y) < 1.05
      ) {
        k.collected = true;
        k.mesh.visible = false;
        k.lightAnchor.active = false;
        k.lightAnchor.intensity = 0;
        this.sound.playInteract('key');
      }
    }

    // Interactions
    if (this.input.interactPressed) {
      this.input.interactPressed = false;
      if (
        this.boss &&
        this.boss.active &&
        !this.boss.defeated &&
        this.boss.state === 'TIRED'
      ) {
        const headPos = new THREE.Vector3();
        this.boss.rig.headGroup.getWorldPosition(headPos);
        if (
          Math.hypot(this.px - headPos.x, this.pz - headPos.z) < 3.6 ||
          Math.hypot(this.px - this.boss.x, this.pz - this.boss.z) < 4.5
        ) {
          this.lighterOn = true;
          this.meltBossFace();
        }
      }
      for (const lv of this.levers) {
        if (
          Math.hypot(this.px - lv.x, this.py - lv.y, this.pz - lv.z) < 1.7 &&
          (!lv.activated || lv.toggleGroup)
        ) {
          const nextActive = lv.toggleGroup ? !lv.activated : true;
          lv.activated = nextActive;
          if (nextActive && lv.toggleGroup) {
            for (const other of this.levers) {
              if (other !== lv && other.toggleGroup === lv.toggleGroup) {
                other.activated = false;
                other.remainingTime = 0;
                (other.indicator.material as THREE.MeshBasicMaterial).color.setHex(0xb53c2e);
              }
            }
          }
          if (nextActive && lv.timedDuration) {
            lv.remainingTime = lv.timedDuration;
            this.checkpointNotice = `${lv.label} set (${Math.round(lv.timedDuration)}s)`;
            this.checkpointNoticeTimer = 2.4;
          } else if (lv.shutoffVentIds && lv.shutoffVentIds.length > 0) {
            this.checkpointNotice = nextActive
              ? `${lv.label} off`
              : `${lv.label} back on`;
            this.checkpointNoticeTimer = 2.2;
          } else if (lv.toggleGroup) {
            this.checkpointNotice = nextActive
              ? `${lv.label} on`
              : `${lv.label} off`;
            this.checkpointNoticeTimer = 2.0;
          }
          (lv.indicator.material as THREE.MeshBasicMaterial).color.setHex(
            nextActive ? 0x63d471 : 0xb53c2e
          );
          this.sound.playInteract('lever');
        }
      }

      for (const bz of this.braziers) {
        if (!bz.lit && Math.hypot(this.px - bz.x, this.py - bz.y, this.pz - bz.z) < 1.9) {
          if (this.lighterOn) {
            bz.lit = true;
            bz.flame.visible = true;
            bz.lightAnchor.active = true;
            bz.lightAnchor.intensity = 2.6;
            this.sound.playFireWhoosh();
            const group = this.braziers.filter((b) => b.puzzleId === bz.puzzleId);
            const litCount = group.filter((b) => b.lit).length;
            if (litCount >= group.length) {
              this.solvedPuzzles.add(bz.puzzleId);
              this.checkpointNotice = 'All braziers lit';
            } else {
              this.checkpointNotice = `${bz.label} lit (${litCount}/${group.length})`;
            }
            this.checkpointNoticeTimer = 2.4;
          } else {
            this.checkpointNotice = 'Light your lighter first (F)';
            this.checkpointNoticeTimer = 2.0;
          }
        }
      }

      for (const br of this.briars) {
        if (
          !br.burned &&
          !br.burning &&
          Math.abs(this.px - br.x) < 1.9 &&
          Math.abs(this.py - br.y) < 2.2
        ) {
          if (this.lighterOn) {
            br.burning = true;
            br.burnProgress = 0;
            br.burnFlamesGroup.visible = true;
            br.burnLightAnchor.active = true;
            this.sound.playFireWhoosh();
            this.checkpointNotice = 'Vines catching fire';
            this.checkpointNoticeTimer = 1.8;
          } else {
            this.checkpointNotice = 'Press F to open your lighter first';
            this.checkpointNoticeTimer = 2.0;
          }
        }
      }

      for (const pv of this.pipeValves) {
        if (
          !this.isPuzzleSolved(pv.puzzleId) &&
          Math.hypot(this.px - pv.x, this.py - pv.y, this.pz - pv.z) < 1.8
        ) {
          pv.targetSpin -= Math.PI * 0.75;
          const state = this.pipePuzzleStates[pv.puzzleId];
          if (state) {
            pv.toggles.forEach((idx) => {
              if (idx >= 0 && idx < state.length) state[idx] = !state[idx];
            });
            this.syncPipeValveVisuals(pv.puzzleId);
            if (this.isPuzzleSolved(pv.puzzleId)) {
              this.checkpointNotice = 'Steam shut off. Gate open.';
            } else {
              this.checkpointNotice = `Turned ${pv.label}`;
            }
            this.checkpointNoticeTimer = 2.4;
          }
          this.sound.playInteract('lever');
        }
      }

      for (const cb of this.chimeBells) {
        if (
          !this.isPuzzleSolved(cb.puzzleId) &&
          Math.hypot(this.px - cb.x, this.py - cb.y, this.pz - cb.z) < 1.95
        ) {
          cb.swingVel = 5.4;
          const seq = this.world.chimeSequences?.[cb.puzzleId] ?? [];
          const step = this.chimeProgress[cb.puzzleId] ?? 0;
          const romans = ['I', 'II', 'III', 'IV', 'V'];
          const bellNumeral = romans[Math.max(0, Math.min(romans.length - 1, cb.bellIndex - 1))];
          if (seq[step] === cb.bellIndex) {
            const nextStep = step + 1;
            this.chimeProgress[cb.puzzleId] = nextStep;
            this.sound.playChime(cb.bellIndex, false);
            if (nextStep >= seq.length) {
              this.solvedPuzzles.add(cb.puzzleId);
              this.checkpointNotice = 'Right order. The gate lifts.';
            } else {
              this.checkpointNotice = `Bell ${bellNumeral} (${nextStep}/${seq.length})`;
            }
          } else {
            this.chimeProgress[cb.puzzleId] = 0;
            this.sound.playChime(cb.bellIndex, true);
            this.checkpointNotice = `Wrong bell (${bellNumeral}). Start over.`;
          }
          this.checkpointNoticeTimer = 2.3;
        }
      }

      for (const mb of this.mirrorBusts) {
        if (
          !this.isPuzzleSolved(mb.puzzleId) &&
          Math.hypot(this.px - mb.x, this.py - mb.y, this.pz - mb.z) < 1.8
        ) {
          mb.dir = (mb.dir + 1) % 4;
          this.syncMirrorBustVisuals(mb);
          this.sound.playInteract('lever');
          const group = this.mirrorBusts.filter((b) => b.puzzleId === mb.puzzleId);
          const alignedCount = group.filter((b) => b.dir === b.targetDir).length;
          if (alignedCount >= group.length) {
            this.solvedPuzzles.add(mb.puzzleId);
            this.checkpointNotice = 'All busts lined up';
          } else {
            this.checkpointNotice = `${mb.label} turned (${alignedCount}/${group.length})`;
          }
          this.checkpointNoticeTimer = 2.2;
        }
      }

      if (this.carriedFuseId) {
        for (const fs of this.fuseSockets) {
          if (
            !fs.filledCoreId &&
            Math.hypot(this.px - fs.x, this.py - fs.y, this.pz - fs.z) < 1.9
          ) {
            const coreId = this.carriedFuseId;
            const core = this.fuseCores.find((c) => c.id === coreId);
            fs.filledCoreId = coreId;
            this.syncFuseSocketVisuals(fs);
            if (core) {
              core.status = 'slotted';
              this.syncFuseCoreVisuals(core);
            }
            this.carriedFuseId = null;
            this.sound.playInteract('lever');
            const group = this.fuseSockets.filter((s) => s.puzzleId === fs.puzzleId);
            const filledCount = group.filter((s) => s.filledCoreId !== null).length;
            if (filledCount >= group.length) {
              this.solvedPuzzles.add(fs.puzzleId);
              this.checkpointNotice = 'Power is back on. Door unlocked.';
            } else {
              this.checkpointNotice = `${fs.label} filled (${filledCount}/${group.length})`;
            }
            this.checkpointNoticeTimer = 2.4;
            if (!this.monsters.some((m) => m.state === 'HUNTING')) {
              this.checkpointSnapshot = this.captureCheckpointSnapshot();
              this.saveCurrentProgress();
            }
            break;
          }
        }
      } else {
        for (const fc of this.fuseCores) {
          if (
            fc.status === 'world' &&
            Math.hypot(this.px - fc.homeX, this.py - fc.homeY, this.pz - fc.homeZ) < 1.85
          ) {
            this.carriedFuseId = fc.id;
            fc.status = 'carried';
            this.syncFuseCoreVisuals(fc);
            this.sound.playInteract('key');
            this.checkpointNotice = `Picked up ${fc.label}`;
            this.checkpointNoticeTimer = 2.2;
            break;
          }
        }
      }

      for (const g of this.gates) {
        if (
          g.requiresKeyId &&
          !g.unlockedByKey &&
          Math.abs(this.px - g.x) < 2.25 &&
          Math.abs(this.py - g.yClosed) < 1.6
        ) {
          const reqKey = this.keys.find((k) => k.id === g.requiresKeyId);
          if (reqKey?.collected) {
            g.unlockedByKey = true;
            this.checkpointNotice = `Bolt Unlocked · ${reqKey.label}`;
            this.checkpointNoticeTimer = 2.6;
            this.sound.playInteract('lever');
          }
        }
      }

      const ex = this.world.exit;
      if (Math.hypot(this.px - ex.x, this.py - ex.y, this.pz - ex.z) < 2.2) {
        const gateReady =
          !ex.requiresGateId ||
          (this.gates.find((g) => g.id === ex.requiresGateId)?.curY ?? 0) > 1.2;
        const keyReady =
          !ex.requiresKeyId || Boolean(this.keys.find((k) => k.id === ex.requiresKeyId)?.collected);
        if (gateReady && keyReady) {
          this.sound.playInteract('door');
          if (this.currentChapterIndex < CHAPTERS.length - 1) {
            this.currentChapterIndex++;
            this.progress.chapterIndex = this.currentChapterIndex;
            this.progress.unlockedChapterIndex = Math.max(
              this.progress.unlockedChapterIndex ?? 0,
              this.currentChapterIndex
            );
            const nextFirstCp = CHAPTERS[this.currentChapterIndex].checkpoints[0].id;
            this.progress.checkpointId = nextFirstCp;
            const nextCpSet = new Set<string>(this.progress.unlockedCheckpointIds ?? []);
            nextCpSet.add(nextFirstCp);
            this.progress.unlockedCheckpointIds = Array.from(nextCpSet);
            this.progress.collectedKeys = [];
            this.progress.activatedLevers = [];
            this.progress.unlockedGates = [];
            this.progress.solvedPuzzles = [];
            this.progress.burnedBriars = [];
            this.progress.filledSockets = [];
            this.progress.elapsedSeconds = Math.floor(this.elapsedSeconds);
            this.progress.totalDeaths = this.deaths;
            saveProgress(this.progress);
            this.respawnFadeTimer = 0.72;
            this.deathFade = 1;
            this.buildWorld(false);
            this.checkpointNotice = `${this.world.chapterTitle} · ${this.world.chapterSubtitle}`;
            this.checkpointNoticeTimer = 4.0;
            return;
          }

          if (
            this.progress.bestTimeSeconds === null ||
            this.elapsedSeconds < this.progress.bestTimeSeconds
          ) {
            this.progress.bestTimeSeconds = Math.round(this.elapsedSeconds);
          }
          this.saveCurrentProgress();
          this.startCutscene('ending', () => {
            this.setPhase('VICTORY');
          });
          return;
        }
      }
    }

    // Steam hazard
    for (const sv of this.steamVents) {
      if (!sv.active) continue;
      if (sv.direction === 'up') {
        if (
          Math.abs(this.px - sv.x) < 0.62 &&
          Math.abs(this.pz - sv.z) < 0.62 &&
          this.py >= sv.y - 0.1 &&
          this.py <= sv.y + sv.length - 0.2
        ) {
          this.triggerCaught('Overcome by pressurized gas');
          return;
        }
      }
    }

    if (this.py < this.world.bounds.minY) {
      this.triggerCaught('Fell into the dark');
      return;
    }

    // Animate Mote articulated rig
    this.playerRig.root.position.set(this.px, this.py, this.pz);

    let angleDiff = this.yaw - this.playerRig.root.rotation.y;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    this.playerRig.root.rotation.y += angleDiff * Math.min(1, dt * 14);

    // Keep body proportions natural (no vertical squeezing when crouching)
    this.playerRig.bodyPivot.scale.y = THREE.MathUtils.damp(
      this.playerRig.bodyPivot.scale.y,
      1.0,
      18,
      dt
    );

    const moveSpeed = Math.hypot(this.pvx, this.pvz);
    if (this.activeChandelier) {
      const sc = this.activeChandelier;
      const lag = -sc.angVel * 0.16;
      this.playerRig.bodyPivot.position.y = THREE.MathUtils.damp(this.playerRig.bodyPivot.position.y, 0.02, 16, dt);
      this.playerRig.torsoGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.z, 0.12 + lag * 0.5, 14, dt);
      this.playerRig.torsoGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.x, 0, 14, dt);
      this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.y, 0, 14, dt);
      this.playerRig.headGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.z, 0.24, 14, dt);
      this.playerRig.leftShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.leftShoulder.rotation.z, 2.85, 22, dt);
      this.playerRig.rightShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.rightShoulder.rotation.z, 2.85, 22, dt);
      this.playerRig.leftElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.leftElbow.rotation.z, 0.18, 22, dt);
      this.playerRig.rightElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.rightElbow.rotation.z, 0.18, 22, dt);
      this.playerRig.leftHip.rotation.z = THREE.MathUtils.damp(this.playerRig.leftHip.rotation.z, 0.18 + lag * 1.4, 14, dt);
      this.playerRig.rightHip.rotation.z = THREE.MathUtils.damp(this.playerRig.rightHip.rotation.z, -0.08 + lag * 1.2, 14, dt);
      this.playerRig.leftKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.leftKnee.rotation.z, -0.52, 14, dt);
      this.playerRig.rightKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.rightKnee.rotation.z, -0.45, 14, dt);
    } else if (this.isMantling) {
      const t = Math.min(1, this.mantleTimer / this.mantleDuration);
      let lShoulder = 2.68;
      let rShoulder = 2.58;
      let lElbow = 0.28;
      let rElbow = 0.34;
      let torsoZ = 0.16;
      let torsoX = 0;
      let headZ = 0.28;
      let lHip = 0.45;
      let lKnee = -0.95;
      let rHip = 0.35;
      let rKnee = -0.95;

      if (t < 0.36) {
        // Hanging from the ledge with both hands, feet kicking & body straining for a grip
        const kick = Math.sin(t * 32);
        lShoulder = 2.68 + Math.sin(t * 20) * 0.1;
        rShoulder = 2.58 - Math.sin(t * 20) * 0.1;
        lElbow = 0.26;
        rElbow = 0.32;
        torsoZ = 0.18;
        torsoX = Math.sin(t * 24) * 0.11;
        headZ = 0.32;
        lHip = 0.45 + kick * 0.52;
        lKnee = -0.85 - Math.max(0, -kick) * 0.55;
        rHip = 0.35 - kick * 0.52;
        rKnee = -0.85 - Math.max(0, kick) * 0.55;
      } else if (t < 0.78) {
        // Heavy elbow pull-up & knee hook onto the ledge
        const p = (t - 0.36) / 0.42;
        lShoulder = THREE.MathUtils.lerp(2.68, 0.88, p);
        rShoulder = THREE.MathUtils.lerp(2.58, 0.82, p);
        lElbow = THREE.MathUtils.lerp(0.26, 1.62, Math.sin(p * Math.PI * 0.85));
        rElbow = THREE.MathUtils.lerp(0.32, 1.56, Math.sin(p * Math.PI * 0.85));
        torsoZ = THREE.MathUtils.lerp(0.18, -0.48, p);
        torsoX = Math.sin(p * Math.PI * 2) * 0.14;
        headZ = THREE.MathUtils.lerp(0.32, 0.12, p);
        lHip = THREE.MathUtils.lerp(0.55, 1.25, p);
        lKnee = THREE.MathUtils.lerp(-0.95, -1.65, p);
        rHip = THREE.MathUtils.lerp(0.35, -0.32, p);
        rKnee = THREE.MathUtils.lerp(-0.95, -0.5, p);
      } else {
        // Push down with both hands & stand up
        const p = (t - 0.78) / 0.22;
        lShoulder = THREE.MathUtils.lerp(0.88, 0.05, p);
        rShoulder = THREE.MathUtils.lerp(0.82, this.lighterOn ? 0.28 : -0.1, p);
        lElbow = THREE.MathUtils.lerp(0.95, 0.15, p);
        rElbow = THREE.MathUtils.lerp(0.95, this.lighterOn ? 0.9 : 0.28, p);
        torsoZ = THREE.MathUtils.lerp(-0.48, 0, p);
        torsoX = 0;
        headZ = THREE.MathUtils.lerp(0.12, 0, p);
        lHip = THREE.MathUtils.lerp(1.25, 0, p);
        lKnee = THREE.MathUtils.lerp(-1.65, 0, p);
        rHip = THREE.MathUtils.lerp(-0.32, 0, p);
        rKnee = THREE.MathUtils.lerp(-0.5, 0, p);
      }

      this.playerRig.leftShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.leftShoulder.rotation.z, lShoulder, 24, dt);
      this.playerRig.leftElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.leftElbow.rotation.z, lElbow, 24, dt);
      this.playerRig.rightShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.rightShoulder.rotation.z, rShoulder, 24, dt);
      this.playerRig.rightElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.rightElbow.rotation.z, rElbow, 24, dt);
      this.playerRig.torsoGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.z, torsoZ, 20, dt);
      this.playerRig.torsoGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.x, torsoX, 18, dt);
      this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.y, 0, 18, dt);
      this.playerRig.headGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.z, headZ, 18, dt);
      this.playerRig.leftHip.rotation.z = THREE.MathUtils.damp(this.playerRig.leftHip.rotation.z, lHip, 20, dt);
      this.playerRig.leftKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.leftKnee.rotation.z, lKnee, 20, dt);
      this.playerRig.rightHip.rotation.z = THREE.MathUtils.damp(this.playerRig.rightHip.rotation.z, rHip, 20, dt);
      this.playerRig.rightKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.rightKnee.rotation.z, rKnee, 20, dt);
    } else if (this.isClimbing) {
      const climbActive = this.input.inward !== this.input.outward;
      const reach = Math.sin(this.climbCycle);
      const pullL = Math.max(0, -reach);
      const pullR = Math.max(0, reach);

      const lShoulder = climbActive ? 2.08 + reach * 0.72 : 2.15;
      const rShoulder = climbActive ? 2.08 - reach * 0.72 : 1.78;
      // Straighten elbow at the top of reach to grab the rung, bend elbow hard on the pull-down
      const lElbow = climbActive ? 0.25 + pullL * 1.15 : 0.72;
      const rElbow = climbActive ? 0.25 + pullR * 1.15 : 0.88;

      this.playerRig.leftShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.leftShoulder.rotation.z, lShoulder, 22, dt);
      this.playerRig.leftElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.leftElbow.rotation.z, lElbow, 22, dt);
      this.playerRig.rightShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.rightShoulder.rotation.z, rShoulder, 22, dt);
      this.playerRig.rightElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.rightElbow.rotation.z, rElbow, 22, dt);

      this.playerRig.leftHip.rotation.z = THREE.MathUtils.damp(
        this.playerRig.leftHip.rotation.z,
        climbActive ? 0.62 - reach * 0.58 : 0.42,
        20,
        dt
      );
      this.playerRig.rightHip.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightHip.rotation.z,
        climbActive ? 0.62 + reach * 0.58 : 0.3,
        20,
        dt
      );
      this.playerRig.leftKnee.rotation.z = THREE.MathUtils.damp(
        this.playerRig.leftKnee.rotation.z,
        climbActive ? -0.75 - pullL * 0.85 : -0.75,
        20,
        dt
      );
      this.playerRig.rightKnee.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightKnee.rotation.z,
        climbActive ? -0.75 - pullR * 0.85 : -0.6,
        20,
        dt
      );

      // Visibly rock shoulders side-to-side, twist toward reaching hand, and heave torso per stroke
      const rockX = climbActive ? reach * 0.18 : 0;
      const twistY = climbActive ? Math.cos(this.climbCycle) * 0.14 : 0;
      const chestSurge = climbActive ? -0.22 + Math.sin(this.climbCycle * 2) * 0.07 : -0.16;
      this.playerRig.torsoGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.x, rockX, 16, dt);
      this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.y, twistY, 16, dt);
      this.playerRig.torsoGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.z, chestSurge, 16, dt);
      this.playerRig.headGroup.rotation.z = THREE.MathUtils.damp(
        this.playerRig.headGroup.rotation.z,
        0.28 + (climbActive ? Math.sin(this.climbCycle * 2) * 0.06 : 0),
        16,
        dt
      );
      this.playerRig.bodyPivot.position.y = climbActive
        ? Math.abs(Math.sin(this.climbCycle)) * 0.06
        : Math.sin(this.simTime * 3.5) * 0.015;
    } else if (this.isPushingCrate && this.grounded) {
      this.walkCycle += dt * Math.max(2.8, moveSpeed * 3.8);
      const stride = Math.sin(this.walkCycle) * 0.52;
      const braceBob = Math.sin(this.walkCycle * 2) * 0.05;
      this.playerRig.torsoGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.z, -0.44 + braceBob, 16, dt);
      this.playerRig.torsoGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.x, stride * 0.08, 16, dt);
      this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.y, 0, 16, dt);
      this.playerRig.headGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.z, 0.22, 16, dt);
      this.playerRig.leftShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.leftShoulder.rotation.z, 1.48, 20, dt);
      this.playerRig.rightShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.rightShoulder.rotation.z, 1.48, 20, dt);
      this.playerRig.leftElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.leftElbow.rotation.z, 0.28 + braceBob, 20, dt);
      this.playerRig.rightElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.rightElbow.rotation.z, 0.28 + braceBob, 20, dt);
      this.playerRig.leftHip.rotation.z = THREE.MathUtils.damp(this.playerRig.leftHip.rotation.z, -0.22 + stride, 16, dt);
      this.playerRig.rightHip.rotation.z = THREE.MathUtils.damp(this.playerRig.rightHip.rotation.z, -0.22 - stride, 16, dt);
      this.playerRig.leftKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.leftKnee.rotation.z, -0.42 - Math.max(0, -stride) * 0.45, 16, dt);
      this.playerRig.rightKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.rightKnee.rotation.z, -0.42 - Math.max(0, stride) * 0.45, 16, dt);
      this.playerRig.bodyPivot.position.y = Math.abs(Math.cos(this.walkCycle)) * 0.03;
    } else if (this.isCrouching && this.grounded) {
      // Articulated crouching pose (bent hips, knees & low hunched torso — zero body squash)
      const moving = moveSpeed > 0.2;
      if (moving) this.walkCycle += dt * (moveSpeed * 4.1);
      const stride = moving ? Math.sin(this.walkCycle) * 0.42 : 0;
      const bob = moving ? Math.abs(Math.cos(this.walkCycle)) * 0.025 : Math.sin(this.simTime * 2.0) * 0.008;

      this.playerRig.bodyPivot.position.y = THREE.MathUtils.damp(
        this.playerRig.bodyPivot.position.y,
        -0.145 + bob,
        14,
        dt
      );
      this.playerRig.leftHip.rotation.z = THREE.MathUtils.damp(this.playerRig.leftHip.rotation.z, 0.92 + stride, 14, dt);
      this.playerRig.rightHip.rotation.z = THREE.MathUtils.damp(this.playerRig.rightHip.rotation.z, 0.88 - stride, 14, dt);
      this.playerRig.leftKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.leftKnee.rotation.z, -1.62 - Math.max(0, -stride) * 0.25, 14, dt);
      this.playerRig.rightKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.rightKnee.rotation.z, -1.58 - Math.max(0, stride) * 0.25, 14, dt);
      this.playerRig.torsoGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.x, 0, 14, dt);
      this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.y, 0, 14, dt);
      this.playerRig.torsoGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.z, -0.38, 14, dt);
      this.playerRig.headGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.z, 0.26, 14, dt);
      this.playerRig.leftShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.leftShoulder.rotation.z, 0.35 - stride * 0.45, 14, dt);
      this.playerRig.leftElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.leftElbow.rotation.z, 0.65, 14, dt);
      this.playerRig.rightShoulder.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightShoulder.rotation.z,
        this.lighterOn ? 0.56 : 0.28 + stride * 0.45,
        14,
        dt
      );
      this.playerRig.rightElbow.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightElbow.rotation.z,
        this.lighterOn ? 0.96 : 0.58,
        14,
        dt
      );
    } else if (moveSpeed > 0.25 && this.grounded) {
      this.walkCycle += dt * (moveSpeed * 3.2);
      const swing = Math.sin(this.walkCycle) * 0.62;
      this.playerRig.leftHip.rotation.z = swing;
      this.playerRig.rightHip.rotation.z = -swing;
      this.playerRig.leftKnee.rotation.z = Math.max(0, -Math.cos(this.walkCycle)) * -0.75;
      this.playerRig.rightKnee.rotation.z = Math.max(0, Math.cos(this.walkCycle)) * -0.75;
      this.playerRig.leftShoulder.rotation.z = -swing * 0.55;
      this.playerRig.leftElbow.rotation.z = THREE.MathUtils.damp(
        this.playerRig.leftElbow.rotation.z,
        Math.max(0.1, 0.26 - swing * 0.35),
        14,
        dt
      );
      this.playerRig.bodyPivot.position.y = Math.abs(Math.cos(this.walkCycle)) * 0.04;
      this.playerRig.torsoGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.x, 0, 14, dt);
      this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.y, 0, 14, dt);
      this.playerRig.torsoGroup.rotation.z = -0.06 - (wantsSprint ? 0.12 : 0);
      this.playerRig.headGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.z, 0, 14, dt);
      this.playerRig.rightShoulder.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightShoulder.rotation.z,
        this.lighterOn ? 0.28 : -0.1 - swing * 0.45,
        12,
        dt
      );
      this.playerRig.rightElbow.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightElbow.rotation.z,
        this.lighterOn ? 0.9 : 0.28,
        12,
        dt
      );
    } else {
      const breath = Math.sin(this.simTime * 2.2) * 0.012;
      this.playerRig.leftHip.rotation.z = THREE.MathUtils.damp(this.playerRig.leftHip.rotation.z, 0, 12, dt);
      this.playerRig.rightHip.rotation.z = THREE.MathUtils.damp(this.playerRig.rightHip.rotation.z, 0, 12, dt);
      this.playerRig.leftKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.leftKnee.rotation.z, 0, 12, dt);
      this.playerRig.rightKnee.rotation.z = THREE.MathUtils.damp(this.playerRig.rightKnee.rotation.z, 0, 12, dt);
      this.playerRig.leftShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.leftShoulder.rotation.z, 0, 12, dt);
      this.playerRig.leftElbow.rotation.z = THREE.MathUtils.damp(this.playerRig.leftElbow.rotation.z, 0.15, 12, dt);
      this.playerRig.torsoGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.x, 0, 12, dt);
      this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.y, 0, 12, dt);
      this.playerRig.torsoGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.z, 0, 10, dt);
      this.playerRig.headGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.z, 0, 14, dt);
      this.playerRig.bodyPivot.position.y = THREE.MathUtils.damp(this.playerRig.bodyPivot.position.y, breath, 10, dt);
      this.playerRig.rightShoulder.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightShoulder.rotation.z,
        this.lighterOn ? 0.28 : -0.1,
        10,
        dt
      );
      this.playerRig.rightElbow.rotation.z = THREE.MathUtils.damp(
        this.playerRig.rightElbow.rotation.z,
        this.lighterOn ? 0.9 : 0.28,
        10,
        dt
      );
    }
  }

  private hasFloorSupport(x: number, z: number, y: number): boolean {
    for (const p of this.platforms) {
      if (
        x >= p.curX - p.def.w / 2 + 0.04 &&
        x <= p.curX + p.def.w / 2 - 0.04 &&
        z >= p.curZ - p.d / 2 + 0.04 &&
        z <= p.curZ + p.d / 2 - 0.04 &&
        Math.abs(y - (p.curY + p.def.h / 2)) < 0.45
      ) {
        return true;
      }
    }
    return false;
  }

  private segmentIntersectsBox(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    b: SolidBox
  ): boolean {
    let tMin = 0;
    let tMax = 1;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;

    const clip = (p: number, q: number): boolean => {
      if (Math.abs(p) < 1e-6) return q >= 0;
      const r = q / p;
      if (p < 0) {
        if (r > tMax) return false;
        if (r > tMin) tMin = r;
      } else {
        if (r < tMin) return false;
        if (r < tMax) tMax = r;
      }
      return true;
    };

    if (
      !clip(-dx, x0 - b.x1) ||
      !clip(dx, b.x2 - x0) ||
      !clip(-dy, y0 - b.y1) ||
      !clip(dy, b.y2 - y0) ||
      !clip(-dz, z0 - b.z1) ||
      !clip(dz, b.z2 - z0)
    ) {
      return false;
    }
    return tMin <= tMax;
  }

  private isGrabBlockedBySolid(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    solids: SolidBox[]
  ): boolean {
    for (let i = 0; i < solids.length; i++) {
      if (this.segmentIntersectsBox(x0, y0, z0, x1, y1, z1, solids[i])) {
        return true;
      }
    }
    return false;
  }

  private isBlockedByUnburnedBriar(
    x0: number,
    x1: number,
    y: number,
    height: number
  ): boolean {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    for (const br of this.briars) {
      if (br.burned) continue;
      if (y >= br.y + br.h || y + height <= br.y) continue;
      if (minX <= br.x && maxX >= br.x) {
        return true;
      }
    }
    return false;
  }

  private clampMonsterOutsideBriars(
    m: RuntimeMonster,
    prevX: number,
    mHalf: number,
    height: number
  ): boolean {
    // Visual vines tilt outward to ~br.x +/- 0.85 and monster arms/lantern extend forward
    const briarClear = 1.05 + mHalf;
    let blocked = false;
    for (const br of this.briars) {
      if (br.burned) continue;
      if (m.y >= br.y + br.h || m.y + height <= br.y) continue;
      const wasLeft = prevX <= br.x;
      const minLeft = br.x - briarClear;
      const minRight = br.x + briarClear;
      if ((wasLeft && m.x > minLeft) || (!wasLeft && m.x < minRight)) {
        m.x = wasLeft ? minLeft : minRight;
        m.patrolDir = wasLeft ? -1 : 1;
        blocked = true;
      }
    }
    return blocked;
  }

  private getOverheadCeilingY(
    x: number,
    z: number,
    baseY: number,
    halfW: number,
    solids: SolidBox[]
  ): number {
    let minCeilingY = Infinity;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (
        s.y1 > baseY + 0.45 &&
        x + halfW > s.x1 + 0.04 &&
        x - halfW < s.x2 - 0.04 &&
        z + halfW > s.z1 + 0.04 &&
        z - halfW < s.z2 - 0.04
      ) {
        if (s.y1 < minCeilingY) {
          minCeilingY = s.y1;
        }
      }
    }
    return minCeilingY;
  }

  private updateMonsters(dt: number): void {
    const playerSpeed = Math.hypot(this.pvx, this.pvz);
    const allSolids = this.getSolidBoxes(true);
    const mHalf = 0.56;
    const mHeight = 2.6;

    const activeUnderTable = this.world.hideaways.find((h) => {
      if (h.kind !== 'table') return false;
      const hz = h.z ?? -0.35;
      const hd = h.d ?? 2.6;
      return (
        Math.abs(this.px - h.x) <= h.w * 0.5 + 0.25 &&
        Math.abs(this.pz - hz) <= hd * 0.5 + 0.25 &&
        this.py >= h.y - 0.15 &&
        this.py < h.y + h.h
      );
    });

    const activeOnTable = this.world.hideaways.find((h) => {
      if (h.kind !== 'table' && h.kind !== 'planter') return false;
      const hz = h.z ?? -0.35;
      const hd = h.d ?? 2.6;
      return (
        Math.abs(this.px - h.x) <= h.w * 0.5 + 0.25 &&
        Math.abs(this.pz - hz) <= hd * 0.5 + 0.25 &&
        this.py >= h.y + h.h &&
        this.py <= h.y + h.h + 0.95
      );
    });

    const enteredUnderTable = Boolean(
      activeUnderTable &&
        (!this.wasHidden || this.prevUnderTableId !== activeUnderTable.id)
    );

    for (const m of this.monsters) {
      m.reachCooldown = Math.max(0, m.reachCooldown - dt);
      m.giveUpCooldown = Math.max(0, m.giveUpCooldown - dt);
      m.sawPlayerRecentlyTimer = Math.max(0, m.sawPlayerRecentlyTimer - dt);
      if (m.actionState === 'NONE') {
        m.sawPlayerEnterTableTimer = Math.max(0, m.sawPlayerEnterTableTimer - dt);
        if (m.sawPlayerEnterTableTimer <= 0) {
          m.sawPlayerEnterTableId = null;
        }
      }

      const dx = this.px - m.x;
      const dz = this.pz - m.z;
      const dy = Math.abs(this.py - m.y);
      const dist = Math.hypot(dx, dz);

      const nearOpenGate = this.gates.some(
        (g) =>
          g.curY >= g.yClosed + g.h * 0.55 &&
          Math.abs(m.x - g.x) < 1.45 &&
          m.y >= g.yClosed - 0.35 &&
          m.y < g.yClosed + g.h
      );
      const underOrApproachingTallerTable = allSolids.some(
        (s) =>
          !s.isGate &&
          s.y1 >= m.y + 1.62 &&
          s.y1 <= m.y + mHeight + 0.15 &&
          m.x + 0.35 > s.x1 &&
          m.x - 0.35 < s.x2 &&
          m.z > s.z1 - 0.15 &&
          m.z < s.z2 - 0.05
      );
      const playerUnderTallerTableNearMonster =
        m.state !== 'PATROL' &&
        dist < 3.6 &&
        this.py >= m.y - 0.25 &&
        this.py < m.y + 1.4 &&
        allSolids.some(
          (s) =>
            !s.isGate &&
            s.y1 >= m.y + 1.62 &&
            s.y1 <= m.y + mHeight + 0.35 &&
            this.py < s.y1 - 0.1 &&
            this.px >= s.x1 &&
            this.px <= s.x2 &&
            this.pz >= s.z1 &&
            this.pz <= s.z2 - 0.05
        );
      const shouldDuck =
        nearOpenGate || underOrApproachingTallerTable || playerUnderTallerTableNearMonster;
      m.duckAmount = THREE.MathUtils.damp(
        m.duckAmount,
        shouldDuck ? 1 : 0,
        shouldDuck ? 14 : 11,
        dt
      );
      const effectiveMHeight = mHeight - 0.92 * m.duckAmount;

      const faceX = Math.cos(m.yaw);
      const faceZ = -Math.sin(m.yaw);
      const dot = dist > 0.01 ? (dx * faceX + dz * faceZ) / dist : 1;
      const inFrontCone = dot > 0.32;

      const visibleRadius = this.lighterOn ? m.sightRange : m.sightRange * 0.65;
      const eyeY = m.y + 1.85 - 0.64 * m.duckAmount;
      const playerSeeY = this.py + (this.isCrouching ? 0.32 : 0.64);
      const sameFloorCoverCheck = Math.abs(this.py - m.y) < 0.85;
      const briarBetweenPlayer = this.isBlockedByUnburnedBriar(
        m.x,
        this.px,
        Math.min(m.y, this.py),
        Math.max(effectiveMHeight, 1.2)
      );
      const losClear =
        !briarBetweenPlayer &&
        !this.isGrabBlockedBySolid(m.x, eyeY, m.z, this.px, playerSeeY, this.pz, allSolids) &&
        (!sameFloorCoverCheck ||
          !this.isGrabBlockedBySolid(
            m.x,
            m.y + 0.92 - 0.28 * m.duckAmount,
            m.z,
            this.px,
            this.py + 0.42,
            this.pz,
            allSolids
          ));
      const hasLineOfSight =
        dy < 2.25 && inFrontCone && dist < visibleRadius && losClear;
      const canSee = !this.isHidden && hasLineOfSight;

      if (canSee) {
        m.sawPlayerRecentlyTimer = 1.35;
      }

      // Monster only knows Mote is under a table if it SAW Mote go under there!
      if (activeUnderTable) {
        const sawGoUnder =
          m.sawPlayerRecentlyTimer > 0 ||
          (enteredUnderTable && dy < 2.25 && inFrontCone && dist < m.sightRange && losClear);
        if (enteredUnderTable && sawGoUnder) {
          m.sawPlayerEnterTableId = activeUnderTable.id;
          m.sawPlayerEnterTableTimer = 6.5;
        }
      } else {
        m.sawPlayerEnterTableId = null;
        m.sawPlayerEnterTableTimer = 0;
      }

      m.heardLoudNoiseTimer = Math.max(0, m.heardLoudNoiseTimer - dt);
      const walkHearRadius = Math.max(8.5, m.hearingRange * 1.35);
      const runHearRadius = Math.max(16.5, m.hearingRange * 2.45);
      const activeHearRadius =
        this.isRunningLoud || this.loudImpactTimer > 0 ? runHearRadius : walkHearRadius;
      const makingFootstepNoise =
        this.isRunningLoud || this.loudImpactTimer > 0 || (this.isWalkingLoud && playerSpeed > 3.45);
      const canHear =
        !this.isHidden &&
        !this.isCrouching &&
        !briarBetweenPlayer &&
        dy < 4.5 &&
        makingFootstepNoise &&
        dist < activeHearRadius;

      // Initiate under-table reach ONLY if monster saw Mote go under that table;
      // initiate JUMP_CATCH when Mote climbs onto higher platforms/crates;
      // initiate top-of-table reach when spotted/heard on top of a table.
      if (m.actionState === 'NONE' && m.reachCooldown <= 0 && !briarBetweenPlayer) {
        const sawUnderThisTable =
          Boolean(activeUnderTable) && m.sawPlayerEnterTableId === activeUnderTable?.id;

        if (
          activeUnderTable &&
          sawUnderThisTable &&
          Math.abs(m.y - this.py) < 1.95 &&
          Math.abs(activeUnderTable.x - m.x) < activeUnderTable.w * 0.65 + 5.2 &&
          !this.isBlockedByUnburnedBriar(m.x, activeUnderTable.x, m.y, effectiveMHeight)
        ) {
          const hz = activeUnderTable.z ?? -0.35;
          const hd = activeUnderTable.d ?? 2.6;
          m.actionState = 'APPROACH_TABLE';
          m.reachMode = 'UNDER';
          m.reachHideaway = activeUnderTable;
          m.reachEdgeX = THREE.MathUtils.clamp(
            this.px,
            activeUnderTable.x - activeUnderTable.w * 0.44,
            activeUnderTable.x + activeUnderTable.w * 0.44
          );
          m.reachEdgeZ = hz + hd * 0.5 + mHalf + 0.06;
          m.reachSwipeX = this.px;
          m.reachSwipeZ = THREE.MathUtils.clamp(this.pz, hz - hd * 0.44, hz + hd * 0.44);
          if (m.state !== 'HUNTING' && !m.hasYelledThisChase) {
            m.hasYelledThisChase = true;
            this.sound.playMonsterYell(m.variant);
          }
          m.state = 'HUNTING';
          m.stateTimer = 3.2;
        } else if (
          !this.isHidden &&
          !nearOpenGate &&
          this.py > m.y + 0.85 &&
          this.py <= m.y + 4.1 &&
          dist < 4.5 &&
          Math.abs(dx) < 3.6 &&
          this.getOverheadCeilingY(m.x, m.z, m.y, mHalf * 0.55, allSolids) >= this.py + 0.35 &&
          (canSee || canHear || m.state === 'HUNTING')
        ) {
          m.actionState = 'JUMP_CATCH';
          m.reachTimer = 0;
          m.reachDuration = 1.18;
          m.reachGrabbed = false;
          m.jumpStartY = m.y;
          m.reachSwipeX = this.px;
          m.reachSwipeZ = this.pz;
          if (m.state !== 'HUNTING' && !m.hasYelledThisChase) {
            m.hasYelledThisChase = true;
            this.sound.playMonsterYell(m.variant);
          }
          m.state = 'HUNTING';
          m.stateTimer = 3.2;
        } else if (
          activeOnTable &&
          Math.abs(m.y - this.py) < 1.95 &&
          (canSee || canHear || m.state === 'HUNTING') &&
          Math.abs(activeOnTable.x - m.x) < activeOnTable.w * 0.65 + 4.8 &&
          !this.isBlockedByUnburnedBriar(m.x, activeOnTable.x, m.y, effectiveMHeight)
        ) {
          const hz = activeOnTable.z ?? -0.35;
          const hd = activeOnTable.d ?? 2.6;
          m.actionState = 'APPROACH_TABLE';
          m.reachMode = 'TOP';
          m.reachHideaway = activeOnTable;
          m.reachEdgeX = THREE.MathUtils.clamp(
            this.px,
            activeOnTable.x - activeOnTable.w * 0.44,
            activeOnTable.x + activeOnTable.w * 0.44
          );
          m.reachEdgeZ = hz + hd * 0.5 + mHalf + 0.06;
          m.reachSwipeX = this.px;
          m.reachSwipeZ = THREE.MathUtils.clamp(this.pz, hz - hd * 0.44, hz + hd * 0.44);
          if (m.state !== 'HUNTING' && !m.hasYelledThisChase) {
            m.hasYelledThisChase = true;
            this.sound.playMonsterYell(m.variant);
          }
          m.state = 'HUNTING';
          m.stateTimer = 3.2;
        }
      }

      if (m.actionState !== 'NONE') {
        m.rig.torsoPivot.scale.y = THREE.MathUtils.damp(m.rig.torsoPivot.scale.y, m.baseScaleY, 12, dt);
      }

      if (m.actionState === 'JUMP_CATCH') {
        const prevJumpTimer = m.reachTimer;
        m.reachTimer += dt;
        const p = Math.min(1, m.reachTimer / m.reachDuration);
        const aimYaw = Math.atan2(-(this.pz - m.z), this.px - m.x);
        m.yaw = aimYaw;

        let angleDiff = m.yaw - m.rig.root.rotation.y;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        m.rig.root.rotation.y += angleDiff * Math.min(1, dt * 12);

        let jumpH = 0;
        if (p < 0.18) {
          const prep = p / 0.18;
          m.rig.torsoPivot.position.y = -0.34 * prep;
          m.rig.torsoPivot.rotation.z = -0.44 * prep;
          m.rig.leftHip.rotation.z = 0.54 * prep;
          m.rig.rightHip.rotation.z = 0.34 * prep;
          m.rig.leftKnee.rotation.z = -0.96 * prep;
          m.rig.rightKnee.rotation.z = -0.96 * prep;
          m.rig.leftShoulder.rotation.z = -0.5 * prep;
          m.rig.leftShoulder.rotation.y = 0;
          m.rig.rightShoulder.rotation.z = -0.45 * prep;
          m.rig.headGroup.rotation.z = 0.38 * prep;
        } else if (p <= 0.8) {
          const airP = (p - 0.18) / 0.62;
          const arc = Math.sin(airP * Math.PI);
          const apexTarget = THREE.MathUtils.clamp((this.py - m.jumpStartY) * 0.68, 1.15, 2.15);
          jumpH = arc * apexTarget;
          const jumpCheckTop = m.jumpStartY + jumpH + mHeight;

          // Lunge in X and Z toward the platform edge while staying on solid floor support & outside solids/ceilings
          const lungeX = THREE.MathUtils.clamp(
            m.x + THREE.MathUtils.clamp(this.px - m.x, -3.0, 3.0) * dt * 1.45,
            this.world.bounds.minX + 0.8,
            this.world.bounds.maxX - 0.8
          );
          const hitsSolidX = allSolids.some(
            (s) =>
              jumpCheckTop > s.y1 + 0.04 &&
              m.jumpStartY < s.y2 - 0.08 &&
              lungeX + mHalf > s.x1 &&
              lungeX - mHalf < s.x2 &&
              m.z + mHalf > s.z1 + 0.04 &&
              m.z - mHalf < s.z2 - 0.04
          );
          if (!hitsSolidX && this.hasFloorSupport(lungeX, m.z, m.y)) {
            const prevLungeX = m.x;
            m.x = lungeX;
            this.clampMonsterOutsideBriars(m, prevLungeX, mHalf, effectiveMHeight);
          }
          const lungeZ = THREE.MathUtils.clamp(
            m.z + THREE.MathUtils.clamp(this.pz - m.z, -2.5, 2.5) * dt * 1.15,
            this.world.bounds.minZ + 0.6,
            this.world.bounds.maxZ - 0.45
          );
          const hitsSolidZ = allSolids.some(
            (s) =>
              jumpCheckTop > s.y1 + 0.04 &&
              m.jumpStartY < s.y2 - 0.08 &&
              m.x + mHalf > s.x1 + 0.04 &&
              m.x - mHalf < s.x2 - 0.04 &&
              lungeZ + mHalf > s.z1 &&
              lungeZ - mHalf < s.z2
          );
          if (!hitsSolidZ && this.hasFloorSupport(m.x, lungeZ, m.y)) {
            m.z = lungeZ;
          }
          const ceilingY = this.getOverheadCeilingY(m.x, m.z, m.jumpStartY, mHalf * 0.7, allSolids);
          jumpH = Math.min(jumpH, Math.max(0, ceilingY - m.jumpStartY - mHeight - 0.04));

          // Lean forward toward the platform & actively aim/claw the reaching hand toward Mote
          const torsoLean = THREE.MathUtils.lerp(-0.22, -0.46, arc);
          const shoulderWorldY = m.jumpStartY + jumpH + 2.2;
          const horizToPlayer = Math.max(0.45, Math.hypot(this.px - m.x, this.pz - m.z));
          const targetPitch = Math.atan2(this.py + 0.45 - shoulderWorldY, horizToPlayer);
          const clawReachSweep = Math.sin(airP * Math.PI * 2.4) * 0.24;

          m.rig.torsoPivot.position.y = 0;
          m.rig.torsoPivot.rotation.z = torsoLean;
          m.rig.leftHip.rotation.z = THREE.MathUtils.lerp(0.32, -0.34, airP);
          m.rig.rightHip.rotation.z = THREE.MathUtils.lerp(0.16, -0.46, airP);
          m.rig.leftKnee.rotation.z = THREE.MathUtils.lerp(-0.48, -0.22, arc);
          m.rig.rightKnee.rotation.z = THREE.MathUtils.lerp(-0.48, -0.26, arc);
          m.rig.leftShoulder.rotation.z = THREE.MathUtils.clamp(
            Math.PI * 0.5 + targetPitch - torsoLean + clawReachSweep,
            1.25,
            2.58
          );
          m.rig.leftShoulder.rotation.y = Math.sin(airP * Math.PI * 2.2) * 0.28;
          m.rig.leftElbow.rotation.z = THREE.MathUtils.lerp(0.36, 0.04, arc);
          m.rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(0.15, 0.92, arc);
          m.rig.rightElbow.rotation.z = -0.18;
          m.rig.headGroup.rotation.z = 0.42;
        } else {
          const landP = (p - 0.8) / 0.2;
          if (prevJumpTimer / m.reachDuration <= 0.8) {
            this.sound.playMonsterThud(Math.min(1, dist / 18));
          }
          const squash = Math.sin(landP * Math.PI);
          m.rig.torsoPivot.position.y = -0.28 * squash;
          m.rig.torsoPivot.rotation.z = -0.34 * squash;
          m.rig.leftKnee.rotation.z = -0.82 * squash;
          m.rig.rightKnee.rotation.z = -0.82 * squash;
          m.rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(1.25, 0.1, landP);
          m.rig.leftShoulder.rotation.y = THREE.MathUtils.lerp(m.rig.leftShoulder.rotation.y, 0, landP);
          m.rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(0.55, 0, landP);
          m.rig.rightElbow.rotation.z = THREE.MathUtils.lerp(-0.18, 0, landP);
        }

        m.rig.lanternPivot.rotation.z =
          -(0.94 + m.rig.rightShoulder.rotation.z + m.rig.rightElbow.rotation.z + m.rig.torsoPivot.rotation.z);
        m.rig.root.position.set(m.x, m.jumpStartY + jumpH, m.z);

        if (p >= 0.2 && p <= 0.8 && !m.reachGrabbed && !this.isHidden && !briarBetweenPlayer) {
          m.rig.root.updateMatrixWorld(true);
          m.rig.leftElbow.localToWorld(this._tmpVecA.set(0.115, -0.65, 0));
          m.rig.rightElbow.localToWorld(this._tmpVecB.set(0.2, -0.57, 0));
          const shoulderY = m.jumpStartY + jumpH + 1.85;
          const grabReachTop = m.jumpStartY + jumpH + 2.35;
          const playerChestY = this.py + 0.4;
          const floorPathClear = !this.isGrabBlockedBySolid(
            m.x,
            m.jumpStartY + 0.65,
            m.z,
            this.px,
            playerChestY,
            this.pz,
            allSolids
          );
          const shoulderClear =
            floorPathClear &&
            !this.isGrabBlockedBySolid(
              m.x,
              shoulderY,
              m.z,
              this.px,
              playerChestY,
              this.pz,
              allSolids
            );
          const hitL =
            shoulderClear &&
            this._tmpVecA.y >= this.py - 0.15 &&
            Math.hypot(this.px - this._tmpVecA.x, this.pz - this._tmpVecA.z) < 0.94 &&
            Math.abs(this.py + 0.42 - this._tmpVecA.y) < 0.68 &&
            !this.isGrabBlockedBySolid(
              this._tmpVecA.x,
              this._tmpVecA.y,
              this._tmpVecA.z,
              this.px,
              playerChestY,
              this.pz,
              allSolids
            );
          const hitR =
            shoulderClear &&
            this._tmpVecB.y >= this.py - 0.15 &&
            Math.hypot(this.px - this._tmpVecB.x, this.pz - this._tmpVecB.z) < 0.85 &&
            Math.abs(this.py + 0.42 - this._tmpVecB.y) < 0.62 &&
            !this.isGrabBlockedBySolid(
              this._tmpVecB.x,
              this._tmpVecB.y,
              this._tmpVecB.z,
              this.px,
              playerChestY,
              this.pz,
              allSolids
            );
          const airGrabHit =
            shoulderClear &&
            jumpH > 0.45 &&
            grabReachTop >= this.py &&
            Math.hypot(this.px - m.x, this.pz - m.z) < 1.1 &&
            Math.abs(this.py + 0.42 - grabReachTop) < 0.65 &&
            !this.isGrabBlockedBySolid(
              m.x,
              grabReachTop,
              m.z,
              this.px,
              playerChestY,
              this.pz,
              allSolids
            );
          if (hitL || hitR || airGrabHit) {
            m.reachGrabbed = true;
            m.y = m.jumpStartY;
            m.rig.root.position.y = m.y;
            this.triggerCaught(m.name, m);
            return;
          }
        }

        m.alertColorHex = m.baseLanternHex;
        m.glowAnchor.color = m.baseLanternHex;
        m.glowAnchor.x = m.x + Math.cos(m.yaw) * 0.65;
        m.glowAnchor.y = m.jumpStartY + jumpH + 1.35;
        m.glowAnchor.z = m.z - Math.sin(m.yaw) * 0.65;
        m.glowAnchor.intensity = 1.15;
        this.sound.playMonsterBreathing(Math.min(1, dist / 18));

        if (m.reachTimer >= m.reachDuration) {
          m.y = m.jumpStartY;
          m.rig.root.position.y = m.y;
          m.actionState = 'NONE';
          m.reachCooldown = 1.45;
          m.state = 'SUSPICIOUS';
          m.stateTimer = 1.6;
          m.hasYelledThisChase = false;
        }
        continue;
      }

      if (m.actionState === 'GIVE_UP') {
        m.reachTimer += dt;
        const p = Math.min(1, m.reachTimer / m.reachDuration);
        const awayYaw = m.patrolDir > 0 ? 0 : Math.PI;
        if (p >= 0.74) {
          const turnT = THREE.MathUtils.smoothstep((p - 0.74) / 0.26, 0, 1);
          let turnDiff = awayYaw - m.yaw;
          while (turnDiff > Math.PI) turnDiff -= Math.PI * 2;
          while (turnDiff < -Math.PI) turnDiff += Math.PI * 2;
          m.yaw += turnDiff * Math.min(1, dt * (5 + turnT * 5));
        }

        let angleDiff = m.yaw - m.rig.root.rotation.y;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        m.rig.root.rotation.y += angleDiff * Math.min(1, dt * 8);
        m.rig.root.position.set(m.x, m.y, m.z);

        // Wide planted stance (never pump legs in place)
        m.rig.leftHip.rotation.z = THREE.MathUtils.damp(m.rig.leftHip.rotation.z, 0.14, 10, dt);
        m.rig.rightHip.rotation.z = THREE.MathUtils.damp(m.rig.rightHip.rotation.z, -0.14, 10, dt);
        m.rig.leftKnee.rotation.z = THREE.MathUtils.damp(m.rig.leftKnee.rotation.z, -0.16, 10, dt);
        m.rig.rightKnee.rotation.z = THREE.MathUtils.damp(m.rig.rightKnee.rotation.z, -0.16, 10, dt);

        if (p < 0.34) {
          // Stage 1: Exasperated arm-throw up and head tilt back
          const upT = THREE.MathUtils.smoothstep(p / 0.24, 0, 1);
          m.rig.torsoPivot.position.y = THREE.MathUtils.damp(m.rig.torsoPivot.position.y, 0.04 * upT, 10, dt);
          m.rig.torsoPivot.rotation.z = THREE.MathUtils.damp(m.rig.torsoPivot.rotation.z, 0.1 * upT, 10, dt);
          m.rig.leftShoulder.rotation.z = THREE.MathUtils.damp(m.rig.leftShoulder.rotation.z, 1.64 * upT, 11, dt);
          m.rig.leftShoulder.rotation.y = THREE.MathUtils.damp(m.rig.leftShoulder.rotation.y, 0.18 * upT, 10, dt);
          m.rig.leftElbow.rotation.z = THREE.MathUtils.damp(m.rig.leftElbow.rotation.z, 0.38 * upT, 10, dt);
          m.rig.rightShoulder.rotation.z = THREE.MathUtils.damp(m.rig.rightShoulder.rotation.z, 0.42 * upT, 10, dt);
          m.rig.rightElbow.rotation.z = THREE.MathUtils.damp(m.rig.rightElbow.rotation.z, 0.2 * upT, 10, dt);
          m.rig.headGroup.rotation.z = THREE.MathUtils.damp(m.rig.headGroup.rotation.z, 0.26 * upT, 10, dt);
          m.rig.headGroup.rotation.y = THREE.MathUtils.damp(m.rig.headGroup.rotation.y, 0, 10, dt);
        } else if (p < 0.74) {
          // Stage 2: Defeated shoulder slump & slow side-to-side head shake
          const shakeT = (p - 0.34) / 0.4;
          const shake = Math.sin(shakeT * Math.PI * 3.0) * 0.4;
          m.rig.torsoPivot.position.y = THREE.MathUtils.damp(m.rig.torsoPivot.position.y, -0.14, 7, dt);
          m.rig.torsoPivot.rotation.z = THREE.MathUtils.damp(m.rig.torsoPivot.rotation.z, -0.24, 7, dt);
          m.rig.leftShoulder.rotation.z = THREE.MathUtils.damp(m.rig.leftShoulder.rotation.z, -0.18, 8, dt);
          m.rig.leftShoulder.rotation.y = THREE.MathUtils.damp(m.rig.leftShoulder.rotation.y, 0, 8, dt);
          m.rig.leftElbow.rotation.z = THREE.MathUtils.damp(m.rig.leftElbow.rotation.z, 0.08, 8, dt);
          m.rig.rightShoulder.rotation.z = THREE.MathUtils.damp(m.rig.rightShoulder.rotation.z, -0.14, 8, dt);
          m.rig.rightElbow.rotation.z = THREE.MathUtils.damp(m.rig.rightElbow.rotation.z, 0.08, 8, dt);
          m.rig.headGroup.rotation.z = THREE.MathUtils.damp(m.rig.headGroup.rotation.z, -0.24, 8, dt);
          m.rig.headGroup.rotation.y = THREE.MathUtils.damp(m.rig.headGroup.rotation.y, shake, 12, dt);
        } else {
          // Stage 3: Straighten up as it turns away from the edge
          m.rig.torsoPivot.position.y = THREE.MathUtils.damp(m.rig.torsoPivot.position.y, 0, 8, dt);
          m.rig.torsoPivot.rotation.z = THREE.MathUtils.damp(m.rig.torsoPivot.rotation.z, 0, 8, dt);
          m.rig.leftShoulder.rotation.z = THREE.MathUtils.damp(m.rig.leftShoulder.rotation.z, 0, 8, dt);
          m.rig.leftElbow.rotation.z = THREE.MathUtils.damp(m.rig.leftElbow.rotation.z, 0, 8, dt);
          m.rig.rightShoulder.rotation.z = THREE.MathUtils.damp(m.rig.rightShoulder.rotation.z, 0, 8, dt);
          m.rig.rightElbow.rotation.z = THREE.MathUtils.damp(m.rig.rightElbow.rotation.z, 0, 8, dt);
          m.rig.headGroup.rotation.z = THREE.MathUtils.damp(m.rig.headGroup.rotation.z, 0, 8, dt);
          m.rig.headGroup.rotation.y = THREE.MathUtils.damp(m.rig.headGroup.rotation.y, 0, 8, dt);
        }

        m.rig.lanternPivot.rotation.z =
          -(0.94 + m.rig.rightShoulder.rotation.z + m.rig.rightElbow.rotation.z + m.rig.torsoPivot.rotation.z) +
          Math.sin(this.simTime * 1.4) * 0.06;

        if (
          !this.isHidden &&
          !briarBetweenPlayer &&
          this.py <= m.y + 0.45 &&
          Math.abs(this.py - m.y) < 1.25 &&
          Math.hypot(this.px - m.x, this.pz - m.z) < 1.12 &&
          !this.isGrabBlockedBySolid(m.x, m.y + 0.65, m.z, this.px, this.py + 0.4, this.pz, allSolids) &&
          !this.isGrabBlockedBySolid(m.x, m.y + 1.1, m.z, this.px, this.py + 0.4, this.pz, allSolids)
        ) {
          this.triggerCaught(m.name, m);
          return;
        }

        m.alertColorHex = m.baseLanternHex;
        m.glowAnchor.color = m.baseLanternHex;
        m.glowAnchor.x = m.x + Math.cos(m.yaw) * 0.65;
        m.glowAnchor.y = m.y + 1.08;
        m.glowAnchor.z = m.z - Math.sin(m.yaw) * 0.65;
        m.glowAnchor.intensity = 1.05;

        if (m.reachTimer >= m.reachDuration) {
          m.actionState = 'NONE';
          m.state = 'PATROL';
          m.stateTimer = 0;
          m.hasYelledThisChase = false;
          m.giveUpCooldown = 2.6;
          m.stuckTimer = 0;
          m.roamPauseTimer = 0;
          m.roamTimer = 3.5;
          const homeCenter = (m.patrolMinX + m.patrolMaxX) * 0.5;
          if (m.x < m.patrolMinX - 6 || m.x > m.patrolMaxX + 6) {
            m.patrolDir = homeCenter >= m.x ? 1 : -1;
          }
        }
        continue;
      }

      if (m.actionState === 'REACHING_UNDER' || m.actionState === 'REACHING_TOP') {
        m.reachTimer += dt;
        const p = Math.min(1, m.reachTimer / m.reachDuration);
        if (m.reachHideaway) {
          const h = m.reachHideaway;
          const hz = h.z ?? -0.35;
          const hd = h.d ?? 2.6;
          const clampedX = THREE.MathUtils.clamp(this.px, h.x - h.w * 0.46, h.x + h.w * 0.46);
          const clampedZ = THREE.MathUtils.clamp(this.pz, hz - hd * 0.46, hz + hd * 0.46);
          m.reachSwipeX = THREE.MathUtils.damp(m.reachSwipeX, clampedX, 3.8, dt);
          m.reachSwipeZ = THREE.MathUtils.damp(m.reachSwipeZ, clampedZ, 3.8, dt);
        }
        const swipeTargetYaw = Math.atan2(-(m.reachSwipeZ - m.z), m.reachSwipeX - m.x);
        m.yaw = swipeTargetYaw;

        let angleDiff = m.yaw - m.rig.root.rotation.y;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        m.rig.root.rotation.y += angleDiff * Math.min(1, dt * 10);
        m.rig.root.position.set(m.x, m.y, m.z);

        if (m.actionState === 'REACHING_UNDER') {
          const kneelT = p < 0.32 ? THREE.MathUtils.smoothstep(p / 0.32, 0, 1) : p > 0.86 ? THREE.MathUtils.smoothstep((1 - p) / 0.14, 0, 1) : 1;
          const sweepT = THREE.MathUtils.clamp((p - 0.32) / 0.54, 0, 1);
          const sweepOsc = Math.sin(sweepT * Math.PI * 1.6);

          m.rig.torsoPivot.position.y = -0.82 * kneelT;
          m.rig.torsoPivot.rotation.z = -0.82 * kneelT - Math.sin(sweepT * Math.PI) * 0.14;
          m.rig.leftHip.rotation.z = 0.88 * kneelT;
          m.rig.leftKnee.rotation.z = -1.56 * kneelT;
          m.rig.rightHip.rotation.z = -0.36 * kneelT;
          m.rig.rightKnee.rotation.z = -1.38 * kneelT;
          m.rig.headGroup.rotation.z = 0.34 * kneelT;
          m.rig.headGroup.rotation.y = sweepOsc * 0.25 * kneelT;
          m.rig.leftShoulder.rotation.z =
            THREE.MathUtils.lerp(0.68, 1.66, Math.sin(Math.min(1, p / 0.86) * Math.PI * 0.8)) * kneelT;
          m.rig.leftShoulder.rotation.y = sweepOsc * 0.54;
          m.rig.leftElbow.rotation.z = THREE.MathUtils.lerp(0.65, 0.08, Math.sin(sweepT * Math.PI));
          m.rig.rightShoulder.rotation.z = -0.35 * kneelT;
          m.rig.rightElbow.rotation.z = 0.32 * kneelT;

          if (p >= 0.34 && p <= 0.88 && !m.reachGrabbed) {
            m.rig.root.updateMatrixWorld(true);
            m.rig.leftElbow.localToWorld(this._tmpVecA.set(0.115, -0.65, 0));
            const maxUnderY = (m.reachHideaway?.y ?? m.y) + (m.reachHideaway?.h ?? 0.9);
            const isActuallyUnder = this.py < maxUnderY;
            const handHit =
              isActuallyUnder &&
              Math.hypot(this.px - this._tmpVecA.x, this.pz - this._tmpVecA.z) < 1.1 &&
              Math.abs(this.py + 0.36 - this._tmpVecA.y) < 0.72 &&
              !this.isGrabBlockedBySolid(
                this._tmpVecA.x,
                this._tmpVecA.y,
                this._tmpVecA.z,
                this.px,
                this.py + 0.32,
                this.pz,
                allSolids
              );
            const tableReachHit =
              Boolean(m.reachHideaway) &&
              activeUnderTable?.id === m.reachHideaway?.id &&
              dist < 2.25 &&
              dot > 0.25 &&
              !this.isGrabBlockedBySolid(
                m.x,
                m.y + 0.45,
                m.z,
                this.px,
                this.py + 0.32,
                this.pz,
                allSolids
              );
            if (handHit || tableReachHit) {
              m.reachGrabbed = true;
              this.triggerCaught(m.name, m);
              return;
            }
          }
        } else {
          // REACHING_TOP: monster leans down over tabletop and sweeps its giant hand across the top
          const reachT = p < 0.3 ? THREE.MathUtils.smoothstep(p / 0.3, 0, 1) : p > 0.86 ? THREE.MathUtils.smoothstep((1 - p) / 0.14, 0, 1) : 1;
          const sweepT = THREE.MathUtils.clamp((p - 0.3) / 0.56, 0, 1);
          const sweepOsc = Math.sin(sweepT * Math.PI * 1.5);

          m.rig.torsoPivot.position.y = -0.18 * reachT;
          m.rig.torsoPivot.rotation.z = -0.68 * reachT;
          m.rig.leftHip.rotation.z = 0.28 * reachT;
          m.rig.rightHip.rotation.z = -0.28 * reachT;
          m.rig.leftKnee.rotation.z = -0.38 * reachT;
          m.rig.rightKnee.rotation.z = -0.32 * reachT;
          m.rig.headGroup.rotation.z = -0.16 * reachT;
          m.rig.headGroup.rotation.y = sweepOsc * 0.22;
          m.rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(1.48, 0.72, sweepT) * reachT;
          m.rig.leftShoulder.rotation.y = sweepOsc * 0.56;
          m.rig.leftElbow.rotation.z = THREE.MathUtils.lerp(0.55, 0.16, Math.sin(sweepT * Math.PI));
          m.rig.rightShoulder.rotation.z = -0.25 * reachT;

          if (p >= 0.32 && p <= 0.86 && !m.reachGrabbed) {
            m.rig.root.updateMatrixWorld(true);
            m.rig.leftElbow.localToWorld(this._tmpVecA.set(0.115, -0.65, 0));
            const tableTopY = (m.reachHideaway?.y ?? m.y) + (m.reachHideaway?.h ?? 0.9);
            const handHit =
              Math.abs(this.py - tableTopY) < 0.85 &&
              Math.hypot(this.px - this._tmpVecA.x, this.pz - this._tmpVecA.z) < 1.15 &&
              Math.abs(this.py + 0.44 - this._tmpVecA.y) < 0.78 &&
              !this.isGrabBlockedBySolid(
                this._tmpVecA.x,
                this._tmpVecA.y,
                this._tmpVecA.z,
                this.px,
                this.py + 0.38,
                this.pz,
                allSolids
              );
            const tableTopHit =
              Boolean(m.reachHideaway) &&
              activeOnTable?.id === m.reachHideaway?.id &&
              dist < 2.25 &&
              dot > 0.25 &&
              !this.isGrabBlockedBySolid(
                m.x,
                m.y + 1.65,
                m.z,
                this.px,
                this.py + 0.38,
                this.pz,
                allSolids
              );
            if (handHit || tableTopHit) {
              m.reachGrabbed = true;
              this.triggerCaught(m.name, m);
              return;
            }
          }
        }

        m.alertColorHex = m.baseLanternHex;
        m.glowAnchor.color = m.baseLanternHex;
        m.glowAnchor.x = m.x + Math.cos(m.yaw) * 0.65;
        m.glowAnchor.y = m.y + (m.actionState === 'REACHING_UNDER' ? 0.45 : 1.1);
        m.glowAnchor.z = m.z - Math.sin(m.yaw) * 0.65;
        m.glowAnchor.intensity = 1.15;
        this.sound.playMonsterBreathing(Math.min(1, dist / 18));

        if (m.reachTimer >= m.reachDuration) {
          m.actionState = 'NONE';
          m.reachCooldown = 1.4;
          m.state = 'SUSPICIOUS';
          m.stateTimer = 1.5;
          m.hasYelledThisChase = false;
        }
        continue;
      }

      if (m.actionState === 'APPROACH_TABLE') {
        if (m.reachHideaway) {
          const h = m.reachHideaway;
          const hz = h.z ?? -0.35;
          const hd = h.d ?? 2.6;
          m.reachEdgeX = THREE.MathUtils.clamp(this.px, h.x - h.w * 0.44, h.x + h.w * 0.44);
          m.reachSwipeX = m.reachEdgeX;
          m.reachSwipeZ = THREE.MathUtils.clamp(this.pz, hz - hd * 0.44, hz + hd * 0.44);
        }
        const moveSpeed = m.huntSpeed * 1.12;
        const tx = m.reachEdgeX - m.x;
        const tz = m.reachEdgeZ - m.z;
        const dEdge = Math.hypot(tx, tz);
        if (dEdge < 0.44) {
          m.actionState = m.reachMode === 'UNDER' ? 'REACHING_UNDER' : 'REACHING_TOP';
          m.reachTimer = 0;
          m.reachDuration = m.reachMode === 'UNDER' ? 1.48 : 1.28;
          m.reachGrabbed = false;
          continue;
        }
        if (
          Math.hypot(this.px - m.reachSwipeX, this.pz - m.reachSwipeZ) > 5.4 ||
          this.isBlockedByUnburnedBriar(m.x, m.reachEdgeX, m.y, effectiveMHeight)
        ) {
          m.actionState = 'NONE';
        } else {
          const stepX = (tx / Math.max(0.01, dEdge)) * moveSpeed * dt;
          const stepZ = (tz / Math.max(0.01, dEdge)) * moveSpeed * dt;
          const prevEdgeX = m.x;
          const candEdgeX = THREE.MathUtils.clamp(m.x + stepX, this.world.bounds.minX + 0.8, this.world.bounds.maxX - 0.8);
          const candEdgeZ = THREE.MathUtils.clamp(m.z + stepZ, this.world.bounds.minZ + 0.6, this.world.bounds.maxZ - 0.45);
          if (this.hasFloorSupport(candEdgeX, m.z, m.y)) m.x = candEdgeX;
          if (this.clampMonsterOutsideBriars(m, prevEdgeX, mHalf, effectiveMHeight)) {
            m.actionState = 'NONE';
            m.state = 'PATROL';
            m.reachHideaway = null;
          }
          if (this.hasFloorSupport(m.x, candEdgeZ, m.y)) m.z = candEdgeZ;
          m.yaw = Math.atan2(-tz, tx);
          m.walkCycle += dt * moveSpeed * 2.1;

          m.rig.root.position.set(m.x, m.y, m.z);
          let aDiff = m.yaw - m.rig.root.rotation.y;
          while (aDiff > Math.PI) aDiff -= Math.PI * 2;
          while (aDiff < -Math.PI) aDiff += Math.PI * 2;
          m.rig.root.rotation.y += aDiff * Math.min(1, dt * 10);
          const legSwing = Math.sin(m.walkCycle) * 0.45;
          m.rig.leftHip.rotation.z = legSwing;
          m.rig.rightHip.rotation.z = -legSwing;
          m.rig.leftKnee.rotation.z = Math.max(0, -Math.cos(m.walkCycle)) * -0.55;
          m.rig.rightKnee.rotation.z = Math.max(0, Math.cos(m.walkCycle)) * -0.55;
          m.rig.leftShoulder.rotation.z = -legSwing * 0.5;
          m.rig.torsoPivot.position.y = Math.abs(Math.cos(m.walkCycle)) * 0.065;
          m.rig.torsoPivot.rotation.z = THREE.MathUtils.damp(m.rig.torsoPivot.rotation.z, -0.18, 10, dt);
          m.rig.leftShoulder.rotation.y = THREE.MathUtils.damp(m.rig.leftShoulder.rotation.y, 0, 10, dt);
          m.rig.leftElbow.rotation.z = THREE.MathUtils.damp(m.rig.leftElbow.rotation.z, 0, 10, dt);
          m.alertColorHex = m.baseLanternHex;
          m.glowAnchor.color = m.baseLanternHex;
          m.glowAnchor.x = m.x + Math.cos(m.yaw) * 0.65;
          m.glowAnchor.y = m.y + 1.05;
          m.glowAnchor.z = m.z - Math.sin(m.yaw) * 0.65;
          m.glowAnchor.intensity = 1.15;
          this.sound.playMonsterBreathing(Math.min(1, dist / 18));
          continue;
        }
      }

      const prevState = m.state;
      if (canSee) {
        m.targetX = this.px;
        m.targetZ = this.pz;
        if (m.state === 'PATROL') {
          m.state = 'SUSPICIOUS';
          m.stateTimer = 0.45;
        } else if (m.state === 'SUSPICIOUS') {
          m.stateTimer = Math.min(m.stateTimer, 0.45) - dt;
          if (m.stateTimer <= 0) {
            m.state = 'HUNTING';
            m.stateTimer = 3.4;
          }
        } else {
          m.stateTimer = 3.2;
        }
      } else if (canHear) {
        m.targetX = this.px;
        m.targetZ = Math.max(1.45, this.pz);
        m.noiseLookX = this.px;
        m.noiseLookZ = this.pz;
        m.heardLoudNoiseTimer = this.isRunningLoud ? 3.5 : 2.2;
        m.roamPauseTimer = 0;
        const loudRun = this.isRunningLoud || this.loudImpactTimer > 0;
        if (m.state === 'PATROL') {
          if (loudRun && dist < 8.5) {
            m.state = 'HUNTING';
            m.stateTimer = 3.8;
          } else {
            m.state = 'SUSPICIOUS';
            m.stateTimer = loudRun ? 4.6 : 3.6;
          }
        } else if (m.state === 'SUSPICIOUS') {
          m.stateTimer = Math.max(m.stateTimer, loudRun ? 4.2 : 3.2);
          if ((loudRun && dist < 10.5) || dist < 6.8) {
            m.state = 'HUNTING';
            m.stateTimer = 3.8;
          }
        } else {
          m.stateTimer = Math.max(m.stateTimer, 3.4);
        }
      } else if (m.state === 'SUSPICIOUS') {
        m.stateTimer -= dt;
        if (m.stateTimer <= 0) {
          m.state = 'PATROL';
        }
      } else if (m.state === 'HUNTING') {
        m.stateTimer -= dt;
        if (m.stateTimer <= 0 || Math.hypot(m.x - m.targetX, m.z - m.targetZ) < 0.75) {
          m.state = 'SUSPICIOUS';
          m.stateTimer = 2.4;
        }
      }

      // Scream once every time a chase starts (whether from PATROL or SUSPICIOUS)
      if (m.state === 'HUNTING' && prevState !== 'HUNTING' && !m.hasYelledThisChase) {
        m.hasYelledThisChase = true;
        this.sound.playMonsterYell(m.variant);
      } else if (m.state !== 'HUNTING') {
        m.hasYelledThisChase = false;
      }

      let moveSpeed = 0;
      let stepX = 0;
      let stepZ = 0;

      if (m.state === 'PATROL') {
        // Free-roaming across connected floors along the open front aisle (no invisible barriers)
        if (m.roamPauseTimer > 0) {
          m.roamPauseTimer -= dt;
          moveSpeed = 0;
          const baseYaw = m.patrolDir > 0 ? 0 : Math.PI;
          m.yaw = baseYaw + Math.sin(this.simTime * 2.1 + m.x) * 0.42;
        } else {
          m.roamTimer -= dt;
          if (m.roamTimer <= 0) {
            m.roamPauseTimer = 0.55 + Math.random() * 0.75;
            m.roamTimer = 2.8 + Math.random() * 2.4;
            if (m.x < m.patrolMinX - 4.5) {
              m.patrolDir = 1;
            } else if (m.x > m.patrolMaxX + 4.5) {
              m.patrolDir = -1;
            } else if (Math.random() < 0.45) {
              m.patrolDir *= -1;
            }
            m.roamZTarget = THREE.MathUtils.clamp(
              1.45 + Math.random() * 3.4,
              1.4,
              this.world.bounds.maxZ - 0.65
            );
          }
          moveSpeed = m.speed;
          stepX = m.patrolDir * moveSpeed * dt;
          stepZ = THREE.MathUtils.clamp((m.roamZTarget - m.z) * 1.8, -1.2, 1.2) * dt;
          const lookAheadBriarX = m.x + m.patrolDir * (1.05 + mHalf + 0.4);
          if (this.isBlockedByUnburnedBriar(m.x, lookAheadBriarX, m.y, effectiveMHeight)) {
            m.patrolDir *= -1;
            stepX = m.patrolDir * moveSpeed * dt;
          }
          m.yaw = m.patrolDir > 0 ? 0 : Math.PI;
        }
      } else if (m.state === 'SUSPICIOUS') {
        // Walk actively toward heard footsteps or broken prop noise to investigate!
        const tx = m.targetX - m.x;
        const tz = m.targetZ - m.z;
        const len = Math.hypot(tx, tz);
        if (len > 0.85) {
          moveSpeed = m.speed * 1.28;
          stepX = (tx / len) * moveSpeed * dt;
          stepZ = (tz / len) * (moveSpeed * 0.88) * dt;
          m.yaw = Math.atan2(-tz, tx);
        } else {
          const lx = m.noiseLookX - m.x;
          const lz = m.noiseLookZ - m.z;
          m.yaw = Math.atan2(-lz, lx);
        }
      } else if (m.state === 'HUNTING') {
        moveSpeed = m.huntSpeed;
        const tx = m.targetX - m.x;
        const tz = m.targetZ - m.z;
        const len = Math.max(0.01, Math.hypot(tx, tz));
        stepX = (tx / len) * moveSpeed * dt;
        stepZ = (tz / len) * (moveSpeed * 0.88) * dt;
        m.yaw = Math.atan2(-tz, tx);
        this.sound.playMonsterBreathing(Math.min(1, dist / 18));
      }

      if (m.duckAmount > 0.05) {
        stepX *= 1 - 0.16 * m.duckAmount;
      }

      // Smart look-ahead obstacle avoidance around tables, crates, carts, cabinets, and planters
      m.avoidTimer = Math.max(0, m.avoidTimer - dt);
      let activelyDetouring = false;
      const desiredZ = m.state === 'PATROL' ? m.roamZTarget : m.targetZ;
      if (moveSpeed > 0.2 && Math.abs(stepX) > 0.001) {
        const moveXDir = Math.sign(stepX);
        const lookDist = mHalf + Math.max(0.85, Math.abs(stepX) * 6.5);
        const lookX1 = moveXDir > 0 ? m.x - mHalf : m.x - lookDist;
        const lookX2 = moveXDir > 0 ? m.x + lookDist : m.x + mHalf;
        const aheadObstacle = allSolids.find(
          (s) =>
            !s.isGate &&
            s.z2 - s.z1 < 8.5 &&
            m.y + effectiveMHeight > s.y1 + 0.08 &&
            m.y < s.y2 - 0.08 &&
            lookX2 > s.x1 &&
            lookX1 < s.x2 &&
            m.z + mHalf + 0.08 > s.z1 &&
            m.z - mHalf - 0.08 < s.z2
        );

        if (aheadObstacle) {
          const midObsX = THREE.MathUtils.clamp(
            (aheadObstacle.x1 + aheadObstacle.x2) * 0.5,
            lookX1,
            lookX2
          );
          const checkLaneFree = (laneZ: number): boolean => {
            if (laneZ < this.world.bounds.minZ + 0.65 || laneZ > this.world.bounds.maxZ - 0.5) {
              return false;
            }
            if (!this.hasFloorSupport(m.x, laneZ, m.y) || !this.hasFloorSupport(midObsX, laneZ, m.y)) {
              return false;
            }
            return !allSolids.some(
              (o) =>
                o !== aheadObstacle &&
                m.y + effectiveMHeight > o.y1 + 0.08 &&
                m.y < o.y2 - 0.08 &&
                m.x + mHalf > o.x1 + 0.04 &&
                m.x - mHalf < o.x2 - 0.04 &&
                laneZ + mHalf > o.z1 &&
                laneZ - mHalf < o.z2
            );
          };
          const frontLaneZ = aheadObstacle.z2 + mHalf + 0.24;
          const backLaneZ = aheadObstacle.z1 - mHalf - 0.24;
          const frontOk = checkLaneFree(frontLaneZ);
          const backOk = checkLaneFree(backLaneZ);

          if (frontOk || backOk) {
            let chosenDir = m.avoidTimer > 0 && m.avoidDirZ !== 0 ? m.avoidDirZ : 0;
            if (chosenDir === 1 && !frontOk) chosenDir = 0;
            if (chosenDir === -1 && !backOk) chosenDir = 0;
            if (chosenDir === 0) {
              if (frontOk && backOk) {
                const frontCost =
                  Math.abs(frontLaneZ - m.z) + 0.28 * Math.abs(frontLaneZ - desiredZ);
                const backCost =
                  Math.abs(backLaneZ - m.z) + 0.28 * Math.abs(backLaneZ - desiredZ);
                chosenDir = frontCost <= backCost ? 1 : -1;
              } else {
                chosenDir = frontOk ? 1 : -1;
              }
            }
            m.avoidDirZ = chosenDir;
            m.avoidTimer = 0.45;
            activelyDetouring = true;

            const laneTargetZ = chosenDir > 0 ? frontLaneZ : backLaneZ;
            const zDelta = laneTargetZ - m.z;
            if (Math.abs(zDelta) > 0.06) {
              stepZ = Math.sign(zDelta) * Math.min(Math.abs(zDelta), Math.max(2.1, moveSpeed) * dt);
              stepX *= 0.22;
              m.yaw = Math.atan2(-stepZ, stepX);
            }
          }
        } else {
          // While passing alongside an obstacle in X, don't cut inward diagonally into it
          const alongsideObstacle = allSolids.find(
            (s) =>
              !s.isGate &&
              s.z2 - s.z1 < 8.5 &&
              m.y + effectiveMHeight > s.y1 + 0.08 &&
              m.y < s.y2 - 0.08 &&
              m.x + mHalf + 0.32 > s.x1 &&
              m.x - mHalf - 0.32 < s.x2 &&
              Math.abs(m.z - THREE.MathUtils.clamp(m.z, s.z1, s.z2)) <= mHalf + 0.32
          );
          if (alongsideObstacle) {
            const onFront = m.z >= (alongsideObstacle.z1 + alongsideObstacle.z2) * 0.5;
            if ((onFront && stepZ < 0) || (!onFront && stepZ > 0)) {
              stepZ = 0;
            }
            m.yaw = Math.atan2(-stepZ, stepX);
          }
        }
      }

      // Resolve monster X against real walls, closed gates, tables, crates, and floor edges
      const prevMX = m.x;
      const prevMZ = m.z;
      const candX = THREE.MathUtils.clamp(
        m.x + stepX,
        this.world.bounds.minX + 0.8,
        this.world.bounds.maxX - 0.8
      );
      let blockedAtPitOrWall = candX === this.world.bounds.minX + 0.8 || candX === this.world.bounds.maxX - 0.8;
      let blockedX = false;
      let blockingSolid: SolidBox | null = null;
      if (this.hasFloorSupport(candX, m.z, m.y)) {
        m.x = candX;
        for (const s of allSolids) {
          if (
            m.y + effectiveMHeight > s.y1 + 0.08 &&
            m.y < s.y2 - 0.08 &&
            m.z + mHalf > s.z1 + 0.04 &&
            m.z - mHalf < s.z2 - 0.04
          ) {
            if (m.x + mHalf > s.x1 && m.x - mHalf < s.x2) {
              const penX = Math.min(m.x + mHalf - s.x1, s.x2 - (m.x - mHalf));
              const penZ = Math.min(m.z + mHalf - s.z1, s.z2 - (m.z - mHalf));
              if (penZ < penX && penZ < 0.45) {
                if (m.z < (s.z1 + s.z2) * 0.5) m.z = s.z1 - mHalf;
                else m.z = s.z2 + mHalf;
              } else {
                if (m.x < (s.x1 + s.x2) * 0.5) m.x = s.x1 - mHalf;
                else m.x = s.x2 + mHalf;
                blockedX = true;
                blockingSolid = s;
              }
            }
          }
        }
      } else {
        blockedX = true;
        blockedAtPitOrWall = true;
      }

      // Hard barrier: monsters can NEVER cross or clip through unburned briar walls
      const blockedByBriar = this.clampMonsterOutsideBriars(m, prevMX, mHalf, effectiveMHeight);
      if (blockedByBriar) {
        blockedX = true;
        blockedAtPitOrWall = true;
        if (m.state === 'HUNTING' || m.state === 'SUSPICIOUS') {
          if (this.isBlockedByUnburnedBriar(prevMX, m.targetX, m.y, effectiveMHeight)) {
            m.state = 'PATROL';
            m.stateTimer = 0;
            m.targetX = m.x + m.patrolDir * 3.0;
          }
        }
      }

      if (blockedX && blockingSolid && !blockingSolid.isGate && blockingSolid.z2 - blockingSolid.z1 < 8.5 && !activelyDetouring) {
        const frontRoom = this.world.bounds.maxZ - 0.5 - blockingSolid.z2;
        const backRoom = blockingSolid.z1 - (this.world.bounds.minZ + 0.65);
        const zAvoidDir = m.avoidTimer > 0 && m.avoidDirZ !== 0 ? m.avoidDirZ : frontRoom >= backRoom ? 1 : -1;
        m.avoidDirZ = zAvoidDir;
        m.avoidTimer = 0.45;
        stepZ = zAvoidDir * Math.max(2.1, moveSpeed) * dt;
        activelyDetouring = true;
      }

      // Resolve monster Z against solids
      const candZ = THREE.MathUtils.clamp(m.z + stepZ, this.world.bounds.minZ + 0.6, this.world.bounds.maxZ - 0.45);
      if (this.hasFloorSupport(m.x, candZ, m.y)) {
        m.z = candZ;
        for (const s of allSolids) {
          if (
            m.y + effectiveMHeight > s.y1 + 0.08 &&
            m.y < s.y2 - 0.08 &&
            m.x + mHalf > s.x1 + 0.04 &&
            m.x - mHalf < s.x2 - 0.04
          ) {
            if (m.z + mHalf > s.z1 && m.z - mHalf < s.z2) {
              if (m.z < (s.z1 + s.z2) * 0.5) m.z = s.z1 - mHalf;
              else m.z = s.z2 + mHalf;
            }
          }
        }
      }

      // Final safeguard: never let Z-resolution or lunge leave a monster inside an unburned briar wall
      this.clampMonsterOutsideBriars(m, prevMX, mHalf, effectiveMHeight);

      const movedXZ = Math.hypot(m.x - prevMX, m.z - prevMZ);
      const stalledAtEdgeOrGate =
        blockedAtPitOrWall ||
        Boolean(blockingSolid?.isGate) ||
        (!activelyDetouring && blockedX && movedXZ < 0.01 && Math.abs(m.targetX - m.x) > 0.9);
      if (stalledAtEdgeOrGate || (activelyDetouring && movedXZ < 0.006)) {
        m.stuckTimer += dt;
      } else if (movedXZ >= 0.014) {
        m.stuckTimer = 0;
      }
      if (!Number.isFinite(m.x) || !Number.isFinite(m.y) || !Number.isFinite(m.z)) {
        const defFallback = this.world.monsters.find((d) => d.id === m.id);
        m.x = defFallback?.x ?? m.patrolMinX;
        m.y = defFallback?.y ?? 0;
        m.z = m.baseZ;
      }

      // Give up with an exasperated animation if chasing/investigating hits an unreachable edge/pit/gate
      if (
        (m.state === 'HUNTING' || m.state === 'SUSPICIOUS') &&
        m.giveUpCooldown <= 0 &&
        stalledAtEdgeOrGate &&
        m.stuckTimer >= 0.38
      ) {
        const canJumpCatchHere =
          !this.isHidden &&
          !nearOpenGate &&
          m.reachCooldown <= 0 &&
          this.py > m.y + 0.85 &&
          this.py <= m.y + 4.1 &&
          dist < 4.5 &&
          Math.abs(dx) < 3.6 &&
          this.getOverheadCeilingY(m.x, m.z, m.y, mHalf * 0.55, allSolids) >= this.py + 0.35;
        if (!canJumpCatchHere) {
          m.actionState = 'GIVE_UP';
          m.reachTimer = 0;
          m.reachDuration = 1.68;
          m.stuckTimer = 0;
          m.patrolDir = m.targetX >= m.x ? -1 : 1;
          m.yaw = Math.atan2(-(m.targetZ - m.z), m.targetX - m.x);
          this.sound.playMonsterBreathing(Math.min(0.65, dist / 18));
          continue;
        }
      }

      // Turn around ONLY at real walls, pit edges, closed full-width gates, or genuine corner stalls
      // (Briars already flipped patrolDir away from the vine wall, so don't double-flip back into it!)
      if (m.state === 'PATROL' && !blockedByBriar && (blockedAtPitOrWall || blockingSolid?.isGate || m.stuckTimer > 0.55)) {
        m.patrolDir *= -1;
        m.stuckTimer = 0;
      }

      if (moveSpeed > 0.2) {
        m.walkCycle += dt * moveSpeed * 2.1;
        const sign = Math.sin(m.walkCycle) >= 0 ? 1 : -1;
        if (sign !== m.lastStepSign) {
          m.lastStepSign = sign;
          this.sound.playMonsterThud(Math.min(1, dist / 18));
        }
      }

      if (m.state !== 'PATROL' && dist < 12) {
        this.sound.playHeartbeat(m.state === 'HUNTING' ? 1.0 : 0.55);
      }

      // Catch check (triggers grab-then-kill sequence only on same elevation & unobstructed by floors/briars)
      if (
        !this.isHidden &&
        !briarBetweenPlayer &&
        this.py <= m.y + 0.45 &&
        Math.abs(this.py - m.y) < 1.25 &&
        Math.hypot(this.px - m.x, this.pz - m.z) < 1.18 &&
        !this.isGrabBlockedBySolid(m.x, m.y + 0.65, m.z, this.px, this.py + 0.4, this.pz, allSolids) &&
        !this.isGrabBlockedBySolid(m.x, m.y + 1.1, m.z, this.px, this.py + 0.4, this.pz, allSolids)
      ) {
        this.triggerCaught(m.name, m);
        return;
      }

      // Animate sculpted monster rig (blending heavy ducking pose when passing through open gates)
      m.rig.root.position.set(m.x, m.y, m.z);
      let angleDiff = m.yaw - m.rig.root.rotation.y;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      m.rig.root.rotation.y += angleDiff * Math.min(1, dt * 8);

      const duck = m.duckAmount;
      const legSwing = moveSpeed > 0.1 ? Math.sin(m.walkCycle) * 0.45 * (1 - 0.25 * duck) : 0;
      m.rig.leftHip.rotation.z = THREE.MathUtils.damp(
        m.rig.leftHip.rotation.z,
        legSwing + 0.62 * duck,
        13,
        dt
      );
      m.rig.rightHip.rotation.z = THREE.MathUtils.damp(
        m.rig.rightHip.rotation.z,
        -legSwing + 0.62 * duck,
        13,
        dt
      );
      m.rig.leftKnee.rotation.z = THREE.MathUtils.damp(
        m.rig.leftKnee.rotation.z,
        (moveSpeed > 0.1 ? Math.max(0, -Math.cos(m.walkCycle)) * -0.55 : 0) - 1.24 * duck,
        13,
        dt
      );
      m.rig.rightKnee.rotation.z = THREE.MathUtils.damp(
        m.rig.rightKnee.rotation.z,
        (moveSpeed > 0.1 ? Math.max(0, Math.cos(m.walkCycle)) * -0.55 : 0) - 1.24 * duck,
        13,
        dt
      );
      m.rig.leftShoulder.rotation.z = THREE.MathUtils.damp(
        m.rig.leftShoulder.rotation.z,
        -legSwing * 0.5 - 0.12 * duck,
        11,
        dt
      );
      m.rig.leftShoulder.rotation.y = THREE.MathUtils.damp(m.rig.leftShoulder.rotation.y, 0, 10, dt);
      m.rig.leftElbow.rotation.z = THREE.MathUtils.damp(m.rig.leftElbow.rotation.z, 0.18 * duck, 11, dt);
      m.rig.rightShoulder.rotation.z = THREE.MathUtils.damp(
        m.rig.rightShoulder.rotation.z,
        Math.sin(this.simTime * 1.8) * 0.08 - 0.1 * duck,
        11,
        dt
      );
      m.rig.rightElbow.rotation.z = THREE.MathUtils.damp(m.rig.rightElbow.rotation.z, 0.12 * duck, 11, dt);
      m.rig.torsoPivot.position.y = THREE.MathUtils.damp(
        m.rig.torsoPivot.position.y,
        (moveSpeed > 0.1 ? Math.abs(Math.cos(m.walkCycle)) * 0.065 : 0) - 0.24 * duck,
        13,
        dt
      );
      m.rig.torsoPivot.rotation.z = THREE.MathUtils.damp(m.rig.torsoPivot.rotation.z, -0.16 * duck, 13, dt);
      m.rig.torsoPivot.scale.y = THREE.MathUtils.damp(
        m.rig.torsoPivot.scale.y,
        m.baseScaleY * (1 - 0.26 * duck),
        13,
        dt
      );
      m.rig.lanternPivot.rotation.z =
        -(0.94 + m.rig.rightShoulder.rotation.z + m.rig.rightElbow.rotation.z + m.rig.torsoPivot.rotation.z) +
        Math.sin(this.simTime * 2.4 + m.walkCycle * 0.4) * 0.14;
      m.rig.headGroup.rotation.z = THREE.MathUtils.damp(m.rig.headGroup.rotation.z, 0.14 * duck, 13, dt);
      m.rig.headGroup.rotation.y = THREE.MathUtils.damp(
        m.rig.headGroup.rotation.y,
        m.state === 'SUSPICIOUS' ? Math.sin(this.simTime * 3.5) * 0.25 : 0,
        10,
        dt
      );

      m.alertColorHex = m.baseLanternHex;
      const facingX = Math.cos(m.yaw);
      const facingZ = -Math.sin(m.yaw);
      m.glowAnchor.x = m.x + facingX * 0.65;
      m.glowAnchor.y = m.y + 1.05 - 0.45 * duck;
      m.glowAnchor.z = m.z + facingZ * 0.65;
      m.glowAnchor.color = m.baseLanternHex;
      m.glowAnchor.intensity =
        1.05 + Math.sin(this.simTime * 19 + m.x) * 0.14 + Math.cos(this.simTime * 29) * 0.08;
      m.rig.lanternFlame.scale.set(
        1,
        0.92 + Math.sin(this.simTime * 20 + m.x) * 0.16,
        1
      );
    }

    this.wasHidden = this.isHidden;
    this.prevUnderTableId = activeUnderTable ? activeUnderTable.id : null;
  }

  private updateCaughtSequence(dt: number): void {
    const elapsed = Math.max(0, this.caughtDuration - this.caughtTimer);

    // Ensure lighter flame flickers out smoothly when caught
    this.playerRig.lighterGroup.visible = false;
    this.playerRig.flameMesh.visible = false;
    this.playerRig.flameHalo.visible = false;
    this.playerRig.lighterLight.intensity = THREE.MathUtils.damp(this.playerRig.lighterLight.intensity, 0, 14, dt);
    this.playerRig.torsoGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.x, 0, 14, dt);
    this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.torsoGroup.rotation.y, 0, 14, dt);

    const m = this.grabbingMonster;
    if (!m) {
      // Environmental death (steam / pit fall): crumple and fade cleanly to black
      this.pvy -= 22 * dt;
      this.py += this.pvy * dt * 0.45;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.bodyPivot.rotation.z = THREE.MathUtils.damp(
        this.playerRig.bodyPivot.rotation.z,
        1.25,
        8,
        dt
      );
      this.deathFade = THREE.MathUtils.clamp((elapsed - 0.35) / 0.85, 0, 1);
      return;
    }

    // Face each other during the grab
    const targetMonsterYaw = Math.atan2(-(this.grabStartZ - m.z), this.grabStartX - m.x);
    let mDiff = targetMonsterYaw - m.rig.root.rotation.y;
    while (mDiff > Math.PI) mDiff -= Math.PI * 2;
    while (mDiff < -Math.PI) mDiff += Math.PI * 2;
    m.rig.root.rotation.y += mDiff * Math.min(1, dt * 12);

    const targetPlayerYaw = targetMonsterYaw + Math.PI;
    let pDiff = targetPlayerYaw - this.playerRig.root.rotation.y;
    while (pDiff > Math.PI) pDiff -= Math.PI * 2;
    while (pDiff < -Math.PI) pDiff += Math.PI * 2;
    this.playerRig.root.rotation.y += pDiff * Math.min(1, dt * 12);

    // Steady monster legs planted on floor and pose gripping hand cleanly
    m.rig.leftHip.rotation.z = THREE.MathUtils.damp(m.rig.leftHip.rotation.z, 0.14, 10, dt);
    m.rig.rightHip.rotation.z = THREE.MathUtils.damp(m.rig.rightHip.rotation.z, -0.14, 10, dt);
    m.rig.leftKnee.rotation.z = THREE.MathUtils.damp(m.rig.leftKnee.rotation.z, -0.16, 10, dt);
    m.rig.rightKnee.rotation.z = THREE.MathUtils.damp(m.rig.rightKnee.rotation.z, -0.16, 10, dt);
    m.rig.leftShoulder.rotation.y = THREE.MathUtils.damp(m.rig.leftShoulder.rotation.y, 0, 12, dt);
    m.rig.rightElbow.rotation.z = THREE.MathUtils.damp(m.rig.rightElbow.rotation.z, 0, 12, dt);
    m.rig.torsoPivot.position.y = THREE.MathUtils.damp(m.rig.torsoPivot.position.y, 0, 12, dt);
    m.rig.torsoPivot.scale.y = THREE.MathUtils.damp(m.rig.torsoPivot.scale.y, m.baseScaleY, 12, dt);
    m.alertColorHex = m.baseLanternHex;
    m.glowAnchor.color = m.baseLanternHex;

    if (elapsed < 0.45) {
      // Stage 1: Resident lunges forward and snatches Mote with giant left hand
      const p = THREE.MathUtils.smoothstep(elapsed / 0.45, 0, 1);
      m.rig.torsoPivot.rotation.z = THREE.MathUtils.lerp(0, -0.34, p);
      m.rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(0, 1.12, p);
      m.rig.leftElbow.rotation.z = THREE.MathUtils.damp(m.rig.leftElbow.rotation.z, 0.16, 12, dt);
      m.rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(0, -0.32, p);
      m.rig.headGroup.rotation.z = THREE.MathUtils.lerp(0, -0.2, p);

      m.rig.root.updateMatrixWorld(true);
      this._tmpVecA.set(0.115, -0.65, 0);
      m.rig.leftElbow.localToWorld(this._tmpVecA);

      const pullT = THREE.MathUtils.clamp((p - 0.32) / 0.68, 0, 1);
      this.px = THREE.MathUtils.lerp(this.grabStartX, this._tmpVecA.x, pullT);
      this.py = THREE.MathUtils.lerp(this.grabStartY, this._tmpVecA.y - 0.46, pullT);
      this.pz = THREE.MathUtils.lerp(this.grabStartZ, this._tmpVecA.z, pullT);

      this.playerRig.bodyPivot.scale.y = THREE.MathUtils.damp(this.playerRig.bodyPivot.scale.y, 1, 14, dt);
      this.playerRig.leftShoulder.rotation.z = 1.65 * p;
      this.playerRig.rightShoulder.rotation.z = 1.35 * p;
      this.playerRig.leftElbow.rotation.z = 0.55 * p;
      this.playerRig.rightElbow.rotation.z = 0.55 * p;
      this.playerRig.contactShadow.visible = false;
    } else if (elapsed < 1.35) {
      // Stage 2: Mote is hoisted into the air right in front of the Resident's face, kicking and struggling
      const p = THREE.MathUtils.smoothstep((elapsed - 0.45) / 0.9, 0, 1);
      m.rig.torsoPivot.rotation.z = THREE.MathUtils.lerp(-0.34, 0.08, p);
      m.rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(1.12, 2.02, p);
      m.rig.leftElbow.rotation.z = THREE.MathUtils.damp(m.rig.leftElbow.rotation.z, 0.18, 12, dt);
      m.rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(-0.32, -0.22, p);
      m.rig.headGroup.rotation.z = THREE.MathUtils.lerp(-0.2, -0.34, p);
      m.rig.headGroup.rotation.y = Math.sin(elapsed * 5.2) * 0.14;

      m.rig.root.updateMatrixWorld(true);
      this._tmpVecA.set(0.115, -0.65, 0);
      m.rig.leftElbow.localToWorld(this._tmpVecA);
      this.px = this._tmpVecA.x;
      this.py = this._tmpVecA.y - 0.46;
      this.pz = this._tmpVecA.z;

      const kick = Math.sin(elapsed * 26);
      this.playerRig.leftHip.rotation.z = kick * 0.88;
      this.playerRig.rightHip.rotation.z = -kick * 0.88;
      this.playerRig.leftKnee.rotation.z = -0.45 - Math.max(0, -kick) * 0.7;
      this.playerRig.rightKnee.rotation.z = -0.45 - Math.max(0, kick) * 0.7;
      this.playerRig.leftShoulder.rotation.z = 1.9 + Math.sin(elapsed * 22) * 0.55;
      this.playerRig.rightShoulder.rotation.z = 1.6 - Math.sin(elapsed * 22) * 0.55;
      this.playerRig.leftElbow.rotation.z = 0.75 + Math.cos(elapsed * 22) * 0.35;
      this.playerRig.rightElbow.rotation.z = 0.75 - Math.cos(elapsed * 22) * 0.35;
      this.playerRig.bodyPivot.rotation.z = Math.sin(elapsed * 16) * 0.14;
      this.playerRig.headGroup.rotation.z = Math.sin(elapsed * 19) * 0.16;
    } else {
      // Stage 3: Resident slams / finishes Mote and the entire screen fades to pure black
      if (!this.killImpactPlayed) {
        this.killImpactPlayed = true;
        this.sound.playKillImpact();
        this.sound.playCaught();
      }
      const p = THREE.MathUtils.smoothstep((elapsed - 1.35) / 0.52, 0, 1);
      m.rig.torsoPivot.rotation.z = THREE.MathUtils.lerp(0.08, -0.48, p);
      m.rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(2.02, 0.45, p);
      m.rig.leftElbow.rotation.z = THREE.MathUtils.damp(m.rig.leftElbow.rotation.z, 0.18, 12, dt);
      m.rig.headGroup.rotation.z = THREE.MathUtils.lerp(-0.34, -0.42, p);
      m.rig.headGroup.rotation.y = 0;

      m.rig.root.updateMatrixWorld(true);
      this._tmpVecA.set(0.115, -0.65, 0);
      m.rig.leftElbow.localToWorld(this._tmpVecA);
      this.px = this._tmpVecA.x;
      this.py = Math.max(m.y + 0.12, this._tmpVecA.y - 0.46);
      this.pz = this._tmpVecA.z;

      this.playerRig.bodyPivot.rotation.z = THREE.MathUtils.lerp(0, 1.38, p);
      this.playerRig.leftHip.rotation.z = THREE.MathUtils.damp(this.playerRig.leftHip.rotation.z, 0.15, 10, dt);
      this.playerRig.rightHip.rotation.z = THREE.MathUtils.damp(this.playerRig.rightHip.rotation.z, -0.1, 10, dt);
      this.playerRig.leftShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.leftShoulder.rotation.z, 0.2, 10, dt);
      this.playerRig.rightShoulder.rotation.z = THREE.MathUtils.damp(this.playerRig.rightShoulder.rotation.z, -0.2, 10, dt);

      this.deathFade = THREE.MathUtils.clamp((elapsed - 1.32) / 0.82, 0, 1);
    }

    this.playerRig.root.position.set(this.px, this.py, this.pz);
  }

  private updateCamera(dt: number): void {
    const inGrab = this.phase === 'CAUGHT' && this.grabbingMonster !== null;
    const inBossFight = Boolean(
      this.boss &&
        this.boss.active &&
        !this.boss.defeated &&
        !this.boss.awaitingNextRoom &&
        this.phase === 'PLAYING'
    );
    const desiredLookAhead = inGrab || inBossFight ? 0 : Math.cos(this.yaw) * 0.85;
    this.lookAheadX = THREE.MathUtils.damp(this.lookAheadX, desiredLookAhead, 2.2, dt);

    const bossRoomMinX = this.boss ? 262.0 + this.boss.currentRoom * 22.0 : 0;
    const bossRoomMaxX = bossRoomMinX + 22.0;
    const isBossDropIn = Boolean(inBossFight && this.boss && this.boss.state === 'DROP_IN');
    const isMeltingBoss = Boolean(
      this.boss && this.boss.active && !this.boss.defeated && this.boss.state === 'MELTING'
    );
    const focusX =
      inGrab && this.grabbingMonster
        ? (this.px + this.grabbingMonster.x) * 0.5
        : isMeltingBoss && this.boss
          ? (this.px + this.boss.x) * 0.5
          : isBossDropIn && this.boss
            ? this.px * 0.62 + this.boss.x * 0.38
            : inBossFight && this.boss
              ? THREE.MathUtils.clamp(
                  this.px * 0.52 + this.boss.x * 0.48,
                  bossRoomMinX + 6.5,
                  bossRoomMaxX - 6.5
                )
              : this.px + this.lookAheadX;
    const targetX = THREE.MathUtils.clamp(
      focusX,
      this.world.bounds.minX + 3.5,
      this.world.bounds.maxX - 3.5
    );
    const targetY = inGrab
      ? Math.max(this.py + 0.85, (this.grabbingMonster?.y ?? this.py) + 1.85)
      : isMeltingBoss
        ? 1.95
        : inBossFight
          ? 3.85
          : this.py + (this.isCrouching ? 2.0 : 2.15);

    const anyHunting = this.monsters.some((m) => m.state === 'HUNTING');
    const baseCamZ = inGrab
      ? 5.2
      : isMeltingBoss
        ? 5.35
        : inBossFight
          ? 14.8
          : this.phase === 'CAUGHT'
            ? 7.8
            : anyHunting
              ? 10.2
              : 10.6;
    const targetCamZ =
      baseCamZ + (inBossFight ? 0 : Math.max(0, this.pz) * 0.55 + Math.min(0, this.pz) * 0.18);

    this.camX = THREE.MathUtils.damp(this.camX, targetX, inGrab ? 6.0 : inBossFight ? 3.2 : 4.5, dt);
    this.camY = THREE.MathUtils.damp(this.camY, targetY, inGrab ? 5.5 : inBossFight ? 3.2 : 3.6, dt);
    this.camZ = THREE.MathUtils.damp(this.camZ, targetCamZ, inGrab ? 5.2 : inBossFight ? 3.0 : 3.8, dt);

    const aimX = inGrab ? focusX : inBossFight ? focusX : this.px + this.lookAheadX * 0.35;
    const aimY = inGrab ? targetY - 0.18 : inBossFight ? 2.65 : this.camY - 0.45;
    const aimZ = inGrab
      ? (this.pz + (this.grabbingMonster?.z ?? this.pz)) * 0.5
      : inBossFight
        ? 0.2
        : this.pz * 0.38;

    this.lookX = THREE.MathUtils.damp(this.lookX, aimX, 6.0, dt);
    this.lookY = THREE.MathUtils.damp(this.lookY, aimY, 6.0, dt);
    this.lookZ = THREE.MathUtils.damp(this.lookZ, aimZ, 6.0, dt);

    let shakeX = 0;
    let shakeY = 0;
    if (this.camShake > 0.001) {
      shakeX = (Math.random() - 0.5) * this.camShake * 1.1;
      shakeY = (Math.random() - 0.5) * this.camShake * 0.9;
      this.camShake = Math.max(0, this.camShake - dt * 2.4);
    }

    this.camera.position.set(this.camX + shakeX, this.camY + shakeY, this.camZ);
    this.camera.lookAt(this.lookX + shakeX * 0.4, this.lookY + shakeY * 0.4, this.lookZ);

    if (this.moonMesh) {
      this.moonMesh.position.x = this.camX + 7.5;
    }
    if (this.moonHalo) {
      this.moonHalo.position.x = this.camX + 7.5;
    }
  }

  private updateCutsceneCamera(dt: number): void {
    const cs = this.activeCutscene;
    if (!cs) return;
    if (cs.kind === 'opening') {
      // Shot choreography in the outside courtyard showing the locked iron gates & boy
      let tx = -11.5;
      let ty = 3.2;
      let tz = 11.2;
      let lx = -12.0;
      let ly = 2.0;
      let lz = 0.4;
      if (cs.index <= 1) {
        // Tower overview & entrance clock arch
        tx = -4.0 + Math.sin(this.simTime * 0.25) * 0.6;
        ty = 4.2;
        tz = 13.0;
        lx = -5.5;
        ly = 4.0;
        this.playerRig.root.rotation.y = Math.PI;
      } else if (cs.index <= 4) {
        // Pan across the tall locked outer iron gates to the outside world
        tx = -14.8;
        ty = 2.55;
        tz = 9.4;
        lx = -19.2;
        ly = 2.6;
        this.playerRig.root.rotation.y = Math.PI;
      } else if (cs.index === 5) {
        // Close on boy shaking/looking at the locked bars
        this.px = THREE.MathUtils.damp(this.px, -17.2, 3.0, dt);
        this.playerRig.root.position.set(this.px, this.py, this.pz);
        this.playerRig.root.rotation.y = Math.PI;
        tx = -15.4;
        ty = 1.6;
        tz = 5.2;
        lx = -17.8;
        ly = 1.25;
      } else {
        // Boy turns toward the tower doorway with his lighter glowing
        this.playerRig.root.position.set(this.px, this.py, this.pz);
        this.playerRig.root.rotation.y = THREE.MathUtils.damp(this.playerRig.root.rotation.y, 0, 5.0, dt);
        tx = this.px - 1.2;
        ty = 1.75;
        tz = 6.2;
        lx = this.px + 4.0;
        ly = 1.6;
      }
      this.camX = THREE.MathUtils.damp(this.camX, tx, 2.8, dt);
      this.camY = THREE.MathUtils.damp(this.camY, ty, 2.8, dt);
      this.camZ = THREE.MathUtils.damp(this.camZ, tz, 2.8, dt);
      this.lookX = THREE.MathUtils.damp(this.lookX, lx, 3.2, dt);
      this.lookY = THREE.MathUtils.damp(this.lookY, ly, 3.2, dt);
      this.lookZ = THREE.MathUtils.damp(this.lookZ, lz, 3.2, dt);
      this.camera.position.set(this.camX, this.camY, this.camZ);
      this.camera.lookAt(this.lookX, this.lookY, this.lookZ);
    } else if (cs.kind === 'ending') {
      // Morning light escape cutscene! Sky/fog warm up to pale dawn and exit door swings open
      if (this.skyMatRef) {
        this._tmpColor.setHex(0xa8c8e2);
        this.skyMatRef.color.lerp(this._tmpColor, Math.min(1, dt * 1.4));
      }
      if (this.fogObj) {
        this._tmpColor.setHex(0x88a9c4);
        this.fogObj.color.lerp(this._tmpColor, Math.min(1, dt * 1.2));
        this.fogObj.density = THREE.MathUtils.damp(this.fogObj.density, 0.014, 1.5, dt);
      }
      if (this.exitDoor) {
        this.exitDoor.doorLeaf.rotation.y = THREE.MathUtils.damp(this.exitDoor.doorLeaf.rotation.y, -1.65, 3.5, dt);
      }
      const ex = this.world.exit;
      if (cs.index >= 2) {
        this.px = THREE.MathUtils.damp(this.px, ex.x + 1.2, 1.2, dt);
      }
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = 0;
      const tx = ex.x - 5.2 - cs.index * 0.9;
      const ty = 2.4 + cs.index * 0.35;
      const tz = 8.4 + cs.index * 1.2;
      this.camX = THREE.MathUtils.damp(this.camX, tx, 2.2, dt);
      this.camY = THREE.MathUtils.damp(this.camY, ty, 2.2, dt);
      this.camZ = THREE.MathUtils.damp(this.camZ, tz, 2.2, dt);
      this.camera.position.set(this.camX, this.camY, this.camZ);
      this.camera.lookAt(ex.x + 0.5, 1.8, ex.z);
    }
  }

  private computePromptText(): string | null {
    if (this.currentChapterIndex === 0 && this.px < -16.8) {
      return 'Locked from the outside. My friends left me here.';
    }
    if (this.activeChandelier) {
      return 'A / D Swing · Space Launch · C Drop';
    }
    if (
      this.boss &&
      this.boss.active &&
      !this.boss.defeated &&
      this.boss.state === 'TIRED'
    ) {
      const headPos = new THREE.Vector3();
      this.boss.rig.headGroup.getWorldPosition(headPos);
      if (
        Math.hypot(this.px - headPos.x, this.pz - headPos.z) < 3.6 ||
        Math.hypot(this.px - this.boss.x, this.pz - this.boss.z) < 4.5
      ) {
        return `Press E — burn his wooden face (${this.boss.melts + 1}/10)`;
      }
    }
    for (const bz of this.braziers) {
      if (!bz.lit && Math.hypot(this.px - bz.x, this.py - bz.y, this.pz - bz.z) < 1.9) {
        return this.lighterOn
          ? `Press E to ignite ${bz.label}`
          : `Press F to ignite Lighter, then E on ${bz.label}`;
      }
    }
    for (const br of this.briars) {
      if (!br.burned && !br.burning && Math.abs(this.px - br.x) < 1.9 && Math.abs(this.py - br.y) < 2.2) {
        return this.lighterOn
          ? 'Press E to burn away Thorny Briars'
          : 'Press F to ignite Lighter, then E to burn Briars';
      }
    }
    for (const pv of this.pipeValves) {
      if (
        !this.isPuzzleSolved(pv.puzzleId) &&
        Math.hypot(this.px - pv.x, this.py - pv.y, this.pz - pv.z) < 1.8
      ) {
        return `Press E to turn ${pv.label} (Turn all 3 bulbs green)`;
      }
    }
    for (const cb of this.chimeBells) {
      if (
        !this.isPuzzleSolved(cb.puzzleId) &&
        Math.hypot(this.px - cb.x, this.py - cb.y, this.pz - cb.z) < 1.95
      ) {
        const romans = ['I', 'II', 'III', 'IV', 'V'];
        const seq = (this.world.chimeSequences?.[cb.puzzleId] ?? []).map(
          (idx) => romans[idx - 1] ?? String(idx)
        );
        const step = this.chimeProgress[cb.puzzleId] ?? 0;
        const thisBell = romans[cb.bellIndex - 1] ?? String(cb.bellIndex);
        return `Press E to strike Bell ${thisBell} (Order: ${seq.join(' → ')} · ${step}/${seq.length})`;
      }
    }
    for (const mb of this.mirrorBusts) {
      if (
        !this.isPuzzleSolved(mb.puzzleId) &&
        Math.hypot(this.px - mb.x, this.py - mb.y, this.pz - mb.z) < 1.8
      ) {
        return `Press E to rotate ${mb.label} toward East (green ring when aligned)`;
      }
    }
    if (this.carriedFuseId) {
      for (const fs of this.fuseSockets) {
        if (!fs.filledCoreId && Math.hypot(this.px - fs.x, this.py - fs.y, this.pz - fs.z) < 1.9) {
          const group = this.fuseSockets.filter((s) => s.puzzleId === fs.puzzleId);
          const filledCount = group.filter((s) => s.filledCoreId !== null).length;
        return `E · Insert into ${fs.label} (${filledCount}/${group.length})`;
        }
      }
      for (const fc of this.fuseCores) {
        if (
          fc.status === 'world' &&
          Math.hypot(this.px - fc.homeX, this.py - fc.homeY, this.pz - fc.homeZ) < 1.85
        ) {
          return 'Already carrying a fuse. Put it in a socket first.';
        }
      }
    } else {
      for (const fc of this.fuseCores) {
        if (
          fc.status === 'world' &&
          Math.hypot(this.px - fc.homeX, this.py - fc.homeY, this.pz - fc.homeZ) < 1.85
        ) {
          return `E · Pick up ${fc.label}`;
        }
      }
      for (const fs of this.fuseSockets) {
        if (!fs.filledCoreId && Math.hypot(this.px - fs.x, this.py - fs.y, this.pz - fs.z) < 1.9) {
          return `${fs.label} is empty. Find a fuse core.`;
        }
      }
    }
    for (const lv of this.levers) {
      if (
        (!lv.activated || lv.toggleGroup) &&
        Math.hypot(this.px - lv.x, this.py - lv.y, this.pz - lv.z) < 1.7
      ) {
        if (lv.toggleGroup) {
          return `Press E to ${lv.activated ? 'disengage' : 'switch'} ${lv.label}`;
        }
        return lv.timedDuration
          ? `Press E to pull ${lv.label} (${Math.round(lv.timedDuration)}s timer)`
          : `Press E to pull ${lv.label}`;
      }
    }
    for (const g of this.gates) {
      if (g.curY < g.yClosed + 0.8 && Math.abs(this.px - g.x) < 2.25) {
        const reqKey = g.requiresKeyId ? this.keys.find((k) => k.id === g.requiresKeyId) : undefined;
        const missingKey = g.requiresKeyId && !reqKey?.collected;
        const needsTurnKey = g.requiresKeyId && reqKey?.collected && !g.unlockedByKey;
        const missingPuzzle = Boolean(g.requiresPuzzleId && !this.isPuzzleSolved(g.requiresPuzzleId));
        const missingLever = g.requiredLevers.some((id) => !this.levers.find((l) => l.id === id)?.activated);
        const plateStates = g.requiresPlateIds.map((id) =>
          Boolean(this.plates.find((p) => p.id === id)?.pressed)
        );
        const isInverted =
          g.invertPlate !==
          Boolean(
            g.invertedByLeverId &&
              this.levers.find((l) => l.id === g.invertedByLeverId)?.activated
          );
        const plateOk =
          g.requiresPlateIds.length === 0
            ? true
            : isInverted
              ? plateStates.every((s) => !s)
              : plateStates.every(Boolean);
        if (needsTurnKey) return `E · Unlock with ${reqKey.label}`;
        if (missingKey) return `Locked. Find the ${reqKey?.label ?? 'Brass Key'}.`;
        if (missingPuzzle) return 'Sealed. Finish the room switch to open it.';
        if (!plateOk) {
          if (isInverted) return 'Take the crate off the brass plate';
          if (g.requiresPlateIds.length > 1) return 'Press down both brass plates';
          return 'Push a crate onto the brass plate';
        }
        if (missingLever) return 'Pull the lever to lift this gate';
      }
    }
    const ex = this.world.exit;
    if (Math.hypot(this.px - ex.x, this.py - ex.y, this.pz - ex.z) < 2.2) {
      const gateReady =
        !ex.requiresGateId ||
        (this.gates.find((g) => g.id === ex.requiresGateId)?.curY ?? 0) > 1.2;
      const keyReady =
        !ex.requiresKeyId || Boolean(this.keys.find((k) => k.id === ex.requiresKeyId)?.collected);
      if (!gateReady || !keyReady) return 'Locked. Open the last gate first.';
      return this.currentChapterIndex < CHAPTERS.length - 1
        ? `E · Go to ${CHAPTERS[this.currentChapterIndex + 1].chapterTitle}`
        : 'E · Open the hatch';
    }
    for (const c of this.crates) {
      if (
        Math.hypot(this.px - c.x, this.pz - c.z) < c.size * 1.05 &&
        Math.abs(this.py - c.y) < 0.7
      ) {
        return 'Walk into or hold E to push/pull crate';
      }
    }
    const underHide = this.world.hideaways.find((h) => {
      const hz = h.z ?? -0.35;
      const hd = h.d ?? 2.6;
      return (
        Math.abs(this.px - h.x) <= h.w * 0.48 &&
        Math.abs(this.pz - hz) <= hd * 0.48 &&
        Math.abs(this.py - h.y) < 0.8
      );
    });
    if (underHide && !this.isCrouching) {
      return 'Hold C to crouch beneath cover';
    }
    return null;
  }

  private saveCurrentProgress(): void {
    const snap = this.checkpointSnapshot;
    this.progress.chapterIndex = this.currentChapterIndex;
    this.progress.checkpointId = snap?.checkpointId ?? this.activeCheckpointId;
    if (this.progress.checkpointId) {
      const cpSet = new Set<string>(this.progress.unlockedCheckpointIds ?? []);
      cpSet.add(this.progress.checkpointId);
      this.progress.unlockedCheckpointIds = Array.from(cpSet);
    }
    this.progress.collectedKeys = snap
      ? [...snap.collectedKeys]
      : this.keys.filter((k) => k.collected).map((k) => k.id);
    this.progress.activatedLevers = snap
      ? [...snap.activatedLevers]
      : this.levers.filter((l) => l.activated && !l.timedDuration).map((l) => l.id);
    this.progress.unlockedGates = snap
      ? [...snap.unlockedGates]
      : this.gates.filter((g) => g.unlockedByKey && g.requiresKeyId).map((g) => g.id);
    this.progress.solvedPuzzles = snap
      ? [...snap.solvedPuzzles]
      : Array.from(this.solvedPuzzles);
    this.progress.burnedBriars = snap
      ? [...snap.burnedBriars]
      : this.briars.filter((b) => b.burned).map((b) => b.id);
    this.progress.filledSockets = snap
      ? [...snap.filledSockets]
      : this.fuseSockets
          .filter((s) => s.filledCoreId !== null)
          .map((s) => ({ socketId: s.id, coreId: s.filledCoreId! }));
    this.progress.elapsedSeconds = Math.floor(this.elapsedSeconds);
    this.progress.totalDeaths = this.deaths;
    saveProgress(this.progress);
  }

  private triggerCaught(_reason: string, monster?: RuntimeMonster): void {
    if (this.phase === 'CAUGHT') return;
    this.deaths++;
    this.progress.totalDeaths = this.deaths;
    this.progress.elapsedSeconds = Math.floor(this.elapsedSeconds);
    saveProgress(this.progress);
    this.deathFade = 0;
    this.killImpactPlayed = false;
    this.isClimbing = false;
    this.isMantling = false;
    this.isCrouching = false;

    if (monster) {
      this.grabbingMonster = monster;
      this.grabStartX = this.px;
      this.grabStartY = this.py;
      this.grabStartZ = this.pz;
      this.lighterOn = false;
      this.caughtDuration = 2.45;
      this.caughtTimer = 2.45;
      this.sound.playGrab();
      if (!monster.hasYelledThisChase) {
        monster.hasYelledThisChase = true;
        this.sound.playMonsterYell(monster.variant);
      }
    } else {
      this.grabbingMonster = null;
      this.caughtDuration = 1.45;
      this.caughtTimer = 1.45;
      this.sound.playCaught();
    }

    this.setPhase('CAUGHT');
  }

  private hideStageMonstersForBoss(): void {
    this.monsters.forEach((m) => {
      m.rig.root.visible = false;
      m.state = 'PATROL';
      m.actionState = 'NONE';
      m.glowAnchor.active = false;
      m.glowAnchor.intensity = 0;
    });
  }

  private spawnBossShatterBurst(cx: number, cy: number, cz: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const mesh = createPropShardMesh(i % 2 === 0 ? 'ceramic' : 'glass', this.mats);
      const sx = cx + (Math.random() - 0.5) * 1.4;
      const sy = cy + Math.random() * 1.8;
      const sz = cz + (Math.random() - 0.5) * 1.2;
      mesh.position.set(sx, sy, sz);
      const scale = 0.8 + Math.random() * 1.3;
      mesh.scale.setScalar(scale);
      this.levelGroup.add(mesh);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 5.8;
      this.propShards.push({
        x: sx,
        y: sy,
        z: sz,
        vx: Math.cos(angle) * spd,
        vy: 3.2 + Math.random() * 6.0,
        vz: Math.sin(angle) * spd * 0.7,
        rx: (Math.random() - 0.5) * 12,
        ry: (Math.random() - 0.5) * 12,
        rz: (Math.random() - 0.5) * 12,
        age: 0,
        mesh,
      });
    }
  }

  private getBossGateOpenState(gateId: string): boolean | null {
    const b = this.boss;
    if (!b) return null;
    if (gateId === 'gate_boss_entry') {
      // Open until combat starts inside Room I, then slams shut behind the player!
      return !b.active || b.defeated;
    }
    if (gateId === 'gate_boss_exit') {
      return b.defeated;
    }
    if (gateId.startsWith('gate_boss_r')) {
      const num = parseInt(gateId.slice('gate_boss_r'.length), 10);
      if (!Number.isNaN(num)) {
        if (b.defeated) return true;
        // Only open the east door of the room we just cleared so the player runs into the next room!
        // As soon as they cross in, BOTH gates lock shut!
        return b.awaitingNextRoom && num === b.melts;
      }
    }
    return null;
  }

  private applyBossMeltVisuals(b: NonNullable<typeof this.boss>): void {
    const r = b.rig;
    const m = Math.max(0, Math.min(1, b.melts / b.maxHp));

    // Wooden clock face stays solid (no wax sagging or drips) — instead it chars black and burns on fire!
    r.headGroup.scale.set(1, 1, 1);
    r.headGroup.rotation.x = 0;
    r.headGroup.rotation.z = 0;
    r.spireMain.rotation.z = 0;
    r.spireMain.position.y = 1.02;
    r.spireL.rotation.x = -0.3;
    r.spireR.rotation.x = 0.3;
    r.faceDrips.forEach((drip) => {
      drip.visible = false;
    });

    // Wood chars darker from warm carved oak to scorched blackened charcoal with each burn
    const woodCharColors = [
      0xc89d72,
      0xb28258,
      0x996942,
      0x7f5130,
      0x663d23,
      0x502d1a,
      0x3d2113,
      0x2f180e,
      0x23120b,
      0x180d08,
    ];
    r.clockFaceMat.color.setHex(
      woodCharColors[Math.min(woodCharColors.length - 1, Math.floor(b.melts))]
    );

    // Glowing ember heat climbs across the charred woodgrain as the fire grows
    const emberColors = [
      0x3a1c08,
      0x9e3c0e,
      0xc9480f,
      0xe65210,
      0xf55812,
      0xff5c14,
      0xff4f10,
      0xff420c,
      0xff3608,
      0xff2a06,
    ];
    const colHex = emberColors[Math.min(emberColors.length - 1, Math.floor(b.melts))];
    r.clockFaceMat.emissive.setHex(colHex);
    r.clockFaceMat.emissiveIntensity = b.melts === 0 ? 0.14 : 0.42 + m * 1.35;

    // Keep his wooden face visibly burning on fire after the first burn!
    r.meltFlame.visible = b.melts > 0;
    r.meltFlame.rotation.set(0, 0, 0);
    if (b.melts > 0) {
      const fScale = 0.56 + m * 0.68;
      r.meltFlame.scale.setScalar(fScale);
    }
  }

  private meltBossFace(): void {
    const b = this.boss;
    if (!b || b.defeated || b.state !== 'TIRED') return;
    b.melts = Math.min(b.maxHp, b.melts + 1);
    b.hp = Math.max(0, b.maxHp - b.melts);
    b.state = 'MELTING';
    b.meltTimer = 2.35;
    b.meltSparkTimer = 0.06;
    b.hitFlashTimer = 2.35;
    b.shockwaveActive = false;
    b.secondaryActive = false;
    b.secondaryDelay = 0;
    b.thirdWaveDelay = 0;
    b.comboMode = 'none';
    b.rig.sweepBeam.visible = false;
    b.rig.sweepBeamMat.opacity = 0;
    b.rig.meltFlame.visible = true;
    b.burnJetGroup.visible = true;
    b.gearProjectiles.forEach((gp) => {
      gp.active = false;
      gp.mesh.visible = false;
    });
    b.strikeZones.forEach((sz) => {
      sz.active = false;
      sz.detonated = false;
      sz.group.visible = false;
    });
    (b.rig.telegraphHalo.material as THREE.MeshBasicMaterial).opacity = 0;
    (b.rig.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = 0;
    (b.rig.secondaryRing.material as THREE.MeshBasicMaterial).opacity = 0;
    this.hitStopTimer = 0.1;
    this.camShake = 0.72;
    this.applyBossMeltVisuals(b);
    this.sound.playFireWhoosh();
    this.sound.playChime(Math.min(4, 1 + Math.floor(b.melts / 3)), false);
  }

  private spawnGearBarrage(b: NonNullable<typeof this.boss>, count: number, speed: number): void {
    let spawned = 0;
    for (let i = 0; i < b.gearProjectiles.length && spawned < count; i++) {
      const gp = b.gearProjectiles[i];
      gp.active = true;
      gp.x = b.x + b.facing * (1.2 + spawned * 2.2);
      gp.y = 0.62 + spawned * 0.4;
      gp.z = this.pz;
      gp.vx = b.facing * (speed + spawned * 0.9);
      gp.vy = 2.8 + spawned * 1.4;
      gp.mesh.position.set(gp.x, gp.y, gp.z);
      gp.mesh.visible = true;
      spawned++;
    }
    this.sound.playLand(14);
  }

  private spawnTimeBolts(
    b: NonNullable<typeof this.boss>,
    count: number,
    roomMinX: number,
    roomMaxX: number
  ): void {
    const offsets =
      count === 1
        ? [0]
        : count === 2
          ? [-2.4, 2.4]
          : count === 3
            ? [-4.2, 0, 4.2]
            : count === 4
              ? [-5.2, -1.8, 1.8, 5.2]
              : [-6.4, -3.2, 0, 3.2, 6.4];
    b.strikeZones.forEach((sz, idx) => {
      if (idx >= count) {
        sz.active = false;
        sz.group.visible = false;
        return;
      }
      sz.active = true;
      sz.detonated = false;
      sz.timer = 0;
      sz.maxTimer = Math.max(0.58, 0.88 - b.melts * 0.03) + idx * 0.1;
      sz.x = THREE.MathUtils.clamp(this.px + offsets[idx], roomMinX + 1.5, roomMaxX - 1.5);
      sz.z = this.pz;
    });
    this.sound.playChime(4, true);
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b) return;
    const r = b.rig;
    const melts = b.melts; // 0..10
    const speedMult = 1 + melts * 0.18;
    const roomMinX = 262.0 + b.currentRoom * 22.0;
    const roomMaxX = roomMinX + 22.0;

    // Animate unique per-room pendulums & gears
    for (const theme of this.bossRoomThemes) {
      theme.pendulums.forEach((p, idx) => {
        p.rotation.z = Math.sin(this.simTime * (1.8 + idx * 0.35) + idx) * 0.42;
      });
      theme.gears.forEach((g, idx) => {
        g.rotation.z += dt * (idx % 2 === 0 ? 0.8 : -0.95);
      });
    }

    // Physics for detached melted head rolling away across the floor after Melt 10
    if (b.detachedHead && b.detachedHead.active) {
      const dh = b.detachedHead;
      dh.vy -= 18.5 * dt;
      dh.x += dh.vx * dt;
      dh.y += dh.vy * dt;
      dh.z += dh.vz * dt;
      if (dh.y <= 0.56) {
        dh.y = 0.56;
        if (Math.abs(dh.vy) > 1.0) {
          dh.vy = -dh.vy * 0.38;
          dh.vx *= 0.72;
          dh.vz *= 0.65;
          this.sound.playLand(10);
          this.spawnBossShatterBurst(dh.x, 0.45, dh.z, 4);
        } else {
          dh.vy = 0;
          dh.vx *= Math.pow(0.28, dt);
          dh.vz *= Math.pow(0.25, dt);
        }
      }
      dh.rx += dh.vz * dt * 1.4;
      dh.rz -= dh.vx * dt * 1.4;
      dh.group.position.set(dh.x, dh.y, dh.z);
      dh.group.rotation.x += dh.rx * dt;
      dh.group.rotation.z += dh.rz * dt;
    }

    // Update bouncing brass gear projectiles (Room VI, IX, X)
    b.gearProjectiles.forEach((gp) => {
      if (!gp.active) return;
      gp.vy -= 16.0 * dt;
      gp.x += gp.vx * dt;
      gp.y += gp.vy * dt;
      if (gp.y < 0.56) {
        gp.y = 0.56;
        gp.vy = 6.5;
        this.sound.playLand(7);
      }
      gp.mesh.position.set(gp.x, gp.y, gp.z);
      gp.mesh.rotation.z -= Math.sign(gp.vx) * dt * 9.5;
      if (
        Math.abs(this.px - gp.x) < 0.72 &&
        Math.abs(this.pz - gp.z) < 0.95 &&
        this.py < gp.y + 0.45 &&
        this.py + 0.95 > gp.y - 0.52
      ) {
        this.triggerCaught('Crushed by a bouncing clockwork gear');
        return;
      }
      if (gp.x < roomMinX + 0.4 || gp.x > roomMaxX - 0.4) {
        gp.active = false;
        gp.mesh.visible = false;
      }
    });

    // Constant ornate clockwork animation & persistent burning wood face flames
    if (!b.defeated) {
      r.hourHand.rotation.x -= dt * 0.55 * speedMult;
      r.minuteHand.rotation.x -= dt * 2.5 * speedMult;
      r.shoulderGearL.rotation.z += dt * 1.65 * speedMult;
      r.shoulderGearR.rotation.z -= dt * 1.65 * speedMult;
      if (b.melts > 0 && b.state !== 'MELTING') {
        const m = Math.min(1, b.melts / b.maxHp);
        const fBase = 0.56 + m * 0.68;
        r.meltFlame.visible = true;
        r.meltFlame.scale.set(
          fBase * (0.94 + Math.sin(this.simTime * 19) * 0.08),
          fBase * (1.0 + Math.sin(this.simTime * 27) * 0.16),
          fBase * (0.94 + Math.cos(this.simTime * 21) * 0.08)
        );
      }
    }

    if (b.defeated) {
      this.hideStageMonstersForBoss();
      b.burnJetGroup.visible = false;
      if (b.defeatTimer > 0) {
        b.defeatTimer = Math.max(0, b.defeatTimer - dt);
        const prog = 1 - b.defeatTimer / 2.8;
        r.torsoPivot.rotation.z = THREE.MathUtils.damp(r.torsoPivot.rotation.z, 1.5, 6, dt);
        r.torsoPivot.position.y = Math.max(0.32, r.torsoPivot.position.y - dt * 0.4);
        r.neckGlow.scale.setScalar(0.9 + Math.sin(this.simTime * 22) * 0.14);
        if (!b.burstDone && prog > 0.35) {
          b.burstDone = true;
          this.camShake = 1.1;
          this.spawnBossShatterBurst(b.x, b.y + 1.1, b.z, 22);
          this.sound.playLand(20);
        }
      }
      return;
    }

    if (b.state === 'MELTING') {
      b.meltTimer -= dt;
      b.meltSparkTimer -= dt;
      const burnProg = THREE.MathUtils.clamp(1 - b.meltTimer / 2.35, 0, 1);
      // Boss thrashes wildly flat on his back as the wooden dial catches fire & blisters black!
      r.meltFlame.visible = true;
      r.meltFlame.rotation.set(0, Math.sin(this.simTime * 28) * 0.28, Math.cos(this.simTime * 34) * 0.16);
      const flameBoost = 1.05 + burnProg * 0.55 + Math.sin(this.simTime * 46) * 0.26;
      r.meltFlame.scale.set(flameBoost * 1.15, flameBoost * 1.35, flameBoost * 1.15);
      r.torsoPivot.rotation.z = 1.48 + Math.sin(this.simTime * 48) * (0.09 + burnProg * 0.04);
      r.torsoPivot.position.y = 0.34 + Math.abs(Math.sin(this.simTime * 38)) * 0.07;
      r.headGroup.rotation.x = Math.sin(this.simTime * 44) * 0.22;
      r.headGroup.rotation.z = Math.cos(this.simTime * 39) * 0.14;
      r.rightShoulder.rotation.z = 0.85 + Math.sin(this.simTime * 36) * 0.45;
      r.leftShoulder.rotation.z = 0.72 - Math.sin(this.simTime * 33) * 0.45;
      r.leftLeg.rotation.z = -1.05 + Math.sin(this.simTime * 38) * 0.22;
      r.rightLeg.rotation.z = -0.95 - Math.cos(this.simTime * 36) * 0.22;
      r.clockFaceMat.emissive.setHex(burnProg > 0.72 ? 0xff3b08 : 0xffdf6b);
      r.clockFaceMat.emissiveIntensity = 2.8 + Math.sin(this.simTime * 50) * 0.6;
      this.camShake = Math.max(this.camShake, 0.28 + burnProg * 0.36);
      if (b.meltSparkTimer <= 0) {
        b.meltSparkTimer = burnProg > 0.8 ? 0.05 : 0.085;
        const hp = new THREE.Vector3();
        r.headGroup.getWorldPosition(hp);
        this.spawnBossShatterBurst(hp.x, hp.y + 0.2, hp.z, burnProg > 0.8 ? 10 : 6);
        this.sound.playFireWhoosh();
      }
      if (b.meltTimer <= 0) {
        r.meltFlame.visible = b.melts > 0;
        b.burnJetGroup.visible = false;
        this.playerRig.lighterLight.distance = 8.5;
        const hp = new THREE.Vector3();
        r.headGroup.getWorldPosition(hp);
        this.spawnBossShatterBurst(hp.x, hp.y + 0.25, hp.z, 18);
        this.camShake = 0.95;
        this.applyBossMeltVisuals(b);
        if (b.melts >= b.maxHp) {
          // FINAL BURN 10: Detach his burning charred wooden head so it launches off and rolls across the floor!
          b.defeated = true;
          b.state = 'DEFEATED';
          b.defeatTimer = 2.8;
          this.hitStopTimer = 0.24;
          this.camShake = 1.5;
          const worldHeadPos = new THREE.Vector3();
          r.headGroup.getWorldPosition(worldHeadPos);
          const detachedClone = r.headGroup.clone(true);
          detachedClone.position.copy(worldHeadPos);
          this.levelGroup.add(detachedClone);
          r.headGroup.visible = false;
          r.neckGlow.visible = true;
          b.detachedHead = {
            group: detachedClone,
            active: true,
            x: worldHeadPos.x,
            y: worldHeadPos.y,
            z: worldHeadPos.z,
            vx: -b.facing * 5.2,
            vy: 6.4,
            vz: 0.75,
            rx: 3.4,
            rz: 6.2,
          };
          this.solvedPuzzles.add(b.def.puzzleId);
          this.checkpointNotice = 'His burning head tore loose. Run.';
          this.checkpointNoticeTimer = 5.0;
          this.sound.playChime(4, false);
          this.spawnBossShatterBurst(worldHeadPos.x, worldHeadPos.y, worldHeadPos.z, 26);
          this.checkpointSnapshot = this.captureCheckpointSnapshot();
          this.saveCurrentProgress();
        } else {
          // Unlock ONLY the current room's east gate so player walks to the next room!
          this.solvedPuzzles.add(`boss_room_${b.melts}`);
          b.awaitingNextRoom = true;
          b.state = 'STUNNED';
          b.stateTimer = 999;
          this.checkpointNotice = `Burned (${b.melts}/10). The east gate opened — walk through.`;
          this.checkpointNoticeTimer = 4.2;
          this.saveCurrentProgress();
        }
      }
      return;
    }

    if (b.hitFlashTimer > 0) {
      b.hitFlashTimer = Math.max(0, b.hitFlashTimer - dt);
      r.clockFaceMat.emissive.setHex(0xff4228);
      r.clockFaceMat.emissiveIntensity = 2.3;
    } else if (
      b.state === 'WINDUP' ||
      b.state === 'SWEEP_WINDUP' ||
      b.state === 'STRIKE_CAST' ||
      b.state === 'LUNGE_WINDUP'
    ) {
      r.clockFaceMat.emissive.setHex(0xe82d1f);
      r.clockFaceMat.emissiveIntensity = 1.75 + Math.sin(this.simTime * 22) * 0.35;
    } else if (b.state === 'TIRED') {
      r.clockFaceMat.emissive.setHex(0xffe07c);
      r.clockFaceMat.emissiveIntensity = 1.2 + Math.sin(this.simTime * 8) * 0.35;
    } else if (b.state === 'STUNNED') {
      r.clockFaceMat.emissive.setHex(0x8a3a18);
      r.clockFaceMat.emissiveIntensity = 0.7;
    } else {
      this.applyBossMeltVisuals(b);
    }

    if (!b.active) {
      r.torsoPivot.position.y = 1.35 + Math.sin(this.simTime * 1.6) * 0.05;
      // Trigger after player steps fully past gate_boss_entry (262.0) so it slams shut behind them!
      if (this.px >= 264.2) {
        b.active = true;
        b.state = 'STALK';
        b.stateTimer = 0;
        b.maxEnergy = 8.8;
        b.energy = b.maxEnergy;
        b.attackCooldown = 0.72;
        this.hideStageMonstersForBoss();
        this.camShake = 0.7;
        this.sound.playGateMechanism();
        this.sound.playChime(1, true);
        this.checkpointNotice = 'Don’t stop moving. Wait for him to drop.';
        this.checkpointNoticeTimer = 3.6;
      }
      return;
    }

    // Ensure final stage monsters remain hidden throughout the entire fight
    this.hideStageMonstersForBoss();

    // Waiting for player to walk cleanly into the next room; once well inside, lock gates & drop boss from the sky
    if (b.awaitingNextRoom) {
      r.torsoPivot.rotation.z = 1.48;
      r.torsoPivot.position.y = 0.34;
      r.leftLeg.rotation.z = -1.1;
      r.rightLeg.rotation.z = -1.0;
      const nextRoomStart = 262.0 + b.melts * 22.0;
      if (this.px >= nextRoomStart + 3.4) {
        b.currentRoom = b.melts;
        b.awaitingNextRoom = false;
        b.lastAttackKind = -1; // Open each room with its newly added move
        b.comboMode = 'none';
        const nextMinX = 262.0 + b.currentRoom * 22.0;
        const nextMaxX = nextMinX + 22.0;
        if (this.bossClockSetpiece) {
          this.bossClockSetpiece.group.position.x = nextMinX + 11.0;
        }
        // Start him high up in the sky so he falls crashing down into the room!
        b.x = Math.min(nextMaxX - 4.2, Math.max(nextMinX + 7.2, this.px + 6.8));
        b.y = 14.5;
        b.vy = -3.5;
        b.facing = -1;
        b.state = 'DROP_IN';
        b.maxEnergy = Math.max(8.5, 10.6 - b.melts * 0.14);
        b.energy = b.maxEnergy;
        b.attackCooldown = Math.max(0.38, 0.85 - b.melts * 0.05);
        r.root.position.set(b.x, b.y, b.z);
        r.torsoPivot.position.y = 1.35;
        r.torsoPivot.rotation.z = 0;
        r.leftLeg.rotation.z = 0;
        r.rightLeg.rotation.z = 0;
        b.dropWarningRing.position.set(b.x, 0.08, b.z);
        b.dropWarningRing.visible = true;
        b.dropWarningMat.opacity = 0.7;
        this.applyBossMeltVisuals(b);
        this.sound.playGateMechanism();
        this.sound.playChime(Math.min(4, 1 + Math.floor(b.melts / 2)), true);
        const roomMsgs = [
          'It followed you in.',
          'Listen to the ceiling.',
          'The floor won’t stay still.',
          'It’s faster now.',
          'Something is grinding above you.',
          'It isn’t stopping.',
          'Every bell is ringing at once.',
          'There’s nowhere left to hide.',
          'Finish it.',
        ];
        this.checkpointNotice = roomMsgs[Math.min(roomMsgs.length - 1, b.currentRoom - 1)];
        this.checkpointNoticeTimer = 3.2;
      }
      return;
    }

    // Sky-drop crash landing animation when entering each new room!
    if (b.state === 'DROP_IN') {
      b.vy -= 36.0 * dt;
      b.y += b.vy * dt;
      r.root.position.set(b.x, Math.max(0, b.y), b.z);
      r.torsoPivot.rotation.z = 0.16;
      r.rightShoulder.rotation.z = 1.65;
      r.leftShoulder.rotation.z = 1.35;
      b.dropWarningMat.opacity = 0.45 + Math.sin(this.simTime * 28) * 0.3;
      const shrink = THREE.MathUtils.clamp(0.4 + (1 - Math.max(0, b.y) / 14.5) * 0.9, 0.4, 1.3);
      b.dropWarningRing.scale.setScalar(shrink);
      if (b.y <= 0) {
        b.y = 0;
        b.vy = 0;
        b.dropWarningRing.visible = false;
        b.dropWarningMat.opacity = 0;
        b.state = 'STALK';
        b.attackCooldown = 0.55;
        b.shockwaveActive = true;
        b.shockwaveRadius = 1.15;
        this.camShake = 1.2;
        this.spawnBossShatterBurst(b.x, 0.85, b.z, 16);
        this.sound.playLand(22);
        this.sound.playChime(3, true);
        if (Math.abs(this.px - b.x) < 2.2 && this.py < 1.05) {
          this.triggerCaught('Crushed from above');
          return;
        }
      }
      return;
    }

    const dx = this.px - b.x;
    const dist = Math.abs(dx);
    b.attackCooldown = Math.max(0, b.attackCooldown - dt);

    // Primary expanding ground shockwave ring (jump over!)
    if (b.shockwaveActive) {
      b.shockwaveRadius += dt * (9.2 + melts * 0.72);
      r.shockwaveRing.scale.setScalar(b.shockwaveRadius);
      const swMat = r.shockwaveRing.material as THREE.MeshBasicMaterial;
      swMat.opacity = Math.max(0, 0.9 * (1 - b.shockwaveRadius / 16));
      const pDist = Math.abs(this.px - b.x);
      if (
        this.py < 0.68 &&
        Math.abs(pDist - b.shockwaveRadius) < 0.58 &&
        this.px >= roomMinX - 1.5 &&
        this.px <= roomMaxX + 1.5
      ) {
        this.triggerCaught('Hit by the shockwave');
        return;
      }
      if (b.shockwaveRadius >= 16) {
        b.shockwaveActive = false;
        swMat.opacity = 0;
      }
    }

    // Delayed second crimson shockwave ring
    if (b.secondaryDelay > 0) {
      b.secondaryDelay = Math.max(0, b.secondaryDelay - dt);
      if (b.secondaryDelay === 0) {
        b.secondaryActive = true;
        b.secondaryRadius = 1.0;
        this.camShake = Math.max(this.camShake, 0.5);
        this.sound.playChime(2, true);
        if (b.comboMode === 'quake_bolts' || b.comboMode === 'frenzy') {
          b.thirdWaveDelay = 0.34;
        }
      }
    }
    if (b.thirdWaveDelay > 0) {
      b.thirdWaveDelay = Math.max(0, b.thirdWaveDelay - dt);
      if (b.thirdWaveDelay === 0) {
        b.shockwaveActive = true;
        b.shockwaveRadius = 1.0;
        this.camShake = Math.max(this.camShake, 0.56);
        this.sound.playChime(3, true);
      }
    }
    if (b.secondaryActive) {
      b.secondaryRadius += dt * (10.4 + melts * 0.72);
      r.secondaryRing.scale.setScalar(b.secondaryRadius);
      const sMat = r.secondaryRing.material as THREE.MeshBasicMaterial;
      sMat.opacity = Math.max(0, 0.86 * (1 - b.secondaryRadius / 16));
      const pDist = Math.abs(this.px - b.x);
      if (
        this.py < 0.68 &&
        Math.abs(pDist - b.secondaryRadius) < 0.58 &&
        this.px >= roomMinX - 1.5 &&
        this.px <= roomMaxX + 1.5
      ) {
        this.triggerCaught('Hit by the second wave');
        return;
      }
      if (b.secondaryRadius >= 16) {
        b.secondaryActive = false;
        sMat.opacity = 0;
      }
    }

    // Update falling Midnight Time-Strike target zones
    b.strikeZones.forEach((sz) => {
      if (!sz.active) return;
      sz.timer += dt;
      if (!sz.detonated) {
        const p = Math.min(1, sz.timer / sz.maxTimer);
        sz.group.visible = true;
        sz.group.position.set(sz.x, 0, sz.z);
        sz.outerMat.opacity = 0.45 + Math.sin(this.simTime * 26) * 0.25;
        sz.innerMat.opacity = 0.16 + p * 0.48;
        sz.innerFill.scale.setScalar(0.15 + p * 0.85);
        sz.beamMat.opacity = 0;
        if (sz.timer >= sz.maxTimer) {
          sz.detonated = true;
          sz.timer = 0;
          this.camShake = Math.max(this.camShake, 0.56);
          this.sound.playLand(16);
          this.sound.playChime(4, true);
        }
      } else {
        const bp = sz.timer / 0.45;
        sz.beamMat.opacity = Math.max(0, 0.92 * (1 - bp));
        sz.beam.scale.set(1 + bp * 0.35, 1, 1 + bp * 0.35);
        sz.outerMat.opacity = Math.max(0, 0.65 * (1 - bp));
        sz.innerMat.opacity = 0;
        if (bp < 0.55 && Math.abs(this.px - sz.x) < 1.15 && Math.abs(this.pz - sz.z) < 1.75) {
          this.triggerCaught('Struck by a falling bolt');
          return;
        }
        if (sz.timer >= 0.45) {
          sz.active = false;
          sz.detonated = false;
          sz.group.visible = false;
        }
      }
    });

    // Drain stamina/energy while fighting until The Time Keeper collapses flat lying down!
    if (b.state !== 'TIRED' && b.state !== 'STUNNED') {
      b.energy -= dt;
      if (b.energy <= 0 && b.state === 'STALK') {
        b.state = 'TIRED';
        b.tiredTimer = Math.max(3.2, 4.4 - melts * 0.12);
        b.comboMode = 'none';
        r.sweepBeam.visible = false;
        (r.telegraphHalo.material as THREE.MeshBasicMaterial).opacity = 0;
        this.checkpointNotice = `Down! Burn his wooden face now (${b.melts + 1}/10).`;
        this.checkpointNoticeTimer = 2.8;
        this.sound.playLand(16);
      }
    }

    if (b.state === 'TIRED') {
      b.tiredTimer -= dt;
      r.torsoPivot.rotation.z = THREE.MathUtils.damp(r.torsoPivot.rotation.z, 1.48, 8, dt);
      r.torsoPivot.position.y = THREE.MathUtils.damp(r.torsoPivot.position.y, 0.34, 8, dt);
      r.rightShoulder.rotation.z = THREE.MathUtils.damp(r.rightShoulder.rotation.z, -0.42, 7, dt);
      r.leftShoulder.rotation.z = THREE.MathUtils.damp(r.leftShoulder.rotation.z, -0.32, 7, dt);
      r.leftLeg.rotation.z = THREE.MathUtils.damp(r.leftLeg.rotation.z, -1.1, 8, dt);
      r.rightLeg.rotation.z = THREE.MathUtils.damp(r.rightLeg.rotation.z, -1.0, 8, dt);
      if (b.tiredTimer <= 0) {
        b.state = 'STALK';
        b.maxEnergy = Math.max(8.5, 10.6 - melts * 0.14);
        b.energy = b.maxEnergy;
        b.attackCooldown = 0.52;
        r.leftLeg.rotation.z = 0;
        r.rightLeg.rotation.z = 0;
        this.checkpointNotice = 'Too slow. He got back up.';
        this.checkpointNoticeTimer = 2.0;
      }
    } else if (b.state === 'STUNNED') {
      b.stateTimer -= dt;
      r.torsoPivot.rotation.z = -0.32 + Math.sin(this.simTime * 22) * 0.06;
      r.rightShoulder.rotation.z = -0.38;
      r.leftShoulder.rotation.z = -0.25;
      r.sweepBeam.visible = false;
      if (b.stateTimer <= 0) {
        b.state = 'STALK';
        b.attackCooldown = 0.6;
      }
    } else if (b.state === 'WINDUP') {
      b.stateTimer -= dt;
      const haloMat = r.telegraphHalo.material as THREE.MeshBasicMaterial;
      haloMat.opacity = 0.42 + Math.sin(this.simTime * 30) * 0.24;
      r.rightShoulder.rotation.z = THREE.MathUtils.damp(r.rightShoulder.rotation.z, 2.15, 10, dt);
      r.torsoPivot.rotation.z = THREE.MathUtils.damp(r.torsoPivot.rotation.z, -0.25, 8, dt);
      if (b.stateTimer <= 0) {
        haloMat.opacity = 0;
        b.state = 'SLAM';
        b.stateTimer = 0.34;
        b.shockwaveActive = true;
        b.shockwaveRadius = 1.1;
        if (
          b.comboMode === 'double_slam' ||
          b.comboMode === 'quake_bolts' ||
          b.comboMode === 'frenzy'
        ) {
          b.secondaryDelay = 0.34;
        }
        if (b.comboMode === 'quake_bolts') {
          this.spawnTimeBolts(b, melts >= 9 ? 5 : 4, roomMinX, roomMaxX);
        }
        this.camShake = Math.max(this.camShake, 0.72);
        this.sound.playLand(18);
        this.sound.playChime(3, true);
        if (dist < 3.2 && this.py < 1.25 && Math.abs(this.pz - b.z) < 1.9) {
          this.triggerCaught('Crushed by the slam');
          return;
        }
      }
    } else if (b.state === 'SLAM') {
      b.stateTimer -= dt;
      r.rightShoulder.rotation.z = THREE.MathUtils.damp(r.rightShoulder.rotation.z, -0.98, 18, dt);
      r.torsoPivot.rotation.z = THREE.MathUtils.damp(r.torsoPivot.rotation.z, 0.28, 14, dt);
      if (b.stateTimer <= 0) {
        if (b.comboMode === 'slam_sweep' || b.comboMode === 'frenzy') {
          b.state = 'SWEEP_WINDUP';
          b.stateTimer = 0.42;
        } else {
          b.comboMode = 'none';
          b.state = 'STALK';
          b.attackCooldown = Math.max(0.36, 1.18 - melts * 0.085);
        }
      }
    } else if (b.state === 'SWEEP_WINDUP') {
      b.stateTimer -= dt;
      b.facing = dx >= 0 ? 1 : -1;
      r.sweepBeam.visible = true;
      r.sweepBeam.rotation.set(0, -Math.PI * 0.48, 0);
      r.sweepBeamMat.color.setHex(0xffb84d);
      r.sweepBeamMat.opacity = 0.32 + Math.sin(this.simTime * 32) * 0.16;
      r.rightShoulder.rotation.z = THREE.MathUtils.damp(r.rightShoulder.rotation.z, 1.35, 9, dt);
      r.torsoPivot.rotation.z = THREE.MathUtils.damp(r.torsoPivot.rotation.z, -0.18, 8, dt);
      if (b.stateTimer <= 0) {
        b.state = 'SWEEP';
        b.stateTimer = Math.max(0.42, 0.68 - melts * 0.025);
        b.sweepAngle = -Math.PI * 0.5;
        this.camShake = Math.max(this.camShake, 0.42);
        this.sound.playChime(2, true);
      }
    } else if (b.state === 'SWEEP') {
      b.stateTimer -= dt;
      const sweepDur = Math.max(0.42, 0.68 - melts * 0.025);
      const sweepProg = Math.min(1, 1 - b.stateTimer / sweepDur);
      b.sweepAngle = THREE.MathUtils.lerp(-Math.PI * 0.5, Math.PI * 0.5, sweepProg);
      r.sweepBeam.visible = true;
      r.sweepBeam.rotation.y = b.sweepAngle;
      r.sweepBeamMat.color.setHex(0xff5b2e);
      r.sweepBeamMat.opacity = 0.92;
      r.rightShoulder.rotation.z = THREE.MathUtils.damp(r.rightShoulder.rotation.z, -0.42, 12, dt);
      r.torsoPivot.rotation.z = Math.sin(sweepProg * Math.PI) * 0.22;

      // Fast analytical 2D point-to-segment check against the rendered blade (no matrix traversal!)
      const worldAngle = r.root.rotation.y + b.sweepAngle;
      const bladeLen = 5.65 * 1.28;
      const abx = Math.cos(worldAngle) * bladeLen;
      const abz = -Math.sin(worldAngle) * bladeLen;
      const abLenSq = abx * abx + abz * abz;
      const segT =
        abLenSq > 1e-6
          ? THREE.MathUtils.clamp(((this.px - b.x) * abx + (this.pz - b.z) * abz) / abLenSq, 0, 1)
          : 0;
      const segDist = Math.hypot(this.px - (b.x + abx * segT), this.pz - (b.z + abz * segT));
      if (this.py < 0.58 && segDist < 0.48) {
        this.triggerCaught('Caught by the clock hand');
        return;
      }

      if (b.stateTimer <= 0) {
        r.sweepBeam.visible = false;
        r.sweepBeamMat.opacity = 0;
        if (b.comboMode === 'frenzy') {
          this.spawnTimeBolts(b, 5, roomMinX, roomMaxX);
        }
        b.comboMode = 'none';
        b.state = 'STALK';
        b.attackCooldown = Math.max(0.36, 1.08 - melts * 0.075);
      }
    } else if (b.state === 'LUNGE_WINDUP') {
      b.stateTimer -= dt;
      b.facing = dx >= 0 ? 1 : -1;
      r.torsoPivot.rotation.z = THREE.MathUtils.damp(r.torsoPivot.rotation.z, -0.42, 12, dt);
      r.rightShoulder.rotation.z = THREE.MathUtils.damp(r.rightShoulder.rotation.z, -0.8, 12, dt);
      if (b.stateTimer <= 0) {
        b.state = 'LUNGE';
        b.stateTimer = 0.56;
        b.lungeVx = b.facing * (14.5 + melts * 0.72);
        this.camShake = Math.max(this.camShake, 0.56);
        this.sound.playLand(16);
      }
    } else if (b.state === 'LUNGE') {
      b.stateTimer -= dt;
      b.x = THREE.MathUtils.clamp(b.x + b.lungeVx * dt, roomMinX + 1.8, roomMaxX - 1.8);
      r.torsoPivot.rotation.z = 0.36;
      r.rightShoulder.rotation.z = 0.95;
      b.walkCycle += dt * 22;
      r.leftLeg.rotation.z = Math.sin(b.walkCycle) * 0.52;
      r.rightLeg.rotation.z = -Math.sin(b.walkCycle) * 0.52;
      if (dist < 1.65 && this.py < 1.5 && Math.abs(this.pz - b.z) < 1.6) {
        this.triggerCaught('Hit by his charge');
        return;
      }
      if (b.stateTimer <= 0) {
        if (b.comboMode === 'lunge_gears' || b.comboMode === 'frenzy') {
          this.spawnGearBarrage(b, b.comboMode === 'frenzy' ? 5 : 4, 9.6 + melts * 0.28);
        }
        b.comboMode = 'none';
        b.state = 'STALK';
        b.attackCooldown = Math.max(0.36, 0.96 - melts * 0.068);
      }
    } else if (b.state === 'GEAR_THROW') {
      b.stateTimer -= dt;
      r.rightShoulder.rotation.z = THREE.MathUtils.damp(r.rightShoulder.rotation.z, 1.9, 12, dt);
      if (b.stateTimer <= 0) {
        b.comboMode = 'none';
        b.state = 'STALK';
        b.attackCooldown = Math.max(0.4, 1.02 - melts * 0.07);
      }
    } else if (b.state === 'STRIKE_CAST') {
      b.stateTimer -= dt;
      r.leftShoulder.rotation.z = THREE.MathUtils.damp(r.leftShoulder.rotation.z, 2.2, 10, dt);
      r.torsoPivot.rotation.z = THREE.MathUtils.damp(r.torsoPivot.rotation.z, -0.15, 8, dt);
      if (b.stateTimer <= 0) {
        b.comboMode = 'none';
        b.state = 'STALK';
        b.attackCooldown = Math.max(0.4, 0.98 - melts * 0.065);
      }
    } else {
      // STALK (stays inside the current chase room!)
      b.facing = dx >= 0 ? 1 : -1;
      const moveSpeed = 3.1 + melts * 0.34;
      if (dist > 2.1) {
        b.x = THREE.MathUtils.clamp(
          b.x + b.facing * moveSpeed * dt,
          roomMinX + 1.8,
          roomMaxX - 1.8
        );
        b.walkCycle += dt * moveSpeed * 2.25;
      }
      r.leftLeg.rotation.z = Math.sin(b.walkCycle) * 0.38;
      r.rightLeg.rotation.z = -Math.sin(b.walkCycle) * 0.38;
      r.leftShoulder.rotation.z = -Math.sin(b.walkCycle) * 0.22 + 0.18;
      r.rightShoulder.rotation.z = THREE.MathUtils.damp(
        r.rightShoulder.rotation.z,
        0.25 + Math.sin(b.walkCycle) * 0.12,
        8,
        dt
      );
      r.torsoPivot.rotation.z = THREE.MathUtils.damp(r.torsoPivot.rotation.z, 0.1 + melts * 0.015, 6, dt);
      r.torsoPivot.position.y = 1.35 + Math.abs(Math.sin(b.walkCycle)) * 0.14;

      if (b.attackCooldown <= 0) {
        type MoveId =
          | 'slam'
          | 'sweep'
          | 'bolts'
          | 'double_slam'
          | 'lunge'
          | 'gears'
          | 'slam_sweep'
          | 'quake_bolts'
          | 'lunge_gears'
          | 'frenzy';
        const pool: MoveId[] = ['slam'];
        if (melts >= 1) pool.push('sweep');
        if (melts >= 2) pool.push('bolts');
        if (melts >= 3) pool.push('double_slam');
        if (melts >= 4) pool.push('lunge');
        if (melts >= 5) pool.push('gears');
        if (melts >= 6) pool.push('slam_sweep');
        if (melts >= 7) pool.push('quake_bolts');
        if (melts >= 8) pool.push('lunge_gears');
        if (melts >= 9) pool.push('frenzy');

        const newestFirst = pool[pool.length - 1];
        const move: MoveId =
          b.lastAttackKind < 0
            ? newestFirst
            : pool[(b.lastAttackKind + pool.length) % pool.length];
        b.lastAttackKind = (b.lastAttackKind + 1) % pool.length;
        b.comboMode = 'none';

        if (move === 'slam') {
          b.state = 'WINDUP';
          b.stateTimer = Math.max(0.36, 0.56 - melts * 0.02);
          this.sound.playChime(2, true);
        } else if (move === 'sweep') {
          b.state = 'SWEEP_WINDUP';
          b.stateTimer = Math.max(0.38, 0.56 - melts * 0.02);
          this.sound.playChime(3, true);
        } else if (move === 'bolts') {
          b.state = 'STRIKE_CAST';
          b.stateTimer = 0.42;
          this.spawnTimeBolts(b, Math.min(5, 3 + Math.floor(melts / 3)), roomMinX, roomMaxX);
        } else if (move === 'double_slam') {
          b.comboMode = 'double_slam';
          b.state = 'WINDUP';
          b.stateTimer = Math.max(0.36, 0.5 - melts * 0.015);
          this.sound.playChime(2, true);
        } else if (move === 'lunge') {
          b.state = 'LUNGE_WINDUP';
          b.stateTimer = Math.max(0.34, 0.48 - melts * 0.014);
          this.sound.playChime(3, true);
        } else if (move === 'gears') {
          b.state = 'GEAR_THROW';
          b.stateTimer = 0.36;
          this.spawnGearBarrage(b, melts >= 8 ? 5 : 3, 9.2 + Math.min(3.0, (melts - 4) * 0.55));
        } else if (move === 'slam_sweep') {
          b.comboMode = 'slam_sweep';
          b.state = 'WINDUP';
          b.stateTimer = 0.42;
          this.sound.playChime(2, true);
        } else if (move === 'quake_bolts') {
          b.comboMode = 'quake_bolts';
          b.state = 'WINDUP';
          b.stateTimer = 0.4;
          this.sound.playChime(4, true);
        } else if (move === 'lunge_gears') {
          b.comboMode = 'lunge_gears';
          b.state = 'LUNGE_WINDUP';
          b.stateTimer = 0.38;
          this.sound.playChime(3, true);
        } else {
          b.comboMode = 'frenzy';
          b.state = 'WINDUP';
          b.stateTimer = 0.34;
          this.sound.playChime(4, true);
        }
      }

      if (dist < 1.55 && this.py < 2.1 && Math.abs(this.pz - b.z) < 1.65) {
        this.triggerCaught('Caught by The Time Keeper');
        return;
      }
    }

    const targetYaw = b.facing >= 0 ? 0 : Math.PI;
    let diff = targetYaw - r.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    r.root.rotation.y += diff * Math.min(1, dt * 6.5);
    r.root.position.set(b.x, b.y, b.z);
  }

  private emitHud(webglError: string | null = null): void {
    let highestAlert: MonsterAlertState = 'PATROL';
    let alertName: string | null = null;
    for (const m of this.monsters) {
      if (m.state === 'HUNTING') {
        highestAlert = 'HUNTING';
        alertName = m.name;
        break;
      }
      if (m.state === 'SUSPICIOUS') {
        highestAlert = 'SUSPICIOUS';
        alertName = m.name;
      }
    }

    const promptText = this.phase === 'PLAYING' ? this.computePromptText() : null;
    const keysHeld = this.keys.filter((k) => k.collected).map((k) => k.label);
    const sec = Math.floor(this.elapsedSeconds);
    const fadeKey = Math.round(this.deathFade * 200);
    const bossName =
      this.boss && !this.boss.defeated && this.boss.active
        ? `${this.boss.def.name} · Room ${this.boss.currentRoom + 1}/10`
        : null;
    const bossHp = this.boss ? this.boss.hp : 0;
    const bossMaxHp = this.boss ? this.boss.maxHp : 0;
    const bossActive = Boolean(this.boss && this.boss.active && !this.boss.defeated);
    const cs = this.activeCutscene;
    const csLine = cs ? cs.lines[cs.index] : null;
    const sig = `${this.phase}|${this.currentChapterIndex}|${this.currentZoneName}|${this.lighterOn}|${this.isHidden}|${this.isCrouching}|${this.input.crouch}|${this.input.sprint}|${this.isClimbing}|${keysHeld.length}|${promptText ?? ''}|${highestAlert}|${alertName ?? ''}|${this.deaths}|${sec}|${this.checkpointNotice ?? ''}|${fadeKey}|${webglError ?? ''}|${bossActive}|${bossHp}|${bossName ?? ''}|${cs?.kind ?? ''}|${cs?.index ?? -1}`;
    if (sig === this.lastHudSignature && webglError === null) return;
    this.lastHudSignature = sig;

    this.onHudUpdate({
      phase: this.phase,
      chapterIndex: this.currentChapterIndex,
      totalChapters: CHAPTERS.length,
      chapterTitle: this.world.chapterTitle,
      zoneName: this.currentZoneName,
      lighterOn: this.lighterOn,
      isHidden: this.isHidden,
      isCrouching: this.isCrouching,
      isCrouchToggled: this.input.crouch,
      isSprinting: this.input.sprint,
      isClimbing: this.isClimbing,
      stamina: Math.round(this.stamina),
      keysHeld,
      promptText,
      alertLevel: highestAlert,
      alertEntityName: alertName,
      deaths: this.deaths,
      elapsedSeconds: sec,
      checkpointNotice: this.checkpointNotice,
      deathFade: this.deathFade,
      webglError,
      bossName,
      bossHp,
      bossMaxHp,
      bossActive,
      cutsceneKind: cs?.kind ?? null,
      cutsceneSpeaker: csLine?.speaker ?? null,
      cutsceneText: csLine?.text ?? null,
      cutsceneIndex: cs?.index ?? 0,
      cutsceneTotal: cs?.lines.length ?? 0,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    if (this.resizeTimerId !== null) {
      window.clearTimeout(this.resizeTimerId);
      this.resizeTimerId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    this.clearLevelScene();
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.mats?.dispose();
    this.envRT?.dispose();
    this.sound.dispose();

    if (this.renderer) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
    }
  }
}
