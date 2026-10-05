import { GUIDE, type Form } from './fieldGuide';

/**
 * Prototype species catalogue for the North Texas (Plano) region.
 * Statuses and facts are written from general botanical knowledge and are NOT yet verified
 * against a source of record (BONAP, USDA PLANTS, Lady Bird Johnson Wildflower Center).
 * Rarity is a prototype judgement of how often a walker in this region meets the plant.
 */
export type Status = 'native' | 'introduced' | 'invasive';
export type Rarity = 1 | 2 | 3;
export type SpriteKind = 'tree' | 'blossomTree' | 'conifer' | 'daisy' | 'sunflower' | 'cone' | 'spike' | 'grass' | 'cactus' | 'shrub' | 'vine' | 'puff' | 'bell';
export type Palette = { L?: string; D?: string; P?: string; S?: string; C?: string; T?: string };

export type Species = {
  id: string;
  no: number;
  common: string;
  sci: string;
  family: string;
  status: Status;
  rarity: Rarity;
  habitat: string;
  /** Months (1-12) when the plant is easiest to recognise. */
  season: number[];
  note: string;
  hazard?: string;
  sprite: { kind: SpriteKind; pal: Palette };
  /** From the field guide: how to spot it. */
  form: Form;
  look: string;
  marks: string[];
  lookalike?: string;
};

type BaseSpecies = Omit<Species, 'form' | 'look' | 'marks' | 'lookalike'>;

const m = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

const BASE: BaseSpecies[] = [
  { id: 'bluebonnet', no: 1, common: 'Texas Bluebonnet', sci: 'Lupinus texensis', family: 'Fabaceae', status: 'native', rarity: 2, habitat: 'Open prairie, roadsides, sunny disturbed soil', season: m(3, 5), note: 'One of several bluebonnet species recognised as the Texas state flower. Like other legumes, its roots host bacteria that fix nitrogen.', sprite: { kind: 'spike', pal: { P: '#4F6FD2', S: '#F2F5FF', L: '#4FA85A' } } },
  { id: 'paintbrush', no: 2, common: 'Indian Paintbrush', sci: 'Castilleja indivisa', family: 'Orobanchaceae', status: 'native', rarity: 3, habitat: 'Prairies and roadsides, often beside bluebonnets', season: m(3, 5), note: 'The bright red parts are bracts, not petals. It is a partial parasite: its roots tap into neighbouring plants for water and nutrients.', sprite: { kind: 'spike', pal: { P: '#DD3F2A', S: '#F28A4B', L: '#5FA351' } } },
  { id: 'firewheel', no: 3, common: 'Firewheel', sci: 'Gaillardia pulchella', family: 'Asteraceae', status: 'native', rarity: 1, habitat: 'Sandy or well-drained sunny ground, roadsides', season: m(5, 9), note: 'Also called Indian blanket. Drought-tolerant and reseeds freely, so it often forms colourful colonies.', sprite: { kind: 'daisy', pal: { P: '#D8442B', S: '#F5B83D', C: '#8C3B22' } } },
  { id: 'blackeyed', no: 4, common: 'Black-eyed Susan', sci: 'Rudbeckia hirta', family: 'Asteraceae', status: 'native', rarity: 1, habitat: 'Meadows, prairies, field edges', season: m(5, 10), note: 'Hairy stems and golden petals around a dark cone. A reliable nectar source for small native bees and butterflies.', sprite: { kind: 'daisy', pal: { P: '#F2B72C', C: '#4A2E1F' } } },
  { id: 'mexicanhat', no: 5, common: 'Mexican Hat', sci: 'Ratibida columnifera', family: 'Asteraceae', status: 'native', rarity: 2, habitat: 'Prairies and dry open fields', season: m(6, 9), note: 'The tall cone with drooping petals looks like a sombrero. Tough and drought-tolerant.', sprite: { kind: 'cone', pal: { P: '#E0A12C', S: '#9C4A25', C: '#5A3A22' } } },
  { id: 'sunflower', no: 6, common: 'Common Sunflower', sci: 'Helianthus annuus', family: 'Asteraceae', status: 'native', rarity: 2, habitat: 'Roadsides, fields, disturbed soil', season: m(6, 10), note: 'Young plants turn their heads to follow the sun. Each head is hundreds of tiny flowers that become seeds.', sprite: { kind: 'sunflower', pal: { P: '#F6C743', C: '#6B4423' } } },
  { id: 'turkscap', no: 7, common: "Turk's Cap", sci: 'Malvaviscus arboreus var. drummondii', family: 'Malvaceae', status: 'native', rarity: 2, habitat: 'Shady woodland edges and gardens', season: m(6, 10), note: 'Red flowers that never fully open are a favourite of hummingbirds. The small red fruits are edible.', sprite: { kind: 'bell', pal: { P: '#D83A34', C: '#F5B83D', L: '#4FA85A' } } },
  { id: 'redbud', no: 8, common: 'Eastern Redbud', sci: 'Cercis canadensis', family: 'Fabaceae', status: 'native', rarity: 2, habitat: 'Woodland edges, streams, landscaped yards', season: m(3, 4), note: 'Pink flowers appear directly on branches and even the trunk before the heart-shaped leaves open.', sprite: { kind: 'blossomTree', pal: { P: '#C95D93', D: '#9E3F70', S: '#F3B6D2' } } },
  { id: 'liveoak', no: 9, common: 'Live Oak', sci: 'Quercus virginiana', family: 'Fagaceae', status: 'native', rarity: 1, habitat: 'Parks, streets, savanna edges', season: m(1, 12), note: 'Mostly evergreen: it drops old leaves in early spring just as new ones push out. Old trees can spread wider than they are tall.', sprite: { kind: 'tree', pal: { L: '#3F8A4F', D: '#2A6A3E', S: '#6DB36A' } } },
  { id: 'postoak', no: 10, common: 'Post Oak', sci: 'Quercus stellata', family: 'Fagaceae', status: 'native', rarity: 2, habitat: 'Sandy upland woods, the Cross Timbers', season: m(4, 10), note: 'Leaves have a cross-like shape. It is a signature tree of the Cross Timbers region that runs through north Texas.', sprite: { kind: 'tree', pal: { L: '#5C9A4B', D: '#437B3A', S: '#8BC774' } } },
  { id: 'buroak', no: 11, common: 'Bur Oak', sci: 'Quercus macrocarpa', family: 'Fagaceae', status: 'native', rarity: 3, habitat: 'Bottomlands, prairies, creek banks', season: m(4, 10), note: 'Produces some of the largest acorns of any North American oak, with a fringed, mossy-looking cap.', sprite: { kind: 'tree', pal: { L: '#4F9548', D: '#377A3A', S: '#B98749' } } },
  { id: 'cedarelm', no: 12, common: 'Cedar Elm', sci: 'Ulmus crassifolia', family: 'Ulmaceae', status: 'native', rarity: 1, habitat: 'Streets, parks, creek bottoms', season: m(8, 10), note: 'Unusual among elms for flowering in late summer to fall. Its small leaves feel rough like sandpaper.', sprite: { kind: 'tree', pal: { L: '#6FAF55', D: '#4C8F44', S: '#A5D67C' } } },
  { id: 'pecan', no: 13, common: 'Pecan', sci: 'Carya illinoinensis', family: 'Juglandaceae', status: 'native', rarity: 1, habitat: 'River bottoms, yards, orchards', season: m(4, 11), note: 'The state tree of Texas. Native to river valleys here, and prized for its nuts.', sprite: { kind: 'tree', pal: { L: '#468A4A', D: '#2F6A3A', S: '#8A5A33' } } },
  { id: 'bluestem', no: 14, common: 'Little Bluestem', sci: 'Schizachyrium scoparium', family: 'Poaceae', status: 'native', rarity: 1, habitat: 'Native prairie and dry open ground', season: m(8, 11), note: 'A bunchgrass that turns coppery red in fall. Its deep roots help hold soil and store carbon underground.', sprite: { kind: 'grass', pal: { L: '#9A8A5A', P: '#B9632F', S: '#EFE3C0' } } },
  { id: 'pricklypear', no: 15, common: 'Texas Prickly Pear', sci: 'Opuntia engelmannii var. lindheimeri', family: 'Cactaceae', status: 'native', rarity: 2, habitat: 'Dry, rocky or sandy open ground', season: m(4, 6), note: 'The flat "pads" are stems. Yellow flowers turn into red fruits called tunas. Prickly pear is the Texas state plant.', hazard: 'Sharp spines and tiny barbed hairs', sprite: { kind: 'cactus', pal: { L: '#5FA37A', D: '#2F6B4F', P: '#F2B72C', S: '#C8395A' } } },
  { id: 'beautyberry', no: 16, common: 'American Beautyberry', sci: 'Callicarpa americana', family: 'Lamiaceae', status: 'native', rarity: 3, habitat: 'Shaded woodland understory', season: m(9, 11), note: 'Clusters of bright purple berries ring the stems in fall. Crushed leaves have long been used as a folk mosquito repellent.', sprite: { kind: 'shrub', pal: { L: '#5EA655', D: '#3D8140', P: '#9B4DB0', S: '#D9A5E6' } } },
  { id: 'poisonivy', no: 17, common: 'Poison Ivy', sci: 'Toxicodendron radicans', family: 'Anacardiaceae', status: 'native', rarity: 2, habitat: 'Fence lines, tree trunks, woodland edges', season: m(4, 10), note: '"Leaves of three, let it be." The oil urushiol causes rashes, yet the berries are an important winter food for many birds.', hazard: 'Skin contact causes a rash. Look, do not touch', sprite: { kind: 'vine', pal: { L: '#4FA85A', D: '#2F7A45', S: '#C9533A' } } },
  { id: 'redcedar', no: 18, common: 'Eastern Redcedar', sci: 'Juniperus virginiana', family: 'Cupressaceae', status: 'native', rarity: 1, habitat: 'Fence rows, old fields, rocky slopes', season: m(1, 12), note: 'Actually a juniper, not a cedar. The blue berry-like cones feed cedar waxwings and other birds.', sprite: { kind: 'conifer', pal: { L: '#3C7A4E', D: '#265B3A', S: '#7A9CC2' } } },
  { id: 'crapemyrtle', no: 19, common: 'Crape Myrtle', sci: 'Lagerstroemia indica', family: 'Lythraceae', status: 'introduced', rarity: 1, habitat: 'Planted along streets, yards, parking lots', season: m(6, 9), note: 'Brought from Asia as an ornamental and now one of the most common trees in neighbourhoods. It flowers all summer and has peeling bark.', sprite: { kind: 'blossomTree', pal: { P: '#E86A9A', D: '#B84375', S: '#FFC2D8' } } },
  { id: 'tallow', no: 20, common: 'Chinese Tallow', sci: 'Triadica sebifera', family: 'Euphorbiaceae', status: 'invasive', rarity: 2, habitat: 'Disturbed ground, ditches, fence rows', season: m(10, 11), note: 'Fast-growing and brilliantly red in fall, which is why it was planted. Birds spread its seeds and it crowds out native trees.', sprite: { kind: 'tree', pal: { L: '#D9553A', D: '#A83A2A', S: '#F2A15A' } } },
  { id: 'johnsongrass', no: 21, common: 'Johnsongrass', sci: 'Sorghum halepense', family: 'Poaceae', status: 'invasive', rarity: 1, habitat: 'Roadsides, ditches, field edges', season: m(6, 10), note: 'A tall grass from the Mediterranean that spreads by underground rhizomes and seeds, and is a persistent weed.', sprite: { kind: 'grass', pal: { L: '#6FA24F', P: '#8C4A3A', S: '#C9855A' } } },
  { id: 'privet', no: 22, common: 'Chinese Privet', sci: 'Ligustrum sinense', family: 'Oleaceae', status: 'invasive', rarity: 2, habitat: 'Woods, creek edges, fence lines', season: m(4, 5), note: 'Forms dense thickets that shade out native understory plants. Common along creek corridors.', sprite: { kind: 'shrub', pal: { L: '#4F8F4F', D: '#2F6A3D', P: '#3A3550', S: '#FFF3D2' } } },
  { id: 'dandelion', no: 23, common: 'Dandelion', sci: 'Taraxacum officinale', family: 'Asteraceae', status: 'introduced', rarity: 1, habitat: 'Lawns, sidewalks, open ground', season: [3, 4, 5, 6, 9, 10], note: 'Introduced from Eurasia. Its early blooms give bees some of the first spring nectar.', sprite: { kind: 'puff', pal: { S: '#FFFFFF', P: '#D9DFE0', C: '#9AA3A6', L: '#4FA85A' } } },
  { id: 'bermuda', no: 24, common: 'Bermudagrass', sci: 'Cynodon dactylon', family: 'Poaceae', status: 'introduced', rarity: 1, habitat: 'Lawns, sports fields, roadsides', season: m(4, 10), note: 'A common lawn grass that spreads by runners above and below ground. It turns tan when dormant in winter.', sprite: { kind: 'grass', pal: { L: '#6BBE5A', P: '#8CCB6A', S: '#CFE8A0' } } },
];

export const SPECIES: Species[] = BASE.map((b) => ({ ...b, ...GUIDE[b.id] }));

export const STATUS_LABEL: Record<Status, string> = { native: 'NATIVE', introduced: 'INTRODUCED', invasive: 'INVASIVE' };
export const RARITY_LABEL: Record<Rarity, string> = { 1: 'COMMON', 2: 'UNCOMMON', 3: 'RARE' };
