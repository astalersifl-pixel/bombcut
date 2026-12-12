import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Flame,
  LogIn,
  Minus,
  Play,
  Plus,
  Send,
  ShieldCheck,
  UserX,
  Users,
} from 'lucide-react';
import type { GameStateView } from '../types/game';
import { SCENE_ASSETS } from './BombCard';

interface LobbyScreenProps {
  gameState: GameStateView | null;
  connected: boolean;
  initialRoomCode: string;
  initialName: string;
  error: string | null;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (roomId: string, playerName: string) => void;
  onStartGame: () => void;
  onUpdateSettings: (patch: {
    defuseCount?: number;
    detonateCount?: number;
    addDetonateAtHalf?: boolean;
    revealBomberOnFirstDetonate?: boolean;
  }) => void;
  onKickPlayer: (targetPlayerId: string) => void;
  onSendChat: (text: string) => void;
}

export function LobbyScreen({
  gameState,
  connected,
  initialRoomCode,
  initialName,
  error,
  onCreateRoom,
  onJoinRoom,
  onStartGame,
  onUpdateSettings,
  onKickPlayer,
  onSendChat,
}: LobbyScreenProps) {
  const [tab, setTab] = useState<'create' | 'join'>(initialRoomCode ? 'join' : 'create');
  const [playerName, setPlayerName] = useState(initialName);
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomCode);
  const [copied, setCopied] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (tab === 'create') {
      onCreateRoom(playerName);
    } else {
      onJoinRoom(roomCodeInput, playerName);
    }
  };

  const handleCopyInvite = async () => {
    if (!gameState) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${gameState.roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard blocked
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  // Waiting Room Lobby View
  if (gameState && gameState.phase === 'LOBBY') {
    const isHost = gameState.hostId === gameState.myPlayerId;
    const n = gameState.players.length;
    const centerCount = 5;
    const totalBombs = 5 * Math.max(2, n) + centerCount;
    const defuseCount = gameState.settings.defuseCount;
    const detonateCount = gameState.settings.detonateCount;
    const maxDefuse = Math.max(1, totalBombs - detonateCount);
    const maxDetonate = Math.min(6, Math.max(1, totalBombs - defuseCount));
    const dummyCount = Math.max(0, 5 * n + centerCount - defuseCount - detonateCount);

    return (
      <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left: Room Overview, Settings & Roster */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-white/10 bg-[#161D24] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-400">待機ロビー</p>
                  <div className="mt-0.5 flex items-baseline gap-3">
                    <h1 className="font-mono text-3xl font-bold tracking-wider text-amber-400 tabular-nums">
                      {gameState.roomId}
                    </h1>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {n} / 10人
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>コピー完了</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-amber-400" />
                      <span>招待URLコピー</span>
                    </>
                  )}
                </button>
              </div>

              {/* Game Settings: Defuse & Detonate Wire Counts */}
              <div className="mt-4 rounded-lg border border-white/10 bg-[#0F1419]/75 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-slate-300">
                    コード本数設定（中央は5個固定）
                  </h2>
                  <span className="text-xs text-slate-400 tabular-nums">
                    ダミー {dummyCount}本
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* Defuse Wire Count */}
                  <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-950/20 px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <ShieldCheck className="w-4 h-4" />
                      解除コード
                    </span>
                    {isHost ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={defuseCount <= 1}
                          onClick={() => onUpdateSettings({ defuseCount: defuseCount - 1 })}
                          className="h-8 w-8 flex items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 disabled:opacity-35"
                          aria-label="解除コードを減らす"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-sm font-bold text-white tabular-nums">
                          {defuseCount}
                        </span>
                        <button
                          type="button"
                          disabled={defuseCount >= maxDefuse}
                          onClick={() => onUpdateSettings({ defuseCount: defuseCount + 1 })}
                          className="h-8 w-8 flex items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 disabled:opacity-35"
                          aria-label="解除コードを増やす"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                        {defuseCount}本
                      </span>
                    )}
                  </div>

                  {/* Detonate Wire Count */}
                  <div className="flex items-center justify-between rounded-lg border border-red-500/20 bg-red-950/20 px-3 py-2">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-300">
                        <Flame className="w-4 h-4" />
                        起爆コード
                      </span>
                      <p className="text-[10px] text-slate-400">2回切断でボマー勝利</p>
                    </div>
                    {isHost ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={detonateCount <= 1}
                          onClick={() => onUpdateSettings({ detonateCount: detonateCount - 1 })}
                          className="h-8 w-8 flex items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 disabled:opacity-35"
                          aria-label="起爆コードを減らす"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-sm font-bold text-white tabular-nums">
                          {detonateCount}
                        </span>
                        <button
                          type="button"
                          disabled={detonateCount >= maxDetonate}
                          onClick={() => onUpdateSettings({ detonateCount: detonateCount + 1 })}
                          className="h-8 w-8 flex items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 disabled:opacity-35"
                          aria-label="起爆コードを増やす"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="font-mono text-sm font-bold text-red-300 tabular-nums">
                        {detonateCount}本
                      </span>
                    )}
                  </div>
                </div>

                {/* Special Rule Toggle: Add 1 detonate wire when >= half of defuse wires are cut */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/20 bg-amber-950/15 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-amber-300">
                      特殊ルール：解除半分以上で起爆＋1本
                    </p>
                    <p className="text-[11px] text-slate-400">
                      解除コードが半分以上切られると起爆コードを1本追加
                    </p>
                  </div>
                  {isHost ? (
                    <div className="flex items-center gap-1 rounded-md bg-[#0F1419] p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ addDetonateAtHalf: false })}
                        className={`rounded px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          !gameState.settings.addDetonateAtHalf
                            ? 'bg-slate-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        ナシ
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ addDetonateAtHalf: true })}
                        className={`rounded px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          gameState.settings.addDetonateAtHalf
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        アリ
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-amber-300 whitespace-nowrap">
                      {gameState.settings.addDetonateAtHalf ? 'アリ' : 'ナシ'}
                    </span>
                  )}
                </div>

                {/* Special Rule Toggle: Reveal who the bomber is when the first detonate wire is cut */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/20 bg-red-950/15 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-red-300">
                      特殊ルール：最初の起爆でボマー判明
                    </p>
                    <p className="text-[11px] text-slate-400">
                      1本目の起爆コードが切られるとボマーが全員に公開
                    </p>
                  </div>
                  {isHost ? (
                    <div className="flex items-center gap-1 rounded-md bg-[#0F1419] p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ revealBomberOnFirstDetonate: false })}
                        className={`rounded px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          !gameState.settings.revealBomberOnFirstDetonate
                            ? 'bg-slate-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        ナシ
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ revealBomberOnFirstDetonate: true })}
                        className={`rounded px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          gameState.settings.revealBomberOnFirstDetonate
                            ? 'bg-red-500 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        アリ
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-red-300 whitespace-nowrap">
                      {gameState.settings.revealBomberOnFirstDetonate ? 'アリ' : 'ナシ'}
                    </span>
                  )}
                </div>
              </div>

              {/* Player Roster */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-400 mb-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-4 h-4" />
                    参加プレイヤー
                  </span>
                  <span>2人から開始可</span>
                </div>
                <ul className="divide-y divide-white/8 rounded-lg border border-white/10 bg-[#0F1419]/60">
                  {gameState.players.map((p) => {
                    const isMe = p.id === gameState.myPlayerId;
                    return (
                      <li
                        key={p.id}
                        className="flex items-center justify-between px-4 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-semibold text-slate-100 truncate">
                            {p.name}
                          </span>
                          <span className="text-xs text-slate-400 whitespace-nowrap">
                            {[
                              isMe ? 'あなた' : null,
                              p.isHost ? 'ホスト' : null,
                              !p.connected ? 'オフライン' : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </div>
                        {isHost && !isMe && (
                          <button
                            type="button"
                            onClick={() => onKickPlayer(p.id)}
                            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs text-slate-400 hover:bg-red-500/15 hover:text-red-300 transition-colors whitespace-nowrap shrink-0"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            <span>退出させる</span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {error && (
                <p className="mt-3 text-sm font-medium text-red-400" role="alert">
                  {error}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                {isHost ? (
                  <>
                    <p className="text-xs text-slate-400">
                      {n < 2 ? 'あと1人で開始できます' : '準備ができたら開始してください'}
                    </p>
                    <button
                      type="button"
                      disabled={n < 2}
                      onClick={onStartGame}
                      className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>ゲーム開始</span>
                    </button>
                  </>
                ) : (
                  <p className="text-sm text-slate-300">
                    ホストの開始を待っています...
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right: Lobby Chat */}
          <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#161D24] p-4 flex flex-col h-[320px] lg:h-[440px]">
            <h2 className="text-sm font-semibold text-slate-200 pb-2.5 border-b border-white/10">
              チャット
            </h2>
            <div className="flex-1 overflow-y-auto py-3 space-y-2 text-sm">
              {gameState.chatMessages.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  友達を待っている間に会話できます
                </p>
              ) : (
                gameState.chatMessages.map((msg) => (
                  <div key={msg.id} className="leading-snug">
                    <span className="font-semibold text-amber-300 mr-2">
                      {msg.playerName}:
                    </span>
                    <span className="text-slate-200 break-words">{msg.text}</span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleChatSubmit} className="mt-2 flex gap-2 pt-2.5 border-t border-white/10">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="メッセージ..."
                maxLength={140}
                className="flex-1 rounded-lg border border-white/12 bg-[#0F1419] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-lg bg-white/10 px-3.5 py-2 text-slate-100 hover:bg-white/15 transition-colors"
                aria-label="送信"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Compact Mobile-First Landing / Create / Join Screen with Full-Bleed Atmospheric Background
  return (
    <div className="relative flex min-h-[calc(100dvh-56px)] w-full flex-col items-center justify-center overflow-hidden px-4 py-4 sm:py-8">
      <img
        src={SCENE_ASSETS.titlePageBg}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-[#0F1419]/50 to-[#0F1419]/80" />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-xl border border-white/15 bg-[#161D24]/92 shadow-2xl backdrop-blur-sm">
        {/* Atmospheric Title Hero Illustration */}
        <div className="relative h-36 sm:h-44 w-full overflow-hidden bg-[#0F1419]">
          <img
            src={SCENE_ASSETS.titleHero}
            alt="爆弾処理のブリーフィングデスク"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#161D24] via-black/45 to-black/25" />
          <div className="absolute inset-x-0 bottom-0 px-5 pb-3.5 text-center">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white drop-shadow">
              ボム処理
            </h1>
            <p className="mt-0.5 text-xs text-slate-300 drop-shadow">
              ボマー1人 vs ポリスの爆弾解除心理戦
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0F1419] p-1">
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`rounded-md py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
              tab === 'create'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            ルーム作成
          </button>
          <button
            type="button"
            onClick={() => setTab('join')}
            className={`rounded-md py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
              tab === 'join'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            ルーム参加
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="player-name"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              プレイヤー名
            </label>
            <input
              id="player-name"
              type="text"
              required
              maxLength={16}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="例: タロウ"
              className="w-full rounded-lg border border-white/12 bg-[#0F1419] px-3.5 py-3 text-base text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {tab === 'join' && (
            <div>
              <label
                htmlFor="room-code"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                ルームコード（数字3桁）
              </label>
              <input
                id="room-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{3}"
                required
                maxLength={3}
                value={roomCodeInput}
                onChange={(e) =>
                  setRoomCodeInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))
                }
                placeholder="例: 482"
                className="w-full rounded-lg border border-white/12 bg-[#0F1419] px-3.5 py-3 font-mono text-lg tracking-widest text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <p className="text-sm font-medium text-red-400" role="alert">
              {error}
            </p>
          )}

          {!connected && (
            <p className="text-xs text-amber-300">サーバーに接続中...</p>
          )}

          <button
            type="submit"
            disabled={!connected}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {tab === 'create' ? (
              <>
                <Plus className="w-4 h-4" />
                <span>ルームを作成</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>参加 / 再入場</span>
              </>
            )}
          </button>
        </form>
        </div>
      </div>
    </div>
  );
}
