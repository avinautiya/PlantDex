import type { Cmd, Cond } from './script';

/**
 * THE LAST SEED. Original story for PlantDex.
 * Greenwood's Seed Vault holds every native seed, and opens only with four Guardian Seeds scattered by the Blight.
 * The Blight is invasive plants, many sold as ornamentals. The trail leads from the prairie, through the timbers and the creek,
 * to a nursery in Brickfield, and finally under Seedhaven itself.
 * Fiction only: nothing here is a claim about real conservation status.
 */
type Scene = { when?: Cond; run: Cmd[] };

const say = (who: string, text: string): Cmd => ({ c: 'say', who, text });
const talk = (who: string, ...lines: string[]): Cmd[] => lines.map((t) => say(who, t));
const f = (flag: string): Cond => ({ flag });
const not = (flag: string): Cond => ({ not: flag });

const ELDER = 'Elder Moss', PIP = 'Pip', JUN = 'Juniper';

// ---------------------------------------------------------------- prologue (runs right after choosing a starter)

export const PROLOGUE: Cmd[] = [
  { c: 'warp', map: 'hall', x: 6, y: 8, dir: 'up' },
  { c: 'title', text: 'THE LAST SEED', sub: 'Seedhaven', chapter: 0 },
  ...talk(ELDER, 'Come closer, young seed-keeper.', 'Beneath this hall lies the Seed Vault.', 'Every native seed Greenwood ever grew sleeps there.'),
  ...talk(ELDER, 'It opens only with four Guardian Seeds.', 'The Blight scattered them across the land.'),
  { c: 'choice', who: ELDER, prompt: 'Do you understand?', options: [
    { label: 'Yes. Where do I start?', then: talk(ELDER, 'Good. South, in the prairie.') },
    { label: 'What exactly is Blight?', then: talk(ELDER, 'Invasive plants. They spread with no limit.', 'Many were planted because they looked nice.', 'They crowd out the natives. That is the Blight.') },
  ] },
  ...talk(ELDER, 'Befriend native plants. They will fight beside you.', 'Never harm them. Only the Blight is your enemy.'),
  ...talk(ELDER, 'One more task. Fill my Herbarium.', 'Befriend 8 kinds of native plant and show me.'),
  { c: 'quest', id: 'herbarium', is: 'active' },
  { c: 'warp', map: 'seedhaven', x: 12, y: 6, dir: 'down' },
  ...talk(PIP, 'There you are! Elder Moss says you need friends of every kind.'),
  { c: 'ensureTypes' },
  ...talk(PIP, 'Some paths need a plant to clear them.', 'ROOT breaks boulders. LEAF cuts vines. BLOOM wakes lily beds.'),
  ...talk(PIP, 'The greenhouse heals your team. Dewey sells supplies.', 'South gate leads to the prairie. Good luck!'),
  { c: 'give', item: 'seed', n: 2 }, { c: 'dew', n: 50 },
  { c: 'quest', id: 'vault', is: 'active' }, { c: 'set', flag: 'prologue_done' },
];

// ---------------------------------------------------------------- reusable beats

const juniperSpar1: Cmd[] = [
  { c: 'heal' },
  ...talk(JUN, 'Not bad, apprentice. I am Juniper. I came for the same seed.', 'Let me heal you. Then show me what you can do!'),
  { c: 'battle', name: 'Juniper', friendly: true, foes: [{ speciesId: 'firewheel', level: 10 }, { speciesId: 'postoak', level: 10 }, { speciesId: 'bluesage', level: 9 }], win: [], lose: [] },
  ...talk(JUN, 'Okay. You are good.', 'Listen. The Blight did not start here.', 'I found crates in the grass. They read "Everbloom".'),
  { c: 'ensureTypes' },
  ...talk(JUN, 'Take the seed home. I will scout ahead.'),
  { c: 'set', flag: 'ch1_done' },
];

const PRIME_FIGHT: Cmd[] = [
  ...talk('Mayor Bright', 'Wait. The greenhouse is shaking!'),
  { c: 'battle', name: 'Everbloom Prime', boss: true, region: 'town', foes: [{ speciesId: 'tallow', level: 23 }, { speciesId: 'privet', level: 21 }, { speciesId: 'bradford', level: 19 }],
    win: [
      { c: 'restore', region: 'town' }, { c: 'title', text: 'BRICKFIELD GROWS WILD', sub: 'Live oaks and wildflowers in every yard' },
      ...talk('Mayor Bright', 'It is quiet. Is it over?', 'I only wanted a tidy town. Plants that never die.', 'I never asked what they did to the land.'),
      ...talk(JUN, 'Natives do not need much, Mayor. Just room.'),
      ...talk('Mayor Bright', 'Everbloom will sell natives from now on.', 'Take this. The town oak dropped it years ago.'),
      { c: 'give', item: 'seed_liveoak' }, { c: 'set', flag: 'seed4' }, { c: 'set', flag: 'nursery_done' }, { c: 'set', flag: 'ch4_done' },
      ...talk(JUN, 'That is four. Back to Seedhaven!'),
    ] },
];

const EPILOGUE: Cmd[] = [
  { c: 'warp', map: 'seedhaven', x: 12, y: 6, dir: 'down' },
  { c: 'title', text: 'GREENWOOD RESTORED', sub: 'Epilogue' },
  ...talk(ELDER, 'The Blight Heart is gone. The seeds are sown.', 'Prairie, timbers, creek and town will grow back.'),
  ...talk(PIP, 'You did it!'),
  ...talk(JUN, 'Race you to the prairie. Loser buys nectar.'),
  ...talk('Mayor Bright', 'I brought native seedlings for every yard in Brickfield.'),
  ...talk(ELDER, 'You are a true seed-keeper, Rowan.', 'Greenwood is yours to wander. There is always more to learn.'),
  { c: 'dew', n: 500 }, { c: 'quest', id: 'vault', is: 'done' }, { c: 'finish' },
];

// ---------------------------------------------------------------- lore (journal pages on the ground)

/** Pages from Elder Moss's journal, one per habitat and one in the vault. Collecting 1 to 4 unlocks his confession. */
export const LORE: Record<number, string[]> = {
  1: ['Spring. Bright and I planted our new hedge.', '"Everbloom" grows twice as fast as anything native.', 'We are thrilled. Everyone wants it.'],
  2: ['Summer. Birds carry Everbloom berries into the woods.', 'Bright calls that free advertising.', 'I laughed. I should not have.'],
  3: ['Autumn. The creek is choking.', 'I asked Bright to stop selling. She refused.', 'I said nothing more. That was my mistake.'],
  4: ['Winter. I sealed our original stock in the vault, roots and all.', 'If it dies down there, no harm done.', 'Forgive me, Greenwood.'],
  5: ['Last page. If you can read this, the roots found the vault.', 'Plant them back, whoever you are.', '- M.'],
};

// ---------------------------------------------------------------- scenes

export const SCENES: Record<string, Scene[]> = {
  // ----- Seedhaven
  pip: [
    { when: not('prologue_done'), run: talk(PIP, 'Elder Moss is waiting for you.') },
    { when: not('bram_intro'), run: talk(PIP, 'South gate: the prairie. Go!') },
    { when: not('pump_off'), run: talk(PIP, 'Everbloom fenced the prairie.', 'Beat their crew and shut the barn valve.') },
    { when: not('ch1_done'), run: talk(PIP, 'Clear 4 Blight, then face the Johnsongrass King.') },
    { when: not('ch2_done'), run: talk(PIP, 'North gate: the timbers.', 'Boulders need ROOT. Vines need LEAF.') },
    { when: not('ch3_done'), run: talk(PIP, 'East gate: Creek Bottom.', 'Lily beds need a BLOOM plant.') },
    { when: not('ch4_done'), run: talk(PIP, 'West gate: Brickfield.', 'Find who made all this Blight.') },
    { when: not('vault_open'), run: talk(PIP, 'Take the four seeds to Elder Moss!') },
    { when: not('heart_down'), run: talk(PIP, 'The vault is open. Be careful down there.') },
    { run: talk(PIP, 'Greenwood looks greener every day.') },
  ],
  dewey: [{ run: [say('Dewey', 'Supplies for brave rangers!'), { c: 'shop', stock: [{ item: 'seed', price: 25 }, { item: 'nectar', price: 60 }] }] }],
  villager1: [
    { when: not('ch1_done'), run: talk('Neighbor Wren', 'The prairie used to be so blue.') },
    { when: not('heart_down'), run: talk('Neighbor Wren', 'My garden is half Blight now.') },
    { run: talk('Neighbor Wren', 'Bluebonnets came back this spring!') },
  ],
  villager2: [
    { when: not('heart_down'), run: talk('Neighbor Ash', 'Wild plants scare me.', 'But Blight scares me more.') },
    { run: talk('Neighbor Ash', 'I planted a prairie strip. Bees everywhere.') },
  ],
  rival_prairie: [
    { when: not('rival1'), run: [
      ...talk('Bram Gale', 'Heading for our fence? The crew will flatten you.', 'But first, I trained since the gate. Round two!'),
      { c: 'battle', name: 'Bram Gale', foes: [{ speciesId: 'bradford', level: 8 }, { speciesId: 'honeysuckle', level: 8 }], friendly: true, region: 'prairie', win: [{ c: 'set', flag: 'rival1' }, { c: 'dew', n: 60 }, ...talk('Bram Gale', 'Lucky. Do not get used to it.')], lose: [{ c: 'set', flag: 'rival1' }, ...talk('Bram Gale', 'Told you. Go home, helper.')] },
    ] },
    { run: talk('Bram Gale', 'I am watching the Everbloom crates.') },
  ],
  rival_timbers: [
    { when: not('rival2'), run: [
      ...talk('Bram Gale', 'You again! The woods are our hedge now.', 'Chinaberry grows fast. Money grows faster.'),
      { c: 'battle', name: 'Bram Gale', foes: [{ speciesId: 'chinaberry', level: 13 }, { speciesId: 'privet', level: 13 }], friendly: true, region: 'timbers', win: [{ c: 'set', flag: 'rival2' }, { c: 'give', item: 'nectar' }, ...talk('Bram Gale', 'Hm. Maybe the birds do not like it.')], lose: [{ c: 'set', flag: 'rival2' }, ...talk('Bram Gale', 'Sell more. Win more.')] },
    ] },
    { run: talk('Bram Gale', 'Aunt Bright says keep planting.') },
  ],
  rival_creek: [
    { when: not('rival3'), run: [
      ...talk('Bram Gale', 'The creek is choking. Look at it.', 'Did our plants do this?', 'No. I will not believe it. Battle me!'),
      { c: 'battle', name: 'Bram Gale', foes: [{ speciesId: 'tallow', level: 17 }, { speciesId: 'arundo', level: 17 }, { speciesId: 'privet', level: 17 }], friendly: true, region: 'creek', win: [{ c: 'set', flag: 'rival3' }, { c: 'set', flag: 'rival_turned' }, { c: 'dew', n: 120 }, { c: 'give', item: 'nectar', n: 2 }, ...talk('Bram Gale', 'I was wrong. We hurt this place.', 'Tell Aunt Bright I will help fix it.', 'Take this. I am done with Everbloom.')], lose: [{ c: 'set', flag: 'rival3' }, { c: 'set', flag: 'rival_turned' }, ...talk('Bram Gale', 'I won, and I feel awful.', 'The creek is dying. I am done with Everbloom.')] },
    ] },
    { run: talk('Bram Gale', 'I am pulling privet out by hand now.') },
  ],
  camper: [
    { when: not('heart_down'), run: talk('Camper Hazel', 'Camping is peaceful out here.', 'Just avoid the poison ivy in the woods.') },
    { run: talk('Camper Hazel', 'Fire is lit. Pull up a log!') },
  ],
  gardener: [
    { when: not('ch1_done'), run: talk('Gardener Reed', 'Native plants need less water.', 'They came here first. They know how.') },
    { when: not('heart_down'), run: talk('Gardener Reed', 'I replaced my hedge with natives.', 'Bees showed up within a week.') },
    { run: talk('Gardener Reed', 'My whole yard is alive again.') },
  ],
  kid: [
    { when: not('confessed'), run: talk('Little Moss', 'My grandpa is the Elder.', 'He gets sad when he reads old papers.') },
    { run: talk('Little Moss', 'Grandpa smiles more now.') },
  ],
  greenhouse: [{ run: [{ c: 'heal' }, say('Greenhouse', 'Your plants rest.'), say('Greenhouse', 'All healed.')] }],
  sign_hub: [{ run: talk('Sign', 'Seedhaven. Home of the seed-keepers.') }],

  // ----- Chapter 1 additions: rival at the gate, Everbloom crew, the barn
  bram_gate: [{ run: [
    ...talk('???', 'HEY! Wait up!'),
    ...talk('Bram Gale', 'So YOU are the Elder\'s new seed-keeper?', 'I am Bram. My aunt is Mayor Bright.', 'Our company, Everbloom, plants the best hedges in Greenwood.'),
    ...talk('Bram Gale', 'Natives are slow and scruffy. Let me show you.'),
    { c: 'battle', name: 'Bram Gale', friendly: true, foes: [{ speciesId: 'bradford', level: 4 }],
      win: [...talk('Bram Gale', 'What?! Beginner luck.', 'Whatever. Everbloom owns half the prairie now.', 'You will see. Smell you later!')],
      lose: [...talk('Bram Gale', 'Ha! Told you. Everbloom wins.', 'Go heal up, seed-keeper.')] },
    { c: 'heal' }, { c: 'set', flag: 'bram_intro' },
    ...talk(PIP, 'Ugh, Bram. Your team is healed. Go!'),
  ] }],
  'prairie-grunt-0': [
    { when: f('tr:prairie-grunt-0'), run: talk('Everbloom Crew', 'Fine. Go. The foreman will stop you.') },
    { run: [
      ...talk('Everbloom Crew', 'Halt! This prairie is Everbloom property now.', 'We are planting it wall to wall. Scram!'),
      { c: 'battle', name: 'Everbloom Crew', region: 'prairie', trainerId: 'prairie-grunt-0', foes: [{ speciesId: 'johnsongrass', level: 6 }, { speciesId: 'honeysuckle', level: 6 }],
        win: [{ c: 'set', flag: 'tr:prairie-grunt-0' }, ...talk('Everbloom Crew', 'Ow! The foreman is in the barn.', 'He will not go easy on you.')], lose: [] },
    ] },
  ],
  'prairie-grunt-1': [
    { when: f('tr:prairie-grunt-1'), run: talk('Everbloom Crew', 'I just water the hedges, okay?') },
    { run: [
      ...talk('Everbloom Crew', 'You beat my partner? Then deal with me!', 'Our sprinklers make Blight grow twice as fast!'),
      { c: 'battle', name: 'Everbloom Crew', region: 'prairie', trainerId: 'prairie-grunt-1', foes: [{ speciesId: 'honeysuckle', level: 6 }, { speciesId: 'bradford', level: 7 }],
        win: [{ c: 'set', flag: 'tr:prairie-grunt-1' }, ...talk('Everbloom Crew', 'The sprinkler valve is in the barn.', 'Shut it and the Blight starves. Not that you will.'), { c: 'quest', id: 'checkpoint', is: 'active' }], lose: [] },
    ] },
  ],
  enter_barn: [{ run: [{ c: 'title', text: 'EVERBLOOM BARN', sub: 'Do not trespass' }] }],
  'barn-grunt-0': [
    { when: f('tr:barn-grunt-0'), run: talk('Everbloom Crew', 'Those crates are full of seed. Bad seed.') },
    { run: [
      ...talk('Everbloom Crew', 'An intruder! Get out of our barn!'),
      { c: 'battle', name: 'Everbloom Crew', region: 'prairie', trainerId: 'barn-grunt-0', foes: [{ speciesId: 'johnsongrass', level: 7 }, { speciesId: 'johnsongrass', level: 7 }],
        win: [{ c: 'set', flag: 'tr:barn-grunt-0' }, ...talk('Everbloom Crew', 'You are tougher than you look.')], lose: [] },
    ] },
  ],
  'barn-grunt-1': [
    { when: f('tr:barn-grunt-1'), run: talk('Everbloom Crew', 'I quit. I am going to plant tomatoes.') },
    { run: [
      ...talk('Everbloom Crew', 'Nobody touches the foreman\'s valve!'),
      { c: 'battle', name: 'Everbloom Crew', region: 'prairie', trainerId: 'barn-grunt-1', foes: [{ speciesId: 'bradford', level: 7 }, { speciesId: 'honeysuckle', level: 8 }],
        win: [{ c: 'set', flag: 'tr:barn-grunt-1' }, ...talk('Everbloom Crew', 'Go on then. Thorn will crush you.')], lose: [] },
    ] },
  ],
  'barn-foreman': [
    { when: f('tr:barn-foreman'), run: talk('Foreman Thorn', 'The boss in Brickfield will hear of this.', 'And ask your Elder where Everbloom came from.') },
    { run: [
      ...talk('Foreman Thorn', 'So you are the kid scaring my crew.', 'I am Foreman Thorn. This barn feeds the whole prairie.', 'Every drop from that valve feeds the Blight.'),
      { c: 'choice', who: 'Foreman Thorn', prompt: 'Walk away and I will forget your face.', options: [
        { label: 'Shut it down!', then: talk('Foreman Thorn', 'Brave. And foolish.') },
        { label: 'Why do this?', then: talk('Foreman Thorn', 'Money, kid. Fast plants sell fast.') },
      ] },
      { c: 'battle', name: 'Foreman Thorn', region: 'prairie', trainerId: 'barn-foreman', foes: [{ speciesId: 'honeysuckle', level: 8 }, { speciesId: 'bradford', level: 9 }, { speciesId: 'johnsongrass', level: 10 }],
        win: [{ c: 'set', flag: 'tr:barn-foreman' }, { c: 'dew', n: 80 }, ...talk('Foreman Thorn', 'Tch. Take the valve. It changes nothing.', 'Everbloom is bigger than one barn.')], lose: [] },
    ] },
  ],
  pump: [
    { when: f('pump_off'), run: talk('Valve', 'Shut tight. The sprinklers are silent.') },
    { when: f('tr:barn-foreman'), run: [
      ...talk('Valve', 'You turn the rusty wheel. Clank. Clank. CLANK.', 'Outside, the sprinklers sputter and stop.'),
      { c: 'set', flag: 'pump_off' }, { c: 'quest', id: 'checkpoint', is: 'done' },
      ...talk(PIP, '(over the radio) The Johnsongrass is wilting!', 'The Blight Lord is weak now. Go get it!'),
    ] },
    { run: talk('Valve', 'A huge valve marked EVERBLOOM FEED.', 'Foreman Thorn is guarding it.') },
  ],
  barn_crate: [{ run: talk('Crate', 'EVERBLOOM HEDGE MIX. Grows anywhere!', 'Never dies! Never stops!', 'Shipped from: Seedhaven Vault Stock.') }],
  barn_desk: [{ run: talk('Memo', 'To all crews: plant along every road.', 'Birds will do the rest. - B.') }],
  barn_chest: [
    { when: not('barn_chest'), run: [...talk('Chest', 'Three nectars, hidden under hay.'), { c: 'give', item: 'nectar', n: 3 }, { c: 'set', flag: 'barn_chest' }, { c: 'open' }] },
    { run: talk('Chest', 'Empty.') },
  ],
  ledge_sign: [{ run: talk('Sign', 'Ledges: hop DOWN to take a shortcut.', 'You cannot climb back up!') }],
  fence_sign: [{ run: talk('Sign', 'EVERBLOOM CO. PRIVATE PROPERTY.', 'Trespassers will be composted.') }],

  // ----- indoor folk
  apprentice: [
    { when: not('ch1_done'), run: talk('Apprentice Sage', 'I sort seeds for the Elder all day.', 'Bluebonnet seeds are hard as tiny rocks!') },
    { when: not('confessed'), run: talk('Apprentice Sage', 'The Elder reads old journals at night.', 'He looks worried. Do you know why?') },
    { run: talk('Apprentice Sage', 'The Elder finally sleeps well again.') },
  ],
  scribe: [
    { when: not('ch1_done'), run: talk('Scribe Linden', 'I record every plant brought to the hall.', 'Befriend natives. I will write them down.') },
    { run: talk('Scribe Linden', 'Your Herbarium is the talk of Seedhaven.') },
  ],
  reader1: [
    { when: not('ch1_done'), run: talk('Student Ivy', 'Did you know prairie roots grow 10 feet deep?', 'That is why prairies survive droughts.') },
    { when: not('heart_down'), run: talk('Student Ivy', 'I am writing a report on invasive plants.', 'Privet spreads because birds eat its berries.') },
    { run: talk('Student Ivy', 'Got an A on my report. Thanks to you!') },
  ],
  reader2: [
    { when: not('ch2_done'), run: talk('Old Pecan', 'In my day, the creek ran clear as glass.', 'Then the tallow trees came.') },
    { run: talk('Old Pecan', 'You remind me of myself at your age.', 'Only braver.') },
  ],
  nursery_hand: [
    { when: not('nursery_done'), run: talk('Nursery Hand Pim', 'I just water what they tell me to.', 'But these plants never stop growing. It is eerie.') },
    { run: talk('Nursery Hand Pim', 'We are potting native seedlings now.', 'They smell like real flowers.') },
  ],

  // ----- Elder's Hall
  elder: [
    { when: { all: [{ quest: 'herbarium', is: 'active' }, { species: 8 }] }, run: [
      ...talk(ELDER, 'Eight kinds! A fine Herbarium.', 'Every one you befriend is a species we can save.'),
      { c: 'dew', n: 200 }, { c: 'give', item: 'nectar', n: 3 }, { c: 'give', item: 'seed', n: 5 }, { c: 'quest', id: 'herbarium', is: 'done' },
    ] },
    { when: { all: [f('seed1'), f('seed2'), f('seed3'), f('seed4'), not('vault_open')] }, run: [
      ...talk(ELDER, 'Four seeds. At last.', 'Place them, and the vault will wake.'),
      { c: 'set', flag: 'vault_open' }, { c: 'open', key: 'hall:6,0' },
      ...talk(ELDER, 'The door is open. Something below is feeding the Blight.', 'Go carefully. Juniper will meet you inside.'),
    ] },
    { when: { all: [f('vault_open'), f('note1'), f('note2'), f('note3'), f('note4'), not('confessed')] }, run: [
      ...talk(ELDER, 'You found my journal pages.', 'Yes. Everbloom was mine, and Bright\'s mother\'s.', 'I sealed the stock below. The roots must have survived.'),
      { c: 'choice', who: ELDER, prompt: 'He looks small, suddenly.', options: [
        { label: 'Why did you hide it?', then: talk(ELDER, 'Shame. I let the Blight spread while I hid.', 'Do not do what I did.') },
        { label: 'Everyone makes mistakes.', then: talk(ELDER, 'Kind of you. But mistakes need fixing.') },
      ] },
      ...talk(ELDER, 'Take Old Redbud. It grew from the first hedge I pulled up.', 'Fix what I could not.'),
      { c: 'join', speciesId: 'redbud', level: 26 }, { c: 'set', flag: 'confessed' },
    ] },
    { when: not('prologue_done'), run: talk(ELDER, 'Go on. Pip will explain.') },
    { when: not('seed1'), run: talk(ELDER, 'Seeds: 0 of 4.', 'The prairie lies south.') },
    { when: not('seed2'), run: talk(ELDER, 'One seed home. Three to go.', 'The timbers lie north.') },
    { when: not('seed3'), run: talk(ELDER, 'Two seeds. Creek Bottom lies east.') },
    { when: not('seed4'), run: talk(ELDER, 'Three seeds. Brickfield lies west.') },
    { when: not('heart_down'), run: talk(ELDER, 'The vault is open. Go.') },
    { run: talk(ELDER, 'Greenwood is saved. Rest well.') },
  ],
  vault_door: [
    { when: f('vault_open'), run: [{ c: 'open' }, say('Vault', 'The door grinds open.')] },
    { run: talk('Vault', 'Sealed. Four seeds will open it.') },
  ],

  // ----- Library
  fern: [
    { when: { all: [{ quest: 'monarch', is: 'active' }, { owns: 'milkweed' }] }, run: [...talk('Fern', 'Green Milkweed! Monarch caterpillars eat nothing else.', 'You have given them a future.'), { c: 'give', item: 'seed', n: 3 }, { c: 'dew', n: 120 }, { c: 'quest', id: 'monarch', is: 'done' }] },
    { when: { quest: 'monarch', is: 'active' }, run: talk('Fern', 'Befriend a Green Milkweed in the prairie.', 'It has green-white flower clusters and milky sap.') },
    { when: { all: [{ quest: 'flowers', is: 'done' }, { quest: 'monarch', is: 'none' }] }, run: [...talk('Fern', 'One more thing. Monarchs are vanishing.', 'Their caterpillars eat only milkweed.'), { c: 'quest', id: 'monarch', is: 'active' }] },
    { when: { all: [{ quest: 'flowers', is: 'active' }, { wildflowers: 3 }] }, run: [...talk('Fern', 'Three wildflowers! Well done.'), { c: 'dew', n: 100 }, { c: 'give', item: 'nectar' }, { c: 'quest', id: 'flowers', is: 'done' }] },
    { when: { quest: 'flowers', is: 'active' }, run: talk('Fern', 'Still need 3 different wildflowers.', 'Befriend them in the grass.') },
    { when: { quest: 'flowers', is: 'done' }, run: talk('Fern', 'Every plant here has a story.', 'Check the dex for how to spot them.') },
    { run: [
      ...talk('Fern', 'Welcome to the Seed Library.'),
      { c: 'choice', who: 'Fern', prompt: 'Could you help with a collection?', options: [
        { label: 'Sure.', then: [...talk('Fern', 'Befriend 3 different WILDFLOWERS.', 'The menu Herbarium shows which plants count.'), { c: 'quest', id: 'flowers', is: 'active' }] },
        { label: 'Later.', then: talk('Fern', 'Come back any time.') },
      ] },
    ] },
  ],

  // ----- Chapter 1: Blackland Prairie
  enter_prairie: [{ run: [{ c: 'title', text: 'BLUE HORIZON', sub: 'Chapter 1 · Blackland Prairie', chapter: 1 }] }],
  'prairie-guide': [
    { when: { item: 'pouch' }, run: [...talk('Ranger Sol', 'My pouch! Thank you.'), { c: 'take', item: 'pouch' }, { c: 'quest', id: 'pouch', is: 'done' }, { c: 'give', item: 'nectar', n: 2 }, { c: 'dew', n: 40 }] },
    { when: { quest: 'pouch', is: 'done' }, run: talk('Ranger Sol', 'Bluebonnets love dry, sunny ground.') },
    { when: { quest: 'pouch', is: 'active' }, run: talk('Ranger Sol', 'It is behind the vines, west of the path.', 'You need a LEAF plant.') },
    { run: [...talk('Ranger Sol', 'I dropped my pouch near some vines.', 'Could you find it?'), { c: 'quest', id: 'pouch', is: 'active' }] },
  ],
  chest_pouch: [
    { when: not('pouch_found'), run: [...talk('Chest', 'A leather pouch.'), { c: 'give', item: 'pouch' }, { c: 'set', flag: 'pouch_found' }, { c: 'open' }] },
    { run: talk('Chest', 'Empty.') },
  ],
  'prairie-boss': [
    { when: f('ch1_boss'), run: talk('Bluebonnet', 'Thank you, ranger!') },
    { when: not('pump_off'), run: talk('Johnsongrass King', 'Hssss. The sprinklers feed me.', 'Nothing can touch me while they flow.') },
    { when: { blight: 'prairie', min: 3 }, run: [
      ...talk('Johnsongrass King', 'This ground is mine.'),
      { c: 'battle', name: 'Johnsongrass King', boss: true, region: 'prairie', foes: [{ speciesId: 'johnsongrass', level: 11 }, { speciesId: 'honeysuckle', level: 9 }],
        win: [{ c: 'restore', region: 'prairie' }, { c: 'title', text: 'THE PRAIRIE BLOOMS', sub: 'Bluebonnets return to Blue Horizon' }, { c: 'give', item: 'seed_bluebonnet' }, { c: 'set', flag: 'seed1' }, { c: 'set', flag: 'ch1_boss' }, ...juniperSpar1] },
    ] },
    { run: talk('Johnsongrass King', 'Hungry... but still strong.', 'Clear 3 Blight around the prairie first.') },
  ],

  // ----- Chapter 2: Cross Timbers
  enter_timbers: [{ run: [{ c: 'title', text: 'WHISPERING TIMBERS', sub: 'Chapter 2 · Cross Timbers', chapter: 2 }] }],
  birch: [
    { when: f('ch2_done'), run: talk('Warden Birch', 'You freed the grove. Thank you.') },
    { when: f('birch_met'), run: talk('Warden Birch', 'The Privet Thicket is east.', 'Clear 4 Blight outside first.') },
    { run: [...talk('Warden Birch', 'Careful! I was cut off by those vines.', 'Privet guards the Redbud seed.'), { c: 'give', item: 'nectar' }, { c: 'set', flag: 'birch_met' }] },
  ],
  chest_crate: [
    { when: not('crate_found'), run: [...talk('Chest', 'A crate tag:', '"EVERBLOOM. Privet, 5 for $20."'), { c: 'give', item: 'crate' }, { c: 'set', flag: 'crate_found' }, { c: 'open' }] },
    { run: talk('Chest', 'Empty.') },
  ],
  'timbers-boss': [
    { when: f('ch2_boss'), run: talk('Redbud', 'The grove breathes again.') },
    { when: { blight: 'timbers', min: 4 }, run: [
      ...talk('Privet Thicket', 'You cannot cut me out.'),
      { c: 'battle', name: 'Privet Thicket', boss: true, region: 'timbers', foes: [{ speciesId: 'privet', level: 15 }, { speciesId: 'chinaberry', level: 12 }],
        win: [
          { c: 'restore', region: 'timbers' }, { c: 'title', text: 'THE WOODS BREATHE', sub: 'Redbuds flower in the Cross Timbers' }, { c: 'give', item: 'seed_redbud' }, { c: 'set', flag: 'seed2' }, { c: 'set', flag: 'ch2_boss' },
          ...talk(JUN, 'Privet. Sold in neat little pots.', 'The tag says Everbloom again.', 'Creek Bottom next. The Blight flows downstream.'),
          { c: 'set', flag: 'ch2_done' },
        ] },
    ] },
    { run: talk('Privet Thicket', 'Too strong yet.', 'Clear 4 Blight in the timbers first.') },
  ],

  // ----- Chapter 3: Creek Bottom
  enter_creek: [{ run: [{ c: 'title', text: 'CREEK BOTTOM', sub: 'Chapter 3 · Wet Shade', chapter: 3 }] }],
  'creek-guide': [
    { when: { quest: 'lily', is: 'done' }, run: talk('Reed', 'Pecans drop by the creek in fall.') },
    { when: { all: [{ quest: 'lily', is: 'active' }, { blight: 'creek', min: 3 }] }, run: [...talk('Reed', 'The creek runs clearer. Thank you!'), { c: 'give', item: 'nectar', n: 2 }, { c: 'dew', n: 60 }, { c: 'quest', id: 'lily', is: 'done' }] },
    { when: { quest: 'lily', is: 'active' }, run: talk('Reed', 'Clear 3 Blight along the creek.') },
    { run: [...talk('Reed', 'Tallow seedlings choke my fishing spot.', 'Clear 3 Blight and I will pay you.'), { c: 'quest', id: 'lily', is: 'active' }, ...talk('Reed', 'The old lily bed blocks the crossing.', 'A BLOOM plant can wake it.')] },
  ],
  chest_creek: [
    { when: not('creek_chest'), run: [...talk('Chest', 'A soggy crate lid:', '"Everbloom. Tallow, fast shade!"'), { c: 'dew', n: 40 }, { c: 'set', flag: 'creek_chest' }, { c: 'open' }] },
    { run: talk('Chest', 'Empty.') },
  ],
  juniper_creek: [
    { when: f('jun_creek'), run: talk(JUN, 'Go on. I will be right behind you.') },
    { run: [
      ...talk(JUN, 'You made it. Ready for a real match?'),
      { c: 'battle', name: 'Juniper', friendly: true, foes: [{ speciesId: 'bluestem', level: 15 }, { speciesId: 'pecan', level: 15 }, { speciesId: 'redbud', level: 15 }], win: [], lose: [] },
      ...talk(JUN, 'Heh. You are catching up.', 'Every crate I find says Everbloom.', 'Brickfield is next. Beat the Tyrant first.'),
      { c: 'set', flag: 'jun_creek' },
    ] },
  ],
  'creek-boss': [
    { when: f('ch3_boss'), run: talk('Bur Oak', 'Roots deep again.') },
    { when: { blight: 'creek', min: 4 }, run: [
      ...talk('Tallow Tyrant', 'Fast. Shady. Unstoppable.'),
      { c: 'battle', name: 'Tallow Tyrant', boss: true, region: 'creek', foes: [{ speciesId: 'tallow', level: 19 }, { speciesId: 'arundo', level: 16 }],
        win: [
          { c: 'restore', region: 'creek' }, { c: 'title', text: 'THE CREEK RUNS CLEAR', sub: 'Bur oaks shade Creek Bottom again' }, { c: 'give', item: 'seed_buroak' }, { c: 'set', flag: 'seed3' }, { c: 'set', flag: 'ch3_boss' },
          ...talk(JUN, 'Three seeds.', 'Brickfield. The Everbloom Nursery. Let us find out why.'),
          { c: 'set', flag: 'ch3_done' },
        ] },
    ] },
    { run: talk('Tallow Tyrant', 'Too strong yet.', 'Clear 4 Blight along the creek first.') },
  ],

  // ----- Chapter 4: Brickfield
  enter_town: [{ run: [{ c: 'title', text: 'BRICKFIELD', sub: 'Chapter 4 · Town and Garden', chapter: 4 }] }],
  'town-guide': [
    { when: f('nursery_open'), run: talk('Clerk Dot', 'Mayor Bright is in the nursery.', 'Please be kind. She means well.') },
    { when: { all: [{ quest: 'weeds', is: 'active' }, { blight: 'town', min: 3 }] }, run: [...talk('Clerk Dot', 'The streets look better already.', 'Here is the key to Everbloom Nursery.'), { c: 'give', item: 'nurserykey' }, { c: 'set', flag: 'nursery_open' }, { c: 'quest', id: 'weeds', is: 'done' }] },
    { when: { quest: 'weeds', is: 'active' }, run: talk('Clerk Dot', 'Clear 3 Blight in town for the key.') },
    { run: [...talk('Clerk Dot', 'The Mayor sells plants that never stop growing.', 'Clear 3 Blight in town and I will unlock the nursery.'), { c: 'quest', id: 'weeds', is: 'active' }] },
  ],
  nursery_enter: [{ run: [
    { c: 'title', text: 'EVERBLOOM NURSERY', sub: 'Chapter 4', chapter: 4 },
    ...talk('Mayor Bright', 'Welcome to Everbloom! Evergreen, fast, no upkeep!'),
    { c: 'choice', who: 'You', prompt: 'How do you answer?', options: [
      { label: 'Your plants are choking Greenwood.', then: talk('Mayor Bright', 'Choking? They are our bestsellers!', 'Tallow, privet, bermuda... they thrive anywhere.') },
      { label: 'Can we talk about the Blight?', then: talk('Mayor Bright', 'Blight? We only sell healthy plants.', 'They spread all by themselves. That is the selling point!') },
    ] },
    ...talk(JUN, 'That IS the problem, Mayor.'),
    ...PRIME_FIGHT,
  ] }],
  mayor: [{ run: PRIME_FIGHT }],
  mayor2: [{ run: talk('Mayor Bright', 'Everbloom now sells natives only.', 'Sales are better than ever.') }],
  juniper_nursery: [{ run: talk(JUN, 'Take the seeds to Elder Moss.') }],
  juniper_vault: [{ run: talk(JUN, 'Stay behind me near the roots.', 'Lilies, boulders, vines. You know the drill.') }],
  'town-boss': [{ run: talk('Blight', '...') }],

  // ----- Chapter 5: the Seed Vault
  vault_enter: [{ run: [
    { c: 'title', text: 'THE SEED VAULT', sub: 'Chapter 5', chapter: 5 },
    { c: 'set', flag: 'vault_seen' },
    ...talk(JUN, 'The Blight roots go right through the walls.', 'I am coming with you. Do not argue.'),
    ...talk(PIP, 'Remember: ROOT, LEAF, BLOOM. The vault has all three.'),
  ] }],
  chest_vault: [
    { when: not('vault_chest'), run: [...talk('Chest', 'Old rangers left supplies.'), { c: 'give', item: 'nectar', n: 3 }, { c: 'dew', n: 100 }, { c: 'set', flag: 'vault_chest' }, { c: 'open' }] },
    { run: talk('Chest', 'Empty.') },
  ],
  ped1: pedestal('1', 'seed_bluebonnet', 'Bluebonnet'),
  ped2: pedestal('2', 'seed_redbud', 'Redbud'),
  ped3: pedestal('3', 'seed_buroak', 'Bur Oak'),
  ped4: pedestal('4', 'seed_liveoak', 'Live Oak'),
  altar_door: [
    { when: f('altar_ready'), run: [{ c: 'open', key: 'vault:10,6' }, { c: 'open', key: 'vault:11,6' }, say('Vault', 'The inner door opens.'), ...talk(JUN, 'Something huge is breathing in there.')] },
    { run: talk('Vault', 'Sealed. Place all four seeds.') },
  ],
  heart: [
    { when: f('heart_down'), run: talk('Greenwood', 'Quiet. Growing.') },
    { run: [
      ...talk('The Blight Heart', 'Everbloom. Evergreen. Forever.'),
      ...talk(JUN, 'Together, Rowan!'),
      { c: 'battle', name: 'The Blight Heart', boss: true, region: 'town', foes: [{ speciesId: 'tallow', level: 28 }, { speciesId: 'privet', level: 26 }, { speciesId: 'johnsongrass', level: 26 }],
        win: [{ c: 'set', flag: 'heart_down' }, ...talk(JUN, 'It is... fading.'), ...EPILOGUE], lose: [] },
    ] },
  ],
};

function pedestal(n: string, item: string, label: string): Scene[] {
  const all: Cond = { all: ['1', '2', '3', '4'].map((k) => f(`placed_${k}`)) };
  return [
    { when: f(`placed_${n}`), run: talk('Pedestal', `The ${label} seed rests here.`) },
    { when: { item }, run: [
      { c: 'take', item }, { c: 'set', flag: `placed_${n}` }, ...talk('Pedestal', `The ${label} seed glows.`),
      { c: 'if', cond: all, then: [{ c: 'set', flag: 'altar_ready' }, ...talk('Vault', 'All four seeds glow. The inner door hums.')] },
    ] },
    { run: talk('Pedestal', `Waiting for the ${label} seed.`) },
  ];
}
