export type GamePhase = 'TITLE' | 'CUTSCENE' | 'PLAYING' | 'PAUSED' | 'CAUGHT' | 'VICTORY';

export type CharacterId = 'mote' | 'vesper' | 'clive' | 'ash';

export interface CharacterOption {
  id: CharacterId;
  name: string;
  role: string;
  swatch: string;
  accent: string;
}

export const CHARACTER_OPTIONS: CharacterOption[] = [
  { id: 'mote', name: 'Mote', role: 'Black Cap', swatch: '#1d1f29', accent: '#c98a22' },
  { id: 'vesper', name: 'Vesper', role: 'Raincoat', swatch: '#d49a24', accent: '#9e2b25' },
  { id: 'clive', name: 'Clive', role: 'Watchboy', swatch: '#591e26', accent: '#d1a447' },
  { id: 'ash', name: 'Ash', role: 'Goggles', swatch: '#2c4154', accent: '#e08e36' },
];

export type MonsterVariant = 'scullery_brute' | 'bell_keeper' | 'pale_matron';

export type MonsterAlertState = 'PATROL' | 'SUSPICIOUS' | 'HUNTING';

export type TablePropKind = 'mug' | 'plate' | 'bottle' | 'candlestick' | 'teapot';

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z?: number;
  d?: number;
  material: 'wood' | 'stone' | 'iron' | 'brass';
  isMoving?: boolean;
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
  isGear?: boolean;
  gearRadius?: number;
  requiresLeverId?: string;
  requiresPuzzleId?: string;
  bridgeOffsetX?: number;
  bridgeOffsetY?: number;
}

export interface LadderDef {
  id: string;
  x: number;
  z?: number;
  yBottom: number;
  yTop: number;
  kind: 'ladder' | 'chain';
}

export interface HideawayDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  w: number;
  h: number;
  d?: number;
  kind: 'table' | 'cabinet' | 'planter';
}

export interface CrateDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  size: number;
  kind: 'crate' | 'cart';
}

export interface LeverDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  targetId: string;
  label: string;
  timedDuration?: number;
  toggleGroup?: string;
  shutoffVentIds?: string[];
}

export interface GateDef {
  id: string;
  x: number;
  yClosed: number;
  yOpen: number;
  w: number;
  h: number;
  requiredLevers: string[];
  requiresPlateId?: string;
  requiresPlateIds?: string[];
  requiresPuzzleId?: string;
  requiresKeyId?: string;
  invertPlate?: boolean;
  invertedByLeverId?: string;
}

export interface PressurePlateDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  w: number;
  d?: number;
  targetGateId: string;
}

export interface SteamVentDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  direction: 'up' | 'left' | 'right';
  length: number;
  period: number;
  activeDuration: number;
  phaseOffset: number;
  shutoffPuzzleId?: string;
}

export interface BrazierDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  puzzleId: string;
  label: string;
}

export interface BriarBarrierDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  w?: number;
  h?: number;
  d?: number;
  label?: string;
}

export interface PipeValveDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  puzzleId: string;
  label: string;
  toggles: number[];
}

export interface ChimeBellDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  puzzleId: string;
  bellIndex: number;
  label: string;
}

export interface MirrorBustDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  puzzleId: string;
  initialDir: 0 | 1 | 2 | 3;
  targetDir: 0 | 1 | 2 | 3;
  label: string;
}

export interface FuseCoreDef {
  id: string;
  puzzleId: string;
  x: number;
  y: number;
  z?: number;
  label: string;
}

export interface FuseSocketDef {
  id: string;
  puzzleId: string;
  x: number;
  y: number;
  z?: number;
  label: string;
}

export interface KeyDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  label: string;
}

export interface NomeDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  name: string;
}

export interface CheckpointDef {
  id: string;
  x: number;
  y: number;
  z?: number;
  zoneName: string;
}

export interface MonsterDef {
  id: string;
  name: string;
  variant: MonsterVariant;
  x: number;
  y: number;
  z?: number;
  patrolMinX: number;
  patrolMaxX: number;
  speed: number;
  huntSpeed: number;
  sightRange: number;
  hearingRange: number;
}

export interface TimeKeeperBossDef {
  id: string;
  name: string;
  puzzleId: string;
  arenaMinX: number;
  arenaMaxX: number;
  triggerX: number;
  x: number;
  y: number;
  z?: number;
  maxHp: number;
}

export interface WorldDef {
  chapterIndex: number;
  chapterTitle: string;
  chapterSubtitle: string;
  title: string;
  atmosphere: {
    fogColor: number;
    fogDensity: number;
    skyColor: number;
    moonColor: number;
    windowRimColor: number;
  };
  spawn: { x: number; y: number; z: number };
  exit: { x: number; y: number; z: number; requiresKeyId?: string; requiresGateId?: string };
  bounds: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };
  outdoorZones?: Array<{ minX: number; maxX: number }>;
  platforms: PlatformDef[];
  ladders: LadderDef[];
  hideaways: HideawayDef[];
  crates: CrateDef[];
  levers: LeverDef[];
  gates: GateDef[];
  plates: PressurePlateDef[];
  steamVents: SteamVentDef[];
  braziers?: BrazierDef[];
  briars?: BriarBarrierDef[];
  pipeValves?: PipeValveDef[];
  pipeInitialStates?: Record<string, [boolean, boolean, boolean]>;
  chimeBells?: ChimeBellDef[];
  chimeSequences?: Record<string, number[]>;
  mirrorBusts?: MirrorBustDef[];
  fuseCores?: FuseCoreDef[];
  fuseSockets?: FuseSocketDef[];
  keys: KeyDef[];
  checkpoints: CheckpointDef[];
  monsters: MonsterDef[];
  boss?: TimeKeeperBossDef;
  decorLights: Array<{
    x: number;
    y: number;
    z: number;
    color: number;
    intensity: number;
    distance: number;
    swing?: boolean;
  }>;
}

export interface HudSnapshot {
  phase: GamePhase;
  chapterIndex: number;
  totalChapters: number;
  chapterTitle: string;
  zoneName: string;
  lighterOn: boolean;
  isHidden: boolean;
  isCrouching: boolean;
  isCrouchToggled: boolean;
  isSprinting: boolean;
  isClimbing: boolean;
  stamina: number;
  keysHeld: string[];
  promptText: string | null;
  alertLevel: MonsterAlertState;
  alertEntityName: string | null;
  deaths: number;
  elapsedSeconds: number;
  checkpointNotice: string | null;
  deathFade: number;
  webglError: string | null;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bossActive: boolean;
  cutsceneKind: 'opening' | 'ending' | null;
  cutsceneSpeaker: string | null;
  cutsceneText: string | null;
  cutsceneIndex: number;
  cutsceneTotal: number;
}

export interface SavedProgress {
  chapterIndex: number;
  checkpointId: string | null;
  nomesFoundIds: string[];
  collectedKeys: string[];
  activatedLevers: string[];
  unlockedGates: string[];
  solvedPuzzles?: string[];
  burnedBriars?: string[];
  filledSockets?: Array<{ socketId: string; coreId: string }>;
  elapsedSeconds: number;
  totalDeaths: number;
  bestTimeSeconds: number | null;
  unlockedChapterIndex?: number;
  unlockedCheckpointIds?: string[];
  selectedCharacter?: CharacterId;
}

export interface InputState {
  left: boolean;
  right: boolean;
  inward: boolean;
  outward: boolean;
  jumpPressed: boolean;
  crouch: boolean;
  sprint: boolean;
  interactPressed: boolean;
  interactHeld: boolean;
  lighterPressed: boolean;
}
