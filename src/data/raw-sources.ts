import armors from '@/data/armors.json';
import balance from '@/data/balance.json';
import bosses from '@/data/bosses.json';
import classes from '@/data/classes.json';
import dialogues from '@/data/dialogues.json';
import elements from '@/data/elements.json';
import enemies from '@/data/enemies.json';
import items from '@/data/items.json';
import lootTables from '@/data/loot-tables.json';
import maps from '@/data/maps.json';
import npcs from '@/data/npcs.json';
import quests from '@/data/quests.json';
import reactions from '@/data/reactions.json';
import recipes from '@/data/recipes.json';
import skills from '@/data/skills.json';
import weapons from '@/data/weapons.json';
import type { RawGameDataSources } from '@/core/data';

export const DEFAULT_RAW_GAME_DATA: RawGameDataSources = {
  elements,
  reactions,
  classes,
  skills,
  enemies,
  bosses,
  items,
  weapons,
  armors,
  recipes,
  lootTables,
  quests,
  npcs,
  dialogues,
  maps,
  balance,
};
