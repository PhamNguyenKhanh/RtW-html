export type SessionState = 'idle' | 'running' | 'stopped' | 'disposed';

export type Unsubscribe = () => void;

export type LoopTickHandler = (deltaSeconds: number) => void;

export interface LoopPort {
  start(onTick: LoopTickHandler): void;
  stop(): void;
  isRunning(): boolean;
}

export interface ListenerRegistrar {
  readonly key: string;
  subscribe: () => Unsubscribe;
}

export interface GameSessionDeps {
  readonly loop: LoopPort;
  readonly listeners?: readonly ListenerRegistrar[];
  readonly onTick?: LoopTickHandler;
  readonly onStart?: () => void;
  readonly onStop?: () => void;
  readonly onDispose?: () => void;
}
