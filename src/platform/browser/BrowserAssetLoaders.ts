import type { AssetLoaderAdapters } from '@/engine/AssetLoader';
import type { AudioAsset, ImageAsset } from '@/engine/AssetRegistry';
import { GAME_INFO } from '@/game-info';

export function loadBrowserImage(src: string, timeoutMs: number): Promise<ImageAsset> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Timed out after ${timeoutMs}ms loading image: ${src}`));
    }, timeoutMs);

    const cleanup = (): void => {
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
    };

    img.onload = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(img);
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Failed to load image: ${src}`));
    };

    img.src = src;
  });
}

export function loadBrowserAudio(src: string, timeoutMs: number): Promise<AudioAsset> {
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Timed out after ${timeoutMs}ms loading audio: ${src}`));
    }, timeoutMs);

    const cleanup = (): void => {
      window.clearTimeout(timer);
      audio.oncanplaythrough = null;
      audio.onerror = null;
    };

    audio.preload = 'auto';
    audio.oncanplaythrough = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(audio);
    };

    audio.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Failed to load audio: ${src}`));
    };

    audio.src = src;
  });
}

export function createDevImagePlaceholder(id: string): ImageAsset {
  const size = GAME_INFO.tileSize;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    const half = Math.floor(size / 2);
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, half, half);
    ctx.fillRect(half, half, half, half);
    ctx.fillStyle = '#181820';
    ctx.fillRect(half, 0, half, half);
    ctx.fillRect(0, half, half, half);

    ctx.fillStyle = '#ffffff';
    ctx.font = '9px monospace';
    ctx.fillText(id.slice(0, 7), 2, 10);
  }

  return canvas;
}

export function createBrowserAssetAdapters(): AssetLoaderAdapters {
  return {
    loadImage: loadBrowserImage,
    loadAudio: loadBrowserAudio,
    createImagePlaceholder: createDevImagePlaceholder,
    createAudioPlaceholder: () => ({ kind: 'silent-placeholder' }),
  };
}
