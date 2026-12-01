import {
  CHARACTER_IDS,
  COMBAT_ELEMENTS,
  ELEMENTS,
  ITEM_RARITIES,
  ITEM_TYPES,
  MAP_IDS,
  WEAPON_TYPES,
} from '@/core/types';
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

export interface DataValidationError {
  readonly file: string;
  readonly id: string;
  readonly field: string;
  readonly message: string;
}

export class DataValidationAggregateError extends Error {
  public readonly errors: readonly DataValidationError[];

  constructor(errors: readonly DataValidationError[]) {
    super(formatDataValidationErrors(errors));
    this.name = 'DataValidationAggregateError';
    this.errors = errors;
  }
}

export function formatDataValidationErrors(errors: readonly DataValidationError[]): string {
  const lines = errors.map(
    (err) => `[${err.file}] (id: ${err.id}) field "${err.field}": ${err.message}`,
  );
  return `Game data validation failed with ${errors.length} error(s):\n${lines.join('\n')}`;
}

export type ValidationResult =
  | { readonly ok: true; readonly data: ValidatedGameData }
  | { readonly ok: false; readonly errors: readonly DataValidationError[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isInSet<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function collectArrayRecords<T extends { id: string }>(
  raw: unknown,
  file: string,
  errors: DataValidationError[],
  validateItem: (item: Record<string, unknown>, id: string) => T | null,
): { list: T[]; ids: Set<string> } {
  const list: T[] = [];
  const ids = new Set<string>();

  if (!Array.isArray(raw)) {
    errors.push({ file, id: '<root>', field: '<root>', message: 'Expected a JSON array.' });
    return { list, ids };
  }

  raw.forEach((entry, index) => {
    const fallbackId = `#${index}`;
    if (!isRecord(entry)) {
      errors.push({ file, id: fallbackId, field: '<item>', message: 'Expected an object.' });
      return;
    }

    if (!isNonEmptyString(entry['id'])) {
      errors.push({
        file,
        id: fallbackId,
        field: 'id',
        message: 'Missing or empty string "id".',
      });
      return;
    }

    const id = entry['id'];
    if (ids.has(id)) {
      errors.push({ file, id, field: 'id', message: `Duplicate id "${id}".` });
      return;
    }

    ids.add(id);
    const validated = validateItem(entry, id);
    if (validated) {
      list.push(validated);
    }
  });

  return { list, ids };
}

export function validateGameData(sources: RawGameDataSources): ValidationResult {
  const errors: DataValidationError[] = [];

  const elementsRes = collectArrayRecords<ElementDef>(
    sources.elements,
    'elements.json',
    errors,
    (obj, id) => {
      if (!isInSet(id, ELEMENTS)) {
        errors.push({ file: 'elements.json', id, field: 'id', message: `Invalid element "${id}".` });
        return null;
      }
      if (!isNonEmptyString(obj['displayName'])) {
        errors.push({ file: 'elements.json', id, field: 'displayName', message: 'Expected non-empty string.' });
        return null;
      }
      if (typeof obj['isElemental'] !== 'boolean') {
        errors.push({ file: 'elements.json', id, field: 'isElemental', message: 'Expected boolean.' });
        return null;
      }
      return obj as unknown as ElementDef;
    },
  );

  const reactionsRes = collectArrayRecords<ReactionDef>(
    sources.reactions,
    'reactions.json',
    errors,
    (obj, id) => {
      if (!isNonEmptyString(obj['displayName'])) {
        errors.push({ file: 'reactions.json', id, field: 'displayName', message: 'Expected non-empty string.' });
        return null;
      }
      const elems = obj['elements'];
      if (!Array.isArray(elems) || elems.length !== 2) {
        errors.push({ file: 'reactions.json', id, field: 'elements', message: 'Expected 2-element tuple.' });
        return null;
      }
      elems.forEach((el, idx) => {
        if (!isInSet(el, COMBAT_ELEMENTS)) {
          errors.push({
            file: 'reactions.json',
            id,
            field: `elements[${idx}]`,
            message: `Unknown combat element "${String(el)}".`,
          });
        }
      });
      if (!isFiniteNumber(obj['coefficient'])) {
        errors.push({ file: 'reactions.json', id, field: 'coefficient', message: 'Expected finite number.' });
        return null;
      }
      return obj as unknown as ReactionDef;
    },
  );

  const itemsRes = collectArrayRecords<ItemDef>(sources.items, 'items.json', errors, (obj, id) => {
    if (!isNonEmptyString(obj['displayName'])) {
      errors.push({ file: 'items.json', id, field: 'displayName', message: 'Expected non-empty string.' });
      return null;
    }
    if (!isInSet(obj['type'], ITEM_TYPES)) {
      errors.push({ file: 'items.json', id, field: 'type', message: `Invalid item type "${String(obj['type'])}".` });
      return null;
    }
    if (!isInSet(obj['rarity'], ITEM_RARITIES)) {
      errors.push({ file: 'items.json', id, field: 'rarity', message: `Invalid rarity "${String(obj['rarity'])}".` });
      return null;
    }
    if (typeof obj['stackable'] !== 'boolean') {
      errors.push({ file: 'items.json', id, field: 'stackable', message: 'Expected boolean.' });
      return null;
    }
    if (!isFiniteNumber(obj['maxStack']) || obj['maxStack'] < 1) {
      errors.push({ file: 'items.json', id, field: 'maxStack', message: 'Expected number >= 1.' });
      return null;
    }
    return obj as unknown as ItemDef;
  });

  const weaponsRes = collectArrayRecords<WeaponDef>(
    sources.weapons,
    'weapons.json',
    errors,
    (obj, id) => {
      if (!isNonEmptyString(obj['itemId'])) {
        errors.push({ file: 'weapons.json', id, field: 'itemId', message: 'Expected non-empty itemId.' });
        return null;
      }
      if (!isInSet(obj['weaponType'], WEAPON_TYPES)) {
        errors.push({ file: 'weapons.json', id, field: 'weaponType', message: 'Invalid weaponType.' });
        return null;
      }
      if (!isFiniteNumber(obj['baseAtk']) || !isFiniteNumber(obj['socketSlots'])) {
        errors.push({ file: 'weapons.json', id, field: 'baseAtk', message: 'Expected numeric baseAtk and socketSlots.' });
        return null;
      }
      return obj as unknown as WeaponDef;
    },
  );

  const armorsRes = collectArrayRecords<ArmorDef>(
    sources.armors,
    'armors.json',
    errors,
    (obj, id) => {
      if (!isNonEmptyString(obj['itemId'])) {
        errors.push({ file: 'armors.json', id, field: 'itemId', message: 'Expected non-empty itemId.' });
        return null;
      }
      if (!isFiniteNumber(obj['baseDef']) || !isFiniteNumber(obj['bonusHp'])) {
        errors.push({ file: 'armors.json', id, field: 'baseDef', message: 'Expected numeric baseDef and bonusHp.' });
        return null;
      }
      return obj as unknown as ArmorDef;
    },
  );

  const skillsRes = collectArrayRecords<SkillDef>(
    sources.skills,
    'skills.json',
    errors,
    (obj, id) => {
      if (!isInSet(obj['classId'], CHARACTER_IDS)) {
        errors.push({ file: 'skills.json', id, field: 'classId', message: `Unknown classId "${String(obj['classId'])}".` });
        return null;
      }
      if (!isInSet(obj['element'], ELEMENTS)) {
        errors.push({ file: 'skills.json', id, field: 'element', message: `Unknown element "${String(obj['element'])}".` });
        return null;
      }
      if (!isFiniteNumber(obj['manaCost']) || !isFiniteNumber(obj['cooldownSec'])) {
        errors.push({ file: 'skills.json', id, field: 'manaCost', message: 'Expected numeric manaCost and cooldownSec.' });
        return null;
      }
      return obj as unknown as SkillDef;
    },
  );

  const classesRes = collectArrayRecords<ClassDef>(
    sources.classes,
    'classes.json',
    errors,
    (obj, id) => {
      if (!isInSet(id, CHARACTER_IDS)) {
        errors.push({ file: 'classes.json', id, field: 'id', message: `Invalid character id "${id}".` });
        return null;
      }
      if (!isInSet(obj['baseElement'], COMBAT_ELEMENTS)) {
        errors.push({ file: 'classes.json', id, field: 'baseElement', message: 'Invalid baseElement.' });
        return null;
      }
      if (!isInSet(obj['weaponType'], WEAPON_TYPES)) {
        errors.push({ file: 'classes.json', id, field: 'weaponType', message: 'Invalid weaponType.' });
        return null;
      }
      if (!isNonEmptyString(obj['startingWeaponId'])) {
        errors.push({ file: 'classes.json', id, field: 'startingWeaponId', message: 'Missing startingWeaponId.' });
        return null;
      }
      if (!Array.isArray(obj['skillIds']) || obj['skillIds'].length === 0) {
        errors.push({ file: 'classes.json', id, field: 'skillIds', message: 'Expected non-empty skillIds array.' });
        return null;
      }
      if (!isRecord(obj['baseStats'])) {
        errors.push({ file: 'classes.json', id, field: 'baseStats', message: 'Expected baseStats object.' });
        return null;
      }
      return obj as unknown as ClassDef;
    },
  );

  const lootTablesRes = collectArrayRecords<LootTableDef>(
    sources.lootTables,
    'loot-tables.json',
    errors,
    (obj, id) => {
      if (!Array.isArray(obj['entries'])) {
        errors.push({ file: 'loot-tables.json', id, field: 'entries', message: 'Expected entries array.' });
        return null;
      }
      return obj as unknown as LootTableDef;
    },
  );

  const enemiesRes = collectArrayRecords<EnemyDef>(
    sources.enemies,
    'enemies.json',
    errors,
    (obj, id) => {
      if (!isInSet(obj['element'], ELEMENTS)) {
        errors.push({ file: 'enemies.json', id, field: 'element', message: `Unknown element "${String(obj['element'])}".` });
        return null;
      }
      if (!isNonEmptyString(obj['lootTableId'])) {
        errors.push({ file: 'enemies.json', id, field: 'lootTableId', message: 'Missing lootTableId.' });
        return null;
      }
      if (!isFiniteNumber(obj['hp']) || obj['hp'] <= 0) {
        errors.push({ file: 'enemies.json', id, field: 'hp', message: 'Expected hp > 0.' });
        return null;
      }
      return obj as unknown as EnemyDef;
    },
  );

  const bossesRes = collectArrayRecords<BossDef>(
    sources.bosses,
    'bosses.json',
    errors,
    (obj, id) => {
      if (!isInSet(obj['element'], COMBAT_ELEMENTS)) {
        errors.push({ file: 'bosses.json', id, field: 'element', message: `Invalid boss element "${String(obj['element'])}".` });
        return null;
      }
      if (!Array.isArray(obj['phases']) || obj['phases'].length === 0) {
        errors.push({ file: 'bosses.json', id, field: 'phases', message: 'Expected non-empty phases array.' });
        return null;
      }
      if (!isNonEmptyString(obj['lootTableId'])) {
        errors.push({ file: 'bosses.json', id, field: 'lootTableId', message: 'Missing lootTableId.' });
        return null;
      }
      return obj as unknown as BossDef;
    },
  );

  const recipesRes = collectArrayRecords<RecipeDef>(
    sources.recipes,
    'recipes.json',
    errors,
    (obj, id) => {
      if (!Array.isArray(obj['inputs']) || obj['inputs'].length === 0) {
        errors.push({ file: 'recipes.json', id, field: 'inputs', message: 'Expected non-empty inputs array.' });
        return null;
      }
      if (!isRecord(obj['output']) || !isNonEmptyString(obj['output']['itemId'])) {
        errors.push({ file: 'recipes.json', id, field: 'output.itemId', message: 'Expected valid output.itemId.' });
        return null;
      }
      return obj as unknown as RecipeDef;
    },
  );

  const mapsRes = collectArrayRecords<MapDef>(sources.maps, 'maps.json', errors, (obj, id) => {
    if (!isInSet(id, MAP_IDS)) {
      errors.push({ file: 'maps.json', id, field: 'id', message: `Invalid map id "${id}".` });
      return null;
    }
    if (!Array.isArray(obj['portals'])) {
      errors.push({ file: 'maps.json', id, field: 'portals', message: 'Expected portals array.' });
      return null;
    }
    if (!Array.isArray(obj['enemyGroupIds'])) {
      errors.push({ file: 'maps.json', id, field: 'enemyGroupIds', message: 'Expected enemyGroupIds array.' });
      return null;
    }
    return obj as unknown as MapDef;
  });

  const dialoguesRes = collectArrayRecords<DialogueNodeDef>(
    sources.dialogues,
    'dialogues.json',
    errors,
    (obj, id) => {
      if (!isNonEmptyString(obj['speakerNpcId'])) {
        errors.push({ file: 'dialogues.json', id, field: 'speakerNpcId', message: 'Missing speakerNpcId.' });
        return null;
      }
      if (!isNonEmptyString(obj['text'])) {
        errors.push({ file: 'dialogues.json', id, field: 'text', message: 'Missing dialogue text.' });
        return null;
      }
      return obj as unknown as DialogueNodeDef;
    },
  );

  const npcsRes = collectArrayRecords<NpcDef>(sources.npcs, 'npcs.json', errors, (obj, id) => {
    if (!isNonEmptyString(obj['mapId'])) {
      errors.push({ file: 'npcs.json', id, field: 'mapId', message: 'Missing mapId.' });
      return null;
    }
    if (!isNonEmptyString(obj['dialogueId'])) {
      errors.push({ file: 'npcs.json', id, field: 'dialogueId', message: 'Missing dialogueId.' });
      return null;
    }
    return obj as unknown as NpcDef;
  });

  const questsRes = collectArrayRecords<QuestDef>(
    sources.quests,
    'quests.json',
    errors,
    (obj, id) => {
      if (!isNonEmptyString(obj['giverNpcId'])) {
        errors.push({ file: 'quests.json', id, field: 'giverNpcId', message: 'Missing giverNpcId.' });
        return null;
      }
      if (!Array.isArray(obj['prerequisites'])) {
        errors.push({ file: 'quests.json', id, field: 'prerequisites', message: 'Expected prerequisites array.' });
        return null;
      }
      if (!Array.isArray(obj['objectives']) || obj['objectives'].length === 0) {
        errors.push({ file: 'quests.json', id, field: 'objectives', message: 'Expected non-empty objectives array.' });
        return null;
      }
      return obj as unknown as QuestDef;
    },
  );

  if (!isRecord(sources.balance)) {
    errors.push({ file: 'balance.json', id: '<singleton>', field: '<root>', message: 'Expected JSON object.' });
  } else {
    if (!isFiniteNumber(sources.balance['tileSize']) || sources.balance['tileSize'] <= 0) {
      errors.push({ file: 'balance.json', id: '<singleton>', field: 'tileSize', message: 'Expected positive number.' });
    }
    if (!isFiniteNumber(sources.balance['fixedFps']) || sources.balance['fixedFps'] <= 0) {
      errors.push({ file: 'balance.json', id: '<singleton>', field: 'fixedFps', message: 'Expected positive number.' });
    }
  }

  // Cross-reference validation
  for (const cls of classesRes.list) {
    if (!weaponsRes.ids.has(cls.startingWeaponId)) {
      errors.push({
        file: 'classes.json',
        id: cls.id,
        field: 'startingWeaponId',
        message: `Referenced weapon "${cls.startingWeaponId}" not found in weapons.json.`,
      });
    }
    cls.skillIds.forEach((skillId, idx) => {
      if (!skillsRes.ids.has(skillId)) {
        errors.push({
          file: 'classes.json',
          id: cls.id,
          field: `skillIds[${idx}]`,
          message: `Referenced skill "${skillId}" not found in skills.json.`,
        });
      }
    });
  }

  for (const weapon of weaponsRes.list) {
    if (!itemsRes.ids.has(weapon.itemId)) {
      errors.push({
        file: 'weapons.json',
        id: weapon.id,
        field: 'itemId',
        message: `Referenced item "${weapon.itemId}" not found in items.json.`,
      });
    }
  }

  for (const armor of armorsRes.list) {
    if (!itemsRes.ids.has(armor.itemId)) {
      errors.push({
        file: 'armors.json',
        id: armor.id,
        field: 'itemId',
        message: `Referenced item "${armor.itemId}" not found in items.json.`,
      });
    }
  }

  for (const recipe of recipesRes.list) {
    recipe.inputs.forEach((input, idx) => {
      if (!itemsRes.ids.has(input.itemId)) {
        errors.push({
          file: 'recipes.json',
          id: recipe.id,
          field: `inputs[${idx}].itemId`,
          message: `Referenced item "${input.itemId}" not found in items.json.`,
        });
      }
    });
    if (!itemsRes.ids.has(recipe.output.itemId)) {
      errors.push({
        file: 'recipes.json',
        id: recipe.id,
        field: 'output.itemId',
        message: `Referenced output item "${recipe.output.itemId}" not found in items.json.`,
      });
    }
  }

  for (const table of lootTablesRes.list) {
    table.entries.forEach((entry, idx) => {
      if (!itemsRes.ids.has(entry.itemId)) {
        errors.push({
          file: 'loot-tables.json',
          id: table.id,
          field: `entries[${idx}].itemId`,
          message: `Referenced item "${entry.itemId}" not found in items.json.`,
        });
      }
    });
  }

  for (const enemy of enemiesRes.list) {
    if (!lootTablesRes.ids.has(enemy.lootTableId)) {
      errors.push({
        file: 'enemies.json',
        id: enemy.id,
        field: 'lootTableId',
        message: `Referenced loot table "${enemy.lootTableId}" not found in loot-tables.json.`,
      });
    }
  }

  for (const boss of bossesRes.list) {
    if (!lootTablesRes.ids.has(boss.lootTableId)) {
      errors.push({
        file: 'bosses.json',
        id: boss.id,
        field: 'lootTableId',
        message: `Referenced loot table "${boss.lootTableId}" not found in loot-tables.json.`,
      });
    }
    boss.phases.forEach((phase, pIdx) => {
      phase.summonEnemyIds?.forEach((enemyId, eIdx) => {
        if (!enemiesRes.ids.has(enemyId)) {
          errors.push({
            file: 'bosses.json',
            id: boss.id,
            field: `phases[${pIdx}].summonEnemyIds[${eIdx}]`,
            message: `Referenced enemy "${enemyId}" not found in enemies.json.`,
          });
        }
      });
    });
  }

  for (const map of mapsRes.list) {
    map.portals.forEach((portal, idx) => {
      if (!mapsRes.ids.has(portal.targetMapId)) {
        errors.push({
          file: 'maps.json',
          id: map.id,
          field: `portals[${idx}].targetMapId`,
          message: `Referenced destination map "${portal.targetMapId}" not found in maps.json.`,
        });
      }
    });
    map.enemyGroupIds.forEach((enemyId, idx) => {
      if (!enemiesRes.ids.has(enemyId)) {
        errors.push({
          file: 'maps.json',
          id: map.id,
          field: `enemyGroupIds[${idx}]`,
          message: `Referenced enemy "${enemyId}" not found in enemies.json.`,
        });
      }
    });
  }

  for (const npc of npcsRes.list) {
    if (!mapsRes.ids.has(npc.mapId)) {
      errors.push({
        file: 'npcs.json',
        id: npc.id,
        field: 'mapId',
        message: `Referenced map "${npc.mapId}" not found in maps.json.`,
      });
    }
    if (!dialoguesRes.ids.has(npc.dialogueId)) {
      errors.push({
        file: 'npcs.json',
        id: npc.id,
        field: 'dialogueId',
        message: `Referenced dialogue "${npc.dialogueId}" not found in dialogues.json.`,
      });
    }
  }

  for (const dlg of dialoguesRes.list) {
    if (!npcsRes.ids.has(dlg.speakerNpcId)) {
      errors.push({
        file: 'dialogues.json',
        id: dlg.id,
        field: 'speakerNpcId',
        message: `Referenced NPC "${dlg.speakerNpcId}" not found in npcs.json.`,
      });
    }
    if (dlg.nextNodeId !== null && !dialoguesRes.ids.has(dlg.nextNodeId)) {
      errors.push({
        file: 'dialogues.json',
        id: dlg.id,
        field: 'nextNodeId',
        message: `Referenced dialogue node "${dlg.nextNodeId}" not found in dialogues.json.`,
      });
    }
  }

  for (const quest of questsRes.list) {
    if (!npcsRes.ids.has(quest.giverNpcId)) {
      errors.push({
        file: 'quests.json',
        id: quest.id,
        field: 'giverNpcId',
        message: `Referenced giver NPC "${quest.giverNpcId}" not found in npcs.json.`,
      });
    }
    quest.prerequisites.forEach((prereqId, idx) => {
      if (!questsRes.ids.has(prereqId)) {
        errors.push({
          file: 'quests.json',
          id: quest.id,
          field: `prerequisites[${idx}]`,
          message: `Referenced prerequisite quest "${prereqId}" not found in quests.json.`,
        });
      }
    });
    quest.objectives.forEach((obj, idx) => {
      if (obj.type === 'talk' && !npcsRes.ids.has(obj.targetId)) {
        errors.push({
          file: 'quests.json',
          id: quest.id,
          field: `objectives[${idx}].targetId`,
          message: `Referenced NPC "${obj.targetId}" not found in npcs.json.`,
        });
      } else if (
        obj.type === 'kill' &&
        !enemiesRes.ids.has(obj.targetId) &&
        !bossesRes.ids.has(obj.targetId)
      ) {
        errors.push({
          file: 'quests.json',
          id: quest.id,
          field: `objectives[${idx}].targetId`,
          message: `Referenced enemy/boss "${obj.targetId}" not found in enemies.json or bosses.json.`,
        });
      } else if (obj.type === 'collect' && !itemsRes.ids.has(obj.targetId)) {
        errors.push({
          file: 'quests.json',
          id: quest.id,
          field: `objectives[${idx}].targetId`,
          message: `Referenced item "${obj.targetId}" not found in items.json.`,
        });
      } else if (obj.type === 'enter_map' && !mapsRes.ids.has(obj.targetId)) {
        errors.push({
          file: 'quests.json',
          id: quest.id,
          field: `objectives[${idx}].targetId`,
          message: `Referenced map "${obj.targetId}" not found in maps.json.`,
        });
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      elements: elementsRes.list,
      reactions: reactionsRes.list,
      classes: classesRes.list,
      skills: skillsRes.list,
      enemies: enemiesRes.list,
      bosses: bossesRes.list,
      items: itemsRes.list,
      weapons: weaponsRes.list,
      armors: armorsRes.list,
      recipes: recipesRes.list,
      lootTables: lootTablesRes.list,
      quests: questsRes.list,
      npcs: npcsRes.list,
      dialogues: dialoguesRes.list,
      maps: mapsRes.list,
      balance: sources.balance as BalanceConfig,
    },
  };
}
