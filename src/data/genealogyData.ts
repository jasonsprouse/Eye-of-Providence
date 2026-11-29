import type {
  ForestRelicData,
  GenerationalBoothData,
  HarpCatalogItem,
  NPEProfile,
} from '../types.ts';

/** Center of the Grand 10-Epoch Forest Circle (aligned with Eye of Providence Sanctuary). */
export const CIRCLE_CENTER_X = 0;
export const CIRCLE_CENTER_Z = -2.0;
export const BOOTH_CIRCLE_RADIUS = 9.4;

function boothRingPlacement(index: number, total = 10): {
  worldPosition: [number, number, number];
  facingY: number;
} {
  // Start Epoch I at front-left-southwest and proceed clockwise around the full 360-degree forest circle
  const angle = Math.PI * 0.72 + (index / total) * Math.PI * 2;
  const x = Number(
    (CIRCLE_CENTER_X + Math.cos(angle) * BOOTH_CIRCLE_RADIUS).toFixed(2)
  );
  const z = Number(
    (CIRCLE_CENTER_Z + Math.sin(angle) * BOOTH_CIRCLE_RADIUS).toFixed(2)
  );
  const facingY = Math.atan2(CIRCLE_CENTER_X - x, CIRCLE_CENTER_Z - z);
  return {worldPosition: [x, 0, z], facingY};
}

function shrineRingPlacement(
  angleRad: number,
  radius = 12.6
): {worldPosition: [number, number, number]; facingY: number} {
  const x = Number((CIRCLE_CENTER_X + Math.cos(angleRad) * radius).toFixed(2));
  const z = Number((CIRCLE_CENTER_Z + Math.sin(angleRad) * radius).toFixed(2));
  const facingY = Math.atan2(CIRCLE_CENTER_X - x, CIRCLE_CENTER_Z - z);
  return {worldPosition: [x, 0, z], facingY};
}

const P1 = boothRingPlacement(0);
const P2 = boothRingPlacement(1);
const P3 = boothRingPlacement(2);
const P4 = boothRingPlacement(3);
const P5 = boothRingPlacement(4);
const P6 = boothRingPlacement(5);
const P7 = boothRingPlacement(6);
const P8 = boothRingPlacement(7);
const P9 = boothRingPlacement(8);
const P10 = boothRingPlacement(9);

/**
 * Ten dedicated Epoch Presentation Booths synthesized directly from:
 * - GitHub Discussion #57: Master Ancestral Lineage Chart (Epochs I–X, 1050–1993)
 * - GitHub Discussion #56: The Eye of Providence: Esoteric Statecraft, Guild Transmission,
 *   and Transatlantic Kinship Networks (1066–1880)
 */
export const GENERATIONAL_BOOTHS: GenerationalBoothData[] = [
  {
    id: 'epoch-01',
    roman: 'I',
    shortLabel: 'I',
    title: 'Anglo-Norman Inception',
    eraSpan: '1050 – 1154',
    sourceCitation: 'Discussion #57 | Epoch I & Discussion #56 §1.1',
    accentHex: '#34d399',
    accentColor: 0x34d399,
    motifType: 'keep',
    motifLabel: 'Colchester Stone Keep',
    hasHiddenRelic: true,
    summary:
      'Conquest under the Papal Banner, Colchester Castle Keep under Eudo Dapifer, and William de Pirou surviving the 1120 White Ship disaster.',
    eraNarration:
      'Epoch One: Anglo-Norman Inception, ten fifty to eleven fifty-four. Under the consecrated Papal Banner of ten sixty-six, Eudo de Préaux—Royal Seneschal known as Eudo Dapifer—built Colchester Castle, Europe’s largest Norman keep, directly over the Roman Temple of Claudius. Across the Channel, William de Pirou witnessed King Henry the First’s Savigny charter and survived the eleven twenty White Ship disaster, proved by Queen Adeliza’s royal precept and the eleven thirty Pipe Roll.',
    ...P1,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e1-1',
        name: '1066 | Vexillum Sancti Petri',
        era: '1066',
        location: 'Normandy → Hastings',
        surnameVariant: 'de Préaux / de Pirou',
        role: 'Papal Banner Conquest',
        biography:
          'Pope Alexander II dispatches the Papal Banner for England alongside the Norman conquest of Sicily, elevating senior Norman stewards.',
        narration:
          'In ten sixty-six, Pope Alexander the Second dispatched the Papal Banner, placing the senior de Préaux and de Pirou families inside the Anglo-Norman royal circle.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 0,
      },
      {
        id: 'e1-2',
        name: '1087 | Colchester Castle Keep',
        era: '1086 – 1096',
        location: 'Colchester, Essex',
        surnameVariant: 'Eudo Dapifer (de Préaux)',
        role: 'Stone Masonry Origin',
        biography:
          'Eudo Dapifer constructs Europe’s largest Norman stone keep atop Roman temple foundations and endows St. John’s Abbey in 1096.',
        narration:
          'In ten eighty-seven, Eudo Dapifer directed the building of Colchester Castle keep—the first link in an eight-century guild masonry tradition—and founded St. John’s Abbey.',
        tier: 1,
        localPos: [-0.36, 1.24, 0.1],
        parentId: 'e1-1',
        noteIndex: 2,
      },
      {
        id: 'e1-3',
        name: '1113 | Savigny Abbey Charter',
        era: 'March 7, 1113',
        location: 'Avranches, Normandy',
        surnameVariant: 'Willelmus de Pirou',
        role: 'Royal Steward',
        biography:
          'Lord of Château de Pirou witnesses King Henry I’s foundation charter for the Abbey of the Holy Trinity at Savigny.',
        narration:
          'On March seventh, eleven thirteen, William de Pirou witnessed King Henry the First’s Savigny Abbey charter as royal dapifer.',
        tier: 2,
        localPos: [0.35, 1.44, -0.05],
        parentId: 'e1-1',
        noteIndex: 4,
      },
      {
        id: 'e1-4',
        name: '1121 | Queen Adeliza Precept',
        era: '1120 – 1123',
        location: 'London & Barfleur',
        surnameVariant: 'Gulielmus Pirou Dapifer',
        role: 'White Ship Survival Proof',
        biography:
          'Charter signed beneath Queen Adeliza proves William de Pirou survived the November 1120 White Ship wreck off Barfleur.',
        narration:
          'After the eleven twenty White Ship tragedy, a royal charter signed beneath Queen Adeliza provides forensic proof that William de Pirou survived.',
        tier: 3,
        localPos: [-0.14, 1.88, 0.12],
        parentId: 'e1-2',
        noteIndex: 6,
      },
      {
        id: 'e1-5',
        name: '1130 | Pipe Roll & Chedzoy',
        era: '1130 – 1140s',
        location: 'Exchequer & Somerset',
        surnameVariant: 'de Pirou Barony',
        role: 'Crown Accountability',
        biography:
          'William de Pirou accounts across counties in the sole surviving Pipe Roll of Henry I, anchoring Alfred and Alexander at Chedzoy Manor.',
        narration:
          'In eleven thirty, William de Pirou appears in the sole surviving Exchequer Pipe Roll of Henry the First, anchoring the Anglo-Norman barony in Somerset.',
        tier: 3,
        localPos: [0.4, 1.92, 0.12],
        parentId: 'e1-3',
        noteIndex: 7,
      },
    ],
  },
  {
    id: 'epoch-02',
    roman: 'II',
    shortLabel: 'II',
    title: 'Templars & Cross-Channel Partition',
    eraSpan: '1154 – 1215',
    sourceCitation: 'Discussion #57 | Epoch II & Discussion #56 §1.2',
    accentHex: '#38bdf8',
    accentColor: 0x38bdf8,
    motifType: 'templar',
    motifLabel: 'Gisors Templar Compass',
    summary:
      'Robert de Pirou guards Gisors for the Templars, Osbert de Préaux opens Exeter–Rouen wool conduits, and Peter de Préaux executes the 1204 partition hedge.',
    eraNarration:
      'Epoch Two: The Crusader Era, Templar Castles, and the Cross-Channel Partition, eleven fifty-four to twelve fifteen. Templar Castellan Robert de Pirou held the border fortress of Gisors and received Stoneleigh and Warminster from Henry the Second. Sir Osbert de Préaux opened wool conduits from Dartmoor to Rouen, William de Préaux saved Richard the Lionheart at Joppa, and in twelve oh-four Peter de Préaux localized his line in Devon while his brother kept French Préaux—followed in twelve oh-seven by the earliest royal plea roll record of le Pruz.',
    ...P2,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e2-1',
        name: '1160 | Templar Castellan of Gisors',
        era: '1158 – 1161',
        location: 'Gisors, Norman Vexin',
        surnameVariant: 'Robert de Pirou',
        role: 'Knights Templar Escrow',
        biography:
          'King Henry II entrusts border fortress Gisors to Templar Robert de Pirou, rewarding him with Stoneleigh and Warminster manors.',
        narration:
          'In eleven sixty, Templar Castellan Robert de Pirou guarded the strategic Vexin fortress of Gisors and earned baronial estates at Stoneleigh and Warminster.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 1,
      },
      {
        id: 'e2-2',
        name: '1180 | Exeter–Rouen Wool Conduit',
        era: '1180',
        location: 'Dartmoor → Exeter Quay → Rouen',
        surnameVariant: 'Osbert de Préaux',
        role: 'Cross-Channel Trade',
        biography:
          'Osbert de Préaux ships raw Dartmoor fleece via Exeter Quay directly to hydraulic fulling mills and dye works at Préaux and Darnétal.',
        narration:
          'By eleven eighty, Sir Osbert de Préaux linked Dartmoor sheep manors through Exeter Quay to water-powered fulling mills along the rivers of Préaux.',
        tier: 1,
        localPos: [-0.38, 1.24, 0.1],
        parentId: 'e2-1',
        noteIndex: 3,
      },
      {
        id: 'e2-3',
        name: '1191 | Battle of Joppa Rescue',
        era: 'September 1191',
        location: 'Joppa, Third Crusade',
        surnameVariant: 'William de Préaux',
        role: 'Crusader Vanguard',
        biography:
          'During a Saracen ambush near Joppa, William de Préaux draws enemy fire to save King Richard I Coeur de Lion.',
        narration:
          'During the Third Crusade in eleven ninety-one, William de Préaux risked capture near Joppa to shield King Richard the Lionheart from ambush.',
        tier: 2,
        localPos: [0.36, 1.46, -0.06],
        parentId: 'e2-1',
        noteIndex: 5,
      },
      {
        id: 'e2-4',
        name: '1204 | Fall of Rouen Hedge',
        era: '1200 – 1204',
        location: 'Rouen, Channel Islands & Devon',
        surnameVariant: 'Peter & John de Préaux',
        role: 'Dual-Jurisdiction Strategy',
        biography:
          'Warden Peter de Préaux defends Rouen then settles in Devon via Mary de Vernon, while brother John retains continental Préaux.',
        narration:
          'When Normandy fell in twelve oh-four, Peter de Préaux moved to Devon through marriage to Mary de Vernon while his brother John preserved the French barony.',
        tier: 3,
        localPos: [-0.16, 1.88, 0.12],
        parentId: 'e2-2',
        noteIndex: 7,
      },
      {
        id: 'e2-5',
        name: '1207 | Earliest "le Pruz" Roll',
        era: '1207 (9 John)',
        location: 'Curia Regis Rolls, England',
        surnameVariant: 'Richard le Pruz',
        role: 'Documentary Milestone',
        biography:
          'Richard le Pruz appears in the Curia Regis Rolls—the earliest known appearance of the le Pruz spelling in English royal courts.',
        narration:
          'In twelve oh-seven, Richard le Pruz entered the Curia Regis Rolls, marking the earliest recorded le Pruz spelling in English royal judicial archives.',
        tier: 3,
        localPos: [0.42, 1.92, 0.14],
        parentId: 'e2-3',
        noteIndex: 8,
      },
    ],
  },
  {
    id: 'epoch-03',
    roman: 'III',
    shortLabel: 'III',
    title: 'Gidleigh Castle & Imperial Crown',
    eraSpan: '1216 – 1316',
    sourceCitation: 'Discussion #57 | Epoch III & Discussion #56 §1.2, §2.2',
    accentHex: '#fbbf24',
    accentColor: 0xf59e0b,
    motifType: 'crown',
    motifLabel: 'Imperial Crown & Loop Root',
    hasHiddenRelic: true,
    summary:
      'Chagford Bridge, the 1228 Kideleg Briewer alliance launching the 600-year Hill/Brewster loop, Richard of Cornwall’s 1256 Imperial crown, and High Sheriff Sir William II.',
    eraNarration:
      'Epoch Three: The Baronial Heyday of Gidleigh Castle, High Sheriffs, and the Imperial Election, twelve sixteen to thirteen sixteen. Chagford Bridge united the Dartmoor manors in twelve twenty-four. In twelve twenty-eight, the Kideleg lawsuit joined William le Pruz with Alice de Kideleg of the Briewer fee—beginning the six-hundred-year Hill and Brewster kinship loop. Following the Dartmoor perambulation with Richard of Cornwall—elected King of the Romans in twelve fifty-six—Sir William le Pruz rose to High Sheriff of Devon and erected Gidleigh Castle keep.',
    ...P3,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e3-1',
        name: '1224 | Chagford Bridge Seisin',
        era: '1224',
        location: 'River Teign, Dartmoor',
        surnameVariant: 'le Prouz',
        role: 'Granite Escarpment Link',
        biography:
          'Chagford Bridge physically connects the Prouz manors of Chagford, Throwleigh, and Gidleigh across the River Teign.',
        narration:
          'In twelve twenty-four, Chagford Bridge spanned the River Teign, binding the granite upland manors of Chagford, Throwleigh, and Gidleigh.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 0,
      },
      {
        id: 'e3-2',
        name: '1228 | Kideleg Lawsuit (Loop Root)',
        era: 'June 30, 1228',
        location: 'Exeter Justices Itinerant',
        surnameVariant: 'William le Pruz & Alice de Kideleg',
        role: '600-Year Briewer/Hill Anchor',
        biography:
          'Consolidation of William Brewer’s Kideleg fee initiates the 600-year Briewer / Brewster / Hill marital loop confirmed in 1880 Illinois.',
        narration:
          'On June thirtieth, twelve twenty-eight, the Kideleg settlement united William le Pruz with the Briewer fee—opening the six-hundred-year Hill and Brewster kinship loop.',
        tier: 1,
        localPos: [-0.38, 1.25, 0.1],
        parentId: 'e3-1',
        noteIndex: 3,
      },
      {
        id: 'e3-3',
        name: '1256 | King of the Romans',
        era: '1240 – 1259',
        location: 'Dartmoor → Aachen',
        surnameVariant: 'Richard of Cornwall',
        role: 'Papal Imperial Arbitration',
        biography:
          'Dartmoor perambulation partner Richard of Cornwall is crowned King of the Romans at Aachen (1257) ahead of the 1259 Treaty of Paris.',
        narration:
          'After perambulating Dartmoor in twelve forty, Richard of Cornwall was crowned King of the Romans at Aachen in twelve fifty-seven, paving the diplomatic path to the Treaty of Paris.',
        tier: 2,
        localPos: [0.36, 1.46, -0.06],
        parentId: 'e3-1',
        noteIndex: 5,
      },
      {
        id: 'e3-4',
        name: '1269 | High Sheriff of Devon',
        era: '1269 – 1270',
        location: 'Devonshire County Apex',
        surnameVariant: 'Sir William II le Pruz',
        role: 'Royal Judicial Authority',
        biography:
          'Sir William II le Pruz reaches the summit of Devonshire governance as High Sheriff of Devon under Henry III.',
        narration:
          'In twelve sixty-nine, Sir William the Second le Pruz reached the pinnacle of county authority as High Sheriff of Devon.',
        tier: 3,
        localPos: [-0.14, 1.88, 0.12],
        parentId: 'e3-2',
        noteIndex: 7,
      },
      {
        id: 'e3-5',
        name: '1300 | Gidleigh Castle Keep',
        era: 'c. 1281 – 1316',
        location: 'Gidleigh, Dartmoor',
        surnameVariant: 'Sir William III le Prouz',
        role: 'Fortified Granite Seat',
        biography:
          'Sir William III le Prouz appears at the Devon Eyre and erects Gidleigh Castle’s stone keep, continuing the guild masonry lineage.',
        narration:
          'Around thirteen hundred, Sir William the Third le Prouz built the granite keep of Gidleigh Castle, extending the family’s stone masonry legacy.',
        tier: 3,
        localPos: [0.42, 1.92, 0.12],
        parentId: 'e3-3',
        noteIndex: 9,
      },
    ],
  },
  {
    id: 'epoch-04',
    roman: 'IV',
    shortLabel: 'IV',
    title: 'Stannary & Guild Mechanics',
    eraSpan: '1316 – 1500',
    sourceCitation: 'Discussion #57 | Epoch IV & Discussion #56 §2.1',
    accentHex: '#2dd4bf',
    accentColor: 0x14b8a6,
    motifType: 'stannary',
    motifLabel: 'Chagford Stannary Tin Seal',
    summary:
      'Patrilineal continuity in Chagford after the 1316 Gidleigh partition, acquisition of Waye Barton Manor, and Stannary tin smelting & coinage.',
    eraNarration:
      'Epoch Four: The Stannary and Guild Mechanics Era, thirteen sixteen to fifteen hundred. When Gidleigh Castle passed through heiress Alice le Prouz de Moels in thirteen sixteen, the male line endured in Chagford parish. Through the landmark thirteen forty-five Deed of Release, William Prouz secured Waye Barton Manor on the River Teign—anchoring Chagford Stannary tin streaming, smelting, and coinage, culminating in the birth of Lawrence Prouz in fourteen eighty.',
    ...P4,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e4-1',
        name: '1316 | Gidleigh Partition',
        era: '1316 – 1328',
        location: 'Gidleigh & Chagford, Devon',
        surnameVariant: 'Alice de Moels | William of Chagford',
        role: 'Cadet Patrilineage',
        biography:
          'Gidleigh passes to heiress Alice (le Prouz) de Moels while nephew William le Prouz sustains the patrilineal line in Chagford.',
        narration:
          'In thirteen sixteen, Gidleigh Castle passed through heiress Alice de Moels, while nephew William le Prouz carried the male patriline forward in Chagford.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 2,
      },
      {
        id: 'e4-2',
        name: '1345 | Waye Barton Deed of Release',
        era: '1345',
        location: 'Waye Manor, River Teign',
        surnameVariant: 'William Prouz',
        role: 'Manorial Anchor',
        biography:
          'Formal conveyance of Waye Barton Manor along the River Teign establishes the family’s multi-century Stannary headquarters.',
        narration:
          'In thirteen forty-five, a landmark Deed of Release conveyed Waye Barton Manor along the River Teign to William Prouz.',
        tier: 1,
        localPos: [-0.36, 1.25, 0.1],
        parentId: 'e4-1',
        noteIndex: 4,
      },
      {
        id: 'e4-3',
        name: 'Stannary Tin Metallurgy',
        era: '14th – 15th C.',
        location: 'Chagford Stannary Court',
        surnameVariant: 'Prouz Stannary Smiths',
        role: 'Guild Secretion Tier II',
        biography:
          'From Waye Barton, the Chagford branch governed tin streaming, blowing-house smelting, and Crown tin coinage along the Teign.',
        narration:
          'From Waye Barton, the cadet branch governed Chagford Stannary tin smelting and coinage—shifting family guild capital from stone masonry to metallurgy.',
        tier: 2,
        localPos: [0.36, 1.46, -0.05],
        parentId: 'e4-1',
        noteIndex: 6,
      },
      {
        id: 'e4-4',
        name: '1410s | Orchard of Combe Martin',
        era: 'c. 1410 – 1450',
        location: 'Chagford & North Devon',
        surnameVariant: 'John Prouz & Jane Orchard',
        role: 'Silver-Lead Parish Union',
        biography:
          'John Prouz of Chagford and Waye marries Jane Orchard, sole heiress of Combe Martin, expanding coastal and mining holdings.',
        narration:
          'John Prouz of Chagford married Jane Orchard, heiress of Combe Martin, uniting Dartmoor tin valleys with North Devon’s coastal wealth.',
        tier: 3,
        localPos: [-0.14, 1.88, 0.12],
        parentId: 'e4-2',
        noteIndex: 7,
      },
      {
        id: 'e4-5',
        name: '1480 | Lawrence Prouz Born',
        era: '1480',
        location: 'Chagford → Exeter Quay',
        surnameVariant: 'Lawrence Prouz',
        role: 'Bridge to Tudor Exeter',
        biography:
          'Born at Chagford, Lawrence Prouz trains in Devonshire guild mechanics and maritime commerce at Exeter Quay.',
        narration:
          'Born in fourteen eighty at Chagford, Lawrence Prouz trained in guild craft and maritime trade, preparing the family’s ascent in Tudor Exeter.',
        tier: 3,
        localPos: [0.4, 1.92, 0.14],
        parentId: 'e4-3',
        noteIndex: 9,
      },
    ],
  },
  {
    id: 'epoch-05',
    roman: 'V',
    shortLabel: 'V',
    title: 'Tudor Civic Oligarchy & 1638 Press',
    eraSpan: '1500 – 1642',
    sourceCitation: 'Discussion #57 | Epoch V & Discussion #56 §2.1, §3.1',
    accentHex: '#a78bfa',
    accentColor: 0xa78bfa,
    motifType: 'press',
    motifLabel: 'Exeter Sword & 1638 Press',
    hasHiddenRelic: true,
    summary:
      'Barking Rolls "S-" prefix precedent, Exeter’s 1st Sword Bearer, twice-Mayor Richard Prouz & Anne Vaughan Locke, Armada intelligence, and the 1638 Harvard Printing Press.',
    eraNarration:
      'Epoch Five: The Tudor Civic Oligarchy, Royal Diplomacy, and the London Maritime Hub, fifteen hundred to sixteen forty-two. Lawrence Prouz became Exeter’s First Sword Bearer in fifteen thirty-eight, while Bartholomew Prouz’s Barking Rolls set the judicial precedent for the S-prefix. Twice-Mayor and Member of Parliament Richard Prouz wed Anne Vaughan Locke—daughter of Henry the Eighth’s Antwerp diplomat Stephen Vaughan—and coordinated Armada defense with Sir Robert Cecil. In sixteen thirty-eight, Elizabeth Harris Glover carried North America’s first printing press to Massachusetts, uniting with Harvard President Henry Dunster and the Appleton line.',
    ...P5,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e5-1',
        name: '1515 | Barking Rolls "S-" Prefix',
        era: '1512 – 1536',
        location: 'Barking, Essex',
        surnameVariant: 'Bartholomew Prouz',
        role: 'Judicial Orthography',
        biography:
          'Justice of the Peace Bartholomew Prouz appears in Crown Barking manorial rolls documenting early phonetic sibilant shifts.',
        narration:
          'Between fifteen fifteen and fifteen twenty-nine, Justice Bartholomew Prouz’s entries in the Barking Manorial Rolls document an early judicial precedent for the S-prefix.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 0,
      },
      {
        id: 'e5-2',
        name: '1538 | 1st Sword Bearer of Exeter',
        era: '1538',
        location: 'Exeter Guildhall, Devon',
        surnameVariant: 'Lawrence Prouz (1480–1548)',
        role: 'Royal Letters Patent',
        biography:
          'Royal letters patent create the prestigious civic office of Sword Bearer of Exeter for Lawrence Prouz.',
        narration:
          'In fifteen thirty-eight, royal letters patent established the office of First Sword Bearer of the City of Exeter for Lawrence Prouz.',
        tier: 1,
        localPos: [-0.38, 1.24, 0.1],
        parentId: 'e5-1',
        noteIndex: 2,
      },
      {
        id: 'e5-3',
        name: '1578 & 1589 | Mayor Richard Prouz',
        era: '1578 – 1602',
        location: 'Exeter & Parliament',
        surnameVariant: 'Richard Prouz & Anne Vaughan',
        role: 'Civic & Armada Diplomacy',
        biography:
          'Twice Mayor and MP for Exeter; marries diplomat Stephen Vaughan’s daughter Anne Vaughan Locke and corresponds with Sir Robert Cecil on Armada defense.',
        narration:
          'Richard Prouz served twice as Mayor of Exeter and in Parliament, married Tudor diplomat Stephen Vaughan’s daughter Anne, and exchanged naval Armada dispatches with Sir Robert Cecil.',
        tier: 2,
        localPos: [0.36, 1.46, -0.05],
        parentId: 'e5-1',
        noteIndex: 5,
      },
      {
        id: 'e5-4',
        name: '1580–91 | Vintry Ward Merchants',
        era: '1580 – 1591',
        location: 'Thames Wharves, London',
        surnameVariant: 'Thomas & Alice Prouz',
        role: 'London Maritime Hub',
        biography:
          'Citizen and Vintner Thomas Prouz and widow Alice hold St. Martin in the Vintry tenements along the Thames wine shipping wharves.',
        narration:
          'Along the Thames shipping wharves of St. Martin in the Vintry, London vintner Thomas Prouz and widow Alice anchored the family’s metropolitan commercial hub.',
        tier: 3,
        localPos: [-0.14, 1.88, 0.12],
        parentId: 'e5-2',
        noteIndex: 7,
      },
      {
        id: 'e5-5',
        name: '1638 | First Printing Press',
        era: '1638',
        location: 'John of London → Harvard',
        surnameVariant: 'Glover | Dunster | Appleton',
        role: 'Guild Secretion Tier III',
        biography:
          'Elizabeth Harris Glover brings British North America’s first printing press to Massachusetts, wedding Harvard’s 1st President Henry Dunster; daughter Priscilla weds John Appleton.',
        narration:
          'In sixteen thirty-eight, Elizabeth Harris Glover carried North America’s first printing press to Massachusetts, linking Harvard’s founding directly into the Appleton and Sprouse network.',
        tier: 3,
        localPos: [0.42, 1.92, 0.14],
        parentId: 'e5-3',
        noteIndex: 9,
      },
    ],
  },
  {
    id: 'epoch-06',
    roman: 'VI',
    shortLabel: 'VI',
    title: 'Chesapeake & Venus Transit',
    eraSpan: '1642 – 1775',
    sourceCitation: 'Discussion #57 | Epoch VI & Discussion #56 §4.1–4.2',
    accentHex: '#f59e0b',
    accentColor: 0xf59e0b,
    motifType: 'solstice',
    motifLabel: 'Newport Solstice & Venus',
    hasHiddenRelic: true,
    hasSolsticeAction: true,
    summary:
      'Chesapeake land patents (Prouse Parke & Sprouse His Fortune), Robert Prous & Charles Hill, Newport Tower Winter Solstice keystone alignment, and the 1769 Transit of Venus.',
    eraNarration:
      'Epoch Six: Transatlantic Plantation Seisin and Celestial Navigation, sixteen forty-two to seventeen seventy-five. Following Cromwellian displacement, George Prouse patented Prouse Parke and Sprouse His Fortune in Talbot County, Maryland, while London partners Robert Prous and Charles Hill reinforced the Brewster-Briewer kinship loop. In Rhode Island, the c. sixteen seventy-seven Newport Tower aligned winter solstice sunlight onto a reddish oval keystone marking Venus—and in seventeen sixty-nine, John Ewing wrote to Benjamin Franklin citing Thomas Coombs Senior and Junior as key patrons of the Transit of Venus.',
    ...P6,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e6-1',
        name: '1664–67 | Prouse Parke & Fortune',
        era: '1664 – 1667',
        location: 'Choptank River, Talbot Co., MD',
        surnameVariant: 'George Prouse / Sprouse',
        role: 'Chesapeake Patents',
        biography:
          'Maryland grants 300-acre Prouse Parke and 100-acre Sprouse His Fortune—named after the Exeter Merchant Adventurers vessel Fortune.',
        narration:
          'In sixteen sixty-seven, Maryland granted three-hundred-acre Prouse Parke and Sprouse His Fortune—honoring the Exeter Merchant Adventurers’ ship Fortune.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 1,
      },
      {
        id: 'e6-2',
        name: '1666 | Prous & Charles Hill',
        era: '1666 – 1672',
        location: 'Charles County, Maryland',
        surnameVariant: 'Robert Prous & Charles Hill',
        role: 'Kinship Loop Step II',
        biography:
          'London merchant partners Robert Prous and Charles Hill (m. Brewster / Briewer) acquire Chesapeake tracts and execute commercial power of attorney.',
        narration:
          'In sixteen sixty-six, London merchant partners Robert Prous and Charles Hill—linked to the Brewster and Briewer line—forged the second anchor of the six-hundred-year kinship loop.',
        tier: 1,
        localPos: [-0.38, 1.24, 0.1],
        parentId: 'e6-1',
        noteIndex: 3,
      },
      {
        id: 'e6-3',
        name: '1668 | Talbot Wolf Bounty & Alford',
        era: '1668 – 1696',
        location: 'Talbot County, Maryland',
        surnameVariant: 'George & Mary (Alford) Prouse',
        role: 'County Seisin',
        biography:
          'Talbot Court credits George Sprouse with a wolf bounty levy; in 1696 widow Mary Alford Prouse administers the estate with John & Mathias Alford.',
        narration:
          'Maryland records document both George Sprouse and George Prouse in Talbot County, where widow Mary Alford administered his estate in sixteen ninety-six.',
        tier: 2,
        localPos: [0.36, 1.46, -0.05],
        parentId: 'e6-1',
        noteIndex: 5,
      },
      {
        id: 'e6-4',
        name: 'c. 1677 | Newport Tower Solstice',
        era: 'c. 1677',
        location: 'Newport, Rhode Island',
        surnameVariant: 'Reddish Oval Keystone',
        role: 'Venus Celestial Alignment',
        biography:
          'Winter Solstice light enters the arched stone window of Newport Tower, illuminating a reddish oval keystone aligned to Venus.',
        narration:
          'At Newport Tower, winter solstice sunlight streams through the arched aperture onto a reddish oval keystone marking Venus—launch the Virtual Solstice Transit to watch it live.',
        tier: 3,
        localPos: [-0.14, 1.88, 0.12],
        parentId: 'e6-2',
        noteIndex: 7,
      },
      {
        id: 'e6-5',
        name: '1769 | Transit of Venus (Coombs)',
        era: 'Jan 4, 1770 Letter',
        location: 'Philadelphia Observatory',
        surnameVariant: 'Ewing | Franklin | Coombs',
        role: 'Founders Scientific Circle',
        biography:
          'John Ewing’s letter to Benjamin Franklin cites Thomas Coombs Sr. & Jr. as key Philadelphia Observatory patrons for the 1769 Transit of Venus.',
        narration:
          'In his January seventeenth seventy letter to Benjamin Franklin, astronomer John Ewing cited Thomas Coombs Senior and Junior as vital patrons of the Transit of Venus.',
        tier: 3,
        localPos: [0.42, 1.92, 0.14],
        parentId: 'e6-3',
        noteIndex: 10,
      },
    ],
  },
  {
    id: 'epoch-07',
    roman: 'VII',
    shortLabel: 'VII',
    title: 'Revolutionary Crucible & Trek',
    eraSpan: '1775 – 1830',
    sourceCitation: 'Discussion #57 | Epoch VII & Discussion #56 §3.2, §4.1',
    accentHex: '#60a5fa',
    accentColor: 0x3b82f6,
    motifType: 'corridor',
    motifLabel: 'Exeter → MD → TN Axis',
    summary:
      'Maryland’s 1776 sovereignty shift, Tilghman Johnson estate ties, George Sprouse marrying Margaret Appleton (1795), the trek to Robertson County, TN, and War of 1812 raids.',
    eraNarration:
      'Epoch Seven: The Revolutionary Crucible and Westward Trans-Appalachian Trek, seventeen seventy-five to eighteen thirty. As Maryland shifted from Royal Governor Sir Robert Eden to Governor Thomas Johnson in seventeen seventy-six, Tilghman Johnson administered the John Sprouse estate and later defended Tilghman Island in the War of eighteen twelve. In seventeen ninety-five, George Sprouse married Margaret Appleton—weaving the printing-press and Hill lines directly into the family—before trekking along the straight latitudinal corridor from Talbot County to Robertson County, Tennessee, where William T. Sprouse was born in eighteen oh-two.',
    ...P7,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e7-1',
        name: '1776 | Eden to Gov. Thomas Johnson',
        era: '1776 – 1781',
        location: 'Talbot & Caroline Co., MD',
        surnameVariant: 'Tilghman Johnson | Sprouse',
        role: 'Revolutionary Statecraft',
        biography:
          'Royal Governor Sir Robert Eden departs; first elected Governor Thomas Johnson’s kinsman Tilghman Johnson administers the John Prouse/Sprouse estate.',
        narration:
          'In seventeen seventy-six, Maryland transitioned peacefully to Governor Thomas Johnson, whose kinsman Tilghman Johnson administered the John Sprouse estate.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 0,
      },
      {
        id: 'e7-2',
        name: '1795 | George Sprouse & M. Appleton',
        era: '1795',
        location: 'Maryland / Massachusetts Line',
        surnameVariant: 'Sprouse | Appleton | Hill',
        role: 'Kinship Loop Step III',
        biography:
          'George Sprouse (1757–1845) weds Margaret Appleton, uniting the 1638 Glover–Dunster printing press lineage and Appleton–Hill kinship loop.',
        narration:
          'In seventeen ninety-five, George Sprouse married Margaret Appleton, bringing the sixteen thirty-eight Harvard printing press heritage and the Hill alliance directly into the Sprouse branch.',
        tier: 1,
        localPos: [-0.38, 1.24, 0.1],
        parentId: 'e7-1',
        noteIndex: 3,
      },
      {
        id: 'e7-3',
        name: '1796–1800 | Robertson Co., TN Trek',
        era: '1796 – 1800',
        location: 'Great Valley Rd → Cumberland Basin',
        surnameVariant: 'Sprouse & Amos Cohee',
        role: 'Latitudinal Corridor',
        biography:
          'George Sprouse, Margaret Appleton, Sarah Sprouse, and brother-in-law Amos Cohee settle Robertson County, TN along the Exeter–Talbot latitudinal axis.',
        narration:
          'Between seventeen ninety-six and eighteen hundred, George Sprouse and brother-in-law Amos Cohee migrated to Robertson County, Tennessee along the straight Exeter-to-Talbot latitudinal corridor.',
        tier: 2,
        localPos: [0.36, 1.46, -0.05],
        parentId: 'e7-1',
        noteIndex: 5,
      },
      {
        id: 'e7-4',
        name: '1802 | Birth of William T. Sprouse',
        era: '1802',
        location: 'Robertson County, Tennessee',
        surnameVariant: 'William T. Sprouse',
        role: 'Master Gunsmith & Inventor',
        biography:
          'Born in Robertson County, Tennessee beside Wessyngton Plantation; trains as master blacksmith and precision gunsmith.',
        narration:
          'Born in Tennessee in eighteen oh-two, William T. Sprouse mastered precision blacksmithing and gunsmithing before heading to the Illinois frontier.',
        tier: 3,
        localPos: [-0.14, 1.88, 0.12],
        parentId: 'e7-2',
        noteIndex: 7,
      },
      {
        id: 'e7-5',
        name: '1812–14 | Tilghman Island Raids',
        era: '1812 – 1814',
        location: 'Chesapeake Bay, Maryland',
        surnameVariant: 'Talbot Militia & Wharves',
        role: 'Maritime Resilience',
        biography:
          'British forces under Adm. Cockburn raid Tilghman Island; local militia defend the Chesapeake shipping channels and family wharves.',
        narration:
          'During the War of eighteen twelve, Talbot County militia defended Tilghman Island’s shipping wharves against British naval raids.',
        tier: 3,
        localPos: [0.42, 1.92, 0.14],
        parentId: 'e7-3',
        noteIndex: 8,
      },
    ],
  },
  {
    id: 'epoch-08',
    roman: 'VIII',
    shortLabel: 'VIII',
    title: 'Prairie Frontier, Lincoln & Patents',
    eraSpan: '1831 – 1865',
    sourceCitation: 'Discussion #57 | Epoch VIII & Discussion #56 §2.1, §4.3',
    accentHex: '#fb923c',
    accentColor: 0xf97316,
    motifType: 'plow',
    motifLabel: 'Occidental Steel Plow #6179',
    summary:
      'William T. Sprouse in Capt. Abraham Lincoln’s Black Hawk War company, 1839 Occidental Plow Patent #0006179, the 1840 Petersburg survey plat, and Congressman Thomas L. Harris.',
    eraNarration:
      'Epoch Eight: The Prairie Frontier, Abraham Lincoln, Agro-Mechanics, and the Civil War, eighteen thirty-one to eighteen sixty-five. In eighteen thirty-two, William T. Sprouse enlisted in Captain Abraham Lincoln’s Black Hawk War company and was promoted to Regimental Master Gunsmith. In eighteen thirty-nine, he earned U.S. Patent six-one-seven-nine for the self-scouring steel Occidental Plow, while son Robert chained the eighteen forty Petersburg town survey plat. Close kinsman Major Thomas Langrell Harris practiced law beside Lincoln in Petersburg and succeeded Abraham Lincoln in the United States Congress.',
    ...P8,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e8-1',
        name: '1832 | Capt. Lincoln’s Company',
        era: 'April–May 1832',
        location: 'Northern Illinois',
        surnameVariant: 'William T. Sprouse',
        role: 'Regimental Master Gunsmith',
        biography:
          'Enlists in Capt. Abraham Lincoln’s Black Hawk War company and is promoted to regimental staff as Master Gunsmith.',
        narration:
          'In April eighteen thirty-two, William T. Sprouse enlisted under Captain Abraham Lincoln and was promoted to Regimental Master Gunsmith.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 1,
      },
      {
        id: 'e8-2',
        name: '1839 | U.S. Patent #0006179',
        era: '1839',
        location: 'Sangamon / Menard Co., IL',
        surnameVariant: 'Occidental Self-Scouring Plow',
        role: 'Guild Secretion Tier IV',
        biography:
          'William T. Sprouse patents the self-scouring steel Occidental Plow (U.S. Patent #0006179 / #1293), transforming prairie agriculture.',
        narration:
          'In eighteen thirty-nine, William T. Sprouse received U.S. Patent six-one-seven-nine for the self-scouring steel Occidental Plow—culminating centuries of guild mechanics.',
        tier: 1,
        localPos: [-0.38, 1.24, 0.1],
        parentId: 'e8-1',
        noteIndex: 4,
      },
      {
        id: 'e8-3',
        name: '1840 | Petersburg Survey Plat',
        era: 'April 1840',
        location: 'Petersburg, Menard Co., IL',
        surnameVariant: 'Robert Sprouse',
        role: 'Frontier Surveying',
        biography:
          'Son Robert Sprouse executes physical chain measurements for the April 1840 Petersburg town plat in Lincoln’s home county.',
        narration:
          'In April eighteen forty, Robert Sprouse performed the physical chain surveying for the Petersburg town plat in Menard County, Illinois.',
        tier: 2,
        localPos: [0.36, 1.46, -0.05],
        parentId: 'e8-1',
        noteIndex: 6,
      },
      {
        id: 'e8-4',
        name: '1847–48 | Maj. Thomas L. Harris',
        era: '1842 – 1848',
        location: 'Cerro Gordo → U.S. Congress',
        surnameVariant: 'Appleton–Harris Circle',
        role: 'Lincoln’s Successor in House',
        biography:
          'Petersburg law colleague of Lincoln and Cerro Gordo hero; defeats Stephen T. Logan in 1848 to succeed Lincoln in the U.S. House.',
        narration:
          'Major Thomas Langrell Harris practiced law alongside Lincoln in Petersburg, led the charge at Cerro Gordo, and succeeded Abraham Lincoln in Congress in eighteen forty-eight.',
        tier: 3,
        localPos: [-0.14, 1.88, 0.12],
        parentId: 'e8-2',
        noteIndex: 8,
      },
      {
        id: 'e8-5',
        name: '1861–65 | Union Officers',
        era: '1861 – 1865',
        location: 'Illinois Regiments',
        surnameVariant: 'Capt. Wm. Jr. & Lt. George F.',
        role: 'Civil War Leadership',
        biography:
          'William’s sons Capt. William T. Sprouse Jr. (founder of Kinmundy, IL) and Lt. George F. Sprouse serve as Union officers.',
        narration:
          'During the Civil War, brothers Captain William T. Sprouse Junior and Lieutenant George F. Sprouse led Union troops from Illinois.',
        tier: 3,
        localPos: [0.42, 1.92, 0.14],
        parentId: 'e8-3',
        noteIndex: 9,
      },
    ],
  },
  {
    id: 'epoch-09',
    roman: 'IX',
    shortLabel: 'IX',
    title: 'Texas Capitol & 600-Yr Hill Loop',
    eraSpan: '1866 – 1910',
    sourceCitation: 'Discussion #57 | Epoch IX & Discussion #56 §2.2, §4.2',
    accentHex: '#4ade80',
    accentColor: 0x22c55e,
    motifType: 'keystone',
    motifLabel: 'Capitol Keystone & 600-Yr Loop',
    hasHiddenRelic: true,
    summary:
      '1880 U.S. Census empirical proof of the 600-year Hill/Brewster/Briewer loop, Judge Z.E. Coombes laying the 1885 Texas Capitol cornerstone, and next-century leaders born.',
    eraNarration:
      'Epoch Nine: The Gilded Age, the Texas Capitol, and the Six-Hundred-Year Hill Loop, eighteen sixty-six to nineteen ten. The eighteen eighty federal census records Elizabeth Hill’s brother, Squire Hill, living inside the Marion County household of George F. Sprouse—providing empirical proof of a closed marital loop spanning six centuries from twelve twenty-eight Devon. In eighteen eighty-five, Martha Coombs’s cousin Judge Zachariah Ellis Coombes, Grand Master of Texas Masons, laid the ceremonial cornerstone of the Texas State Capitol in Austin.',
    ...P9,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e9-1',
        name: '1880 | 600-Year Hill Loop Proof',
        era: '1880 U.S. Census',
        location: 'Marion County, Illinois',
        surnameVariant: 'George F. Sprouse & Squire Hill',
        role: 'Empirical Loop Closure',
        biography:
          'Squire Hill resides in George F. Sprouse and Elizabeth Hill’s household—closing the 1228 Briewer → 1666 Hill → 1795 Appleton → 1880 census loop.',
        narration:
          'On the eighteen eighty U.S. Census, Squire Hill resided with George F. Sprouse and Elizabeth Hill, empirically verifying six centuries of continuous Briewer, Brewster, and Hill kinship.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 2,
      },
      {
        id: 'e9-2',
        name: '1885 | Texas Capitol Cornerstone',
        era: '1885',
        location: 'Austin, Texas',
        surnameVariant: 'Judge Z.E. Coombes',
        role: 'Grand Master of Texas Masons',
        biography:
          'Zachariah Ellis Coombes (cousin of Martha Coombs Sprouse) presides over the ceremonial cornerstone laying of the Texas State Capitol.',
        narration:
          'In eighteen eighty-five, Judge Zachariah Ellis Coombes—cousin of Martha Coombs and Grand Master of Texas Masons—laid the cornerstone of the Texas State Capitol.',
        tier: 1,
        localPos: [-0.38, 1.24, 0.1],
        parentId: 'e9-1',
        noteIndex: 4,
      },
      {
        id: 'e9-3',
        name: '1880–86 | Kinmundy & Prairie Legacy',
        era: '1880 – 1886',
        location: 'Marion Co. & Kinmundy, IL',
        surnameVariant: 'William Sr. & Capt. William Jr.',
        role: 'Town Founder & Inventor',
        biography:
          'Passing of inventor William T. Sprouse (1880) and Kinmundy town founder Capt. William T. Sprouse Jr. (1886) closes the pioneer generation.',
        narration:
          'The eighteen eighties honored the passing of inventor William T. Sprouse and Kinmundy founder Captain William T. Sprouse Junior.',
        tier: 2,
        localPos: [0.36, 1.46, -0.05],
        parentId: 'e9-1',
        noteIndex: 6,
      },
      {
        id: 'e9-4',
        name: '1904 | Sen. John D. Sprouse Sr.',
        era: '1904',
        location: 'Robertson County, Tennessee',
        surnameVariant: 'John Draughon Sprouse Sr.',
        role: 'Future State Senator',
        biography:
          'Born in Robertson County, Tennessee—destined to lead agricultural transport and banking legislation in the Tennessee State Senate.',
        narration:
          'In nineteen oh-four, future Tennessee State Senator John Draughon Sprouse Senior was born in Robertson County.',
        tier: 3,
        localPos: [-0.14, 1.88, 0.12],
        parentId: 'e9-2',
        noteIndex: 8,
      },
      {
        id: 'e9-5',
        name: '1908 | John Alwyn Sprouse Born',
        era: '1908',
        location: 'Oregon, Pacific Northwest',
        surnameVariant: 'John Alwyn Sprouse',
        role: 'Future Retail Magnate',
        biography:
          'Born in Oregon, preparing the western transpacific chapter of Sprouse-Reitz Stores, Inc.',
        narration:
          'In nineteen oh-eight, John Alwyn Sprouse was born in Oregon, heralding the family’s twentieth-century transpacific retail enterprise.',
        tier: 3,
        localPos: [0.42, 1.92, 0.14],
        parentId: 'e9-3',
        noteIndex: 10,
      },
    ],
  },
  {
    id: 'epoch-10',
    roman: 'X',
    shortLabel: 'X',
    title: 'Modern Governance & Retail Apex',
    eraSpan: '1911 – 1993',
    sourceCitation: 'Discussion #57 | Epoch X (943-Year Completion)',
    accentHex: '#fde047',
    accentColor: 0xeab308,
    motifType: 'globe',
    motifLabel: 'Transpacific Meridian Globe',
    summary:
      'Mayor Granville B. Sprouse’s Greenbrier civic banking, Senator John D. Sprouse Sr. in the Tennessee Senate, and John Alwyn Sprouse leading 300+ Sprouse-Reitz Stores.',
    eraNarration:
      'Epoch Ten: Modern Civic Governance, Legislative Leadership, and Transpacific Retail Logistics, nineteen eleven to nineteen ninety-three. Granville Babbitt Sprouse served as Mayor and Bank Director of Greenbrier, Tennessee, where his residence stands today as the Historical Society Museum. Senator John Draughon Sprouse Senior authored landmark legislation in the Tennessee State Senate, while President and CEO John Alwyn Sprouse grew Sprouse-Reitz Stores past three hundred western department stores with pioneering transpacific supply chains—completing nine hundred forty-three years of documented family history.',
    ...P10,
    viewpointOffset: [0, 0, 2.35],
    nodes: [
      {
        id: 'e10-1',
        name: '1912–40 | Mayor Granville Sprouse',
        era: '1912 – 1940',
        location: 'Greenbrier, Tennessee',
        surnameVariant: 'Granville Babbitt Sprouse',
        role: 'Mayor & Bank Director',
        biography:
          'Serves as Mayor of Greenbrier and Director of Greenbrier Bank while operating a regional dark-fired tobacco prizing house.',
        narration:
          'From nineteen twelve to nineteen forty, Granville Babbitt Sprouse served as Mayor of Greenbrier and Director of the Greenbrier Bank.',
        tier: 0,
        localPos: [0, 0.72, 0],
        parentId: null,
        noteIndex: 0,
      },
      {
        id: 'e10-2',
        name: '1947 | Greenbrier Historic Museum',
        era: '1947',
        location: 'Greenbrier, Tennessee',
        surnameVariant: 'Sprouse Civic Residence',
        role: 'Preserved Public Heritage',
        biography:
          'Following Mayor Granville Sprouse’s passing in 1947, his historic home becomes the Greenbrier Historical Society Museum and Library.',
        narration:
          'In nineteen forty-seven, Mayor Granville Sprouse’s residence became the Greenbrier Historical Society Museum and Library.',
        tier: 1,
        localPos: [-0.38, 1.24, 0.1],
        parentId: 'e10-1',
        noteIndex: 3,
      },
      {
        id: 'e10-3',
        name: '1950s–70s | Tennessee State Senate',
        era: '1950s – 1980',
        location: 'Springfield & Nashville, TN',
        surnameVariant: 'Sen. John D. Sprouse Sr.',
        role: 'Legislative Architect',
        biography:
          'Senator John Draughon Sprouse Sr. (1904–1980) authors landmark Tennessee legislation on agricultural transport and banking.',
        narration:
          'Across the nineteen fifties through seventies, Senator John Draughon Sprouse Senior shaped Tennessee banking and agricultural transport law.',
        tier: 2,
        localPos: [0.36, 1.46, -0.05],
        parentId: 'e10-1',
        noteIndex: 5,
      },
      {
        id: 'e10-4',
        name: '1950s–80 | Sprouse-Reitz Stores',
        era: '1950s – 1980',
        location: 'American West & Pacific Rim',
        surnameVariant: 'John Alwyn Sprouse, CEO',
        role: 'Transpacific Retail Logistics',
        biography:
          'President and CEO John Alwyn Sprouse expands Sprouse-Reitz Stores, Inc. to 300+ western variety stores via transpacific import logistics.',
        narration:
          'As President and CEO, John Alwyn Sprouse scaled Sprouse-Reitz Stores beyond three hundred western department stores using pioneering transpacific import logistics.',
        tier: 3,
        localPos: [-0.14, 1.88, 0.12],
        parentId: 'e10-2',
        noteIndex: 7,
      },
      {
        id: 'e10-5',
        name: '1993 | 943-Year Lineage Apex',
        era: '1050 – 1993',
        location: 'Portland, Oregon → Living Archive',
        surnameVariant: 'Master Lineage Chart',
        role: 'Documented Continuum',
        biography:
          'John Alwyn Sprouse’s passing in Portland marks 943 unbroken documented years from Norman keeps to modern civic and Pacific commerce.',
        narration:
          'Completing nine hundred forty-three years from Norman stone keeps to Portland’s Pacific trade, the lineage now resonates through the Harps of God Sanctuary.',
        tier: 3,
        localPos: [0.42, 1.92, 0.14],
        parentId: 'e10-3',
        noteIndex: 10,
      },
    ],
  },
];

export const INITIAL_HARPS_OF_GOD: HarpCatalogItem[] = [
  {
    id: 'g-harp-01',
    name: 'G-Harp I | Colchester Keep',
    variant: 'G-Harp',
    edition: 'Emerald Edition #01',
    priceCredits: 144,
    harmonicKey: 'D Lydian | 432 Hz',
    symbolism: 'Norman masonry & Préaux meadow origins',
    colorHex: '#34d399',
    colorValue: 0x10b981,
    emissiveValue: 0x065f46,
    purchasedBy: null,
  },
  {
    id: 'y-harp-01',
    name: 'Y-Harp I | Imperial Aachen',
    variant: 'Y-Harp',
    edition: 'Solar Gold #01',
    priceCredits: 216,
    harmonicKey: 'A Celestial | 528 Hz',
    symbolism: '1256 Imperial election & Gidleigh stewardship',
    colorHex: '#fbbf24',
    colorValue: 0xf59e0b,
    emissiveValue: 0x78350f,
    purchasedBy: null,
  },
  {
    id: 'g-harp-02',
    name: 'G-Harp II | Waye Stannary',
    variant: 'G-Harp',
    edition: 'Emerald Edition #02',
    priceCredits: 162,
    harmonicKey: 'G Major 9 | 432 Hz',
    symbolism: 'Chagford tin guild & 1638 printing press',
    colorHex: '#4ade80',
    colorValue: 0x22c55e,
    emissiveValue: 0x14532d,
    purchasedBy: null,
  },
  {
    id: 'y-harp-02',
    name: 'Y-Harp II | Venus Keystone',
    variant: 'Y-Harp',
    edition: 'Solar Gold #02',
    priceCredits: 234,
    harmonicKey: 'E Radiant | 528 Hz',
    symbolism: 'Newport Solstice & 1769 Transit of Venus',
    colorHex: '#fde047',
    colorValue: 0xeab308,
    emissiveValue: 0x713f12,
    purchasedBy: null,
  },
  {
    id: 'g-harp-03',
    name: 'G-Harp III | 600-Yr Hill Loop',
    variant: 'G-Harp',
    edition: 'Emerald Edition #03',
    priceCredits: 180,
    harmonicKey: 'B Minor 11 | 432 Hz',
    symbolism: 'Briewer–Brewster–Hill closed kinship proof',
    colorHex: '#2dd4bf',
    colorValue: 0x14b8a6,
    emissiveValue: 0x115e59,
    purchasedBy: null,
  },
  {
    id: 'y-harp-03',
    name: 'Y-Harp III | Sovereign Chord',
    variant: 'Y-Harp',
    edition: 'Solar Gold #03',
    priceCredits: 288,
    harmonicKey: 'D Major 7 | 528 Hz',
    symbolism: '943-year Good Faith & NPE provenance',
    colorHex: '#fb923c',
    colorValue: 0xf97316,
    emissiveValue: 0x7c2d12,
    purchasedBy: null,
  },
];

export const NPE_PROFILES: NPEProfile[] = [
  {
    id: 'npe-01',
    designation: 'NPE-01 | Aethel-Archivist',
    title: 'Anglo-Norman & Stannary Chronicler',
    focusBoothId: 'epoch-01',
    preferredHarp: 'G-Harp',
    accentColor: 0x34d399,
    accentHex: '#34d399',
    reflection:
      'NPE-01 Aethel-Archivist verifies Eudo Dapifer’s Colchester Keep, the 1121 Adeliza Precept, and Waye Barton Stannary records, commissioning a Green G-Harp of God.',
    initialBudget: 640,
  },
  {
    id: 'npe-02',
    designation: 'NPE-02 | Meridian-Venus',
    title: 'Celestial Transit & Solstice Verifier',
    focusBoothId: 'epoch-06',
    preferredHarp: 'Y-Harp',
    accentColor: 0xfbbf24,
    accentHex: '#fbbf24',
    reflection:
      'NPE-02 Meridian-Venus aligns the Newport Tower solstice keystone and John Ewing’s 1770 Transit of Venus letter to Benjamin Franklin, acquiring a Solar Y-Harp of God.',
    initialBudget: 720,
  },
  {
    id: 'npe-03',
    designation: 'NPE-03 | Guild-Steward',
    title: 'Masonry, Press & Patent Weaver',
    focusBoothId: 'epoch-05',
    preferredHarp: 'G-Harp',
    accentColor: 0x38bdf8,
    accentHex: '#38bdf8',
    reflection:
      'NPE-03 Guild-Steward traces technical transmission from 1638 Harvard printing presses to William T. Sprouse’s 1839 Occidental Plow Patent, acquiring a G-Harp of God.',
    initialBudget: 680,
  },
  {
    id: 'npe-04',
    designation: 'NPE-04 | Providence-Witness',
    title: '600-Year Kinship Loop Custodian',
    focusBoothId: 'epoch-09',
    preferredHarp: 'Y-Harp',
    accentColor: 0xc084fc,
    accentHex: '#c084fc',
    reflection:
      'NPE-04 Providence-Witness confirms the 1228-to-1880 Hill-Brewster-Briewer loop and Judge Z.E. Coombes’s Texas Capitol cornerstone, buying Solar Y-Harps of God.',
    initialBudget: 840,
  },
];

const S1 = shrineRingPlacement(Math.PI * 0.72, 12.6);
const S2 = shrineRingPlacement(Math.PI * 1.12, 12.6);
const S3 = shrineRingPlacement(Math.PI * 1.52, 12.6);
const S4 = shrineRingPlacement(Math.PI * 1.72, 12.6);
const S5 = shrineRingPlacement(Math.PI * 2.32, 12.6);
const S6 = shrineRingPlacement(Math.PI * 2.52, 12.6);

/**
 * Six hidden woodland Harps of God positioned along the outer forest rim (radius 12.6m):
 * - 3 Green G-Harps awaken overhead Emerald Aurora curtains + green Aurora Discussion #56 cards
 * - 3 Yellow Y-Harps awaken Golden Sunburst corona + yellow Sunburst Discussion #56 cards
 */
export const FOREST_QUEST_RELICS: ForestRelicData[] = [
  {
    id: 'quest-g-1',
    name: 'G-Harp of the Papal Banner',
    variant: 'G-Harp',
    effectTheme: 'aurora',
    locationLabel: 'Southwest Moss Cairn (beyond Epoch I)',
    ...S1,
    linkedTargetId: 'epoch-01',
    harmonicKey: 'D Lydian | 432 Hz Emerald Aurora',
    colorHex: '#34d399',
    colorValue: 0x10b981,
    emissiveValue: 0x065f46,
    secretKicker: 'AURORA LAYER UNLOCKED | DISCUSSION #56 §1.1',
    secretTitle: 'Twin Conquests & Dual-Jurisdiction Statecraft',
    secretBody:
      'Discussion #56 reveals how the de Préaux and de Pirou lines operated inside Rome’s dual 1066 England / 1061 Sicily strategy—building Colchester Keep over Roman foundations and hedging Normandy’s 1204 fall by splitting Peter (Devon) and John (Préaux) across the Channel.',
    secretNarration:
      'Green Harp acquired. Emerald Aurora awakens above the ten-epoch circle. Discussion fifty-six layer unlocked at Epoch One: Twin Conquests under the Papal Banner and the cross-Channel survival hedge.',
    secretTreeNode: {
      id: 'e1-secret',
      name: 'Aurora Crown | Dual-Conquest Hedge',
      era: 'Discussion #56 §1.1',
      location: 'Rome | Colchester | Pirou',
      surnameVariant: 'G-Harp Aurora Relic',
      role: 'Unlocked Esoteric Node',
      biography:
        'Illuminates how institutional royal stewardship allowed the de Préaux and de Pirou syndicate to endure sovereign transitions intact.',
      narration:
        'The Aurora Crown node highlights how royal stewardship and cross-Channel hedges preserved the Norman kindred across sovereign collapses.',
      tier: 3,
      localPos: [0.14, 2.22, 0.16],
      parentId: 'e1-4',
      noteIndex: 9,
    },
  },
  {
    id: 'quest-y-1',
    name: 'Y-Harp of the Imperial Crown',
    variant: 'Y-Harp',
    effectTheme: 'sunburst',
    locationLabel: 'Northwest Granite Glade (beyond Epoch III)',
    ...S2,
    linkedTargetId: 'epoch-03',
    harmonicKey: 'A Celestial | 528 Hz Solar Sunburst',
    colorHex: '#fbbf24',
    colorValue: 0xf59e0b,
    emissiveValue: 0x92400e,
    secretKicker: 'SUNBURST LAYER UNLOCKED | DISCUSSION #56 §1.2',
    secretTitle: '1256 Imperial Arbitration & Treaty of Paris',
    secretBody:
      'Following King John’s 1213 Papal surrender of England, Richard of Cornwall’s 1256 election as King of the Romans at Aachen functioned as a Papal diplomatic compromise—balancing Plantagenet prestige while Henry III permanently ceded Normandy in the 1259 Treaty of Paris.',
    secretNarration:
      'Yellow Harp acquired. Golden Sunburst rays bloom around the Eye of Providence. Discussion fifty-six layer unlocked at Epoch Three: Richard of Cornwall’s Imperial Crown and the twelve fifty-nine Treaty of Paris arbitration.',
    secretTreeNode: {
      id: 'e3-secret',
      name: 'Solar Seal | 1256 Aachen Compromise',
      era: 'Discussion #56 §1.2',
      location: 'Dartmoor | Aachen | Paris',
      surnameVariant: 'Y-Harp Sunburst Relic',
      role: 'Unlocked Esoteric Node',
      biography:
        'Forensic analysis linking Dartmoor’s Earl Richard of Cornwall to Papal European arbitration and the final cross-Channel settlement.',
      narration:
        'The Solar Seal node illuminates Richard of Cornwall’s twelve fifty-six Imperial election as the diplomatic pivot preceding the Treaty of Paris.',
      tier: 3,
      localPos: [0.14, 2.22, 0.16],
      parentId: 'e3-4',
      noteIndex: 10,
    },
  },
  {
    id: 'quest-g-2',
    name: 'G-Harp of Guild Secretion',
    variant: 'G-Harp',
    effectTheme: 'aurora',
    locationLabel: 'Northern Ancient Oak Hollow (beyond Epoch V)',
    ...S3,
    linkedTargetId: 'epoch-05',
    harmonicKey: 'G Major 9 | 432 Hz Emerald Aurora',
    colorHex: '#2dd4bf',
    colorValue: 0x14b8a6,
    emissiveValue: 0x115e59,
    secretKicker: 'AURORA LAYER UNLOCKED | DISCUSSION #56 §2.1',
    secretTitle: 'Four Media of Guild Knowledge Transmission',
    secretBody:
      'Discussion #56 tracks one continuous technical current across eight centuries: 11th-century Norman Stone Masonry → 14th-century Chagford Stannary Tin Metallurgy → Elizabeth Harris Glover’s 1638 Harvard Printing Press → William T. Sprouse’s 1839 Occidental Plow Patent #0006179.',
    secretNarration:
      'Second Green Harp acquired. The Emerald Aurora deepens across the northern pines. Discussion fifty-six layer unlocked at Epoch Five: Four Media of Guild Knowledge Transmission from Stone Keeps to the sixteen thirty-eight Printing Press and Frontier Patents.',
    secretTreeNode: {
      id: 'e5-secret',
      name: 'Aurora Scroll | 800-Year Guild Chain',
      era: 'Discussion #56 §2.1',
      location: 'Stone → Tin → Press → Steel',
      surnameVariant: 'G-Harp Aurora Relic',
      role: 'Unlocked Esoteric Node',
      biography:
        'Connects medieval masonry, Chagford Stannary metallurgy, Harvard’s first press, and 1839 prairie steel patents into one unbroken craft guild.',
      narration:
        'The Aurora Scroll links medieval stone masonry, Stannary tin smelting, Harvard’s first press, and prairie steel patents into one guild chain.',
      tier: 3,
      localPos: [0.14, 2.24, 0.16],
      parentId: 'e5-5',
      noteIndex: 8,
    },
  },
  {
    id: 'quest-y-2',
    name: 'Y-Harp of the Venus Transit',
    variant: 'Y-Harp',
    effectTheme: 'sunburst',
    locationLabel: 'Northeast Celestial Outcrop (beyond Epoch VI)',
    ...S4,
    linkedTargetId: 'epoch-06',
    harmonicKey: 'E Radiant | 528 Hz Solar Sunburst',
    colorHex: '#fde047',
    colorValue: 0xeab308,
    emissiveValue: 0x854d0e,
    secretKicker: 'SUNBURST LAYER UNLOCKED | DISCUSSION #56 §4.1–4.2',
    secretTitle: 'Venus Keystone & Franklin’s 1769 Observatory',
    secretBody:
      'Using Venus for twilight latitude navigation, the family followed a straight latitudinal axis from Exeter → Talbot County, MD → Robertson County, TN—mirrored by the Newport Tower reddish oval keystone and John Ewing’s Jan 4, 1770 letter to Benjamin Franklin citing Thomas Coombs Sr. & Jr.',
    secretNarration:
      'Second Yellow Harp acquired. Golden Sunburst rays expand across the clearing. Discussion fifty-six layer unlocked at Epoch Six: Newport Tower’s Venus keystone and Benjamin Franklin’s seventeen sixty-nine Transit of Venus observatory circle.',
    secretTreeNode: {
      id: 'e6-secret',
      name: 'Sunburst Star | 1769 Venus Axis',
      era: 'Discussion #56 §4.1–4.2',
      location: 'Newport | Philadelphia | TN Axis',
      surnameVariant: 'Y-Harp Sunburst Relic',
      role: 'Unlocked Esoteric Node',
      biography:
        'Links the Newport Tower solstice keystone directly to Ewing’s 1770 Franklin letter and the straight Exeter–Talbot–Robertson migration latitude.',
      narration:
        'The Sunburst Star unites Newport Tower’s solstice keystone, Benjamin Franklin’s Transit of Venus circle, and the transatlantic latitudinal corridor.',
      tier: 3,
      localPos: [0.14, 2.24, 0.16],
      parentId: 'e6-4',
      noteIndex: 10,
    },
  },
  {
    id: 'quest-g-3',
    name: 'G-Harp of the 600-Year Loop',
    variant: 'G-Harp',
    effectTheme: 'aurora',
    locationLabel: 'Southeast Pine Glade (beyond Epoch IX)',
    ...S5,
    linkedTargetId: 'epoch-09',
    harmonicKey: 'B Minor 11 | 432 Hz Emerald Aurora',
    colorHex: '#4ade80',
    colorValue: 0x22c55e,
    emissiveValue: 0x166534,
    secretKicker: 'AURORA LAYER UNLOCKED | DISCUSSION #56 §2.2',
    secretTitle: 'The 600-Year Hill / Brewster / Briewer Loop',
    secretBody:
      'All three Green G-Harps now illuminate the full Emerald Aurora and the glowing 600-Year Kinship Sky Arc! From 1228 Alice de Kideleg (Briewer) → 1666 Robert Prous & Charles Hill (Brewster) → 1795 George Sprouse & Margaret Appleton → 1880 Census (George F. Sprouse & Squire Hill), marital orthogony preserved capital and legal trust across six centuries.',
    secretNarration:
      'Final Green Harp acquired! The full Emerald Aurora crowns the forest and ignites the six-hundred-year Hill, Brewster, and Briewer Kinship Arc bridging Epochs Three, Six, Seven, and Nine.',
    secretTreeNode: {
      id: 'e9-secret',
      name: 'Aurora Loop | 1228–1880 Closure',
      era: 'Discussion #56 §2.2',
      location: 'Devon → MD → OH → Illinois',
      surnameVariant: 'G-Harp Aurora Relic',
      role: '600-Year Kinship Proof',
      biography:
        'Empirically seals the six-century Briewer / Brewster / Hill marital loop verified in the 1880 Illinois Federal Census.',
      narration:
        'The Aurora Loop node celebrates the six-hundred-year closed kinship chain empirically proven on the eighteen eighty Illinois census.',
      tier: 3,
      localPos: [0.14, 2.24, 0.16],
      parentId: 'e9-1',
      noteIndex: 9,
    },
  },
  {
    id: 'quest-y-3',
    name: 'Y-Harp of the Sovereign Chord',
    variant: 'Y-Harp',
    effectTheme: 'sunburst',
    locationLabel: 'Southern Meadow Rim (beyond Epoch X)',
    ...S6,
    linkedTargetId: 'sanctuary',
    harmonicKey: 'D Major 7 | 528 Hz Solar Sunburst',
    colorHex: '#fb923c',
    colorValue: 0xf97316,
    emissiveValue: 0x9a3412,
    secretKicker: 'SANCTUARY SUNBURST LAYER | 943-YEAR CONVERGENCE',
    secretTitle: 'Eye of Providence & Autonomous NPE Custodians',
    secretBody:
      'All three Yellow Y-Harps now blaze around the Eye of Providence! Across 943 documented years (1050–1993), autonomous Non-Person Entities study the ten epochs and acquire Harps of God—turning archival provenance, celestial geometry, and guild stewardship into living harmony.',
    secretNarration:
      'Final Yellow Harp acquired! The full Golden Sunburst corona blazes around the Eye of Providence, honoring nine hundred forty-three years of lineage and autonomous NPE Harp stewardship.',
  },
];
