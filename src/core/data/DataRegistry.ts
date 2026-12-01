import type {
  ArmorDef,
  BalanceConfig,
  BossDef,
  ClassDef,
  DialogueNodeDef,
  ElementDef,
  EnemyDef,
  ItemDef,
  LootTableDef,
  MapDef,
  NpcDef,
  QuestDef,
  RawGameDataSources,
  ReactionDef,
  RecipeDef,
  SkillDef,
  ValidatedGameData,
  WeaponDef,
} from '@/core/data/schemas';
import {
  DataValidationAggregateError,
  validateGameData,
  type DataValidationError,
} from '@/core/data/validator';

function indexById<T extends { id: string }>(items: readonly T[]): ReadonlyMap<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(item.id, item);
  }
  return map;
}

export class DataRegistry {
  public readonly elements: ReadonlyMap<string, ElementDef>;
  public readonly reactions: ReadonlyMap<string, ReactionDef>;
  public readonly classes: ReadonlyMap<string, ClassDef>;
  public readonly skills: ReadonlyMap<string, SkillDef>;
  public readonly enemies: ReadonlyMap<string, EnemyDef>;
  public readonly bosses: ReadonlyMap<string, BossDef>;
  public readonly items: ReadonlyMap<string, ItemDef>;
  public readonly weapons: ReadonlyMap<string, WeaponDef>;
  public readonly armors: ReadonlyMap<string, ArmorDef>;
  public readonly recipes: ReadonlyMap<string, RecipeDef>;
  public readonly lootTables: ReadonlyMap<string, LootTableDef>;
  public readonly quests: ReadonlyMap<string, QuestDef>;
  public readonly npcs: ReadonlyMap<string, NpcDef>;
  public readonly dialogues: ReadonlyMap<string, DialogueNodeDef>;
  public readonly maps: ReadonlyMap<string, MapDef>;
  public readonly balance: BalanceConfig;

  private constructor(data: ValidatedGameData) {
    this.elements = indexById(data.elements);
    this.reactions = indexById(data.reactions);
    this.classes = indexById(data.classes);
    this.skills = indexById(data.skills);
    this.enemies = indexById(data.enemies);
    this.bosses = indexById(data.bosses);
    this.items = indexById(data.items);
    this.weapons = indexById(data.weapons);
    this.armors = indexById(data.armors);
    this.recipes = indexById(data.recipes);
    this.lootTables = indexById(data.lootTables);
    this.quests = indexById(data.quests);
    this.npcs = indexById(data.npcs);
    this.dialogues = indexById(data.dialogues);
    this.maps = indexById(data.maps);
    this.balance = data.balance;
  }

  public static fromValidatedData(data: ValidatedGameData): DataRegistry {
    return new DataRegistry(data);
  }

  public static createEmptyFallback(): DataRegistry {
    return new DataRegistry({
      elements: [],
      reactions: [],
      classes: [],
      skills: [],
      enemies: [],
      bosses: [],
      items: [],
      weapons: [],
      armors: [],
      recipes: [],
      lootTables: [],
      quests: [],
      npcs: [],
      dialogues: [],
      maps: [],
      balance: {
        tileSize: 48,
        viewportWidth: 960,
        viewportHeight: 540,
        fixedFps: 60,
        dash: {
          manaCost: 15,
          durationSec: 0.18,
          iFrameSec: 0.3,
          perfectDodgeWindowSec: 0.1,
          bulletTimeSec: 1.5,
          bulletTimeWorldScale: 0.25,
          perfectDodgeManaRestoreRatio: 0.1,
          perfectDodgeNextCritBonus: 0.2,
        },
        elemental: {
          markDurationSec: 8,
          skillAttackBuffSec: 3,
          levelBaseDmgStart: 15,
          levelBaseDmgPerLevel: 5,
        },
        survival: {
          startingLives: 3,
          deathEnemyHpPerDeath: 0.15,
          deathEnemyAtkPerDeath: 0.15,
          dayDurationRealSec: 720,
          dayStartHour: 7,
          dayHpPerDay: 0.02,
          dayAtkPerDay: 0.015,
          normalDayScalingCap: 1.0,
        },
        inventory: { slots: 36, maxStack: 99 },
        enhancement: {
          maxLevel: 15,
          guaranteedUntilLevel: 5,
          destroyOnFail: false,
          downgradeOnFail: false,
        },
      },
    });
  }
}

export interface LoadGameDataResult {
  readonly registry: DataRegistry;
  readonly usedFallback: boolean;
  readonly errors: readonly DataValidationError[];
}

export function loadGameData(options: {
  sources: RawGameDataSources;
  isDev: boolean;
}): LoadGameDataResult {
  const result = validateGameData(options.sources);

  if (result.ok) {
    return {
      registry: DataRegistry.fromValidatedData(result.data),
      usedFallback: false,
      errors: [],
    };
  }

  if (!options.isDev) {
    throw new DataValidationAggregateError(result.errors);
  }

  return {
    registry: DataRegistry.createEmptyFallback(),
    usedFallback: true,
    errors: result.errors,
  };
}
