import { describe, expect, it, vi } from 'vitest';
import {
  PLAYER_SPRITE_CONFIGS,
  SpriteAnimator,
  type SpriteSheetConfig,
} from '@/engine/SpriteAnimator';

const ACTOR3_SIZE = () => ({ width: 576, height: 384 });

describe('SpriteAnimator', () => {
  it('computes exact 48x48 RPG Maker 12x8 frames for Raito, Yuui, and Zakor', () => {
    const raito = new SpriteAnimator(PLAYER_SPRITE_CONFIGS.raito, 'idle', 'down');
    expect(raito.getFrameRect(ACTOR3_SIZE)).toEqual({
      assetId: 'player_actor3',
      sx: 48, // (0*3 + 1) * 48
      sy: 0, // (0*4 + 0) * 48
      sw: 48,
      sh: 48,
      anchorX: 0.5,
      anchorY: 1,
      flipX: false,
    });

    const yuui = new SpriteAnimator(PLAYER_SPRITE_CONFIGS.yuui, 'idle', 'right');
    expect(yuui.getFrameRect(ACTOR3_SIZE)).toMatchObject({
      sx: (2 * 3 + 1) * 48,
      sy: (0 * 4 + 2) * 48, // right = row 2
      sw: 48,
      sh: 48,
    });

    const zakor = new SpriteAnimator(PLAYER_SPRITE_CONFIGS.zakor, 'idle', 'up');
    expect(zakor.getFrameRect(ACTOR3_SIZE)).toMatchObject({
      sx: (3 * 3 + 1) * 48,
      sy: (1 * 4 + 3) * 48, // slotRow 1 -> base row 4, up = +3
      sw: 48,
      sh: 48,
    });
  });

  it('cycles walk [0, 1, 2, 1] and preserves phase when changing direction', () => {
    const animator = new SpriteAnimator(PLAYER_SPRITE_CONFIGS.raito, 'walk', 'down');
    // walkFps = 8 -> 0.125s per frame
    expect(animator.getFrameRect(ACTOR3_SIZE).sx).toBe(0);

    animator.update(0.125); // frame index 1 -> col 1
    expect(animator.getFrameRect(ACTOR3_SIZE).sx).toBe(48);

    animator.update(0.125); // frame index 2 -> col 2
    expect(animator.getFrameRect(ACTOR3_SIZE).sx).toBe(96);

    // Calling play('walk', 'left') while already walking preserves frame index 2
    animator.play('walk', 'left');
    const leftRect = animator.getFrameRect(ACTOR3_SIZE);
    expect(leftRect.sx).toBe(96);
    expect(leftRect.sy).toBe(48); // left = row 1

    animator.update(0.125); // frame index 3 -> col 1
    expect(animator.getFrameRect(ACTOR3_SIZE).sx).toBe(48);
  });

  it('supports custom non-12x8 layouts and non-looping one-shot animations', () => {
    const bossConfig: SpriteSheetConfig = {
      assetId: 'boss_malakor',
      grid: { columns: 4, rows: 2 },
      anchorX: 0.5,
      anchorY: 0.5,
      animations: {
        idle: { frames: [0, 1], fps: 4, loop: true, directional: false },
        attack: { frames: [4, 5, 6, 7], fps: 10, loop: false, directional: false },
      },
    };

    const getBossSize = () => ({ width: 256, height: 128 }); // 64x64 frames
    const animator = new SpriteAnimator(bossConfig, 'idle');
    expect(animator.getFrameRect(getBossSize)).toMatchObject({
      sx: 0,
      sy: 0,
      sw: 64,
      sh: 64,
      anchorX: 0.5,
      anchorY: 0.5,
    });

    const onComplete = vi.fn();
    animator.play('attack', undefined, { onComplete });
    expect(animator.isFinished()).toBe(false);
    expect(animator.getFrameRect(getBossSize)).toMatchObject({ sx: 0, sy: 64 });

    animator.update(0.15); // step 1 -> frame 5
    expect(animator.getFrameRect(getBossSize)).toMatchObject({ sx: 64, sy: 64 });

    animator.update(0.3); // past end -> holds last frame (7) and completes
    expect(animator.isFinished()).toBe(true);
    expect(animator.getFrameRect(getBossSize)).toMatchObject({ sx: 192, sy: 64 });
    expect(onComplete).toHaveBeenCalledWith('attack');
  });

  it('supports per-clip assetId and grid overrides for separate idle/attack sheets', () => {
    const config: SpriteSheetConfig = {
      assetId: 'player_actor3',
      grid: { columns: 12, rows: 8 },
      animations: {
        walk: { frames: [0, 1, 2, 1], fps: 8, loop: true, directional: true },
        idle: {
          assetId: 'raito_idle_sheet',
          grid: { columns: 4, rows: 1 },
          frames: [0, 1, 2, 3],
          fps: 6,
          loop: true,
          directional: false,
        },
      },
    };

    const animator = new SpriteAnimator(config, 'idle');
    animator.update(0.2); // index 1
    const rect = animator.getFrameRect((id) =>
      id === 'raito_idle_sheet' ? { width: 256, height: 64 } : { width: 576, height: 384 },
    );

    expect(rect.assetId).toBe('raito_idle_sheet');
    expect(rect.sx).toBe(64);
    expect(rect.sy).toBe(0);
    expect(rect.sw).toBe(64);
    expect(rect.sh).toBe(64);
  });
});
