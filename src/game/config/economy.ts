import { EggSizeId, MutationId, RarityId } from '../types';

export interface RarityConfig {
  id: RarityId;
  label: string;
  labelBn: string;
  color: string;
  hatchSec: number;
  weight: number;
  incomeMult: number;
}

export const RARITIES: Record<RarityId, RarityConfig> = {
  common: { id: 'common', label: 'Common', labelBn: 'সাধারণ', color: '#94a3b8', hatchSec: 10, weight: 46, incomeMult: 1 },
  uncommon: { id: 'uncommon', label: 'Uncommon', labelBn: 'অসাধারণ', color: '#22c55e', hatchSec: 30, weight: 28, incomeMult: 1.5 },
  rare: { id: 'rare', label: 'Rare', labelBn: 'বিরল', color: '#3b82f6', hatchSec: 60, weight: 15, incomeMult: 2.3 },
  epic: { id: 'epic', label: 'Epic', labelBn: 'এপিক', color: '#a855f7', hatchSec: 180, weight: 7.5, incomeMult: 3.6 },
  legendary: { id: 'legendary', label: 'Legendary', labelBn: 'কিংবদন্তি', color: '#f59e0b', hatchSec: 480, weight: 2.8, incomeMult: 6 },
  mythic: { id: 'mythic', label: 'Mythic', labelBn: 'মিথিক', color: '#f43f5e', hatchSec: 900, weight: 0.55, incomeMult: 10 },
  secret: { id: 'secret', label: 'Secret', labelBn: 'গোপন', color: '#14b8a6', hatchSec: 1800, weight: 0.12, incomeMult: 18 },
  divine: { id: 'divine', label: 'Divine', labelBn: 'স্বর্গীয়', color: '#eab308', hatchSec: 3600, weight: 0.03, incomeMult: 35 },
};

export interface SizeConfig {
  id: EggSizeId;
  label: string;
  incomeMult: number;
  scale: number;
  weightSlow: number; // fraction slowed while carrying
  chance: number; // cumulative probability out of 100
}

export const EGG_SIZES: SizeConfig[] = [
  { id: 'small', label: 'Small', incomeMult: 0.8, scale: 0.82, weightSlow: 0.03, chance: 18 },
  { id: 'normal', label: 'Normal', incomeMult: 1.0, scale: 1.0, weightSlow: 0.08, chance: 62 },
  { id: 'big', label: 'Big', incomeMult: 1.5, scale: 1.24, weightSlow: 0.16, chance: 14 },
  { id: 'huge', label: 'Huge', incomeMult: 3.0, scale: 1.52, weightSlow: 0.25, chance: 5 },
  { id: 'giant', label: 'Giant', incomeMult: 8.0, scale: 1.88, weightSlow: 0.34, chance: 1 },
];

export const SIZE_BY_ID: Record<EggSizeId, SizeConfig> = Object.fromEntries(
  EGG_SIZES.map((s) => [s.id, s])
) as Record<EggSizeId, SizeConfig>;

export interface MutationConfig {
  id: MutationId;
  label: string;
  incomeMult: number;
  color: string;
  naturalChance: number; // percentage
  source: string;
}

export const MUTATIONS: Record<MutationId, MutationConfig> = {
  none: { id: 'none', label: 'Normal', incomeMult: 1, color: '#ffffff', naturalChance: 89, source: 'Default' },
  silver: { id: 'silver', label: 'Silver', incomeMult: 1.2, color: '#cbd5e1', naturalChance: 6, source: 'Natural' },
  gold: { id: 'gold', label: 'Gold', incomeMult: 2.5, color: '#facc15', naturalChance: 4, source: 'Natural' },
  rainbow: { id: 'rainbow', label: 'Rainbow', incomeMult: 3.5, color: '#ff66cc', naturalChance: 1, source: 'Natural' },
  bloom: { id: 'bloom', label: 'Bloom', incomeMult: 1.25, color: '#f472b6', naturalChance: 0, source: 'Blossom Incubator' },
  candy: { id: 'candy', label: 'Candy', incomeMult: 3.0, color: '#fb7185', naturalChance: 0, source: 'Winter Event' },
  thunder: { id: 'thunder', label: 'Thunder', incomeMult: 2.75, color: '#fde047', naturalChance: 0, source: 'Storm Event' },
  frost: { id: 'frost', label: 'Frost', incomeMult: 2.8, color: '#38bdf8', naturalChance: 0, source: 'Ice Forge' },
  toxic: { id: 'toxic', label: 'Toxic', incomeMult: 2.75, color: '#84cc16', naturalChance: 0, source: 'Boss Shop' },
  galaxy: { id: 'galaxy', label: 'Galaxy', incomeMult: 2.5, color: '#a78bfa', naturalChance: 0, source: 'Space Trader' },
};

export interface TreadmillConfig {
  id: string;
  name: string;
  speedPerStep: number;
  price: number;
  color: string;
}

export const TREADMILLS: TreadmillConfig[] = [
  { id: 'basic', name: 'Basic', speedPerStep: 2, price: 0, color: '#94a3b8' },
  { id: 'neon', name: 'Neon', speedPerStep: 5, price: 15_000, color: '#22d3ee' },
  { id: 'flame', name: 'Flame', speedPerStep: 12, price: 250_000, color: '#f97316' },
  { id: 'star', name: 'Star', speedPerStep: 30, price: 5_000_000, color: '#facc15' },
  { id: 'golden', name: 'Golden', speedPerStep: 80, price: 120_000_000, color: '#eab308' },
  { id: 'frost', name: 'Frost', speedPerStep: 100, price: 3_000_000_000, color: '#38bdf8' },
  { id: 'lucky', name: 'Lucky', speedPerStep: 200, price: 75_000_000_000, color: '#4ade80' },
  { id: 'cyber', name: 'Cyber', speedPerStep: 500, price: 3_000_000_000_000, color: '#a855f7' },
  { id: 'shadow', name: 'Shadow', speedPerStep: 1000, price: 50_000_000_000_000, color: '#334155' },
  { id: 'celestial', name: 'Celestial', speedPerStep: 2000, price: 1_000_000_000_000_000, color: '#fef08a' },
];

export interface TrailConfig {
  id: string;
  name: string;
  multiplier: number;
  price: number;
  color: string;
}

export const TRAILS: TrailConfig[] = [
  { id: 'none', name: 'None', multiplier: 1.0, price: 0, color: '#ffffff' },
  { id: 'grey', name: 'Grey', multiplier: 1.5, price: 100, color: '#94a3b8' },
  { id: 'green', name: 'Green', multiplier: 2.0, price: 5_000, color: '#22c55e' },
  { id: 'blue', name: 'Blue', multiplier: 2.5, price: 75_000, color: '#3b82f6' },
  { id: 'purple', name: 'Purple', multiplier: 3.0, price: 1_500_000, color: '#a855f7' },
  { id: 'gold', name: 'Gold', multiplier: 3.5, price: 30_000_000, color: '#facc15' },
  { id: 'red', name: 'Red', multiplier: 4.0, price: 750_000_000, color: '#ef4444' },
  { id: 'galaxy', name: 'Galaxy', multiplier: 5.0, price: 20_000_000_000, color: '#8b5cf6' },
  { id: 'secret', name: 'Secret', multiplier: 7.0, price: 500_000_000_000, color: '#14b8a6' },
  { id: 'eternal', name: 'Eternal', multiplier: 10.0, price: 12_000_000_000_000, color: '#f43f5e' },
  { id: 'divine', name: 'Divine', multiplier: 14.0, price: 300_000_000_000_000, color: '#fde047' },
];

export function getTrailMoveBonus(trailId: string): number {
  const idx = TRAILS.findIndex((t) => t.id === trailId);
  if (idx <= 0) return 0;
  return Number((idx * 0.015).toFixed(3));
}

export interface GearConfig {
  id: string;
  name: string;
  description: string;
  price: number;
  cooldownSec: number;
  color: string;
}

export const GEAR_ITEMS: GearConfig[] = [
  { id: 'bat', name: 'Bonk Bat', description: 'Knock a nearby rival carrier down to steal their egg.', price: 250, cooldownSec: 4, color: '#d97706' },
  { id: 'bear_trap', name: 'Bear Trap', description: 'Drop a trap that holds guardians or rivals for 3s.', price: 1_200, cooldownSec: 12, color: '#64748b' },
  { id: 'speed_coil', name: 'Speed Coil', description: 'Burst +45% movement speed for 6s.', price: 4_500, cooldownSec: 18, color: '#06b6d4' },
  { id: 'jump_boots', name: 'Jump Boots', description: 'Super high jump boost for 10s.', price: 10_000, cooldownSec: 16, color: '#22c55e' },
  { id: 'smoke_bomb', name: 'Smoke Bomb', description: 'Drop smoke so the chasing guardian loses track.', price: 28_000, cooldownSec: 22, color: '#94a3b8' },
  { id: 'freeze_ray', name: 'Freeze Ray', description: 'Freeze the closest guardian for 4.5s.', price: 85_000, cooldownSec: 26, color: '#38bdf8' },
  { id: 'invis_cloak', name: 'Invisibility Cloak', description: 'Turn invisible for 5s so guardians ignore you.', price: 250_000, cooldownSec: 35, color: '#c084fc' },
  { id: 'teleport_home', name: 'Teleport Home', description: 'Warp back to your base (empty hands only).', price: 600_000, cooldownSec: 30, color: '#facc15' },
];

export interface MountConfig {
  id: string;
  name: string;
  kind: 'mount' | 'vehicle';
  speedBonus: number; // additive fraction
  price: number;
  color: string;
}

export const MOUNTS: MountConfig[] = [
  { id: 'scooter', name: 'Wood Scooter', kind: 'vehicle', speedBonus: 0.14, price: 2_500, color: '#f97316' },
  { id: 'bike', name: 'Breeze Bike', kind: 'vehicle', speedBonus: 0.24, price: 45_000, color: '#3b82f6' },
  { id: 'kart', name: 'Egg Kart', kind: 'vehicle', speedBonus: 0.34, price: 800_000, color: '#ef4444' },
  { id: 'turbo_buggy', name: 'Turbo Buggy', kind: 'vehicle', speedBonus: 0.52, price: 45_000_000, color: '#10b981' },
  { id: 'pony', name: 'Cloud Pony', kind: 'mount', speedBonus: 0.20, price: 18_000, color: '#f472b6' },
  { id: 'fox_mount', name: 'Amber Fox', kind: 'mount', speedBonus: 0.32, price: 320_000, color: '#fb923c' },
  { id: 'hoverboard', name: 'Star Hoverboard', kind: 'mount', speedBonus: 0.45, price: 15_000_000, color: '#a855f7' },
  { id: 'sky_glider', name: 'Sky Dragon', kind: 'mount', speedBonus: 0.62, price: 180_000_000, color: '#06b6d4' },
];

export function getPenLevelCost(level: number): number {
  if (level <= 1) return 0;
  return Math.round(150 * Math.pow(3.6, level - 2));
}

export function getPenSlots(penLevel: number, rebirths: number): number {
  return 6 + (penLevel - 1) * 2 + rebirths;
}

export const BASE_UPGRADE_DEFS = [
  {
    id: 'hatchSpeedLevel' as const,
    name: 'Hatch Speed',
    description: '+15% faster hatching per level',
    bonusPerLevel: '+15% Hatch',
    baseCost: 200,
    mult: 3.1,
    maxLevel: 12,
  },
  {
    id: 'autoCollectLevel' as const,
    name: 'Golden Touch',
    description: '+10% automatic pet income per level',
    bonusPerLevel: '+10% Income',
    baseCost: 400,
    mult: 3.4,
    maxLevel: 10,
  },
  {
    id: 'offlineLevel' as const,
    name: 'Offline Vault',
    description: '+10% offline rate (starts 50%, max 90% @ 8h)',
    bonusPerLevel: '+10% Offline',
    baseCost: 1_200,
    mult: 3.8,
    maxLevel: 4,
  },
  {
    id: 'shieldLevel' as const,
    name: 'Base Shield',
    description: 'Lock gate (60s + 15s/lvl, -25s CD/lvl)',
    bonusPerLevel: '+15s Lock',
    baseCost: 900,
    mult: 3.3,
    maxLevel: 5,
  },
  {
    id: 'carryStrengthLevel' as const,
    name: 'Carry Strength',
    description: '-10% heavy egg slowdown per level',
    bonusPerLevel: '-10% Weight',
    baseCost: 300,
    mult: 2.9,
    maxLevel: 8,
  },
];

export function getBaseUpgradeCost(baseCost: number, mult: number, currentLevel: number): number {
  return Math.round(baseCost * Math.pow(mult, currentLevel));
}

export function getRebirthRequirement(rebirths: number): { coins: number; speed: number } {
  return {
    coins: Math.round(50_000 * Math.pow(8, rebirths)),
    speed: Math.round(2_500 * Math.pow(5, rebirths)),
  };
}

export const FUSE_FEE_BY_ZONE = (zoneId: number) => Math.round(300 * Math.pow(6.5, zoneId - 1));
export const FUSE_ODDS = [
  { label: 'Same Rarity', chance: 50, color: '#3b82f6' },
  { label: '1 Tier Higher', chance: 28, color: '#a855f7' },
  { label: '2 Tiers Higher', chance: 7, color: '#f59e0b' },
  { label: '1 Tier Lower', chance: 15, color: '#94a3b8' },
];

export const NEST_CYCLE_DAY_SEC = 300; // 5 minutes
export const NEST_CYCLE_NIGHT_SEC = 20; // 20 second night
export const DROPPED_EGG_LIFETIME_SEC = 15;
export const BASE_SHIELD_DURATION_SEC = 60;
export const BASE_SHIELD_COOLDOWN_SEC = 300;
export const WELCOME_SPEED_GIFT = 10;

export const REDEEM_CODES: Record<string, { coins?: number; speed?: number; label: string }> = {
  EGGDASH: { coins: 500, speed: 50, label: '500 Coins + 50 Speed' },
  WELCOME: { coins: 250, label: '250 Coins' },
  FASTFEET: { speed: 150, label: '150 Speed' },
  GOLDNEST: { coins: 2000, speed: 200, label: '2K Coins + 200 Speed' },
};

export interface CalendarReward {
  day: number;
  label: string;
  kind: 'coins' | 'speed' | 'egg' | 'boost_income' | 'boost_speed' | 'trail' | 'skin' | 'potion' | 'mount';
  amount?: number;
}

export const CALENDAR_REWARDS: CalendarReward[] = [
  { day: 1, label: '500 Coins', kind: 'coins', amount: 500 },
  { day: 2, label: '150 Speed', kind: 'speed', amount: 150 },
  { day: 3, label: 'Meadow Egg', kind: 'egg', amount: 1 },
  { day: 4, label: '2.5K Coins', kind: 'coins', amount: 2500 },
  { day: 5, label: '2x Income (15m)', kind: 'boost_income', amount: 900 },
  { day: 6, label: '600 Speed', kind: 'speed', amount: 600 },
  { day: 7, label: 'Rare Lake Egg', kind: 'egg', amount: 2 },
  { day: 8, label: '15K Coins', kind: 'coins', amount: 15000 },
  { day: 9, label: 'Green Trail', kind: 'trail' },
  { day: 10, label: '2x Speed (15m)', kind: 'boost_speed', amount: 900 },
  { day: 11, label: 'Epic Desert Egg', kind: 'egg', amount: 3 },
  { day: 12, label: 'Gold Base Floor', kind: 'skin' },
  { day: 13, label: 'Mutation Potion', kind: 'potion', amount: 1 },
  { day: 14, label: 'Star Hoverboard', kind: 'mount' },
];

export const PLAYTIME_GIFTS = [
  { minutes: 5, coins: 300, speed: 50, label: '300 Coins + 50 Speed' },
  { minutes: 15, coins: 1_500, speed: 200, label: '1.5K Coins + 200 Speed' },
  { minutes: 30, coins: 6_000, speed: 600, label: '6K Coins + 600 Speed' },
  { minutes: 60, coins: 25_000, speed: 2_000, label: '25K Coins + 2K Speed' },
];

export const SPIN_REWARDS = [
  { label: '250 Coins', chance: 35, kind: 'coins' as const, amount: 250, color: '#facc15' },
  { label: '100 Speed', chance: 25, kind: 'speed' as const, amount: 100, color: '#38bdf8' },
  { label: '1.5K Coins', chance: 18, kind: 'coins' as const, amount: 1500, color: '#fb923c' },
  { label: '2x Income (5m)', chance: 10, kind: 'boost_income' as const, amount: 300, color: '#4ade80' },
  { label: '2x Speed (5m)', chance: 8, kind: 'boost_speed' as const, amount: 300, color: '#818cf8' },
  { label: '10K Coins!', chance: 4, kind: 'coins' as const, amount: 10000, color: '#f43f5e' },
];

export const DAILY_QUEST_TEMPLATES = [
  { id: 'steal_3', label: 'Steal 3 Eggs', target: 3, rewardCoins: 400, rewardSpeed: 60 },
  { id: 'hatch_2', label: 'Hatch 2 Pets', target: 2, rewardCoins: 600, rewardSpeed: 80 },
  { id: 'train_20', label: '20 Treadmill Steps', target: 20, rewardCoins: 350, rewardSpeed: 100 },
  { id: 'collect_1', label: 'Earn Auto Income (5s)', target: 5, rewardCoins: 200, rewardSpeed: 40 },
];
