import type { AssetKind, AssetManifestEntry } from '@/data/asset-manifest';
import type { AssetRegistry, AudioAsset, ImageAsset } from '@/engine/AssetRegistry';

export interface AssetLoadProgress {
  readonly loaded: number;
  readonly total: number;
  readonly ratio: number;
  readonly currentId: string;
}

export interface FailedAssetRecord {
  readonly id: string;
  readonly kind: AssetKind;
  readonly src: string;
  readonly required: boolean;
  readonly reason: string;
}

export interface AssetLoadReport {
  readonly total: number;
  readonly loadedCount: number;
  readonly failed: readonly FailedAssetRecord[];
  readonly placeholdersUsed: readonly string[];
  readonly requiredReady: boolean;
}

export interface AssetLoaderAdapters {
  readonly loadImage: (src: string, timeoutMs: number) => Promise<ImageAsset>;
  readonly loadAudio: (src: string, timeoutMs: number) => Promise<AudioAsset>;
  readonly createImagePlaceholder?: (id: string) => ImageAsset;
  readonly createAudioPlaceholder?: (id: string) => AudioAsset;
}

export interface AssetLoadOptions {
  readonly registry: AssetRegistry;
  readonly isDev: boolean;
  readonly timeoutMs?: number;
  readonly onProgress?: (progress: AssetLoadProgress) => void;
}

const DEFAULT_TIMEOUT_MS = 10_000;

export class AssetLoader {
  private readonly adapters: AssetLoaderAdapters;

  constructor(adapters: AssetLoaderAdapters) {
    this.adapters = adapters;
  }

  public async loadManifest(
    manifest: readonly AssetManifestEntry[],
    options: AssetLoadOptions,
  ): Promise<AssetLoadReport> {
    const total = manifest.length;
    const timeoutMs =
      options.timeoutMs && options.timeoutMs > 0 ? options.timeoutMs : DEFAULT_TIMEOUT_MS;

    if (total === 0) {
      return {
        total: 0,
        loadedCount: 0,
        failed: [],
        placeholdersUsed: [],
        requiredReady: true,
      };
    }

    let completed = 0;
    let loadedCount = 0;
    let requiredReady = true;
    const failed: FailedAssetRecord[] = [];
    const placeholdersUsed: string[] = [];

    const tasks = manifest.map(async (entry) => {
      const isRequired = entry.required !== false;

      try {
        if (entry.kind === 'image') {
          const image = await this.adapters.loadImage(entry.src, timeoutMs);
          options.registry.registerImage(entry.id, image, false);
        } else {
          const audio = await this.adapters.loadAudio(entry.src, timeoutMs);
          options.registry.registerAudio(entry.id, audio, false);
        }
        loadedCount += 1;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        failed.push({
          id: entry.id,
          kind: entry.kind,
          src: entry.src,
          required: isRequired,
          reason,
        });

        if (options.isDev) {
          this.registerDevPlaceholder(entry, options.registry, placeholdersUsed);
        } else if (isRequired) {
          requiredReady = false;
        }
      } finally {
        completed += 1;
        options.onProgress?.({
          loaded: completed,
          total,
          ratio: completed / total,
          currentId: entry.id,
        });
      }
    });

    await Promise.all(tasks);

    return {
      total,
      loadedCount,
      failed,
      placeholdersUsed,
      requiredReady,
    };
  }

  private registerDevPlaceholder(
    entry: AssetManifestEntry,
    registry: AssetRegistry,
    placeholdersUsed: string[],
  ): void {
    if (entry.kind === 'image' && this.adapters.createImagePlaceholder) {
      registry.registerImage(entry.id, this.adapters.createImagePlaceholder(entry.id), true);
      placeholdersUsed.push(entry.id);
      return;
    }

    if (entry.kind === 'audio') {
      const placeholder: AudioAsset = this.adapters.createAudioPlaceholder
        ? this.adapters.createAudioPlaceholder(entry.id)
        : { kind: 'silent-placeholder' };
      registry.registerAudio(entry.id, placeholder, true);
      placeholdersUsed.push(entry.id);
    }
  }
}

export function formatAssetLoadReport(report: AssetLoadReport): string {
  if (report.failed.length === 0) {
    return `All ${report.total} assets loaded successfully.`;
  }

  const lines = [
    `Asset Load Report: ${report.loadedCount}/${report.total} loaded, ${report.failed.length} failed.`,
  ];

  for (const item of report.failed) {
    const tag = item.required ? 'REQUIRED' : 'OPTIONAL';
    lines.push(`- [${tag}] ${item.id} (${item.kind}) @ ${item.src}: ${item.reason}`);
  }

  if (report.placeholdersUsed.length > 0) {
    lines.push(`Dev placeholders used: ${report.placeholdersUsed.join(', ')}`);
  }

  return lines.join('\n');
}
