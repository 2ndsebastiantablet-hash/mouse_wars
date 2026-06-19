import { WAVE_SETTINGS } from '../config/waves.js';

export class WaveManager {
  constructor(enemyTypes, settings = WAVE_SETTINGS) {
    this.enemyTypes = enemyTypes;
    this.settings = settings;
    this.wave = 0;
    this.timeUntilNextWave = 600;
    this.pendingSpawns = [];
  }

  createWavePlan(waveNumber) {
    const scale = 1 + waveNumber * 0.11;
    const speedScale = 1 + Math.floor(waveNumber / 3) * 0.045;
    const damageScale = 1 + Math.floor(waveNumber / 4) * 0.06;
    const countBase = 5 + Math.floor(waveNumber * 1.7);
    const plan = [
      { type: 'walker', count: countBase, statScale: { hp: scale, speed: speedScale, damage: damageScale } }
    ];

    if (waveNumber >= 2) plan.push({ type: 'fast', count: Math.floor(2 + waveNumber * 0.6), statScale: { hp: scale * 0.9, speed: speedScale * 1.05, damage: damageScale } });
    if (waveNumber >= 3) plan.push({ type: 'ranged', count: Math.floor(1 + waveNumber * 0.35), statScale: { hp: scale, speed: speedScale, damage: damageScale * 1.08 } });
    if (waveNumber >= 4) plan.push({ type: 'tank', count: Math.floor(1 + waveNumber * 0.25), statScale: { hp: scale * 1.12, speed: speedScale, damage: damageScale * 1.12 } });
    if (waveNumber >= 6) plan.push({ type: 'swarm', count: Math.floor(4 + waveNumber * 0.8), statScale: { hp: scale, speed: speedScale * 1.08, damage: damageScale } });
    if (waveNumber % this.settings.eliteEvery === 0) plan.push({ type: 'boss', count: Math.max(1, Math.floor(waveNumber / 10) + 1), statScale: { hp: scale * 1.3, speed: speedScale, damage: damageScale * 1.25 } });

    return plan;
  }

  update(deltaMs, spawnEnemy) {
    this.timeUntilNextWave -= deltaMs;
    if (this.timeUntilNextWave <= 0 && this.pendingSpawns.length === 0) {
      this.wave += 1;
      this.pendingSpawns = this.expandPlan(this.createWavePlan(this.wave));
      this.timeUntilNextWave = this.settings.waveBreakMs + Math.max(400, this.settings.baseDelayMs - this.wave * 80);
    }

    const ready = [];
    for (const spawn of this.pendingSpawns) {
      spawn.delay -= deltaMs;
      if (spawn.delay <= 0) ready.push(spawn);
    }
    this.pendingSpawns = this.pendingSpawns.filter((spawn) => spawn.delay > 0);
    for (const spawn of ready) spawnEnemy(spawn);
  }

  expandPlan(plan) {
    const spawns = [];
    let delay = 0;
    for (const entry of plan) {
      for (let index = 0; index < entry.count; index += 1) {
        spawns.push({ ...entry, delay: delay + index * 190 + Math.random() * 120 });
      }
      delay += entry.count * 90;
    }
    return spawns;
  }
}
