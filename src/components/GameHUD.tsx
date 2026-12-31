import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Backpack,
  Bike,
  BookOpen,
  Calendar,
  Cloud,
  Coins,
  Fish,
  Flame,
  Hand,
  Handshake,
  Home,
  LayoutGrid,
  Mail,
  Palette,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  Settings,
  Shield,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import { I18N } from '../game/config/customise';
import { GEAR_ITEMS, MUTATIONS, RARITIES, SIZE_BY_ID } from '../game/config/economy';
import { ZONES } from '../game/config/zones';
import { formatShort, formatTime } from '../game/format';
import { ActiveModalType, GameSnapshot } from '../game/types';

interface GameHUDProps {
  snap: GameSnapshot;
  onStart: () => void;
  onOpenModal: (m: ActiveModalType) => void;
  onJoystick: (x: number, y: number) => void;
  onJump: () => void;
  onDrop: () => void;
  onInteract: () => void;
  onUseGear: () => void;
  onToggleMount: () => void;
  onReturnHome: () => void;
  onActivateShield: () => void;
  onDismissOffline: () => void;
  onButtonClick?: () => void;
}

export function GameHUD({
  snap,
  onStart,
  onOpenModal,
  onJoystick,
  onJump,
  onDrop,
  onInteract,
  onUseGear,
  onToggleMount,
  onReturnHome,
  onActivateShield,
  onDismissOffline,
  onButtonClick,
}: GameHUDProps) {
  const lang = snap.saveData.customise.language;
  const t = I18N[lang];
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [coinBumpKey, setCoinBumpKey] = useState(0);
  const prevCoinsRef = useRef(snap.coins);

  useEffect(() => {
    if (snap.coins > prevCoinsRef.current + 0.5) {
      setCoinBumpKey((k) => k + 1);
    }
    prevCoinsRef.current = snap.coins;
  }, [snap.coins]);

  const openModal = (m: ActiveModalType) => {
    onButtonClick?.();
    setMoreOpen(false);
    onOpenModal(m);
  };

  const btnScale = snap.saveData.customise.buttonScale || 1;
  const joyScale = snap.saveData.customise.joystickScale || 1;
  const swapped = Boolean(snap.saveData.customise.swapControls);
  const equippedGear = GEAR_ITEMS.find((g) => g.id === snap.saveData.equippedGearId);
  const gearCd = equippedGear ? snap.gearCooldowns[equippedGear.id] ?? 0 : 0;

  // Real data-driven badge for unclaimed index rewards
  const hasIndexReward =
    snap.saveData.discoveredPets.some((pid) => !snap.saveData.claimedPetRewards.includes(pid)) ||
    ZONES.some(
      (z) =>
        z.pets.every((p) => snap.saveData.discoveredPets.includes(p.id)) &&
        !snap.saveData.claimedZoneRewards.includes(z.id)
    );

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystick(dx / maxR, -dy / maxR);
  };

  // TITLE / START SCREEN over live drifting clouds & 3D Meadow
  if (!snap.started) {
    return (
      <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between p-5">
        <div className="pt-5 text-center">
          <h1 className="game-text-outline font-display text-6xl font-bold tracking-tight text-white sm:text-7xl">
            Egg Dash
          </h1>
          <p className="mt-2 inline-block rounded-full border-2 border-[#1e1b4b] bg-amber-300 px-4 py-1 text-xs font-extrabold text-[#1e1b4b] shadow-[0_3px_0_#1e1b4b] sm:text-sm">
            {t.subtitle}
          </p>
        </div>

        <div className="pointer-events-auto flex flex-col items-center gap-3 pb-6">
          <button
            onClick={onStart}
            className="egg-btn flex items-center gap-3 rounded-3xl border-[4px] border-[#1e1b4b] bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 px-12 py-4 font-display text-3xl font-bold text-white shadow-[0_7px_0_#1e1b4b]"
          >
            <Play className="h-8 w-8 fill-white stroke-[#1e1b4b] stroke-[2]" />
            <span className="game-text-outline tracking-wide">{t.play}</span>
          </button>
          <p className="rounded-xl bg-[#1e1b4b]/65 px-3 py-1 text-[11px] font-bold text-white">
            Joystick / WASD · Space Jump · E Grab · Drag to Look
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Subtle Edge Speed Lines at high running speed */}
      {snap.speedRatio > 0.55 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-150"
          style={{
            opacity: Math.min(0.65, (snap.speedRatio - 0.55) * 1.45),
            background:
              'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.42) 0deg 1.4deg, transparent 1.4deg 18deg)',
            WebkitMaskImage: 'radial-gradient(circle at 50% 50%, transparent 48%, black 88%)',
            maskImage: 'radial-gradient(circle at 50% 50%, transparent 48%, black 88%)',
          }}
        />
      )}

      {/* Red Warning Edge when a guard is chasing or near */}
      {snap.guardDanger > 0.04 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-150"
          style={{
            opacity: Math.min(0.92, snap.guardDanger),
            boxShadow: 'inset 0 0 68px 18px rgba(239, 68, 68, 0.78)',
          }}
        />
      )}

      {/* Auto Offline Earnings Toast */}
      {snap.offlineEarnings && (
        <div className="game-modal-card pointer-events-auto fixed left-1/2 top-20 z-40 w-[min(90vw,310px)] -translate-x-1/2 rounded-3xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-amber-300 via-amber-400 to-orange-400 p-4 text-center shadow-[0_6px_0_#1e1b4b]">
          <div className="text-xs font-extrabold text-[#1e1b4b]">
            Welcome Back! Away {formatTime(snap.offlineEarnings.awaySec)}
          </div>
          <div className="game-text-outline mt-1 font-display text-3xl font-bold tabular-nums text-white">
            +{formatShort(snap.offlineEarnings.coins)}
          </div>
          <div className="mt-0.5 text-[11px] font-extrabold text-[#1e1b4b]/85">{t.autoEarned}</div>
          <button
            onClick={() => {
              onButtonClick?.();
              onDismissOffline();
            }}
            className="egg-btn mt-3 w-full rounded-2xl border-[3px] border-[#1e1b4b] bg-emerald-400 py-2 font-display text-base font-bold text-[#1e1b4b] shadow-[0_3px_0_#1e1b4b]"
          >
            {t.ok}!
          </button>
        </div>
      )}

      {/* Floating Auto-Coin / Speed Popups */}
      {snap.coinPopups.map((p) => (
        <div
          key={p.id}
          className="game-text-outline fixed font-display text-lg font-bold tabular-nums sm:text-xl"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            color: p.color,
            pointerEvents: 'none',
          }}
        >
          {p.text}
        </div>
      ))}

      {/* TOP-LEFT: SET (+ compact Pause) */}
      <div className="pointer-events-auto fixed left-2.5 top-2 flex items-center gap-1.5 sm:left-3 sm:top-2.5">
        <button
          onClick={() => openModal({ type: 'settings' })}
          className="egg-btn flex h-10 items-center justify-center gap-1 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-slate-500 to-slate-700 px-3 font-display text-xs font-bold text-white shadow-[0_3px_0_#1e1b4b] sm:h-11 sm:text-sm"
          aria-label={t.settings}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span className="game-text-outline">SET</span>
        </button>
        <button
          onClick={() => openModal({ type: 'pause' })}
          className="egg-btn flex h-10 w-10 items-center justify-center rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-slate-400 to-slate-600 text-white shadow-[0_3px_0_#1e1b4b] sm:h-11 sm:w-11"
          aria-label="Pause"
        >
          <Pause className="h-4 w-4 fill-white" />
        </button>
      </div>

      {/* TOP-CENTRE: Purple EGGS timer + Event Messages / Big RUN! Warning directly below */}
      <div className="pointer-events-none fixed left-1/2 top-2 z-20 flex max-w-[54vw] -translate-x-1/2 flex-col items-center gap-1 sm:top-2.5">
        <div
          className={`flex h-9 items-center justify-center rounded-full border-[3px] border-[#1e1b4b] px-4 font-display text-xs font-bold tabular-nums text-white shadow-[0_4px_0_#1e1b4b] sm:h-10 sm:px-5 sm:text-base ${
            snap.isNight
              ? 'bg-gradient-to-b from-indigo-600 to-slate-900'
              : 'bg-gradient-to-b from-violet-500 to-purple-700'
          }`}
        >
          <span className="game-text-outline whitespace-nowrap">
            {snap.isNight
              ? `${t.night.toUpperCase()} ${formatTime(snap.nightTimerSec)}`
              : `EGGS ${formatTime(snap.nightTimerSec)}`}
          </span>
        </div>

        {/* Big RUN! Warning during Guard Chase (gameplay_storyboard panel 3) */}
        {snap.chasedBy ? (
          <div className="animate-bounce rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-red-500 to-rose-700 px-5 py-1 shadow-[0_4px_0_#1e1b4b]">
            <span className="game-text-outline font-display text-xl font-bold tracking-wider text-yellow-300 sm:text-2xl whitespace-nowrap">
              {t.chased} {snap.chasedBy}!
            </span>
          </div>
        ) : snap.carriedEgg ? (
          <div
            className="rounded-xl border-[3px] border-[#1e1b4b] px-3 py-0.5 text-[11px] font-extrabold text-[#1e1b4b] shadow-[0_3px_0_#1e1b4b] whitespace-nowrap"
            style={{ backgroundColor: RARITIES[snap.carriedEgg.rarity].color }}
          >
            {snap.carriedEgg.mutation !== 'none' ? `${MUTATIONS[snap.carriedEgg.mutation].label} ` : ''}
            {RARITIES[snap.carriedEgg.rarity].label} ({SIZE_BY_ID[snap.carriedEgg.size].label}) · Run to Base!
          </div>
        ) : snap.skyStorm.active ? (
          <div className="rounded-xl border-2 border-[#1e1b4b] bg-gradient-to-b from-sky-400 to-blue-700 px-3 py-0.5 font-display text-xs font-bold text-white shadow-[0_2px_0_#1e1b4b] whitespace-nowrap">
            Sky Storm · {formatTime(snap.skyStorm.remainingSec)}
          </div>
        ) : snap.announcements.length > 0 ? (
          <div className="max-w-full truncate rounded-xl border-2 border-[#1e1b4b] bg-[#1e1b4b]/85 px-3 py-0.5 text-[11px] font-bold shadow-md">
            <span style={{ color: snap.announcements[0].color }}>{snap.announcements[0].text}</span>
          </div>
        ) : (
          <div className="max-w-full truncate px-2 text-center font-display text-xs font-bold text-amber-300 game-text-outline sm:text-sm">
            {lang === 'bn' ? snap.nextGoal.textBn : snap.nextGoal.text}
          </div>
        )}

        {/* Active boosts row (only visible when active) */}
        {(snap.boostIncomeSec > 0 || snap.boostSpeedSec > 0 || snap.worldEvent) && (
          <div className="flex flex-wrap justify-center gap-1">
            {snap.boostIncomeSec > 0 && (
              <span className="rounded-lg border-2 border-[#1e1b4b] bg-emerald-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                2x $ · {formatTime(snap.boostIncomeSec)}
              </span>
            )}
            {snap.boostSpeedSec > 0 && (
              <span className="rounded-lg border-2 border-[#1e1b4b] bg-sky-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                2x SPD · {formatTime(snap.boostSpeedSec)}
              </span>
            )}
            {snap.worldEvent && (
              <span className="flex items-center gap-1 rounded-lg border-2 border-[#1e1b4b] bg-purple-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                <Sparkles className="h-3 w-3" />
                {snap.worldEvent.name}
              </span>
            )}
          </div>
        )}
      </div>

      {/* RIGHT SIDE (top-right): Money & Speed pills (gameplay_storyboard.png!) */}
      <div className="pointer-events-auto fixed right-2.5 top-2 flex flex-col items-end gap-1.5 sm:right-3 sm:top-2.5">
        <div
          key={coinBumpKey}
          className="coin-bump flex h-9 min-w-[104px] items-center justify-end gap-1.5 rounded-full border-[3px] border-[#1e1b4b] bg-gradient-to-b from-amber-300 to-amber-500 px-3 shadow-[0_3px_0_#1e1b4b] sm:h-10 sm:min-w-[126px]"
        >
          <Coins className="h-4 w-4 shrink-0 text-[#1e1b4b]" />
          <span className="game-text-outline font-display text-sm font-bold tabular-nums text-white sm:text-base whitespace-nowrap">
            $ {formatShort(snap.coins)}
          </span>
          {snap.incomePerSec > 0 && (
            <span className="hidden font-mono text-[10px] font-extrabold tabular-nums text-[#1e1b4b] md:inline">
              +{formatShort(snap.incomePerSec)}/s
            </span>
          )}
        </div>

        <div className="flex h-8 min-w-[104px] items-center justify-end gap-1.5 rounded-full border-[3px] border-[#1e1b4b] bg-gradient-to-b from-cyan-300 to-sky-500 px-3 shadow-[0_3px_0_#1e1b4b] sm:h-9 sm:min-w-[126px]">
          <Zap className="h-3.5 w-3.5 shrink-0 fill-white text-[#1e1b4b]" />
          <span className="game-text-outline font-display text-xs font-bold tabular-nums text-white sm:text-sm whitespace-nowrap">
            SPEED {formatShort(snap.speedStat)}
          </span>
        </div>

        {/* Compact Minimap neatly below Speed (hidden on ultra-short heights to prevent overlapping Jump) */}
        {snap.saveData.customise.showMinimap && (
          <div className="hidden h-[72px] w-[72px] overflow-hidden rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-[#1e3a5f] to-[#132540] shadow-[0_3px_0_#1e1b4b] sm:block [@media(max-height:430px)]:hidden">
            <div className="pt-0.5 text-center font-display text-[9px] font-bold tracking-wide text-sky-200">
              MAP
            </div>
            <div className="relative h-[52px] w-full">
              {snap.minimapEntities.map((ent) => {
                const rx = 50 + (ent.x / 46) * 44;
                const dz = ent.z - snap.playerPos.z;
                const ry = 50 + Math.max(-42, Math.min(42, dz * 0.42));
                return (
                  <span
                    key={ent.id}
                    className="absolute rounded-full"
                    style={{
                      left: `${Math.max(8, Math.min(92, rx))}%`,
                      top: `${Math.max(10, Math.min(90, ry))}%`,
                      width: ent.kind === 'player' ? '8px' : ent.kind === 'base' ? '9px' : '5px',
                      height: ent.kind === 'player' ? '8px' : ent.kind === 'base' ? '9px' : '5px',
                      backgroundColor: ent.color,
                      transform: 'translate(-50%, -50%)',
                      border: ent.kind === 'player' ? '1.5px solid #1e1b4b' : 'none',
                    }}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* LEFT MIDDLE: SHOP / INDEX / MORE (exact storyboard position!) */}
      <div className="pointer-events-auto fixed left-2.5 top-[44%] flex -translate-y-1/2 flex-col gap-1.5 sm:left-3 sm:gap-2">
        <button
          onClick={() => openModal({ type: 'shops', shopTab: 'trails' })}
          className="egg-btn flex h-11 w-[76px] items-center justify-center gap-1 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-emerald-400 to-green-600 px-2 font-display text-xs font-bold text-white shadow-[0_4px_0_#1e1b4b] sm:h-12 sm:w-[90px] sm:text-sm [@media(max-height:430px)]:h-9"
        >
          <ShoppingBag className="h-4 w-4 shrink-0 stroke-[2.5]" />
          <span className="game-text-outline">SHOP</span>
        </button>

        <button
          onClick={() => openModal({ type: 'index' })}
          className="egg-btn relative flex h-11 w-[76px] items-center justify-center gap-1 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-blue-400 to-blue-600 px-2 font-display text-xs font-bold text-white shadow-[0_4px_0_#1e1b4b] sm:h-12 sm:w-[90px] sm:text-sm [@media(max-height:430px)]:h-9"
        >
          <BookOpen className="h-4 w-4 shrink-0 stroke-[2.5]" />
          <span className="game-text-outline">INDEX</span>
          {hasIndexReward && (
            <span
              className="absolute -right-1.5 -top-1.5 h-4 w-4 rounded-full border-2 border-[#1e1b4b] bg-rose-500"
              aria-label="Unclaimed reward"
            />
          )}
        </button>

        <button
          onClick={() => {
            onButtonClick?.();
            setMoreOpen((v) => !v);
          }}
          className="egg-btn flex h-9 w-[76px] items-center justify-center gap-1 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-violet-400 to-purple-600 px-2 font-display text-[11px] font-bold text-white shadow-[0_3px_0_#1e1b4b] sm:h-10 sm:w-[90px] sm:text-xs [@media(max-height:430px)]:h-8"
        >
          {moreOpen ? (
            <X className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
          ) : (
            <LayoutGrid className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
          )}
          <span className="game-text-outline">{moreOpen ? 'CLOSE' : 'MORE'}</span>
        </button>

        {/* Expandable MORE Drawer (keeps every secondary world & feature accessible) */}
        {moreOpen && (
          <div className="game-popover-in fixed left-[94px] top-1/2 z-30 w-56 -translate-y-1/2 rounded-3xl border-[3px] border-[#1e1b4b] bg-[#fffaf0] p-2.5 shadow-[0_6px_0_#1e1b4b] sm:left-[110px]">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                {
                  icon: Backpack,
                  label: `${t.pen} ${snap.petCount}/${snap.penSlots}`,
                  bg: 'from-lime-400 to-emerald-600',
                  action: () => openModal({ type: 'pen' }),
                },
                {
                  icon: Flame,
                  label: t.fuse,
                  bg: 'from-pink-400 to-rose-600',
                  action: () => openModal({ type: 'fuse' }),
                },
                {
                  icon: Calendar,
                  label: t.daily,
                  bg: 'from-amber-400 to-orange-500',
                  action: () => openModal({ type: 'daily' }),
                },
                {
                  icon: Award,
                  label: t.quests,
                  bg: 'from-purple-400 to-violet-600',
                  action: () => openModal({ type: 'quests' }),
                },
                {
                  icon: Palette,
                  label: t.customise,
                  bg: 'from-rose-400 to-pink-600',
                  action: () => openModal({ type: 'customise' }),
                },
                {
                  icon: RefreshCw,
                  label: `${t.rebirth} ${snap.rebirths}`,
                  bg: 'from-fuchsia-400 to-purple-700',
                  action: () => openModal({ type: 'rebirth' }),
                },
                {
                  icon: Handshake,
                  label: 'Trade',
                  bg: 'from-emerald-400 to-teal-600',
                  action: () => openModal({ type: 'trade' }),
                },
                {
                  icon: Home,
                  label: 'Base',
                  bg: 'from-sky-400 to-blue-600',
                  action: () => {
                    setMoreOpen(false);
                    onReturnHome();
                  },
                },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={item.action}
                  className={`egg-btn flex h-9 items-center justify-center gap-1 rounded-xl border-2 border-[#1e1b4b] bg-gradient-to-b ${item.bg} px-1.5 text-[11px] font-bold text-white shadow-[0_2px_0_#1e1b4b]`}
                >
                  <item.icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
            <div className="mt-2 border-t-2 border-slate-200 pt-2">
              <div className="mb-1 text-center text-[10px] font-extrabold text-slate-500">BONUS WORLDS</div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { icon: Snowflake, label: 'Winter', bg: 'from-cyan-400 to-sky-600', action: () => openModal({ type: 'winter' }) },
                  { icon: Swords, label: 'Boss', bg: 'from-red-400 to-red-700', action: () => openModal({ type: 'boss' }) },
                  { icon: Fish, label: 'Fishing', bg: 'from-teal-400 to-cyan-700', action: () => openModal({ type: 'fishing' }) },
                  { icon: Rocket, label: 'Alien', bg: 'from-indigo-400 to-purple-700', action: () => openModal({ type: 'alien' }) },
                ].map((w) => (
                  <button
                    key={w.label}
                    onClick={w.action}
                    className={`egg-btn flex h-8 items-center justify-center gap-1 rounded-xl border-2 border-[#1e1b4b] bg-gradient-to-b ${w.bg} px-1.5 text-[11px] font-bold text-white shadow-[0_2px_0_#1e1b4b]`}
                  >
                    <w.icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{w.label}</span>
                  </button>
                ))}
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => openModal({ type: 'account' })}
                  className="egg-btn flex h-8 items-center justify-center gap-1 rounded-xl border-2 border-[#1e1b4b] bg-gradient-to-b from-sky-400 to-blue-600 px-1.5 text-[11px] font-bold text-white shadow-[0_2px_0_#1e1b4b]"
                >
                  <Cloud className="h-3.5 w-3.5 shrink-0" />
                  <span>Cloud</span>
                </button>
                <button
                  onClick={() => openModal({ type: 'gmail' })}
                  className="egg-btn flex h-8 items-center justify-center gap-1 rounded-xl border-2 border-[#1e1b4b] bg-gradient-to-b from-rose-400 to-red-600 px-1.5 text-[11px] font-bold text-white shadow-[0_2px_0_#1e1b4b]"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span>Gmail</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM-LEFT (or Right if swapped): Circular Joystick */}
      <div
        className={`pointer-events-auto fixed bottom-3 sm:bottom-4 ${
          swapped ? 'right-2.5 sm:right-3' : 'left-2.5 sm:left-3'
        }`}
      >
        <div
          ref={joyBaseRef}
          className="flex h-24 w-24 shrink-0 touch-none items-center justify-center rounded-full border-[4px] border-[#1e1b4b] bg-slate-400/75 shadow-[0_4px_0_#1e1b4b] sm:h-28 sm:w-28"
          style={{
            transform: `scale(${joyScale})`,
            transformOrigin: swapped ? 'bottom right' : 'bottom left',
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            joyPointerId.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (joyPointerId.current !== e.pointerId) return;
            e.stopPropagation();
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (joyPointerId.current !== e.pointerId) return;
            joyPointerId.current = null;
            setJoyKnob({ x: 0, y: 0 });
            onJoystick(0, 0);
          }}
          onPointerCancel={() => {
            joyPointerId.current = null;
            setJoyKnob({ x: 0, y: 0 });
            onJoystick(0, 0);
          }}
        >
          <div
            className="h-10 w-10 rounded-full border-[3px] border-[#1e1b4b] bg-white shadow-md sm:h-12 sm:w-12"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      </div>

      {/* BOTTOM-CENTRE: 5 Functional Item Slots (gameplay_storyboard.png!) */}
      <div className="pointer-events-auto fixed bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 sm:bottom-4 sm:gap-2">
        {/* Slot 1: Equipped Gear */}
        <button
          onClick={() => {
            onButtonClick?.();
            onUseGear();
          }}
          className={`egg-btn flex h-12 w-12 flex-col items-center justify-center rounded-xl border-[3px] border-[#1e1b4b] shadow-[0_3px_0_#1e1b4b] sm:h-14 sm:w-14 ${
            equippedGear ? 'bg-gradient-to-b from-rose-500 to-red-700 text-white' : 'bg-[#334155]/90 text-slate-300'
          }`}
          title={equippedGear ? equippedGear.name : 'Gear'}
          aria-label="Gear Slot"
        >
          <Swords className="h-4 w-4 sm:h-5 sm:w-5" />
          <span className="font-mono text-[9px] font-extrabold leading-tight">
            {gearCd > 0 ? `${Math.ceil(gearCd)}s` : equippedGear ? 'GEAR' : '1'}
          </span>
        </button>

        {/* Slot 2: Mount / Vehicle */}
        <button
          onClick={() => {
            onButtonClick?.();
            onToggleMount();
          }}
          className={`egg-btn flex h-12 w-12 flex-col items-center justify-center rounded-xl border-[3px] border-[#1e1b4b] shadow-[0_3px_0_#1e1b4b] sm:h-14 sm:w-14 ${
            snap.isMounted
              ? 'bg-gradient-to-b from-violet-400 to-purple-700 text-white'
              : 'bg-[#334155]/90 text-slate-200'
          }`}
          title={t.mount}
          aria-label="Mount Slot"
        >
          <Bike className="h-4 w-4 sm:h-5 sm:w-5" />
          <span className="font-mono text-[9px] font-extrabold leading-tight">
            {snap.isMounted ? 'ON' : 'RIDE'}
          </span>
        </button>

        {/* Slot 3: Base Shield */}
        <button
          onClick={() => {
            onButtonClick?.();
            onActivateShield();
          }}
          className={`egg-btn flex h-12 w-12 flex-col items-center justify-center rounded-xl border-[3px] border-[#1e1b4b] shadow-[0_3px_0_#1e1b4b] sm:h-14 sm:w-14 ${
            snap.shieldActiveSec > 0
              ? 'bg-gradient-to-b from-sky-300 to-blue-600 text-white'
              : 'bg-[#334155]/90 text-slate-200'
          }`}
          title="Base Shield"
          aria-label="Shield Slot"
        >
          <Shield className="h-4 w-4 sm:h-5 sm:w-5" />
          <span className="font-mono text-[9px] font-extrabold leading-tight">
            {snap.shieldActiveSec > 0
              ? `${snap.shieldActiveSec}s`
              : snap.shieldCooldownSec > 0
                ? `${snap.shieldCooldownSec}s`
                : 'SHLD'}
          </span>
        </button>

        {/* Slot 4: Return Home / Base */}
        <button
          onClick={() => {
            onButtonClick?.();
            onReturnHome();
          }}
          className="egg-btn flex h-12 w-12 flex-col items-center justify-center rounded-xl border-[3px] border-[#1e1b4b] bg-[#334155]/90 text-sky-200 shadow-[0_3px_0_#1e1b4b] sm:h-14 sm:w-14"
          title="Return to Base"
          aria-label="Base Slot"
        >
          <Home className="h-4 w-4 sm:h-5 sm:w-5" />
          <span className="font-mono text-[9px] font-extrabold leading-tight">BASE</span>
        </button>

        {/* Slot 5: Grab / Interact context slot (highlights yellow when near egg/nest/stall!) */}
        <button
          onClick={() => {
            onButtonClick?.();
            onInteract();
          }}
          className={`egg-btn flex h-12 w-12 flex-col items-center justify-center rounded-xl border-[3px] border-[#1e1b4b] shadow-[0_3px_0_#1e1b4b] sm:h-14 sm:w-14 ${
            snap.contextPrompt && !snap.carriedEgg
              ? 'text-[#1e1b4b]'
              : 'bg-[#334155]/90 text-slate-200'
          }`}
          style={
            snap.contextPrompt && !snap.carriedEgg
              ? { backgroundColor: snap.contextPrompt.color ?? '#facc15' }
              : undefined
          }
          title={snap.contextPrompt?.label ?? t.grab}
          aria-label="Interact Slot"
        >
          <Hand className="h-4 w-4 sm:h-5 sm:w-5" />
          <span className="font-mono text-[9px] font-extrabold leading-tight">
            {snap.contextPrompt && !snap.carriedEgg ? 'GRAB' : 'E'}
          </span>
        </button>
      </div>

      {/* BOTTOM-RIGHT (or Left if swapped): DROP (only while carrying!) directly above big orange JUMP */}
      <div
        className={`pointer-events-auto fixed bottom-3 flex flex-col items-center gap-2 sm:bottom-4 ${
          swapped ? 'left-2.5 sm:left-3.5' : 'right-2.5 sm:right-3.5'
        }`}
        style={{
          transform: `scale(${btnScale})`,
          transformOrigin: swapped ? 'bottom left' : 'bottom right',
        }}
      >
        {snap.carriedEgg && (
          <button
            onClick={() => {
              onButtonClick?.();
              onDrop();
            }}
            className="egg-btn flex h-11 min-w-[78px] items-center justify-center gap-1 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-rose-400 to-red-600 px-3 font-display text-xs font-bold text-white shadow-[0_4px_0_#1e1b4b] sm:h-12"
            aria-label={t.drop}
          >
            <ArrowDown className="h-4 w-4 shrink-0 stroke-[3]" />
            <span className="game-text-outline">{t.drop.toUpperCase()}</span>
          </button>
        )}

        <button
          onClick={onJump}
          className="egg-btn flex h-20 w-20 flex-col items-center justify-center rounded-full border-[4px] border-[#1e1b4b] bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-white shadow-[0_5px_0_#1e1b4b] sm:h-24 sm:w-24"
          aria-label={t.jump}
        >
          <ArrowUp className="h-7 w-7 stroke-[3] sm:h-8 sm:w-8" />
          <span className="game-text-outline font-display text-xs font-bold leading-none sm:text-sm">
            JUMP
          </span>
        </button>
      </div>
    </div>
  );
}
