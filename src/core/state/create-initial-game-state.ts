import type { CharacterId, GameMode, GamePhase, MapId, WeaponType } from '@/core/types/enums';
import type { CharacterStats } from '@/core/state/player';
import type { GameState, SaveGameData, SaveSlotId } from '@/core/state/game-state';
import { SAVE_SCHEMA_VERSION } from '@/core/state/game-state';

const DEFAULT_BAG_SLOTS = 36;
const DEFAULT_STARTING_LIVES = 3;
const DEFAULT_EXP_TO_NEXT = 100;

interface CharacterPreset {
  stats: CharacterStats;
  weaponType: WeaponType;
  startingWeaponId: string;
  skills: { q: string; e: string };
}

const CHARACTER_PRESETS: Record<CharacterId, CharacterPreset> = {
  raito: {
    stats: {
      maxHp: 200,
      maxMana: 100,
      atk: 15,
      attackSpeed: 1.65,
      def: 150,
      speed: 10,
      critRate: 0.1,
      critDamage: 1.5,
    },
    weaponType: 'sword',
    startingWeaponId: 'wpn_iron_sword',
    skills: { q: 'skill_ice_shard', e: 'skill_frost_wave' },
  },
  yuui: {
    stats: {
      maxHp: 120,
      maxMana: 120,
      atk: 20,
      attackSpeed: 1.5,
      def: 70,
      speed: 9,
      critRate: 0.05,
      critDamage: 1.5,
    },
    weaponType: 'bow',
    startingWeaponId: 'wpn_hunter_bow',
    skills: { q: 'skill_fireball', e: 'skill_flame_burst' },
  },
  zakor: {
    stats: {
      maxHp: 100,
      maxMana: 200,
      atk: 25,
      attackSpeed: 0.5,
      def: 60,
      speed: 8,
      critRate: 0.0,
      critDamage: 1.5,
    },
    weaponType: 'staff',
    startingWeaponId: 'wpn_academy_staff',
    skills: { q: 'skill_aqua_slasher', e: 'skill_whirlpool' },
  },
};

export interface InitialGameStateOptions {
  characterId?: CharacterId;
  mode?: GameMode;
  phase?: GamePhase;
  mapId?: MapId;
}

export function createInitialGameState(options: InitialGameStateOptions = {}): GameState {
  const characterId = options.characterId ?? 'raito';
  const mode = options.mode ?? 'normal';
  const phase = options.phase ?? 'playing';
  const mapId = options.mapId ?? 'village';
  const preset = CHARACTER_PRESETS[characterId];

  const baseStats: CharacterStats = { ...preset.stats };
  const derivedStats: CharacterStats = { ...preset.stats };

  return {
    player: {
      characterId,
      level: 1,
      exp: 0,
      expToNext: DEFAULT_EXP_TO_NEXT,
      hp: baseStats.maxHp,
      mana: baseStats.maxMana,
      position: { x: 0, y: 0 },
      direction: 'down',
      baseStats,
      derivedStats,
      elementalMastery: 0,
      elementalMark: null,
      statusEffects: [],
      lives: DEFAULT_STARTING_LIVES,
      maxLives: DEFAULT_STARTING_LIVES,
    },
    combat: {
      cooldowns: {},
      skillAttackBuff: null,
      dashIFrameRemainingSec: 0,
      bulletTimeRemainingSec: 0,
      perfectDodgeCritBonusPending: false,
      activeSkillSlots: { ...preset.skills },
    },
    inventory: {
      maxSlots: DEFAULT_BAG_SLOTS,
      bagSlots: Array.from({ length: DEFAULT_BAG_SLOTS }, () => null),
      questItems: {},
      runeStones: [],
      equipped: {
        weapon: {
          itemId: preset.startingWeaponId,
          weaponType: preset.weaponType,
          enhancementLevel: 0,
          socketGemId: null,
        },
        armor: null,
      },
      gold: 0,
    },
    quests: {
      entries: {},
      trackedQuestId: null,
    },
    world: {
      currentMapId: mapId,
      day: 1,
      dayElapsedRealSec: 0,
      unlockedMaps: ['village'],
      defeatedBossIds: [],
      activeBossEncounter: null,
      harvestNodes: {},
      npcStates: {},
      flags: {},
    },
    run: {
      mode,
      phase,
      deathCount: 0,
      remainingLives: DEFAULT_STARTING_LIVES,
      enemyHpMultiplier: 1,
      enemyAtkMultiplier: 1,
      endingTriggered: 'none',
    },
  };
}

export function createSaveGameData(params: {
  slotId: SaveSlotId;
  state: GameState;
  savedAtIso: string;
  playTimeSec: number;
}): SaveGameData {
  const { slotId, state, savedAtIso, playTimeSec } = params;

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    slotId,
    savedAtIso,
    playTimeSec,
    summary: {
      characterId: state.player.characterId,
      level: state.player.level,
      day: state.world.day,
      mapId: state.world.currentMapId,
      lives: state.player.lives,
      mode: state.run.mode,
    },
    state,
  };
}
