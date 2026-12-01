import type { CharacterId, GameMode, MapId } from '@/core/types/enums';
import type { CombatState } from '@/core/state/combat';
import type { InventoryState } from '@/core/state/inventory';
import type { PlayerState } from '@/core/state/player';
import type { QuestState } from '@/core/state/quest';
import type { RunState, WorldState } from '@/core/state/world';

export const SAVE_SCHEMA_VERSION = 1;

export type SaveSlotId = 1 | 2 | 3;

export interface GameState {
  player: PlayerState;
  combat: CombatState;
  inventory: InventoryState;
  quests: QuestState;
  world: WorldState;
  run: RunState;
}

export interface SaveGameSummary {
  characterId: CharacterId;
  level: number;
  day: number;
  mapId: MapId;
  lives: number;
  mode: GameMode;
}

export interface SaveGameData {
  schemaVersion: number;
  slotId: SaveSlotId;
  savedAtIso: string;
  playTimeSec: number;
  summary: SaveGameSummary;
  state: GameState;
}
