import type {
  AncestorNodeData,
  GeoCoordinate,
  HoloSceneData,
  HoloSceneId,
  MapPinData,
} from '../types.ts';

/**
 * Calibrated transatlantic & continental map bounds covering:
 * Pacific Northwest (Portland OR ~122.7W) to Constantinople (~28.9E),
 * and Austin TX / Sicily (~30N) to Colchester / Normandy / Aachen (~52N).
 */
export const ATLAS_BOUNDS = {
  lngMin: -127.0,
  lngMax: 34.0,
  latMin: 24.0,
  latMax: 61.0,
} as const;

/** Projects real-world (lat, lng) into normalized [0..1] map UV space. */
export function projectLatLngToUV(
  lat: number,
  lng: number
): {u: number; v: number} {
  const u = Math.min(
    0.985,
    Math.max(
      0.015,
      (lng - ATLAS_BOUNDS.lngMin) / (ATLAS_BOUNDS.lngMax - ATLAS_BOUNDS.lngMin)
    )
  );
  const v = Math.min(
    0.985,
    Math.max(
      0.015,
      (lat - ATLAS_BOUNDS.latMin) / (ATLAS_BOUNDS.latMax - ATLAS_BOUNDS.latMin)
    )
  );
  return {u, v};
}

/** Formats decimal degrees into crisp ASCII/degree GPS coordinate labels (no missing glyphs). */
export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

/**
 * Seven real-time 3D holographic narration chapters grounded directly in
 * Jason Sprouse's monograph "Eye of Providence" (Chapters 0–10).
 */
export const HOLO_SCENES: HoloSceneData[] = [
  {
    id: 'holo-byzantine-keep',
    chapterTag: 'Eye of Providence | Ch. 0–1',
    title: 'Byzantine Crucible & Norman Keep',
    eraSpan: '839 – 1130',
    accentColor: 0x34d399,
    accentHex: '#34d399',
    summary:
      'From the Varangian Guard in Constantinople and the 1066 Papal Banner to Eudo Dapifer’s Colchester Castle Keep and William de Pirou’s survival of the 1120 White Ship wreck.',
    narration:
      'Chapter One of Eye of Providence: The Byzantine Crucible and Norman Keep, eight thirty-nine to eleven thirty. Forged between Constantinople’s Varangian Guard and the consecrated Papal Banner of ten sixty-six, the de Préaux and de Pirou stewards established Europe’s largest Norman stone keep at Colchester Castle and anchored Anglo-Norman crown accountability across the English Channel.',
    primaryLat: 51.8906,
    primaryLng: 0.903,
    primaryPlace: 'Colchester Keep | Constantinople | Pirou',
    linkedEpochId: 'epoch-01',
    highlightedPinIds: ['pin-constantinople', 'pin-pirou', 'pin-colchester'],
  },
  {
    id: 'holo-templar-gisors',
    chapterTag: 'Eye of Providence | Ch. 2',
    title: 'Gisors Templar Fortress & Conduit',
    eraSpan: '1119 – 1324',
    accentColor: 0x38bdf8,
    accentHex: '#38bdf8',
    summary:
      'Templar Castellan Robert de Pirou guarding Gisors, the pan-European Templar letter-of-credit clearinghouse, Osbert de Préaux’s Exeter–Rouen wool trade, and the 1204 Gidleigh partition hedge.',
    narration:
      'Chapter Two: Gisors Templar Fortress and the Cross-Channel Conduit, eleven nineteen to thirteen twenty-four. Entrusted by King Henry the Second with the strategic border fortress of Gisors, Templar Robert de Pirou linked Norman finance with Somerset estates, while Osbert de Préaux channeled Dartmoor fleece through Exeter Quay to Rouen and Peter de Préaux hedged Normandy’s twelve oh-four fall by localizing the family in Devon.',
    primaryLat: 49.2808,
    primaryLng: 1.7745,
    primaryPlace: 'Gisors Castle | Exeter Quay | Gidleigh',
    linkedEpochId: 'epoch-02',
    highlightedPinIds: ['pin-gisors', 'pin-exeter', 'pin-gidleigh'],
  },
  {
    id: 'holo-atlantic-spheres',
    chapterTag: 'Eye of Providence | Ch. 3–4',
    title: 'Tudor Charters & Five-Nation Spheres',
    eraSpan: '1492 – 1650',
    accentColor: 0xa78bfa,
    accentHex: '#a78bfa',
    summary:
      'Tudor statecraft from Stephen Vaughan’s Antwerp credit and Walsingham’s maritime intelligence to five-nation Atlantic charters and the 1638 Glover–Dunster printing press at Harvard.',
    narration:
      'Chapters Three and Four: Tudor Statecraft and Five-Nation Atlantic Spheres, fourteen ninety-two to sixteen fifty. As five European empires competed for legal seisin across the Atlantic, Exeter Mayor Richard Prouz married diplomat Stephen Vaughan’s daughter Anne, London Vintry merchants expanded Thames shipping, and Elizabeth Harris Glover carried British North America’s first printing press to Cambridge, Massachusetts in sixteen thirty-eight.',
    primaryLat: 51.5111,
    primaryLng: -0.0933,
    primaryPlace: 'London Vintry | Exeter | Harvard MA',
    linkedEpochId: 'epoch-05',
    highlightedPinIds: ['pin-exeter', 'pin-london', 'pin-harvard'],
  },
  {
    id: 'holo-chesapeake-patent',
    chapterTag: 'Eye of Providence | Ch. 5',
    title: 'Chesapeake Gentry & Tilghman Patent',
    eraSpan: '1632 – 1785',
    accentColor: 0x2dd4bf,
    accentHex: '#2dd4bf',
    summary:
      'The 1632 Maryland Palatinate Charter, headright patents of Prouse Parke and Sprouse His Fortune along the Choptank River, Tilghman Island, and Sir Robert Eden’s 1776 transfer to Gov. Thomas Johnson.',
    narration:
      'Chapter Five: Transatlantic Gentry Networks and Maryland Revolutionary Statecraft, sixteen thirty-two to seventeen eighty-five. Under Maryland’s headright system, George Prouse patented Prouse Parke and Sprouse His Fortune on the Choptank River alongside Robert Prous and Charles Hill, binding the Chesapeake gentry syndicate of Calvert, Eden, Tilghman, and Governor Thomas Johnson through the peaceful seventeen seventy-six transfer of sovereignty.',
    primaryLat: 38.7745,
    primaryLng: -76.0763,
    primaryPlace: 'Choptank River & Tilghman Island, MD',
    linkedEpochId: 'epoch-06',
    highlightedPinIds: ['pin-exeter', 'pin-talbot', 'pin-philadelphia'],
  },
  {
    id: 'holo-venus-transit',
    chapterTag: 'Eye of Providence | Ch. 6',
    title: '1769 Transit of Venus & Newport Tower',
    eraSpan: '1600 – 1800',
    accentColor: 0xfbbf24,
    accentHex: '#fbbf24',
    summary:
      'Archaeoastronomy of Newport Tower’s winter solstice reddish oval keystone, Maskelyne’s lunar distances, and John Ewing’s letter to Benjamin Franklin honoring Thomas Coombs’s 1769 Transit of Venus station.',
    narration:
      'Chapter Six: Celestial Navigation, the Seventeen Sixty-Nine Transit of Venus, and Newport Tower. Inside Touro Park in Newport, winter solstice light aligns through an arched granite window onto a reddish oval keystone marking Venus, echoing the Philadelphia Observatory parallax readings where astronomer John Ewing credited Thomas Coombs Senior and Junior in his dispatch to Benjamin Franklin.',
    primaryLat: 41.4869,
    primaryLng: -71.3095,
    primaryPlace: 'Touro Park Newport RI | Philadelphia PA',
    linkedEpochId: 'epoch-06',
    highlightedPinIds: ['pin-newport', 'pin-philadelphia', 'pin-talbot'],
  },
  {
    id: 'holo-great-seal',
    chapterTag: 'Eye of Providence | Ch. 7',
    title: 'Secret Orders & The 1782 Great Seal',
    eraSpan: '1430 – 1800',
    accentColor: 0x60a5fa,
    accentHex: '#60a5fa',
    summary:
      'From the Order of the Golden Fleece and Templar-to-Masonic guild lineages through Benjamin Franklin’s Lodge of the Nine Sisters to the 1782 Great Seal and the 600-year Briewer–Hill kinship loop.',
    narration:
      'Chapter Seven: Chivalric Orders, Maritime Intelligence, and the Seventeen Eighty-Two Great Seal. Tracing symbolic continuity from the Golden Fleece and Gisors Templars through Franklin’s Lodge of the Nine Sisters, the radiant Eye of Providence crowns a six-century institutional and kinship architecture spanning Devon, Chesapeake Bay, Tennessee, Illinois, and the Texas Capitol cornerstone.',
    primaryLat: 39.9496,
    primaryLng: -75.1503,
    primaryPlace: 'Philadelphia | Austin TX | Marion Co. IL',
    linkedEpochId: 'epoch-09',
    highlightedPinIds: [
      'pin-gidleigh',
      'pin-talbot',
      'pin-philadelphia',
      'pin-illinois',
      'pin-austin',
    ],
  },
  {
    id: 'holo-industrial-rail',
    chapterTag: 'Eye of Providence | Ch. 8–10',
    title: 'Ohio Company, Patents & Rail Corridors',
    eraSpan: '1747 – 1880+',
    accentColor: 0xfb923c,
    accentHex: '#fb923c',
    summary:
      'Western land surveys from the Ohio Company to Petersburg’s 1840 plat, William T. Sprouse’s 1839 Occidental Steel Plow Patent #6179 alongside Lincoln, and transcontinental rail-port corridors reaching Portland, Oregon.',
    narration:
      'Chapters Eight through Ten: The Ohio Company, Federal Patents, and Transcontinental Rail Corridors, seventeen forty-seven to eighteen eighty and beyond. Following the straight latitudinal trek to Robertson County, Tennessee and Lincoln’s Illinois frontier, William T. Sprouse secured Patent six-one-seven-nine for the self-scouring Occidental Steel Plow, heralding America’s railway and Pacific port network culminating in Portland, Oregon.',
    primaryLat: 40.0117,
    primaryLng: -89.8473,
    primaryPlace: 'Menard Co. IL | Robertson Co. TN | Portland OR',
    linkedEpochId: 'epoch-08',
    highlightedPinIds: [
      'pin-talbot',
      'pin-robertson',
      'pin-illinois',
      'pin-austin',
      'pin-portland',
    ],
  },
];

export const HOLO_SCENE_BY_ID: Record<HoloSceneId, HoloSceneData> =
  HOLO_SCENES.reduce(
    (acc, scene) => {
      acc[scene.id] = scene;
      return acc;
    },
    {} as Record<HoloSceneId, HoloSceneData>
  );

/**
 * Sixteen interactive 3D real-world coordinate pins rendered directly on the
 * Native 3D VR Transatlantic Holo-Map Table.
 */
export const ATLAS_MAP_PINS: MapPinData[] = [
  {
    id: 'pin-constantinople',
    label: 'Constantinople',
    era: '839 – 1050',
    lat: 41.0082,
    lng: 28.9784,
    region: 'Byzantine Empire',
    accentColor: 0x34d399,
    accentHex: '#34d399',
    linkedEpochId: 'epoch-01',
    holoSceneId: 'holo-byzantine-keep',
    summary: 'Varangian Guard & Byzantine maritime crucible (Ch. 0–1).',
  },
  {
    id: 'pin-palermo',
    label: 'Palermo, Sicily',
    era: '1061 – 1110',
    lat: 38.1157,
    lng: 13.3615,
    region: 'Norman Mediterranean',
    accentColor: 0x34d399,
    accentHex: '#34d399',
    linkedEpochId: 'epoch-01',
    holoSceneId: 'holo-byzantine-keep',
    summary: 'Hauteville Papal Banner theatre & King Sigurd reception.',
  },
  {
    id: 'pin-pirou',
    label: 'Chateau de Pirou',
    era: '1066 – 1120',
    lat: 49.1622,
    lng: -1.5736,
    region: 'Cotentin, Normandy',
    accentColor: 0x34d399,
    accentHex: '#34d399',
    linkedEpochId: 'epoch-01',
    holoSceneId: 'holo-byzantine-keep',
    summary: 'Ancestral seat of Royal Dapifer William de Pirou.',
  },
  {
    id: 'pin-gisors',
    label: 'Gisors Castle',
    era: '1158 – 1204',
    lat: 49.2808,
    lng: 1.7745,
    region: 'Norman Vexin, France',
    accentColor: 0x38bdf8,
    accentHex: '#38bdf8',
    linkedEpochId: 'epoch-02',
    holoSceneId: 'holo-templar-gisors',
    summary: 'Templar border fortress guarded by Robert de Pirou.',
  },
  {
    id: 'pin-colchester',
    label: 'Colchester Keep',
    era: '1087 – 1096',
    lat: 51.8906,
    lng: 0.903,
    region: 'Essex, England',
    accentColor: 0x34d399,
    accentHex: '#34d399',
    linkedEpochId: 'epoch-01',
    holoSceneId: 'holo-byzantine-keep',
    summary: 'Eudo Dapifer’s Norman stone keep atop Roman foundations.',
  },
  {
    id: 'pin-london',
    label: 'London Vintry Ward',
    era: '1121 – 1666',
    lat: 51.5111,
    lng: -0.0933,
    region: 'Thames Wharves, England',
    accentColor: 0xa78bfa,
    accentHex: '#a78bfa',
    linkedEpochId: 'epoch-05',
    holoSceneId: 'holo-atlantic-spheres',
    summary: 'Adeliza Precept, Vintry merchants & Prous-Hill partnership.',
  },
  {
    id: 'pin-exeter',
    label: 'Exeter Quay & Guildhall',
    era: '1180 – 1602',
    lat: 50.7184,
    lng: -3.5339,
    region: 'Devon, England',
    accentColor: 0xa78bfa,
    accentHex: '#a78bfa',
    linkedEpochId: 'epoch-05',
    holoSceneId: 'holo-atlantic-spheres',
    summary: 'Cross-Channel wool hub, 1st Sword Bearer & Mayor Richard Prouz.',
  },
  {
    id: 'pin-gidleigh',
    label: 'Gidleigh & Chagford',
    era: '1224 – 1480',
    lat: 50.6736,
    lng: -3.8686,
    region: 'Dartmoor, Devon',
    accentColor: 0x2dd4bf,
    accentHex: '#2dd4bf',
    linkedEpochId: 'epoch-03',
    holoSceneId: 'holo-templar-gisors',
    summary: 'Gidleigh Castle Keep, Waye Barton & Stannary tin coinage.',
  },
  {
    id: 'pin-harvard',
    label: 'Cambridge / Harvard',
    era: '1638',
    lat: 42.3736,
    lng: -71.1097,
    region: 'Massachusetts Bay',
    accentColor: 0xa78bfa,
    accentHex: '#a78bfa',
    linkedEpochId: 'epoch-05',
    holoSceneId: 'holo-atlantic-spheres',
    summary: 'Elizabeth Harris Glover’s 1638 printing press & Dunster-Appleton line.',
  },
  {
    id: 'pin-newport',
    label: 'Newport Tower',
    era: 'c. 1677',
    lat: 41.4869,
    lng: -71.3095,
    region: 'Touro Park, Rhode Island',
    accentColor: 0xfbbf24,
    accentHex: '#fbbf24',
    linkedEpochId: 'epoch-06',
    holoSceneId: 'holo-venus-transit',
    summary: 'Winter solstice sunlight illuminating the Venus reddish oval keystone.',
  },
  {
    id: 'pin-philadelphia',
    label: 'Philadelphia Observatory',
    era: '1769 – 1782',
    lat: 39.9496,
    lng: -75.1503,
    region: 'Pennsylvania',
    accentColor: 0xfbbf24,
    accentHex: '#fbbf24',
    linkedEpochId: 'epoch-06',
    holoSceneId: 'holo-venus-transit',
    summary: '1769 Transit of Venus (Ewing, Franklin, Coombs) & 1782 Great Seal.',
  },
  {
    id: 'pin-talbot',
    label: 'Talbot Co. & Tilghman Is.',
    era: '1659 – 1814',
    lat: 38.7745,
    lng: -76.0763,
    region: 'Chesapeake Bay, Maryland',
    accentColor: 0x2dd4bf,
    accentHex: '#2dd4bf',
    linkedEpochId: 'epoch-06',
    holoSceneId: 'holo-chesapeake-patent',
    summary: 'Prouse Parke, Sprouse His Fortune & Maryland Revolutionary nexus.',
  },
  {
    id: 'pin-robertson',
    label: 'Robertson Co. & Greenbrier',
    era: '1796 – 1980',
    lat: 36.5092,
    lng: -86.885,
    region: 'Tennessee',
    accentColor: 0x60a5fa,
    accentHex: '#60a5fa',
    linkedEpochId: 'epoch-07',
    holoSceneId: 'holo-industrial-rail',
    summary: 'Westward latitudinal corridor, Mayor Granville & Sen. John D. Sprouse.',
  },
  {
    id: 'pin-illinois',
    label: 'Petersburg & Kinmundy',
    era: '1832 – 1886',
    lat: 39.42,
    lng: -89.38,
    region: 'Menard & Marion Co., IL',
    accentColor: 0xfb923c,
    accentHex: '#fb923c',
    linkedEpochId: 'epoch-08',
    holoSceneId: 'holo-industrial-rail',
    summary: 'Lincoln’s company, 1839 Plow Patent #6179 & 1880 600-Yr Hill Loop.',
  },
  {
    id: 'pin-austin',
    label: 'Texas State Capitol',
    era: '1885',
    lat: 30.2747,
    lng: -97.7404,
    region: 'Austin, Texas',
    accentColor: 0x4ade80,
    accentHex: '#4ade80',
    linkedEpochId: 'epoch-09',
    holoSceneId: 'holo-great-seal',
    summary: 'Judge Z.E. Coombes lays the ceremonial 1885 Texas Capitol cornerstone.',
  },
  {
    id: 'pin-portland',
    label: 'Portland, Oregon',
    era: '1908 – 1993',
    lat: 45.5152,
    lng: -122.6784,
    region: 'Pacific Northwest',
    accentColor: 0xfde047,
    accentHex: '#fde047',
    linkedEpochId: 'epoch-10',
    holoSceneId: 'holo-industrial-rail',
    summary: 'Sprouse-Reitz 300+ store transpacific retail apex (943-year continuum).',
  },
];

export interface AtlasArcDef {
  id: string;
  fromPinId: string;
  toPinId: string;
  color: number;
  holoSceneIds: HoloSceneId[];
  height: number;
}

/** Historic geodesic migration & institutional corridors spanning the 3D map table. */
export const ATLAS_MIGRATION_ARCS: AtlasArcDef[] = [
  {
    id: 'arc-byz-sicily',
    fromPinId: 'pin-constantinople',
    toPinId: 'pin-palermo',
    color: 0x34d399,
    holoSceneIds: ['holo-byzantine-keep'],
    height: 0.08,
  },
  {
    id: 'arc-sicily-pirou',
    fromPinId: 'pin-palermo',
    toPinId: 'pin-pirou',
    color: 0x34d399,
    holoSceneIds: ['holo-byzantine-keep'],
    height: 0.1,
  },
  {
    id: 'arc-pirou-colchester',
    fromPinId: 'pin-pirou',
    toPinId: 'pin-colchester',
    color: 0x34d399,
    holoSceneIds: ['holo-byzantine-keep'],
    height: 0.06,
  },
  {
    id: 'arc-gisors-exeter',
    fromPinId: 'pin-gisors',
    toPinId: 'pin-exeter',
    color: 0x38bdf8,
    holoSceneIds: ['holo-templar-gisors'],
    height: 0.07,
  },
  {
    id: 'arc-exeter-gidleigh',
    fromPinId: 'pin-exeter',
    toPinId: 'pin-gidleigh',
    color: 0x2dd4bf,
    holoSceneIds: ['holo-templar-gisors'],
    height: 0.045,
  },
  {
    id: 'arc-london-harvard',
    fromPinId: 'pin-london',
    toPinId: 'pin-harvard',
    color: 0xa78bfa,
    holoSceneIds: ['holo-atlantic-spheres'],
    height: 0.19,
  },
  {
    id: 'arc-exeter-talbot',
    fromPinId: 'pin-exeter',
    toPinId: 'pin-talbot',
    color: 0xfbbf24,
    holoSceneIds: [
      'holo-atlantic-spheres',
      'holo-chesapeake-patent',
      'holo-venus-transit',
      'holo-great-seal',
    ],
    height: 0.22,
  },
  {
    id: 'arc-newport-philly',
    fromPinId: 'pin-newport',
    toPinId: 'pin-philadelphia',
    color: 0xfbbf24,
    holoSceneIds: ['holo-venus-transit', 'holo-great-seal'],
    height: 0.065,
  },
  {
    id: 'arc-talbot-robertson',
    fromPinId: 'pin-talbot',
    toPinId: 'pin-robertson',
    color: 0x60a5fa,
    holoSceneIds: [
      'holo-chesapeake-patent',
      'holo-venus-transit',
      'holo-industrial-rail',
    ],
    height: 0.095,
  },
  {
    id: 'arc-robertson-illinois',
    fromPinId: 'pin-robertson',
    toPinId: 'pin-illinois',
    color: 0xfb923c,
    holoSceneIds: ['holo-industrial-rail', 'holo-great-seal'],
    height: 0.075,
  },
  {
    id: 'arc-illinois-austin',
    fromPinId: 'pin-illinois',
    toPinId: 'pin-austin',
    color: 0x4ade80,
    holoSceneIds: ['holo-great-seal', 'holo-industrial-rail'],
    height: 0.105,
  },
  {
    id: 'arc-illinois-portland',
    fromPinId: 'pin-illinois',
    toPinId: 'pin-portland',
    color: 0xfde047,
    holoSceneIds: ['holo-industrial-rail'],
    height: 0.16,
  },
];

/**
 * Verified real-world GPS coordinates for every ancestor node across all 10 Epochs
 * (50 core lineage nodes + 5 discoverable secret nodes), linked to Eye-of-Providence chapters.
 */
export const NODE_GEO_MAP: Record<string, GeoCoordinate> = {
  // Epoch I (1050–1154)
  'e1-1': {
    lat: 50.9114,
    lng: 0.4875,
    placeLabel: 'Battle Abbey / Hastings',
    region: 'Normandy -> Sussex, England',
    holoSceneId: 'holo-byzantine-keep',
  },
  'e1-2': {
    lat: 51.8906,
    lng: 0.903,
    placeLabel: 'Colchester Castle Keep',
    region: 'Essex, England',
    holoSceneId: 'holo-byzantine-keep',
  },
  'e1-3': {
    lat: 48.5503,
    lng: -1.0453,
    placeLabel: 'Savigny-le-Vieux Abbey',
    region: 'Avranches, Normandy',
    holoSceneId: 'holo-byzantine-keep',
  },
  'e1-4': {
    lat: 49.6708,
    lng: -1.2647,
    placeLabel: 'Barfleur & Westminster',
    region: 'Cotentin Channel Crossing',
    holoSceneId: 'holo-byzantine-keep',
  },
  'e1-5': {
    lat: 51.1322,
    lng: -2.9488,
    placeLabel: 'Chedzoy Manor',
    region: 'Somerset, England',
    holoSceneId: 'holo-byzantine-keep',
  },
  'e1-secret': {
    lat: 49.1622,
    lng: -1.5736,
    placeLabel: 'Chateau de Pirou & Rome',
    region: 'Cotentin Peninsula, Normandy',
    holoSceneId: 'holo-byzantine-keep',
  },

  // Epoch II (1154–1215)
  'e2-1': {
    lat: 49.2808,
    lng: 1.7745,
    placeLabel: 'Chateau de Gisors',
    region: 'Norman Vexin, France',
    holoSceneId: 'holo-templar-gisors',
  },
  'e2-2': {
    lat: 50.7184,
    lng: -3.5339,
    placeLabel: 'Exeter Quay -> Rouen',
    region: 'Devon / Seine Wool Conduit',
    holoSceneId: 'holo-templar-gisors',
  },
  'e2-3': {
    lat: 32.0543,
    lng: 34.7516,
    placeLabel: 'Joppa (Jaffa) Coast',
    region: 'Third Crusade Levant',
    holoSceneId: 'holo-templar-gisors',
  },
  'e2-4': {
    lat: 49.4432,
    lng: 1.0999,
    placeLabel: 'Rouen -> Channel Islands',
    region: 'Normandy / Devon Partition',
    holoSceneId: 'holo-templar-gisors',
  },
  'e2-5': {
    lat: 51.4995,
    lng: -0.1248,
    placeLabel: 'Westminster Curia Regis',
    region: 'London, England',
    holoSceneId: 'holo-templar-gisors',
  },

  // Epoch III (1216–1316)
  'e3-1': {
    lat: 50.6725,
    lng: -3.8414,
    placeLabel: 'Chagford Bridge, River Teign',
    region: 'Dartmoor, Devon',
    holoSceneId: 'holo-templar-gisors',
  },
  'e3-2': {
    lat: 50.7236,
    lng: -3.5318,
    placeLabel: 'Exeter Justices Itinerant',
    region: 'Devon (Briewer / Hill Root)',
    holoSceneId: 'holo-great-seal',
  },
  'e3-3': {
    lat: 50.7753,
    lng: 6.0839,
    placeLabel: 'Aachen Imperial Cathedral',
    region: 'Rhineland / Dartmoor Link',
    holoSceneId: 'holo-templar-gisors',
  },
  'e3-4': {
    lat: 50.7256,
    lng: -3.5269,
    placeLabel: 'Rougemont Castle, Exeter',
    region: 'High Sheriff of Devon',
    holoSceneId: 'holo-templar-gisors',
  },
  'e3-5': {
    lat: 50.6736,
    lng: -3.8842,
    placeLabel: 'Gidleigh Castle Keep',
    region: 'Dartmoor, Devon',
    holoSceneId: 'holo-templar-gisors',
  },
  'e3-secret': {
    lat: 48.8566,
    lng: 2.3522,
    placeLabel: 'Paris & Aachen Arbitration',
    region: 'Treaty of Paris (1259)',
    holoSceneId: 'holo-templar-gisors',
  },

  // Epoch IV (1316–1500)
  'e4-1': {
    lat: 50.6731,
    lng: -3.8419,
    placeLabel: 'Chagford Parish',
    region: 'Dartmoor, Devon',
    holoSceneId: 'holo-templar-gisors',
  },
  'e4-2': {
    lat: 50.6778,
    lng: -3.8285,
    placeLabel: 'Waye Barton Manor',
    region: 'River Teign, Devon',
    holoSceneId: 'holo-templar-gisors',
  },
  'e4-3': {
    lat: 50.6738,
    lng: -3.8405,
    placeLabel: 'Chagford Stannary Town',
    region: 'Devon Tin Coinage Court',
    holoSceneId: 'holo-templar-gisors',
  },
  'e4-4': {
    lat: 51.2015,
    lng: -4.0273,
    placeLabel: 'Combe Martin Mines',
    region: 'North Devon Coast',
    holoSceneId: 'holo-atlantic-spheres',
  },
  'e4-5': {
    lat: 50.7184,
    lng: -3.5339,
    placeLabel: 'Exeter Quay',
    region: 'Devon Maritime Gateway',
    holoSceneId: 'holo-atlantic-spheres',
  },

  // Epoch V (1500–1642)
  'e5-1': {
    lat: 51.5362,
    lng: 0.0814,
    placeLabel: 'Barking Manor Court',
    region: 'Essex, England',
    holoSceneId: 'holo-atlantic-spheres',
  },
  'e5-2': {
    lat: 50.7232,
    lng: -3.5326,
    placeLabel: 'Exeter Guildhall',
    region: 'Devon, England',
    holoSceneId: 'holo-atlantic-spheres',
  },
  'e5-3': {
    lat: 50.7228,
    lng: -3.5335,
    placeLabel: 'Exeter & Antwerp Dispatch',
    region: 'Tudor Civic Diplomacy',
    holoSceneId: 'holo-atlantic-spheres',
  },
  'e5-4': {
    lat: 51.5111,
    lng: -0.0933,
    placeLabel: 'St. Martin in the Vintry',
    region: 'Thames Wharves, London',
    holoSceneId: 'holo-atlantic-spheres',
  },
  'e5-5': {
    lat: 42.3736,
    lng: -71.1097,
    placeLabel: 'Harvard Yard, Cambridge',
    region: 'Massachusetts Bay Colony',
    holoSceneId: 'holo-atlantic-spheres',
  },
  'e5-secret': {
    lat: 42.3744,
    lng: -71.1169,
    placeLabel: 'Cambridge Press | Guild Chain',
    region: 'Massachusetts / Devon Axis',
    holoSceneId: 'holo-atlantic-spheres',
  },

  // Epoch VI (1642–1775)
  'e6-1': {
    lat: 38.7745,
    lng: -76.0763,
    placeLabel: 'Choptank River, Talbot Co.',
    region: 'Eastern Shore, Maryland',
    holoSceneId: 'holo-chesapeake-patent',
  },
  'e6-2': {
    lat: 38.5293,
    lng: -76.9753,
    placeLabel: 'Port Tobacco, Charles Co.',
    region: 'Southern Maryland',
    holoSceneId: 'holo-chesapeake-patent',
  },
  'e6-3': {
    lat: 38.7743,
    lng: -76.0766,
    placeLabel: 'Easton / Talbot Court',
    region: 'Talbot County, Maryland',
    holoSceneId: 'holo-chesapeake-patent',
  },
  'e6-4': {
    lat: 41.4869,
    lng: -71.3095,
    placeLabel: 'Touro Park, Newport Tower',
    region: 'Newport, Rhode Island',
    holoSceneId: 'holo-venus-transit',
  },
  'e6-5': {
    lat: 39.9496,
    lng: -75.1503,
    placeLabel: 'State House Observatory',
    region: 'Philadelphia, Pennsylvania',
    holoSceneId: 'holo-venus-transit',
  },
  'e6-secret': {
    lat: 41.4869,
    lng: -71.3095,
    placeLabel: 'Newport -> Philadelphia Axis',
    region: '1769 Transit of Venus',
    holoSceneId: 'holo-venus-transit',
  },

  // Epoch VII (1775–1830)
  'e7-1': {
    lat: 38.9784,
    lng: -76.4922,
    placeLabel: 'Annapolis & Caroline Co.',
    region: 'Maryland Statehouse',
    holoSceneId: 'holo-chesapeake-patent',
  },
  'e7-2': {
    lat: 38.8842,
    lng: -75.8316,
    placeLabel: 'Caroline Co., Maryland',
    region: 'Sprouse-Appleton Union',
    holoSceneId: 'holo-chesapeake-patent',
  },
  'e7-3': {
    lat: 36.5092,
    lng: -86.885,
    placeLabel: 'Springfield, Robertson Co.',
    region: 'Cumberland Basin, Tennessee',
    holoSceneId: 'holo-industrial-rail',
  },
  'e7-4': {
    lat: 36.5448,
    lng: -86.9936,
    placeLabel: 'Cedar Hill / Wessyngton',
    region: 'Robertson County, Tennessee',
    holoSceneId: 'holo-industrial-rail',
  },
  'e7-5': {
    lat: 38.7043,
    lng: -76.3341,
    placeLabel: 'Tilghman Island Wharves',
    region: 'Chesapeake Bay, Maryland',
    holoSceneId: 'holo-chesapeake-patent',
  },

  // Epoch VIII (1831–1865)
  'e8-1': {
    lat: 41.8428,
    lng: -89.4795,
    placeLabel: 'Dixon’s Ferry / Rock River',
    region: 'Northern Illinois Frontier',
    holoSceneId: 'holo-industrial-rail',
  },
  'e8-2': {
    lat: 40.0117,
    lng: -89.8473,
    placeLabel: 'Sangamon / Menard Forge',
    region: 'Central Illinois (Patent #6179)',
    holoSceneId: 'holo-industrial-rail',
  },
  'e8-3': {
    lat: 40.0117,
    lng: -89.8473,
    placeLabel: 'Petersburg Town Square',
    region: 'Menard County, Illinois',
    holoSceneId: 'holo-industrial-rail',
  },
  'e8-4': {
    lat: 38.8899,
    lng: -77.0091,
    placeLabel: 'U.S. Capitol & Petersburg',
    region: 'Washington D.C. / Illinois',
    holoSceneId: 'holo-great-seal',
  },
  'e8-5': {
    lat: 38.7717,
    lng: -88.8478,
    placeLabel: 'Kinmundy, Marion County',
    region: 'Southern Illinois',
    holoSceneId: 'holo-industrial-rail',
  },

  // Epoch IX (1866–1910)
  'e9-1': {
    lat: 38.627,
    lng: -88.9456,
    placeLabel: 'Salem / Marion County',
    region: 'Illinois (1880 Census Loop)',
    holoSceneId: 'holo-great-seal',
  },
  'e9-2': {
    lat: 30.2747,
    lng: -97.7404,
    placeLabel: 'Texas State Capitol',
    region: 'Austin, Texas',
    holoSceneId: 'holo-great-seal',
  },
  'e9-3': {
    lat: 38.7717,
    lng: -88.8478,
    placeLabel: 'Kinmundy Prairie Town',
    region: 'Marion County, Illinois',
    holoSceneId: 'holo-industrial-rail',
  },
  'e9-4': {
    lat: 36.5092,
    lng: -86.885,
    placeLabel: 'Springfield, Robertson Co.',
    region: 'Tennessee',
    holoSceneId: 'holo-industrial-rail',
  },
  'e9-5': {
    lat: 45.5152,
    lng: -122.6784,
    placeLabel: 'Portland, Oregon',
    region: 'Pacific Northwest',
    holoSceneId: 'holo-industrial-rail',
  },
  'e9-secret': {
    lat: 38.627,
    lng: -88.9456,
    placeLabel: 'Marion Co. | 600-Yr Closure',
    region: 'Devon -> MD -> Illinois',
    holoSceneId: 'holo-great-seal',
  },

  // Epoch X (1911–1993)
  'e10-1': {
    lat: 36.4281,
    lng: -86.8031,
    placeLabel: 'Greenbrier Town Center',
    region: 'Robertson County, Tennessee',
    holoSceneId: 'holo-industrial-rail',
  },
  'e10-2': {
    lat: 36.4284,
    lng: -86.8027,
    placeLabel: 'Greenbrier Historical Museum',
    region: 'Robertson County, Tennessee',
    holoSceneId: 'holo-industrial-rail',
  },
  'e10-3': {
    lat: 36.1659,
    lng: -86.7844,
    placeLabel: 'Tennessee State Capitol',
    region: 'Nashville, Tennessee',
    holoSceneId: 'holo-industrial-rail',
  },
  'e10-4': {
    lat: 45.5231,
    lng: -122.6765,
    placeLabel: 'Sprouse-Reitz HQ, Portland',
    region: 'American West & Pacific Rim',
    holoSceneId: 'holo-industrial-rail',
  },
  'e10-5': {
    lat: 45.5152,
    lng: -122.6784,
    placeLabel: 'Portland, Oregon',
    region: '943-Year Living Archive',
    holoSceneId: 'holo-industrial-rail',
  },
};

const FALLBACK_GEO: GeoCoordinate = {
  lat: 50.7184,
  lng: -3.5339,
  placeLabel: 'Exeter Quay, Devon',
  region: 'Transatlantic Lineage Axis',
  holoSceneId: 'holo-atlantic-spheres',
};

/** Resolves guaranteed real-world GPS coordinates for any tree node. */
export function getNodeGeo(node: AncestorNodeData): GeoCoordinate {
  return node.geo ?? NODE_GEO_MAP[node.id] ?? FALLBACK_GEO;
}

/**
 * Simplified historic continental coastlines (pairs of [lng, lat]) used to render
 * both the high-resolution 3D VR Transatlantic Map Table and the tree node hover
 * mini-map radar cleanly with zero external tile dependencies.
 */
export const CONTINENT_POLYGONS: Array<Array<[number, number]>> = [
  // North America (West Coast -> Canada -> New England -> Chesapeake -> Florida -> Gulf/Texas -> Baja)
  [
    [-126.5, 55.0],
    [-124.2, 48.5],
    [-124.5, 42.0],
    [-122.4, 37.8],
    [-117.1, 32.5],
    [-109.0, 24.0],
    [-97.5, 25.8],
    [-95.0, 29.5],
    [-90.0, 29.2],
    [-84.5, 30.0],
    [-82.0, 25.2],
    [-80.1, 25.8],
    [-81.3, 31.2],
    [-75.5, 35.2],
    [-76.2, 38.8],
    [-74.0, 40.7],
    [-70.0, 41.9],
    [-66.5, 44.8],
    [-60.0, 46.2],
    [-53.0, 47.5],
    [-59.0, 52.5],
    [-66.0, 58.0],
    [-79.0, 55.0],
    [-82.0, 51.5],
    [-92.0, 57.0],
    [-110.0, 60.5],
    [-126.5, 60.5],
  ],
  // Great Britain
  [
    [-5.6, 50.1],
    [-3.5, 50.6],
    [1.4, 51.1],
    [1.7, 52.6],
    [0.0, 53.5],
    [-1.8, 55.6],
    [-2.0, 57.6],
    [-5.2, 58.5],
    [-5.8, 56.0],
    [-4.5, 54.5],
    [-4.8, 51.7],
  ],
  // Ireland
  [
    [-10.1, 51.6],
    [-6.2, 52.2],
    [-5.8, 54.6],
    [-8.5, 55.2],
    [-10.2, 53.6],
  ],
  // Western & Central Europe (Iberia -> France/Normandy -> Low Countries -> Germany -> Denmark)
  [
    [-9.2, 37.0],
    [-5.5, 36.0],
    [-0.5, 38.3],
    [3.2, 42.4],
    [7.5, 43.8],
    [9.0, 44.4],
    [12.5, 45.4],
    [14.0, 44.0],
    [19.5, 40.5],
    [23.8, 37.8],
    [26.5, 40.5],
    [29.0, 41.2],
    [34.0, 41.5],
    [34.0, 60.8],
    [21.0, 60.5],
    [18.0, 54.5],
    [10.2, 54.8],
    [8.2, 57.0],
    [7.8, 53.6],
    [4.2, 52.1],
    [1.8, 50.9],
    [-1.6, 49.6],
    [-4.6, 48.4],
    [-1.5, 43.4],
    [-9.0, 43.0],
  ],
  // Italian Peninsula
  [
    [8.9, 44.4],
    [11.0, 42.3],
    [15.6, 38.0],
    [18.4, 40.1],
    [16.0, 41.8],
    [13.5, 43.6],
    [12.4, 45.4],
  ],
  // Sicily
  [
    [12.5, 37.8],
    [15.6, 38.2],
    [15.1, 36.7],
    [13.4, 37.3],
  ],
  // Anatolia (Western Turkey / Constantinople South)
  [
    [26.2, 39.8],
    [29.1, 41.0],
    [34.0, 41.4],
    [34.0, 36.2],
    [27.2, 36.8],
  ],
  // Scandinavia (South Norway & Sweden)
  [
    [5.2, 59.0],
    [10.8, 59.2],
    [12.8, 55.5],
    [18.8, 59.4],
    [20.5, 61.0],
    [5.0, 61.0],
  ],
  // North Africa Coastline (Maghreb)
  [
    [-10.0, 30.0],
    [-5.8, 35.8],
    [3.0, 36.8],
    [10.8, 37.0],
    [15.0, 32.2],
    [25.0, 31.6],
    [33.5, 31.2],
    [33.5, 24.0],
    [-10.0, 24.0],
  ],
];
