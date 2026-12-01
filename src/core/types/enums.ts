export const ELEMENTS = ['fire', 'water', 'ice', 'lightning', 'wind', 'physical'] as const;
export type ElementType = (typeof ELEMENTS)[number];

export const COMBAT_ELEMENTS = ['fire', 'water', 'ice', 'lightning', 'wind'] as const;
export type CombatElementType = (typeof COMBAT_ELEMENTS)[number];

export const DIRECTIONS = ['up', 'down', 'left', 'right'] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const ENTITY_KINDS = ['player', 'enemy', 'boss', 'npc', 'projectile', 'aoe', 'loot'] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

export const ITEM_TYPES = [
  'weapon',
  'armor',
  'consumable',
  'material',
  'gem',
  'quest',
  'rune',
] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const ITEM_RARITIES = ['common', 'uncommon', 'rare', 'legendary', 'mythic'] as const;
export type ItemRarity = (typeof ITEM_RARITIES)[number];

export const WEAPON_TYPES = ['sword', 'bow', 'staff'] as const;
export type WeaponType = (typeof WEAPON_TYPES)[number];

export const CHARACTER_IDS = ['raito', 'yuui', 'zakor'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export const MAP_IDS = ['village', 'volcano_ch1', 'water_ch2', 'ice_forest_ch3'] as const;
export type MapId = (typeof MAP_IDS)[number];

export const QUEST_STATUSES = [
  'locked',
  'available',
  'active',
  'ready_to_turn_in',
  'completed',
] as const;
export type QuestStatus = (typeof QUEST_STATUSES)[number];

export const GAME_MODES = ['normal', 'endless'] as const;
export type GameMode = (typeof GAME_MODES)[number];

export const GAME_PHASES = [
  'main_menu',
  'character_select',
  'playing',
  'paused',
  'dialogue',
  'cutscene',
  'game_over',
  'ending',
] as const;
export type GamePhase = (typeof GAME_PHASES)[number];

export const STATUS_EFFECT_TYPES = [
  'burn',
  'slow',
  'freeze',
  'root',
  'res_down',
  'def_down',
  'def_up',
] as const;
export type StatusEffectType = (typeof STATUS_EFFECT_TYPES)[number];
