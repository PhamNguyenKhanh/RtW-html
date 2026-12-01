import type { ListenerRegistrar } from '@/app/types';
import type { InputManager } from '@/engine/InputManager';
import type { BrowserViewport } from '@/platform/browser/BrowserViewport';

const PREVENT_DEFAULT_CODES: ReadonlySet<string> = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Tab',
]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * Browser DOM adapter that feeds keyboard, pointer, and focus events into InputManager
 * using GameSession's ListenerRegistrar lifecycle.
 */
export class BrowserInput {
  private readonly inputManager: InputManager;
  private readonly viewport: BrowserViewport;

  constructor(inputManager: InputManager, viewport: BrowserViewport) {
    this.inputManager = inputManager;
    this.viewport = viewport;
  }

  public createListenerRegistrar(): ListenerRegistrar {
    return {
      key: 'browser-input',
      subscribe: () => {
        const handleKeyDown = (event: KeyboardEvent): void => {
          if (isEditableTarget(event.target)) {
            return;
          }
          if (PREVENT_DEFAULT_CODES.has(event.code)) {
            event.preventDefault();
          }
          this.inputManager.handleKeyInput(event.code, true, event.repeat);
        };

        const handleKeyUp = (event: KeyboardEvent): void => {
          if (isEditableTarget(event.target)) {
            return;
          }
          this.inputManager.handleKeyInput(event.code, false, false);
        };

        const handlePointerMove = (event: PointerEvent): void => {
          const pos = this.viewport.clientToLogical(event.clientX, event.clientY);
          this.inputManager.setPointerPosition(pos.x, pos.y);
        };

        const handlePointerDown = (event: PointerEvent): void => {
          const pos = this.viewport.clientToLogical(event.clientX, event.clientY);
          this.inputManager.setPointerPosition(pos.x, pos.y);

          // Only treat canvas clicks as gameplay pointer actions; ignore HTML overlay UI clicks.
          if (event.target === this.viewport.canvas) {
            this.inputManager.handlePointerButton(event.button, true);
          }
        };

        const handlePointerUp = (event: PointerEvent): void => {
          this.inputManager.handlePointerButton(event.button, false);
        };

        const handleBlur = (): void => {
          this.inputManager.releaseAll();
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerdown', handlePointerDown);
        window.addEventListener('pointerup', handlePointerUp);
        window.addEventListener('blur', handleBlur);

        return () => {
          window.removeEventListener('keydown', handleKeyDown);
          window.removeEventListener('keyup', handleKeyUp);
          window.removeEventListener('pointermove', handlePointerMove);
          window.removeEventListener('pointerdown', handlePointerDown);
          window.removeEventListener('pointerup', handlePointerUp);
          window.removeEventListener('blur', handleBlur);
          this.inputManager.releaseAll();
        };
      },
    };
  }
}
