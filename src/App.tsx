import { useCallback, useEffect, useRef, useState } from 'react';
import { FrostsweepEngine } from './game/engine';
import { createDefaultSave, loadSaveData, writeSaveData } from './game/storage';
import {
  GamePhase,
  getUpgradeCost,
  HudSnapshot,
  MAX_STAGES,
  RoundSummary,
  SaveData,
  UPGRADE_SPECS,
  UpgradeKey,
} from './game/types';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/PauseAndEndModal';
import { StageSelectModal } from './components/StageSelectModal';
import { TitleScreen } from './components/TitleScreen';
import { UpgradeModal } from './components/UpgradeModal';

const INITIAL_HUD: HudSnapshot = {
  round: 1,
  districtName: 'Maple Square',
  isHard: false,
  timeRemaining: 65,
  totalTime: 65,
  clearedPct: 0,
  targetPct: 75,
  quotaMet: false,
  score: 0,
  coins: 0,
  combo: 1,
  comboTimerRatio: 0,
  boostRatio: 1,
  isDrifting: false,
  isOnIce: false,
  isBoosting: false,
  speedKmh: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FrostsweepEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [roundSummary, setRoundSummary] = useState<RoundSummary | null>(null);

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      writeSaveData(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSave = saveRef.current;
    const engine = new FrostsweepEngine(mount, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onRoundEnd: (summary) => {
        setRoundSummary(summary);
        updateSave((prev) => {
          const prevRec = prev.stageRecords[summary.round];
          const nextCoins = prev.coins + summary.coinsEarned;
          const nextUnlocked = summary.success
            ? Math.min(MAX_STAGES, Math.max(prev.highestUnlockedStage, summary.round + 1))
            : prev.highestUnlockedStage;

          const nextRecords = { ...prev.stageRecords };
          if (summary.success) {
            nextRecords[summary.round] = {
              bestPct: Math.max(prevRec?.bestPct ?? 0, summary.clearedPct),
              bestScore: Math.max(prevRec?.bestScore ?? 0, summary.roundScore),
              stars: Math.max(prevRec?.stars ?? 0, summary.stars),
            };
          }

          return {
            ...prev,
            coins: nextCoins,
            highestUnlockedStage: nextUnlocked,
            bestTotalScore: Math.max(prev.bestTotalScore, summary.roundScore),
            stageRecords: nextRecords,
          };
        });
        setPhase(summary.success ? 'round_clear' : 'game_over');
      },
    });

    engine.audio.setMuted(initialSave.muted);
    engine.loadRound(initialSave.highestUnlockedStage, initialSave.upgrades);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [updateSave]);

  const handleLaunchStage = useCallback((roundNum: number, resetScore = true) => {
    const cur = saveRef.current;
    setRoundSummary(null);
    setPhase('playing');
    engineRef.current?.startRound(roundNum, cur.upgrades, cur.coins, resetScore ? 0 : undefined);
  }, []);

  const handleContinue = useCallback(() => {
    handleLaunchStage(saveRef.current.highestUnlockedStage, true);
  }, [handleLaunchStage]);

  const handleOpenStageSelect = useCallback(() => {
    engineRef.current?.setPhase('stage_select');
    setRoundSummary(null);
    setPhase('stage_select');
  }, []);

  const handleToggleMute = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.audio.unlock();
    const nextMuted = eng.audio.toggleMute();
    updateSave((prev) => ({ ...prev, muted: nextMuted }));
  }, [updateSave]);

  const handlePause = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    engineRef.current?.setPhase('paused');
    setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    engineRef.current?.setPhase('playing');
    setPhase('playing');
  }, []);

  const handleRestartRound = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.restartCurrentRound();
    setPhase('playing');
  }, []);

  const handleRetryAfterGameOver = useCallback(() => {
    if (!roundSummary) return;
    handleLaunchStage(roundSummary.round, true);
  }, [roundSummary, handleLaunchStage]);

  const handleQuitToTitle = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const cur = saveRef.current;
    setRoundSummary(null);
    eng.loadRound(cur.highestUnlockedStage, cur.upgrades);
    eng.setPhase('title');
    setPhase('title');
  }, []);

  const handleBuyUpgrade = useCallback(
    (key: UpgradeKey) => {
      const cur = saveRef.current;
      const spec = UPGRADE_SPECS.find((s) => s.key === key);
      if (!spec) return;
      const curLevel = cur.upgrades[key];
      if (curLevel >= spec.maxLevel) return;
      const cost = getUpgradeCost(spec, curLevel);
      if (cur.coins < cost) return;

      const nextUpgrades = { ...cur.upgrades, [key]: curLevel + 1 };
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins - cost,
        upgrades: nextUpgrades,
      }));
      engineRef.current?.audio.playUpgradePurchase();
      engineRef.current?.updateUpgradesPreview(nextUpgrades);
    },
    [updateSave]
  );

  const handleNextRound = useCallback(() => {
    if (!roundSummary) return;
    if (roundSummary.round >= MAX_STAGES) {
      handleOpenStageSelect();
      return;
    }
    handleLaunchStage(roundSummary.round + 1, false);
  }, [roundSummary, handleLaunchStage, handleOpenStageSelect]);

  const handleResetSave = useCallback(() => {
    const fresh = createDefaultSave();
    fresh.muted = saveRef.current.muted;
    saveRef.current = fresh;
    setSave(fresh);
    writeSaveData(fresh);
    engineRef.current?.loadRound(1, fresh.upgrades);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }
      if (phaseRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleContinue();
      } else if (phaseRef.current === 'playing' && e.code === 'Escape') {
        e.preventDefault();
        handlePause();
      } else if (phaseRef.current === 'paused' && e.code === 'Escape') {
        e.preventDefault();
        handleResume();
      } else if (phaseRef.current === 'round_clear' && e.code === 'Enter') {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleContinue, handlePause, handleResume, handleToggleMute, handleNextRound]);

  // Display live coins accurately during active shift (base saved coins + mid-round golden drift coins)
  const displayHud: HudSnapshot = {
    ...hud,
    coins: phase === 'playing' ? hud.coins : save.coins,
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#182232]">
      {/* Isolated WebGL canvas mount — React state updates never re-render or reset this container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {phase === 'title' && (
        <TitleScreen
          save={save}
          onContinue={handleContinue}
          onOpenStageSelect={handleOpenStageSelect}
          muted={save.muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {phase === 'stage_select' && (
        <StageSelectModal
          save={save}
          onSelectStage={(r) => handleLaunchStage(r, true)}
          onBuyUpgrade={handleBuyUpgrade}
          onResetSave={handleResetSave}
          onBack={handleQuitToTitle}
        />
      )}

      {phase === 'playing' && (
        <GameHud
          hud={displayHud}
          muted={save.muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          round={hud.round}
          districtName={hud.districtName}
          onResume={handleResume}
          onRestartRound={handleRestartRound}
          onOpenStageSelect={handleOpenStageSelect}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {phase === 'round_clear' && roundSummary && (
        <UpgradeModal
          summary={roundSummary}
          coins={save.coins}
          upgrades={save.upgrades}
          onBuyUpgrade={handleBuyUpgrade}
          onNextRound={handleNextRound}
          onOpenStageSelect={handleOpenStageSelect}
        />
      )}

      {phase === 'game_over' && roundSummary && (
        <GameOverModal
          summary={roundSummary}
          totalScore={hud.score}
          onRetryBlock={handleRetryAfterGameOver}
          onOpenStageSelect={handleOpenStageSelect}
          onQuitToTitle={handleQuitToTitle}
        />
      )}
    </div>
  );
}
