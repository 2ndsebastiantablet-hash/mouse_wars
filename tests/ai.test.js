import { describe, expect, test } from 'vitest';
import { Blackboard } from '../src/ai/Blackboard.js';
import { scoreUtilities, chooseTopUtility } from '../src/ai/UtilityAI.js';
import { createMouseBrain } from '../src/ai/MouseBrains.js';
import { Grid } from '../src/game/Grid.js';
import { MOUSE_TYPES } from '../src/config/mice.js';

describe('blackboard signals', () => {
  test('expires old signals and keeps fresh role-readable signals', () => {
    const blackboard = new Blackboard();
    blackboard.post('dangerZone', { x: 2, y: 1 }, { sourceId: 'enemy-1', ttl: 1000, priority: 8 });
    blackboard.post('safeZone', { x: -1, y: 0 }, { sourceId: 'chubby-1', ttl: 4000, priority: 5 });

    blackboard.update(1200);

    expect(blackboard.find('dangerZone')).toHaveLength(0);
    expect(blackboard.find('safeZone')[0].position).toEqual({ x: -1, y: 0 });
  });
});

describe('utility scoring', () => {
  test('normalizes weighted considerations and selects the highest utility action', () => {
    const scores = scoreUtilities([
      { action: 'attack', weight: 1, considerations: [0.4, 0.5] },
      { action: 'block', weight: 1.4, considerations: [0.9, 0.8] },
      { action: 'retreat', weight: 0.9, considerations: [0.6, 0.2] }
    ]);

    expect(chooseTopUtility(scores).action).toBe('block');
    expect(chooseTopUtility(scores).score).toBeGreaterThan(scores[0].score);
  });
});

describe('grid placement and safety', () => {
  test('supports 2-tile Chubby Mouse placement and rejects blocked overlap', () => {
    const grid = new Grid();
    const chubby = { id: 'm1', type: 'chubby', size: MOUSE_TYPES.chubby.size, gx: 0, gy: 0 };
    const longTail = { id: 'm2', type: 'longTail', size: MOUSE_TYPES.longTail.size, gx: 1, gy: 0 };

    expect(grid.canPlace(chubby, 0, 0)).toBe(true);
    grid.occupy(chubby, 0, 0);
    expect(grid.canPlace(longTail, 1, 0)).toBe(false);
  });

  test('scores safe tiles higher when away from enemies and near healing anchors', () => {
    const grid = new Grid();
    const unsafe = grid.scoreTileSafety({ x: 0, y: 0 }, {
      enemies: [{ gx: 0, gy: 1, range: 2, damage: 3 }],
      allies: [],
      blackboardSignals: []
    });
    const safe = grid.scoreTileSafety({ x: 5, y: 5 }, {
      enemies: [{ gx: 0, gy: 1, range: 2, damage: 3 }],
      allies: [{ type: 'chubby', gx: 4, gy: 5, alive: true }],
      blackboardSignals: []
    });

    expect(safe).toBeGreaterThan(unsafe);
  });
});

describe('mouse brains', () => {
  test('Long Tail prioritizes blocking incoming pressure behind allies', () => {
    const brain = createMouseBrain('longTail');
    const mouse = { id: 'lt', type: 'longTail', gx: 0, gy: 0, hp: 7, maxHp: 10, cooldowns: { tailSpin: 0 }, buffs: [] };
    const decision = brain.decide(mouse, {
      nearbyEnemies: [{ id: 'e1', gx: 1, gy: 0, damage: 2, hp: 6, maxHp: 6, ranged: true, distanceToCore: 3 }],
      nearbyAllies: [{ id: 'wizard', type: 'wizard', gx: -1, gy: 0, hp: 2, maxHp: 5 }],
      incomingAttacks: [{ targetAllyId: 'wizard', gx: -1, gy: 0, damage: 3, eta: 0.4 }],
      corePressure: 0.2,
      blackboardSignals: []
    });

    expect(decision.state).toBe('tailSpinBlock');
    expect(decision.action).toBe('blockIncomingAttack');
  });

  test('Nice Mouse chooses rescue only when a safe drop tile exists', () => {
    const brain = createMouseBrain('nice');
    const mouse = { id: 'nice', type: 'nice', gx: 0, gy: 0, hp: 4, maxHp: 5, cooldowns: { fly: 0, heal: 0 }, buffs: [] };
    const decision = brain.decide(mouse, {
      nearbyEnemies: [{ id: 'e1', gx: 2, gy: 0, range: 1, damage: 2 }],
      nearbyAllies: [{ id: 'wiz', type: 'wizard', gx: 1, gy: 0, hp: 1, maxHp: 5 }],
      damagedAllies: [{ id: 'wiz', type: 'wizard', gx: 1, gy: 0, hp: 1, maxHp: 5 }],
      safeTiles: [{ x: -2, y: 0, safety: 0.92 }],
      blackboardSignals: []
    });

    expect(decision.state).toBe('pickupAlly');
    expect(decision.targetId).toBe('wiz');
  });
});
