import { describe, expect, it } from 'vitest';
import { Camera } from '@/engine/Camera';

describe('Camera', () => {
  it('follows target instantly and clamps within map bounds', () => {
    const camera = new Camera({
      viewportWidth: 960,
      viewportHeight: 540,
      mapWidth: 1920,
      mapHeight: 1080,
    });

    // Center of map
    camera.follow(960, 540);
    expect(camera.getPosition()).toEqual({ x: 480, y: 270 });

    // Top-left corner clamp
    camera.follow(100, 50);
    expect(camera.getPosition()).toEqual({ x: 0, y: 0 });

    // Bottom-right corner clamp
    camera.follow(1900, 1060);
    expect(camera.getPosition()).toEqual({ x: 960, y: 540 });
  });

  it('centers map when map is smaller than viewport', () => {
    const camera = new Camera({
      viewportWidth: 960,
      viewportHeight: 540,
      mapWidth: 480,
      mapHeight: 300,
    });

    camera.follow(240, 150);
    expect(camera.getPosition()).toEqual({ x: -240, y: -120 });
  });

  it('transforms world <-> screen coordinates with integer pixel snapping', () => {
    const camera = new Camera({
      viewportWidth: 960,
      viewportHeight: 540,
      mapWidth: 1920,
      mapHeight: 1080,
    });

    camera.follow(960, 540); // cam = (480, 270)
    expect(camera.worldToScreen(500.4, 300.6)).toEqual({ x: 20, y: 31 });
    expect(camera.screenToWorld(20, 31)).toEqual({ x: 500, y: 301 });
  });

  it('applies decaying screen shake and resets offset to zero after duration', () => {
    const camera = new Camera({
      viewportWidth: 960,
      viewportHeight: 540,
      mapWidth: 1920,
      mapHeight: 1080,
      random: () => 1, // deterministic +1 direction
    });

    camera.follow(960, 540);
    camera.shake(10, 0.5);

    camera.update(0.25); // 50% remaining -> amplitude 5
    expect(camera.getShakeOffset()).toEqual({ x: 5, y: 5 });
    expect(camera.worldToScreen(480, 270)).toEqual({ x: 5, y: 5 });

    camera.update(0.25); // finished
    expect(camera.getShakeOffset()).toEqual({ x: 0, y: 0 });
    expect(camera.worldToScreen(480, 270)).toEqual({ x: 0, y: 0 });
  });
});
