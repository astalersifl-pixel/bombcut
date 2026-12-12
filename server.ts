import express from 'express';
import { createServer } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import type {
  CardView,
  ChatMessage,
  GamePhase,
  GameStateView,
  LastEvent,
  LogEntry,
  PlayerView,
  Role,
  RoomSettings,
  WireType,
} from './src/types/game.ts';

interface InternalCard {
  id: string;
  type: WireType;
  revealed: boolean;
}

interface InternalPlayer {
  id: string;
  token: string;
  socketId: string | null;
  name: string;
  connected: boolean;
  role: Role;
  hand: InternalCard[];
}

interface RoomState {
  id: string;
  phase: GamePhase;
  hostId: string;
  players: InternalPlayer[];
  turnIndex: number;
  centerRevealed: InternalCard[];
  centerHidden: InternalCard[];
  cutDummyCount: number;
  consecutiveDummyCuts: number;
  settings: RoomSettings;
  customDefuse: boolean;
  activeDefuseRequired: number;
  activeDetonateRequired: number;
  activeAddDetonateAtHalf: boolean;
  extraDetonateAdded: boolean;
  roundNumber: number;
  winner: Role | null;
  winReason: string | null;
  eventSeq: number;
  lastEvent: LastEvent | null;
  logs: LogEntry[];
  chatMessages: ChatMessage[];
  updatedAt: number;
}

const FIXED_CENTER_BOMBS = 5;
const MIN_CENTER_ON_RESHUFFLE = 5;
const BOMBER_WIN_DETONATE_CUTS = 2;

function clampSettings(n: number, settings: RoomSettings): RoomSettings {
  const playerCount = Math.max(2, n);
  const totalBombs = 5 * playerCount + FIXED_CENTER_BOMBS;
  const detonateCount = Math.max(
    1,
    Math.min(Math.floor(settings.detonateCount) || 2, Math.min(6, totalBombs - 1)),
  );
  const maxDefuse = Math.max(1, totalBombs - detonateCount);
  const defuseCount = Math.max(
    1,
    Math.min(Math.floor(settings.defuseCount) || playerCount, maxDefuse),
  );
  return {
    defuseCount,
    detonateCount,
    addDetonateAtHalf: Boolean(settings.addDetonateAtHalf),
  };
}

function syncDefaultSettings(room: RoomState): void {
  const n = Math.max(2, room.players.length);
  const nextDefuse = room.customDefuse ? room.settings.defuseCount : n;
  room.settings = clampSettings(n, {
    defuseCount: nextDefuse,
    detonateCount: room.settings.detonateCount,
    addDetonateAtHalf: room.settings.addDetonateAtHalf,
  });
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rooms = new Map<string, RoomState>();

function uid(prefix: string): string {
  return `${prefix}_${randomBytes(6).toString('hex')}`;
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    const code = String(randomInt(0, 1000)).padStart(3, '0');
    if (!rooms.has(code)) {
      return code;
    }
  }
  return String(randomInt(100, 1000));
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function addLog(
  room: RoomState,
  entry: Omit<LogEntry, 'id' | 'timestamp'>,
): void {
  room.logs.push({
    ...entry,
    id: uid('log'),
    timestamp: Date.now(),
  });
  if (room.logs.length > 80) {
    room.logs = room.logs.slice(-80);
  }
}

function setLastEvent(
  room: RoomState,
  event: Omit<LastEvent, 'seq'>,
): void {
  room.eventSeq += 1;
  room.lastEvent = {
    ...event,
    seq: room.eventSeq,
  };
}

function startNewMatch(room: RoomState): void {
  const n = room.players.length;
  room.players = shuffleArray(room.players);

  const clamped = clampSettings(n, room.settings);
  room.settings = clamped;
  room.activeDefuseRequired = clamped.defuseCount;
  room.activeDetonateRequired = BOMBER_WIN_DETONATE_CUTS;
  room.activeAddDetonateAtHalf = clamped.addDetonateAtHalf;
  room.extraDetonateAdded = false;

  const bomberIndex = randomInt(n);
  room.players.forEach((p, idx) => {
    p.role = idx === bomberIndex ? 'bomber' : 'police';
    p.hand = [];
  });

  const deck: InternalCard[] = [];
  const totalBombs = 5 * n + FIXED_CENTER_BOMBS;
  const defuseTotal = clamped.defuseCount;
  const detonateTotal = clamped.detonateCount;
  const dummyTotal = Math.max(0, totalBombs - defuseTotal - detonateTotal);

  for (let i = 0; i < defuseTotal; i++) {
    deck.push({ id: uid('card'), type: 'defuse', revealed: false });
  }
  for (let i = 0; i < detonateTotal; i++) {
    deck.push({ id: uid('card'), type: 'detonate', revealed: false });
  }
  for (let i = 0; i < dummyTotal; i++) {
    deck.push({ id: uid('card'), type: 'dummy', revealed: false });
  }

  const shuffled = shuffleArray(deck);
  let cursor = 0;
  for (const player of room.players) {
    player.hand = shuffled.slice(cursor, cursor + 5);
    cursor += 5;
  }

  room.centerHidden = shuffled.slice(cursor);
  room.centerRevealed = [];
  room.cutDummyCount = 0;
  room.consecutiveDummyCuts = 0;
  room.turnIndex = 0;
  room.roundNumber = 1;
  room.phase = 'PLAYING';
  room.winner = null;
  room.winReason = null;
  room.logs = [];
  room.updatedAt = Date.now();

  const firstPlayer = room.players[0];
  addLog(room, {
    type: 'system',
    actorName: 'SYSTEM',
    message: `ゲーム開始（${n}人・中央${room.centerHidden.length}個・解除${defuseTotal}本 / 起爆${detonateTotal}本・特殊ルール${clamped.addDetonateAtHalf ? 'アリ' : 'ナシ'}）。最初の手番は ${firstPlayer.name} です。`,
  });
  setLastEvent(room, {
    kind: 'game_start',
    actorName: firstPlayer.name,
    summary: `ゲーム開始！最初の手番は ${firstPlayer.name} です。`,
  });
}

function reshuffleAndRedeal(room: RoomState): void {
  const n = room.players.length;
  const pool: InternalCard[] = [];

  for (const p of room.players) {
    pool.push(...p.hand);
    p.hand = [];
  }
  pool.push(...room.centerHidden);
  room.centerHidden = [];

  const shuffled = shuffleArray(pool);
  const availableForPlayers = Math.max(0, shuffled.length - MIN_CENTER_ON_RESHUFFLE);
  const perPlayer = Math.floor(availableForPlayers / n);

  let cursor = 0;
  for (const p of room.players) {
    p.hand = shuffled.slice(cursor, cursor + perPlayer);
    cursor += perPlayer;
  }
  room.centerHidden = shuffled.slice(cursor);
  room.roundNumber += 1;

  addLog(room, {
    type: 'reshuffle',
    actorName: 'SYSTEM',
    message: `未公開の爆弾 ${shuffled.length}個をシャッフルし、全員に ${perPlayer}個ずつ再配布（中央に ${room.centerHidden.length}個）。`,
  });
}

function buildViewForPlayer(room: RoomState, viewer: InternalPlayer): GameStateView {
  const isGameOver = room.phase === 'GAME_OVER';
  const n = room.players.length;

  const players: PlayerView[] = room.players.map((p) => {
    const isSelf = p.id === viewer.id;
    const hand: CardView[] = p.hand.map((c) => ({
      id: c.id,
      revealed: c.revealed || isGameOver,
      type: isSelf || c.revealed || isGameOver ? c.type : undefined,
    }));

    return {
      id: p.id,
      name: p.name,
      connected: p.connected,
      isHost: p.id === room.hostId,
      handCount: p.hand.length,
      hand,
      role: isSelf || isGameOver ? p.role : undefined,
    };
  });

  const centerRevealed: CardView[] = room.centerRevealed.map((c) => ({
    id: c.id,
    revealed: true,
    type: c.type,
  }));

  const defuseCutCount = room.centerRevealed.filter((c) => c.type === 'defuse').length;
  const detonateCutCount = room.centerRevealed.filter((c) => c.type === 'detonate').length;

  return {
    roomId: room.id,
    phase: room.phase,
    hostId: room.hostId,
    myPlayerId: viewer.id,
    myRole: room.phase === 'LOBBY' ? undefined : viewer.role,
    players,
    turnIndex: room.turnIndex,
    currentTurnPlayerId:
      room.phase === 'PLAYING' && room.players[room.turnIndex]
        ? room.players[room.turnIndex].id
        : null,
    centerRevealed,
    centerHiddenCount: room.centerHidden.length,
    centerHiddenIds: room.centerHidden.map((c) => c.id),
    cutDummyCount: room.cutDummyCount,
    consecutiveDummyCuts: room.consecutiveDummyCuts,
    settings: room.settings,
    extraDetonateAdded: room.extraDetonateAdded,
    totalDefuseRequired:
      room.phase === 'LOBBY' ? room.settings.defuseCount : room.activeDefuseRequired,
    totalDetonateRequired: BOMBER_WIN_DETONATE_CUTS,
    defuseCutCount,
    detonateCutCount,
    roundNumber: room.roundNumber,
    winner: room.winner,
    winReason: room.winReason,
    lastEvent: room.lastEvent,
    logs: room.logs,
    chatMessages: room.chatMessages,
  };
}

function emitRoomState(io: Server, room: RoomState): void {
  room.updatedAt = Date.now();
  for (const player of room.players) {
    if (player.socketId && player.connected) {
      io.to(player.socketId).emit('room:state', buildViewForPlayer(room, player));
    }
  }
}

function findPlayerBySocket(socketId: string): { room: RoomState; player: InternalPlayer } | null {
  for (const room of rooms.values()) {
    const player = room.players.find((p) => p.socketId === socketId);
    if (player) {
      return { room, player };
    }
  }
  return null;
}

// Cleanup stale rooms older than 6 hours with no connected players
setInterval(() => {
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  for (const [roomId, room] of rooms.entries()) {
    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected && room.updatedAt < cutoff) {
      rooms.delete(roomId);
    }
  }
}, 10 * 60 * 1000);

async function bootstrap(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
    pingInterval: 20000,
    pingTimeout: 20000,
  });

  io.on('connection', (socket) => {
    socket.on(
      'room:create',
      (
        payload: { playerName?: string; playerToken?: string },
        ack?: (res: { ok: boolean; error?: string; roomId?: string; playerToken?: string }) => void,
      ) => {
        const cleanName = (payload?.playerName || '').trim().slice(0, 16);
        if (!cleanName) {
          ack?.({ ok: false, error: 'プレイヤー名を入力してください。' });
          return;
        }

        // Leave any previous room if socket was attached
        const existing = findPlayerBySocket(socket.id);
        if (existing) {
          existing.player.connected = false;
          existing.player.socketId = null;
          emitRoomState(io, existing.room);
        }

        const roomId = generateRoomCode();
        const playerId = uid('p');
        const playerToken = payload?.playerToken || uid('tok');

        const hostPlayer: InternalPlayer = {
          id: playerId,
          token: playerToken,
          socketId: socket.id,
          name: cleanName,
          connected: true,
          role: 'police',
          hand: [],
        };

        const room: RoomState = {
          id: roomId,
          phase: 'LOBBY',
          hostId: playerId,
          players: [hostPlayer],
          turnIndex: 0,
          centerRevealed: [],
          centerHidden: [],
          cutDummyCount: 0,
          consecutiveDummyCuts: 0,
          settings: { defuseCount: 2, detonateCount: 2, addDetonateAtHalf: false },
          customDefuse: false,
          activeDefuseRequired: 2,
          activeDetonateRequired: BOMBER_WIN_DETONATE_CUTS,
          activeAddDetonateAtHalf: false,
          extraDetonateAdded: false,
          roundNumber: 0,
          winner: null,
          winReason: null,
          eventSeq: 0,
          lastEvent: null,
          logs: [],
          chatMessages: [],
          updatedAt: Date.now(),
        };

        rooms.set(roomId, room);
        socket.join(roomId);
        ack?.({ ok: true, roomId, playerToken });
        emitRoomState(io, room);
      },
    );

    socket.on(
      'room:join',
      (
        payload: { roomId?: string; playerName?: string; playerToken?: string },
        ack?: (res: { ok: boolean; error?: string; roomId?: string; playerToken?: string }) => void,
      ) => {
        const roomId = (payload?.roomId || '').trim();
        const cleanName = (payload?.playerName || '').trim().slice(0, 16);
        const token = payload?.playerToken;

        const room = rooms.get(roomId);
        if (!room) {
          ack?.({ ok: false, error: '指定されたルームが見つかりません。' });
          return;
        }

        // Check reconnection via token first
        if (token) {
          const existingPlayer = room.players.find((p) => p.token === token);
          if (existingPlayer) {
            existingPlayer.socketId = socket.id;
            existingPlayer.connected = true;
            if (cleanName && room.phase === 'LOBBY') {
              existingPlayer.name = cleanName;
            }
            socket.join(roomId);
            ack?.({ ok: true, roomId, playerToken: existingPlayer.token });
            emitRoomState(io, room);
            return;
          }
        }

        if (!cleanName) {
          ack?.({ ok: false, error: 'プレイヤー名を入力してください。' });
          return;
        }

        // Allow disconnected players to reclaim their seat by matching name (even mid-game!)
        const offlineSeat = room.players.find(
          (p) => !p.connected && p.name.toLowerCase() === cleanName.toLowerCase(),
        );
        if (offlineSeat) {
          offlineSeat.socketId = socket.id;
          offlineSeat.connected = true;
          if (token) {
            offlineSeat.token = token;
          }
          if (room.phase === 'PLAYING') {
            addLog(room, {
              type: 'system',
              actorName: 'SYSTEM',
              message: `${offlineSeat.name} がルームに再入場しました。`,
            });
          }
          socket.join(roomId);
          ack?.({ ok: true, roomId, playerToken: offlineSeat.token });
          emitRoomState(io, room);
          return;
        }

        if (room.phase !== 'LOBBY') {
          ack?.({
            ok: false,
            error: 'このルームはゲーム中です。途中退室したプレイヤーと同じ名前で再入場できます。',
          });
          return;
        }

        if (room.players.length >= 10) {
          ack?.({ ok: false, error: 'ルームが満員（最大10人）です。' });
          return;
        }

        const duplicateName = room.players.some(
          (p) => p.name.toLowerCase() === cleanName.toLowerCase(),
        );
        if (duplicateName) {
          ack?.({ ok: false, error: '同じ名前のプレイヤーがすでに参加しています。' });
          return;
        }

        const newPlayer: InternalPlayer = {
          id: uid('p'),
          token: token || uid('tok'),
          socketId: socket.id,
          name: cleanName,
          connected: true,
          role: 'police',
          hand: [],
        };

        room.players.push(newPlayer);
        syncDefaultSettings(room);
        socket.join(roomId);
        ack?.({ ok: true, roomId, playerToken: newPlayer.token });
        emitRoomState(io, room);
      },
    );

    socket.on(
      'room:update_settings',
      (
        payload: { defuseCount?: number; detonateCount?: number; addDetonateAtHalf?: boolean },
        ack?: (res: { ok: boolean; error?: string }) => void,
      ) => {
        const found = findPlayerBySocket(socket.id);
        if (!found) {
          ack?.({ ok: false, error: 'ルームが見つかりません。' });
          return;
        }
        const { room, player } = found;
        if (room.hostId !== player.id || room.phase !== 'LOBBY') {
          ack?.({ ok: false, error: 'ホストのみロビーで設定を変更できます。' });
          return;
        }
        const nextDefuse =
          typeof payload?.defuseCount === 'number'
            ? payload.defuseCount
            : room.settings.defuseCount;
        const nextDetonate =
          typeof payload?.detonateCount === 'number'
            ? payload.detonateCount
            : room.settings.detonateCount;
        const nextAddHalf =
          typeof payload?.addDetonateAtHalf === 'boolean'
            ? payload.addDetonateAtHalf
            : room.settings.addDetonateAtHalf;
        if (typeof payload?.defuseCount === 'number') {
          room.customDefuse = true;
        }
        room.settings = clampSettings(room.players.length, {
          defuseCount: nextDefuse,
          detonateCount: nextDetonate,
          addDetonateAtHalf: nextAddHalf,
        });
        ack?.({ ok: true });
        emitRoomState(io, room);
      },
    );

    socket.on('room:leave', () => {
      const found = findPlayerBySocket(socket.id);
      if (!found) return;
      const { room, player } = found;
      socket.leave(room.id);

      if (room.phase === 'LOBBY') {
        room.players = room.players.filter((p) => p.id !== player.id);
        if (room.players.length === 0) {
          rooms.delete(room.id);
          return;
        }
        syncDefaultSettings(room);
        if (room.hostId === player.id) {
          const nextHost = room.players.find((p) => p.connected) || room.players[0];
          room.hostId = nextHost.id;
        }
        emitRoomState(io, room);
      } else {
        player.connected = false;
        player.socketId = null;
        emitRoomState(io, room);
      }
    });

    socket.on('room:kick', (payload: { targetPlayerId?: string }) => {
      const found = findPlayerBySocket(socket.id);
      if (!found) return;
      const { room, player } = found;
      if (room.hostId !== player.id || room.phase !== 'LOBBY') return;
      const targetId = payload?.targetPlayerId;
      if (!targetId || targetId === player.id) return;

      const target = room.players.find((p) => p.id === targetId);
      if (target?.socketId) {
        io.to(target.socketId).emit('room:kicked');
      }
      room.players = room.players.filter((p) => p.id !== targetId);
      syncDefaultSettings(room);
      emitRoomState(io, room);
    });

    socket.on(
      'game:start',
      (ack?: (res: { ok: boolean; error?: string }) => void) => {
        const found = findPlayerBySocket(socket.id);
        if (!found) {
          ack?.({ ok: false, error: 'ルームに参加していません。' });
          return;
        }
        const { room, player } = found;
        if (room.hostId !== player.id) {
          ack?.({ ok: false, error: 'ホストのみゲームを開始できます。' });
          return;
        }
        if (room.players.length < 2) {
          ack?.({ ok: false, error: 'ゲーム開始には最低2人必要です（推奨3〜8人）。' });
          return;
        }
        startNewMatch(room);
        ack?.({ ok: true });
        emitRoomState(io, room);
      },
    );

    socket.on(
      'game:back_to_lobby',
      (ack?: (res: { ok: boolean; error?: string }) => void) => {
        const found = findPlayerBySocket(socket.id);
        if (!found) return;
        const { room, player } = found;
        if (room.hostId !== player.id) {
          ack?.({ ok: false, error: 'ホストのみロビーに戻せます。' });
          return;
        }
        room.phase = 'LOBBY';
        room.winner = null;
        room.winReason = null;
        room.centerRevealed = [];
        room.centerHidden = [];
        room.cutDummyCount = 0;
        room.consecutiveDummyCuts = 0;
        room.extraDetonateAdded = false;
        syncDefaultSettings(room);
        room.players.forEach((p) => {
          p.hand = [];
        });
        ack?.({ ok: true });
        emitRoomState(io, room);
      },
    );

    socket.on(
      'game:cut_wire',
      (
        payload: { targetPlayerId?: string; targetCenter?: boolean; cardId?: string },
        ack?: (res: { ok: boolean; error?: string }) => void,
      ) => {
        const found = findPlayerBySocket(socket.id);
        if (!found) {
          ack?.({ ok: false, error: 'ルームが見つかりません。' });
          return;
        }
        const { room, player } = found;

        if (room.phase !== 'PLAYING') {
          ack?.({ ok: false, error: '現在はプレイ中ではありません。' });
          return;
        }
        const currentPlayer = room.players[room.turnIndex];
        if (!currentPlayer || currentPlayer.id !== player.id) {
          ack?.({ ok: false, error: 'あなたの手番ではありません。' });
          return;
        }

        let cutCard: InternalCard | undefined;
        let targetName = '中央';

        if (payload?.targetCenter) {
          // Emergency fallback only when no other player holds any bombs
          const othersHaveBombs = room.players.some(
            (p) => p.id !== player.id && p.hand.length > 0,
          );
          if (othersHaveBombs) {
            ack?.({ ok: false, error: '他のプレイヤーの爆弾を選んでください。' });
            return;
          }
          const idx = room.centerHidden.findIndex((c) => c.id === payload.cardId);
          if (idx === -1) {
            ack?.({ ok: false, error: '選択した爆弾が見つかりません。' });
            return;
          }
          [cutCard] = room.centerHidden.splice(idx, 1);
        } else {
          const targetId = payload?.targetPlayerId;
          if (!targetId || targetId === player.id) {
            ack?.({ ok: false, error: '自分以外のプレイヤーを選択してください。' });
            return;
          }
          const targetPlayer = room.players.find((p) => p.id === targetId);
          if (!targetPlayer) {
            ack?.({ ok: false, error: '対象プレイヤーが見つかりません。' });
            return;
          }
          const cardIdx = targetPlayer.hand.findIndex((c) => c.id === payload?.cardId);
          if (cardIdx === -1) {
            ack?.({ ok: false, error: '選択した爆弾はすでに存在しません。' });
            return;
          }
          targetName = targetPlayer.name;
          [cutCard] = targetPlayer.hand.splice(cardIdx, 1);
        }

        if (!cutCard) {
          ack?.({ ok: false, error: '爆弾の取得に失敗しました。' });
          return;
        }

        const n = room.players.length;
        const defuseRequired = Math.max(1, room.activeDefuseRequired);
        const detonateRequired = Math.max(1, room.activeDetonateRequired);

        if (cutCard.type === 'dummy') {
          room.cutDummyCount += 1;
          room.consecutiveDummyCuts += 1;

          if (room.consecutiveDummyCuts >= n) {
            room.consecutiveDummyCuts = 0;
            addLog(room, {
              type: 'cut_dummy',
              actorName: player.name,
              targetName,
              wireType: 'dummy',
              message: `${player.name} が ${targetName} の「ダミーコード」を切断（連続${n}回で一周！再シャッフル発生）。`,
            });
            reshuffleAndRedeal(room);
            room.turnIndex = (room.turnIndex + 1) % n;
            setLastEvent(room, {
              kind: 'dummy_streak_reshuffle',
              actorName: player.name,
              targetName,
              wireType: 'dummy',
              summary: `ダミー連続${n}回（一周）！未公開の爆弾を再シャッフル！`,
            });
          } else {
            room.turnIndex = (room.turnIndex + 1) % n;
            const nextName = room.players[room.turnIndex]?.name || '';
            addLog(room, {
              type: 'cut_dummy',
              actorName: player.name,
              targetName,
              wireType: 'dummy',
              message: `${player.name} が ${targetName} の「ダミーコード」を切断（連続 ${room.consecutiveDummyCuts}/${n}）。次は ${nextName} の手番です。`,
            });
            setLastEvent(room, {
              kind: 'cut_dummy',
              actorName: player.name,
              targetName,
              wireType: 'dummy',
              summary: `${player.name} が ${targetName} のコードを切断 → ダミーコード（連続 ${room.consecutiveDummyCuts}/${n}）`,
            });
          }
        } else if (cutCard.type === 'defuse') {
          room.consecutiveDummyCuts = 0;
          cutCard.revealed = true;
          room.centerRevealed.push(cutCard);
          const defuseCount = room.centerRevealed.filter((c) => c.type === 'defuse').length;

          if (defuseCount >= defuseRequired) {
            room.phase = 'GAME_OVER';
            room.winner = 'police';
            room.winReason = `すべての解除コード（${defuseRequired}本）が切断されました！ポリス陣営の勝利です。`;
            addLog(room, {
              type: 'cut_defuse',
              actorName: player.name,
              targetName,
              wireType: 'defuse',
              message: `${player.name} が最後の「解除コード」を切断！ポリス陣営の勝利！`,
            });
            setLastEvent(room, {
              kind: 'police_win',
              actorName: player.name,
              targetName,
              wireType: 'defuse',
              summary: `最後の解除コードを切断！ポリス勝利！`,
            });
          } else {
            addLog(room, {
              type: 'cut_defuse',
              actorName: player.name,
              targetName,
              wireType: 'defuse',
              message: `${player.name} が ${targetName} の「解除コード」を切断（${defuseCount}/${defuseRequired}本目）。`,
            });

            let extraDetonateTriggered = false;
            if (
              room.activeAddDetonateAtHalf &&
              !room.extraDetonateAdded &&
              defuseCount * 2 >= defuseRequired
            ) {
              room.extraDetonateAdded = true;
              extraDetonateTriggered = true;
              room.centerHidden.push({ id: uid('card'), type: 'detonate', revealed: false });
              addLog(room, {
                type: 'system',
                actorName: 'SYSTEM',
                message: '特殊ルール発動！解除コードが半分以上切られたため、起爆コードが1本追加されました！',
              });
            }

            reshuffleAndRedeal(room);
            room.turnIndex = (room.turnIndex + 1) % n;
            setLastEvent(room, {
              kind: 'cut_defuse',
              actorName: player.name,
              targetName,
              wireType: 'defuse',
              extraDetonateTriggered,
              summary: extraDetonateTriggered
                ? `${player.name} が「解除コード」を切断（${defuseCount}/${defuseRequired}）！起爆コードが1本追加＆再シャッフル！`
                : `${player.name} が「解除コード」を切断（${defuseCount}/${defuseRequired}）！全爆弾を再シャッフル！`,
            });
          }
        } else if (cutCard.type === 'detonate') {
          room.consecutiveDummyCuts = 0;
          cutCard.revealed = true;
          room.centerRevealed.push(cutCard);
          const detonateCount = room.centerRevealed.filter((c) => c.type === 'detonate').length;

          if (detonateCount >= detonateRequired) {
            room.phase = 'GAME_OVER';
            room.winner = 'bomber';
            room.winReason = `起爆コードが${detonateRequired}回切断され、爆弾が爆発しました！ボマーの勝利です。`;
            addLog(room, {
              type: 'cut_detonate',
              actorName: player.name,
              targetName,
              wireType: 'detonate',
              message: `${player.name} が${detonateCount}本目の「起爆コード」を切断！ボマーの勝利！`,
            });
            setLastEvent(room, {
              kind: 'bomber_win',
              actorName: player.name,
              targetName,
              wireType: 'detonate',
              summary: `${detonateCount}本目の起爆コードが切断された！ボマー勝利！`,
            });
          } else {
            addLog(room, {
              type: 'cut_detonate',
              actorName: player.name,
              targetName,
              wireType: 'detonate',
              message: `${player.name} が ${targetName} の「起爆コード」を切断（${detonateCount}/${detonateRequired}本目・警告！）。`,
            });
            reshuffleAndRedeal(room);
            room.turnIndex = (room.turnIndex + 1) % n;
            setLastEvent(room, {
              kind: 'cut_detonate',
              actorName: player.name,
              targetName,
              wireType: 'detonate',
              summary: `${player.name} が「起爆コード」を切断（${detonateCount}/${detonateRequired}本目）！全爆弾を再シャッフル！`,
            });
          }
        }

        ack?.({ ok: true });
        emitRoomState(io, room);
      },
    );

    socket.on(
      'game:swap_center',
      (
        payload: { handCardId?: string; centerCardId?: string },
        ack?: (res: { ok: boolean; error?: string }) => void,
      ) => {
        const found = findPlayerBySocket(socket.id);
        if (!found) {
          ack?.({ ok: false, error: 'ルームが見つかりません。' });
          return;
        }
        const { room, player } = found;
        if (room.phase !== 'PLAYING') {
          ack?.({ ok: false, error: '現在はプレイ中ではありません。' });
          return;
        }
        const currentPlayer = room.players[room.turnIndex];
        if (!currentPlayer || currentPlayer.id !== player.id) {
          ack?.({ ok: false, error: 'あなたの手番ではありません。' });
          return;
        }

        // Only allow swap when ALL cards in player's hand are dummy wires
        const allDummy = player.hand.length > 0 && player.hand.every((c) => c.type === 'dummy');
        if (!allDummy) {
          ack?.({
            ok: false,
            error: '手持ちの爆弾がすべてダミーコードの時のみ中央と交換できます。',
          });
          return;
        }

        const handIdx = player.hand.findIndex((c) => c.id === payload?.handCardId);
        if (handIdx === -1) {
          ack?.({ ok: false, error: '交換する自分の爆弾を選んでください。' });
          return;
        }
        const centerIdx = room.centerHidden.findIndex((c) => c.id === payload?.centerCardId);
        if (centerIdx === -1) {
          ack?.({ ok: false, error: '交換する中央の伏せ爆弾を選んでください。' });
          return;
        }

        const handCard = player.hand[handIdx];
        const centerCard = room.centerHidden[centerIdx];
        player.hand[handIdx] = centerCard;
        room.centerHidden[centerIdx] = handCard;

        room.consecutiveDummyCuts = 0;
        const n = room.players.length;
        room.turnIndex = (room.turnIndex + 1) % n;
        const nextName = room.players[room.turnIndex]?.name || '';

        addLog(room, {
          type: 'swap_center',
          actorName: player.name,
          message: `${player.name} が手持ちの爆弾と中央の爆弾を1つ交換しました。次は ${nextName} の手番です。`,
        });
        setLastEvent(room, {
          kind: 'swap_center',
          actorName: player.name,
          summary: `${player.name} が中央の爆弾と手持ちを1つ交換しました。`,
        });

        ack?.({ ok: true });
        emitRoomState(io, room);
      },
    );

    socket.on('room:chat', (payload: { text?: string }) => {
      const found = findPlayerBySocket(socket.id);
      if (!found) return;
      const { room, player } = found;
      const cleanText = (payload?.text || '').trim().slice(0, 140);
      if (!cleanText) return;

      room.chatMessages.push({
        id: uid('msg'),
        playerId: player.id,
        playerName: player.name,
        text: cleanText,
        timestamp: Date.now(),
      });
      if (room.chatMessages.length > 60) {
        room.chatMessages = room.chatMessages.slice(-60);
      }
      emitRoomState(io, room);
    });

    socket.on('disconnect', () => {
      const found = findPlayerBySocket(socket.id);
      if (!found) return;
      const { room, player } = found;
      player.connected = false;
      player.socketId = null;

      if (room.phase === 'PLAYING') {
        addLog(room, {
          type: 'system',
          actorName: 'SYSTEM',
          message: `${player.name} の接続が切れました（同じ名前で再入場できます）。`,
        });
      }

      if (room.hostId === player.id) {
        const nextConnected = room.players.find((p) => p.connected);
        if (nextConnected) {
          room.hostId = nextConnected.id;
        }
      }
      emitRoomState(io, room);
    });
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Bomb Disposal server listening on http://0.0.0.0:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
