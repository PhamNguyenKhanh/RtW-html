import { describe, expect, it } from 'vitest';
import {
  DataValidationAggregateError,
  loadGameData,
  validateGameData,
  type RawGameDataSources,
} from '@/core/data';
import { DEFAULT_RAW_GAME_DATA } from '@/data/raw-sources';

function cloneSources(): RawGameDataSources {
  return JSON.parse(JSON.stringify(DEFAULT_RAW_GAME_DATA)) as RawGameDataSources;
}

describe('DataRegistry & Game Data Validation (M1.4)', () => {
  it('validates all 16 real JSON data files with zero errors', () => {
    const result = validateGameData(DEFAULT_RAW_GAME_DATA);
    expect(result.ok).toBe(true);

    const loaded = loadGameData({ sources: DEFAULT_RAW_GAME_DATA, isDev: false });
    expect(loaded.usedFallback).toBe(false);
    expect(loaded.errors).toHaveLength(0);
    expect(loaded.registry.classes.size).toBe(3);
    expect(loaded.registry.skills.size).toBe(6);
    expect(loaded.registry.reactions.size).toBe(10);
    expect(loaded.registry.enemies.size).toBe(13);
    expect(loaded.registry.bosses.size).toBe(3);
    expect(loaded.registry.npcs.size).toBe(4);
    expect(loaded.registry.maps.size).toBe(4);
  });

  it('detects duplicate IDs with file, id, and field', () => {
    const sources = cloneSources();
    const items = sources.items as Array<Record<string, unknown>>;
    const firstItem = items[0];
    if (!firstItem) {
      throw new Error('Expected at least one item');
    }
    items.push({ ...firstItem });

    const result = validateGameData(sources);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toContainEqual(
        expect.objectContaining({
          file: 'items.json',
          id: firstItem['id'],
          field: 'id',
        }),
      );
    }
  });

  it('detects recipe referencing non-existent item', () => {
    const sources = cloneSources();
    const recipes = sources.recipes as Array<{
      id: string;
      inputs: Array<{ itemId: string; quantity: number }>;
    }>;
    const firstRecipe = recipes[0];
    if (!firstRecipe || !firstRecipe.inputs[0]) {
      throw new Error('Expected at least one recipe with input');
    }
    firstRecipe.inputs[0].itemId = 'non_existent_herb';

    const result = validateGameData(sources);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toContainEqual(
        expect.objectContaining({
          file: 'recipes.json',
          id: firstRecipe.id,
          field: 'inputs[0].itemId',
        }),
      );
    }
  });

  it('detects quest referencing non-existent prerequisite', () => {
    const sources = cloneSources();
    const quests = sources.quests as Array<{ id: string; prerequisites: string[] }>;
    const firstQuest = quests[0];
    if (!firstQuest) {
      throw new Error('Expected at least one quest');
    }
    firstQuest.prerequisites = ['missing_prereq_quest'];

    const result = validateGameData(sources);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toContainEqual(
        expect.objectContaining({
          file: 'quests.json',
          id: firstQuest.id,
          field: 'prerequisites[0]',
        }),
      );
    }
  });

  it('detects map portal referencing non-existent destination map', () => {
    const sources = cloneSources();
    const maps = sources.maps as Array<{
      id: string;
      portals: Array<{ targetMapId: string }>;
    }>;
    const firstMap = maps[0];
    if (!firstMap || !firstMap.portals[0]) {
      throw new Error('Expected at least one map with portal');
    }
    firstMap.portals[0].targetMapId = 'unknown_map';

    const result = validateGameData(sources);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toContainEqual(
        expect.objectContaining({
          file: 'maps.json',
          id: firstMap.id,
          field: 'portals[0].targetMapId',
        }),
      );
    }
  });

  it('throws in production and falls back only in development', () => {
    const sources = cloneSources();
    sources.balance = { tileSize: -1, fixedFps: 60 };

    expect(() => loadGameData({ sources, isDev: false })).toThrow(DataValidationAggregateError);

    const devResult = loadGameData({ sources, isDev: true });
    expect(devResult.usedFallback).toBe(true);
    expect(devResult.errors.length).toBeGreaterThan(0);
    expect(devResult.errors[0]).toMatchObject({
      file: 'balance.json',
      field: 'tileSize',
    });
  });
});
