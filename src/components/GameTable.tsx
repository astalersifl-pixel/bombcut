import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  Eye,
  EyeOff,
  Flame,
  RotateCcw,
  Scissors,
  Send,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameStateView, LastEvent } from '../types/game';
import { BombCard, CARD_ASSETS, SCENE_ASSETS } from './BombCard';
import { RoleRevealOverlay, WireCutOverlay } from './GameEffects';

interface GameTableProps {
  gameState: GameStateView;
  error: string | null;
  onCutWire: (payload: { targetPlayerId?: string; targetCenter?: boolean; cardId: string }) => void;
  onSwapCenter: (handCardId: string, centerCardId: string) => void;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
  onSendChat: (text: string) => void;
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
  const [pendingCut, setPendingCut] = useState<{
    targetPlayerId?: string;
    targetCenter?: boolean;
    targetName: string;
    cardId: string;
    slotNumber: number;
  } | null>(null);
  const [swapHandCardId, setSwapHandCardId] = useState<string | null>(null);
  const [swapCenterCardId, setSwapCenterCardId] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState<'logs' | 'chat'>('logs');
  const [chatInput, setChatInput] = useState('');
  const [showRoleReveal, setShowRoleReveal] = useState(false);
  const [lastRoleRevealSeq, setLastRoleRevealSeq] = useState<number>(0);
  const [activeCutEffect, setActiveCutEffect] = useState<LastEvent | null>(null);
  const [lastCutSeq, setLastCutSeq] = useState<number>(0);

  useEffect(() => {
    setPendingCut(null);
    setSwapHandCardId(null);
    setSwapCenterCardId(null);
    setActionMode('cut');
  }, [gameState.currentTurnPlayerId, gameState.roundNumber, gameState.phase]);

  // Trigger dramatic role reveal & wire cut overlays once per server event
  useEffect(() => {
    const ev = gameState.lastEvent;
    if (!ev) return;

    if (ev.kind === 'game_start' && ev.seq !== lastRoleRevealSeq) {
      setLastRoleRevealSeq(ev.seq);
      setShowRoleReveal(true);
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
      const delay = ev.kind === 'cut_dummy' ? 1600 : 2300;
      const timer = window.setTimeout(() => {
        setActiveCutEffect((cur) => (cur?.seq === ev.seq ? null : cur));
      }, delay);
      return () => window.clearTimeout(timer);
    }
  }, [gameState.lastEvent, lastRoleRevealSeq, lastCutSeq]);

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

  const handleConfirmCut = () => {
    if (!pendingCut) return;
    onCutWire({
      targetPlayerId: pendingCut.targetPlayerId,
      targetCenter: pendingCut.targetCenter,
      cardId: pendingCut.cardId,
    });
    setPendingCut(null);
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
    setPendingCut(null);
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
    if (k === 'cut_defuse' || k === 'police_win') return 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200';
    if (k === 'cut_detonate' || k === 'bomber_win') return 'border-red-500/45 bg-red-950/40 text-red-200';
    if (k === 'swap_center' || k === 'dummy_streak_reshuffle')
      return 'border-amber-500/35 bg-amber-950/30 text-amber-200';
    return 'border-white/10 bg-[#161D24] text-slate-200';
  })();

  return (
    <div className="mx-auto max-w-5xl px-3 py-3 sm:px-5 sm:py-4">
      {/* Compact Unboxed Top Status Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm tabular-nums">
          <span className="font-mono font-bold text-slate-300">
            #{gameState.roomId}
          </span>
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
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12 items-start">
        {/* Left/Center Arena */}
        <div className="lg:col-span-9 space-y-3">
          {/* Last Event Banner */}
          {gameState.lastEvent && (
            <div className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${lastEventTone}`}>
              {gameState.lastEvent.summary}
            </div>
          )}

          {error && (
            <div
              className="rounded-lg border border-red-500/40 bg-red-950/50 px-4 py-2.5 text-sm font-medium text-red-200"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* Turn Action Control Bar when it is your turn */}
          {isMyTurn && (
            <div className="rounded-xl border border-amber-500/40 bg-[#1B222A] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm font-semibold text-amber-300">
                  {actionMode === 'cut'
                    ? '行動を選択：他プレイヤーの爆弾を1つクリックして切断'
                    : '行動を選択：自分の爆弾1つと中央の伏せ爆弾1つを交換'}
                </div>
                {canSwap ? (
                  <div className="flex items-center gap-1 rounded-lg bg-[#0F1419] p-1">
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('cut')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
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
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        actionMode === 'swap'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>中央と交換する</span>
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    ※ 手札がすべてダミーの時のみ中央交換できます
                  </span>
                )}
              </div>

              {/* Pending Cut Confirmation */}
              {actionMode === 'cut' && pendingCut && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400/35 bg-[#0F1419] px-4 py-2.5">
                  <span className="text-sm text-slate-100">
                    <strong>{pendingCut.targetName}</strong> の{' '}
                    <span className="font-mono text-amber-300">#{pendingCut.slotNumber}</span>{' '}
                    のコードを切断しますか？
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingCut(null)}
                      className="rounded-lg border border-white/15 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5 whitespace-nowrap"
                    >
                      キャンセル
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmCut}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-500 whitespace-nowrap"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span>このコードを切る</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Pending Swap Confirmation */}
              {actionMode === 'swap' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400/35 bg-[#0F1419] px-4 py-2.5">
                  <div className="text-xs sm:text-sm text-slate-200">
                    {!swapHandCardId
                      ? '1. 下の「自分の爆弾」から交換するものを1つ選んでください'
                      : !swapCenterCardId
                        ? '2. 「中央の伏せ爆弾」から受け取るものを1つ選んでください'
                        : '自分の爆弾と中央の爆弾を1つ交換して手番を終えます'}
                  </div>
                  <div className="flex items-center gap-2">
                    {(swapHandCardId || swapCenterCardId) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSwapHandCardId(null);
                          setSwapCenterCardId(null);
                        }}
                        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5 whitespace-nowrap"
                      >
                        やり直す
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!swapHandCardId || !swapCenterCardId}
                      onClick={handleConfirmSwap}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>交換を確定する</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Other Players Grid */}
          <section aria-label="他プレイヤーの爆弾">
            <h2 className="text-[11px] font-semibold text-slate-400 mb-2">
              他プレイヤー（手番順）
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {otherPlayers.map((player) => {
                const isActive =
                  gameState.phase === 'PLAYING' &&
                  gameState.currentTurnPlayerId === player.id;
                return (
                  <div
                    key={player.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      isActive
                        ? 'border-amber-400/70 bg-[#1B232C]'
                        : 'border-white/10 bg-[#161D24]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-slate-100 truncate">
                          {player.name}
                        </span>
                        {gameState.bomberRevealed && player.role === 'bomber' && (
                          <span className="text-xs font-bold text-red-400 whitespace-nowrap">
                            ボマー
                          </span>
                        )}
                        {isActive && (
                          <span className="text-xs font-semibold text-amber-400 whitespace-nowrap">
                            手番中
                          </span>
                        )}
                        {!player.connected && (
                          <span className="text-xs text-slate-500 whitespace-nowrap">
                            オフライン
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        残り {player.handCount}個
                      </span>
                    </div>

                    {player.hand.length === 0 ? (
                      <p className="py-5 text-center text-xs text-slate-500">
                        爆弾はありません
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {player.hand.map((card, idx) => {
                          const canSelectToCut = isMyTurn && actionMode === 'cut';
                          const isSelected = pendingCut?.cardId === card.id;
                          return (
                            <BombCard
                              key={card.id}
                              wireType={card.type}
                              faceUp={card.revealed}
                              slotNumber={idx + 1}
                              size="sm"
                              interactive={canSelectToCut}
                              selected={isSelected}
                              actionHint={canSelectToCut ? '切る' : '爆弾'}
                              onClick={() => {
                                if (!canSelectToCut) return;
                                setPendingCut({
                                  targetPlayerId: player.id,
                                  targetName: player.name,
                                  cardId: card.id,
                                  slotNumber: idx + 1,
                                });
                              }}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Center Table Zone with Atmospheric Playmat Background */}
          <section
            aria-label="テーブル中央の爆弾"
            className="relative overflow-hidden rounded-xl border border-white/12 bg-[#141A21] p-3.5 sm:p-4"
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
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h2 className="text-xs sm:text-sm font-semibold text-slate-100 drop-shadow">
                  テーブル中央の爆弾
                </h2>
                <span className="text-[11px] sm:text-xs text-slate-300 tabular-nums drop-shadow">
                  公開 {gameState.centerRevealed.length}本 · 伏せ{' '}
                  {gameState.centerHiddenCount}個
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Revealed Defuse / Detonate Wires */}
                <div>
                  <p className="text-[11px] text-slate-300 mb-1.5">公開済みのコード</p>
                  {gameState.centerRevealed.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-white/15 bg-black/30 py-4 text-center text-xs text-slate-400">
                      未公開
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {gameState.centerRevealed.map((card, idx) => (
                        <BombCard
                          key={card.id}
                          wireType={card.type}
                          faceUp
                          slotNumber={idx + 1}
                          size="sm"
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Hidden Center Bombs */}
                <div>
                  <p className="text-[11px] text-slate-300 mb-1.5">
                    中央の伏せ爆弾
                    {isMyTurn && actionMode === 'swap' && '（交換先を選択）'}
                  </p>
                  {gameState.centerHiddenIds.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-white/15 bg-black/30 py-4 text-center text-xs text-slate-400">
                      なし
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {gameState.centerHiddenIds.map((id, idx) => {
                        const canSwapSelect = isMyTurn && actionMode === 'swap';
                        const canEmergencyCut =
                          isMyTurn && actionMode === 'cut' && othersHaveNoBombs;
                        const isSelected =
                          swapCenterCardId === id || pendingCut?.cardId === id;
                        return (
                          <BombCard
                            key={id}
                            faceUp={false}
                            slotNumber={idx + 1}
                            size="sm"
                            interactive={canSwapSelect || canEmergencyCut}
                            selected={isSelected}
                            actionHint={
                              canSwapSelect
                                ? '交換'
                                : canEmergencyCut
                                  ? '切る'
                                  : '中央'
                            }
                            onClick={() => {
                              if (canSwapSelect) {
                                setSwapCenterCardId(id);
                              } else if (canEmergencyCut) {
                                setPendingCut({
                                  targetCenter: true,
                                  targetName: 'テーブル中央',
                                  cardId: id,
                                  slotNumber: idx + 1,
                                });
                              }
                            }}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Bottom Dock: Your Role & Your Own Hand */}
          <section
            aria-label="自分の役職と手持ちの爆弾"
            className="grid grid-cols-1 gap-3 md:grid-cols-12"
          >
            {/* Role Card */}
            <div className="md:col-span-4 rounded-xl border border-white/12 bg-[#161D24] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-2">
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
                      <span>確認する</span>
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
                    className="h-16 w-16 rounded-lg border border-white/15 object-cover shrink-0"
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
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                      {gameState.myRole === 'bomber'
                        ? '起爆コードを2回切らせれば勝利'
                        : `解除コードを${gameState.totalDefuseRequired}本すべて切れば勝利`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex h-16 items-center justify-center rounded-lg border border-dashed border-white/12 text-xs text-slate-500">
                  非表示
                </div>
              )}
            </div>

            {/* Own Inspectable Hand */}
            <div className="md:col-span-8 rounded-xl border border-white/12 bg-[#161D24] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h2 className="text-xs font-semibold text-slate-200">
                    自分の爆弾（{myPlayer?.hand.length ?? 0}個）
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
                <div className="flex flex-wrap gap-2">
                  {myPlayer.hand.map((card, idx) => {
                    const canSwapSelect = isMyTurn && actionMode === 'swap';
                    const isSelected = swapHandCardId === card.id;
                    return (
                      <BombCard
                        key={card.id}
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
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Compact Action Log & Chat */}
        <aside className="lg:col-span-3 rounded-xl border border-white/10 bg-[#161D24] p-3 flex flex-col h-[280px] lg:h-[520px]">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0F1419] p-1">
            <button
              type="button"
              onClick={() => setSideTab('logs')}
              className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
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
              className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                sideTab === 'chat'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              チャット（{gameState.chatMessages.length}）
            </button>
          </div>

          {sideTab === 'logs' ? (
            <div className="mt-3 flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
              {[...gameState.logs].reverse().map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-white/8 bg-[#0F1419]/75 px-3 py-2 leading-relaxed text-slate-300"
                >
                  {log.message}
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="mt-3 flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs">
                {gameState.chatMessages.length === 0 ? (
                  <p className="py-10 text-center text-slate-500">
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
                className="mt-2 flex gap-2 border-t border-white/10 pt-3"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="推理や相談を送る..."
                  maxLength={140}
                  className="flex-1 rounded-lg border border-white/12 bg-[#0F1419] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center rounded-lg bg-amber-500 px-3 py-2 text-slate-950 hover:bg-amber-400 transition-colors"
                  aria-label="送信"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          )}
        </aside>
      </div>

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
        onDismiss={() => setActiveCutEffect(null)}
      />
    </div>
  );
}
