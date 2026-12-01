import type { Direction } from '@/core/types';
import type { AssetRegistry } from '@/engine/AssetRegistry';
import { Camera } from '@/engine/Camera';
import type { RenderContext } from '@/engine/CanvasRenderer';
import type { InputManager } from '@/engine/InputManager';
import {
  PLAYER_SPRITE_CONFIGS,
  SpriteAnimator,
  drawSpriteFrame,
  getCanvasImageDimensions,
} from '@/engine/SpriteAnimator';
import { GAME_INFO } from '@/game-info';

export interface M2TestSceneOptions {
  readonly assetRegistry: AssetRegistry;
  readonly inputManager: InputManager;
  readonly mapWidth?: number;
  readonly mapHeight?: number;
  readonly moveSpeed?: number;
}

/**
 * Playable Milestone 2 test scene:
 * 8-directional Player movement (Raito), Idle/Walk animation,
 * and instant Camera follow + boundary clamping on a 1440x960 test map.
 */
export class M2TestScene {
  private readonly assetRegistry: AssetRegistry;
  private readonly inputManager: InputManager;
  private readonly camera: Camera;
  private readonly animator: SpriteAnimator;
  private readonly mapWidth: number;
  private readonly mapHeight: number;
  private readonly moveSpeed: number;

  private playerX: number;
  private playerY: number;
  private direction: Direction = 'down';

  constructor(options: M2TestSceneOptions) {
    this.assetRegistry = options.assetRegistry;
    this.inputManager = options.inputManager;
    this.mapWidth = options.mapWidth ?? GAME_INFO.tileSize * 30; // 1440px
    this.mapHeight = options.mapHeight ?? GAME_INFO.tileSize * 20; // 960px
    this.moveSpeed = options.moveSpeed ?? 240;

    this.playerX = Math.floor(this.mapWidth / 2);
    this.playerY = Math.floor(this.mapHeight / 2);

    this.camera = new Camera({
      viewportWidth: GAME_INFO.virtualWidth,
      viewportHeight: GAME_INFO.virtualHeight,
      mapWidth: this.mapWidth,
      mapHeight: this.mapHeight,
    });
    this.camera.follow(this.playerX, this.playerY);

    this.animator = new SpriteAnimator(PLAYER_SPRITE_CONFIGS.raito, 'idle', 'down');
  }

  public update(deltaSeconds: number): void {
    const move = this.inputManager.getMovementVector();
    const isMoving = move.x !== 0 || move.y !== 0;

    if (isMoving) {
      this.playerX = clamp(
        this.playerX + move.x * this.moveSpeed * deltaSeconds,
        24,
        this.mapWidth - 24,
      );
      this.playerY = clamp(
        this.playerY + move.y * this.moveSpeed * deltaSeconds,
        48,
        this.mapHeight - 8,
      );

      if (Math.abs(move.x) > Math.abs(move.y)) {
        this.direction = move.x < 0 ? 'left' : 'right';
      } else if (move.y !== 0) {
        this.direction = move.y < 0 ? 'up' : 'down';
      }

      this.animator.play('walk', this.direction);
    } else {
      this.animator.play('idle', this.direction);
    }

    if (this.inputManager.consumeAction('dash')) {
      this.camera.shake(6, 0.22);
    }

    this.animator.update(deltaSeconds);
    this.camera.follow(this.playerX, this.playerY);
    this.camera.update(deltaSeconds);
  }

  public renderWorld({ ctx }: RenderContext): void {
    const tileSize = GAME_INFO.tileSize;
    const bounds = this.camera.getVisibleWorldBounds();

    const startCol = Math.max(0, Math.floor(bounds.left / tileSize));
    const endCol = Math.min(Math.ceil(this.mapWidth / tileSize) - 1, Math.floor(bounds.right / tileSize));
    const startRow = Math.max(0, Math.floor(bounds.top / tileSize));
    const endRow = Math.min(Math.ceil(this.mapHeight / tileSize) - 1, Math.floor(bounds.bottom / tileSize));

    for (let row = startRow; row <= endRow; row += 1) {
      for (let col = startCol; col <= endCol; col += 1) {
        const screen = this.camera.worldToScreen(col * tileSize, row * tileSize);
        const isEven = (row + col) % 2 === 0;
        ctx.fillStyle = isEven ? '#16202e' : '#1b2738';
        ctx.fillRect(screen.x, screen.y, tileSize, tileSize);
      }
    }

    // Map border in world space
    const topLeft = this.camera.worldToScreen(0, 0);
    ctx.strokeStyle = '#48b89f';
    ctx.lineWidth = 2;
    ctx.strokeRect(topLeft.x + 1, topLeft.y + 1, this.mapWidth - 2, this.mapHeight - 2);

    // Player shadow
    const playerScreen = this.camera.worldToScreen(this.playerX, this.playerY);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(playerScreen.x - 14, playerScreen.y - 6, 28, 8);

    // Player sprite
    const frame = this.animator.getFrameRect((assetId) =>
      getCanvasImageDimensions(this.assetRegistry.requireImage(assetId)),
    );
    drawSpriteFrame(ctx, this.assetRegistry, frame, playerScreen.x, playerScreen.y);
  }

  public getPlayerPosition(): { readonly x: number; readonly y: number } {
    return { x: this.playerX, y: this.playerY };
  }

  public getCameraPosition(): { readonly x: number; readonly y: number } {
    return this.camera.getPosition();
  }

  public getAnimationState(): { readonly animation: string; readonly direction: Direction } {
    return {
      animation: this.animator.getCurrentAnimation(),
      direction: this.direction,
    };
  }

  public getDebugSummary(): string {
    const cam = this.camera.getPosition();
    return `Player(${Math.round(this.playerX)}, ${Math.round(this.playerY)}) Cam(${Math.round(cam.x)}, ${Math.round(cam.y)}) [${this.animator.getCurrentAnimation()}:${this.direction}]`;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
