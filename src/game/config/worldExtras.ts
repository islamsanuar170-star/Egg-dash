import { MutationId, PetArchetype, RarityId, WeatherType } from '../types';

export interface WeatherPreset {
  id: WeatherType;
  label: string;
  labelBn: string;
  particleColor: string;
  particleSize: number;
  fallSpeed: number;
  driftX: number;
  countHigh: number;
  countLow: number;
  fogNear: number;
  fogFar: number;
  lightMult: number;
}

export const WEATHER_PRESETS: Record<WeatherType, WeatherPreset> = {
  sunny: {
    id: 'sunny',
    label: 'Sunny',
    labelBn: 'রোদেলা',
    particleColor: '#fff5b8',
    particleSize: 0.25,
    fallSpeed: 0.4,
    driftX: 0.5,
    countHigh: 45,
    countLow: 15,
    fogNear: 56,
    fogFar: 175,
    lightMult: 1.05,
  },
  rain: {
    id: 'rain',
    label: 'Rain',
    labelBn: 'বৃষ্টি',
    particleColor: '#7dd3fc',
    particleSize: 0.22,
    fallSpeed: 22,
    driftX: 1.8,
    countHigh: 220,
    countLow: 65,
    fogNear: 46,
    fogFar: 145,
    lightMult: 0.85,
  },
  fog: {
    id: 'fog',
    label: 'Fog',
    labelBn: 'কুয়াশা',
    particleColor: '#d1fae5',
    particleSize: 0.55,
    fallSpeed: 0.7,
    driftX: 1.2,
    countHigh: 90,
    countLow: 30,
    fogNear: 32,
    fogFar: 112, // gentle enough so guardians remain clearly visible
    lightMult: 0.88,
  },
  snow: {
    id: 'snow',
    label: 'Snow',
    labelBn: 'তুষারপাত',
    particleColor: '#ffffff',
    particleSize: 0.34,
    fallSpeed: 3.8,
    driftX: 1.6,
    countHigh: 200,
    countLow: 60,
    fogNear: 48,
    fogFar: 155,
    lightMult: 0.96,
  },
  sandstorm: {
    id: 'sandstorm',
    label: 'Sandstorm',
    labelBn: 'বালুঝড়',
    particleColor: '#f5c06b',
    particleSize: 0.3,
    fallSpeed: 2.2,
    driftX: 12,
    countHigh: 180,
    countLow: 55,
    fogNear: 38,
    fogFar: 128,
    lightMult: 0.92,
  },
  ash: {
    id: 'ash',
    label: 'Ash Fall',
    labelBn: 'ছাইবৃষ্টি',
    particleColor: '#fb923c',
    particleSize: 0.28,
    fallSpeed: 3.2,
    driftX: 2.2,
    countHigh: 165,
    countLow: 50,
    fogNear: 40,
    fogFar: 132,
    lightMult: 0.88,
  },
  thunderstorm: {
    id: 'thunderstorm',
    label: 'Thunderstorm',
    labelBn: 'বজ্রঝড়',
    particleColor: '#bae6fd',
    particleSize: 0.26,
    fallSpeed: 26,
    driftX: 4.5,
    countHigh: 260,
    countLow: 75,
    fogNear: 42,
    fogFar: 135,
    lightMult: 0.72,
  },
  starshower: {
    id: 'starshower',
    label: 'Star Shower',
    labelBn: 'উল্কাবৃষ্টি',
    particleColor: '#fde68a',
    particleSize: 0.38,
    fallSpeed: 7.5,
    driftX: 3.5,
    countHigh: 130,
    countLow: 40,
    fogNear: 52,
    fogFar: 168,
    lightMult: 0.95,
  },
};

export const ZONE_WEATHER_MAP: Record<number, WeatherType> = {
  0: 'sunny',
  1: 'sunny',
  2: 'rain',
  3: 'sandstorm',
  4: 'rain',
  5: 'snow',
  6: 'ash',
  7: 'fog',
  8: 'fog',
  9: 'thunderstorm',
  10: 'starshower',
  11: 'sunny',
  12: 'starshower',
  13: 'fog',
  14: 'starshower',
};

export const SKY_STORM_CONFIG = {
  intervalSec: 1800, // every 30 minutes
  durationSec: 300, // lasts 5 minutes
  thunderMutationBonus: 0.14, // +14% chance for Thunder mutation during Sky Storm
  crystalSpawnCount: 6,
  crystalValue: 1,
  stormEggCost: 5, // Storm Crystals
  thunderPotionCost: 4, // Storm Crystals
  thunderPotionChance: 65, // %
  lightningMinSec: 5,
  lightningMaxSec: 11,
};

export const MUTATION_POTION_CONFIG = {
  defaultSuccessChance: 55, // %
  possibleMutations: ['silver', 'gold', 'rainbow', 'frost', 'thunder', 'toxic', 'galaxy', 'candy', 'bloom'] as MutationId[],
};

// Winter Event World
export interface WinterPetConfig {
  id: string;
  name: string;
  nameBn: string;
  rarity: RarityId;
  color: string;
  accentColor: string;
  archetype: PetArchetype;
  incomePerSec: number;
  sellPrice: number;
}

export const WINTER_EVENT_CONFIG = {
  enabled: true,
  name: 'Winter Wonderland',
  nameBn: 'শীতকালীন রাজ্য',
  candyMineCooldownSec: 2,
  candyMineMin: 3,
  candyMineMax: 8,
  bellConvertRate: 10, // 10 Candy -> 1 Snow Bell
  eggCostBells: 5,
  candyPotionCost: 8,
  candyPotionChance: 60,
  pets: [
    { id: 'winter_snowman', name: 'Mitten Snowman', nameBn: 'মিটেন স্নোম্যান', rarity: 'rare' as RarityId, color: '#f8fafc', accentColor: '#ef4444', archetype: 'bear' as PetArchetype, incomePerSec: 120, sellPrice: 2500 },
    { id: 'winter_ginger', name: 'Ginger Cub', nameBn: 'জিঞ্জার কাব', rarity: 'epic' as RarityId, color: '#b45309', accentColor: '#fef08a', archetype: 'hamster' as PetArchetype, incomePerSec: 360, sellPrice: 8000 },
    { id: 'winter_reindeer', name: 'Bell Reindeer', nameBn: 'বেল হরিণ', rarity: 'legendary' as RarityId, color: '#92400e', accentColor: '#38bdf8', archetype: 'calf' as PetArchetype, incomePerSec: 1200, sellPrice: 25000 },
  ],
};

// Boss Arena
export const BOSS_ARENA_CONFIG = {
  name: 'Rift Golem',
  nameBn: 'রিফ্ট গোলেম',
  baseHp: 120,
  baseDamage: 12,
  gearDamageBonus: 18,
  tokenRewardMin: 4,
  tokenRewardMax: 8,
  attackCooldownMs: 320,
  coinReward: 3500,
  shopItems: [
    { id: 'toxic_potion', name: 'Toxic Mutation Potion', costTokens: 6, chance: 60, mutation: 'toxic' as MutationId, desc: '60% chance to add Toxic (x2.75) to an unlocked pet.' },
    { id: 'boss_coins', name: 'Boss Coin Chest', costTokens: 4, coins: 15000, desc: 'Grants 15K Coins immediately.' },
    { id: 'boss_speed', name: 'Titan Speed Elixir', costTokens: 5, speed: 2500, desc: 'Grants 2.5K Speed immediately.' },
  ],
};

// Fishing Lagoon
export interface FishingRodConfig {
  id: string;
  name: string;
  price: number;
  pearlBonus: number;
  relicChance: number;
}

export const FISHING_CONFIG = {
  relicsNeededForSecret: 7,
  pearlPotionCost: 5,
  pearlPotionChance: 65,
  castCooldownSec: 1.5,
  rods: [
    { id: 'twig_rod', name: 'Twig Rod', price: 0, pearlBonus: 0, relicChance: 0.08 },
    { id: 'bamboo_rod', name: 'Bamboo Rod', price: 2500, pearlBonus: 0.1, relicChance: 0.14 },
    { id: 'crystal_rod', name: 'Crystal Rod', price: 35000, pearlBonus: 0.22, relicChance: 0.22 },
    { id: 'golden_rod', name: 'Golden Rod', price: 250000, pearlBonus: 0.35, relicChance: 0.32 },
  ] as FishingRodConfig[],
  baseCoinCatchMin: 40,
  baseCoinCatchMax: 160,
  pearlChance: 0.28,
};

// Alien 14th Zone
export const ALIEN_ZONE_CONFIG = {
  repairCoinCost: 150000,
  repairRelicsCost: 3, // Or pay 500K coins without relics
  repairAltCoinCost: 500000,
  eggCoinCost: 100000,
  galaxyPotionCostCoins: 250000,
  galaxyPotionChance: 60,
  zoneId: 14,
  name: 'Alien Orbit',
  nameBn: 'এলিয়েন কক্ষপথ',
};

// Bot Trading
export const TRADE_CONFIG = {
  countdownSec: 5,
};
