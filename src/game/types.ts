export type RarityId =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'secret'
  | 'divine';

export type EggSizeId = 'small' | 'normal' | 'big' | 'huge' | 'giant';

export type MutationId =
  | 'none'
  | 'silver'
  | 'gold'
  | 'rainbow'
  | 'bloom'
  | 'candy'
  | 'thunder'
  | 'frost'
  | 'toxic'
  | 'galaxy';

export type ItemState =
  | 'nest'
  | 'carried'
  | 'dropped'
  | 'hatching'
  | 'pen'
  | 'fusing'
  | 'trading'
  | 'sold';

export type HazardType =
  | 'none'
  | 'mud'
  | 'water'
  | 'sand'
  | 'vines'
  | 'ice'
  | 'lava'
  | 'current'
  | 'wind'
  | 'lowgrav'
  | 'gust'
  | 'slip'
  | 'mist';

export type GuardianArchetype =
  | 'hen'
  | 'swan'
  | 'scorpion'
  | 'tiger'
  | 'yeti'
  | 'hound'
  | 'crab'
  | 'trex'
  | 'bird'
  | 'drone'
  | 'fox'
  | 'titan'
  | 'dragon';

export type PetArchetype =
  | 'chick'
  | 'bunny'
  | 'hamster'
  | 'calf'
  | 'lion'
  | 'frog'
  | 'duck'
  | 'turtle'
  | 'otter'
  | 'serpent'
  | 'lizard'
  | 'hedgehog'
  | 'fox'
  | 'camel'
  | 'cat'
  | 'bear'
  | 'dino'
  | 'whale'
  | 'bird'
  | 'dragon';

export type LanguageCode = 'en' | 'bn';

export type WeatherType =
  | 'sunny'
  | 'rain'
  | 'fog'
  | 'snow'
  | 'sandstorm'
  | 'ash'
  | 'thunderstorm'
  | 'starshower';

export interface PetDefinition {
  id: string;
  name: string;
  nameBn: string;
  zoneId: number;
  rarity: RarityId;
  incomePerSec: number;
  sellPrice: number;
  color: string;
  accentColor: string;
  archetype: PetArchetype;
}

export interface ZoneConfig {
  id: number;
  name: string;
  nameBn: string;
  requiredSpeed: number;
  zStart: number; // distance from spawn hub
  zEnd: number;
  groundColor: string;
  pathColor: string;
  skyColor: string;
  fogColor: string;
  accentColor: string;
  hazard: HazardType;
  guardianName: string;
  guardianSpeed: number; // world units per second
  guardianColor: string;
  guardianAccent: string;
  guardianArchetype: GuardianArchetype;
  musicBaseHz: number;
  eggStyle: string;
  eggColor: string;
  eggAccent: string;
  pets: PetDefinition[];
}

export interface OwnedEgg {
  uid: string;
  zoneId: number;
  rarity: RarityId;
  size: EggSizeId;
  mutation: MutationId;
  petId: string;
  state: 'hatching' | 'carried' | 'dropped' | 'nest';
  hatchTotalSec: number;
  hatchRemainingSec: number;
  slotIndex: number;
  createdAt: number;
}

export interface OwnedPet {
  uid: string;
  petId: string;
  zoneId: number;
  rarity: RarityId;
  size: EggSizeId;
  mutation: MutationId;
  state: 'pen' | 'fusing' | 'trading' | 'sold';
  locked: boolean;
  favorite: boolean;
  incomePerSec: number;
  sellPrice: number;
  acquiredAt: number;
}

export interface BaseUpgrades {
  hatchSpeedLevel: number;
  autoCollectLevel: number;
  offlineLevel: number;
  shieldLevel: number;
  carryStrengthLevel: number;
}

export interface CustomiseState {
  themeId: string;
  buttonStyleId: string;
  hatId: string;
  outfitId: string;
  floorColorId: string;
  fenceColorId: string;
  batSkinId: string;
  language: LanguageCode;
  graphicsQuality: 'high' | 'low';
  cameraSensitivity: number;
  buttonScale: number;
  joystickScale?: number;
  swapControls?: boolean;
  showMinimap: boolean;
  vibration: boolean;
  musicVolume: number;
  sfxVolume: number;
  musicMuted: boolean;
  sfxMuted: boolean;
}

export interface QuestProgress {
  id: string;
  progress: number;
  target: number;
  claimed: boolean;
}

export interface SaveData {
  version: number;
  coins: number;
  totalCoinsEarned: number;
  speedStat: number;
  rebirths: number;
  treadmillId: string;
  ownedTreadmills: string[];
  trailId: string;
  ownedTrails: string[];
  mountId: string | null;
  ownedMounts: string[];
  ownedGear: string[];
  equippedGearId: string | null;
  penLevel: number;
  baseUpgrades: BaseUpgrades;
  pets: OwnedPet[];
  hatchingEggs: OwnedEgg[];
  pendingCoins: number;
  discoveredPets: string[];
  claimedPetRewards: string[];
  claimedZoneRewards: number[];
  calendarDay: number;
  lastCalendarClaimTime: number;
  highestSeenTime: number;
  playtimeSec: number;
  claimedPlaytimeGifts: number[];
  lastSpinTime: number;
  usedCodes: string[];
  quests: QuestProgress[];
  lastQuestResetDay: string;
  stats: {
    eggsStolen: number;
    eggsHatched: number;
    timesCaught: number;
    treadmillSteps: number;
    petsFused: number;
    rivalsBonked: number;
  };
  customise: CustomiseState;
  tutorialDone: boolean;
  lastSavedAt: number;
  protectionRemainingSec: number;
  // Event currencies & progression
  snowBells: number;
  candy: number;
  bossTokens: number;
  stormCrystals: number;
  pearls: number;
  relics: number;
  mutationPotions: number;
  ownedRods: string[];
  equippedRodId: string;
  alienShipRepaired: boolean;
  bossWins: number;
  catchesCount: number;
  ownedHats: string[];
  ownedOutfits: string[];
  ownedFloorColors: string[];
  ownedFenceColors: string[];
}

export interface ActiveModalType {
  type:
    | 'none'
    | 'shops'
    | 'pen'
    | 'fuse'
    | 'rebirth'
    | 'index'
    | 'daily'
    | 'quests'
    | 'customise'
    | 'settings'
    | 'pause'
    | 'leaderboard'
    | 'winter'
    | 'boss'
    | 'fishing'
    | 'alien'
    | 'trade'
    | 'account'
    | 'gmail';
  shopTab?: 'trails' | 'treadmills' | 'pen' | 'upgrades' | 'gear' | 'mounts' | 'vehicles' | 'skins' | 'storm';
}

export interface HatchRevealData {
  petId: string;
  name: string;
  nameBn: string;
  zoneId: number;
  rarity: RarityId;
  size: EggSizeId;
  mutation: MutationId;
  incomePerSec: number;
  sellPrice: number;
  color: string;
  accentColor: string;
  archetype?: PetArchetype;
  isNew: boolean;
}

export interface Announcement {
  id: string;
  text: string;
  color: string;
  ts: number;
}

export interface ContextPrompt {
  label: string;
  sublabel?: string;
  actionId: string;
  keyHint?: string;
  color?: string;
}

export interface MinimapEntity {
  id: string;
  x: number;
  z: number;
  color: string;
  kind: 'player' | 'rival' | 'guardian' | 'nest' | 'base';
}

export interface GameSnapshot {
  started: boolean;
  coins: number;
  incomePerSec: number;
  pendingCoins: number;
  speedStat: number;
  moveSpeed: number;
  rebirths: number;
  penLevel: number;
  penSlots: number;
  petCount: number;
  hatchingCount: number;
  currentZoneId: number;
  currentZoneName: string;
  currentZoneNameBn: string;
  requiredSpeed: number;
  isNight: boolean;
  nightTimerSec: number;
  carriedEgg: {
    zoneId: number;
    rarity: RarityId;
    size: EggSizeId;
    mutation: MutationId;
    weightSlow: number;
  } | null;
  chasedBy: string | null;
  isOnTreadmill: boolean;
  isMounted: boolean;
  shieldActiveSec: number;
  shieldCooldownSec: number;
  protectionRemainingSec: number;
  boostIncomeSec: number;
  boostSpeedSec: number;
  worldEvent: {
    name: string;
    remainingSec: number;
  } | null;
  gearCooldowns: Record<string, number>;
  activeEffects: {
    invisibilitySec: number;
    speedCoilSec: number;
    jumpBootsSec: number;
  };
  playerPos: { x: number; z: number };
  minimapEntities: MinimapEntity[];
  contextPrompt: ContextPrompt | null;
  announcements: Announcement[];
  nextGoal: {
    text: string;
    textBn: string;
    progress: number;
  };
  hatchReveal: HatchRevealData | null;
  offlineEarnings: {
    coins: number;
    awaySec: number;
  } | null;
  saveData: SaveData;
  coinPopups: Array<{ id: string; text: string; color: string; x: number; y: number }>;
  knockedDownSec: number;
  fps: number;
  weather: WeatherType;
  skyStorm: {
    active: boolean;
    remainingSec: number;
    nextInSec: number;
  };
  nextDailyClaimSec: number;
  speedRatio: number;
  guardDanger: number;
}
