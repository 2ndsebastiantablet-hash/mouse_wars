import { pickAbilityForMouse } from '../abilities/WizardAbilities.js';
import { roleImportance } from '../config/mice.js';
import { chooseTopUtility, clusterScore, cooldownReady, distance, scoreUtilities, threatScore } from './UtilityAI.js';

function baseDecision(state, action, extras = {}) {
  return {
    state,
    action,
    targetId: null,
    targetPosition: null,
    score: 0,
    signal: null,
    debug: '',
    ...extras
  };
}

function bestEnemy(enemies, corePressure = 0) {
  return [...(enemies ?? [])]
    .sort((a, b) => threatScore(b) + corePressure * 0.2 - (threatScore(a) + corePressure * 0.2))[0] ?? null;
}

function bestSafeTile(context, fallback = null) {
  return [...(context.safeTiles ?? [])].sort((a, b) => b.safety - a.safety)[0] ?? fallback;
}

function injuredValue(ally, context) {
  const healthNeed = 1 - ally.hp / Math.max(ally.maxHp, 1);
  const role = roleImportance(ally.type);
  const danger = Math.max(0, ...(context.nearbyEnemies ?? []).map((enemy) => 1 - Math.min(1, distance(enemy, ally) / 5)));
  const survival = (context.safeTiles ?? []).length ? 0.22 : -0.3;
  return healthNeed * 0.42 + role * 0.25 + danger * 0.2 + survival;
}

const brains = {
  longTail(mouse, context) {
    const enemy = bestEnemy(context.nearbyEnemies, context.corePressure);
    const incoming = (context.incomingAttacks ?? [])[0];
    const alliesBehind = (context.nearbyAllies ?? []).filter((ally) => ally.gx < mouse.gx).length;
    const lowHealth = mouse.hp / mouse.maxHp < 0.3;
    const healerNearby = (context.nearbyAllies ?? []).some((ally) => ally.type === 'nice' || ally.type === 'chubby');

    const choices = scoreUtilities([
      {
        action: 'blockIncomingAttack',
        state: 'tailSpinBlock',
        weight: 1.25,
        considerations: [incoming ? 1 : 0, cooldownReady(mouse, 'tailSpin') ? 1 : 0, Math.min(1, alliesBehind / 3 + 0.35)]
      },
      {
        action: 'attackThreat',
        state: 'attack',
        weight: 1.05,
        considerations: [enemy ? threatScore(enemy) : 0, enemy ? Math.max(0, 1 - distance(mouse, enemy) / 4) : 0.1, context.corePressure ?? 0]
      },
      {
        action: 'retreatToSafeTile',
        state: 'retreat',
        weight: 0.92,
        considerations: [lowHealth && !healerNearby ? 1 : 0, bestSafeTile(context)?.safety ?? 0, 1 - (context.corePressure ?? 0)]
      },
      {
        action: 'holdGuardLine',
        state: 'guard',
        weight: 0.65,
        considerations: [0.7, context.corePressure ?? 0.2]
      }
    ]);
    const top = chooseTopUtility(choices);
    if (top.action === 'attackThreat' && enemy) {
      return baseDecision(top.state, top.action, { targetId: enemy.id, targetPosition: { x: enemy.gx, y: enemy.gy }, score: top.score, debug: `Threat ${enemy.id}` });
    }
    if (top.action === 'retreatToSafeTile') {
      return baseDecision(top.state, top.action, { targetPosition: bestSafeTile(context), score: top.score });
    }
    return baseDecision(top.state, top.action, { score: top.score, targetId: incoming?.targetAllyId ?? null, debug: incoming ? 'Protecting rear ally' : 'Guarding core lane' });
  },

  nice(mouse, context) {
    const injured = [...(context.damagedAllies ?? [])].sort((a, b) => injuredValue(b, context) - injuredValue(a, context))[0] ?? null;
    const safeDrop = bestSafeTile(context);
    const selfDanger = Math.max(0, ...(context.nearbyEnemies ?? []).map((enemy) => Math.max(0, 1 - distance(mouse, enemy) / 3)));
    const choices = scoreUtilities([
      {
        action: 'carryRescue',
        state: 'pickupAlly',
        weight: 1.22,
        considerations: [injured ? injuredValue(injured, context) : 0, cooldownReady(mouse, 'fly') ? 1 : 0, safeDrop ? safeDrop.safety : 0]
      },
      {
        action: 'healAlly',
        state: 'healAlly',
        weight: 1,
        considerations: [injured ? injuredValue(injured, context) : 0, cooldownReady(mouse, 'heal') ? 1 : 0, injured ? Math.max(0, 1 - distance(mouse, injured) / 2) : 0]
      },
      {
        action: 'retreat',
        state: 'selfPreserve',
        weight: 0.9,
        considerations: [selfDanger, bestSafeTile(context)?.safety ?? 0.2]
      },
      { action: 'scan', state: 'scanForInjured', weight: 0.5, considerations: [0.6] }
    ]);
    const top = chooseTopUtility(choices);
    return baseDecision(top.state, top.action, {
      targetId: injured?.id ?? null,
      targetPosition: top.action === 'carryRescue' ? safeDrop : injured ? { x: injured.gx, y: injured.gy } : bestSafeTile(context),
      score: top.score,
      debug: injured ? `Rescue value ${injuredValue(injured, context).toFixed(2)}` : 'No injuries'
    });
  },

  wizard(mouse, context) {
    const dangerousEnemy = bestEnemy(context.nearbyEnemies, context.corePressure);
    const allyEmergency = (context.damagedAllies ?? []).find((ally) => ally.hp / ally.maxHp < 0.2 && roleImportance(ally.type) > 0.75);
    const buffTarget = [...(context.nearbyAllies ?? [])]
      .filter((ally) => ally.id !== mouse.id && !(ally.buffs ?? []).length)
      .sort((a, b) => roleImportance(b.type) - roleImportance(a.type))[0] ?? null;
    const choices = scoreUtilities([
      {
        action: 'frogEnemy',
        state: 'frogEnemy',
        weight: 1.35,
        considerations: [dangerousEnemy ? threatScore(dangerousEnemy) : 0, cooldownReady(mouse, 'frog') ? 1 : 0, context.corePressure ?? 0]
      },
      {
        action: 'frogAllyEmergency',
        state: 'frogAllyEmergency',
        weight: 1.2,
        considerations: [allyEmergency ? 1 : 0, cooldownReady(mouse, 'frog') ? 1 : 0, allyEmergency ? roleImportance(allyEmergency.type) : 0]
      },
      {
        action: 'castAbility',
        state: 'castAbility',
        weight: 1,
        considerations: [buffTarget ? roleImportance(buffTarget.type) : 0, cooldownReady(mouse, 'ability') ? 1 : 0, context.corePressure ?? 0.35]
      },
      { action: 'repositionBehindLine', state: 'reposition', weight: 0.75, considerations: [bestSafeTile(context)?.safety ?? 0.2] }
    ]);
    const top = chooseTopUtility(choices);
    const target = top.action === 'frogEnemy' ? dangerousEnemy : top.action === 'frogAllyEmergency' ? allyEmergency : buffTarget;
    return baseDecision(top.state, top.action, {
      targetId: target?.id ?? null,
      targetPosition: target ? { x: target.gx, y: target.gy } : bestSafeTile(context),
      score: top.score,
      debug: top.action === 'castAbility' && target ? `Preparing ${pickAbilityForMouse(target, context).name}` : 'Controlling threat'
    });
  },

  boosting(mouse, context) {
    const clusters = context.allyClusters ?? [];
    const cluster = [...clusters].sort((a, b) => b.value - a.value)[0] ?? null;
    const threatened = (context.nearbyEnemies ?? []).some((enemy) => distance(enemy, mouse) < 2.5);
    if (threatened) return baseDecision('retreat', 'retreat', { targetPosition: bestSafeTile(context), score: 0.82 });
    if (cluster) {
      return baseDecision(cluster.emergency ? 'emergencyBoost' : 'moveToBoostPosition', 'boostCluster', {
        targetPosition: cluster.position,
        score: Math.min(1, cluster.value),
        debug: `Cluster value ${cluster.value.toFixed(2)}`
      });
    }
    return baseDecision('scanClusters', 'scan', { targetPosition: bestSafeTile(context), score: 0.35 });
  },

  digger(mouse, context) {
    const barrierSignal = (context.blackboardSignals ?? []).find((signal) => signal.type === 'barrierNeeded');
    const lastHit = mouse.lastDamageSource;
    const enemy = bestEnemy(context.nearbyEnemies, context.corePressure);
    const shouldBuild = cooldownReady(mouse, 'build') && (lastHit || barrierSignal || (context.corePressure ?? 0) > 0.55);
    if (shouldBuild) {
      const structure = lastHit?.kind === 'surrounded' || (context.nearbyEnemies ?? []).length > 4 ? 'dam' : lastHit?.kind === 'ranged' ? 'barricade' : 'wall';
      return baseDecision(`build${structure[0].toUpperCase()}${structure.slice(1)}`, 'buildStructure', {
        targetPosition: barrierSignal?.position ?? (enemy ? { x: enemy.gx, y: enemy.gy } : { x: mouse.gx + 1, y: mouse.gy }),
        structure,
        signal: barrierSignal,
        score: 0.86
      });
    }
    if (enemy && distance(mouse, enemy) < 1.5) return baseDecision('monitorThreats', 'attackThreat', { targetId: enemy.id, targetPosition: { x: enemy.gx, y: enemy.gy }, score: 0.55 });
    return baseDecision('monitorThreats', 'watchPaths', { targetPosition: bestSafeTile(context), score: 0.4 });
  },

  explode(mouse, context) {
    const enemies = context.nearbyEnemies ?? [];
    const value = clusterScore(enemies, mouse, 2.2);
    const importantAlliesClose = (context.nearbyAllies ?? []).filter((ally) => roleImportance(ally.type) > 0.72 && distance(ally, mouse) <= 1.8).length;
    if (value > 0.85 && importantAlliesClose === 0) return baseDecision('baitAttack', 'acceptHitForExplosion', { score: value, debug: 'High-value blast' });
    const clusterEnemy = [...enemies].sort((a, b) => clusterScore(enemies, b, 2.5) - clusterScore(enemies, a, 2.5))[0] ?? null;
    if (clusterEnemy) return baseDecision('seekCluster', 'moveToCluster', { targetPosition: { x: clusterEnemy.gx, y: clusterEnemy.gy }, score: Math.min(1, value + 0.25) });
    return baseDecision('holdPosition', 'stageAwayFromAllies', { targetPosition: bestSafeTile(context), score: 0.32 });
  },

  chubby(mouse, context) {
    const damagedNear = (context.damagedAllies ?? []).filter((ally) => distance(ally, mouse) <= 2).length;
    const pressure = context.corePressure ?? 0;
    const threatened = (context.nearbyEnemies ?? []).some((enemy) => distance(enemy, mouse) < 2);
    if (threatened && pressure > 0.45) return baseDecision('bodyBlock', 'braceAndBlock', { score: 0.82 });
    if (damagedNear > 0) return baseDecision('healPulse', 'healNearby', { score: Math.min(1, damagedNear / 4 + 0.4) });
    if (threatened) return baseDecision('dangerBrace', 'brace', { score: 0.58 });
    return baseDecision('anchor', 'createSafeZone', { score: 0.45 });
  }
};

export function createMouseBrain(type) {
  const decide = brains[type] ?? (() => baseDecision('idle', 'wait'));
  return { decide };
}
