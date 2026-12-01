import { snapPixel } from '@/engine/CanvasRenderer';
import { GAME_INFO } from '@/game-info';

export interface CameraBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface CameraOptions {
  readonly viewportWidth?: number;
  readonly viewportHeight?: number;
  readonly mapWidth?: number;
  readonly mapHeight?: number;
  readonly random?: () => number;
}

/**
 * 2D pixel-snapped Camera with instant target follow, map-boundary clamping,
 * world<->screen coordinate transforms, and decaying screen shake.
 * Contains no movement or combat logic.
 */
export class Camera {
  private viewportWidth: number;
  private viewportHeight: number;
  private mapWidth: number;
  private mapHeight: number;
  private readonly random: () => number;

  private x = 0;
  private y = 0;

  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeElapsed = 0;
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;

  constructor(options: CameraOptions = {}) {
    this.viewportWidth = Math.max(1, options.viewportWidth ?? GAME_INFO.virtualWidth);
    this.viewportHeight = Math.max(1, options.viewportHeight ?? GAME_INFO.virtualHeight);
    this.mapWidth = Math.max(1, options.mapWidth ?? this.viewportWidth);
    this.mapHeight = Math.max(1, options.mapHeight ?? this.viewportHeight);
    this.random = options.random ?? Math.random;

    this.clampToBounds();
  }

  public setViewportSize(width: number, height: number): void {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
    this.clampToBounds();
  }

  public setMapBounds(width: number, height: number): void {
    this.mapWidth = Math.max(1, width);
    this.mapHeight = Math.max(1, height);
    this.clampToBounds();
  }

  public getPosition(): { readonly x: number; readonly y: number } {
    return { x: this.x, y: this.y };
  }

  public getShakeOffset(): { readonly x: number; readonly y: number } {
    return { x: this.shakeOffsetX, y: this.shakeOffsetY };
  }

  /**
   * Centers the camera on (targetX, targetY) in world coordinates
   * and clamps it within the current map bounds.
   */
  public follow(targetX: number, targetY: number): void {
    this.x = targetX - this.viewportWidth / 2;
    this.y = targetY - this.viewportHeight / 2;
    this.clampToBounds();
  }

  public shake(intensity: number, durationSeconds: number): void {
    if (!Number.isFinite(intensity) || !Number.isFinite(durationSeconds)) {
      return;
    }
    if (intensity <= 0 || durationSeconds <= 0) {
      return;
    }

    const currentRemainingRatio =
      this.shakeDuration > 0 ? Math.max(0, 1 - this.shakeElapsed / this.shakeDuration) : 0;
    const currentEffectiveIntensity = this.shakeIntensity * currentRemainingRatio;

    if (intensity >= currentEffectiveIntensity) {
      this.shakeIntensity = intensity;
      this.shakeDuration = durationSeconds;
      this.shakeElapsed = 0;
    }
  }

  public update(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      return;
    }

    if (this.shakeDuration <= 0 || this.shakeElapsed >= this.shakeDuration) {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.shakeDuration = 0;
      this.shakeIntensity = 0;
      return;
    }

    this.shakeElapsed += deltaSeconds;
    const remaining = Math.max(0, 1 - this.shakeElapsed / this.shakeDuration);
    if (remaining <= 0) {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.shakeDuration = 0;
      this.shakeIntensity = 0;
      return;
    }

    const currentAmp = this.shakeIntensity * remaining;
    this.shakeOffsetX = snapPixel((this.random() * 2 - 1) * currentAmp);
    this.shakeOffsetY = snapPixel((this.random() * 2 - 1) * currentAmp);
  }

  public worldToScreen(worldX: number, worldY: number): { readonly x: number; readonly y: number } {
    return {
      x: snapPixel(worldX - this.x + this.shakeOffsetX),
      y: snapPixel(worldY - this.y + this.shakeOffsetY),
    };
  }

  public screenToWorld(screenX: number, screenY: number): { readonly x: number; readonly y: number } {
    return {
      x: screenX + this.x - this.shakeOffsetX,
      y: screenY + this.y - this.shakeOffsetY,
    };
  }

  public getVisibleWorldBounds(): CameraBounds {
    const left = this.x - this.shakeOffsetX;
    const top = this.y - this.shakeOffsetY;
    return {
      left,
      top,
      right: left + this.viewportWidth,
      bottom: top + this.viewportHeight,
    };
  }

  private clampToBounds(): void {
    if (this.mapWidth <= this.viewportWidth) {
      this.x = (this.mapWidth - this.viewportWidth) / 2;
    } else {
      this.x = Math.min(Math.max(0, this.x), this.mapWidth - this.viewportWidth);
    }

    if (this.mapHeight <= this.viewportHeight) {
      this.y = (this.mapHeight - this.viewportHeight) / 2;
    } else {
      this.y = Math.min(Math.max(0, this.y), this.mapHeight - this.viewportHeight);
    }
  }
}
