import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { I18N } from '../game/config/customise';
import { MUTATIONS, RARITIES, SIZE_BY_ID } from '../game/config/economy';
import { formatShort } from '../game/format';
import { HatchRevealData, LanguageCode, PetArchetype } from '../game/types';

interface HatchRevealProps {
  data: HatchRevealData;
  lang: LanguageCode;
  onClose: () => void;
}

function PetIllustration({
  archetype,
  color,
  accent,
}: {
  archetype?: PetArchetype;
  color: string;
  accent: string;
}) {
  const isBird = archetype === 'chick' || archetype === 'duck' || archetype === 'bird';
  const isBunny = archetype === 'bunny';
  const isCatFox = archetype === 'cat' || archetype === 'fox' || archetype === 'lion';
  const isHorned = archetype === 'dragon' || archetype === 'dino' || archetype === 'calf';
  const isShell = archetype === 'turtle' || archetype === 'hedgehog';
  const isAmphib = archetype === 'frog' || archetype === 'whale' || archetype === 'otter';

  return (
    <svg viewBox="0 0 120 120" className="mx-auto h-28 w-28 drop-shadow-[0_6px_0_rgba(15,23,42,0.45)] sm:h-32 sm:w-32">
      {/* Ears / Horns / Crest based on archetype */}
      {isBunny && (
        <>
          <ellipse cx="44" cy="24" rx="8" ry="18" fill={color} stroke="#1e1b4b" strokeWidth="4" />
          <ellipse cx="76" cy="24" rx="8" ry="18" fill={color} stroke="#1e1b4b" strokeWidth="4" />
          <ellipse cx="44" cy="25" rx="4" ry="10" fill={accent} />
          <ellipse cx="76" cy="25" rx="4" ry="10" fill={accent} />
        </>
      )}
      {isCatFox && (
        <>
          <polygon points="34,42 40,16 56,34" fill={color} stroke="#1e1b4b" strokeWidth="4" strokeLinejoin="round" />
          <polygon points="86,42 80,16 64,34" fill={color} stroke="#1e1b4b" strokeWidth="4" strokeLinejoin="round" />
          <polygon points="40,36 43,23 51,33" fill={accent} />
          <polygon points="80,36 77,23 69,33" fill={accent} />
        </>
      )}
      {isHorned && (
        <>
          <polygon points="38,36 28,15 50,30" fill="#fde047" stroke="#1e1b4b" strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="82,36 92,15 70,30" fill="#fde047" stroke="#1e1b4b" strokeWidth="3.5" strokeLinejoin="round" />
        </>
      )}
      {isBird && (
        <polygon points="56,24 60,12 66,24" fill={accent} stroke="#1e1b4b" strokeWidth="3" strokeLinejoin="round" />
      )}
      {isShell && (
        <ellipse cx="60" cy="76" rx="34" ry="26" fill={accent} stroke="#1e1b4b" strokeWidth="4" />
      )}
      {isAmphib && (
        <>
          <circle cx="44" cy="34" r="9" fill={color} stroke="#1e1b4b" strokeWidth="4" />
          <circle cx="76" cy="34" r="9" fill={color} stroke="#1e1b4b" strokeWidth="4" />
        </>
      )}

      {/* Body */}
      <ellipse cx="60" cy="78" rx="28" ry="25" fill={color} stroke="#1e1b4b" strokeWidth="4" />
      <ellipse cx="60" cy="82" rx="16" ry="13" fill={accent} opacity="0.55" />

      {/* Head */}
      <circle cx="60" cy="46" r="23" fill={color} stroke="#1e1b4b" strokeWidth="4" />

      {/* Eyes */}
      <ellipse cx="50" cy="43" rx="4.5" ry="6" fill="#1e1b4b" />
      <ellipse cx="70" cy="43" rx="4.5" ry="6" fill="#1e1b4b" />
      <circle cx="48.5" cy="41" r="1.8" fill="#ffffff" />
      <circle cx="68.5" cy="41" r="1.8" fill="#ffffff" />

      {/* Cheeks */}
      <ellipse cx="42" cy="51" rx="4" ry="2.5" fill="#fb7185" opacity="0.55" />
      <ellipse cx="78" cy="51" rx="4" ry="2.5" fill="#fb7185" opacity="0.55" />

      {/* Beak or Cute Smile */}
      {isBird ? (
        <polygon points="53,51 67,51 60,61" fill="#fb923c" stroke="#1e1b4b" strokeWidth="3" strokeLinejoin="round" />
      ) : (
        <path d="M53,53 Q60,59 67,53" fill="none" stroke="#1e1b4b" strokeWidth="3.2" strokeLinecap="round" />
      )}
    </svg>
  );
}

function SpeckledEggSvg({
  color,
  cracked,
  shaking,
}: {
  color: string;
  cracked: boolean;
  shaking: boolean;
}) {
  return (
    <svg
      viewBox="0 0 110 132"
      className={`mx-auto h-32 w-28 drop-shadow-[0_8px_0_rgba(15,23,42,0.5)] sm:h-36 sm:w-32 ${
        shaking ? 'egg-wobble' : ''
      }`}
    >
      <defs>
        <radialGradient id="eggShine" cx="35%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="68%" stopColor="#fff7e6" />
          <stop offset="100%" stopColor={color} />
        </radialGradient>
      </defs>
      <path
        d="M55 8 C28 8 14 54 14 82 C14 110 32 124 55 124 C78 124 96 110 96 82 C96 54 82 8 55 8 Z"
        fill="url(#eggShine)"
        stroke="#1e1b4b"
        strokeWidth="5"
      />
      {/* Speckled spots */}
      <circle cx="42" cy="40" r="6" fill={color} opacity="0.72" />
      <circle cx="68" cy="34" r="5" fill={color} opacity="0.72" />
      <circle cx="34" cy="70" r="7" fill={color} opacity="0.75" />
      <circle cx="72" cy="64" r="8" fill={color} opacity="0.75" />
      <circle cx="54" cy="96" r="9" fill={color} opacity="0.72" />
      <circle cx="76" cy="92" r="5" fill={color} opacity="0.72" />
      <circle cx="34" cy="100" r="5" fill={color} opacity="0.65" />
      {/* Glossy highlight */}
      <ellipse cx="38" cy="34" rx="7" ry="12" transform="rotate(-22 38 34)" fill="#ffffff" opacity="0.55" />

      {/* Side shake motion lines matching animations.png */}
      {shaking && !cracked && (
        <>
          <path
            d="M12,32 Q-2,66 12,100"
            fill="none"
            stroke="#1e1b4b"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.82"
          />
          <path
            d="M98,32 Q112,66 98,100"
            fill="none"
            stroke="#1e1b4b"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.82"
          />
        </>
      )}

      {/* Jagged glowing orange-yellow crack for Step 2 */}
      {cracked && (
        <polyline
          points="10,56 36,68 28,84 62,88 54,66 98,54"
          fill="none"
          stroke="#fb923c"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: 'drop-shadow(0 0 8px #facc15)' }}
        />
      )}
    </svg>
  );
}

export function HatchReveal({ data, lang, onClose }: HatchRevealProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const t = I18N[lang];
  const rarity = RARITIES[data.rarity];
  const mut = MUTATIONS[data.mutation];
  const size = SIZE_BY_ID[data.size];

  useEffect(() => {
    setStep(1);
    const t1 = window.setTimeout(() => setStep(2), 900);
    const t2 = window.setTimeout(() => setStep(3), 1850);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [data.petId, data.incomePerSec]);

  const advanceOrClose = () => {
    if (step < 3) setStep(3);
    else onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4"
      style={{
        background: 'linear-gradient(180deg, #1b1048 0%, #3b1e8c 55%, #5b30c4 100%)',
      }}
      onClick={advanceOrClose}
    >
      <div
        className="relative flex w-full max-w-xl flex-col items-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Heading */}
        <h2 className="game-text-outline mb-3 font-display text-2xl font-bold text-white sm:text-3xl">
          {step === 1
            ? 'Hatch: shake > crack > reveal'
            : step === 2
              ? 'It is cracking!'
              : lang === 'bn'
                ? `${data.nameBn} পাওয়া গেছে!`
                : 'New Pet Unlocked!'}
        </h2>

        {/* Main Center Stage */}
        <div
          className="relative flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64"
          onClick={advanceOrClose}
        >
          {step === 3 && (
            <div
              className="sun-spin pointer-events-none absolute inset-0 rounded-full opacity-90"
              style={{
                background:
                  'repeating-conic-gradient(from 0deg, #fde047 0deg 10deg, transparent 10deg 30deg)',
                WebkitMaskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
                maskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
              }}
            />
          )}

          {step === 1 && <SpeckledEggSvg color={rarity.color} cracked={false} shaking />}
          {step === 2 && <SpeckledEggSvg color={rarity.color} cracked shaking />}
          {step === 3 && (
            <div className="pet-jump-out relative z-10 flex flex-col items-center">
              <PetIllustration
                archetype={data.archetype}
                color={data.color}
                accent={data.accentColor}
              />
            </div>
          )}
        </div>

        {/* 3-Step Indicator Pills matching Screen 6 reference */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {[
            { num: 1 as const, label: '1. SHAKE' },
            { num: 2 as const, label: '2. CRACK' },
            { num: 3 as const, label: '3. NEW PET!' },
          ].map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <div
                key={s.num}
                className={`rounded-full border-[3px] border-[#1e1b4b] px-3.5 py-1 font-display text-xs font-bold shadow-[0_3px_0_#1e1b4b] transition-transform sm:text-sm ${
                  active
                    ? 'scale-105 bg-gradient-to-b from-amber-400 to-orange-500 text-white'
                    : done
                      ? 'bg-emerald-400 text-[#1e1b4b]'
                      : 'bg-white/20 text-white/75'
                }`}
              >
                <span className={active ? 'game-text-outline' : ''}>{s.label}</span>
              </div>
            );
          })}
        </div>

        {/* Pet Details & Action Button on Step 3 */}
        {step === 3 ? (
          <div className="game-modal-card mt-4 w-full max-w-sm rounded-3xl border-[4px] border-[#1e1b4b] bg-[#fffaf0] p-4 shadow-[0_8px_0_#1e1b4b]">
            {data.isNew && (
              <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-amber-300 px-3 py-0.5 text-[11px] font-extrabold uppercase text-[#1e1b4b]">
                <Sparkles className="h-3.5 w-3.5" />
                {t.newPet}
              </div>
            )}
            <div className="font-display text-2xl font-bold text-[#1e1b4b]">
              {lang === 'bn' ? data.nameBn : data.name}
            </div>
            <div className="mt-0.5 text-xs font-extrabold" style={{ color: rarity.color }}>
              {lang === 'bn' ? rarity.labelBn : rarity.label}
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="text-slate-600">{size.label}</span>
              {data.mutation !== 'none' && (
                <>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span style={{ color: mut.color === '#ffffff' ? '#475569' : mut.color }}>
                    {mut.label}
                  </span>
                </>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-2xl border-2 border-[#1e1b4b]/15 bg-amber-50 p-2.5 text-left">
              <div>
                <div className="text-[10px] font-extrabold uppercase text-slate-500">Income</div>
                <div className="font-mono text-base font-extrabold tabular-nums text-emerald-600">
                  +{formatShort(data.incomePerSec)}/s
                </div>
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase text-slate-500">Sell Value</div>
                <div className="font-mono text-base font-extrabold tabular-nums text-amber-600">
                  ${formatShort(data.sellPrice)}
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              className="egg-btn mt-3.5 w-full rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-amber-300 to-orange-500 py-3 font-display text-lg font-bold text-white shadow-[0_4px_0_#1e1b4b]"
            >
              <span className="game-text-outline">Awesome!</span>
            </button>
          </div>
        ) : (
          <button
            onClick={() => setStep(3)}
            className="mt-5 rounded-full border-2 border-white/40 bg-white/10 px-4 py-1.5 text-xs font-bold text-white hover:bg-white/20"
          >
            Tap to skip animation
          </button>
        )}
      </div>
    </div>
  );
}
