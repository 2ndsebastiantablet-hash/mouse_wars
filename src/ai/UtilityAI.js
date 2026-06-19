export function clamp01(value) {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function scoreUtilities(options) {
  return options.map((option) => {
    const considerations = option.considerations.map(clamp01);
    const average = considerations.length
      ? considerations.reduce((sum, value) => sum + value, 0) / considerations.length
      : 0;
    return {
      ...option,
      score: clamp01(average * (option.weight ?? 1))
    };
  });
}

export function chooseTopUtility(scores) {
  return [...scores].sort((a, b) => b.score - a.score)[0] ?? { action: 'idle', score: 0 };
}

export function distance(a, b) {
  return Math.hypot((a.gx ?? a.x) - (b.gx ?? b.x), (a.gy ?? a.y) - (b.gy ?? b.y));
}

export function threatScore(enemy, core = { gx: 0, gy: 0 }) {
  const damage = clamp01((enemy.damage ?? 1) / 5);
  const coreProximity = clamp01(1 - distance(enemy, core) / 16);
  const health = clamp01((enemy.hp ?? 1) / Math.max(enemy.maxHp ?? enemy.hp ?? 1, 1));
  const ranged = enemy.ranged ? 0.25 : 0;
  const attacking = enemy.currentTargetId ? 0.25 : 0;
  return clamp01(damage * 0.32 + coreProximity * 0.28 + health * 0.16 + ranged + attacking);
}

export function clusterScore(enemies, position, radius = 2.5) {
  return enemies
    .filter((enemy) => distance(enemy, position) <= radius)
    .reduce((score, enemy) => score + 0.16 + threatScore(enemy) * 0.32, 0);
}

export function cooldownReady(mouse, key) {
  return (mouse.cooldowns?.[key] ?? 0) <= 0;
}
