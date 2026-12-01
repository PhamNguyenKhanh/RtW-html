import type {
  CharacterId,
  CombatElementType,
  ElementType,
  ItemRarity,
  ItemType,
  MapId,
  WeaponType,
} from '@/core/types';
import type { CharacterStats } from '@/core/state';

export interface ElementDef {
  id: ElementType;
  displayName: string;
  isElemental: boolean;
}

export interface ReactionDef {
  id: string;
  displayName: string;
  elements: [CombatElementType, CombatElementType];
  category: 'amplifying' | 'transformative' | 'crowd_control';
  coefficient: number;
  statusEffectId: string | null;
  durationSec: number;
}

export interface ClassDef {
  id: CharacterId;
  displayName: string;
  role: string;
  baseElement: CombatElementType;
  weaponType: WeaponType;
  startingWeaponId: string;
  skillIds: [string, string];
  baseStats: CharacterStats;
}

export interface SkillDef {
  id: string;
  classId: CharacterId;
  slot: 'Q' | 'E';
  displayName: string;
  element: ElementType;
  manaCost: number;
  cooldownSec: number;
  powerMultiplier: number;
}

export interface EnemyDef {
  id: string;
  displayName: string;
  chapter: 1 | 2 | 3;
  tier: 'normal' | 'elite';
  element: ElementType;
  hp: number;
  atk: number;
  def: number;
  moveSpeed: number;
  lootTableId: string;
  spriteKey: string;
}

export interface BossPhaseDef {
  phase: number;
  hpThresholdRatio: number;
  summonEnemyIds?: string[];
  notes?: string;
}

export interface BossDef {
  id: string;
  displayName: string;
  chapter: 1 | 2 | 3;
  element: CombatElementType;
  hp: number;
  atk: number;
  def: number;
  phases: BossPhaseDef[];
  lootTableId: string;
  spriteKey: string;
}

export interface ItemDef {
  id: string;
  displayName: string;
  type: ItemType;
  rarity: ItemRarity;
  stackable: boolean;
  maxStack: number;
  sellPrice: number;
  buyPrice?: number;
}

export interface WeaponDef {
  id: string;
  itemId: string;
  displayName: string;
  weaponType: WeaponType;
  baseAtk: number;
  socketSlots: number;
}

export interface ArmorDef {
  id: string;
  itemId: string;
  displayName: string;
  baseDef: number;
  bonusHp: number;
}

export interface RecipeIngredientDef {
  itemId: string;
  quantity: number;
}

export interface RecipeDef {
  id: string;
  displayName: string;
  station: 'alchemy' | 'blacksmith';
  inputs: RecipeIngredientDef[];
  output: RecipeIngredientDef;
  goldCost: number;
}

export interface LootEntryDef {
  itemId: string;
  chance: number;
  minQty: number;
  maxQty: number;
}

export interface LootTableDef {
  id: string;
  goldMin: number;
  goldMax: number;
  entries: LootEntryDef[];
}

export interface QuestObjectiveDef {
  id: string;
  type: 'talk' | 'kill' | 'collect' | 'enter_map';
  targetId: string;
  requiredCount: number;
}

export interface QuestDef {
  id: string;
  displayName: string;
  kind: 'main' | 'side';
  chapter: 1 | 2 | 3;
  giverNpcId: string;
  prerequisites: string[];
  objectives: QuestObjectiveDef[];
  rewardGold: number;
  rewardExp: number;
}

export interface NpcDef {
  id: string;
  displayName: string;
  mapId: MapId;
  dialogueId: string;
  spriteKey: string;
}

export interface DialogueNodeDef {
  id: string;
  speakerNpcId: string;
  text: string;
  nextNodeId: string | null;
}

export interface MapPortalDef {
  id: string;
  targetMapId: MapId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
}

export interface MapDef {
  id: MapId;
  displayName: string;
  widthTiles: number;
  heightTiles: number;
  isSafeZone: boolean;
  portals: MapPortalDef[];
  enemyGroupIds: string[];
}

export interface BalanceConfig {
  tileSize: number;
  viewportWidth: number;
  viewportHeight: number;
  fixedFps: number;
  dash: {
    manaCost: number;
    durationSec: number;
    iFrameSec: number;
    perfectDodgeWindowSec: number;
    bulletTimeSec: number;
    bulletTimeWorldScale: number;
    perfectDodgeManaRestoreRatio: number;
    perfectDodgeNextCritBonus: number;
  };
  elemental: {
    markDurationSec: number;
    skillAttackBuffSec: number;
    levelBaseDmgStart: number;
    levelBaseDmgPerLevel: number;
  };
  survival: {
    startingLives: number;
    deathEnemyHpPerDeath: number;
    deathEnemyAtkPerDeath: number;
    dayDurationRealSec: number;
    dayStartHour: number;
    dayHpPerDay: number;
    dayAtkPerDay: number;
    normalDayScalingCap: number;
  };
  inventory: {
    slots: number;
    maxStack: number;
  };
  enhancement: {
    maxLevel: number;
    guaranteedUntilLevel: number;
    destroyOnFail: boolean;
    downgradeOnFail: boolean;
  };
}

export interface RawGameDataSources {
  elements: unknown;
  reactions: unknown;
  classes: unknown;
  skills: unknown;
  enemies: unknown;
  bosses: unknown;
  items: unknown;
  weapons: unknown;
  armors: unknown;
  recipes: unknown;
  lootTables: unknown;
  quests: unknown;
  npcs: unknown;
  dialogues: unknown;
  maps: unknown;
  balance: unknown;
}

export interface ValidatedGameData {
  elements: readonly ElementDef[];
  reactions: readonly ReactionDef[];
  classes: readonly ClassDef[];
  skills: readonly SkillDef[];
  enemies: readonly EnemyDef[];
  bosses: readonly BossDef[];
  items: readonly ItemDef[];
  weapons: readonly WeaponDef[];
  armors: readonly ArmorDef[];
  recipes: readonly RecipeDef[];
  lootTables: readonly LootTableDef[];
  quests: readonly QuestDef[];
  npcs: readonly NpcDef[];
  dialogues: readonly DialogueNodeDef[];
  maps: readonly MapDef[];
  balance: BalanceConfig;
}
