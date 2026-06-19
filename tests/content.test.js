import { describe, expect, test } from 'vitest';
import { WIZARD_ABILITIES } from '../src/abilities/WizardAbilities.js';
import { ENEMY_TYPES } from '../src/config/enemies.js';
import { WaveManager } from '../src/game/WaveManager.js';

describe('wizard ability catalog', () => {
  test('contains exactly the required 20 modular abilities with balancing metadata', () => {
    expect(WIZARD_ABILITIES).toHaveLength(20);
    expect(WIZARD_ABILITIES.map((ability) => ability.name)).toEqual([
      'Spark Bite',
      'Bubble Guard',
      'Blink Step',
      'Thorn Fur',
      'Mini Clone',
      'Haste Whiskers',
      'Heavy Paws',
      'Ghost Squeak',
      'Fire Crumb',
      'Ice Nibble',
      'Lucky Cheese',
      'Echo Mind',
      'Healing Fur',
      'Magnet Tail',
      'Stone Skin',
      'Moon Jump',
      'Panic Bell',
      'Royal Squeak',
      'Trap Sense',
      'Star Burst'
    ]);
    expect(WIZARD_ABILITIES.every((ability) => ability.durationMs > 0 && ability.cooldownMs > 0 && ability.visual)).toBe(true);
  });
});

describe('wave manager', () => {
  test('scales endless waves and schedules elite waves', () => {
    const waveManager = new WaveManager(ENEMY_TYPES);
    const early = waveManager.createWavePlan(1);
    const boss = waveManager.createWavePlan(5);
    const late = waveManager.createWavePlan(10);

    expect(boss.some((entry) => entry.type === 'boss')).toBe(true);
    expect(late.reduce((sum, entry) => sum + entry.count, 0)).toBeGreaterThan(early.reduce((sum, entry) => sum + entry.count, 0));
    expect(late.some((entry) => entry.statScale.speed > early[0].statScale.speed)).toBe(true);
  });
});
