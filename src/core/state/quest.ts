import type { QuestStatus } from '@/core/types/enums';

export interface QuestObjectiveProgress {
  objectiveId: string;
  currentCount: number;
  requiredCount: number;
  completed: boolean;
}

export interface QuestEntryState {
  questId: string;
  status: QuestStatus;
  objectives: QuestObjectiveProgress[];
}

export interface QuestState {
  entries: Record<string, QuestEntryState>;
  trackedQuestId: string | null;
}
