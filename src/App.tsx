import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { AccountMailModal } from './components/AccountMailModal';
import { GameHUD } from './components/GameHUD';
import { HatchReveal } from './components/HatchReveal';
import { Modals } from './components/Modals';
import { EggDashEngine } from './game/engine';
import { ActiveModalType, GameSnapshot } from './game/types';

function tryLockLandscape() {
  try {
    const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (orient?.lock) {
      void orient.lock('landscape').catch(() => {
        // Browsers may reject outside fullscreen or on desktop — handled by portrait prompt overlay
      });
    }
  } catch {
    // Ignore unsupported orientation lock APIs
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<EggDashEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [modal, setModal] = useState<ActiveModalType>({ type: 'none' });
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth && window.innerWidth < 900
  );

  useEffect(() => {
    const updateOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 900);
    };
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new EggDashEngine(
      el,
      (nextSnap) => setSnap(nextSnap),
      (type, tab) => {
        setModal({
          type: type as ActiveModalType['type'],
          shopTab: tab as ActiveModalType['shopTab'],
        });
      }
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setPaused(modal.type === 'pause');
  }, [modal.type]);

  const lang = snap?.saveData.customise.language ?? 'en';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#69c6fa]">
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="h-full w-full" />

      {snap && (
        <GameHUD
          snap={snap}
          onStart={() => {
            tryLockLandscape();
            engineRef.current?.startGame();
          }}
          onOpenModal={(m) => setModal(m)}
          onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
          onJump={() => engineRef.current?.jump()}
          onDrop={() => engineRef.current?.dropCarriedEgg(true)}
          onInteract={() => engineRef.current?.triggerContextAction()}
          onUseGear={() => engineRef.current?.useEquippedGear()}
          onToggleMount={() => engineRef.current?.toggleMount()}
          onReturnHome={() => engineRef.current?.returnToBase()}
          onActivateShield={() => engineRef.current?.activateBaseShield()}
          onDismissOffline={() => engineRef.current?.dismissOfflineEarnings()}
          onButtonClick={() => engineRef.current?.playButton()}
        />
      )}

      {snap && modal.type !== 'none' && modal.type !== 'account' && modal.type !== 'gmail' && (
        <Modals
          active={modal}
          snap={snap}
          engine={engineRef.current}
          onClose={() => setModal({ type: 'none' })}
          onSwitchModal={(m) => setModal(m)}
        />
      )}

      {snap && (modal.type === 'account' || modal.type === 'gmail') && engineRef.current && (
        <AccountMailModal
          initialTab={modal.type === 'gmail' ? 'gmail' : 'cloud'}
          snap={snap}
          engine={engineRef.current}
          onClose={() => setModal({ type: 'none' })}
        />
      )}

      {snap?.hatchReveal && (
        <HatchReveal
          data={snap.hatchReveal}
          lang={snap.saveData.customise.language}
          onClose={() => engineRef.current?.dismissHatchReveal()}
        />
      )}

      {/* Landscape-only guard overlay on portrait mobile viewports */}
      {isPortrait && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 text-center"
          style={{ background: 'linear-gradient(180deg, #1b1048 0%, #3b1e8c 60%, #5b30c4 100%)' }}
        >
          <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-3xl border-[4px] border-[#1e1b4b] bg-amber-300 shadow-[0_6px_0_#1e1b4b]">
            <RotateCcw className="h-12 w-12 text-[#1e1b4b]" />
          </div>
          <h2 className="game-text-outline font-display text-3xl font-bold text-white">
            {lang === 'bn' ? 'ফোনটি আড়াআড়ি ঘোরান' : 'Rotate to Landscape'}
          </h2>
          <p className="mt-2 max-w-xs text-sm font-bold text-white/85">
            {lang === 'bn'
              ? 'Egg Dash খেলতে অনুগ্রহ করে আপনার ফোনটি ল্যান্ডস্কেপ (আড়াআড়ি) মোডে রাখুন।'
              : 'Egg Dash is built for landscape mode. Please turn your device sideways to play.'}
          </p>
          <button
            onClick={tryLockLandscape}
            className="egg-btn mt-5 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-amber-300 to-orange-500 px-6 py-2.5 font-display text-base font-bold text-white shadow-[0_4px_0_#1e1b4b]"
          >
            <span className="game-text-outline">{lang === 'bn' ? 'ল্যান্ডস্কেপ লক করুন' : 'Lock Landscape'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
