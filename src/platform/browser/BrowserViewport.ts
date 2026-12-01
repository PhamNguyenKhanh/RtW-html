import type { ListenerRegistrar } from '@/app/types';
import { GAME_INFO } from '@/game-info';

export type ScaleMode = 'fit' | 'integer';

export interface ViewportLayout {
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  readonly displayWidth: number;
  readonly displayHeight: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly scale: number;
  readonly scaleMode: ScaleMode;
}

export interface BrowserViewportOptions {
  readonly scaleMode?: ScaleMode;
  readonly logicalWidth?: number;
  readonly logicalHeight?: number;
}

export interface OverlayElements {
  readonly root: HTMLElement;
  readonly hud: HTMLElement;
  readonly dialogue: HTMLElement;
  readonly modal: HTMLElement;
  readonly menu: HTMLElement;
}

/**
 * Computes aspect-preserving display dimensions and letterbox/pillarbox offsets
 * for a logical viewport inside an arbitrary container size.
 */
export function computeViewportLayout(
  containerWidth: number,
  containerHeight: number,
  logicalWidth: number,
  logicalHeight: number,
  scaleMode: ScaleMode = 'fit',
): ViewportLayout {
  const safeContainerW = Math.max(0, containerWidth);
  const safeContainerH = Math.max(0, containerHeight);
  const safeLogicalW = Math.max(1, logicalWidth);
  const safeLogicalH = Math.max(1, logicalHeight);

  const rawScale = Math.min(safeContainerW / safeLogicalW, safeContainerH / safeLogicalH);
  const scale =
    scaleMode === 'integer' && rawScale >= 1 ? Math.floor(rawScale) : rawScale;

  const displayWidth = Math.round(safeLogicalW * scale);
  const displayHeight = Math.round(safeLogicalH * scale);
  const offsetX = Math.floor((safeContainerW - displayWidth) / 2);
  const offsetY = Math.floor((safeContainerH - displayHeight) / 2);

  return {
    logicalWidth: safeLogicalW,
    logicalHeight: safeLogicalH,
    displayWidth,
    displayHeight,
    offsetX,
    offsetY,
    scale,
    scaleMode,
  };
}

export class BrowserViewport {
  public readonly gameRoot: HTMLElement;
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly overlay: OverlayElements;
  public readonly logicalWidth: number;
  public readonly logicalHeight: number;

  private scaleMode: ScaleMode;
  private layout: ViewportLayout;

  private constructor(
    gameRoot: HTMLElement,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    overlay: OverlayElements,
    logicalWidth: number,
    logicalHeight: number,
    scaleMode: ScaleMode,
  ) {
    this.gameRoot = gameRoot;
    this.canvas = canvas;
    this.ctx = ctx;
    this.overlay = overlay;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;
    this.scaleMode = scaleMode;
    this.layout = computeViewportLayout(
      logicalWidth,
      logicalHeight,
      logicalWidth,
      logicalHeight,
      scaleMode,
    );
  }

  public static fromDocument(
    doc: Document = document,
    options: BrowserViewportOptions = {},
  ): BrowserViewport {
    const logicalWidth = options.logicalWidth ?? GAME_INFO.virtualWidth;
    const logicalHeight = options.logicalHeight ?? GAME_INFO.virtualHeight;
    const scaleMode = options.scaleMode ?? 'fit';

    const gameRoot = requireElement<HTMLElement>(doc, '#game-root');
    const canvas = requireElement<HTMLCanvasElement>(doc, '#game-canvas');
    canvas.width = logicalWidth;
    canvas.height = logicalHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D rendering context for #game-canvas.');
    }
    ctx.imageSmoothingEnabled = false;

    const overlay: OverlayElements = {
      root: requireElement<HTMLElement>(doc, '#ui-overlay'),
      hud: requireElement<HTMLElement>(doc, '#ui-hud'),
      dialogue: requireElement<HTMLElement>(doc, '#ui-dialogue'),
      modal: requireElement<HTMLElement>(doc, '#ui-modal'),
      menu: requireElement<HTMLElement>(doc, '#ui-menu'),
    };

    const viewport = new BrowserViewport(
      gameRoot,
      canvas,
      ctx,
      overlay,
      logicalWidth,
      logicalHeight,
      scaleMode,
    );
    viewport.syncViewport();
    return viewport;
  }

  public getScaleMode(): ScaleMode {
    return this.scaleMode;
  }

  public setScaleMode(mode: ScaleMode): ViewportLayout {
    this.scaleMode = mode;
    return this.syncViewport();
  }

  public getLayout(): ViewportLayout {
    return this.layout;
  }

  /**
   * Synchronizes canvas backing store, CSS container sizing for letterbox/pillarbox,
   * and enforces imageSmoothingEnabled = false after any resize/context reset.
   */
  public syncViewport(containerWidth?: number, containerHeight?: number): ViewportLayout {
    if (this.canvas.width !== this.logicalWidth) {
      this.canvas.width = this.logicalWidth;
    }
    if (this.canvas.height !== this.logicalHeight) {
      this.canvas.height = this.logicalHeight;
    }

    this.ctx.imageSmoothingEnabled = false;

    const parent = this.gameRoot.parentElement;
    const measuredWidth =
      containerWidth ?? (parent && parent.clientWidth > 0 ? parent.clientWidth : window.innerWidth);
    const measuredHeight =
      containerHeight ??
      (parent && parent.clientHeight > 0 ? parent.clientHeight : window.innerHeight);

    this.layout = computeViewportLayout(
      measuredWidth,
      measuredHeight,
      this.logicalWidth,
      this.logicalHeight,
      this.scaleMode,
    );

    if (this.layout.displayWidth > 0 && this.layout.displayHeight > 0) {
      this.gameRoot.style.width = `${this.layout.displayWidth}px`;
      this.gameRoot.style.height = `${this.layout.displayHeight}px`;
    }

    return this.layout;
  }

  /**
   * Converts browser client coordinates (e.g. MouseEvent.clientX/Y) into
   * logical viewport coordinates [0..logicalWidth, 0..logicalHeight].
   */
  public clientToLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: 0, y: 0 };
    }
    const x = ((clientX - rect.left) / rect.width) * this.logicalWidth;
    const y = ((clientY - rect.top) / rect.height) * this.logicalHeight;
    return { x, y };
  }

  public createResizeListener(onSync?: (layout: ViewportLayout) => void): ListenerRegistrar {
    return {
      key: 'viewport-resize',
      subscribe: () => {
        const handleResize = (): void => {
          const updated = this.syncViewport();
          onSync?.(updated);
        };
        window.addEventListener('resize', handleResize);
        return () => {
          window.removeEventListener('resize', handleResize);
        };
      },
    };
  }

  public clearFrame(color = '#0b0d13'): void {
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }
}

function requireElement<T extends Element>(doc: Document, selector: string): T {
  const el = doc.querySelector<T>(selector);
  if (!el) {
    throw new Error(`Missing required DOM element: ${selector}`);
  }
  return el;
}
