import { useState, type FormEvent } from 'react';
import { Check, Copy, LogIn, Play, Plus, Send, UserX, Users } from 'lucide-react';
import type { GameStateView } from '../types/game';
import { BombCard } from './BombCard';

interface LobbyScreenProps {
  gameState: GameStateView | null;
  connected: boolean;
  initialRoomCode: string;
  initialName: string;
  error: string | null;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (roomId: string, playerName: string) => void;
  onStartGame: () => void;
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
    const defuseCount = Math.max(1, n - 1);
    const detonateCount = 2;
    const dummyCount = Math.max(0, 5 * n - 2);
    const centerCount = Math.max(1, n - 1);

    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* Left: Room Overview & Roster */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-xl border border-white/10 bg-[#161D24] p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                <div>
                  <p className="text-xs font-medium text-slate-400">待機ロビー</p>
                  <div className="mt-1 flex items-baseline gap-3">
                    <h1 className="font-display text-3xl font-bold tracking-wider text-amber-400 font-mono tabular-nums">
                      {gameState.roomId}
                    </h1>
                    <span className="text-xs text-slate-400 tabular-nums">
                      参加中 {n} / 10人
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>URLをコピーしました</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-amber-400" />
                      <span>招待URLをコピー</span>
                    </>
                  )}
                </button>
              </div>

              {/* Bomb Composition Preview for N players */}
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300 tabular-nums">
                <span className="font-semibold text-slate-200">現在の爆弾構成（{n}人）</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>手札 各5個</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>中央 {centerCount}個</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-emerald-300 font-medium">解除コード {defuseCount}本</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-red-300 font-medium">起爆コード {detonateCount}本</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-400">ダミー {dummyCount}本</span>
              </div>

              {/* Player Roster */}
              <div className="mt-6">
                <div className="flex items-center justify-between text-xs font-medium text-slate-400 mb-3">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-4 h-4" />
                    参加プレイヤー
                  </span>
                  <span>推奨 3〜8人（2人から開始可）</span>
                </div>
                <ul className="divide-y divide-white/8 rounded-lg border border-white/10 bg-[#0F1419]/60">
                  {gameState.players.map((p) => {
                    const isMe = p.id === gameState.myPlayerId;
                    return (
                      <li
                        key={p.id}
                        className="flex items-center justify-between px-4 py-3 text-sm"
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
                            className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs text-slate-400 hover:bg-red-500/15 hover:text-red-300 transition-colors whitespace-nowrap shrink-0"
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
                <p className="mt-4 text-sm font-medium text-red-400" role="alert">
                  {error}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
                {isHost ? (
                  <>
                    <p className="text-xs text-slate-400">
                      {n < 2
                        ? 'あと1人参加するとゲームを開始できます。'
                        : '全員が揃ったらゲームを開始してください。'}
                    </p>
                    <button
                      type="button"
                      disabled={n < 2}
                      onClick={onStartGame}
                      className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>ゲームを開始する</span>
                    </button>
                  </>
                ) : (
                  <p className="text-sm text-slate-300">
                    ホストがゲームを開始するまでお待ちください...
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right: Lobby Chat */}
          <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#161D24] p-5 flex flex-col h-[420px]">
            <h2 className="text-sm font-semibold text-slate-200 pb-3 border-b border-white/10">
              ロビーチャット
            </h2>
            <div className="flex-1 overflow-y-auto py-3 space-y-2.5 text-sm">
              {gameState.chatMessages.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">
                  招待URLを共有して、友達が集まるまでここで会話できます。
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
            <form onSubmit={handleChatSubmit} className="mt-2 flex gap-2 pt-3 border-t border-white/10">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="メッセージを入力..."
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

  // Landing / Create / Join Screen
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-stretch">
        {/* Left: Title & Visual Card Showcase */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
          <div>
            <p className="text-xs font-medium text-amber-400 tracking-wide">
              オンライン対戦 · 正体隠匿カードゲーム
            </p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
              ボム処理
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
              参加者のうち1人が「ボマー」、残りが「ポリス」となって爆弾のコードを切る心理戦。手持ちの爆弾を確認しながら推理し、中央との交換やコード切断で勝利を掴め。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <BombCard wireType="defuse" faceUp size="md" />
            <BombCard wireType="detonate" faceUp size="md" />
            <BombCard wireType="dummy" faceUp size="md" />
            <BombCard faceUp={false} size="md" actionHint="手札 / 中央" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 border-t border-white/10 pt-6 text-sm">
            <div>
              <p className="font-semibold text-emerald-300">ポリスの勝利</p>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                解除コード（人数 - 1本）をすべて切断する。
              </p>
            </div>
            <div>
              <p className="font-semibold text-red-300">ボマーの勝利</p>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                起爆コード（2本）を2回切断させる。
              </p>
            </div>
            <div>
              <p className="font-semibold text-amber-300">中央交換ルール</p>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                手番で自分の爆弾1つと中央の伏せ爆弾を交換可能。
              </p>
            </div>
          </div>
        </div>

        {/* Right: Create or Join Room Card */}
        <div className="lg:col-span-5 flex flex-col justify-center">
          <div className="rounded-xl border border-white/12 bg-[#161D24] p-6 sm:p-7 shadow-xl">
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
                ルームを作る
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
                ルームに参加
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="player-name"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  プレイヤー名（最大16文字）
                </label>
                <input
                  id="player-name"
                  type="text"
                  required
                  maxLength={16}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="例: タロウ"
                  className="w-full rounded-lg border border-white/12 bg-[#0F1419] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {tab === 'join' && (
                <div>
                  <label
                    htmlFor="room-code"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    ルームコード（3桁の数字）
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
                    className="w-full rounded-lg border border-white/12 bg-[#0F1419] px-3.5 py-2.5 font-mono text-base tracking-widest text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs text-slate-400">
                    途中で接続が切れても、同じルームコードと名前で再入場できます。
                  </p>
                </div>
              )}

              {error && (
                <p className="text-sm font-medium text-red-400" role="alert">
                  {error}
                </p>
              )}

              {!connected && (
                <p className="text-xs text-amber-300">
                  サーバーに接続しています...
                </p>
              )}

              <button
                type="submit"
                disabled={!connected}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                {tab === 'create' ? (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>ルームを作成する</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>ルームに参加する</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
