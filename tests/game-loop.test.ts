import { describe, expect, it, vi } from 'vitest';
import { GameLoop, type FixedStepContext, type RenderStepContext } from '@/engine/GameLoop';

describe('GameLoop', () => {
  it('accumulates sub-step deltas and runs fixed 1/60s updates deterministically', () => {
    const fixedSteps: FixedStepContext[] = [];
    const renders: RenderStepContext[] = [];

    const loop = new GameLoop({
      callbacks: {
        onFixedUpdate: (ctx) => fixedSteps.push(ctx),
        onRender: (ctx) => renders.push(ctx),
      },
    });

    const dt = 1 / 60;
    // Half a step -> 0 fixed updates, accumulator = 0.5 * dt, alpha ~ 0.5
    expect(loop.tick(dt * 0.5)).toBe(0);
    expect(fixedSteps).toHaveLength(0);
    expect(renders[0]?.alpha).toBeCloseTo(0.5, 5);

    // Another half step -> 1 fixed update
    expect(loop.tick(dt * 0.5)).toBe(1);
    expect(fixedSteps).toHaveLength(1);
    expect(fixedSteps[0]?.unscaledDt).toBeCloseTo(dt, 8);
    expect(fixedSteps[0]?.scaledDt).toBeCloseTo(dt, 8);

    // 2.25 steps -> 2 fixed updates, ~0.25 remainder
    expect(loop.tick(dt * 2.25)).toBe(2);
    expect(fixedSteps).toHaveLength(3);
    expect(renders[2]?.alpha).toBeCloseTo(0.25, 5);
  });

  it('clamps large frame deltas to maxFrameDelta and caps maxSubSteps to prevent spiral of death', () => {
    const fixedSteps: FixedStepContext[] = [];

    const loop = new GameLoop({
      fixedTimestep: 1 / 60,
      maxFrameDelta: 0.1,
      maxSubSteps: 5,
      callbacks: {
        onFixedUpdate: (ctx) => fixedSteps.push(ctx),
      },
    });

    // Huge 5-second spike (e.g. tab frozen) -> clamped to 0.1s (6 steps at 1/60), capped at 5
    const executed = loop.tick(5.0);
    expect(executed).toBe(5);
    expect(fixedSteps).toHaveLength(5);
    // Excess accumulator is discarded when maxSubSteps is reached
    expect(loop.getAccumulator()).toBe(0);
  });

  it('ignores negative, zero, or non-finite frame deltas', () => {
    const onUnscaledUpdate = vi.fn();
    const onFixedUpdate = vi.fn();

    const loop = new GameLoop({
      callbacks: { onUnscaledUpdate, onFixedUpdate },
    });

    expect(loop.tick(-0.5)).toBe(0);
    expect(loop.tick(Number.NaN)).toBe(0);
    expect(loop.tick(Number.POSITIVE_INFINITY)).toBe(0);
    expect(onFixedUpdate).not.toHaveBeenCalled();
    expect(onUnscaledUpdate).toHaveBeenCalledTimes(3);
    expect(onUnscaledUpdate).toHaveBeenLastCalledWith(0);
  });

  it('stops fixed gameplay updates while paused, but keeps unscaled UI updates and render running', () => {
    const unscaledDeltas: number[] = [];
    const fixedSteps: FixedStepContext[] = [];
    const renders: RenderStepContext[] = [];

    const loop = new GameLoop({
      callbacks: {
        onUnscaledUpdate: (dt) => unscaledDeltas.push(dt),
        onFixedUpdate: (ctx) => fixedSteps.push(ctx),
        onRender: (ctx) => renders.push(ctx),
      },
    });

    // Prime some fractional accumulator
    loop.tick(1 / 120);
    expect(loop.getAccumulator()).toBeGreaterThan(0);

    loop.pause();
    expect(loop.isPaused()).toBe(true);
    expect(loop.getAccumulator()).toBe(0);

    // Tick while paused: unscaled & render still run, fixedUpdate does not
    const stepsWhilePaused = loop.tick(1 / 30);
    expect(stepsWhilePaused).toBe(0);
    expect(fixedSteps).toHaveLength(0);
    expect(unscaledDeltas).toEqual([1 / 120, 1 / 30]);
    expect(renders[1]?.paused).toBe(true);
    expect(renders[1]?.alpha).toBe(0);

    // Resume resets accumulator cleanly
    loop.resume();
    expect(loop.isPaused()).toBe(false);
    expect(loop.getAccumulator()).toBe(0);
    expect(loop.tick(1 / 60)).toBe(1);
    expect(fixedSteps).toHaveLength(1);
  });

  it('separates scaledDt from unscaledDt for Bullet Time without affecting unscaled updates', () => {
    const unscaledDeltas: number[] = [];
    const fixedSteps: FixedStepContext[] = [];

    const loop = new GameLoop({
      timeScale: 0.25,
      callbacks: {
        onUnscaledUpdate: (dt) => unscaledDeltas.push(dt),
        onFixedUpdate: (ctx) => fixedSteps.push(ctx),
      },
    });

    const dt = 1 / 60;
    loop.tick(dt);

    expect(unscaledDeltas[0]).toBeCloseTo(dt, 8);
    expect(fixedSteps).toHaveLength(1);
    expect(fixedSteps[0]?.timeScale).toBe(0.25);
    expect(fixedSteps[0]?.unscaledDt).toBeCloseTo(dt, 8);
    expect(fixedSteps[0]?.scaledDt).toBeCloseTo(dt * 0.25, 8);

    // Changing timeScale to 1.0 restores normal speed
    loop.setTimeScale(1);
    loop.tick(dt);
    expect(fixedSteps[1]?.scaledDt).toBeCloseTo(dt, 8);
  });
});
