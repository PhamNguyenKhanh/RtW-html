export interface FixedStepContext {
  readonly unscaledDt: number;
  readonly scaledDt: number;
  readonly timeScale: number;
  readonly fixedStepIndex: number;
}

export interface RenderStepContext {
  readonly alpha: number;
  readonly rawDt: number;
  readonly paused: boolean;
  readonly timeScale: number;
}

export interface GameLoopCallbacks {
  readonly onUnscaledUpdate?: (rawDt: number) => void;
  readonly onFixedUpdate?: (ctx: FixedStepContext) => void;
  readonly onRender?: (ctx: RenderStepContext) => void;
}

export interface GameLoopOptions {
  readonly fixedTimestep?: number;
  readonly maxFrameDelta?: number;
  readonly maxSubSteps?: number;
  readonly timeScale?: number;
  readonly callbacks?: GameLoopCallbacks;
}

const DEFAULT_FIXED_TIMESTEP = 1 / 60;
const DEFAULT_MAX_FRAME_DELTA = 0.1;
const DEFAULT_MAX_SUB_STEPS = 5;

/**
 * Pure TypeScript fixed-timestep loop scheduler with accumulator,
 * spiral-of-death guard, pause/resume, and scaled/unscaled time separation.
 */
export class GameLoop {
  private readonly fixedTimestep: number;
  private readonly maxFrameDelta: number;
  private readonly maxSubSteps: number;
  private callbacks: GameLoopCallbacks;

  private accumulator = 0;
  private paused = false;
  private timeScale: number;

  constructor(options: GameLoopOptions = {}) {
    this.fixedTimestep =
      options.fixedTimestep && options.fixedTimestep > 0
        ? options.fixedTimestep
        : DEFAULT_FIXED_TIMESTEP;
    this.maxFrameDelta =
      options.maxFrameDelta && options.maxFrameDelta > 0
        ? options.maxFrameDelta
        : DEFAULT_MAX_FRAME_DELTA;
    this.maxSubSteps =
      options.maxSubSteps && options.maxSubSteps >= 1
        ? Math.floor(options.maxSubSteps)
        : DEFAULT_MAX_SUB_STEPS;
    this.timeScale = sanitizeTimeScale(options.timeScale ?? 1);
    this.callbacks = options.callbacks ?? {};
  }

  public setCallbacks(callbacks: GameLoopCallbacks): void {
    this.callbacks = callbacks;
  }

  public getFixedTimestep(): number {
    return this.fixedTimestep;
  }

  public getAccumulator(): number {
    return this.accumulator;
  }

  public resetAccumulator(): void {
    this.accumulator = 0;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public pause(): void {
    if (this.paused) {
      return;
    }
    this.paused = true;
    this.accumulator = 0;
  }

  public resume(): void {
    if (!this.paused) {
      return;
    }
    this.paused = false;
    this.accumulator = 0;
  }

  public getTimeScale(): number {
    return this.timeScale;
  }

  public setTimeScale(scale: number): void {
    this.timeScale = sanitizeTimeScale(scale);
  }

  /**
   * Advances the loop by rawDeltaSeconds (clamped to [0, maxFrameDelta]).
   * Returns the number of fixed gameplay steps executed in this tick.
   */
  public tick(rawDeltaSeconds: number): number {
    const rawDt = clampFrameDelta(rawDeltaSeconds, this.maxFrameDelta);

    // UI, menus, and unscaled timers always update regardless of pause or timeScale.
    this.callbacks.onUnscaledUpdate?.(rawDt);

    let stepsExecuted = 0;

    if (!this.paused) {
      this.accumulator += rawDt;

      // Float tolerance avoids missing a 1/60 step due to tiny IEEE-754 drift.
      const stepEpsilon = 1e-9;
      while (
        this.accumulator + stepEpsilon >= this.fixedTimestep &&
        stepsExecuted < this.maxSubSteps
      ) {
        const unscaledDt = this.fixedTimestep;
        const scaledDt = unscaledDt * this.timeScale;

        this.callbacks.onFixedUpdate?.({
          unscaledDt,
          scaledDt,
          timeScale: this.timeScale,
          fixedStepIndex: stepsExecuted,
        });

        this.accumulator = Math.max(0, this.accumulator - this.fixedTimestep);
        stepsExecuted += 1;
      }

      // Spiral-of-death guard: discard excess accumulated time if maxSubSteps was hit.
      if (stepsExecuted >= this.maxSubSteps && this.accumulator >= this.fixedTimestep) {
        this.accumulator = 0;
      }
    }

    const alpha = this.paused
      ? 0
      : Math.min(1, Math.max(0, this.accumulator / this.fixedTimestep));

    this.callbacks.onRender?.({
      alpha,
      rawDt,
      paused: this.paused,
      timeScale: this.timeScale,
    });

    return stepsExecuted;
  }
}

function clampFrameDelta(delta: number, maxDelta: number): number {
  if (!Number.isFinite(delta) || delta <= 0) {
    return 0;
  }
  return Math.min(delta, maxDelta);
}

function sanitizeTimeScale(scale: number): number {
  if (!Number.isFinite(scale) || scale < 0) {
    return 0;
  }
  return scale;
}
