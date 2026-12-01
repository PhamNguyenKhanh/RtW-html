import { describe, expect, it } from 'vitest';
import { GAME_INFO } from '@/game-info';

describe('M1.1 project foundation smoke test', () => {
  it('resolves @/* path alias and exposes logical viewport constants', () => {
    expect(GAME_INFO.title).toBe('Recreate the World');
    expect(GAME_INFO.virtualWidth).toBe(960);
    expect(GAME_INFO.virtualHeight).toBe(540);
    expect(GAME_INFO.tileSize).toBe(48);
  });
});
