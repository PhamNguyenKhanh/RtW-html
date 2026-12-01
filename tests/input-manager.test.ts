import { describe, expect, it } from 'vitest';
import { InputManager } from '@/engine/InputManager';

describe('InputManager', () => {
  it('maps WASD and Arrow keys to normalized 8-directional movement', () => {
    const input = new InputManager();

    input.handleKeyInput('KeyW', true);
    expect(input.getMovementVector()).toEqual({ x: 0, y: -1 });

    // Diagonal W + D -> normalized (~0.7071, -0.7071)
    input.handleKeyInput('KeyD', true);
    const diag = input.getMovementVector();
    expect(diag.x).toBeCloseTo(Math.SQRT1_2, 6);
    expect(diag.y).toBeCloseTo(-Math.SQRT1_2, 6);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1, 6);

    // Opposite keys cancel out
    input.handleKeyInput('ArrowLeft', true);
    expect(input.getMovementVector()).toEqual({ x: 0, y: -1 });

    input.handleKeyInput('KeyW', false);
    input.handleKeyInput('KeyD', false);
    input.handleKeyInput('ArrowLeft', false);
    expect(input.getMovementVector()).toEqual({ x: 0, y: 0 });
  });

  it('maps combat, interaction, and UI keys to actions and filters key repeat', () => {
    const input = new InputManager();

    expect(input.handleKeyInput('Space', true, false)).toBe(true);
    expect(input.wasActionPressed('dash')).toBe(true);
    expect(input.isActionHeld('dash')).toBe(true);

    input.endFrame();
    expect(input.wasActionPressed('dash')).toBe(false);
    expect(input.isActionHeld('dash')).toBe(true);

    // OS key-repeat must not re-trigger wasActionPressed
    input.handleKeyInput('Space', true, true);
    expect(input.wasActionPressed('dash')).toBe(false);

    // Release and re-press triggers again
    input.handleKeyInput('Space', false);
    input.handleKeyInput('Space', true, false);
    expect(input.wasActionPressed('dash')).toBe(true);

    input.endFrame();
    input.handlePointerButton(0, true);
    expect(input.wasActionPressed('attack')).toBe(true);
    expect(input.isActionHeld('attack')).toBe(true);
    input.handlePointerButton(0, false);
    expect(input.isActionHeld('attack')).toBe(false);

    input.handleKeyInput('KeyQ', true);
    input.handleKeyInput('KeyE', true);
    input.handleKeyInput('Digit1', true);
    input.handleKeyInput('Digit2', true);
    input.handleKeyInput('KeyI', true);
    input.handleKeyInput('Tab', true);
    expect(input.wasActionPressed('skill_1')).toBe(true);
    expect(input.wasActionPressed('skill_2')).toBe(true);
    expect(input.wasActionPressed('quick_potion_1')).toBe(true);
    expect(input.wasActionPressed('quick_potion_2')).toBe(true);
    expect(input.wasActionPressed('inventory')).toBe(true);
    expect(input.wasActionPressed('quest_log')).toBe(true);
  });

  it('supports UI consuming an action so lower layers do not react in the same frame', () => {
    const input = new InputManager();

    input.handleKeyInput('Enter', true);
    expect(input.wasActionPressed('confirm')).toBe(true);
    expect(input.wasActionPressed('interact')).toBe(true);

    expect(input.consumeAction('confirm')).toBe(true);
    expect(input.wasActionPressed('confirm')).toBe(false);
    expect(input.consumeAction('confirm')).toBe(false);
  });

  it('locks gameplay actions and clears held movement when UI modal/dialogue context is active', () => {
    const input = new InputManager();

    // Player is moving and attacking in gameplay
    input.handleKeyInput('KeyW', true);
    input.handlePointerButton(0, true);
    expect(input.getMovementVector()).toEqual({ x: 0, y: -1 });
    expect(input.isActionHeld('attack')).toBe(true);

    // Dialogue opens -> movement/attack locked & cleared, confirm/back still allowed
    input.setContext('dialogue');
    expect(input.getMovementVector()).toEqual({ x: 0, y: 0 });
    expect(input.isActionHeld('attack')).toBe(false);

    expect(input.handleKeyInput('Space', true)).toBe(false);
    expect(input.wasActionPressed('dash')).toBe(false);

    expect(input.handleKeyInput('KeyF', true)).toBe(true);
    expect(input.wasActionPressed('confirm')).toBe(true);
    expect(input.wasActionPressed('interact')).toBe(false);

    expect(input.handleKeyInput('Escape', true)).toBe(true);
    expect(input.wasActionPressed('back')).toBe(true);
  });

  it('tracks pointer logical coordinates and clears all state on releaseAll()', () => {
    const input = new InputManager();

    input.setPointerPosition(480, 270);
    expect(input.getPointerPosition()).toEqual({ x: 480, y: 270 });

    input.handleKeyInput('KeyA', true);
    input.releaseAll();
    expect(input.getMovementVector()).toEqual({ x: 0, y: 0 });
    expect(input.isActionHeld('move_left')).toBe(false);
    expect(input.wasActionPressed('move_left')).toBe(false);
  });
});
