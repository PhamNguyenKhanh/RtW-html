import { describe, expect, it } from 'vitest';
import { GameApplication } from '@/app/GameApplication';
import { GameSession } from '@/app/GameSession';
import type { ListenerRegistrar, LoopPort, LoopTickHandler } from '@/app/types';

class FakeLoop implements LoopPort {
  public startCalls = 0;
  public stopCalls = 0;
  private running = false;
  private tickHandler: LoopTickHandler | null = null;

  public isRunning(): boolean {
    return this.running;
  }

  public start(onTick: LoopTickHandler): void {
    this.startCalls += 1;
    this.running = true;
    this.tickHandler = onTick;
  }

  public stop(): void {
    this.stopCalls += 1;
    this.running = false;
    this.tickHandler = null;
  }

  public step(deltaSeconds = 1 / 60): void {
    this.tickHandler?.(deltaSeconds);
  }
}

function createFakeListener(key: string) {
  let active = 0;
  let totalSubscribes = 0;
  let totalUnsubscribes = 0;

  const registrar: ListenerRegistrar = {
    key,
    subscribe: () => {
      active += 1;
      totalSubscribes += 1;
      let unsubscribed = false;

      return () => {
        if (unsubscribed) {
          return;
        }
        unsubscribed = true;
        active -= 1;
        totalUnsubscribes += 1;
      };
    },
  };

  return {
    registrar,
    get active() {
      return active;
    },
    get totalSubscribes() {
      return totalSubscribes;
    },
    get totalUnsubscribes() {
      return totalUnsubscribes;
    },
  };
}

describe('GameSession lifecycle', () => {
  it('supports Start -> Stop -> Start without duplicating loop or listeners', () => {
    const loop = new FakeLoop();
    const inputListener = createFakeListener('input');
    let ticks = 0;

    const session = new GameSession({
      loop,
      listeners: [inputListener.registrar],
      onTick: () => {
        ticks += 1;
      },
    });

    expect(session.getState()).toBe('idle');

    session.start();
    expect(session.getState()).toBe('running');
    expect(loop.startCalls).toBe(1);
    expect(inputListener.active).toBe(1);
    expect(session.getActiveListenerCount()).toBe(1);

    loop.step();
    expect(ticks).toBe(1);

    // Duplicate start() while running must be a safe no-op
    session.start();
    expect(loop.startCalls).toBe(1);
    expect(inputListener.active).toBe(1);

    session.stop();
    expect(session.getState()).toBe('stopped');
    expect(loop.stopCalls).toBe(1);
    expect(inputListener.active).toBe(0);
    expect(inputListener.totalUnsubscribes).toBe(1);
    expect(session.getActiveListenerCount()).toBe(0);

    // Duplicate stop() while stopped must be a safe no-op
    session.stop();
    expect(loop.stopCalls).toBe(1);

    // Start again cleanly
    session.start();
    expect(session.getState()).toBe('running');
    expect(loop.startCalls).toBe(2);
    expect(inputListener.active).toBe(1);
    expect(inputListener.totalSubscribes).toBe(2);

    loop.step();
    expect(ticks).toBe(2);
  });

  it('ignores duplicate listener registrations with the same key', () => {
    const loop = new FakeLoop();
    const first = createFakeListener('keyboard');
    const duplicate = createFakeListener('keyboard');

    const session = new GameSession({
      loop,
      listeners: [first.registrar, duplicate.registrar],
    });

    session.start();
    expect(first.active).toBe(1);
    expect(duplicate.active).toBe(0);
    expect(session.getActiveListenerCount()).toBe(1);

    session.dispose();
    expect(first.active).toBe(0);
    expect(session.getState()).toBe('disposed');
  });

  it('throws if start() or stop() is called after dispose()', () => {
    const loop = new FakeLoop();
    const session = new GameSession({ loop });

    session.start();
    session.dispose();

    expect(session.getState()).toBe('disposed');
    expect(() => session.start()).toThrow();
    expect(() => session.stop()).toThrow();
  });
});

describe('GameApplication lifecycle', () => {
  it('manages start, stop, restart, and dispose without leaking loops or listeners', () => {
    const loops: FakeLoop[] = [];
    const listeners: ReturnType<typeof createFakeListener>[] = [];

    const app = new GameApplication(() => {
      const loop = new FakeLoop();
      const listener = createFakeListener('viewport');
      loops.push(loop);
      listeners.push(listener);

      return new GameSession({
        loop,
        listeners: [listener.registrar],
      });
    });

    const firstSession = app.startSession();
    expect(firstSession.getState()).toBe('running');
    expect(loops).toHaveLength(1);
    expect(listeners[0]?.active).toBe(1);

    // Calling startSession() again does not create a second session or loop
    const sameSession = app.startSession();
    expect(sameSession).toBe(firstSession);
    expect(loops).toHaveLength(1);
    expect(loops[0]?.startCalls).toBe(1);

    app.stopSession();
    expect(firstSession.getState()).toBe('stopped');
    expect(listeners[0]?.active).toBe(0);

    // Restart creates a fresh session and disposes the old one
    const secondSession = app.restartSession();
    expect(secondSession).not.toBe(firstSession);
    expect(firstSession.getState()).toBe('disposed');
    expect(secondSession.getState()).toBe('running');
    expect(loops).toHaveLength(2);
    expect(listeners[0]?.active).toBe(0);
    expect(listeners[1]?.active).toBe(1);

    app.dispose();
    expect(app.isDisposed()).toBe(true);
    expect(secondSession.getState()).toBe('disposed');
    expect(listeners[1]?.active).toBe(0);
    expect(() => app.startSession()).toThrow();
  });
});
