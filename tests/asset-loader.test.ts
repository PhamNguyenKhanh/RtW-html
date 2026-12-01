import { describe, expect, it } from 'vitest';
import type { AssetManifestEntry } from '@/data/asset-manifest';
import {
  AssetLoader,
  formatAssetLoadReport,
  type AssetLoadProgress,
} from '@/engine/AssetLoader';
import { AssetRegistry, type ImageAsset } from '@/engine/AssetRegistry';

function fakeImage(tag: string): ImageAsset {
  return { tag } as unknown as ImageAsset;
}

describe('AssetRegistry & AssetLoader', () => {
  it('preloads image and audio assets and tracks progress accurately', async () => {
    const registry = new AssetRegistry();
    const progressEvents: AssetLoadProgress[] = [];

    const loader = new AssetLoader({
      loadImage: async (src) => fakeImage(src),
      loadAudio: async () => ({ kind: 'silent-placeholder' }),
    });

    const manifest: AssetManifestEntry[] = [
      { id: 'actor3', kind: 'image', src: '/assets/Character/Actor3.png', required: true },
      { id: 'bgm_village', kind: 'audio', src: '/assets/audio/village.ogg', required: false },
    ];

    const report = await loader.loadManifest(manifest, {
      registry,
      isDev: false,
      onProgress: (p) => progressEvents.push(p),
    });

    expect(report.total).toBe(2);
    expect(report.loadedCount).toBe(2);
    expect(report.failed).toEqual([]);
    expect(report.placeholdersUsed).toEqual([]);
    expect(report.requiredReady).toBe(true);

    expect(registry.hasImage('actor3')).toBe(true);
    expect(registry.hasAudio('bgm_village')).toBe(true);
    expect(registry.isPlaceholder('actor3')).toBe(false);

    expect(progressEvents).toHaveLength(2);
    expect(progressEvents[1]?.loaded).toBe(2);
    expect(progressEvents[1]?.ratio).toBe(1);
  });

  it('uses dev placeholders and marks report when assets fail in development mode', async () => {
    const registry = new AssetRegistry();

    const loader = new AssetLoader({
      loadImage: async (src) => {
        throw new Error(`404 Not Found: ${src}`);
      },
      loadAudio: async (src) => {
        throw new Error(`Timeout: ${src}`);
      },
      createImagePlaceholder: (id) => fakeImage(`placeholder:${id}`),
    });

    const manifest: AssetManifestEntry[] = [
      { id: 'missing_sprite', kind: 'image', src: '/assets/missing.png', required: true },
      { id: 'missing_sfx', kind: 'audio', src: '/assets/missing.ogg', required: false },
    ];

    const report = await loader.loadManifest(manifest, {
      registry,
      isDev: true,
      timeoutMs: 500,
    });

    expect(report.loadedCount).toBe(0);
    expect(report.failed).toHaveLength(2);
    expect(report.placeholdersUsed).toEqual(['missing_sprite', 'missing_sfx']);
    expect(report.requiredReady).toBe(true);

    expect(registry.isPlaceholder('missing_sprite')).toBe(true);
    expect(registry.isPlaceholder('missing_sfx')).toBe(true);
    expect(registry.requireImage('missing_sprite')).toEqual(
      fakeImage('placeholder:missing_sprite'),
    );

    const formatted = formatAssetLoadReport(report);
    expect(formatted).toContain('missing_sprite');
    expect(formatted).toContain('missing_sfx');
    expect(formatted).toContain('Dev placeholders used');
  });

  it('blocks requiredReady in production when a required asset fails, but allows optional failures', async () => {
    const registry = new AssetRegistry();

    const loader = new AssetLoader({
      loadImage: async (src) => {
        if (src.includes('required')) {
          throw new Error('Network error');
        }
        return fakeImage(src);
      },
      loadAudio: async () => {
        throw new Error('Audio unavailable');
      },
    });

    const optionalOnlyReport = await loader.loadManifest(
      [
        { id: 'ok_img', kind: 'image', src: '/assets/ok.png', required: true },
        { id: 'opt_audio', kind: 'audio', src: '/assets/opt.ogg', required: false },
      ],
      { registry, isDev: false },
    );

    expect(optionalOnlyReport.requiredReady).toBe(true);
    expect(optionalOnlyReport.failed).toHaveLength(1);

    const requiredFailReport = await loader.loadManifest(
      [{ id: 'req_img', kind: 'image', src: '/assets/required.png', required: true }],
      { registry, isDev: false },
    );

    expect(requiredFailReport.requiredReady).toBe(false);
    expect(requiredFailReport.failed[0]?.required).toBe(true);
  });

  it('throws when requireImage is called for an unregistered asset', () => {
    const registry = new AssetRegistry();
    expect(() => registry.requireImage('non_existent')).toThrow(/non_existent/);
  });
});
