/** Everything tunable lives here: maps, bosses, tricks, gear, skills, crew, paint, jobs. */

export type MapId = 'pines' | 'pier' | 'freezer' | 'neon' | 'grill' | 'lunar';
export type Feature = 'roll' | 'kicker' | 'gap' | 'drop' | 'bounce' | 'boost' | 'rail' | 'mega';
export type AttackKind = 'lob' | 'aim' | 'spread' | 'homing' | 'beam';

export interface BossDef {
  name: string; title: string; hp: number; size: number; at: number;
  attacks: AttackKind[]; cooldown: number; ammo: string; intro: string; taunt: string; defeat: string; trophy: string;
}
export interface MapDef {
  id: MapId; name: string; blurb: string; seed: number; gravity: number; drag: number; friction: number;
  hill: number; ramp: number; length: number; trend: number; cash: number;
  gap: 'pond' | 'sea' | 'slush' | 'canal' | 'lava' | 'crater';
  mix: Partial<Record<Feature, number>>; boss: BossDef; bpm: number;
}

export const MAPS: MapDef[] = [
  {
    id: 'pines', name: 'Shady Pines', blurb: 'A quiet retirement village with one very steep driveway.',
    seed: 11, gravity: 12, drag: 0.0016, friction: 0.075, hill: 15, ramp: 0.5, length: 900, trend: 0.03, cash: 1, gap: 'pond', bpm: 112,
    mix: { roll: 4, kicker: 4, drop: 3, bounce: 1.5, rail: 1, gap: 1 },
    boss: {
      name: 'Lawn Enforcement', title: 'Robo-mower of the Residents’ Committee', hp: 450, size: 2.1, at: 200,
      attacks: ['lob', 'aim'], cooldown: 2.6, ammo: 'gnome', intro: 'Your grass is 4 mm too long.', taunt: 'Fine issued. Have a nice day.', defeat: 'Warranty… void…', trophy: 'Golden Gnome',
    },
  },
  {
    id: 'pier', name: 'Pier Pressure', blurb: 'Sea air, rotten planks and a gull who runs the place.',
    seed: 47, gravity: 12, drag: 0.0015, friction: 0.07, hill: 19, ramp: 0.54, length: 1300, trend: 0.03, cash: 1.5, gap: 'sea', bpm: 124,
    mix: { roll: 2, kicker: 4, gap: 4, bounce: 3, rail: 3, drop: 2 },
    boss: {
      name: 'Sal Monella', title: 'Runs the pier. Runs from health inspectors.', hp: 3600, size: 2.3, at: 320,
      attacks: ['aim', 'lob', 'spread'], cooldown: 2.3, ammo: 'fish', intro: 'Lovely chips. Mine now.', taunt: 'Come back when you’re bait.', defeat: 'Tell my eggs… I loved them…', trophy: 'Tiny Fedora',
    },
  },
  {
    id: 'freezer', name: 'The Frozen Aisle', blurb: 'OmniMart’s freezer section got so big it has weather.',
    seed: 83, gravity: 11.5, drag: 0.0014, friction: 0.05, hill: 25, ramp: 0.58, length: 1800, trend: 0.032, cash: 2.2, gap: 'slush', bpm: 100,
    mix: { roll: 3, kicker: 3, drop: 5, mega: 1.5, rail: 2, gap: 2, boost: 1 },
    boss: {
      name: 'Brain Freeze', title: 'An ice lolly with a grudge', hp: 20000, size: 2.7, at: 450,
      attacks: ['spread', 'aim', 'beam'], cooldown: 2.1, ammo: 'icicle', intro: 'Everyone licked me. Nobody liked me.', taunt: 'Stay frosty, sweetie.', defeat: 'I’m… just… a puddle…', trophy: 'Lolly Stick of Destiny',
    },
  },
  {
    id: 'neon', name: 'Neon Night Market', blurb: 'Open 25 hours. Rooftops, noodle steam and boost strips.',
    seed: 128, gravity: 12, drag: 0.0013, friction: 0.06, hill: 30, ramp: 0.6, length: 2400, trend: 0.03, cash: 3.2, gap: 'canal', bpm: 128,
    mix: { roll: 1.5, kicker: 4, gap: 3, boost: 4, rail: 4, bounce: 2, mega: 1 },
    boss: {
      name: 'Unexpected Item', title: 'Self-checkout, fully self-aware', hp: 90000, size: 2.8, at: 600,
      attacks: ['beam', 'spread', 'homing'], cooldown: 1.9, ammo: 'barcode', intro: 'Unexpected grandma in bagging area.', taunt: 'Please wait for assistance. Forever.', defeat: 'Please… take… your items…', trophy: 'Bag for Life',
    },
  },
  {
    id: 'grill', name: 'Mount Barbecue', blurb: 'An active volcano. The locals season it.',
    seed: 211, gravity: 12.5, drag: 0.0012, friction: 0.062, hill: 38, ramp: 0.64, length: 3000, trend: 0.036, cash: 4.5, gap: 'lava', bpm: 138,
    mix: { roll: 2, kicker: 3, gap: 4, drop: 4, mega: 3, boost: 2, rail: 2 },
    boss: {
      name: 'Grill Sergeant', title: 'Medium rare, extremely angry', hp: 320000, size: 3, at: 750,
      attacks: ['homing', 'spread', 'lob', 'beam'], cooldown: 1.7, ammo: 'sausage', intro: 'Give me twenty! Minutes! Each side!', taunt: 'You are undercooked, recruit.', defeat: 'Well… done…', trophy: 'Tongs of Valour',
    },
  },
  {
    id: 'lunar', name: 'Lunar Overflow Parking', blurb: 'Where OmniMart parks the carts nobody returned.',
    seed: 377, gravity: 5.6, drag: 0.0005, friction: 0.055, hill: 50, ramp: 0.7, length: 4200, trend: 0.03, cash: 6, gap: 'crater', bpm: 92,
    mix: { roll: 3, kicker: 4, gap: 3, mega: 3, bounce: 2, boost: 3, drop: 2 },
    boss: {
      name: 'The Chairman', title: 'CEO of OmniMart. Literally a chair.', hp: 850000, size: 3.3, at: 1000,
      attacks: ['beam', 'homing', 'spread', 'aim', 'lob'], cooldown: 1.45, ammo: 'coin', intro: 'I own the moon, Blanche. Do sit down.', taunt: 'This meeting is adjourned.', defeat: 'I… do not… recline…', trophy: 'The Whole Company',
    },
  },
];
export const mapById = (id: MapId) => MAPS.find((m) => m.id === id)!;

export type TrickKey = 'J' | 'K' | 'L' | 'I';
export type TrickMod = '' | 'up' | 'down';
export interface TrickDef { id: string; name: string; key: TrickKey; mod: TrickMod; level: number; pts: number; time: number; note: string; sig?: boolean }
/** `time` is the hold needed to complete it; keep holding and it keeps paying. */
export const TRICKS: TrickDef[] = [
  { id: 'washline', name: 'Washing Line', key: 'J', mod: '', level: 1, pts: 60, time: 0.42, note: 'Hang off the handle, flap in the breeze.' },
  { id: 'wave', name: 'Royal Wave', key: 'K', mod: '', level: 1, pts: 50, time: 0.36, note: 'Stand on the seat. Acknowledge your public.' },
  { id: 'tea', name: 'Tea Time', key: 'L', mod: '', level: 2, pts: 90, time: 0.55, note: 'Legs crossed, pinky out.' },
  { id: 'bell', name: 'Church Bell', key: 'J', mod: 'up', level: 4, pts: 140, time: 0.62, note: 'Handstand on the handle.' },
  { id: 'bingo', name: 'Full House', key: 'K', mod: 'up', level: 6, pts: 150, time: 0.6, note: 'Star jump. Shout it.' },
  { id: 'under', name: 'Undercarriage', key: 'J', mod: 'down', level: 8, pts: 190, time: 0.7, note: 'Inspect the wheels. From below.' },
  { id: 'luggage', name: 'Lost Luggage', key: 'K', mod: 'down', level: 11, pts: 240, time: 0.8, note: 'Throw the cart. Catch the cart.' },
  { id: 'hip', name: 'Hip Replacement', key: 'L', mod: 'up', level: 14, pts: 280, time: 0.85, note: 'Full body helicopter above the basket.' },
  { id: 'nap', name: 'Power Nap', key: 'L', mod: 'down', level: 17, pts: 330, time: 1.0, note: 'Genuinely fall asleep.' },
  { id: 'cake', name: 'Birthday Cake', key: 'I', mod: '', level: 10, pts: 900, time: 1.1, note: 'Signature. Seventy-one candles.', sig: true },
  { id: 'curtain', name: 'Final Curtain', key: 'I', mod: 'up', level: 20, pts: 1800, time: 1.3, note: 'Signature. Bow. Roses. More bowing.', sig: true },
  { id: 'will', name: 'Last Will & Testament', key: 'I', mod: 'down', level: 28, pts: 3400, time: 1.5, note: 'Signature. Read aloud, upside down.', sig: true },
];
export const FLIP_PTS = 80;

export type GearId = 'shoes' | 'wheels' | 'frame' | 'springs' | 'rocket' | 'tank' | 'umbrella' | 'bag';
export interface GearDef { id: GearId; name: string; base: number; growth: number; what: string; tiers: [string, string, string, string]; stat: (l: number) => string }
export const GEAR_MAX = 10;
export const GEAR: GearDef[] = [
  { id: 'shoes', name: 'Shoes', base: 40, growth: 2.15, what: 'Push faster before you hop in.', tiers: ['Slippers', 'Orthopaedics', 'Bowling Shoes', 'Track Spikes'], stat: (l) => `${(8 + l * 0.9).toFixed(1)} m/s sprint` },
  { id: 'wheels', name: 'Wheels', base: 50, growth: 2.15, what: 'Less friction, longer rolls.', tiers: ['The Wobbly One', 'Rubber Castors', 'Skate Wheels', 'Maglev Discs'], stat: (l) => (l ? `−${Math.round((1 - Math.pow(0.88, l)) * 100)}% friction` : 'Squeaky') },
  { id: 'frame', name: 'Frame', base: 60, growth: 2.15, what: 'Survive harder landings.', tiers: ['Rust & Hope', 'Welded Steel', 'Roll Cage', 'Titanium'], stat: (l) => `${(20 + l * 3.2).toFixed(0)} m/s impact` },
  { id: 'springs', name: 'Springs', base: 90, growth: 2.15, what: 'Bigger pops. Tap Space as you land to bounce.', tiers: ['Old Mattress', 'Pogo Coils', 'Truck Shocks', 'Kangaroo Core'], stat: (l) => `${Math.round((0.28 + l * 0.05) * 100)}% bounce` },
  { id: 'rocket', name: 'Rocket', base: 160, growth: 2.15, what: 'Shift to burn. Pushes where the cart points.', tiers: ['Shaken Cola', 'Fire Extinguisher', 'Firework Bundle', 'Surplus Booster'], stat: (l) => (l ? `${10 + l * 3} m/s² thrust` : 'Not fitted') },
  { id: 'tank', name: 'Tank', base: 120, growth: 2.15, what: 'More seconds of rocket.', tiers: ['Thermos', 'Jerry Can', 'Beer Keg', 'Tanker'], stat: (l) => `${(0.9 + l * 0.32).toFixed(1)} s of burn` },
  { id: 'umbrella', name: 'Umbrella', base: 200, growth: 2.15, what: 'Hold Space in the air to glide.', tiers: ['Bus Stop Find', 'Golf Umbrella', 'Beach Parasol', 'Market Canopy'], stat: (l) => (l ? `${(0.7 + l * 0.42).toFixed(1)} s of glide` : 'Not fitted') },
  { id: 'bag', name: 'Handbag', base: 80, growth: 2.15, what: 'Tricks lob groceries at bosses. Heavier bag, harder groceries.', tiers: ['Coin Purse', 'Weekend Bag', 'Bowling Bag', 'Bag of Bricks'], stat: (l) => `${Math.round(8 * Math.pow(1.72, l))} damage` },
];

export type SkillId = 'laps' | 'getaway' | 'tuck' | 'chicken' | 'downhill' | 'knickers' | 'ear' | 'hands' | 'swat' | 'wind' | 'crowd' | 'quick' | 'coupon' | 'fan' | 'encore';
export interface SkillDef { id: SkillId; branch: 0 | 1 | 2; tier: number; name: string; max: number; what: (r: number) => string }
export const BRANCHES = ['Legs', 'Nerve', 'Showbiz'];
/** Points needed in a branch before each tier opens. */
export const TIER_GATE = [0, 3, 6, 10, 15];
const pc = (per: number) => (r: number) => `+${Math.max(1, r) * per}%`;
export const SKILLS: SkillDef[] = [
  { id: 'laps', branch: 0, tier: 0, name: 'Warm-up Laps', max: 5, what: (r) => `${pc(6)(r)} sprint speed` },
  { id: 'getaway', branch: 0, tier: 1, name: 'Clean Getaway', max: 5, what: (r) => `Perfect hop zone ${pc(20)(r)} wider, ${pc(4)(r)} speed` },
  { id: 'tuck', branch: 0, tier: 2, name: 'Tuck and Cover', max: 5, what: (r) => `−${Math.max(1, r) * 8}% air drag` },
  { id: 'chicken', branch: 0, tier: 3, name: 'Spring Chicken', max: 5, what: (r) => `${pc(12)(r)} pop and bounce` },
  { id: 'downhill', branch: 0, tier: 4, name: 'All Downhill From Here', max: 5, what: (r) => `${pc(6)(r)} pull on down-slopes` },
  { id: 'knickers', branch: 1, tier: 0, name: 'Iron Knickers', max: 5, what: (r) => `${pc(8)(r)} impact tolerance` },
  { id: 'hands', branch: 1, tier: 1, name: 'Soft Hands', max: 5, what: (r) => `${pc(12)(r)} landing window` },
  { id: 'ear', branch: 1, tier: 2, name: 'Inner Ear', max: 3, what: (r) => `Cart levels itself, strength ${Math.max(1, r)}` },
  { id: 'swat', branch: 1, tier: 3, name: 'Swat Team', max: 5, what: (r) => `Swatted shots deal ${pc(40)(r)} damage` },
  { id: 'wind', branch: 1, tier: 4, name: 'Second Wind', max: 2, what: (r) => `Walk off ${Math.max(1, r)} crash${r > 1 ? 'es' : ''} per run` },
  { id: 'crowd', branch: 2, tier: 0, name: 'Crowd Pleaser', max: 5, what: (r) => `${pc(10)(r)} trick points` },
  { id: 'quick', branch: 2, tier: 1, name: 'Quick Change', max: 5, what: (r) => `Tricks finish ${Math.max(1, r) * 6}% sooner` },
  { id: 'coupon', branch: 2, tier: 2, name: 'Coupon Queen', max: 5, what: (r) => `${pc(12)(r)} cash` },
  { id: 'fan', branch: 2, tier: 3, name: 'Fan Mail', max: 5, what: (r) => `${pc(12)(r)} XP` },
  { id: 'encore', branch: 2, tier: 4, name: 'Encore', max: 5, what: (r) => `${pc(20)(r)} hype gain` },
];

export type CrewId = 'walt' | 'dot' | 'gus' | 'mei' | 'fury' | 'biscuit';
export interface CrewDef { id: CrewId; name: string; job: string; perk: string; cost: number; level: number }
export const CREW: CrewDef[] = [
  { id: 'biscuit', name: 'Biscuit', job: 'Dachshund, unlicensed', perk: 'Coins fly to you from much further away', cost: 400, level: 3 },
  { id: 'dot', name: 'Dot', job: 'Trumpet, brass band', perk: '+25% trick points', cost: 1500, level: 5 },
  { id: 'walt', name: 'Walt', job: 'Crop duster, grounded', perk: '+45% rocket fuel', cost: 6000, level: 9 },
  { id: 'mei', name: 'Mei', job: 'Competitive knitter', perk: 'Catches one bad landing per run', cost: 24000, level: 13 },
  { id: 'gus', name: 'Gus', job: 'Goose', perk: '+50% glide time', cost: 90000, level: 18 },
  { id: 'fury', name: 'Sister Fury', job: 'Convent darts captain', perk: '+40% boss damage', cost: 300000, level: 23 },
];
export const CREW_SLOTS = [3, 12, 22];

export interface PaintDef { id: string; name: string; cost: number; body: string; trim: string }
export const PAINTS: PaintDef[] = [
  { id: 'chrome', name: 'Car Park Chrome', cost: 0, body: '#c9d6e2', trim: '#e4002b' },
  { id: 'ketchup', name: 'Ketchup', cost: 300, body: '#ff5a4d', trim: '#ffd400' },
  { id: 'minty', name: 'Denture Mint', cost: 2500, body: '#6fe3c1', trim: '#ffffff' },
  { id: 'grape', name: 'Cough Syrup', cost: 20000, body: '#9b6bff', trim: '#ff8ad8' },
  { id: 'hazard', name: 'Wet Floor', cost: 120000, body: '#ffd400', trim: '#1b2355' },
  { id: 'gold', name: 'Pension Gold', cost: 1000000, body: '#ffb51f', trim: '#fff3b8' },
];

const s = (n: number) => (n === 1 ? '' : 's');
export type JobStat = 'dist' | 'height' | 'air' | 'flips' | 'tricks' | 'perfects' | 'coins' | 'combo' | 'swats' | 'speed' | 'grind' | 'bounces';
export const JOBS: { stat: JobStat; text: (n: number) => string; base: number; step: number }[] = [
  { stat: 'dist', text: (n) => `Travel ${n} m in one run`, base: 120, step: 130 },
  { stat: 'tricks', text: (n) => `Land ${n} trick${s(n)} in one run`, base: 3, step: 3 },
  { stat: 'flips', text: (n) => `Land ${n} flip${s(n)} in one run`, base: 1, step: 2 },
  { stat: 'height', text: (n) => `Get ${n} m off the ground`, base: 9, step: 7 },
  { stat: 'coins', text: (n) => `Grab ${n} coins in one run`, base: 8, step: 9 },
  { stat: 'perfects', text: (n) => `Stick ${n} perfect landings in one run`, base: 2, step: 1 },
  { stat: 'air', text: (n) => `Stay airborne ${n} s in one jump`, base: 2, step: 1 },
  { stat: 'speed', text: (n) => `Hit ${n} km/h`, base: 90, step: 15 },
  { stat: 'combo', text: (n) => `Land a ${n}-move combo`, base: 3, step: 1 },
  { stat: 'swats', text: (n) => `Swat ${n} thing${s(n)} out of the air in one run`, base: 1, step: 1 },
  { stat: 'grind', text: (n) => `Grind rails for ${n} m in one run`, base: 15, step: 20 },
  { stat: 'bounces', text: (n) => `Bounce off ${n} landing${s(n)} in one run`, base: 1, step: 1 },
];
