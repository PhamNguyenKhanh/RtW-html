import type { GameSession } from '@/app/GameSession';

export type SessionFactory = () => GameSession;

export class GameApplication {
  private readonly createSession: SessionFactory;
  private currentSession: GameSession | null = null;
  private disposed = false;

  constructor(createSession: SessionFactory) {
    this.createSession = createSession;
  }

  public isDisposed(): boolean {
    return this.disposed;
  }

  public getSession(): GameSession | null {
    return this.currentSession;
  }

  public startSession(): GameSession {
    this.assertNotDisposed('startSession');

    if (this.currentSession && this.currentSession.getState() !== 'disposed') {
      this.currentSession.start();
      return this.currentSession;
    }

    const session = this.createSession();
    this.currentSession = session;
    session.start();
    return session;
  }

  public stopSession(): void {
    this.assertNotDisposed('stopSession');

    if (!this.currentSession || this.currentSession.getState() === 'disposed') {
      return;
    }

    this.currentSession.stop();
  }

  public restartSession(): GameSession {
    this.assertNotDisposed('restartSession');

    if (this.currentSession) {
      this.currentSession.dispose();
      this.currentSession = null;
    }

    const session = this.createSession();
    this.currentSession = session;
    session.start();
    return session;
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }

    if (this.currentSession) {
      this.currentSession.dispose();
      this.currentSession = null;
    }

    this.disposed = true;
  }

  private assertNotDisposed(action: string): void {
    if (this.disposed) {
      throw new Error(`Cannot call ${action}() on a disposed GameApplication.`);
    }
  }
}
