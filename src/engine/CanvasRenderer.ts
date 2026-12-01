import { GAME_INFO } from '@/game-info';

export type RenderLayer = 'world' | 'overlay' | 'debug';

export const RENDER_ORDER: readonly RenderLayer[] = ['world', 'overlay', 'debug'] as const;

export interface RenderContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly debugEnabled: boolean;
}

export type RenderPass = (renderCtx: RenderContext) => void;

export interface CanvasRendererOptions {
  readonly width?: number;
  readonly height?: number;
  readonly clearColor?: string;
  readonly debugEnabled?: boolean;
}

/**
 * Pixel-art-safe 2D Canvas renderer with explicit layer ordering
 * (clear -> world -> overlay -> debug) and isolated context state per pass.
 */
export class CanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private width: number;
  private height: number;
  private clearColor: string;
  private debugEnabled: boolean;

  private readonly passes: Record<RenderLayer, Map<string, RenderPass>> = {
    world: new Map(),
    overlay: new Map(),
    debug: new Map(),
  };

  constructor(ctx: CanvasRenderingContext2D, options: CanvasRendererOptions = {}) {
    this.ctx = ctx;
    this.width = options.width ?? GAME_INFO.virtualWidth;
    this.height = options.height ?? GAME_INFO.virtualHeight;
    this.clearColor = options.clearColor ?? '#0b0d13';
    this.debugEnabled = options.debugEnabled ?? false;

    this.ensurePixelArtState();
  }

  public getContext(): CanvasRenderingContext2D {
    return this.ctx;
  }

  public getViewportSize(): { readonly width: number; readonly height: number } {
    return { width: this.width, height: this.height };
  }

  public setViewportSize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.ensurePixelArtState();
  }

  public setClearColor(color: string): void {
    this.clearColor = color;
  }

  public isDebugEnabled(): boolean {
    return this.debugEnabled;
  }

  public setDebugEnabled(enabled: boolean): void {
    this.debugEnabled = enabled;
  }

  public ensurePixelArtState(): void {
    this.ctx.imageSmoothingEnabled = false;
  }

  public registerPass(layer: RenderLayer, id: string, pass: RenderPass): () => void {
    this.passes[layer].set(id, pass);
    return () => {
      this.unregisterPass(layer, id);
    };
  }

  public unregisterPass(layer: RenderLayer, id: string): void {
    this.passes[layer].delete(id);
  }

  public clearPasses(layer?: RenderLayer): void {
    if (layer) {
      this.passes[layer].clear();
      return;
    }
    for (const key of RENDER_ORDER) {
      this.passes[key].clear();
    }
  }

  public clearFrame(): void {
    this.ensurePixelArtState();
    this.ctx.fillStyle = this.clearColor;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  public renderFrame(adHocPasses?: Partial<Record<RenderLayer, RenderPass>>): void {
    this.clearFrame();

    const renderContext: RenderContext = {
      ctx: this.ctx,
      width: this.width,
      height: this.height,
      debugEnabled: this.debugEnabled,
    };

    for (const layer of RENDER_ORDER) {
      if (layer === 'debug' && !this.debugEnabled) {
        continue;
      }

      for (const pass of this.passes[layer].values()) {
        this.runIsolatedPass(pass, renderContext);
      }

      const adHoc = adHocPasses?.[layer];
      if (adHoc) {
        this.runIsolatedPass(adHoc, renderContext);
      }
    }
  }

  private runIsolatedPass(pass: RenderPass, renderContext: RenderContext): void {
    this.ctx.save();
    this.ensurePixelArtState();
    try {
      pass(renderContext);
    } finally {
      this.ctx.restore();
      this.ensurePixelArtState();
    }
  }
}

/**
 * Snaps a coordinate to the nearest integer pixel to avoid sub-pixel blurring.
 */
export function snapPixel(value: number): number {
  return Math.round(value);
}
