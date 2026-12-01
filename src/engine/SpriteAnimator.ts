import type { CharacterId, Direction } from '@/core/types';
import type { AssetRegistry } from '@/engine/AssetRegistry';
import { snapPixel } from '@/engine/CanvasRenderer';

export interface SpriteGridSpec {
  readonly columns?: number;
  readonly rows?: number;
  readonly frameWidth?: number;
  readonly frameHeight?: number;
}

export type SpriteFrameCoord =
  | number
  | {
      readonly col: number;
      readonly row: number;
    };

export interface SpriteAnimationClip {
  readonly frames: readonly SpriteFrameCoord[];
  readonly fps: number;
  readonly loop?: boolean;
  readonly directional?: boolean;
  readonly flipX?: boolean;
  readonly assetId?: string;
  readonly grid?: SpriteGridSpec;
  readonly originCol?: number;
  readonly originRow?: number;
  readonly directionRows?: Partial<Record<Direction, number>>;
}

export interface SpriteSheetConfig {
  readonly assetId: string;
  readonly grid: SpriteGridSpec;
  readonly originCol?: number;
  readonly originRow?: number;
  readonly anchorX?: number;
  readonly anchorY?: number;
  readonly directionRows?: Partial<Record<Direction, number>>;
  readonly animations: Readonly<Record<string, SpriteAnimationClip>>;
}

export interface SpriteFrameRect {
  readonly assetId: string;
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly flipX: boolean;
}

export interface ImageDimensions {
  readonly width: number;
  readonly height: number;
}

export const RPG_MAKER_DIRECTION_ROWS: Readonly<Record<Direction, number>> = {
  down: 0,
  left: 1,
  right: 2,
  up: 3,
};

export interface RpgMakerCharacterSheetOptions {
  readonly assetId: string;
  readonly slotCol: number;
  readonly slotRow: number;
  readonly walkFps?: number;
  readonly anchorX?: number;
  readonly anchorY?: number;
  readonly extraAnimations?: Readonly<Record<string, SpriteAnimationClip>>;
}

/**
 * Creates a SpriteSheetConfig for a standard RPG Maker 12x8 character sheet
 * (4x2 character slots, each 3x4 frames; frame size = image / 12 x image / 8).
 */
export function createRpgMakerCharacterSheetConfig(
  options: RpgMakerCharacterSheetOptions,
): SpriteSheetConfig {
  return {
    assetId: options.assetId,
    grid: { columns: 12, rows: 8 },
    originCol: options.slotCol * 3,
    originRow: options.slotRow * 4,
    anchorX: options.anchorX ?? 0.5,
    anchorY: options.anchorY ?? 1,
    directionRows: RPG_MAKER_DIRECTION_ROWS,
    animations: {
      idle: {
        frames: [1],
        fps: 1,
        loop: true,
        directional: true,
      },
      walk: {
        frames: [0, 1, 2, 1],
        fps: options.walkFps ?? 8,
        loop: true,
        directional: true,
      },
      ...options.extraAnimations,
    },
  };
}

export const PLAYER_SPRITE_CONFIGS: Readonly<Record<CharacterId, SpriteSheetConfig>> = {
  raito: createRpgMakerCharacterSheetConfig({
    assetId: 'player_actor3',
    slotCol: 0,
    slotRow: 0,
  }),
  yuui: createRpgMakerCharacterSheetConfig({
    assetId: 'player_actor3',
    slotCol: 2,
    slotRow: 0,
  }),
  zakor: createRpgMakerCharacterSheetConfig({
    assetId: 'player_actor3',
    slotCol: 3,
    slotRow: 1,
  }),
};

/**
 * General-purpose sprite animation state machine driven by SpriteSheetConfig.
 * Supports 12x8 RPG Maker sheets, custom grids, directional/non-directional clips,
 * per-clip asset overrides, and non-looping one-shot animations.
 */
export class SpriteAnimator {
  private readonly config: SpriteSheetConfig;
  private currentAnimation: string;
  private direction: Direction;
  private elapsedSeconds = 0;
  private currentFrameIndex = 0;
  private finished = false;
  private onComplete?: (animationName: string) => void;

  constructor(
    config: SpriteSheetConfig,
    initialAnimation?: string,
    initialDirection: Direction = 'down',
  ) {
    this.config = config;
    const firstClip = initialAnimation ?? Object.keys(config.animations)[0];
    if (!firstClip || !config.animations[firstClip]) {
      throw new Error(`SpriteSheetConfig has no valid initial animation.`);
    }
    this.currentAnimation = firstClip;
    this.direction = initialDirection;
  }

  public getCurrentAnimation(): string {
    return this.currentAnimation;
  }

  public getDirection(): Direction {
    return this.direction;
  }

  public getCurrentFrameIndex(): number {
    return this.currentFrameIndex;
  }

  public isFinished(): boolean {
    return this.finished;
  }

  public setDirection(direction: Direction): void {
    this.direction = direction;
  }

  public play(
    animationName: string,
    direction?: Direction,
    options: { readonly restart?: boolean; readonly onComplete?: (name: string) => void } = {},
  ): void {
    const clip = this.config.animations[animationName];
    if (!clip) {
      throw new Error(`Unknown sprite animation "${animationName}".`);
    }

    if (direction) {
      this.direction = direction;
    }

    if (this.currentAnimation === animationName && !options.restart) {
      if (options.onComplete) {
        this.onComplete = options.onComplete;
      }
      return;
    }

    this.currentAnimation = animationName;
    this.elapsedSeconds = 0;
    this.currentFrameIndex = 0;
    this.finished = false;
    this.onComplete = options.onComplete;
  }

  public update(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      return;
    }

    const clip = this.getActiveClip();
    const frameCount = clip.frames.length;
    if (frameCount <= 1 || clip.fps <= 0) {
      if (clip.loop === false && !this.finished) {
        this.finished = true;
        this.onComplete?.(this.currentAnimation);
      }
      return;
    }

    if (clip.loop === false && this.finished) {
      return;
    }

    this.elapsedSeconds += deltaSeconds;
    const rawStep = Math.floor(this.elapsedSeconds * clip.fps);

    if (clip.loop === false) {
      if (rawStep >= frameCount - 1) {
        this.currentFrameIndex = frameCount - 1;
        this.finished = true;
        this.onComplete?.(this.currentAnimation);
      } else {
        this.currentFrameIndex = rawStep;
      }
      return;
    }

    this.currentFrameIndex = rawStep % frameCount;
  }

  public getFrameRect(getImageSize: (assetId: string) => ImageDimensions): SpriteFrameRect {
    const clip = this.getActiveClip();
    const assetId = clip.assetId ?? this.config.assetId;
    const imageSize = getImageSize(assetId);
    const grid = clip.grid ?? this.config.grid;

    const frameSize = resolveFrameSize(imageSize, grid);
    const originCol = clip.originCol ?? this.config.originCol ?? 0;
    const originRow = clip.originRow ?? this.config.originRow ?? 0;

    const frameCoord = clip.frames[this.currentFrameIndex] ?? clip.frames[0] ?? 0;

    let col: number;
    let row: number;

    if (typeof frameCoord === 'number') {
      if (clip.directional) {
        const dirRows = clip.directionRows ?? this.config.directionRows ?? RPG_MAKER_DIRECTION_ROWS;
        const dirRowOffset = dirRows[this.direction] ?? 0;
        col = originCol + frameCoord;
        row = originRow + dirRowOffset;
      } else if (grid.columns && grid.columns > 0) {
        col = originCol + (frameCoord % grid.columns);
        row = originRow + Math.floor(frameCoord / grid.columns);
      } else {
        col = originCol + frameCoord;
        row = originRow;
      }
    } else {
      col = originCol + frameCoord.col;
      row = originRow + frameCoord.row;
    }

    return {
      assetId,
      sx: col * frameSize.width,
      sy: row * frameSize.height,
      sw: frameSize.width,
      sh: frameSize.height,
      anchorX: this.config.anchorX ?? 0.5,
      anchorY: this.config.anchorY ?? 1,
      flipX: clip.flipX ?? false,
    };
  }

  private getActiveClip(): SpriteAnimationClip {
    const clip = this.config.animations[this.currentAnimation];
    if (!clip) {
      throw new Error(`Missing animation clip "${this.currentAnimation}".`);
    }
    return clip;
  }
}

function resolveFrameSize(
  imageSize: ImageDimensions,
  grid: SpriteGridSpec,
): { readonly width: number; readonly height: number } {
  const width =
    grid.frameWidth ??
    (grid.columns && grid.columns > 0 ? Math.floor(imageSize.width / grid.columns) : imageSize.width);
  const height =
    grid.frameHeight ??
    (grid.rows && grid.rows > 0 ? Math.floor(imageSize.height / grid.rows) : imageSize.height);

  return {
    width: Math.max(1, width),
    height: Math.max(1, height),
  };
}

export function getCanvasImageDimensions(image: CanvasImageSource): ImageDimensions {
  if ('naturalWidth' in image && typeof image.naturalWidth === 'number') {
    return {
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
    };
  }
  if ('width' in image && 'height' in image) {
    return {
      width: Number(image.width),
      height: Number(image.height),
    };
  }
  return { width: 48, height: 48 };
}

/**
 * Draws a resolved SpriteFrameRect onto a 2D Canvas context with pixel snapping
 * and imageSmoothingEnabled = false preserved.
 */
export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  registry: AssetRegistry,
  frame: SpriteFrameRect,
  x: number,
  y: number,
  scale = 1,
): void {
  const image = registry.getImage(frame.assetId);
  if (!image) {
    return;
  }

  const destW = Math.round(frame.sw * scale);
  const destH = Math.round(frame.sh * scale);
  const destX = snapPixel(x - destW * frame.anchorX);
  const destY = snapPixel(y - destH * frame.anchorY);

  ctx.imageSmoothingEnabled = false;

  if (!frame.flipX) {
    ctx.drawImage(image, frame.sx, frame.sy, frame.sw, frame.sh, destX, destY, destW, destH);
    return;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(destX + destW, destY);
  ctx.scale(-1, 1);
  ctx.drawImage(image, frame.sx, frame.sy, frame.sw, frame.sh, 0, 0, destW, destH);
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
}
