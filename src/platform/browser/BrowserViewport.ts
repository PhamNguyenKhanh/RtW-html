import { GAME_INFO } from '@/game-info';

export interface OverlayElements {
  readonly root: HTMLElement;
  readonly hud: HTMLElement;
  readonly dialogue: HTMLElement;
  readonly modal: HTMLElement;
  readonly menu: HTMLElement;
}

export class BrowserViewport {
  public readonly gameRoot: HTMLElement;
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly overlay: OverlayElements;

  private constructor(
    gameRoot: HTMLElement,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    overlay: OverlayElements,
  ) {
    this.gameRoot = gameRoot;
    this.canvas = canvas;
    this.ctx = ctx;
    this.overlay = overlay;
  }

  public static fromDocument(doc: Document = document): BrowserViewport {
    const gameRoot = requireElement<HTMLElement>(doc, '#game-root');
    const canvas = requireElement<HTMLCanvasElement>(doc, '#game-canvas');
    canvas.width = GAME_INFO.virtualWidth;
    canvas.height = GAME_INFO.virtualHeight;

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

    return new BrowserViewport(gameRoot, canvas, ctx, overlay);
  }

  public clearFrame(): void {
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.fillStyle = '#0b0d13';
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
