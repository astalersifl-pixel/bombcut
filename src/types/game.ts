export type Role = 'police' | 'bomber';
export type WireType = 'defuse' | 'detonate' | 'dummy';
export type GamePhase = 'LOBBY' | 'PLAYING' | 'GAME_OVER';

export interface CardView {
  id: string;
  revealed: boolean;
  type?: WireType;
}

export interface PlayerView {
  id: string;
  name: string;
  connected: boolean;
  isHost: boolean;
  handCount: number;
  hand: CardView[];
  role?: Role;
}

export interface RoomSettings {
  defuseCount: number;
  detonateCount: number;
  addDetonateAtHalf: boolean;
  revealBomberOnFirstDetonate: boolean;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  type: 'cut_dummy' | 'cut_defuse' | 'cut_detonate' | 'swap_center' | 'reshuffle' | 'system';
  actorName: string;
  targetName?: string;
  wireType?: WireType;
  message: string;
}

export interface LastEvent {
  seq: number;
  kind:
    | 'game_start'
    | 'cut_dummy'
    | 'dummy_streak_reshuffle'
    | 'cut_defuse'
    | 'cut_detonate'
    | 'swap_center'
    | 'police_win'
    | 'bomber_win';
  actorName: string;
  targetName?: string;
  wireType?: WireType;
  extraDetonateTriggered?: boolean;
  bomberRevealedName?: string;
  summary: string;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
}

export interface GameStateView {
  roomId: string;
  phase: GamePhase;
  hostId: string;
  myPlayerId: string;
  myRole?: Role;
  players: PlayerView[];
  turnIndex: number;
  currentTurnPlayerId: string | null;
  centerRevealed: CardView[];
  centerHiddenCount: number;
  centerHiddenIds: string[];
  cutDummyCount: number;
  consecutiveDummyCuts: number;
  targetHandSize: number;
  targetCenterSize: number;
  settings: RoomSettings;
  extraDetonateAdded: boolean;
  bomberRevealed: boolean;
  revealedBomberName: string | null;
  totalDefuseRequired: number;
  totalDetonateRequired: number;
  defuseCutCount: number;
  detonateCutCount: number;
  roundNumber: number;
  winner: Role | null;
  winReason: string | null;
  lastEvent: LastEvent | null;
  logs: LogEntry[];
  chatMessages: ChatMessage[];
}
