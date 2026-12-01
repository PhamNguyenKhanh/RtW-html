import type { RenderPass } from '@/engine/CanvasRenderer';
import { GAME_INFO } from '@/game-info';

export interface DevViewportMetrics {
  readonly displayWidth: number;
  readonly displayHeight: number;
  readonly scale: number;
  readonly scaleMode: string;
}

/**
 * Renders a crisp 48x48 tile grid, logical viewport border, and scale metrics
 * on the debug layer for visual verification during development.
 */
export function createDevViewportGridPass(
  getMetrics: () => DevViewportMetrics,
  tileSize: number = GAME_INFO.tileSize,
): RenderPass {
  return ({ ctx, width, height }) => {
    const safeTile = Math.max(1, tileSize);

    // Subtle 48x48 tile grid
    ctx.strokeStyle = 'rgba(120, 160, 220, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = safeTile; x < width; x += safeTile) {
      const px = x + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
    }

    for (let y = safeTile; y < height; y += safeTile) {
      const py = y + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
    }

    ctx.stroke();

    // Logical viewport border
    ctx.strokeStyle = 'rgba(90, 210, 170, 0.45)';
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

    // Viewport & scale info badge
    const metrics = getMetrics();
    const label = `${width}x${height} | tile ${safeTile}px | ${metrics.scaleMode} ${metrics.scale.toFixed(2)}x (${metrics.displayWidth}x${metrics.displayHeight})`;

    ctx.font = '12px monospace';
    ctx.textBaseline = 'top';
    const textWidth = ctx.measureText(label).width;
    const padX = 8;
    const padY = 5;

    ctx.fillStyle = 'rgba(7, 9, 13, 0.78)';
    ctx.fillRect(8, 8, Math.ceil(textWidth + padX * 2), 22);

    ctx.fillStyle = '#9be7d8';
    ctx.fillText(label, 8 + padX, 8 + padY);
  };
}
