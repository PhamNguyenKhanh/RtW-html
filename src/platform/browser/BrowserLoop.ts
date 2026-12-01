import type { LoopPort, LoopTickHandler } from '@/app/types';

export class BrowserLoop implements LoopPort {
  private rafId: number | null = null;
  private running = false;
  private lastTimestampMs = 0;

  public isRunning(): boolean {
    return this.running;
  }

  public start(onTick: LoopTickHandler): void {
    if (this.running) {
      return;
    }

    this.running = true;
    this.lastTimestampMs = performance.now();

    const step = (timestampMs: number): void => {
      if (!this.running) {
        return;
      }

      const deltaSeconds = Math.min((timestampMs - this.lastTimestampMs) / 1000, 0.1);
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
  }
}
