export const MOUSE_TYPES = {
  longTail: {
    id: 'longTail',
    name: 'Long Tail Mouse',
    role: 'Frontline blocker',
    color: '#e7b873',
    accent: '#9a5b2f',
    hp: 10,
    damage: 2,
    range: 2,
    speed: 2.6,
    size: { w: 1, h: 1 },
    cooldowns: { attack: 650, tailSpin: 5200 }
  },
  nice: {
    id: 'nice',
    name: 'Nice Mouse',
    role: 'Rescue healer',
    color: '#8fe7ff',
    accent: '#2c82a3',
    hp: 6,
    damage: 0.4,
    range: 1,
    speed: 3.4,
    size: { w: 1, h: 1 },
    cooldowns: { heal: 2200, fly: 3600 }
  },
  wizard: {
    id: 'wizard',
    name: 'Wizard Mouse',
    role: 'Support caster',
    color: '#b98cff',
    accent: '#ffe66d',
    hp: 5,
    damage: 0.7,
    range: 4,
    speed: 2.1,
    size: { w: 1, h: 1 },
    cooldowns: { ability: 7800, frog: 13000 }
  },
  boosting: {
    id: 'boosting',
    name: 'Boosting Mouse',
    role: 'Area amplifier',
    color: '#ffe45e',
    accent: '#ff8a3d',
    hp: 7,
    damage: 0,
    range: 1,
    speed: 2.2,
    size: { w: 1, h: 1 },
    cooldowns: { pulse: 1100 }
  },
  digger: {
    id: 'digger',
    name: 'Digger Mouse',
    role: 'Reactive builder',
    color: '#c7925b',
    accent: '#5a3a22',
    hp: 8,
    damage: 0.8,
    range: 1,
    speed: 2.1,
    size: { w: 1, h: 1 },
    cooldowns: { build: 5000, attack: 900 }
  },
  explode: {
    id: 'explode',
    name: 'Explode Mouse',
    role: 'Sacrificial burst',
    color: '#ff6d5e',
    accent: '#ffd166',
    hp: 4,
    damage: 7,
    range: 1,
    speed: 2.8,
    size: { w: 1, h: 1 },
    cooldowns: { warn: 900 }
  },
  chubby: {
    id: 'chubby',
    name: 'Chubby Mouse',
    role: 'Healing anchor',
    color: '#8ef0a6',
    accent: '#2d8b57',
    hp: 18,
    damage: 0,
    range: 1,
    speed: 0.7,
    size: { w: 2, h: 1 },
    cooldowns: { healPulse: 1700 }
  }
};

export const MOUSE_ORDER = ['longTail', 'nice', 'wizard', 'boosting', 'digger', 'explode', 'chubby'];

export function roleImportance(type) {
  return {
    wizard: 1,
    boosting: 0.92,
    chubby: 0.9,
    digger: 0.82,
    nice: 0.78,
    longTail: 0.7,
    explode: 0.45
  }[type] ?? 0.5;
}
