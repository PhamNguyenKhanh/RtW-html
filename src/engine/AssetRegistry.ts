export type ImageAsset = CanvasImageSource;

export interface SilentAudioPlaceholder {
  readonly kind: 'silent-placeholder';
}

export type AudioAsset = AudioBuffer | HTMLAudioElement | SilentAudioPlaceholder;

export class AssetRegistry {
  private readonly images = new Map<string, ImageAsset>();
  private readonly audio = new Map<string, AudioAsset>();
  private readonly placeholders = new Set<string>();

  public registerImage(id: string, asset: ImageAsset, isPlaceholder = false): void {
    this.images.set(id, asset);
    if (isPlaceholder) {
      this.placeholders.add(id);
    } else {
      this.placeholders.delete(id);
    }
  }

  public registerAudio(id: string, asset: AudioAsset, isPlaceholder = false): void {
    this.audio.set(id, asset);
    if (isPlaceholder) {
      this.placeholders.add(id);
    } else {
      this.placeholders.delete(id);
    }
  }

  public getImage(id: string): ImageAsset | undefined {
    return this.images.get(id);
  }

  public requireImage(id: string): ImageAsset {
    const asset = this.images.get(id);
    if (!asset) {
      throw new Error(`Missing required image asset in registry: "${id}".`);
    }
    return asset;
  }

  public getAudio(id: string): AudioAsset | undefined {
    return this.audio.get(id);
  }

  public hasImage(id: string): boolean {
    return this.images.has(id);
  }

  public hasAudio(id: string): boolean {
    return this.audio.has(id);
  }

  public isPlaceholder(id: string): boolean {
    return this.placeholders.has(id);
  }

  public clear(): void {
    this.images.clear();
    this.audio.clear();
    this.placeholders.clear();
  }
}
