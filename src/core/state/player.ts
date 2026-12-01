import type {
  CharacterId,
  CombatElementType,
  Direction,
  StatusEffectType,
} from '@/core/types/enums';

export interface Vec2 {
  x: number;
  y: number;
}

export interface CharacterStats {
  maxHp: number;
  maxMana: number;
  atk: number;
  attackSpeed: number;
  def: number;
  speed: number;
  critRate: number;
  critDamage: number;
}

export interface ElementalMarkState {
  element: CombatElementType;
  remainingSec: number;
}

export interface ActiveStatusEffect {
  type: StatusEffectType;
  remainingSec: number;
  magnitude: number;
  sourceElement?: CombatElementType;
}

export interface PlayerState {
  characterId: CharacterId;
  level: number;
  exp: number;
  expToNext: number;
  hp: number;
  mana: number;
  position: Vec2;
  direction: Direction;
  baseStats: CharacterStats;
  derivedStats: CharacterStats;
  elementalMastery: number;
  elementalMark: ElementalMarkState | null;
  statusEffects: ActiveStatusEffect[];
  lives: number;
  maxLives: number;
}
