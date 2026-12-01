import type { CombatElementType, Direction, ElementType } from '@/core/types/enums';
import type { ActiveStatusEffect, ElementalMarkState, Vec2 } from '@/core/state/player';

export interface SkillAttackBuffState {
  element: CombatElementType;
  remainingSec: number;
}

export interface CombatState {
  cooldowns: Record<string, number>;
  skillAttackBuff: SkillAttackBuffState | null;
  dashIFrameRemainingSec: number;
  bulletTimeRemainingSec: number;
  perfectDodgeCritBonusPending: boolean;
  activeSkillSlots: {
    q: string;
    e: string;
  };
}

export type EnemyTier = 'normal' | 'elite' | 'boss';
export type EnemyAIState = 'idle' | 'patrol' | 'chase' | 'attack' | 'staggered' | 'dead';

export interface EnemyState {
  instanceId: string;
  enemyId: string;
  isBoss: boolean;
  tier: EnemyTier;
  element: ElementType;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  shieldHp: number;
  position: Vec2;
  direction: Direction;
  aiState: EnemyAIState;
  bossPhase: number;
  elementalMark: ElementalMarkState | null;
  statusEffects: ActiveStatusEffect[];
  isAlive: boolean;
}
