import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Bomb,
  Eye,
  EyeOff,
  Flame,
  RotateCcw,
  Scissors,
  Send,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { GameStateView, LastEvent } from '../types/game';
import { BombCard, CARD_ASSETS, SCENE_ASSETS } from './BombCard';
import { RoleRevealOverlay, ShuffleOverlay, WireCutOverlay } from './GameEffects';

interface GameTableProps {
  gameState: GameStateView;
  error: string | null;
  onCutWire: (payload: { targetPlayerId?: string; targetCenter?: boolean; cardId: string }) => void;
  onSwapCenter: (handCardId: string, centerCardId: string) => void;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
  onSendChat: (text: string) => void;
}

type BombPickerTarget =
  | { kind: 'player'; playerId: string }
  | { kind: 'center' };

interface ShuffleState {
  visible: boolean;
  reasonLabel: string;
  subLabel: string;
}

export function GameTable({
  gameState,
  error,
  onCutWire,
  onSwapCenter,
  onPlayAgain,
  onBackToLobby,
  onSendChat,
}: GameTableProps) {
  const [revealRole, setRevealRole] = useState(true);
  const [revealHand, setRevealHand] = useState(true);
  const [actionMode, setActionMode] = useState<'cut' | 'swap'>('cut');
  const [pickerTarget, setPickerTarget] = useState<BombPickerTarget | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [selectedSlotNumber, setSelectedSlotNumber] = useState<number | null>(null);
  const [swapHandCardId, setSwapHandCardId] = useState<string | null>(null);
  const [swapCenterCardId, setSwapCenterCardId] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState<'logs' | 'chat'>('logs');
  const [chatInput, setChatInput] = useState('');
  const [showRoleReveal, setShowRoleReveal] = useState(false);
  const [lastRoleRevealSeq, setLastRoleRevealSeq] = useState<number>(0);
  const [activeCutEffect, setActiveCutEffect] = useState<LastEvent | null>(null);
  const [lastCutSeq, setLastCutSeq] = useState<number>(0);
  const [pendingShuffle, setPendingShuffle] = useState<{
    reasonLabel: string;
    subLabel: string;
  } | null>(null);
  const [shuffleState, setShuffleState] = useState<ShuffleState>({
    visible: false,
    reasonLabel: '再シャッフル中...',
    subLabel: '爆弾を配り直しています',
  });
  const [dealNonce, setDealNonce] = useState(0);

  const dismissCutAndMaybeShuffle = useCallback(() => {
    setActiveCutEffect(null);
    setPendingShuffle((queued) => {
      if (queued) {
        setShuffleState({
          visible: true,
          reasonLabel: queued.reasonLabel,
          subLabel: queued.subLabel,
        });
      }
      return null;
    });
  }, []);

  // Auto-dismiss shuffle overlay after animation finishes
  useEffect(() => {
    if (!shuffleState.visible) return;
    const timer = window.setTimeout(() => {
      setShuffleState((cur) => ({ ...cur, visible: false }));
      setDealNonce((n) => n + 1);
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [shuffleState.visible]);

  useEffect(() => {
    setPickerTarget(null);
    setSelectedCardId(null);
    setSelectedSlotNumber(null);
    setSwapHandCardId(null);
    setSwapCenterCardId(null);
    setActionMode('cut');
  }, [gameState.currentTurnPlayerId, gameState.roundNumber, gameState.phase]);

  // Trigger dramatic role reveal, wire cut overlay, and queued reshuffle animation
  useEffect(() => {
    const ev = gameState.lastEvent;
    if (!ev) return;

    if (ev.kind === 'game_start' && ev.seq !== lastRoleRevealSeq) {
      setLastRoleRevealSeq(ev.seq);
      setShowRoleReveal(true);
      setDealNonce((n) => n + 1);
    }

    if (
      (ev.kind === 'cut_dummy' ||
        ev.kind === 'cut_defuse' ||
        ev.kind === 'cut_detonate' ||
        ev.kind === 'dummy_streak_reshuffle') &&
      ev.seq !== lastCutSeq
    ) {
      setLastCutSeq(ev.seq);
      setActiveCutEffect(ev);

      if (ev.kind === 'cut_defuse') {
        setPendingShuffle({
          reasonLabel: '再シャッフル中...',
          subLabel: `手札・中央とも1個減少して配り直し（手札${gameState.targetHandSize} · 中央${gameState.targetCenterSize}）`,
        });
      } else if (ev.kind === 'cut_detonate') {
        setPendingShuffle({
          reasonLabel: '緊急再シャッフル！',
          subLabel: `個数はそのまま再配置（手札${gameState.targetHandSize} · 中央${gameState.targetCenterSize}）`,
        });
      } else if (ev.kind === 'dummy_streak_reshuffle') {
        setPendingShuffle({
          reasonLabel: 'ダミー1周シャッフル！',
          subLabel: `手札・中央とも1個減少して配り直し（手札${gameState.targetHandSize} · 中央${gameState.targetCenterSize}）`,
        });
      } else {
        setPendingShuffle(null);
      }

      const delay = ev.kind === 'cut_dummy' ? 1550 : 2250;
      const timer = window.setTimeout(() => {
        dismissCutAndMaybeShuffle();
      }, delay);
      return () => window.clearTimeout(timer);
    }
  }, [
    gameState.lastEvent,
    gameState.targetHandSize,
    gameState.targetCenterSize,
    lastRoleRevealSeq,
    lastCutSeq,
    dismissCutAndMaybeShuffle,
  ]);

  // Also ensure no stuck pendingShuffle if overlay is manually cleared
  useEffect(() => {
    if (!activeCutEffect && pendingShuffle && !shuffleState.visible) {
      setShuffleState({
        visible: true,
        reasonLabel: pendingShuffle.reasonLabel,
        subLabel: pendingShuffle.subLabel,
      });
      setPendingShuffle(null);
    }
  }, [activeCutEffect, pendingShuffle, shuffleState.visible]);

  const myPlayer = gameState.players.find((p) => p.id === gameState.myPlayerId);
  const otherPlayers = gameState.players.filter((p) => p.id !== gameState.myPlayerId);
  const currentTurnPlayer = gameState.players.find(
    (p) => p.id === gameState.currentTurnPlayerId,
  );
  const isMyTurn =
    gameState.phase === 'PLAYING' && gameState.currentTurnPlayerId === gameState.myPlayerId;
  const isHost = gameState.hostId === gameState.myPlayerId;

  const allDummyHand =
    (myPlayer?.hand.length ?? 0) > 0 &&
    (myPlayer?.hand.every((c) => c.type === 'dummy') ?? false);
  const canSwap = isMyTurn && allDummyHand && gameState.centerHiddenCount > 0;
  const othersHaveNoBombs = otherPlayers.every((p) => p.handCount === 0);

  const myDefuseCount = myPlayer?.hand.filter((c) => c.type === 'defuse').length ?? 0;
  const myDetonateCount = myPlayer?.hand.filter((c) => c.type === 'detonate').length ?? 0;
  const myDummyCount = myPlayer?.hand.filter((c) => c.type === 'dummy').length ?? 0;

  const pickerPlayer =
    pickerTarget?.kind === 'player'
      ? otherPlayers.find((p) => p.id === pickerTarget.playerId) ?? null
      : null;
  const isPickerOpen =
    pickerTarget !== null &&
    (pickerTarget.kind === 'center'
      ? gameState.centerHiddenIds.length > 0
      : Boolean(pickerPlayer && pickerPlayer.hand.length > 0));

  const pickerCanCut =
    isMyTurn &&
    actionMode === 'cut' &&
    (pickerTarget?.kind === 'player' || (pickerTarget?.kind === 'center' && othersHaveNoBombs));
  const pickerCanSwapCenter =
    isMyTurn && actionMode === 'swap' && pickerTarget?.kind === 'center';

  const openPlayerPicker = (playerId: string) => {
    setPickerTarget({ kind: 'player', playerId });
    setSelectedCardId(null);
    setSelectedSlotNumber(null);
  };

  const openCenterPicker = () => {
    setPickerTarget({ kind: 'center' });
    setSelectedCardId(actionMode === 'swap' ? swapCenterCardId : null);
    if (actionMode === 'swap' && swapCenterCardId) {
      const idx = gameState.centerHiddenIds.indexOf(swapCenterCardId);
      setSelectedSlotNumber(idx >= 0 ? idx + 1 : null);
    } else {
      setSelectedSlotNumber(null);
    }
  };

  const closePicker = () => {
    setPickerTarget(null);
    setSelectedCardId(null);
    setSelectedSlotNumber(null);
  };

  const handleConfirmCutFromPicker = () => {
    if (!pickerTarget || !selectedCardId || !pickerCanCut) return;
    if (pickerTarget.kind === 'player') {
      onCutWire({
        targetPlayerId: pickerTarget.playerId,
        cardId: selectedCardId,
      });
    } else {
      onCutWire({
        targetCenter: true,
        cardId: selectedCardId,
      });
    }
    closePicker();
  };

  const handleConfirmCenterSwapFromPicker = () => {
    if (!selectedCardId || !pickerCanSwapCenter) return;
    if (swapHandCardId) {
      onSwapCenter(swapHandCardId, selectedCardId);
      setSwapHandCardId(null);
      setSwapCenterCardId(null);
      setActionMode('cut');
    } else {
      setSwapCenterCardId(selectedCardId);
    }
    closePicker();
  };

  const handleConfirmSwap = () => {
    if (!swapHandCardId || !swapCenterCardId) return;
    onSwapCenter(swapHandCardId, swapCenterCardId);
    setSwapHandCardId(null);
    setSwapCenterCardId(null);
    setActionMode('cut');
  };

  const handleModeSwitch = (mode: 'cut' | 'swap') => {
    setActionMode(mode);
    closePicker();
    setSwapHandCardId(null);
    setSwapCenterCardId(null);
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const lastEventTone = (() => {
    const k = gameState.lastEvent?.kind;
    if (k === 'cut_defuse' || k === 'police_win')
      return 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200';
    if (k === 'cut_detonate' || k === 'bomber_win')
      return 'border-red-500/45 bg-red-950/40 text-red-200';
    if (k === 'swap_center' || k === 'dummy_streak_reshuffle')
      return 'border-amber-500/35 bg-amber-950/30 text-amber-200';
    return 'border-white/10 bg-[#161D24] text-slate-200';
  })();

  return (
    <div className="mx-auto max-w-5xl px-3 py-2.5 sm:px-5 sm:py-3.5">
      {/* Compact Unboxed Top Status Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm tabular-nums">
          <span className="font-mono font-bold text-slate-300">#{gameState.roomId}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-300">R{gameState.roundNumber}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            解除 {gameState.defuseCutCount}/{gameState.totalDefuseRequired}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="inline-flex items-center gap-1 text-red-300 font-semibold">
            <Flame className="w-3.5 h-3.5" />
            起爆 {gameState.detonateCutCount}/2
          </span>
          {gameState.extraDetonateAdded && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-red-400 font-bold">起爆+1追加済</span>
            </>
          )}
          {gameState.bomberRevealed && gameState.revealedBomberName && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-red-400 font-bold">
                ボマー判明: {gameState.revealedBomberName}
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">
            連続ダミー {gameState.consecutiveDummyCuts}/{gameState.players.length}
          </span>
        </div>

        <div className="text-xs sm:text-sm font-semibold whitespace-nowrap">
          {gameState.phase === 'GAME_OVER' ? (
            <span className="text-amber-300">決着</span>
          ) : isMyTurn ? (
            <span className="text-amber-400">あなたの手番</span>
          ) : (
            <span className="text-slate-300">
              手番: <span className="text-white">{currentTurnPlayer?.name}</span>
            </span>
          )}
        </div>
      </div>

      {/* Compact Main Workspace */}
      <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-12 items-start">
        {/* Left/Center Arena */}
        <div className="lg:col-span-9 space-y-2.5">
          {/* Last Event Banner */}
          {gameState.lastEvent && (
            <div className={`rounded-lg border px-3.5 py-2 text-xs sm:text-sm font-medium ${lastEventTone}`}>
              {gameState.lastEvent.summary}
            </div>
          )}

          {error && (
            <div
              className="rounded-lg border border-red-500/40 bg-red-950/50 px-3.5 py-2 text-xs sm:text-sm font-medium text-red-200"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* Compact Turn Action Control Bar when it is your turn */}
          {isMyTurn && (
            <div className="rounded-xl border border-amber-500/40 bg-[#1B222A] px-3.5 py-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs sm:text-sm font-semibold text-amber-300">
                  {actionMode === 'cut'
                    ? othersHaveNoBombs
                      ? '中央の伏せ爆弾の「選択」から切るコードを選んでください'
                      : '他プレイヤーの「選択」を押して切るコードを選んでください'
                    : '自分の爆弾と中央の伏せ爆弾を1つずつ選んで交換'}
                </div>
                {canSwap ? (
                  <div className="flex items-center gap-1 rounded-lg bg-[#0F1419] p-0.5">
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('cut')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        actionMode === 'cut'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span>コードを切る</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('swap')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        actionMode === 'swap'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>中央と交換</span>
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    ※ 手札が全てダミー時のみ交換可
                  </span>
                )}
              </div>

              {actionMode === 'swap' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/30 bg-[#0F1419] px-3 py-2">
                  <div className="text-xs text-slate-200">
                    {!swapHandCardId
                      ? '1. 下の「自分の爆弾」から1つ選択'
                      : !swapCenterCardId
                        ? '2. 中央の伏せ爆弾の「選択」から1つ選択'
                        : '準備完了：交換を確定できます'}
                  </div>
                  <div className="flex items-center gap-2">
                    {(swapHandCardId || swapCenterCardId) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSwapHandCardId(null);
                          setSwapCenterCardId(null);
                        }}
                        className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/5 whitespace-nowrap"
                      >
                        やり直す
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!swapHandCardId || !swapCenterCardId}
                      onClick={handleConfirmSwap}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>交換確定</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Compact Other Players Grid */}
          <section aria-label="他プレイヤーの爆弾">
            <h2 className="text-[11px] font-semibold text-slate-400 mb-1.5">
              他プレイヤー（手番順）
            </h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {otherPlayers.map((player) => {
                const isActive =
                  gameState.phase === 'PLAYING' &&
                  gameState.currentTurnPlayerId === player.id;
                const canCutThisPlayer =
                  isMyTurn && actionMode === 'cut' && player.handCount > 0;

                return (
                  <div
                    key={player.id}
                    className={`rounded-xl border px-3 py-2.5 transition-colors ${
                      isActive
                        ? 'border-amber-400/75 bg-[#1B232C]'
                        : canCutThisPlayer
                          ? 'border-white/15 bg-[#161D24] hover:border-amber-400/50'
                          : 'border-white/10 bg-[#161D24]'
                    }`}
                  >
                    {/* Player Name Row */}
                    <div className="flex items-center justify-between gap-1.5 min-w-0">
                      <span className="font-semibold text-sm text-slate-100 truncate">
                        {player.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-bold whitespace-nowrap">
                        {gameState.bomberRevealed && player.role === 'bomber' && (
                          <span className="text-red-400">ボマー</span>
                        )}
                        {isActive && <span className="text-amber-400">手番</span>}
                        {!player.connected && (
                          <span className="text-slate-500">切断</span>
                        )}
                      </div>
                    </div>

                    {/* Bomb Count & Select Button Row */}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 tabular-nums whitespace-nowrap">
                        <Bomb className="w-3.5 h-3.5 text-amber-400/90 shrink-0" />
                        爆弾数×{player.handCount}個
                      </span>
                      <button
                        type="button"
                        disabled={player.handCount === 0}
                        onClick={() => openPlayerPicker(player.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          player.handCount === 0
                            ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                            : canCutThisPlayer
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {player.handCount === 0 ? 'なし' : '選択'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Center Table Zone with Atmospheric Playmat Background */}
          <section
            aria-label="テーブル中央の爆弾"
            className="relative overflow-hidden rounded-xl border border-white/12 bg-[#141A21] p-3 sm:p-3.5"
          >
            <img
              src={SCENE_ASSETS.tableBg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/35 to-black/65" />

            <div className="relative z-10">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h2 className="text-xs sm:text-sm font-semibold text-slate-100 drop-shadow">
                  テーブル中央の爆弾
                </h2>
                <span className="text-[11px] sm:text-xs text-slate-300 tabular-nums drop-shadow">
                  公開 {gameState.centerRevealed.length}本 · 伏せ{' '}
                  {gameState.centerHiddenCount}個
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 items-stretch">
                {/* Revealed Defuse / Detonate Wires (kept as-is) */}
                <div className="md:col-span-8">
                  <p className="text-[11px] text-slate-300 mb-1.5">公開済みのコード</p>
                  {gameState.centerRevealed.length === 0 ? (
                    <div className="flex h-[88px] items-center justify-center rounded-lg border border-dashed border-white/15 bg-black/30 text-xs text-slate-400">
                      未公開
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {gameState.centerRevealed.map((card, idx) => (
                        <motion.div
                          key={card.id}
                          initial={{ scale: 0.82, opacity: 0, rotateY: 75 }}
                          animate={{ scale: 1, opacity: 1, rotateY: 0 }}
                          transition={{ duration: 0.32, delay: idx * 0.04 }}
                        >
                          <BombCard
                            wireType={card.type}
                            faceUp
                            slotNumber={idx + 1}
                            size="sm"
                          />
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Hidden Center Bombs (grouped compactly just like player cards) */}
                <div className="md:col-span-4 flex flex-col">
                  <p className="text-[11px] text-slate-300 mb-1.5">
                    中央の伏せ爆弾
                    {isMyTurn && actionMode === 'swap' && '（交換先）'}
                  </p>
                  <div
                    className={`flex flex-1 flex-col justify-between rounded-xl border px-3 py-2.5 backdrop-blur-[2px] ${
                      isMyTurn && (actionMode === 'swap' || othersHaveNoBombs)
                        ? 'border-amber-400/65 bg-black/55'
                        : 'border-white/15 bg-black/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">伏せ爆弾</span>
                      {swapCenterCardId && actionMode === 'swap' && (
                        <span className="text-[10px] font-bold text-amber-300">選択済</span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-200 tabular-nums whitespace-nowrap">
                        <Bomb className="w-3.5 h-3.5 text-amber-400/90 shrink-0" />
                        爆弾数×{gameState.centerHiddenCount}個
                      </span>
                      <button
                        type="button"
                        disabled={gameState.centerHiddenCount === 0}
                        onClick={openCenterPicker}
                        className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          gameState.centerHiddenCount === 0
                            ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                            : isMyTurn && (actionMode === 'swap' || othersHaveNoBombs)
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'border border-white/20 bg-white/10 text-slate-100 hover:bg-white/15'
                        }`}
                      >
                        {gameState.centerHiddenCount === 0 ? 'なし' : '選択'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Bottom Dock: Your Role & Your Own Hand */}
          <section
            aria-label="自分の役職と手持ちの爆弾"
            className="grid grid-cols-1 gap-2.5 md:grid-cols-12"
          >
            {/* Role Card */}
            <div className="md:col-span-4 rounded-xl border border-white/12 bg-[#161D24] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h2 className="text-xs font-semibold text-slate-200">あなたの役職</h2>
                <button
                  type="button"
                  onClick={() => setRevealRole((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors whitespace-nowrap"
                >
                  {revealRole ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>隠す</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>確認</span>
                    </>
                  )}
                </button>
              </div>

              {revealRole && gameState.myRole ? (
                <div className="flex items-center gap-3">
                  <img
                    src={
                      gameState.myRole === 'bomber'
                        ? CARD_ASSETS.bomber
                        : CARD_ASSETS.police
                    }
                    alt={gameState.myRole === 'bomber' ? 'ボマー' : 'ポリス'}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 rounded-lg border border-white/15 object-cover shrink-0"
                  />
                  <div>
                    <div
                      className={`font-display text-lg font-bold ${
                        gameState.myRole === 'bomber'
                          ? 'text-red-400'
                          : 'text-emerald-300'
                      }`}
                    >
                      {gameState.myRole === 'bomber' ? 'ボマー' : 'ポリス'}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                      {gameState.myRole === 'bomber'
                        ? '起爆コードを2回切らせれば勝利'
                        : `解除コードを${gameState.totalDefuseRequired}本すべて切れば勝利`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex h-14 items-center justify-center rounded-lg border border-dashed border-white/12 text-xs text-slate-500">
                  非表示
                </div>
              )}
            </div>

            {/* Own Inspectable Hand with deal-in stagger */}
            <div className="md:col-span-8 rounded-xl border border-white/12 bg-[#161D24] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h2 className="text-xs font-semibold text-slate-200 tabular-nums">
                    自分の爆弾（×{myPlayer?.hand.length ?? 0}個）
                  </h2>
                  {revealHand && (
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      解除{myDefuseCount} · 起爆{myDetonateCount} · ダミー{myDummyCount}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setRevealHand((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  {revealHand ? (
                    <>
                      <EyeOff className="w-3 h-3" />
                      <span>伏せる</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3 h-3" />
                      <span>確認</span>
                    </>
                  )}
                </button>
              </div>

              {!myPlayer || myPlayer.hand.length === 0 ? (
                <div className="py-5 text-center text-xs text-slate-500">
                  手持ちの爆弾はありません
                </div>
              ) : (
                <div key={`hand-${gameState.roundNumber}-${dealNonce}`} className="flex flex-wrap gap-2">
                  {myPlayer.hand.map((card, idx) => {
                    const canSwapSelect = isMyTurn && actionMode === 'swap';
                    const isSelected = swapHandCardId === card.id;
                    return (
                      <motion.div
                        key={card.id}
                        initial={{ opacity: 0, y: 14, rotate: -4 + idx * 1.5, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                        transition={{
                          duration: 0.3,
                          delay: idx * 0.045,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      >
                        <BombCard
                          wireType={card.type}
                          faceUp={revealHand || card.revealed}
                          slotNumber={idx + 1}
                          size="sm"
                          interactive={canSwapSelect}
                          selected={isSelected}
                          actionHint={canSwapSelect ? '交換' : '秘密'}
                          onClick={() => {
                            if (!canSwapSelect) return;
                            setSwapHandCardId(card.id);
                          }}
                        />
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Compact Action Log & Chat */}
        <aside className="lg:col-span-3 rounded-xl border border-white/10 bg-[#161D24] p-3 flex flex-col h-[240px] lg:h-[430px]">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0F1419] p-1">
            <button
              type="button"
              onClick={() => setSideTab('logs')}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                sideTab === 'logs'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              行動ログ
            </button>
            <button
              type="button"
              onClick={() => setSideTab('chat')}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                sideTab === 'chat'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              チャット（{gameState.chatMessages.length}）
            </button>
          </div>

          {sideTab === 'logs' ? (
            <div className="mt-2.5 flex-1 overflow-y-auto space-y-1.5 pr-1 text-xs">
              {[...gameState.logs].reverse().map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-white/8 bg-[#0F1419]/75 px-2.5 py-1.5 leading-relaxed text-slate-300"
                >
                  {log.message}
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="mt-2.5 flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
                {gameState.chatMessages.length === 0 ? (
                  <p className="py-8 text-center text-slate-500">
                    まだメッセージはありません
                  </p>
                ) : (
                  gameState.chatMessages.map((msg) => (
                    <div key={msg.id} className="leading-relaxed">
                      <span className="font-semibold text-amber-300 mr-1.5">
                        {msg.playerName}:
                      </span>
                      <span className="text-slate-200 break-words">{msg.text}</span>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={handleChatSubmit}
                className="mt-2 flex gap-1.5 border-t border-white/10 pt-2.5"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="推理や相談を送る..."
                  maxLength={140}
                  className="flex-1 rounded-lg border border-white/12 bg-[#0F1419] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center rounded-lg bg-amber-500 px-2.5 py-1.5 text-slate-950 hover:bg-amber-400 transition-colors"
                  aria-label="送信"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          )}
        </aside>
      </div>

      {/* Bomb Selection Modal (opens when pressing 「選択」 on a player or center hidden bombs) */}
      <AnimatePresence>
        {isPickerOpen && pickerTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={closePicker}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="爆弾を選択"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 18 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 12 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-amber-400/45 bg-[#161D24] p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                    <span>
                      {pickerTarget.kind === 'player' ? pickerPlayer?.name : 'テーブル中央の伏せ爆弾'}
                    </span>
                    {pickerTarget.kind === 'player' &&
                      gameState.bomberRevealed &&
                      pickerPlayer?.role === 'bomber' && (
                        <span className="text-xs font-bold text-red-400">ボマー</span>
                      )}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300 tabular-nums">
                    爆弾数×
                    {pickerTarget.kind === 'player'
                      ? pickerPlayer?.hand.length ?? 0
                      : gameState.centerHiddenIds.length}
                    個 ·{' '}
                    {pickerCanCut
                      ? '切断するコードを1つ選んでください'
                      : pickerCanSwapCenter
                        ? '交換で受け取る爆弾を1つ選んでください'
                        : '現在は確認のみ可能です'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closePicker}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                  aria-label="閉じる"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Bomb Cards with Staggered Deal-In & Highlight */}
              <div className="my-5 flex flex-wrap justify-center gap-3">
                {pickerTarget.kind === 'player'
                  ? pickerPlayer?.hand.map((card, idx) => {
                      const isSelected = selectedCardId === card.id;
                      return (
                        <motion.div
                          key={card.id}
                          initial={{ opacity: 0, y: 16, scale: 0.88 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{
                            duration: 0.24,
                            delay: idx * 0.04,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                        >
                          <BombCard
                            wireType={card.type}
                            faceUp={card.revealed}
                            slotNumber={idx + 1}
                            size="md"
                            interactive={pickerCanCut}
                            selected={isSelected}
                            actionHint={pickerCanCut ? '選ぶ' : '爆弾'}
                            onClick={() => {
                              if (!pickerCanCut) return;
                              setSelectedCardId(card.id);
                              setSelectedSlotNumber(idx + 1);
                            }}
                          />
                        </motion.div>
                      );
                    })
                  : gameState.centerHiddenIds.map((id, idx) => {
                      const canSelect = pickerCanCut || pickerCanSwapCenter;
                      const isSelected = selectedCardId === id;
                      return (
                        <motion.div
                          key={id}
                          initial={{ opacity: 0, y: 16, scale: 0.88 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{
                            duration: 0.24,
                            delay: idx * 0.04,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                        >
                          <BombCard
                            faceUp={false}
                            slotNumber={idx + 1}
                            size="md"
                            interactive={canSelect}
                            selected={isSelected}
                            actionHint={
                              pickerCanSwapCenter
                                ? '交換'
                                : pickerCanCut
                                  ? '選ぶ'
                                  : '中央'
                            }
                            onClick={() => {
                              if (!canSelect) return;
                              setSelectedCardId(id);
                              setSelectedSlotNumber(idx + 1);
                            }}
                          />
                        </motion.div>
                      );
                    })}
              </div>

              {/* Selected summary cue */}
              {selectedSlotNumber !== null && (pickerCanCut || pickerCanSwapCenter) && (
                <p className="mb-4 text-center text-xs font-semibold text-amber-300 tabular-nums">
                  #{selectedSlotNumber} を選択中
                </p>
              )}

              {/* Footer Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-3.5">
                <button
                  type="button"
                  onClick={closePicker}
                  className="rounded-lg border border-white/15 px-4 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  キャンセル
                </button>
                {pickerCanCut && (
                  <button
                    type="button"
                    disabled={!selectedCardId}
                    onClick={handleConfirmCutFromPicker}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <Scissors className="w-4 h-4" />
                    <span>このコードを切る</span>
                  </button>
                )}
                {pickerCanSwapCenter && (
                  <button
                    type="button"
                    disabled={!selectedCardId}
                    onClick={handleConfirmCenterSwapFromPicker}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>{swapHandCardId ? 'この爆弾と交換する' : 'この爆弾を選ぶ'}</span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over Victory / Defeat Modal */}
      {gameState.phase === 'GAME_OVER' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-title"
        >
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-white/15 bg-[#161D24] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-lg ${
                    gameState.winner === 'police'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-red-500/20 text-red-400'
                  }`}
                >
                  {gameState.winner === 'police' ? (
                    <Trophy className="w-6 h-6" />
                  ) : (
                    <Flame className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <h2
                    id="gameover-title"
                    className={`font-display text-2xl font-bold ${
                      gameState.winner === 'police' ? 'text-emerald-300' : 'text-red-400'
                    }`}
                  >
                    {gameState.winner === 'police'
                      ? 'ポリス陣営の勝利！'
                      : 'ボマーの勝利！'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-300">{gameState.winReason}</p>
                </div>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-3">
                <Users className="w-4 h-4" />
                全員の役職と残っていた爆弾
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {gameState.players.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-lg border border-white/10 bg-[#0F1419] p-3.5"
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="font-semibold text-sm text-white">{p.name}</span>
                      <span
                        className={`text-xs font-bold ${
                          p.role === 'bomber' ? 'text-red-400' : 'text-emerald-300'
                        }`}
                      >
                        {p.role === 'bomber' ? 'ボマー' : 'ポリス'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {p.hand.length === 0 ? (
                        <span className="text-xs text-slate-500">手札なし</span>
                      ) : (
                        p.hand.map((c, idx) => (
                          <BombCard
                            key={c.id}
                            wireType={c.type}
                            faceUp
                            slotNumber={idx + 1}
                            size="sm"
                          />
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
              {isHost ? (
                <>
                  <button
                    type="button"
                    onClick={onBackToLobby}
                    className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5 transition-colors whitespace-nowrap"
                  >
                    ロビーに戻る
                  </button>
                  <button
                    type="button"
                    onClick={onPlayAgain}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>もう一度遊ぶ</span>
                  </button>
                </>
              ) : (
                <p className="text-sm text-slate-400">
                  ホストの次の操作を待っています...
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Role Reveal Overlay on Game Start */}
      <RoleRevealOverlay
        visible={showRoleReveal && gameState.phase === 'PLAYING'}
        role={gameState.myRole}
        defuseRequired={gameState.totalDefuseRequired}
        detonateRequired={gameState.totalDetonateRequired}
        onDismiss={() => setShowRoleReveal(false)}
      />

      {/* Per-Wire Cut Dramatic Overlay */}
      <WireCutOverlay
        event={activeCutEffect}
        defuseCutCount={gameState.defuseCutCount}
        totalDefuseRequired={gameState.totalDefuseRequired}
        detonateCutCount={gameState.detonateCutCount}
        totalDetonateRequired={gameState.totalDetonateRequired}
        onDismiss={dismissCutAndMaybeShuffle}
      />

      {/* Card Shuffle & Redeal Animation Overlay */}
      <ShuffleOverlay
        visible={shuffleState.visible}
        reasonLabel={shuffleState.reasonLabel}
        subLabel={shuffleState.subLabel}
        onDismiss={() => {
          setShuffleState((cur) => ({ ...cur, visible: false }));
          setDealNonce((n) => n + 1);
        }}
      />
    </div>
  );
}
