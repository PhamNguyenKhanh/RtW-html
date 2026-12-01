import { describe, expect, it } from 'vitest';
import { CanvasRenderer, snapPixel } from '@/engine/CanvasRenderer';
import { computeViewportLayout } from '@/platform/browser/BrowserViewport';

function createMockContext2D(): {
  ctx: CanvasRenderingContext2D;
  calls: string[];
  stateStack: boolean[];
} {
  const calls: string[] = [];
  const stateStack: boolean[] = [];

  const mock = {
    imageSmoothingEnabled: true,
    fillStyle: '#000000',
    save() {
      calls.push('save');
      stateStack.push(mock.imageSmoothingEnabled);
    },
    restore() {
      calls.push('restore');
      const prev = stateStack.pop();
      if (prev !== undefined) {
        mock.imageSmoothingEnabled = prev;
      }
    },
    fillRect(x: number, y: number, w: number, h: number) {
      calls.push(`fillRect(${x},${y},${w},${h})`);
    },
  };

  return {
    ctx: mock as unknown as CanvasRenderingContext2D,
    calls,
    stateStack,
  };
}

describe('CanvasRenderer', () => {
  it('disables imageSmoothingEnabled on initialization', () => {
    const { ctx } = createMockContext2D();
    expect(ctx.imageSmoothingEnabled).toBe(true);

    new CanvasRenderer(ctx, { width: 960, height: 540 });
    expect(ctx.imageSmoothingEnabled).toBe(false);
  });

  it('clears frame and executes passes in world -> overlay -> debug order', () => {
    const { ctx, calls } = createMockContext2D();
    const renderer = new CanvasRenderer(ctx, {
      width: 960,
      height: 540,
      clearColor: '#112233',
      debugEnabled: true,
    });

    const order: string[] = [];
    renderer.registerPass('debug', 'dbg', () => order.push('debug'));
    renderer.registerPass('overlay', 'ovl', () => order.push('overlay'));
    renderer.registerPass('world', 'wld', () => order.push('world'));

    renderer.renderFrame({
      world: () => order.push('world-adhoc'),
      overlay: () => order.push('overlay-adhoc'),
      debug: () => order.push('debug-adhoc'),
    });

    expect(calls[0]).toBe('fillRect(0,0,960,540)');
    expect(ctx.fillStyle).toBe('#112233');
    expect(order).toEqual([
      'world',
      'world-adhoc',
      'overlay',
      'overlay-adhoc',
      'debug',
      'debug-adhoc',
    ]);
  });

  it('skips debug passes when debugEnabled is false and runs them when enabled', () => {
    const { ctx } = createMockContext2D();
    const renderer = new CanvasRenderer(ctx, { debugEnabled: false });

    const order: string[] = [];
    renderer.registerPass('world', 'w', () => order.push('world'));
    renderer.registerPass('debug', 'd', () => order.push('debug'));

    renderer.renderFrame();
    expect(order).toEqual(['world']);

    renderer.setDebugEnabled(true);
    renderer.renderFrame();
    expect(order).toEqual(['world', 'world', 'debug']);
  });

  it('re-enforces imageSmoothingEnabled = false after each pass restores context', () => {
    const { ctx } = createMockContext2D();
    const renderer = new CanvasRenderer(ctx);

    renderer.registerPass('world', 'mutate', ({ ctx: passCtx }) => {
      passCtx.imageSmoothingEnabled = true;
    });

    renderer.renderFrame();
    expect(ctx.imageSmoothingEnabled).toBe(false);
  });

  it('unregisters passes cleanly', () => {
    const { ctx } = createMockContext2D();
    const renderer = new CanvasRenderer(ctx);
    const executed: string[] = [];

    const unsubscribe = renderer.registerPass('world', 'temp', () => {
      executed.push('temp');
    });
    renderer.renderFrame();
    expect(executed).toEqual(['temp']);

    unsubscribe();
    renderer.renderFrame();
    expect(executed).toEqual(['temp']);
  });

  it('snaps coordinates to integer pixels', () => {
    expect(snapPixel(10.2)).toBe(10);
    expect(snapPixel(10.6)).toBe(11);
  });
});

describe('computeViewportLayout', () => {
  it('computes 16:9 fit scaling with pillarbox or letterbox offsets', () => {
    const wide = computeViewportLayout(1920, 1080, 960, 540, 'fit');
    expect(wide.scale).toBe(2);
    expect(wide.displayWidth).toBe(1920);
    expect(wide.displayHeight).toBe(1080);
    expect(wide.offsetX).toBe(0);
    expect(wide.offsetY).toBe(0);

    const pillarboxed = computeViewportLayout(1200, 540, 960, 540, 'fit');
    expect(pillarboxed.displayWidth).toBe(960);
    expect(pillarboxed.displayHeight).toBe(540);
    expect(pillarboxed.offsetX).toBe(120);
    expect(pillarboxed.offsetY).toBe(0);

    const letterboxed = computeViewportLayout(960, 740, 960, 540, 'fit');
    expect(letterboxed.displayWidth).toBe(960);
    expect(letterboxed.displayHeight).toBe(540);
    expect(letterboxed.offsetX).toBe(0);
    expect(letterboxed.offsetY).toBe(100);
  });

  it('computes integer scaling when >= 1x and falls back to fit when smaller than logical', () => {
    const int1x = computeViewportLayout(1280, 720, 960, 540, 'integer');
    expect(int1x.scale).toBe(1);
    expect(int1x.displayWidth).toBe(960);
    expect(int1x.displayHeight).toBe(540);
    expect(int1x.offsetX).toBe(160);
    expect(int1x.offsetY).toBe(90);

    const small = computeViewportLayout(480, 270, 960, 540, 'integer');
    expect(small.scale).toBe(0.5);
    expect(small.displayWidth).toBe(480);
    expect(small.displayHeight).toBe(270);
  });
});
