export type HarpVariant = 'G-Harp' | 'Y-Harp';

export type BoothMotifType =
  | 'keep'
  | 'templar'
  | 'crown'
  | 'stannary'
  | 'press'
  | 'solstice'
  | 'corridor'
  | 'plow'
  | 'keystone'
  | 'globe';

export type HoloSceneId =
  | 'holo-byzantine-keep'
  | 'holo-templar-gisors'
  | 'holo-atlantic-spheres'
  | 'holo-chesapeake-patent'
  | 'holo-venus-transit'
  | 'holo-great-seal'
  | 'holo-industrial-rail';

export interface GeoCoordinate {
  lat: number;
  lng: number;
  placeLabel: string;
  region: string;
  holoSceneId: HoloSceneId;
}

export interface HoloSceneData {
  id: HoloSceneId;
  chapterTag: string;
  title: string;
  eraSpan: string;
  accentColor: number;
  accentHex: string;
  summary: string;
  narration: string;
  primaryLat: number;
  primaryLng: number;
  primaryPlace: string;
  linkedEpochId: string;
  highlightedPinIds: string[];
}

export interface MapPinData {
  id: string;
  label: string;
  era: string;
  lat: number;
  lng: number;
  region: string;
  accentColor: number;
  accentHex: string;
  linkedEpochId: string;
  holoSceneId: HoloSceneId;
  summary: string;
}

export interface AncestorNodeData {
  id: string;
  name: string;
  era: string;
  location: string;
  surnameVariant: string;
  role: string;
  biography: string;
  narration: string;
  /** Normalized tree tier (0 = root, 1 = trunk fork, 2 = bough, 3 = crown) */
  tier: number;
  /** Local offset relative to the tree base (in meters) */
  localPos: [number, number, number];
  /** Parent node id within this tree, or null for root */
  parentId: string | null;
  /** Pentatonic scale index for harp harmonic playback */
  noteIndex: number;
  /** Optional real-world GPS location metadata for rollover tooltips and 3D atlas sync */
  geo?: GeoCoordinate;
}

export interface GenerationalBoothData {
  id: string;
  roman: string;
  shortLabel: string;
  title: string;
  eraSpan: string;
  sourceCitation: string;
  accentHex: string;
  accentColor: number;
  motifType: BoothMotifType;
  motifLabel: string;
  /** True if one of the 6 hidden woodland Harps unlocks an esoteric Discussion #56 layer here */
  hasHiddenRelic?: boolean;
  /** True if this booth includes a quick button to launch the virtual Newport Tower Solstice Transit */
  hasSolsticeAction?: boolean;
  summary: string;
  eraNarration: string;
  /** World coordinates of the booth center in the outdoor forest clearing */
  worldPosition: [number, number, number];
  /** Facing angle (radians around Y) pointing inward toward the central sanctuary */
  facingY: number;
  /** World position offset used when focusing this booth */
  viewpointOffset: [number, number, number];
  nodes: AncestorNodeData[];
}

export interface HarpCatalogItem {
  id: string;
  name: string;
  variant: HarpVariant;
  edition: string;
  priceCredits: number;
  harmonicKey: string;
  symbolism: string;
  colorHex: string;
  colorValue: number;
  emissiveValue: number;
  purchasedBy: string | null;
}

export interface NPEProfile {
  id: string;
  designation: string;
  title: string;
  focusBoothId: string;
  preferredHarp: HarpVariant;
  accentColor: number;
  accentHex: string;
  reflection: string;
  initialBudget: number;
}

export interface HarpPurchaseEvent {
  timestamp: string;
  npeDesignation: string;
  harpName: string;
  variant: HarpVariant;
  priceCredits: number;
  boothInspiration: string;
}

export type NPEState =
  | 'WANDERING_TO_BOOTH'
  | 'STUDYING_TREE'
  | 'APPROACHING_SANCTUARY'
  | 'PURCHASING_HARP'
  | 'CELEBRATING';

export type RelicEffectTheme = 'aurora' | 'sunburst';

export interface ForestRelicData {
  id: string;
  name: string;
  variant: HarpVariant;
  effectTheme: RelicEffectTheme;
  locationLabel: string;
  worldPosition: [number, number, number];
  /** Facing angle pointing back toward the clearing / viewer overlook */
  facingY: number;
  /** Booth id this relic unlocks, or 'sanctuary' for the central Eye of Providence card */
  linkedTargetId: string;
  harmonicKey: string;
  colorHex: string;
  colorValue: number;
  emissiveValue: number;
  /** Hidden Eye of Providence (Discussion #56) narrative chapter unlocked upon acquisition */
  secretTitle: string;
  secretKicker: string;
  secretBody: string;
  secretNarration: string;
  /** Optional secret glowing node materialized onto the linked booth's 3D family tree */
  secretTreeNode?: AncestorNodeData;
}
