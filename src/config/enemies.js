export const ENEMY_TYPES = {
  walker: {
    id: 'walker',
    name: 'Void Nibbler',
    color: '#f25f5c',
    hp: 6,
    damage: 1,
    speed: 1.15,
    range: 0.8,
    attackCooldown: 1000,
    score: 1
  },
  fast: {
    id: 'fast',
    name: 'Skitter Shard',
    color: '#ffb703',
    hp: 3,
    damage: 0.7,
    speed: 2.25,
    range: 0.65,
    attackCooldown: 760,
    score: 1
  },
  tank: {
    id: 'tank',
    name: 'Hollow Bruiser',
    color: '#9b5de5',
    hp: 18,
    damage: 2.2,
    speed: 0.7,
    range: 0.8,
    attackCooldown: 1300,
    score: 3
  },
  ranged: {
    id: 'ranged',
    name: 'Needle Spitter',
    color: '#00bbf9',
    hp: 5,
    damage: 1.5,
    speed: 0.95,
    range: 4,
    ranged: true,
    attackCooldown: 1450,
    score: 2
  },
  swarm: {
    id: 'swarm',
    name: 'Fuzz Swarm',
    color: '#f15bb5',
    hp: 2,
    damage: 0.35,
    speed: 1.85,
    range: 0.55,
    attackCooldown: 520,
    score: 0.7
  },
  boss: {
    id: 'boss',
    name: 'Cheese Eclipse',
    color: '#d00000',
    hp: 65,
    damage: 4,
    speed: 0.62,
    range: 1.2,
    elite: true,
    attackCooldown: 1200,
    score: 10
  }
};
