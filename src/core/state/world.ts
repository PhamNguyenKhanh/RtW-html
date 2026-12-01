import type { GameMode, GamePhase, MapId } from '@/core/types/enums';

export interface HarvestNodeState {
  nodeId: string;
  mapId: MapId;
  depleted: boolean;
  respawnRemainingSec: number;
}

export interface NpcRuntimeState {
  npcId: string;
  dialogueNodeId: string | null;
  talkedCount: number;
}

export type BossEncounterStatus = 'dormant' | 'engaged' | 'defeated';

export interface WorldState {
  currentMapId: MapId;
  day: number;
  dayElapsedRealSec: number;
  unlockedMaps: MapId[];
  defeatedBossIds: string[];
  activeBossEncounter: {
    bossId: string;
    status: BossEncounterStatus;
  } | null;
  harvestNodes: Record<string, HarvestNodeState>;
  npcStates: Record<string, NpcRuntimeState>;
  flags: Record<string, boolean>;
}

export type EndingType = 'none' | 'good' | 'bad';

export interface RunState {
  mode: GameMode;
  phase: GamePhase;
  deathCount: number;
  remainingLives: number;
  enemyHpMultiplier: number;
  enemyAtkMultiplier: number;
  endingTriggered: EndingType;
}
