export type AssetKind = 'image' | 'audio';

export interface AssetManifestEntry {
  readonly id: string;
  readonly kind: AssetKind;
  readonly src: string;
  readonly required?: boolean;
}

export const CORE_ASSET_MANIFEST: readonly AssetManifestEntry[] = [
  {
    id: 'player_actor3',
    kind: 'image',
    src: '/assets/Character/Actor3.png',
    required: true,
  },
] as const;
