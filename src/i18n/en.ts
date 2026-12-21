import type { CharId, SpecialId, StageId } from '../logic';

interface EnCharacter {
  readonly name: string;
  readonly style: string;
  readonly title: string;
  /** [label, description] per special. */
  readonly specials: Readonly<Record<SpecialId, readonly [string, string]>>;
}

export const EN_CHARACTERS: Readonly<Record<CharId, EnCharacter>> = {
  bram: {
    name: 'Rockfist Bram',
    style: 'Power',
    title: 'Dock porter. Heavy fists, slow feet.',
    specials: {
      forward: ['Quake Wave', 'Pounds the ground and sends a shockwave along the floor.'],
      up: ['Rockbreaker', 'Jumping uppercut that launches the target.'],
      down: ['Hammer Drop', 'Raises both fists and smashes forward. Slow but painful.'],
    },
  },
  suzu: {
    name: 'Windbell Suzu',
    style: 'Speed',
    title: 'Rooftop runner. Fast hands, light frame.',
    specials: {
      forward: ['Star Disc', 'Throws a fast spinning star blade.'],
      up: ['Whirlwind Kick', 'Quick spinning rising kick.'],
      down: ['Slide Kick', 'Slides low and kicks under the opponent.'],
    },
  },
  eko: {
    name: 'Echo Eko',
    style: 'Ranged',
    title: 'Lighthouse archer. Strong at range, weak up close.',
    specials: {
      forward: ['Quick Arrow', 'Fires an arrow fast. Low MP cost.'],
      up: ['Backflip Kick', 'Kicks away a close opponent and flips back to make space.'],
      down: ['Thunder Orb', 'Releases a slow but heavy thunder orb.'],
    },
  },
  gunda: {
    name: 'Ironarm Gunda',
    style: 'Grappler',
    title: 'Boiler-room giant. Grabs and slams. Cannot be blocked.',
    specials: {
      forward: ['Tackle Throw', 'Rushes in, grabs and throws. Unblockable.'],
      up: ['Sky Slam', 'Leaps up with the opponent and slams them down. Unblockable.'],
      down: ['Ground Stomp', 'Heavy stomp that knocks down anyone in front or behind.'],
    },
  },
  tink: {
    name: 'Gear Tink',
    style: 'Traps',
    title: 'Clockwork apprentice. Sets traps for foes to step on.',
    specials: {
      forward: ['Wind-up Mouse', 'Sends a slow mouse along the floor that explodes on contact.'],
      up: ['Spring Jump', 'Spring shoes bounce her up, hitting on the way.'],
      down: ['Gear Mine', 'Plants a mine that arms after half a second.'],
    },
  },
  pell: {
    name: 'Sprout Pell',
    style: 'Healer',
    title: 'Greenhouse herbalist. Heals herself and allies.',
    specials: {
      forward: ['Petal Dart', 'Throws a spinning petal.'],
      up: ['Vine Spin', 'Whips a vine while spinning upward.'],
      down: ['Sprout Heal', 'Casts in place to heal herself and nearby allies.'],
    },
  },
};

/** [name, description] per stage. */
export const EN_STAGES: Readonly<Record<StageId, readonly [string, string]>> = {
  pier: ['Sunset Pier', 'Flat boardwalk with railings on both sides. Pure fist fighting.'],
  cliff: ['Cliff Lift', 'Two cliffs with a gap. Only the moving lift crosses it. Falling costs HP.'],
  foundry: ['Iron Foundry', 'Three steam vents erupt in turn. Move away when the light turns red.'],
};
