import { DAILY_QUEST_TEMPLATES, MUTATIONS, RARITIES, SIZE_BY_ID, WELCOME_SPEED_GIFT } from './config/economy';
import { PET_BY_ID } from './config/zones';
import { getTodayKey, safeNum } from './format';
import { OwnedPet, SaveData } from './types';

const SAVE_KEY = 'egg_dash_save_v1';
const BACKUP_KEY = 'egg_dash_save_backup_v1';
export const SAVE_VERSION = 1;

export function createDefaultSave(): SaveData {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    coins: 50,
    totalCoinsEarned: 50,
    speedStat: WELCOME_SPEED_GIFT,
    rebirths: 0,
    treadmillId: 'basic',
    ownedTreadmills: ['basic'],
    trailId: 'none',
    ownedTrails: ['none'],
    mountId: null,
    ownedMounts: [],
    ownedGear: [],
    equippedGearId: null,
    penLevel: 1,
    baseUpgrades: {
      hatchSpeedLevel: 0,
      autoCollectLevel: 0,
      offlineLevel: 0,
      shieldLevel: 0,
      carryStrengthLevel: 0,
    },
    pets: [],
    hatchingEggs: [],
    pendingCoins: 0,
    discoveredPets: [],
    claimedPetRewards: [],
    claimedZoneRewards: [],
    calendarDay: 0,
    lastCalendarClaimTime: 0,
    highestSeenTime: now,
    playtimeSec: 0,
    claimedPlaytimeGifts: [],
    lastSpinTime: 0,
    usedCodes: [],
    quests: DAILY_QUEST_TEMPLATES.map((q) => ({
      id: q.id,
      progress: 0,
      target: q.target,
      claimed: false,
    })),
    lastQuestResetDay: getTodayKey(now),
    stats: {
      eggsStolen: 0,
      eggsHatched: 0,
      timesCaught: 0,
      treadmillSteps: 0,
      petsFused: 0,
      rivalsBonked: 0,
    },
    customise: {
      themeId: 'sky',
      buttonStyleId: 'chunky',
      hatId: 'cap',
      outfitId: 'explorer',
      floorColorId: 'green',
      fenceColorId: 'brown',
      batSkinId: 'gold',
      language: 'en',
      graphicsQuality: 'high',
      cameraSensitivity: 1,
      buttonScale: 1,
      joystickScale: 1,
      swapControls: false,
      showMinimap: true,
      vibration: true,
      musicVolume: 0.35,
      sfxVolume: 0.6,
      musicMuted: false,
      sfxMuted: false,
    },
    tutorialDone: false,
    lastSavedAt: now,
    protectionRemainingSec: 300, // 5 minutes new player protection
    snowBells: 0,
    candy: 0,
    bossTokens: 0,
    stormCrystals: 0,
    pearls: 0,
    relics: 0,
    mutationPotions: 0,
    ownedRods: ['twig_rod'],
    equippedRodId: 'twig_rod',
    alienShipRepaired: false,
    bossWins: 0,
    catchesCount: 0,
    ownedHats: ['none', 'cap'],
    ownedOutfits: ['explorer'],
    ownedFloorColors: ['green', 'sky', 'white'],
    ownedFenceColors: ['brown', 'white'],
  };
}

export function computePetIncome(pet: Pick<OwnedPet, 'petId' | 'rarity' | 'size' | 'mutation'>, rebirths: number): number {
  const def = PET_BY_ID[pet.petId];
  const base = def ? def.incomePerSec : 1;
  const sizeMult = SIZE_BY_ID[pet.size]?.incomeMult ?? 1;
  const mutMult = MUTATIONS[pet.mutation]?.incomeMult ?? 1;
  const rebirthMult = 1 + rebirths * 0.05;
  const rarityMult = RARITIES[pet.rarity]?.incomeMult ?? 1;
  // Base pet income already scales by rarity ladder in zones.ts; apply gentle bonus for non-ladder rolls
  const defRarityMult = def ? (RARITIES[def.rarity]?.incomeMult ?? 1) : 1;
  const extraRarity = rarityMult / Math.max(0.01, defRarityMult);
  return Math.max(1, Math.round(base * Math.max(0.8, extraRarity) * sizeMult * mutMult * rebirthMult));
}

export function computeTotalIncomePerSec(save: SaveData): number {
  let total = 0;
  for (const pet of save.pets) {
    if (pet.state === 'pen') {
      total += safeNum(pet.incomePerSec, 0);
    }
  }
  const upgradeMult = 1 + Math.max(0, safeNum(save.baseUpgrades?.autoCollectLevel, 0)) * 0.1;
  return Math.round(safeNum(total * upgradeMult, 0));
}

export function sanitizeSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<SaveData>;
  const base = createDefaultSave();
  try {
    const merged: SaveData = {
      ...base,
      ...d,
      version: SAVE_VERSION,
      coins: safeNum(d.coins as number, base.coins),
      totalCoinsEarned: safeNum(d.totalCoinsEarned as number, base.totalCoinsEarned),
      speedStat: safeNum(d.speedStat as number, base.speedStat),
      rebirths: Math.max(0, Math.floor(safeNum(d.rebirths as number, 0))),
      penLevel: Math.min(20, Math.max(1, Math.floor(safeNum(d.penLevel as number, 1)))),
      pendingCoins: safeNum(d.pendingCoins as number, 0),
      calendarDay: Math.max(0, Math.floor(safeNum(d.calendarDay as number, 0))),
      lastCalendarClaimTime: safeNum(d.lastCalendarClaimTime as number, 0),
      highestSeenTime: Math.max(Date.now(), safeNum(d.highestSeenTime as number, Date.now())),
      playtimeSec: safeNum(d.playtimeSec as number, 0),
      lastSpinTime: safeNum(d.lastSpinTime as number, 0),
      lastSavedAt: safeNum(d.lastSavedAt as number, Date.now()),
      protectionRemainingSec: safeNum(d.protectionRemainingSec as number, 0),
      snowBells: Math.floor(safeNum(d.snowBells as number, 0)),
      candy: Math.floor(safeNum(d.candy as number, 0)),
      bossTokens: Math.floor(safeNum(d.bossTokens as number, 0)),
      stormCrystals: Math.floor(safeNum(d.stormCrystals as number, 0)),
      pearls: Math.floor(safeNum(d.pearls as number, 0)),
      relics: Math.floor(safeNum(d.relics as number, 0)),
      mutationPotions: Math.floor(safeNum(d.mutationPotions as number, 0)),
      ownedRods: Array.isArray(d.ownedRods) && d.ownedRods.length ? d.ownedRods : ['twig_rod'],
      equippedRodId: typeof d.equippedRodId === 'string' && d.equippedRodId ? d.equippedRodId : 'twig_rod',
      alienShipRepaired: Boolean(d.alienShipRepaired),
      bossWins: Math.floor(safeNum(d.bossWins as number, 0)),
      catchesCount: Math.floor(safeNum(d.catchesCount as number, 0)),
      ownedTreadmills: Array.isArray(d.ownedTreadmills) && d.ownedTreadmills.length ? d.ownedTreadmills : ['basic'],
      ownedTrails: Array.isArray(d.ownedTrails) && d.ownedTrails.length ? d.ownedTrails : ['none'],
      ownedMounts: Array.isArray(d.ownedMounts) ? d.ownedMounts : [],
      ownedGear: Array.isArray(d.ownedGear) ? d.ownedGear : [],
      ownedHats: Array.isArray(d.ownedHats) && d.ownedHats.length ? Array.from(new Set(['none', 'cap', ...d.ownedHats])) : ['none', 'cap'],
      ownedOutfits: Array.isArray(d.ownedOutfits) && d.ownedOutfits.length ? Array.from(new Set(['explorer', ...d.ownedOutfits])) : ['explorer'],
      ownedFloorColors: Array.isArray(d.ownedFloorColors) && d.ownedFloorColors.length ? Array.from(new Set(['green', 'sky', 'white', ...d.ownedFloorColors])) : ['green', 'sky', 'white'],
      ownedFenceColors: Array.isArray(d.ownedFenceColors) && d.ownedFenceColors.length ? Array.from(new Set(['brown', 'white', ...d.ownedFenceColors])) : ['brown', 'white'],
      pets: Array.isArray(d.pets)
        ? d.pets
            .filter((p) => p && p.state === 'pen' && p.petId && Boolean(PET_BY_ID[p.petId]))
            .map((p) => {
              const def = PET_BY_ID[p.petId];
              return {
                ...p,
                zoneId: def.zoneId,
                rarity: p.rarity && p.rarity in RARITIES ? p.rarity : def.rarity,
                size: p.size && p.size in SIZE_BY_ID ? p.size : 'normal',
                mutation: p.mutation && p.mutation in MUTATIONS ? p.mutation : 'none',
                locked: Boolean(p.locked),
                favorite: Boolean(p.favorite),
                acquiredAt: safeNum(p.acquiredAt, Date.now()),
              };
            })
        : [],
      hatchingEggs: Array.isArray(d.hatchingEggs)
        ? d.hatchingEggs
            .filter((e) => e && e.state === 'hatching' && e.petId && Boolean(PET_BY_ID[e.petId]))
            .map((e, idx) => {
              const def = PET_BY_ID[e.petId];
              const total = Math.max(1, safeNum(e.hatchTotalSec, 20));
              return {
                ...e,
                zoneId: safeNum(e.zoneId, def.zoneId) || def.zoneId,
                rarity: e.rarity && e.rarity in RARITIES ? e.rarity : def.rarity,
                size: e.size && e.size in SIZE_BY_ID ? e.size : 'normal',
                mutation: e.mutation && e.mutation in MUTATIONS ? e.mutation : 'none',
                hatchTotalSec: total,
                hatchRemainingSec: Math.min(total, safeNum(e.hatchRemainingSec, total)),
                slotIndex: idx,
                createdAt: safeNum(e.createdAt, Date.now()),
              };
            })
        : [],
      discoveredPets: Array.isArray(d.discoveredPets) ? d.discoveredPets : [],
      claimedPetRewards: Array.isArray(d.claimedPetRewards) ? d.claimedPetRewards : [],
      claimedZoneRewards: Array.isArray(d.claimedZoneRewards) ? d.claimedZoneRewards : [],
      claimedPlaytimeGifts: Array.isArray(d.claimedPlaytimeGifts) ? d.claimedPlaytimeGifts : [],
      usedCodes: Array.isArray(d.usedCodes) ? d.usedCodes : [],
      baseUpgrades: {
        hatchSpeedLevel: Math.floor(safeNum(d.baseUpgrades?.hatchSpeedLevel ?? 0, base.baseUpgrades.hatchSpeedLevel)),
        autoCollectLevel: Math.floor(safeNum(d.baseUpgrades?.autoCollectLevel ?? 0, base.baseUpgrades.autoCollectLevel)),
        offlineLevel: Math.floor(safeNum(d.baseUpgrades?.offlineLevel ?? 0, base.baseUpgrades.offlineLevel)),
        shieldLevel: Math.floor(safeNum(d.baseUpgrades?.shieldLevel ?? 0, base.baseUpgrades.shieldLevel)),
        carryStrengthLevel: Math.floor(safeNum(d.baseUpgrades?.carryStrengthLevel ?? 0, base.baseUpgrades.carryStrengthLevel)),
      },
      stats: {
        eggsStolen: Math.floor(safeNum(d.stats?.eggsStolen ?? 0, 0)),
        eggsHatched: Math.floor(safeNum(d.stats?.eggsHatched ?? 0, 0)),
        timesCaught: Math.floor(safeNum(d.stats?.timesCaught ?? 0, 0)),
        treadmillSteps: Math.floor(safeNum(d.stats?.treadmillSteps ?? 0, 0)),
        petsFused: Math.floor(safeNum(d.stats?.petsFused ?? 0, 0)),
        rivalsBonked: Math.floor(safeNum(d.stats?.rivalsBonked ?? 0, 0)),
      },
      customise: {
        ...base.customise,
        ...(d.customise ?? {}),
        musicVolume: Math.max(0, Math.min(1, safeNum(d.customise?.musicVolume ?? base.customise.musicVolume, base.customise.musicVolume))),
        sfxVolume: Math.max(0, Math.min(1, safeNum(d.customise?.sfxVolume ?? base.customise.sfxVolume, base.customise.sfxVolume))),
        cameraSensitivity: Math.max(0.3, Math.min(2.5, safeNum(d.customise?.cameraSensitivity ?? base.customise.cameraSensitivity, base.customise.cameraSensitivity))),
        buttonScale: Math.max(0.7, Math.min(1.4, safeNum(d.customise?.buttonScale ?? base.customise.buttonScale ?? 1, base.customise.buttonScale ?? 1))),
        joystickScale: Math.max(0.7, Math.min(1.4, safeNum(d.customise?.joystickScale ?? base.customise.joystickScale ?? 1, base.customise.joystickScale ?? 1))),
        language: d.customise?.language === 'bn' ? 'bn' : 'en',
        graphicsQuality: d.customise?.graphicsQuality === 'low' ? 'low' : 'high',
      },
      quests: DAILY_QUEST_TEMPLATES.map((tpl) => {
        const savedQ = Array.isArray(d.quests) ? d.quests.find((q) => q && q.id === tpl.id) : undefined;
        return {
          id: tpl.id,
          progress: Math.min(tpl.target, Math.floor(safeNum(savedQ?.progress ?? 0, 0))),
          target: tpl.target,
          claimed: Boolean(savedQ?.claimed),
        };
      }),
    };

    // Ensure currently equipped cosmetics remain owned for migrated saves
    if (merged.customise.hatId && !merged.ownedHats.includes(merged.customise.hatId)) {
      merged.ownedHats.push(merged.customise.hatId);
    }
    if (merged.customise.outfitId && !merged.ownedOutfits.includes(merged.customise.outfitId)) {
      merged.ownedOutfits.push(merged.customise.outfitId);
    }
    if (merged.customise.floorColorId && !merged.ownedFloorColors.includes(merged.customise.floorColorId)) {
      merged.ownedFloorColors.push(merged.customise.floorColorId);
    }
    if (merged.customise.fenceColorId && !merged.ownedFenceColors.includes(merged.customise.fenceColorId)) {
      merged.ownedFenceColors.push(merged.customise.fenceColorId);
    }

    // Automatically fold any legacy pendingCoins directly into coins
    if (merged.pendingCoins > 0) {
      merged.coins = safeNum(merged.coins + merged.pendingCoins);
      merged.totalCoinsEarned = safeNum(merged.totalCoinsEarned + merged.pendingCoins);
      merged.pendingCoins = 0;
    }

    // Guard clock reset for daily quests
    const today = getTodayKey();
    if (merged.lastQuestResetDay !== today && Date.now() >= merged.highestSeenTime - 60_000) {
      merged.lastQuestResetDay = today;
      merged.quests = DAILY_QUEST_TEMPLATES.map((q) => ({
        id: q.id,
        progress: 0,
        target: q.target,
        claimed: false,
      }));
    }

    // Recompute pet incomes safely
    for (const pet of merged.pets) {
      pet.incomePerSec = computePetIncome(pet, merged.rebirths);
      pet.sellPrice = Math.max(15, Math.round((PET_BY_ID[pet.petId]?.sellPrice ?? 15) * (SIZE_BY_ID[pet.size]?.incomeMult ?? 1)));
    }

    return merged;
  } catch {
    return null;
  }
}

export function loadSave(): { data: SaveData; offlineCoins: number; awaySec: number } {
  let loaded: SaveData | null = null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) loaded = sanitizeSave(JSON.parse(raw));
  } catch {
    loaded = null;
  }
  if (!loaded) {
    try {
      const backup = localStorage.getItem(BACKUP_KEY);
      if (backup) loaded = sanitizeSave(JSON.parse(backup));
    } catch {
      loaded = null;
    }
  }
  if (!loaded) {
    return { data: createDefaultSave(), offlineCoins: 0, awaySec: 0 };
  }

  const now = Date.now();
  const clockRolledBack = now < loaded.highestSeenTime - 60_000;
  const safeNow = Math.max(now, loaded.highestSeenTime);
  const rawAwaySec = clockRolledBack ? 0 : Math.max(0, (now - loaded.lastSavedAt) / 1000);
  // Always allow up to 8 hours of offline earnings; base 50%, +10% per Offline Vault level (max 90%)
  const maxOfflineSec = 8 * 3600;
  const awaySec = Math.min(rawAwaySec, maxOfflineSec);
  const offlineRate = Math.min(0.9, 0.5 + Math.max(0, safeNum(loaded.baseUpgrades.offlineLevel, 0)) * 0.1);

  // Advance hatching timers while app was closed
  const hatchSpeedMult = 1 + loaded.baseUpgrades.hatchSpeedLevel * 0.15;
  for (const egg of loaded.hatchingEggs) {
    egg.hatchRemainingSec = Math.max(0, egg.hatchRemainingSec - rawAwaySec * hatchSpeedMult);
  }

  const incomePerSec = computeTotalIncomePerSec(loaded);
  const offlineCoins =
    !clockRolledBack && awaySec >= 15 && incomePerSec > 0
      ? Math.floor(incomePerSec * awaySec * offlineRate)
      : 0;

  loaded.highestSeenTime = safeNow;
  loaded.lastSavedAt = clockRolledBack ? Math.max(now, loaded.lastSavedAt) : now;
  if (offlineCoins > 0) {
    loaded.coins = safeNum(loaded.coins + offlineCoins);
    loaded.totalCoinsEarned = safeNum(loaded.totalCoinsEarned + offlineCoins);
  }

  return { data: loaded, offlineCoins, awaySec };
}

export function writeSave(data: SaveData): void {
  try {
    const now = Date.now();
    data.lastSavedAt = now;
    data.highestSeenTime = Math.max(data.highestSeenTime || 0, now);
    const json = JSON.stringify(data);
    const prev = localStorage.getItem(SAVE_KEY);
    if (prev && prev.length > 20) {
      localStorage.setItem(BACKUP_KEY, prev);
    }
    localStorage.setItem(SAVE_KEY, json);
  } catch {
    // Storage quota or private mode; silently keep running
  }
}

export function clearSave(): SaveData {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(BACKUP_KEY);
  } catch {
    // ignore
  }
  const fresh = createDefaultSave();
  writeSave(fresh);
  return fresh;
}
