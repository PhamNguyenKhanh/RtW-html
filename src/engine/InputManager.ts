export type GameAction =
  | 'move_up'
  | 'move_down'
  | 'move_left'
  | 'move_right'
  | 'attack'
  | 'dash'
  | 'skill_1'
  | 'skill_2'
  | 'interact'
  | 'confirm'
  | 'quick_potion_1'
  | 'quick_potion_2'
  | 'inventory'
  | 'quest_log'
  | 'pause'
  | 'back';

export type InputContext = 'gameplay' | 'dialogue' | 'modal' | 'menu';

export interface Vector2 {
  readonly x: number;
  readonly y: number;
}

const GAMEPLAY_ONLY_ACTIONS: ReadonlySet<GameAction> = new Set([
  'move_up',
  'move_down',
  'move_left',
  'move_right',
  'attack',
  'dash',
  'skill_1',
  'skill_2',
  'interact',
  'quick_potion_1',
  'quick_potion_2',
]);

const CONTEXT_ALLOWED_ACTIONS: Record<InputContext, ReadonlySet<GameAction>> = {
  gameplay: new Set<GameAction>([
    'move_up',
    'move_down',
    'move_left',
    'move_right',
    'attack',
    'dash',
    'skill_1',
    'skill_2',
    'interact',
    'confirm',
    'quick_potion_1',
    'quick_potion_2',
    'inventory',
    'quest_log',
    'pause',
    'back',
  ]),
  dialogue: new Set<GameAction>(['confirm', 'back', 'pause']),
  modal: new Set<GameAction>(['confirm', 'back', 'inventory', 'quest_log', 'pause']),
  menu: new Set<GameAction>(['confirm', 'back', 'pause']),
};

export const DEFAULT_KEY_BINDINGS: Readonly<Record<string, readonly GameAction[]>> = {
  KeyW: ['move_up'],
  ArrowUp: ['move_up'],
  KeyS: ['move_down'],
  ArrowDown: ['move_down'],
  KeyA: ['move_left'],
  ArrowLeft: ['move_left'],
  KeyD: ['move_right'],
  ArrowRight: ['move_right'],
  Space: ['dash'],
  KeyQ: ['skill_1'],
  KeyE: ['skill_2'],
  KeyF: ['interact', 'confirm'],
  KeyZ: ['interact', 'confirm'],
  Enter: ['interact', 'confirm'],
  Digit1: ['quick_potion_1'],
  Digit2: ['quick_potion_2'],
  KeyI: ['inventory'],
  KeyB: ['inventory'],
  Tab: ['quest_log'],
  Escape: ['pause', 'back'],
  KeyX: ['pause', 'back'],
};

export const DEFAULT_POINTER_BINDINGS: Readonly<Record<number, readonly GameAction[]>> = {
  0: ['attack'],
};

/**
 * Pure TypeScript action-based input manager.
 * Decouples key/pointer bindings, repeat filtering, diagonal normalization,
 * and UI modal lock policies from Player and DOM details.
 */
export class InputManager {
  private context: InputContext = 'gameplay';
  private readonly heldActions = new Set<GameAction>();
  private readonly pressedThisFrame = new Set<GameAction>();
  private readonly consumedThisFrame = new Set<GameAction>();
  private pointerPosition: Vector2 = { x: 0, y: 0 };

  public getContext(): InputContext {
    return this.context;
  }

  public setContext(nextContext: InputContext): void {
    if (this.context === nextContext) {
      return;
    }
    this.context = nextContext;

    if (nextContext !== 'gameplay') {
      for (const action of GAMEPLAY_ONLY_ACTIONS) {
        this.heldActions.delete(action);
        this.pressedThisFrame.delete(action);
      }
    }
  }

  public isActionAllowed(action: GameAction): boolean {
    return CONTEXT_ALLOWED_ACTIONS[this.context].has(action);
  }

  public handleKeyInput(code: string, isDown: boolean, isRepeat = false): boolean {
    const actions = DEFAULT_KEY_BINDINGS[code];
    if (!actions || actions.length === 0) {
      return false;
    }

    let handled = false;
    for (const action of actions) {
      if (this.applyActionInput(action, isDown, isRepeat)) {
        handled = true;
      }
    }
    return handled;
  }

  public handlePointerButton(button: number, isDown: boolean): boolean {
    const actions = DEFAULT_POINTER_BINDINGS[button];
    if (!actions || actions.length === 0) {
      return false;
    }

    let handled = false;
    for (const action of actions) {
      if (this.applyActionInput(action, isDown, false)) {
        handled = true;
      }
    }
    return handled;
  }

  public setPointerPosition(x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }
    this.pointerPosition = { x, y };
  }

  public getPointerPosition(): Vector2 {
    return this.pointerPosition;
  }

  public isActionHeld(action: GameAction): boolean {
    if (!this.isActionAllowed(action)) {
      return false;
    }
    return this.heldActions.has(action);
  }

  public wasActionPressed(action: GameAction): boolean {
    if (!this.isActionAllowed(action) || this.consumedThisFrame.has(action)) {
      return false;
    }
    return this.pressedThisFrame.has(action);
  }

  /**
   * Consumes an action press for the current frame so lower-priority layers
   * (e.g. gameplay behind a UI modal) do not react to the same input.
   */
  public consumeAction(action: GameAction): boolean {
    if (!this.wasActionPressed(action)) {
      return false;
    }
    this.consumedThisFrame.add(action);
    this.pressedThisFrame.delete(action);
    return true;
  }

  /**
   * Returns normalized 8-directional movement vector in [-1..1].
   * Always returns { x: 0, y: 0 } when gameplay movement is locked by UI context.
   */
  public getMovementVector(): Vector2 {
    if (this.context !== 'gameplay') {
      return { x: 0, y: 0 };
    }

    let x = 0;
    let y = 0;
    if (this.isActionHeld('move_left')) x -= 1;
    if (this.isActionHeld('move_right')) x += 1;
    if (this.isActionHeld('move_up')) y -= 1;
    if (this.isActionHeld('move_down')) y += 1;

    if (x !== 0 && y !== 0) {
      const invSqrt2 = Math.SQRT1_2;
      x *= invSqrt2;
      y *= invSqrt2;
    }

    return { x, y };
  }

  public endFrame(): void {
    this.pressedThisFrame.clear();
    this.consumedThisFrame.clear();
  }

  public releaseAll(): void {
    this.heldActions.clear();
    this.pressedThisFrame.clear();
    this.consumedThisFrame.clear();
  }

  private applyActionInput(action: GameAction, isDown: boolean, isRepeat: boolean): boolean {
    if (!isDown) {
      this.heldActions.delete(action);
      return true;
    }

    if (!this.isActionAllowed(action)) {
      return false;
    }

    const wasHeld = this.heldActions.has(action);
    this.heldActions.add(action);

    if (!isRepeat && !wasHeld) {
      this.pressedThisFrame.add(action);
    }

    return true;
  }
}
