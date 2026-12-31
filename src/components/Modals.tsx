import { useEffect, useRef, useState } from 'react';
import {
  Bike,
  Check,
  Flame,
  Home,
  Lock,
  Palette,
  Shield,
  Sparkles,
  Swords,
  Unlock,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { CHARACTER_HATS, CHARACTER_OUTFITS, COLOR_SWATCHES, I18N } from '../game/config/customise';
import {
  BASE_UPGRADE_DEFS,
  CALENDAR_REWARDS,
  DAILY_QUEST_TEMPLATES,
  FUSE_FEE_BY_ZONE,
  FUSE_ODDS,
  GEAR_ITEMS,
  getBaseUpgradeCost,
  getPenLevelCost,
  getPenSlots,
  getRebirthRequirement,
  MOUNTS,
  MUTATIONS,
  PLAYTIME_GIFTS,
  RARITIES,
  SIZE_BY_ID,
  SPIN_REWARDS,
  TRAILS,
  TREADMILLS,
} from '../game/config/economy';
import { RIVALS } from '../game/config/rivals';
import {
  ALIEN_ZONE_CONFIG,
  BOSS_ARENA_CONFIG,
  FISHING_CONFIG,
  SKY_STORM_CONFIG,
  TRADE_CONFIG,
  WINTER_EVENT_CONFIG,
} from '../game/config/worldExtras';
import { ALIEN_ZONE, PET_BY_ID, ZONES } from '../game/config/zones';
import { EggDashEngine } from '../game/engine';
import { formatShort, formatTime } from '../game/format';
import { ActiveModalType, GameSnapshot } from '../game/types';

interface ModalsProps {
  active: ActiveModalType;
  snap: GameSnapshot;
  engine: EggDashEngine | null;
  onClose: () => void;
  onSwitchModal: (m: ActiveModalType) => void;
}

type ShopCategory = 'trails' | 'treadmill' | 'base' | 'gear' | 'mounts' | 'skins' | 'storm';

function mapIncomingShopTab(tab?: ActiveModalType['shopTab']): ShopCategory {
  if (tab === 'treadmills') return 'treadmill';
  if (tab === 'pen' || tab === 'upgrades') return 'base';
  if (tab === 'vehicles' || tab === 'mounts') return 'mounts';
  if (tab === 'gear') return 'gear';
  if (tab === 'skins') return 'skins';
  if (tab === 'storm') return 'storm';
  return 'trails';
}

function getHeaderPillStyle(type: ActiveModalType['type']): string {
  if (type === 'shops') return 'from-violet-400 to-purple-600';
  if (type === 'index') return 'from-blue-400 to-blue-600';
  if (type === 'pen') return 'from-emerald-400 to-green-600';
  if (type === 'fuse') return 'from-pink-400 to-rose-600';
  if (type === 'rebirth') return 'from-purple-400 to-fuchsia-700';
  if (type === 'daily') return 'from-amber-400 to-orange-500';
  if (type === 'winter') return 'from-cyan-400 to-sky-600';
  if (type === 'boss') return 'from-red-500 to-rose-700';
  if (type === 'fishing') return 'from-teal-400 to-cyan-700';
  if (type === 'alien') return 'from-indigo-500 to-purple-700';
  if (type === 'trade') return 'from-emerald-400 to-teal-600';
  return 'from-slate-500 to-slate-700';
}

function PetFaceIcon({ color, accent }: { color: string; accent: string }) {
  return (
    <svg viewBox="0 0 64 64" className="mx-auto h-12 w-12 shrink-0 drop-shadow-[0_3px_0_rgba(30,27,75,0.28)]">
      <circle cx="32" cy="32" r="24" fill={color} stroke="#1e1b4b" strokeWidth="4" />
      <circle cx="32" cy="36" r="14" fill={accent} opacity="0.28" />
      <ellipse cx="24" cy="30" rx="3.5" ry="5" fill="#1e1b4b" />
      <ellipse cx="40" cy="30" rx="3.5" ry="5" fill="#1e1b4b" />
      <circle cx="22.8" cy="28" r="1.3" fill="#ffffff" />
      <circle cx="38.8" cy="28" r="1.3" fill="#ffffff" />
    </svg>
  );
}

const SHORT_BIOME_NAMES: Record<number, string> = {
  1: 'Meadow',
  2: 'Lake',
  3: 'Desert',
  4: 'Jungle',
  5: 'Frost',
  6: 'Volcano',
  7: 'Ocean',
  8: 'Dino',
  9: 'Storm',
  10: 'Starfield',
  11: 'Blossom',
  12: 'Sky',
  13: 'Forest',
};

const CARD_PALETTE = ['#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#64748b', '#ec4899'];

export function Modals({ active, snap, engine, onClose, onSwitchModal }: ModalsProps) {
  const [feedback, setFeedback] = useState('');
  const [feedbackTone, setFeedbackTone] = useState<'ok' | 'warn'>('ok');
  const [shopCat, setShopCat] = useState<ShopCategory>(() => mapIncomingShopTab(active.shopTab));
  const [indexZoneId, setIndexZoneId] = useState<number>(1);
  const [codeInput, setCodeInput] = useState('');
  const [sortBy, setSortBy] = useState<'income' | 'rarity'>('income');
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [claimPop, setClaimPop] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);
  const claimPopTimerRef = useRef<number | null>(null);
  const bossLastHitRef = useRef<number>(0);

  // Boss Arena local HP
  const [bossHp, setBossHp] = useState(BOSS_ARENA_CONFIG.baseHp);
  // Bot Trading state (double confirm + 5s countdown)
  const [tradeBotId, setTradeBotId] = useState(RIVALS[0].id);
  const [tradePlayerPetUid, setTradePlayerPetUid] = useState('');
  const [tradeBotPetId, setTradeBotPetId] = useState(ZONES[0].pets[0].id);
  const [tradeStep, setTradeStep] = useState<0 | 1 | 2>(0);
  const [tradeCountdown, setTradeCountdown] = useState(0);

  const showFeedback = (msg: string) => {
    if (!msg) return;
    const lower = msg.toLowerCase();
    setFeedbackTone(
      lower.includes('not enough') ||
        lower.includes('need ') ||
        lower.includes('fizzled') ||
        lower.includes('full') ||
        lower.includes('invalid') ||
        lower.includes('reeling')
        ? 'warn'
        : 'ok'
    );
    setFeedback(msg);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback('');
      feedbackTimerRef.current = null;
    }, 2500);
  };

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      if (claimPopTimerRef.current !== null) window.clearTimeout(claimPopTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (active.type === 'shops' && active.shopTab) {
      setShopCat(mapIncomingShopTab(active.shopTab));
    }
    if (active.type !== 'trade') {
      setTradeStep(0);
      setTradeCountdown(0);
    }
  }, [active.type, active.shopTab]);

  useEffect(() => {
    if (tradeStep !== 2 || tradeCountdown <= 0) return;
    const tId = window.setTimeout(() => {
      if (tradeCountdown === 1) {
        if (engine && tradePlayerPetUid) {
          const msg = engine.executeBotTrade(tradePlayerPetUid, tradeBotId, tradeBotPetId);
          showFeedback(msg);
        }
        setTradeStep(0);
        setTradeCountdown(0);
        setTradePlayerPetUid('');
      } else {
        setTradeCountdown((c) => c - 1);
      }
    }, 1000);
    return () => window.clearTimeout(tId);
  }, [tradeStep, tradeCountdown, engine, tradePlayerPetUid, tradeBotId, tradeBotPetId]);

  if (active.type === 'none' || !engine) return null;
  const save = snap.saveData;
  const lang = save.customise.language;
  const t = I18N[lang];

  const notify = showFeedback;

  const titleText =
    active.type === 'shops'
      ? 'SHOP'
      : active.type === 'index'
        ? 'PET INDEX'
        : active.type === 'pen'
          ? `${t.pen.toUpperCase()} (${snap.petCount}/${snap.penSlots})`
          : active.type === 'fuse'
            ? t.fuse.toUpperCase()
            : active.type === 'rebirth'
              ? t.rebirth.toUpperCase()
              : active.type === 'daily'
                ? t.daily.toUpperCase()
                : active.type === 'quests'
                  ? t.quests.toUpperCase()
                  : active.type === 'customise'
                    ? t.customise.toUpperCase()
                    : active.type === 'settings'
                      ? t.settings.toUpperCase()
                      : active.type === 'winter'
                        ? (lang === 'bn' ? WINTER_EVENT_CONFIG.nameBn : WINTER_EVENT_CONFIG.name).toUpperCase()
                        : active.type === 'boss'
                          ? (lang === 'bn' ? BOSS_ARENA_CONFIG.nameBn : 'BOSS ARENA').toUpperCase()
                          : active.type === 'fishing'
                            ? 'FISHING LAGOON'
                            : active.type === 'alien'
                              ? (lang === 'bn' ? ALIEN_ZONE_CONFIG.nameBn : ALIEN_ZONE_CONFIG.name).toUpperCase()
                              : active.type === 'trade'
                                ? 'BOT TRADING'
                                : 'PAUSED';

  const pillGrad = getHeaderPillStyle(active.type);

  // Selected biome data for PET INDEX
  const activeZone = ZONES.find((z) => z.id === indexZoneId) ?? ZONES[0];
  const zoneFoundCount = activeZone.pets.filter((p) => save.discoveredPets.includes(p.id)).length;
  const totalZonePets = activeZone.pets.length;
  const zoneAllFound = zoneFoundCount === totalZonePets;
  const zoneClaimed = save.claimedZoneRewards.includes(activeZone.id);

  return (
    <div
      className="game-modal-backdrop fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4"
      style={{ backgroundColor: 'rgba(20, 14, 52, 0.78)' }}
      onClick={onClose}
    >
      {/* Cream Rounded Frame matching menu_shop.png & menu_index.png with Floating Header Pill + Red Corner X */}
      <div
        className="game-modal-card relative mt-3 flex max-h-[88vh] w-full max-w-3xl flex-col rounded-[28px] border-[4px] border-[#1e1b4b] bg-[#fffaf0] pt-6 shadow-[0_10px_0_rgba(30,27,75,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Header Pill */}
        <div
          className={`absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-[4px] border-[#1e1b4b] bg-gradient-to-b ${pillGrad} px-8 py-1.5 shadow-[0_5px_0_#1e1b4b] whitespace-nowrap`}
        >
          <h2 className="game-text-outline font-display text-lg font-bold tracking-wide text-white sm:text-2xl">
            {titleText}
          </h2>
        </div>

        {/* Red Corner X Close Button */}
        <button
          onClick={onClose}
          className="egg-btn absolute -right-2.5 -top-2.5 z-20 flex h-11 w-11 items-center justify-center rounded-2xl border-[4px] border-[#1e1b4b] bg-gradient-to-b from-rose-400 to-red-600 text-white shadow-[0_4px_0_#1e1b4b]"
          aria-label={t.close}
        >
          <X className="h-6 w-6 stroke-[3]" />
        </button>

        {/* Inline Feedback Toast */}
        {feedback && (
          <div
            className={`mx-4 mb-2 rounded-xl border-2 border-[#1e1b4b] px-4 py-1 text-center text-xs font-extrabold ${
              feedbackTone === 'warn' ? 'bg-rose-500 text-white' : 'bg-emerald-400 text-[#1e1b4b]'
            }`}
          >
            {feedback}
          </div>
        )}

        {/* ===== SHOP (menu_shop.png: Left Coloured Side Tabs + Colourful Card Grid) ===== */}
        {active.type === 'shops' && (
          <div className="flex min-h-0 flex-1 gap-3 overflow-hidden px-3 pb-4 pt-1 sm:gap-4 sm:px-5 sm:pb-5">
            {/* Left Vertical Side Tabs */}
            <div className="egg-scroll flex w-[92px] shrink-0 flex-col gap-2 overflow-y-auto pr-0.5 sm:w-[126px]">
              {(
                [
                  { id: 'trails', label: 'Trails', bg: 'from-cyan-400 to-sky-600' },
                  { id: 'treadmill', label: 'Treadmill', bg: 'from-emerald-400 to-green-600' },
                  { id: 'base', label: 'Base', bg: 'from-amber-400 to-orange-500' },
                  { id: 'gear', label: 'Gear', bg: 'from-rose-400 to-red-600' },
                  { id: 'mounts', label: 'Mounts', bg: 'from-violet-400 to-purple-600' },
                  { id: 'skins', label: 'Skins', bg: 'from-pink-400 to-fuchsia-600' },
                  { id: 'storm', label: `Storm (${save.stormCrystals})`, bg: 'from-indigo-400 to-blue-700' },
                ] as const
              ).map((tab) => {
                const isActive = shopCat === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      engine.playButton();
                      setShopCat(tab.id);
                    }}
                    className={`egg-btn flex h-10 shrink-0 items-center justify-center rounded-xl border-[3px] border-[#1e1b4b] bg-gradient-to-b ${tab.bg} px-2 font-display text-xs font-bold text-white shadow-[0_3px_0_#1e1b4b] sm:h-11 sm:text-sm ${
                      isActive ? 'ring-2 ring-amber-300 ring-offset-1 brightness-110' : 'opacity-85'
                    }`}
                  >
                    <span className="game-text-outline truncate">{tab.label}</span>
                  </button>
                );
              })}

              <div className="mt-auto rounded-xl border-2 border-[#1e1b4b] bg-amber-300 px-1.5 py-1 text-center font-mono text-[10px] font-extrabold tabular-nums text-[#1e1b4b]">
                $ {formatShort(snap.coins)}
              </div>
            </div>

            {/* Right Card Grid */}
            <div className="egg-scroll flex-1 overflow-y-auto pr-1">
              {shopCat === 'trails' && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {TRAILS.filter((tr) => tr.id !== 'none').map((tr) => {
                    const owned = save.ownedTrails.includes(tr.id);
                    const equipped = save.trailId === tr.id;
                    return (
                      <div
                        key={tr.id}
                        className="flex flex-col items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] p-3 text-center shadow-[0_4px_0_#1e1b4b]"
                        style={{ backgroundColor: tr.color }}
                      >
                        <div className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#1e1b4b] bg-white">
                          <Zap className="h-6 w-6 text-[#1e1b4b]" />
                        </div>
                        <div className="game-text-outline my-1.5 font-display text-sm font-bold leading-tight text-white">
                          {tr.name} x{tr.multiplier}
                        </div>
                        <button
                          onClick={() => notify(engine.buyOrEquipTrail(tr.id))}
                          className={`egg-btn w-full rounded-full border-[3px] border-[#1e1b4b] py-1.5 font-display text-xs font-bold shadow-[0_2px_0_#1e1b4b] ${
                            equipped
                              ? 'bg-emerald-300 text-[#1e1b4b]'
                              : owned
                                ? 'bg-white text-[#1e1b4b]'
                                : 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#1e1b4b]'
                          }`}
                        >
                          {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY $${formatShort(tr.price)}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopCat === 'treadmill' && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {TREADMILLS.map((tm, idx) => {
                    const owned = save.ownedTreadmills.includes(tm.id);
                    const equipped = save.treadmillId === tm.id;
                    return (
                      <div
                        key={tm.id}
                        className="flex flex-col items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] p-3 text-center shadow-[0_4px_0_#1e1b4b]"
                        style={{ backgroundColor: tm.color }}
                      >
                        <div className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#1e1b4b] bg-white font-display text-sm font-bold text-[#1e1b4b]">
                          L{idx + 1}
                        </div>
                        <div className="game-text-outline mt-1.5 font-display text-sm font-bold leading-tight text-white">
                          {tm.name}
                        </div>
                        <div className="mb-1.5 text-[10px] font-extrabold text-[#1e1b4b]/85 bg-white/80 rounded-full px-2">
                          +{formatShort(tm.speedPerStep)}/step
                        </div>
                        <button
                          onClick={() => notify(engine.buyOrEquipTreadmill(tm.id))}
                          className={`egg-btn w-full rounded-full border-[3px] border-[#1e1b4b] py-1.5 font-display text-xs font-bold shadow-[0_2px_0_#1e1b4b] ${
                            equipped
                              ? 'bg-emerald-300 text-[#1e1b4b]'
                              : owned
                                ? 'bg-white text-[#1e1b4b]'
                                : 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#1e1b4b]'
                          }`}
                        >
                          {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : tm.price === 0 ? 'FREE' : `BUY $${formatShort(tm.price)}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopCat === 'base' && (
                <div className="space-y-3">
                  {/* Pen Level Hero Card */}
                  <div className="flex flex-col items-center justify-between gap-2 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-r from-lime-300 to-emerald-300 p-3 shadow-[0_4px_0_#1e1b4b] sm:flex-row">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#1e1b4b] bg-white">
                        <Home className="h-6 w-6 text-emerald-700" />
                      </div>
                      <div>
                        <div className="font-display text-base font-bold text-[#1e1b4b]">
                          Pen Level {save.penLevel}/20
                        </div>
                        <div className="text-xs font-bold text-[#1e1b4b]/80">
                          {getPenSlots(save.penLevel, save.rebirths)} Slots · +${formatShort(snap.incomePerSec)}/s AUTO
                        </div>
                      </div>
                    </div>
                    {save.penLevel < 20 ? (
                      <button
                        onClick={() => notify(engine.upgradePenLevel())}
                        className="egg-btn rounded-full border-[3px] border-[#1e1b4b] bg-gradient-to-b from-amber-300 to-amber-500 px-5 py-2 font-display text-xs font-bold text-[#1e1b4b] shadow-[0_2px_0_#1e1b4b]"
                      >
                        BUY ${formatShort(getPenLevelCost(save.penLevel + 1))}
                      </button>
                    ) : (
                      <span className="rounded-full border-[3px] border-[#1e1b4b] bg-emerald-400 px-4 py-1.5 font-display text-xs font-bold text-[#1e1b4b]">
                        MAX
                      </span>
                    )}
                  </div>

                  {/* Base Upgrades Grid */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {BASE_UPGRADE_DEFS.map((u, idx) => {
                      const lvl = save.baseUpgrades[u.id];
                      const cost = getBaseUpgradeCost(u.baseCost, u.mult, lvl);
                      const maxed = lvl >= u.maxLevel;
                      return (
                        <div
                          key={u.id}
                          className="flex flex-col items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] p-3 text-center shadow-[0_4px_0_#1e1b4b]"
                          style={{ backgroundColor: CARD_PALETTE[idx % CARD_PALETTE.length] }}
                        >
                          <div className="flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-[#1e1b4b] bg-white font-display text-xs font-bold text-[#1e1b4b]">
                            {lvl}/{u.maxLevel}
                          </div>
                          <div className="game-text-outline mt-1.5 font-display text-xs font-bold leading-tight text-white">
                            {u.name}
                          </div>
                          <div className="mb-1.5 mt-0.5 rounded-full bg-white/85 px-2 text-[9px] font-extrabold text-[#1e1b4b]">
                            {maxed ? 'MAX' : u.bonusPerLevel}
                          </div>
                          <button
                            disabled={maxed}
                            onClick={() => notify(engine.buyBaseUpgrade(u.id))}
                            className={`egg-btn w-full rounded-full border-[3px] border-[#1e1b4b] py-1.5 font-display text-xs font-bold shadow-[0_2px_0_#1e1b4b] ${
                              maxed
                                ? 'bg-emerald-300 text-[#1e1b4b]'
                                : 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#1e1b4b]'
                            }`}
                          >
                            {maxed ? 'MAX' : `BUY $${formatShort(cost)}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {shopCat === 'gear' && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {GEAR_ITEMS.map((g, idx) => {
                    const owned = save.ownedGear.includes(g.id);
                    const equipped = save.equippedGearId === g.id;
                    return (
                      <div
                        key={g.id}
                        className="flex flex-col items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] p-3 text-center shadow-[0_4px_0_#1e1b4b]"
                        style={{ backgroundColor: CARD_PALETTE[idx % CARD_PALETTE.length] }}
                      >
                        <div className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#1e1b4b] bg-white font-display text-lg font-bold text-[#1e1b4b]">
                          {g.name.charAt(0)}
                        </div>
                        <div className="game-text-outline mt-1.5 font-display text-sm font-bold leading-tight text-white">
                          {g.name}
                        </div>
                        <div className="mb-1.5 text-[10px] font-bold text-white/90">{g.cooldownSec}s CD</div>
                        <button
                          onClick={() => notify(engine.buyOrEquipGear(g.id))}
                          className={`egg-btn w-full rounded-full border-[3px] border-[#1e1b4b] py-1.5 font-display text-xs font-bold shadow-[0_2px_0_#1e1b4b] ${
                            equipped
                              ? 'bg-emerald-300 text-[#1e1b4b]'
                              : owned
                                ? 'bg-white text-[#1e1b4b]'
                                : 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#1e1b4b]'
                          }`}
                        >
                          {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY $${formatShort(g.price)}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopCat === 'mounts' && (
                <div className="space-y-2.5">
                  <div className="rounded-xl border-2 border-[#1e1b4b]/20 bg-amber-100 px-3 py-1 text-center text-[11px] font-extrabold text-[#1e1b4b]">
                    Vehicles & Mounts automatically turn off while carrying an egg.
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {MOUNTS.map((m) => {
                      const owned = save.ownedMounts.includes(m.id);
                      const equipped = save.mountId === m.id;
                      return (
                        <div
                          key={m.id}
                          className="flex flex-col items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] p-3 text-center shadow-[0_4px_0_#1e1b4b]"
                          style={{ backgroundColor: m.color }}
                        >
                          <div className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#1e1b4b] bg-white">
                            <Bike className="h-6 w-6 text-[#1e1b4b]" />
                          </div>
                          <div className="game-text-outline mt-1.5 font-display text-xs font-bold leading-tight text-white">
                            {m.name}
                          </div>
                          <div className="mb-1.5 mt-0.5 rounded-full bg-white/85 px-2 text-[9px] font-extrabold uppercase text-[#1e1b4b]">
                            {m.kind} · +{Math.round(m.speedBonus * 100)}%
                          </div>
                          <button
                            onClick={() => notify(engine.buyOrEquipMount(m.id))}
                            className={`egg-btn w-full rounded-full border-[3px] border-[#1e1b4b] py-1.5 font-display text-xs font-bold shadow-[0_2px_0_#1e1b4b] ${
                              equipped
                                ? 'bg-emerald-300 text-[#1e1b4b]'
                                : owned
                                  ? 'bg-white text-[#1e1b4b]'
                                  : 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#1e1b4b]'
                            }`}
                          >
                            {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY $${formatShort(m.price)}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {shopCat === 'skins' && (
                <div className="space-y-3">
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-xs font-extrabold uppercase text-slate-600">
                      <Sparkles className="h-3.5 w-3.5" /> Hats
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {CHARACTER_HATS.map((h, idx) => {
                        const owned = save.ownedHats.includes(h.id) || h.price === 0;
                        const eq = save.customise.hatId === h.id;
                        return (
                          <div
                            key={h.id}
                            className="flex flex-col items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] p-2.5 text-center shadow-[0_3px_0_#1e1b4b]"
                            style={{ backgroundColor: CARD_PALETTE[idx % CARD_PALETTE.length] }}
                          >
                            <div className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-[#1e1b4b] bg-white font-display text-sm font-bold text-[#1e1b4b]">
                              {h.label.charAt(0)}
                            </div>
                            <div className="game-text-outline my-1 font-display text-xs font-bold text-white">
                              {h.label}
                            </div>
                            <button
                              onClick={() => notify(engine.buyOrEquipHat(h.id))}
                              className={`egg-btn w-full rounded-full border-2 border-[#1e1b4b] py-1 font-display text-[11px] font-bold ${
                                eq ? 'bg-emerald-300' : owned ? 'bg-white' : 'bg-amber-300'
                              }`}
                            >
                              {eq ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY $${formatShort(h.price)}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center gap-1 text-xs font-extrabold uppercase text-slate-600">
                      <Palette className="h-3.5 w-3.5" /> Outfits
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {CHARACTER_OUTFITS.map((o) => {
                        const owned = save.ownedOutfits.includes(o.id) || o.price === 0;
                        const eq = save.customise.outfitId === o.id;
                        return (
                          <div
                            key={o.id}
                            className="flex flex-col items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] p-2.5 text-center shadow-[0_3px_0_#1e1b4b]"
                            style={{ backgroundColor: o.color }}
                          >
                            <div className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-[#1e1b4b] bg-white font-display text-sm font-bold text-[#1e1b4b]">
                              {o.label.charAt(0)}
                            </div>
                            <div className="game-text-outline my-1 font-display text-xs font-bold text-white">
                              {o.label}
                            </div>
                            <button
                              onClick={() => notify(engine.buyOrEquipOutfit(o.id))}
                              className={`egg-btn w-full rounded-full border-2 border-[#1e1b4b] py-1 font-display text-[11px] font-bold ${
                                eq ? 'bg-emerald-300' : owned ? 'bg-white' : 'bg-amber-300'
                              }`}
                            >
                              {eq ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY $${formatShort(o.price)}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 text-xs font-extrabold uppercase text-slate-600">Base Floor Colours</div>
                    <div className="flex flex-wrap gap-1.5">
                      {COLOR_SWATCHES.map((c) => {
                        const owned = save.ownedFloorColors.includes(c.id) || c.price === 0;
                        const eq = save.customise.floorColorId === c.id;
                        return (
                          <button
                            key={c.id}
                            onClick={() => notify(engine.buyOrEquipBaseColor('floor', c.id))}
                            className={`egg-btn flex items-center gap-1 rounded-xl border-2 border-[#1e1b4b] px-2 py-1 text-[10px] font-bold ${
                              eq ? 'bg-emerald-300' : 'bg-white'
                            }`}
                          >
                            <span className="h-3.5 w-3.5 rounded-full border border-[#1e1b4b]" style={{ backgroundColor: c.hex }} />
                            <span>{eq ? 'On' : owned ? c.label : `$${formatShort(c.price)}`}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {shopCat === 'storm' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-sky-100 p-3">
                    <div className="font-display text-sm font-bold text-sky-950">
                      Your Storm Crystals: {save.stormCrystals}
                    </div>
                    <div className="text-xs font-semibold text-sky-800">
                      Collect glowing crystals during the Sky Storm (every 30m for 5m).
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="flex flex-col justify-between rounded-2xl border-[3px] border-[#1e1b4b] bg-sky-500 p-3 text-center shadow-[0_4px_0_#1e1b4b]">
                      <div className="game-text-outline font-display text-sm font-bold text-white">Storm Egg (Thunder)</div>
                      <div className="my-1.5 text-xs font-semibold text-white/90">Guaranteed Thunder mutation.</div>
                      <button
                        onClick={() => notify(engine.buyStormEgg())}
                        className="egg-btn rounded-full border-[3px] border-[#1e1b4b] bg-amber-300 py-1.5 font-display text-xs font-bold text-[#1e1b4b]"
                      >
                        BUY · {SKY_STORM_CONFIG.stormEggCost} Crystals
                      </button>
                    </div>
                    <div className="flex flex-col justify-between rounded-2xl border-[3px] border-[#1e1b4b] bg-indigo-500 p-3 text-center shadow-[0_4px_0_#1e1b4b]">
                      <div className="game-text-outline font-display text-sm font-bold text-white">Thunder Potion</div>
                      <div className="my-1.5 text-xs font-semibold text-white/90">
                        {SKY_STORM_CONFIG.thunderPotionChance}% chance on unlocked pet.
                      </div>
                      <button
                        onClick={() => notify(engine.buyThunderPotion())}
                        className="egg-btn rounded-full border-[3px] border-[#1e1b4b] bg-amber-300 py-1.5 font-display text-xs font-bold text-[#1e1b4b]"
                      >
                        USE · {SKY_STORM_CONFIG.thunderPotionCost} Crystals
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===== PET INDEX (menu_index.png: Biome Side Tabs, ??? cards, CLAIM w/ red badge, Found X / Y) ===== */}
        {active.type === 'index' && (
          <div className="flex min-h-0 flex-1 gap-3 overflow-hidden px-3 pb-4 pt-1 sm:gap-4 sm:px-5 sm:pb-5">
            {/* Left Vertical Biome Tabs */}
            <div className="egg-scroll flex w-[96px] shrink-0 flex-col gap-1.5 overflow-y-auto pr-1 sm:w-[126px]">
              {ZONES.map((z) => {
                const isSelected = z.id === activeZone.id;
                const hasUnclaimed =
                  z.pets.some((p) => save.discoveredPets.includes(p.id) && !save.claimedPetRewards.includes(p.id)) ||
                  (z.pets.every((p) => save.discoveredPets.includes(p.id)) && !save.claimedZoneRewards.includes(z.id));
                return (
                  <button
                    key={z.id}
                    onClick={() => {
                      engine.playButton();
                      setIndexZoneId(z.id);
                    }}
                    className={`egg-btn relative flex h-9 shrink-0 items-center justify-center rounded-xl border-[3px] border-[#1e1b4b] px-2 font-display text-xs font-bold shadow-[0_2px_0_#1e1b4b] sm:h-10 sm:text-sm ${
                      isSelected
                        ? 'bg-gradient-to-b from-blue-400 to-blue-600 text-white'
                        : 'bg-gradient-to-b from-slate-300 to-slate-400 text-[#1e1b4b]'
                    }`}
                  >
                    <span className={isSelected ? 'game-text-outline truncate' : 'truncate'}>
                      {SHORT_BIOME_NAMES[z.id] ?? z.name}
                    </span>
                    {hasUnclaimed && (
                      <span
                        className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-[#1e1b4b] bg-rose-500"
                        aria-label="Unclaimed reward"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Right Biome Pet Grid */}
            <div className="flex min-w-0 flex-1 flex-col justify-between overflow-hidden">
              <div className="egg-scroll flex-1 overflow-y-auto pr-1">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {activeZone.pets.map((p) => {
                    const found = save.discoveredPets.includes(p.id);
                    const claimed = save.claimedPetRewards.includes(p.id);
                    return found ? (
                      <div
                        key={p.id}
                        className="flex flex-col items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] p-3 text-center shadow-[0_4px_0_#1e1b4b]"
                        style={{ backgroundColor: RARITIES[p.rarity].color }}
                      >
                        <PetFaceIcon color={p.color} accent={p.accentColor} />
                        <div className="game-text-outline my-1 font-display text-xs font-bold text-white truncate max-w-full">
                          {lang === 'bn' ? p.nameBn : p.name}
                        </div>
                        {!claimed ? (
                          <button
                            onClick={() => {
                              engine.claimPetIndexReward(p.id);
                              notify(`Claimed reward for ${p.name}!`);
                            }}
                            className="egg-btn relative w-full rounded-full border-[3px] border-[#1e1b4b] bg-gradient-to-b from-amber-300 to-amber-500 py-1 font-display text-xs font-bold text-[#1e1b4b] shadow-[0_2px_0_#1e1b4b]"
                          >
                            CLAIM
                            <span className="absolute -right-1 -top-1.5 h-3.5 w-3.5 rounded-full border-2 border-[#1e1b4b] bg-rose-500" />
                          </button>
                        ) : (
                          <div className="flex w-full items-center justify-center gap-1 rounded-full border-2 border-[#1e1b4b] bg-emerald-300 py-1 text-[11px] font-extrabold text-[#1e1b4b]">
                            <Check className="h-3.5 w-3.5 stroke-[3]" /> CLAIMED
                          </div>
                        )}
                      </div>
                    ) : (
                      <div
                        key={p.id}
                        className="flex min-h-[126px] flex-col items-center justify-center rounded-2xl border-[3px] border-[#1e1b4b] bg-[#475569] p-3 text-center shadow-[0_4px_0_#1e1b4b]"
                      >
                        <span className="game-text-outline font-display text-3xl font-bold text-white">???</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Progress Count & Zone Bonus */}
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 border-t-2 border-slate-200 pt-2">
                <span className="font-display text-sm font-bold text-[#1e1b4b] sm:text-base">
                  Found {zoneFoundCount} / {totalZonePets}
                </span>
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                  Total {ZONES.reduce((sum, z) => sum + z.pets.filter((p) => save.discoveredPets.includes(p.id)).length, 0)} / 65
                </span>
                {zoneAllFound && !zoneClaimed && (
                  <button
                    onClick={() => {
                      engine.claimZoneIndexReward(activeZone.id);
                      notify(`Claimed ${activeZone.name} Zone Bonus!`);
                    }}
                    className="egg-btn relative rounded-full border-[3px] border-[#1e1b4b] bg-amber-400 px-4 py-1 font-display text-xs font-bold text-[#1e1b4b]"
                  >
                    CLAIM ZONE BONUS
                    <span className="absolute -right-1 -top-1.5 h-3.5 w-3.5 rounded-full border-2 border-[#1e1b4b] bg-rose-500" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ===== ALL OTHER MODALS (Pen, Fuse, Rebirth, Daily, Quests, Customise, Settings, Pause, Event Worlds, Trade) ===== */}
        {active.type !== 'shops' && active.type !== 'index' && (
          <div className="egg-scroll flex-1 overflow-y-auto px-4 pb-5 pt-1 sm:px-5">
            {/* Compact coin bar for non-shop/index modals */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border-2 border-[#1e1b4b] bg-amber-300 px-3 py-0.5 font-mono text-xs font-extrabold tabular-nums text-[#1e1b4b]">
                $ {formatShort(snap.coins)}
              </span>
              {snap.incomePerSec > 0 && (
                <span className="rounded-full border-2 border-[#1e1b4b] bg-emerald-300 px-3 py-0.5 font-mono text-xs font-extrabold tabular-nums text-[#1e1b4b]">
                  +${formatShort(snap.incomePerSec)}/s AUTO
                </span>
              )}
            </div>

            {/* PEN & INVENTORY (Auto Money — Zero Collect Buttons) */}
            {active.type === 'pen' && (
              <div className="space-y-4">
                {save.hatchingEggs.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-500">Hatching Eggs</h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {save.hatchingEggs.map((e) => (
                        <div
                          key={e.uid}
                          className="flex items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] bg-amber-100 p-3 shadow-[0_2px_0_#1e1b4b]"
                        >
                          <div>
                            <div className="font-display text-sm font-bold text-[#1e1b4b]">
                              {RARITIES[e.rarity].label} Egg
                            </div>
                            <div className="text-xs font-semibold text-slate-600">
                              {SIZE_BY_ID[e.size].label} · {MUTATIONS[e.mutation].label}
                            </div>
                          </div>
                          <span className="rounded-lg border-2 border-[#1e1b4b] bg-white px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums text-amber-700">
                            {formatTime(e.hatchRemainingSec)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase text-slate-500">Your Pets ({save.pets.length})</h3>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => setSortBy('income')}
                      className={`rounded-lg border-2 border-[#1e1b4b] px-2.5 py-1 text-xs font-bold ${
                        sortBy === 'income' ? 'bg-amber-300 text-[#1e1b4b]' : 'bg-white text-slate-600'
                      }`}
                    >
                      Income
                    </button>
                    <button
                      onClick={() => setSortBy('rarity')}
                      className={`rounded-lg border-2 border-[#1e1b4b] px-2.5 py-1 text-xs font-bold ${
                        sortBy === 'rarity' ? 'bg-amber-300 text-[#1e1b4b]' : 'bg-white text-slate-600'
                      }`}
                    >
                      Rarity
                    </button>
                  </div>
                </div>

                {save.pets.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center text-sm font-bold text-slate-500">
                    No pets yet! Grab an egg from Meadow and bring it to your base.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {[...save.pets]
                      .sort((a, b) => (sortBy === 'income' ? b.incomePerSec - a.incomePerSec : b.zoneId - a.zoneId))
                      .map((p) => {
                        const def = PET_BY_ID[p.petId];
                        return (
                          <div
                            key={p.uid}
                            className="flex items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3 shadow-[0_3px_0_#1e1b4b]"
                          >
                            <div>
                              <div className="font-display text-sm font-bold text-[#1e1b4b]">
                                {def ? (lang === 'bn' ? def.nameBn : def.name) : p.petId}
                              </div>
                              <div className="text-[11px] font-bold" style={{ color: RARITIES[p.rarity].color }}>
                                {RARITIES[p.rarity].label} · {SIZE_BY_ID[p.size].label}
                                {p.mutation !== 'none' ? ` · ${MUTATIONS[p.mutation].label}` : ''}
                              </div>
                              <div className="font-mono text-xs font-extrabold tabular-nums text-emerald-600">
                                +${formatShort(p.incomePerSec)}/s
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {save.mutationPotions > 0 && !p.locked && (
                                <button
                                  onClick={() => notify(engine.useMutationPotion(p.uid))}
                                  className="egg-btn rounded-xl border-2 border-[#1e1b4b] bg-purple-300 px-2 py-1.5 text-[10px] font-extrabold text-[#1e1b4b]"
                                  title="Use Mutation Potion"
                                >
                                  Potion
                                </button>
                              )}
                              <button
                                onClick={() => engine.togglePetLock(p.uid)}
                                className={`flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#1e1b4b] ${
                                  p.locked ? 'bg-amber-300 text-[#1e1b4b]' : 'bg-slate-100 text-slate-600'
                                }`}
                                title={p.locked ? t.unlock : t.lock}
                              >
                                {p.locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                              </button>
                              <button
                                disabled={p.locked}
                                onClick={() => engine.sellPet(p.uid)}
                                className="egg-btn rounded-xl border-2 border-[#1e1b4b] bg-rose-400 px-2.5 py-1.5 font-mono text-xs font-extrabold text-[#1e1b4b] disabled:opacity-40"
                              >
                                ${formatShort(p.sellPrice)}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {/* FUSE MACHINE */}
            {active.type === 'fuse' && (
              <div className="space-y-4">
                <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                  <div className="mb-2 text-xs font-extrabold text-[#1e1b4b]">
                    Fuse Odds (3 identical unlocked pets → 1 Egg)
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs font-bold">
                    {FUSE_ODDS.map((o) => (
                      <span key={o.label} style={{ color: o.color }}>
                        {o.label}: {o.chance}%
                      </span>
                    ))}
                  </div>
                </div>
                {(() => {
                  const counts = new Map<string, number>();
                  for (const p of save.pets) {
                    if (!p.locked && p.state === 'pen') counts.set(p.petId, (counts.get(p.petId) ?? 0) + 1);
                  }
                  const eligible = Array.from(counts.entries()).filter(([, c]) => c >= 3);
                  if (eligible.length === 0) {
                    return (
                      <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center text-sm font-bold text-slate-500">
                        Collect 3 unlocked copies of the same pet to fuse them into a new egg.
                      </div>
                    );
                  }
                  return eligible.map(([petId, count]) => {
                    const def = PET_BY_ID[petId];
                    const fee = def ? FUSE_FEE_BY_ZONE(def.zoneId) : 300;
                    return (
                      <div
                        key={petId}
                        className="flex items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3 shadow-[0_3px_0_#1e1b4b]"
                      >
                        <div>
                          <div className="font-display text-sm font-bold text-[#1e1b4b]">
                            {def?.name ?? petId} (x{count})
                          </div>
                          <div className="text-xs font-semibold text-slate-500">Fee: ${formatShort(fee)}</div>
                        </div>
                        <button
                          onClick={() => notify(engine.fuseThreePets(petId))}
                          className="egg-btn rounded-xl border-[3px] border-[#1e1b4b] bg-pink-400 px-4 py-2 font-display text-xs font-bold text-[#1e1b4b]"
                        >
                          <Flame className="mr-1 inline h-3.5 w-3.5" /> Fuse 3
                        </button>
                      </div>
                    );
                  });
                })()}
              </div>
            )}

            {/* REBIRTH */}
            {active.type === 'rebirth' && (() => {
              const req = getRebirthRequirement(save.rebirths);
              const canRebirth = snap.coins >= req.coins && snap.speedStat >= req.speed;
              return (
                <div className="space-y-4 text-center">
                  <div className="font-display text-3xl font-bold text-purple-700">Rebirth #{save.rebirths + 1}</div>
                  <p className="text-sm font-semibold text-slate-700">
                    Gain <strong>+5% permanent income</strong> and <strong>+1 pen slot</strong>.
                  </p>
                  <div className="grid grid-cols-2 gap-3 text-left">
                    <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                      <div className="text-xs font-bold text-slate-500">Required Coins</div>
                      <div
                        className={`font-mono text-lg font-extrabold tabular-nums ${
                          snap.coins >= req.coins ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        ${formatShort(snap.coins)} / ${formatShort(req.coins)}
                      </div>
                    </div>
                    <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                      <div className="text-xs font-bold text-slate-500">Required Speed</div>
                      <div
                        className={`font-mono text-lg font-extrabold tabular-nums ${
                          snap.speedStat >= req.speed ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {formatShort(snap.speedStat)} / {formatShort(req.speed)}
                      </div>
                    </div>
                  </div>
                  <div className="rounded-2xl border-2 border-amber-400 bg-amber-100 p-3 text-xs font-bold text-amber-900">
                    Resets: Coins, Speed, Treadmills, Trails. Keeps: All Pets, Index, Rebirths, Cosmetics, Gear, Mounts.
                  </div>
                  <button
                    disabled={!canRebirth}
                    onClick={() => notify(engine.performRebirth())}
                    className="egg-btn w-full rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-purple-400 to-fuchsia-600 py-3 font-display text-lg font-bold text-white shadow-[0_4px_0_#1e1b4b] disabled:opacity-45"
                  >
                    <span className="game-text-outline">{canRebirth ? 'Confirm Rebirth' : 'Keep Grinding'}</span>
                  </button>
                </div>
              );
            })()}

            {/* DAILY REWARDS */}
            {active.type === 'daily' && (() => {
              const nextDayNum = (save.calendarDay % CALENDAR_REWARDS.length) + 1;
              const canClaim = snap.nextDailyClaimSec <= 0;
              return (
                <div className="space-y-4">
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#1e1b4b]">
                          14-Day Calendar (missed day never resets)
                        </h3>
                        <div className="text-xs font-bold text-slate-600 tabular-nums">
                          {canClaim
                            ? `Day ${nextDayNum} reward is ready!`
                            : `Next reward in ${formatTime(snap.nextDailyClaimSec)}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {import.meta.env.DEV && (
                          <button
                            onClick={() => {
                              engine.devAdvanceCalendarDay();
                              notify('Dev: Next calendar day unlocked!');
                            }}
                            className="rounded-xl border-2 border-slate-400 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700"
                          >
                            DEV +1 Day
                          </button>
                        )}
                        <button
                          disabled={!canClaim}
                          onClick={() => {
                            const msg = engine.claimCalendarDay();
                            if (msg.startsWith('Claimed')) {
                              setClaimPop(true);
                              if (claimPopTimerRef.current !== null) window.clearTimeout(claimPopTimerRef.current);
                              claimPopTimerRef.current = window.setTimeout(() => {
                                setClaimPop(false);
                                claimPopTimerRef.current = null;
                              }, 600);
                            }
                            notify(msg);
                          }}
                          className={`egg-btn rounded-2xl border-[3px] border-[#1e1b4b] px-5 py-2 font-display text-base font-bold shadow-[0_3px_0_#1e1b4b] disabled:opacity-45 transition-transform ${
                            claimPop
                              ? 'scale-110 bg-emerald-400 text-[#1e1b4b]'
                              : 'bg-gradient-to-b from-amber-300 to-orange-400 text-[#1e1b4b]'
                          }`}
                        >
                          {canClaim ? `Claim Day ${nextDayNum}!` : `Locked (${formatTime(snap.nextDailyClaimSec)})`}
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {CALENDAR_REWARDS.map((r) => {
                        const cycleReset = save.calendarDay >= CALENDAR_REWARDS.length && canClaim;
                        const claimed = cycleReset ? false : r.day <= save.calendarDay;
                        const isToday = r.day === nextDayNum && canClaim;
                        const isNextLocked = r.day === nextDayNum && !canClaim;
                        return (
                          <div
                            key={r.day}
                            className={`rounded-xl border-2 p-1.5 text-center text-[10px] font-bold ${
                              claimed
                                ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                                : isToday
                                  ? 'scale-[1.04] border-[#1e1b4b] bg-amber-300 text-[#1e1b4b] shadow-sm'
                                  : isNextLocked
                                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                                    : 'border-slate-200 bg-white text-slate-500'
                            }`}
                          >
                            <div className="flex items-center justify-center gap-0.5">
                              <span>D{r.day}</span>
                              {claimed && <Check className="h-3 w-3 text-emerald-700" />}
                              {!claimed && !isToday && <Lock className="h-2.5 w-2.5 text-slate-400" />}
                            </div>
                            <div className="truncate">{r.label}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                    <div>
                      <div className="font-display text-sm font-bold text-[#1e1b4b]">Daily Spin Wheel</div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        Odds: {SPIN_REWARDS.map((s) => `${s.label} ${s.chance}%`).join(' · ')}
                      </div>
                    </div>
                    <button
                      onClick={() => notify(engine.spinDailyWheel())}
                      className="egg-btn shrink-0 rounded-xl border-[3px] border-[#1e1b4b] bg-purple-400 px-4 py-2 font-display text-xs font-bold text-white"
                    >
                      <span className="game-text-outline">{t.spin}</span>
                    </button>
                  </div>

                  <div>
                    <h3 className="mb-2 font-display text-sm font-bold text-[#1e1b4b]">
                      Playtime Gifts ({formatTime(save.playtimeSec)})
                    </h3>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {PLAYTIME_GIFTS.map((g) => {
                        const claimed = save.claimedPlaytimeGifts.includes(g.minutes);
                        const ready = save.playtimeSec >= g.minutes * 60;
                        return (
                          <button
                            key={g.minutes}
                            disabled={!ready || claimed}
                            onClick={() => engine.claimPlaytimeGift(g.minutes)}
                            className={`rounded-xl border-2 p-2.5 text-center text-xs font-bold ${
                              claimed
                                ? 'border-emerald-500 bg-emerald-100 text-emerald-800'
                                : ready
                                  ? 'border-[#1e1b4b] bg-amber-300 text-[#1e1b4b]'
                                  : 'border-slate-200 bg-white text-slate-400'
                            }`}
                          >
                            <div>{g.minutes}m</div>
                            <div className="text-[10px]">{claimed ? t.claimed : g.label}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      placeholder="Enter redeem code (e.g. EGGDASH)"
                      className="flex-1 rounded-xl border-[3px] border-[#1e1b4b] bg-white px-3 py-2 text-sm font-bold text-[#1e1b4b] outline-none"
                    />
                    <button
                      onClick={() => {
                        notify(engine.redeemCode(codeInput));
                        setCodeInput('');
                      }}
                      className="egg-btn rounded-xl border-[3px] border-[#1e1b4b] bg-[#1e1b4b] px-4 py-2 font-display text-xs font-bold text-white"
                    >
                      Redeem
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* QUESTS */}
            {active.type === 'quests' && (
              <div className="space-y-2.5">
                {DAILY_QUEST_TEMPLATES.map((tpl) => {
                  const q = save.quests.find((i) => i.id === tpl.id);
                  const prog = q?.progress ?? 0;
                  const ready = prog >= tpl.target && !q?.claimed;
                  return (
                    <div
                      key={tpl.id}
                      className="flex items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3 shadow-[0_3px_0_#1e1b4b]"
                    >
                      <div className="flex-1 pr-4">
                        <div className="font-display text-sm font-bold text-[#1e1b4b]">{tpl.label}</div>
                        <div className="text-xs font-semibold text-slate-500">
                          Reward: ${formatShort(tpl.rewardCoins)} + {formatShort(tpl.rewardSpeed)} speed
                        </div>
                        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full border border-[#1e1b4b]/25 bg-slate-200">
                          <div className="h-full bg-sky-500" style={{ width: `${Math.min(100, (prog / tpl.target) * 100)}%` }} />
                        </div>
                      </div>
                      <button
                        disabled={!ready}
                        onClick={() => engine.claimQuest(tpl.id)}
                        className={`egg-btn rounded-xl border-[3px] border-[#1e1b4b] px-3 py-1.5 font-display text-xs font-bold ${
                          q?.claimed
                            ? 'bg-emerald-200 text-emerald-900'
                            : ready
                              ? 'bg-amber-400 text-[#1e1b4b]'
                              : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {q?.claimed ? t.claimed : ready ? t.claim : `${prog}/${tpl.target}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* CUSTOMISE (wired to buyOrEquip*) */}
            {active.type === 'customise' && (
              <div className="space-y-4">
                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-600">Character Hat</h3>
                  <div className="flex flex-wrap gap-2">
                    {CHARACTER_HATS.map((h) => {
                      const owned = save.ownedHats.includes(h.id) || h.price === 0;
                      const eq = save.customise.hatId === h.id;
                      return (
                        <button
                          key={h.id}
                          onClick={() => notify(engine.buyOrEquipHat(h.id))}
                          className={`egg-btn rounded-xl border-2 border-[#1e1b4b] px-3 py-1.5 text-xs font-bold ${
                            eq ? 'bg-emerald-300' : owned ? 'bg-white' : 'bg-amber-200'
                          }`}
                        >
                          {h.label} {!owned && `($${formatShort(h.price)})`}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-600">Character Outfit</h3>
                  <div className="flex flex-wrap gap-2">
                    {CHARACTER_OUTFITS.map((o) => {
                      const owned = save.ownedOutfits.includes(o.id) || o.price === 0;
                      const eq = save.customise.outfitId === o.id;
                      return (
                        <button
                          key={o.id}
                          onClick={() => notify(engine.buyOrEquipOutfit(o.id))}
                          className={`egg-btn flex items-center gap-1.5 rounded-xl border-2 border-[#1e1b4b] px-3 py-1.5 text-xs font-bold ${
                            eq ? 'bg-emerald-300' : owned ? 'bg-white' : 'bg-amber-200'
                          }`}
                        >
                          <span className="h-3.5 w-3.5 rounded-full border border-[#1e1b4b]" style={{ backgroundColor: o.color }} />
                          <span>
                            {o.label} {!owned && `($${formatShort(o.price)})`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-600">Base Floor Colour</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_SWATCHES.map((c) => {
                      const owned = save.ownedFloorColors.includes(c.id) || c.price === 0;
                      const eq = save.customise.floorColorId === c.id;
                      return (
                        <button
                          key={c.id}
                          onClick={() => notify(engine.buyOrEquipBaseColor('floor', c.id))}
                          className={`relative h-9 w-9 rounded-lg border-2 ${eq ? 'scale-110 border-[#1e1b4b]' : 'border-white'}`}
                          style={{ backgroundColor: c.hex }}
                          title={owned ? c.label : `${c.label} ($${formatShort(c.price)})`}
                        >
                          {!owned && (
                            <span className="absolute -bottom-1 -right-1 rounded bg-[#1e1b4b] px-0.5 text-[7px] font-bold text-amber-300">
                              $
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-600">Base Fence Colour</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_SWATCHES.map((c) => {
                      const owned = save.ownedFenceColors.includes(c.id) || c.price === 0;
                      const eq = save.customise.fenceColorId === c.id;
                      return (
                        <button
                          key={c.id}
                          onClick={() => notify(engine.buyOrEquipBaseColor('fence', c.id))}
                          className={`relative h-9 w-9 rounded-lg border-2 ${eq ? 'scale-110 border-[#1e1b4b]' : 'border-white'}`}
                          style={{ backgroundColor: c.hex }}
                          title={owned ? c.label : `${c.label} ($${formatShort(c.price)})`}
                        >
                          {!owned && (
                            <span className="absolute -bottom-1 -right-1 rounded bg-[#1e1b4b] px-0.5 text-[7px] font-bold text-amber-300">
                              $
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SETTINGS */}
            {active.type === 'settings' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#1e1b4b]">Language / ভাষা</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => engine.updateCustomise({ language: 'en' })}
                      className={`rounded-xl border-2 border-[#1e1b4b] px-3 py-1 text-xs font-bold ${
                        lang === 'en' ? 'bg-amber-400' : 'bg-white'
                      }`}
                    >
                      English
                    </button>
                    <button
                      onClick={() => engine.updateCustomise({ language: 'bn' })}
                      className={`rounded-xl border-2 border-[#1e1b4b] px-3 py-1 text-xs font-bold ${
                        lang === 'bn' ? 'bg-amber-400' : 'bg-white'
                      }`}
                    >
                      বাংলা
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#1e1b4b]">Graphics Quality</span>
                  <div className="flex gap-2">
                    {(['high', 'low'] as const).map((q) => (
                      <button
                        key={q}
                        onClick={() => engine.updateCustomise({ graphicsQuality: q })}
                        className={`rounded-xl border-2 border-[#1e1b4b] px-3 py-1 text-xs font-bold capitalize ${
                          save.customise.graphicsQuality === q ? 'bg-sky-300' : 'bg-white'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm font-bold text-[#1e1b4b]">
                    <span className="flex items-center gap-1.5">
                      {save.customise.musicMuted ? <VolumeX className="h-4 w-4 text-rose-500" /> : <Volume2 className="h-4 w-4" />}
                      Music Volume
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => engine.updateCustomise({ musicMuted: !save.customise.musicMuted })}
                        className={`rounded-lg border-2 px-2 py-0.5 text-[11px] font-bold ${
                          save.customise.musicMuted ? 'border-rose-500 bg-rose-100 text-rose-700' : 'border-[#1e1b4b] bg-white'
                        }`}
                      >
                        {save.customise.musicMuted ? 'Muted' : 'Mute'}
                      </button>
                      <span className="font-mono tabular-nums">{Math.round(save.customise.musicVolume * 100)}%</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={save.customise.musicVolume}
                    onChange={(e) => engine.updateCustomise({ musicVolume: Number(e.target.value), musicMuted: false })}
                    className="w-full"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm font-bold text-[#1e1b4b]">
                    <span className="flex items-center gap-1.5">
                      {save.customise.sfxMuted ? <VolumeX className="h-4 w-4 text-rose-500" /> : <Volume2 className="h-4 w-4" />}
                      SFX Volume
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => engine.updateCustomise({ sfxMuted: !save.customise.sfxMuted })}
                        className={`rounded-lg border-2 px-2 py-0.5 text-[11px] font-bold ${
                          save.customise.sfxMuted ? 'border-rose-500 bg-rose-100 text-rose-700' : 'border-[#1e1b4b] bg-white'
                        }`}
                      >
                        {save.customise.sfxMuted ? 'Muted' : 'Mute'}
                      </button>
                      <span className="font-mono tabular-nums">{Math.round(save.customise.sfxVolume * 100)}%</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={save.customise.sfxVolume}
                    onChange={(e) => engine.updateCustomise({ sfxVolume: Number(e.target.value), sfxMuted: false })}
                    className="w-full"
                  />
                </div>

                <div className="space-y-2 rounded-2xl border-2 border-[#1e1b4b]/20 bg-white p-3">
                  <div className="text-xs font-extrabold uppercase text-slate-500">Mobile Controls</div>
                  <label className="flex items-center justify-between text-sm font-bold text-[#1e1b4b]">
                    <span>Button Size</span>
                    <span className="font-mono">{Math.round(save.customise.buttonScale * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.8}
                    max={1.25}
                    step={0.05}
                    value={save.customise.buttonScale}
                    onChange={(e) => engine.updateCustomise({ buttonScale: Number(e.target.value) })}
                    className="w-full"
                  />

                  <label className="flex items-center justify-between text-sm font-bold text-[#1e1b4b]">
                    <span>Joystick Size</span>
                    <span className="font-mono">{Math.round((save.customise.joystickScale ?? 1) * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.8}
                    max={1.25}
                    step={0.05}
                    value={save.customise.joystickScale ?? 1}
                    onChange={(e) => engine.updateCustomise({ joystickScale: Number(e.target.value) })}
                    className="w-full"
                  />

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-bold text-[#1e1b4b]">Swap Left / Right Controls</span>
                    <button
                      onClick={() => engine.updateCustomise({ swapControls: !save.customise.swapControls })}
                      className={`rounded-xl border-2 border-[#1e1b4b] px-3 py-1 text-xs font-bold ${
                        save.customise.swapControls ? 'bg-emerald-300' : 'bg-slate-100'
                      }`}
                    >
                      {save.customise.swapControls ? 'Swapped' : 'Normal'}
                    </button>
                  </div>
                </div>

                {import.meta.env.DEV && (
                  <div className="flex items-center justify-between rounded-xl border-2 border-dashed border-sky-400 bg-sky-50 p-2.5">
                    <span className="text-xs font-bold text-sky-900">Developer Controls</span>
                    <button
                      onClick={() => {
                        engine.devTriggerSkyStorm();
                        notify('Dev: Sky Storm triggered!');
                      }}
                      className="rounded-lg border-2 border-[#1e1b4b] bg-sky-400 px-3 py-1 text-xs font-bold text-[#1e1b4b]"
                    >
                      Trigger Sky Storm
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between border-t-2 border-slate-200 pt-3">
                  <button
                    onClick={() => onSwitchModal({ type: 'rebirth' })}
                    className="rounded-xl border-2 border-purple-600 bg-purple-100 px-3 py-2 text-xs font-extrabold text-purple-900"
                  >
                    Open Rebirth
                  </button>
                  {resetStep === 0 ? (
                    <button
                      onClick={() => setResetStep(1)}
                      className="rounded-xl border-2 border-rose-400 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-700"
                    >
                      {t.reset}
                    </button>
                  ) : resetStep === 1 ? (
                    <button
                      onClick={() => setResetStep(2)}
                      className="rounded-xl border-2 border-rose-600 bg-rose-500 px-3 py-2 text-xs font-extrabold text-white"
                    >
                      Sure? Tap Again
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        engine.resetAllProgress();
                        setResetStep(0);
                        onClose();
                      }}
                      className="rounded-xl border-2 border-[#1e1b4b] bg-red-600 px-3 py-2 text-xs font-extrabold text-white"
                    >
                      Delete Save Forever
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* PAUSE */}
            {active.type === 'pause' && (
              <div className="space-y-3 py-2 text-center">
                <div className="mb-3 grid grid-cols-2 gap-3 text-left">
                  {[
                    { label: 'Eggs Stolen', val: save.stats.eggsStolen },
                    { label: 'Eggs Hatched', val: save.stats.eggsHatched },
                    { label: 'Treadmill Steps', val: save.stats.treadmillSteps },
                    { label: 'Rivals Bonked', val: save.stats.rivalsBonked },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                      <div className="text-xs font-bold text-slate-500">{stat.label}</div>
                      <div className="font-mono text-xl font-extrabold text-[#1e1b4b]">{stat.val}</div>
                    </div>
                  ))}
                </div>
                <button
                  onClick={onClose}
                  className="egg-btn w-full rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-amber-300 to-orange-500 py-3 font-display text-xl font-bold text-white shadow-[0_4px_0_#1e1b4b]"
                >
                  <span className="game-text-outline">{t.resume}</span>
                </button>
                <button
                  onClick={() => {
                    engine.returnToBase();
                    onClose();
                  }}
                  className="egg-btn w-full rounded-2xl border-[3px] border-[#1e1b4b] bg-sky-300 py-2.5 font-display text-base font-bold text-[#1e1b4b]"
                >
                  Return to Base
                </button>
              </div>
            )}

            {/* WINTER EVENT WORLD */}
            {active.type === 'winter' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-sky-100 p-3">
                    <div className="text-xs font-extrabold text-sky-800">Candy</div>
                    <div className="font-mono text-2xl font-extrabold tabular-nums text-sky-950">{save.candy}</div>
                  </div>
                  <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-amber-100 p-3">
                    <div className="text-xs font-extrabold text-amber-800">Snow Bells</div>
                    <div className="font-mono text-2xl font-extrabold tabular-nums text-amber-950">{save.snowBells}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => notify(engine.mineCandy())}
                    className="egg-btn rounded-2xl border-[3px] border-[#1e1b4b] bg-sky-300 py-3 font-display text-sm font-bold text-[#1e1b4b]"
                  >
                    Mine Candy (+{WINTER_EVENT_CONFIG.candyMineMin}-{WINTER_EVENT_CONFIG.candyMineMax})
                  </button>
                  <button
                    onClick={() => notify(engine.convertCandyToBells())}
                    className="egg-btn rounded-2xl border-[3px] border-[#1e1b4b] bg-amber-300 py-3 font-display text-sm font-bold text-[#1e1b4b]"
                  >
                    Convert ({WINTER_EVENT_CONFIG.bellConvertRate} → 1 Bell)
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                    <div className="font-display text-sm font-bold text-[#1e1b4b]">Winter Event Egg</div>
                    <div className="text-xs text-slate-600">Mitten Snowman, Ginger Cub, or Bell Reindeer.</div>
                    <button
                      onClick={() => notify(engine.buyWinterEgg())}
                      className="egg-btn mt-2 w-full rounded-xl border-[3px] border-[#1e1b4b] bg-emerald-400 py-2 font-display text-xs font-bold text-[#1e1b4b]"
                    >
                      Buy · {WINTER_EVENT_CONFIG.eggCostBells} Snow Bells
                    </button>
                  </div>
                  <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                    <div className="font-display text-sm font-bold text-[#1e1b4b]">Candy Mutation Potion</div>
                    <div className="text-xs text-slate-600">{WINTER_EVENT_CONFIG.candyPotionChance}% chance for Candy mutation.</div>
                    <button
                      onClick={() => notify(engine.buyCandyPotion())}
                      className="egg-btn mt-2 w-full rounded-xl border-[3px] border-[#1e1b4b] bg-pink-300 py-2 font-display text-xs font-bold text-[#1e1b4b]"
                    >
                      Use · {WINTER_EVENT_CONFIG.candyPotionCost} Snow Bells
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* BOSS ARENA */}
            {active.type === 'boss' && (() => {
              const dmg = BOSS_ARENA_CONFIG.baseDamage + (save.equippedGearId ? BOSS_ARENA_CONFIG.gearDamageBonus : 0);
              const pct = Math.max(0, Math.min(100, Math.round((bossHp / BOSS_ARENA_CONFIG.baseHp) * 100)));
              return (
                <div className="space-y-4">
                  <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-rose-100 p-4 text-center">
                    <div className="font-display text-2xl font-bold text-rose-950">
                      {lang === 'bn' ? BOSS_ARENA_CONFIG.nameBn : BOSS_ARENA_CONFIG.name}
                    </div>
                    <div className="mt-1 text-xs font-extrabold text-rose-800">
                      Boss Tokens: {save.bossTokens} · Wins: {save.bossWins} · Attack Damage: {dmg}
                    </div>
                    <div className="mt-3 h-4 w-full overflow-hidden rounded-full border-[3px] border-[#1e1b4b] bg-white">
                      <div className="h-full bg-rose-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1 font-mono text-xs font-extrabold tabular-nums text-[#1e1b4b]">
                      {bossHp} / {BOSS_ARENA_CONFIG.baseHp} HP
                    </div>
                    <button
                      onClick={() => {
                        const nowMs = performance.now();
                        if (nowMs - bossLastHitRef.current < BOSS_ARENA_CONFIG.attackCooldownMs) return;
                        bossLastHitRef.current = nowMs;
                        engine.playBossHit();
                        const next = bossHp - dmg;
                        if (next <= 0) {
                          notify(engine.claimBossVictory());
                          setBossHp(BOSS_ARENA_CONFIG.baseHp);
                        } else {
                          setBossHp(next);
                        }
                      }}
                      className="egg-btn mt-3 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-red-500 to-rose-700 px-8 py-2.5 font-display text-lg font-bold text-white shadow-[0_4px_0_#1e1b4b]"
                    >
                      <Swords className="mr-1.5 inline h-5 w-5" />
                      <span className="game-text-outline">Attack Boss!</span>
                    </button>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold uppercase text-slate-600">Boss Shop</h3>
                    {BOSS_ARENA_CONFIG.shopItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3"
                      >
                        <div>
                          <div className="font-display text-sm font-bold text-[#1e1b4b]">{item.name}</div>
                          <div className="text-xs text-slate-600">{item.desc}</div>
                        </div>
                        <button
                          onClick={() => notify(engine.buyBossShopItem(item.id))}
                          className="egg-btn rounded-xl border-[3px] border-[#1e1b4b] bg-amber-400 px-3 py-1.5 font-display text-xs font-bold text-[#1e1b4b]"
                        >
                          {item.costTokens} Tokens
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* FISHING LAGOON */}
            {active.type === 'fishing' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border-[3px] border-[#1e1b4b] bg-cyan-100 p-2.5">
                    <div className="text-[11px] font-extrabold text-cyan-800">Pearls</div>
                    <div className="font-mono text-xl font-extrabold tabular-nums">{save.pearls}</div>
                  </div>
                  <div className="rounded-xl border-[3px] border-[#1e1b4b] bg-purple-100 p-2.5">
                    <div className="text-[11px] font-extrabold text-purple-800">Relics</div>
                    <div className="font-mono text-xl font-extrabold tabular-nums">
                      {save.relics} / {FISHING_CONFIG.relicsNeededForSecret}
                    </div>
                  </div>
                  <div className="rounded-xl border-[3px] border-[#1e1b4b] bg-white p-2.5">
                    <div className="text-[11px] font-extrabold text-slate-600">Catches</div>
                    <div className="font-mono text-xl font-extrabold tabular-nums">{save.catchesCount}</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => notify(engine.castFishingRod())}
                    className="egg-btn flex-1 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-cyan-300 to-teal-500 py-3 font-display text-lg font-bold text-white shadow-[0_4px_0_#1e1b4b]"
                  >
                    <span className="game-text-outline">Cast Line!</span>
                  </button>
                  <button
                    onClick={() => notify(engine.buyPearlPotion())}
                    className="egg-btn rounded-2xl border-[3px] border-[#1e1b4b] bg-purple-300 px-4 py-3 font-display text-xs font-bold text-[#1e1b4b]"
                  >
                    Potion ({FISHING_CONFIG.pearlPotionCost} Pearls)
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {FISHING_CONFIG.rods.map((rod) => {
                    const owned = save.ownedRods.includes(rod.id);
                    const equipped = save.equippedRodId === rod.id;
                    return (
                      <div
                        key={rod.id}
                        className="flex items-center justify-between rounded-xl border-[3px] border-[#1e1b4b] bg-white p-2.5"
                      >
                        <div>
                          <div className="text-xs font-extrabold text-[#1e1b4b]">{rod.name}</div>
                          <div className="text-[10px] font-semibold text-slate-500">
                            Relic {Math.round(rod.relicChance * 100)}%
                          </div>
                        </div>
                        <button
                          onClick={() => notify(engine.buyOrEquipRod(rod.id))}
                          className={`egg-btn rounded-lg border-2 border-[#1e1b4b] px-2.5 py-1 text-[11px] font-extrabold ${
                            equipped ? 'bg-emerald-300' : owned ? 'bg-slate-200' : 'bg-amber-400'
                          }`}
                        >
                          {equipped ? 'On' : owned ? 'Equip' : `$${formatShort(rod.price)}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ALIEN 14TH ZONE */}
            {active.type === 'alien' && (
              <div className="space-y-4">
                {!save.alienShipRepaired ? (
                  <div className="space-y-3 rounded-2xl border-[3px] border-[#1e1b4b] bg-purple-100 p-4 text-center">
                    <div className="font-display text-2xl font-bold text-purple-950">Repair the Alien Ship</div>
                    <p className="text-xs font-bold text-purple-800">
                      Unlock Zone 14 ({ALIEN_ZONE.name}), Alien pets, and the Galaxy mutation!
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        onClick={() => notify(engine.repairAlienShip(true))}
                        className="egg-btn rounded-xl border-[3px] border-[#1e1b4b] bg-purple-400 px-4 py-2 font-display text-xs font-bold text-white"
                      >
                        <span className="game-text-outline">
                          ${formatShort(ALIEN_ZONE_CONFIG.repairCoinCost)} + {ALIEN_ZONE_CONFIG.repairRelicsCost} Relics ({save.relics})
                        </span>
                      </button>
                      <button
                        onClick={() => notify(engine.repairAlienShip(false))}
                        className="egg-btn rounded-xl border-[3px] border-[#1e1b4b] bg-amber-400 px-4 py-2 font-display text-xs font-bold text-[#1e1b4b]"
                      >
                        Or ${formatShort(ALIEN_ZONE_CONFIG.repairAltCoinCost)}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-purple-100 p-3">
                      <div className="font-display text-sm font-bold text-purple-950">Alien Orbit Egg</div>
                      <div className="text-xs text-purple-800">High-tier Alien pets & Galaxy mutation.</div>
                      <button
                        onClick={() => notify(engine.buyAlienEgg())}
                        className="egg-btn mt-3 w-full rounded-xl border-[3px] border-[#1e1b4b] bg-purple-400 py-2 font-display text-xs font-bold text-white"
                      >
                        <span className="game-text-outline">Buy · ${formatShort(ALIEN_ZONE_CONFIG.eggCoinCost)}</span>
                      </button>
                    </div>
                    <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-indigo-100 p-3">
                      <div className="font-display text-sm font-bold text-indigo-950">Galaxy Mutation Potion</div>
                      <div className="text-xs text-indigo-800">{ALIEN_ZONE_CONFIG.galaxyPotionChance}% chance for Galaxy.</div>
                      <button
                        onClick={() => notify(engine.buyGalaxyPotion())}
                        className="egg-btn mt-3 w-full rounded-xl border-[3px] border-[#1e1b4b] bg-indigo-500 py-2 font-display text-xs font-bold text-white"
                      >
                        <span className="game-text-outline">Use · ${formatShort(ALIEN_ZONE_CONFIG.galaxyPotionCostCoins)}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BOT TRADING */}
            {active.type === 'trade' && (() => {
              const unlockedPets = save.pets.filter((p) => p.state === 'pen' && !p.locked);
              const selectedBot = RIVALS.find((r) => r.id === tradeBotId) ?? RIVALS[0];
              const botOffers = ZONES.filter((z) => z.id <= selectedBot.maxZone).flatMap((z) => z.pets.slice(0, 3));
              const validOffer = botOffers.some((p) => p.id === tradeBotPetId) ? tradeBotPetId : botOffers[0]?.id ?? '';
              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {RIVALS.map((r) => (
                      <button
                        key={r.id}
                        disabled={tradeStep === 2}
                        onClick={() => {
                          setTradeBotId(r.id);
                          setTradeStep(0);
                        }}
                        className={`egg-btn rounded-xl border-2 border-[#1e1b4b] px-3 py-1.5 text-xs font-bold ${
                          tradeBotId === r.id ? 'bg-emerald-300' : 'bg-white'
                        }`}
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                      <div className="mb-2 text-xs font-extrabold text-slate-500">Your Unlocked Pet (locked hidden)</div>
                      {unlockedPets.length === 0 ? (
                        <div className="text-xs font-semibold text-slate-400">No unlocked pets available.</div>
                      ) : (
                        <div className="max-h-40 space-y-1.5 overflow-y-auto">
                          {unlockedPets.map((p) => {
                            const def = PET_BY_ID[p.petId];
                            return (
                              <button
                                key={p.uid}
                                disabled={tradeStep === 2}
                                onClick={() => {
                                  setTradePlayerPetUid(p.uid);
                                  setTradeStep(0);
                                }}
                                className={`w-full rounded-lg border-2 p-2 text-left text-xs font-bold ${
                                  tradePlayerPetUid === p.uid ? 'border-[#1e1b4b] bg-amber-200' : 'border-slate-200 bg-slate-50'
                                }`}
                              >
                                {def?.name ?? p.petId} · +${formatShort(p.incomePerSec)}/s
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                      <div className="mb-2 text-xs font-extrabold text-slate-500">{selectedBot.name}'s Offer</div>
                      <div className="max-h-40 space-y-1.5 overflow-y-auto">
                        {botOffers.map((p) => (
                          <button
                            key={p.id}
                            disabled={tradeStep === 2}
                            onClick={() => {
                              setTradeBotPetId(p.id);
                              setTradeStep(0);
                            }}
                            className={`w-full rounded-lg border-2 p-2 text-left text-xs font-bold ${
                              validOffer === p.id ? 'border-[#1e1b4b] bg-sky-200' : 'border-slate-200 bg-slate-50'
                            }`}
                          >
                            {p.name} ({RARITIES[p.rarity].label})
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-3">
                    {tradeStep === 0 && (
                      <button
                        disabled={!tradePlayerPetUid || !validOffer}
                        onClick={() => setTradeStep(1)}
                        className="egg-btn rounded-2xl border-[3px] border-[#1e1b4b] bg-amber-400 px-6 py-2.5 font-display text-sm font-bold text-[#1e1b4b] disabled:opacity-40"
                      >
                        <Shield className="mr-1 inline h-4 w-4" /> Propose Trade
                      </button>
                    )}
                    {tradeStep === 1 && (
                      <>
                        <button
                          onClick={() => {
                            setTradeBotPetId(validOffer);
                            setTradeStep(2);
                            setTradeCountdown(TRADE_CONFIG.countdownSec);
                          }}
                          className="egg-btn rounded-2xl border-[3px] border-[#1e1b4b] bg-emerald-400 px-6 py-2.5 font-display text-sm font-bold text-[#1e1b4b]"
                        >
                          Confirm Trade ({TRADE_CONFIG.countdownSec}s)
                        </button>
                        <button
                          onClick={() => setTradeStep(0)}
                          className="rounded-xl border-2 border-[#1e1b4b] bg-white px-4 py-2 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {tradeStep === 2 && (
                      <button
                        onClick={() => {
                          setTradeStep(0);
                          setTradeCountdown(0);
                        }}
                        className="egg-btn rounded-2xl border-[3px] border-[#1e1b4b] bg-rose-400 px-6 py-2.5 font-display text-sm font-bold text-white tabular-nums"
                      >
                        Executing in {tradeCountdown}s… (Tap to Cancel)
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
