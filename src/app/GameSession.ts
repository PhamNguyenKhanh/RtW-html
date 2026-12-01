import type { GameSessionDeps, ListenerRegistrar, SessionState, Unsubscribe } from '@/app/types';

export class GameSession {
  private state: SessionState = 'idle';
  private readonly deps: GameSessionDeps;
  private readonly registrars = new Map<string, ListenerRegistrar>();
  private readonly activeUnsubscribes = new Map<string, Unsubscribe>();

  constructor(deps: GameSessionDeps) {
    this.deps = deps;
    if (deps.listeners) {
      for (const listener of deps.listeners) {
        this.registerListener(listener);
      }
    }
  }

  public getState(): SessionState {
    return this.state;
  }

  public getActiveListenerCount(): number {
    return this.activeUnsubscribes.size;
  }

  public registerListener(listener: ListenerRegistrar): void {
    this.assertNotDisposed('registerListener');
    if (this.registrars.has(listener.key)) {
      return;
    }
    this.registrars.set(listener.key, listener);
    if (this.state === 'running' && !this.activeUnsubscribes.has(listener.key)) {
      this.activeUnsubscribes.set(listener.key, listener.subscribe());
    }
  }

  public start(): void {
    this.assertNotDisposed('start');
    if (this.state === 'running') {
      return;
    }

    this.attachAllListeners();

    if (!this.deps.loop.isRunning()) {
      this.deps.loop.start((deltaSeconds) => {
        if (this.state !== 'running') {
          return;
        }
        this.deps.onTick?.(deltaSeconds);
      });
    }

    this.state = 'running';
    this.deps.onStart?.();
  }

  public stop(): void {
    this.assertNotDisposed('stop');
    if (this.state !== 'running') {
      return;
    }

    this.deps.loop.stop();
    this.detachAllListeners();
    this.state = 'stopped';
    this.deps.onStop?.();
  }

  public dispose(): void {
    if (this.state === 'disposed') {
      return;
    }

    if (this.state === 'running') {
      this.stop();
    } else {
      this.deps.loop.stop();
      this.detachAllListeners();
    }

    this.registrars.clear();
    this.state = 'disposed';
    this.deps.onDispose?.();
  }

  private attachAllListeners(): void {
    for (const [key, registrar] of this.registrars) {
      if (!this.activeUnsubscribes.has(key)) {
        this.activeUnsubscribes.set(key, registrar.subscribe());
      }
    }
  }

  private detachAllListeners(): void {
    for (const unsubscribe of this.activeUnsubscribes.values()) {
      unsubscribe();
    }
    this.activeUnsubscribes.clear();
  }

  private assertNotDisposed(action: string): void {
    if (this.state === 'disposed') {
      throw new Error(`Cannot call ${action}() on a disposed GameSession.`);
    }
  }
}
