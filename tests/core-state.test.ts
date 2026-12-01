import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  createSaveGameData,
  SAVE_SCHEMA_VERSION,
} from '@/core/state';
import {
  CHARACTER_IDS,
  ELEMENTS,
  GAME_MODES,
  GAME_PHASES,
  ITEM_TYPES,
  MAP_IDS,
  QUEST_STATUSES,
} from '@/core/types';

describe('Core types and enums', () => {
  it('exposes locked CORE domain constants', () => {
    expect(ELEMENTS).toEqual(['fire', 'water', 'ice', 'lightning', 'wind', 'physical']);
    expect(CHARACTER_IDS).toEqual(['raito', 'yuui', 'zakor']);
    expect(MAP_IDS).toEqual(['village', 'volcano_ch1', 'water_ch2', 'ice_forest_ch3']);
    expect(QUEST_STATUSES).toEqual([
      'locked',
      'available',
      'active',
      'ready_to_turn_in',
      'completed',
    ]);
    expect(GAME_MODES).toEqual(['normal', 'endless']);
    expect(GAME_PHASES).toContain('playing');
    expect(ITEM_TYPES).toContain('rune');
  });
});

describe('createInitialGameState', () => {
  it('initializes default Raito state with 3 lives, 36 bag slots, and Day 1 in village', () => {
    const state = createInitialGameState();

    expect(state.player.characterId).toBe('raito');
    expect(state.player.level).toBe(1);
    expect(state.player.hp).toBe(200);
    expect(state.player.mana).toBe(100);
    expect(state.player.lives).toBe(3);
    expect(state.player.baseStats.atk).toBe(15);
    expect(state.player.baseStats.def).toBe(150);

    expect(state.combat.activeSkillSlots).toEqual({
      q: 'skill_ice_shard',
      e: 'skill_frost_wave',
    });

    expect(state.inventory.maxSlots).toBe(36);
    expect(state.inventory.bagSlots).toHaveLength(36);
    expect(state.inventory.bagSlots.every((slot) => slot === null)).toBe(true);
    expect(state.inventory.equipped.weapon?.itemId).toBe('wpn_iron_sword');
    expect(state.inventory.equipped.weapon?.weaponType).toBe('sword');

    expect(state.world.currentMapId).toBe('village');
    expect(state.world.day).toBe(1);
    expect(state.world.unlockedMaps).toEqual(['village']);
    expect(state.run.mode).toBe('normal');
    expect(state.run.remainingLives).toBe(3);
  });

  it('supports initializing Yuui and Zakor with their respective base stats and weapons', () => {
    const yuui = createInitialGameState({ characterId: 'yuui' });
    expect(yuui.player.hp).toBe(120);
    expect(yuui.player.mana).toBe(120);
    expect(yuui.inventory.equipped.weapon?.weaponType).toBe('bow');
    expect(yuui.combat.activeSkillSlots).toEqual({
      q: 'skill_fireball',
      e: 'skill_flame_burst',
    });

    const zakor = createInitialGameState({ characterId: 'zakor' });
    expect(zakor.player.hp).toBe(100);
    expect(zakor.player.mana).toBe(200);
    expect(zakor.inventory.equipped.weapon?.weaponType).toBe('staff');
    expect(zakor.combat.activeSkillSlots).toEqual({
      q: 'skill_aqua_slasher',
      e: 'skill_whirlpool',
    });
  });

  it('produces independent, JSON-serializable state objects', () => {
    const first = createInitialGameState();
    const second = createInitialGameState();

    first.inventory.bagSlots[0] = { itemId: 'slime_essence', quantity: 2 };
    first.world.flags['met_khuong_lao'] = true;

    expect(second.inventory.bagSlots[0]).toBeNull();
    expect(second.world.flags['met_khuong_lao']).toBeUndefined();

    const roundTripped = JSON.parse(JSON.stringify(first)) as typeof first;
    expect(roundTripped).toEqual(first);
  });

  it('creates SaveGameData with schemaVersion and summary', () => {
    const state = createInitialGameState({ characterId: 'yuui', mode: 'normal' });
    const save = createSaveGameData({
      slotId: 1,
      state,
      savedAtIso: '2026-12-01T14:20:00.000Z',
      playTimeSec: 125,
    });

    expect(save.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(save.slotId).toBe(1);
    expect(save.summary).toEqual({
      characterId: 'yuui',
      level: 1,
      day: 1,
      mapId: 'village',
      lives: 3,
      mode: 'normal',
    });
    expect(JSON.parse(JSON.stringify(save))).toEqual(save);
  });
});
