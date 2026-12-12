import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { GameStateView } from './types/game';
import { LobbyScreen } from './components/LobbyScreen';
import { GameTable } from './components/GameTable';
import { RulesModal } from './components/InfoModals';
import { soundFx } from './utils/sound';

const SESSION_TOKEN_KEY = 'bomb_disposal_token';
const SESSION_ROOM_KEY = 'bomb_disposal_room';
const SESSION_NAME_KEY = 'bomb_disposal_name';

export default function App() {
  const socketRef = useRef<Socket | null>(null);
  const lastSeqRef = useRef<number>(0);
  const lastTurnRef = useRef<string | null>(null);

  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState<GameStateView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [rulesOpen, setRulesOpen] = useState(false);

  const urlParams = new URLSearchParams(window.location.search);
  const urlRoom = (urlParams.get('room') || '').replace(/[^0-9]/g, '').slice(0, 3);
  const savedName = sessionStorage.getItem(SESSION_NAME_KEY) || '';

  useEffect(() => {
    const socket = io({
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      const savedToken = sessionStorage.getItem(SESSION_TOKEN_KEY);
      const savedRoom = sessionStorage.getItem(SESSION_ROOM_KEY) || urlRoom || '';
      const storedName = sessionStorage.getItem(SESSION_NAME_KEY) || '';

      if (savedToken && savedRoom) {
        socket.emit(
          'room:join',
          { roomId: savedRoom, playerName: storedName, playerToken: savedToken },
          (res: { ok: boolean; error?: string; roomId?: string; playerToken?: string }) => {
            if (!res.ok) {
              sessionStorage.removeItem(SESSION_ROOM_KEY);
              if (urlRoom) {
                // Keep URL room for manual join with name
                setError(null);
              }
            }
          },
        );
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextState: GameStateView) => {
      setGameState(nextState);
      setError(null);
      sessionStorage.setItem(SESSION_ROOM_KEY, nextState.roomId);

      // Update browser URL cleanly with room code for easy sharing
      const currentUrl = new URL(window.location.href);
      if (currentUrl.searchParams.get('room') !== nextState.roomId) {
        currentUrl.searchParams.set('room', nextState.roomId);
        window.history.replaceState({}, '', currentUrl.toString());
      }

      // Play synthesized audio feedback on new events
      if (nextState.lastEvent && nextState.lastEvent.seq !== lastSeqRef.current) {
        lastSeqRef.current = nextState.lastEvent.seq;
        switch (nextState.lastEvent.kind) {
          case 'cut_dummy':
            soundFx.playDummyCut();
            break;
          case 'dummy_streak_reshuffle':
            soundFx.playSwap();
            soundFx.playDefuseCut();
            break;
          case 'cut_defuse':
            soundFx.playDefuseCut();
            break;
          case 'cut_detonate':
            soundFx.playDetonateCut();
            break;
          case 'swap_center':
            soundFx.playSwap();
            break;
          case 'police_win':
            if (nextState.myRole === 'police') soundFx.playVictory();
            else soundFx.playDefeat();
            break;
          case 'bomber_win':
            if (nextState.myRole === 'bomber') soundFx.playVictory();
            else soundFx.playDefeat();
            break;
          default:
            break;
        }
      }

      // Gentle chime when turn arrives to this player
      if (
        nextState.phase === 'PLAYING' &&
        nextState.currentTurnPlayerId === nextState.myPlayerId &&
        lastTurnRef.current !== nextState.myPlayerId
      ) {
        soundFx.playTurnNotify();
      }
      lastTurnRef.current = nextState.currentTurnPlayerId;
    });

    socket.on('room:kicked', () => {
      sessionStorage.removeItem(SESSION_ROOM_KEY);
      setGameState(null);
      setError('ホストによってルームから退出されました。');
    });

    return () => {
      socket.disconnect();
    };
  }, [urlRoom]);

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundFx.enabled = next;
      return next;
    });
  };

  const handleCreateRoom = (playerName: string) => {
    const clean = playerName.trim();
    if (!clean) {
      setError('プレイヤー名を入力してください。');
      return;
    }
    sessionStorage.setItem(SESSION_NAME_KEY, clean);
    const existingToken = sessionStorage.getItem(SESSION_TOKEN_KEY) || undefined;
    socketRef.current?.emit(
      'room:create',
      { playerName: clean, playerToken: existingToken },
      (res: { ok: boolean; error?: string; roomId?: string; playerToken?: string }) => {
        if (!res.ok) {
          setError(res.error || 'ルームの作成に失敗しました。');
          return;
        }
        if (res.playerToken) sessionStorage.setItem(SESSION_TOKEN_KEY, res.playerToken);
        if (res.roomId) sessionStorage.setItem(SESSION_ROOM_KEY, res.roomId);
      },
    );
  };

  const handleJoinRoom = (roomId: string, playerName: string) => {
    const cleanName = playerName.trim();
    const cleanRoom = roomId.replace(/[^0-9]/g, '').slice(0, 3);
    if (!cleanName || !cleanRoom) {
      setError('プレイヤー名とルームコードを入力してください。');
      return;
    }
    sessionStorage.setItem(SESSION_NAME_KEY, cleanName);
    const existingToken = sessionStorage.getItem(SESSION_TOKEN_KEY) || undefined;
    socketRef.current?.emit(
      'room:join',
      { roomId: cleanRoom, playerName: cleanName, playerToken: existingToken },
      (res: { ok: boolean; error?: string; roomId?: string; playerToken?: string }) => {
        if (!res.ok) {
          setError(res.error || 'ルームへの参加に失敗しました。');
          return;
        }
        if (res.playerToken) sessionStorage.setItem(SESSION_TOKEN_KEY, res.playerToken);
        if (res.roomId) sessionStorage.setItem(SESSION_ROOM_KEY, res.roomId);
      },
    );
  };

  const handleLeaveRoom = () => {
    socketRef.current?.emit('room:leave');
    sessionStorage.removeItem(SESSION_ROOM_KEY);
    setGameState(null);
    setError(null);
    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.delete('room');
    window.history.replaceState({}, '', currentUrl.toString());
  };

  const handleStartGame = () => {
    socketRef.current?.emit('game:start', (res: { ok: boolean; error?: string }) => {
      if (!res.ok && res.error) setError(res.error);
    });
  };

  const handleUpdateSettings = (patch: {
    defuseCount?: number;
    detonateCount?: number;
    addDetonateAtHalf?: boolean;
    revealBomberOnFirstDetonate?: boolean;
  }) => {
    socketRef.current?.emit(
      'room:update_settings',
      patch,
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok && res.error) setError(res.error);
      },
    );
  };

  const handleKickPlayer = (targetPlayerId: string) => {
    socketRef.current?.emit('room:kick', { targetPlayerId });
  };

  const handleCutWire = (payload: {
    targetPlayerId?: string;
    targetCenter?: boolean;
    cardId: string;
  }) => {
    socketRef.current?.emit('game:cut_wire', payload, (res: { ok: boolean; error?: string }) => {
      if (!res.ok && res.error) setError(res.error);
    });
  };

  const handleSwapCenter = (handCardId: string, centerCardId: string) => {
    socketRef.current?.emit(
      'game:swap_center',
      { handCardId, centerCardId },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok && res.error) setError(res.error);
      },
    );
  };

  const handleBackToLobby = () => {
    socketRef.current?.emit('game:back_to_lobby', (res: { ok: boolean; error?: string }) => {
      if (!res.ok && res.error) setError(res.error);
    });
  };

  const handleSendChat = (text: string) => {
    socketRef.current?.emit('room:chat', { text });
  };

  return (
    <div className="min-h-screen tactical-surface flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="border-b border-white/10 bg-[#0F1419]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-3 py-2.5 sm:px-5">
          {/* Zone 1: Single-line Brand Title */}
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            ボム処理
          </span>

          {/* Zone 2: Concise single-line utility links */}
          <nav className="flex items-center gap-5 sm:gap-6 text-xs sm:text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              ルール説明
            </button>
            <button
              type="button"
              onClick={handleToggleSound}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              効果音 {soundEnabled ? 'ON' : 'OFF'}
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            {gameState ? (
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                ルーム退出
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                遊び方を見る
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {!gameState || gameState.phase === 'LOBBY' ? (
          <LobbyScreen
            gameState={gameState}
            connected={connected}
            initialRoomCode={urlRoom}
            initialName={savedName}
            error={error}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onStartGame={handleStartGame}
            onUpdateSettings={handleUpdateSettings}
            onKickPlayer={handleKickPlayer}
            onSendChat={handleSendChat}
          />
        ) : (
          <GameTable
            gameState={gameState}
            error={error}
            onCutWire={handleCutWire}
            onSwapCenter={handleSwapCenter}
            onPlayAgain={handleStartGame}
            onBackToLobby={handleBackToLobby}
            onSendChat={handleSendChat}
          />
        )}
      </main>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
