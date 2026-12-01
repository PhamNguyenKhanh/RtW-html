import type { WeaponType } from '@/core/types/enums';

export interface InventorySlot {
  itemId: string;
  quantity: number;
  enhancementLevel?: number;
  socketGemId?: string | null;
}

export interface EquippedWeaponState {
  itemId: string;
  weaponType: WeaponType;
  enhancementLevel: number;
  socketGemId: string | null;
}

export interface EquippedArmorState {
  itemId: string;
  enhancementLevel: number;
}

export interface InventoryState {
  maxSlots: number;
  bagSlots: Array<InventorySlot | null>;
  questItems: Record<string, number>;
  runeStones: string[];
  equipped: {
    weapon: EquippedWeaponState | null;
    armor: EquippedArmorState | null;
  };
  gold: number;
}
