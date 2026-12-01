import { describe, expect, it, vi } from 'vitest';
import { GameApplication } from '@/app/GameApplication';
import { GameSession } from '@/app/GameSession';
import type { ListenerRegistrar, LoopPort, LoopTickHandler } from '@/app/types';
import { AssetRegistry, type ImageAsset } from '@/engine/AssetRegistry';
import { CanvasRenderer } from '@/engine/CanvasRenderer';
import { GameLoop } from '@/engine/GameLoop';
import { InputManager } from '@/engine/InputManager';
import { M2TestScene } from '@/engine/debug/M2TestScene';
import { computeViewportLayout } from '@/platform/browser/BrowserViewport';

function createMockCanvasContext(): {
  ctx: CanvasRenderingContext2D;
  drawImageCalls: number;
} {
  let drawImageCalls = 0;
  const stateStack: boolean[] = [];

  const mock = {
    imageSmoothingEnabled: true,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    save() {
      stateStack.push(mock.imageSmoothingEnabled);
    },
    restore() {
      const prev = stateStack.pop();
      if (prev !== undefined) {
        mock.imageSmoothingEnabled = prev;
      }
    },
    fillRect() {},
    strokeRect() {},
    drawImage() {
      drawImageCalls += 1;
    },
  };

  return {
    ctx: mock as unknown as CanvasRenderingContext2D,
    get drawImageCalls() {
      return drawImageCalls;
    },
  };
}

function createFakeLoopPort(): LoopPort & { step: (dt: number) => void } {
  let running = false;
  let handler: LoopTickHandler | null = null;
  return {
    start(onTick) {
      running = true;
      handler = onTick;
    },
    stop() {
      running = false;
      handler = null;
    },
    isRunning() {
      return running;
    },
    step(dt: number) {
      handler?.(dt);
    },
  };
}

describe('M2 Acceptance Criteria (7.7)', () => {
  it('AC1-AC4: renders Player with crisp pixels, normalized 8-way movement, idle/walk switch, and clamped camera', () => {
    const registry = new AssetRegistry();
    const fakeActor3 = { width: 576, height: 384 } as unknown as ImageAsset;
    registry.registerImage('player_actor3', fakeActor3);

    const mockCtx = createMockCanvasContext();
    const renderer = new CanvasRenderer(mockCtx.ctx, { width: 960, height: 540 });
    const input = new InputManager();
    const scene = new M2TestScene({
      assetRegistry: registry,
      inputManager: input,
      mapWidth: 1440,
      mapHeight: 960,
      moveSpeed: 240,
    });

    renderer.registerPass('world', 'm2-test-scene', (renderCtx) => scene.renderWorld(renderCtx));

    // Initial state: idle, facing down, centered in 1440x960 map
    expect(scene.getAnimationState()).toEqual({ animation: 'idle', direction: 'down' });
    expect(scene.getPlayerPosition()).toEqual({ x: 720, y: 480 });
    expect(scene.getCameraPosition()).toEqual({ x: 240, y: 210 });

    renderer.renderFrame();
    expect(mockCtx.ctx.imageSmoothingEnabled).toBe(false);
    expect(mockCtx.drawImageCalls).toBe(1);

    // Move right for 0.5s -> distance = 120px
    input.handleKeyInput('KeyD', true);
    for (let i = 0; i < 30; i += 1) {
      scene.update(1 / 60);
    }
    const cardinalPos = scene.getPlayerPosition();
    const cardinalDist = Math.hypot(cardinalPos.x - 720, cardinalPos.y - 480);
    expect(cardinalDist).toBeCloseTo(120, 4);
    expect(scene.getAnimationState()).toEqual({ animation: 'walk', direction: 'right' });

    // Move diagonally (W + A) for 0.5s -> normalized speed equals cardinal speed
    input.handleKeyInput('KeyD', false);
    input.handleKeyInput('KeyW', true);
    input.handleKeyInput('KeyA', true);
    const beforeDiag = scene.getPlayerPosition();
    for (let i = 0; i < 30; i += 1) {
      scene.update(1 / 60);
    }
    const afterDiag = scene.getPlayerPosition();
    const diagDist = Math.hypot(afterDiag.x - beforeDiag.x, afterDiag.y - beforeDiag.y);
    expect(diagDist).toBeCloseTo(cardinalDist, 4);

    // Release movement -> returns to idle
    input.handleKeyInput('KeyW', false);
    input.handleKeyInput('KeyA', false);
    scene.update(1 / 60);
    expect(scene.getAnimationState().animation).toBe('idle');

    // Push to top-left edge -> camera clamps at (0, 0)
    input.handleKeyInput('KeyW', true);
    input.handleKeyInput('KeyA', true);
    for (let i = 0; i < 300; i += 1) {
      scene.update(1 / 60);
    }
    expect(scene.getCameraPosition()).toEqual({ x: 0, y: 0 });
  });

  it('AC5: resize maintains 16:9 pixel ratio without distortion', () => {
    const hd = computeViewportLayout(1280, 720, 960, 540, 'fit');
    expect(hd.displayWidth / hd.displayHeight).toBeCloseTo(16 / 9, 5);

    const ultrawide = computeViewportLayout(2560, 1080, 960, 540, 'fit');
    expect(ultrawide.displayWidth).toBe(1920);
    expect(ultrawide.displayHeight).toBe(1080);
    expect(ultrawide.offsetX).toBe(320);
    expect(ultrawide.offsetY).toBe(0);
  });

  it('AC6: opening UI modal locks gameplay movement and dash behind UI', () => {
    const registry = new AssetRegistry();
    registry.registerImage('player_actor3', { width: 576, height: 384 } as unknown as ImageAsset);
    const input = new InputManager();
    const scene = new M2TestScene({ assetRegistry: registry, inputManager: input });

    let modalOpen = false;
    const loop = new GameLoop({
      callbacks: {
        onUnscaledUpdate: () => {
          if (input.consumeAction('inventory') || input.consumeAction('back')) {
            modalOpen = !modalOpen;
            if (modalOpen) {
              input.setContext('modal');
              loop.pause();
            } else {
              input.setContext('gameplay');
              loop.resume();
            }
          }
          if (loop.isPaused()) {
            input.endFrame();
          }
        },
        onFixedUpdate: ({ unscaledDt }) => {
          scene.update(unscaledDt);
          input.endFrame();
        },
      },
    });

    const startPos = scene.getPlayerPosition();

    // Open modal with 'I'
    input.handleKeyInput('KeyI', true);
    loop.tick(1 / 60);
    expect(modalOpen).toBe(true);
    expect(loop.isPaused()).toBe(true);

    // Attempt to move & dash while modal is open -> player must not move
    input.handleKeyInput('KeyD', true);
    input.handleKeyInput('Space', true);
    for (let i = 0; i < 10; i += 1) {
      loop.tick(1 / 60);
    }
    expect(scene.getPlayerPosition()).toEqual(startPos);

    // Close modal with Escape
    input.handleKeyInput('Escape', true);
    loop.tick(1 / 60);
    expect(modalOpen).toBe(false);
    expect(loop.isPaused()).toBe(false);
  });

  it('AC7: restarting GameSession does not duplicate event listeners', () => {
    const attachSpy = vi.fn();
    const detachSpy = vi.fn();
    let activeListeners = 0;

    const registrar: ListenerRegistrar = {
      key: 'test-input',
      subscribe: () => {
        attachSpy();
        activeListeners += 1;
        return () => {
          detachSpy();
          activeListeners -= 1;
        };
      },
    };

    const app = new GameApplication(() => {
      const loop = createFakeLoopPort();
      return new GameSession({
        loop,
        listeners: [registrar],
      });
    });

    app.startSession();
    expect(activeListeners).toBe(1);
    expect(attachSpy).toHaveBeenCalledTimes(1);

    app.restartSession();
    expect(activeListeners).toBe(1);
    expect(detachSpy).toHaveBeenCalledTimes(1);
    expect(attachSpy).toHaveBeenCalledTimes(2);

    app.dispose();
    expect(activeListeners).toBe(0);
    expect(detachSpy).toHaveBeenCalledTimes(2);
  });
});
