import type { LoopPort, LoopTickHandler } from '@/app/types';

export interface BrowserLoopOptions {
  readonly maxFrameDelta?: number;
  readonly onVisibilityResume?: () => void;
}

export class BrowserLoop implements LoopPort {
  private readonly maxFrameDelta: number;
  private readonly onVisibilityResume?: () => void;

  private rafId: number | null = null;
  private running = false;
  private lastTimestampMs = 0;
  private removeVisibilityListener: (() => void) | null = null;

  constructor(options: BrowserLoopOptions = {}) {
    this.maxFrameDelta =
      options.maxFrameDelta && options.maxFrameDelta > 0 ? options.maxFrameDelta : 0.1;
    this.onVisibilityResume = options.onVisibilityResume;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public start(onTick: LoopTickHandler): void {
    if (this.running) {
      return;
    }

    this.running = true;
    this.lastTimestampMs = performance.now();
    this.attachVisibilityListener();

    const step = (timestampMs: number): void => {
      if (!this.running) {
        return;
      }

      const rawDelta = (timestampMs - this.lastTimestampMs) / 1000;
      const deltaSeconds =
        Number.isFinite(rawDelta) && rawDelta > 0 ? Math.min(rawDelta, this.maxFrameDelta) : 0;
      this.lastTimestampMs = timestampMs;

      onTick(deltaSeconds);

      if (this.running) {
        this.rafId = requestAnimationFrame(step);
      }
    };

    this.rafId = requestAnimationFrame(step);
  }

  public stop(): void {
    if (!this.running) {
      return;
    }

    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.detachVisibilityListener();
  }

  private attachVisibilityListener(): void {
    if (typeof document === 'undefined' || this.removeVisibilityListener) {
      return;
    }

    const handleVisibilityChange = (): void => {
      if (!this.running) {
        return;
      }
      if (document.visibilityState === 'visible') {
        this.lastTimestampMs = performance.now();
        this.onVisibilityResume?.();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    this.removeVisibilityListener = () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }

  private detachVisibilityListener(): void {
    if (this.removeVisibilityListener) {
      this.removeVisibilityListener();
      this.removeVisibilityListener = null;
    }
  }
}
