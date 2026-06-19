import { MOUSE_TYPES } from '../config/mice.js';
import { createMouseBrain } from '../ai/MouseBrains.js';

let mouseCounter = 0;

export class Mouse {
  constructor(type, gx, gy) {
    const config = MOUSE_TYPES[type];
    this.id = `mouse-${++mouseCounter}`;
    this.type = type;
    this.name = config.name;
    this.role = config.role;
    this.gx = gx;
    this.gy = gy;
    this.size = config.size;
    this.hp = config.hp;
    this.maxHp = config.hp;
    this.damage = config.damage;
    this.range = config.range;
    this.speed = config.speed;
    this.color = config.color;
    this.accent = config.accent;
    this.cooldownDurations = config.cooldowns;
    this.cooldowns = Object.fromEntries(Object.keys(config.cooldowns).map((key) => [key, 0]));
    this.state = type === 'chubby' ? 'anchor' : 'idle';
    this.action = 'spawn';
    this.currentTargetId = null;
    this.chosenAction = 'spawn';
    this.topUtilityScore = 0;
    this.reactingSignal = null;
    this.alive = true;
    this.buffs = [];
    this.frogUntil = 0;
    this.brain = createMouseBrain(type);
    this.lastDamageSource = null;
    this.lastDamageAgeMs = 0;
    this.lastDecision = null;
    this.carryingId = null;
    this.healAccumulator = 0;
  }

  get boosted() {
    return this.buffs.some((buff) => buff.id === 'boosted');
  }

  get frog() {
    return this.frogUntil > 0;
  }

  takeDamage(amount, source = {}) {
    if (this.frog || !this.alive) return 0;
    const shield = this.buffs.find((buff) => buff.id === 'bubbleGuard');
    const stone = this.buffs.find((buff) => buff.id === 'stoneSkin');
    const lucky = this.buffs.find((buff) => buff.id === 'luckyCheese');
    let final = amount;
    if (shield) final *= 0.45;
    if (stone) final *= 0.65;
    this.hp -= final;
    this.lastDamageSource = source;
    this.lastDamageAgeMs = 1500;
    if (this.hp <= 0 && lucky) {
      this.hp = 1;
      this.buffs = this.buffs.filter((buff) => buff !== lucky);
    }
    if (this.hp <= 0) this.alive = false;
    return final;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  tickTimers(deltaMs) {
    for (const key of Object.keys(this.cooldowns)) {
      this.cooldowns[key] = Math.max(0, this.cooldowns[key] - deltaMs);
    }
    this.buffs = this.buffs
      .map((buff) => ({ ...buff, remainingMs: buff.remainingMs - deltaMs }))
      .filter((buff) => buff.remainingMs > 0);
    this.frogUntil = Math.max(0, this.frogUntil - deltaMs);
    this.lastDamageAgeMs = Math.max(0, this.lastDamageAgeMs - deltaMs);
    if (this.lastDamageAgeMs <= 0) this.lastDamageSource = null;
  }

  perceive(world) {
    const nearbyEnemies = world.enemies
      .filter((enemy) => enemy.alive && Math.hypot(enemy.gx - this.gx, enemy.gy - this.gy) <= 8)
      .map((enemy) => ({ ...enemy.snapshot(), distanceToCore: Math.hypot(enemy.gx, enemy.gy) }));
    const nearbyAllies = world.mice
      .filter((ally) => ally.alive && ally.id !== this.id && Math.hypot(ally.gx - this.gx, ally.gy - this.gy) <= 7)
      .map((ally) => ally.snapshot());
    const damagedAllies = nearbyAllies.filter((ally) => ally.hp < ally.maxHp);
    const safeTiles = world.grid.nearbyTiles(this, this.type === 'nice' ? 5 : 4, {
      enemies: world.enemies,
      allies: world.mice,
      blackboardSignals: world.blackboard.all()
    }).filter((tile) => world.grid.canPlace(this, tile.x, tile.y)).slice(0, 8);
    const incomingAttacks = world.projectiles
      .filter((projectile) => Math.hypot(projectile.x - this.gx, projectile.y - this.gy) < 5)
      .map((projectile) => ({ targetAllyId: projectile.targetId, gx: projectile.x, gy: projectile.y, damage: projectile.damage, eta: projectile.lifeMs / 1000 }));
    const allyClusters = buildAllyClusters(world.mice, world.enemies);

    return {
      nearbyEnemies,
      nearbyAllies,
      damagedAllies,
      safeTiles,
      incomingAttacks,
      allyClusters,
      corePressure: world.corePressure(),
      blackboardSignals: world.blackboard.all()
    };
  }

  update(deltaMs, world) {
    this.tickTimers(deltaMs);
    if (!this.alive || this.frog) {
      this.state = this.frog ? 'frog' : 'dead';
      this.action = 'disabled';
      return;
    }
    const context = this.perceive(world);
    const decision = this.brain.decide(this, context);
    this.lastDecision = decision;
    this.state = decision.state;
    this.action = decision.action;
    this.chosenAction = decision.action;
    this.currentTargetId = decision.targetId;
    this.topUtilityScore = decision.score;
    this.reactingSignal = decision.signal?.type ?? null;
    applyDecision(this, decision, world, deltaMs);
  }

  snapshot() {
    return {
      id: this.id,
      type: this.type,
      name: this.name,
      gx: this.gx,
      gy: this.gy,
      hp: this.hp,
      maxHp: this.maxHp,
      range: this.range,
      damage: this.damage,
      buffs: this.buffs,
      cooldowns: this.cooldowns,
      alive: this.alive,
      size: this.size
    };
  }
}

function applyDecision(mouse, decision, world, deltaMs) {
  switch (decision.action) {
    case 'attackThreat':
      attackTarget(mouse, world.findEnemy(decision.targetId), world);
      break;
    case 'blockIncomingAttack':
      if (mouse.cooldowns.tailSpin <= 0) {
        mouse.cooldowns.tailSpin = mouse.cooldownDurations.tailSpin * (mouse.boosted ? 0.72 : 1);
        world.blackboard.post('dangerZone', { x: mouse.gx + 1, y: mouse.gy }, { sourceId: mouse.id, ttl: 900, priority: 2 });
      }
      break;
    case 'healAlly':
      healAlly(mouse, world.findMouse(decision.targetId));
      break;
    case 'carryRescue':
      rescueAlly(mouse, world.findMouse(decision.targetId), decision.targetPosition, world);
      break;
    case 'castAbility':
      world.castWizardAbility(mouse, world.findMouse(decision.targetId));
      break;
    case 'frogEnemy':
      world.frogUnit(mouse, world.findEnemy(decision.targetId));
      break;
    case 'frogAllyEmergency':
      world.frogUnit(mouse, world.findMouse(decision.targetId));
      break;
    case 'boostCluster':
      moveToward(mouse, decision.targetPosition, deltaMs, world);
      world.boostAround(mouse);
      break;
    case 'buildStructure':
      world.buildStructure(mouse, decision);
      break;
    case 'acceptHitForExplosion':
      world.blackboard.post('explosionWarning', { x: mouse.gx, y: mouse.gy }, { sourceId: mouse.id, ttl: 800, priority: 7 });
      break;
    case 'moveToCluster':
    case 'retreat':
    case 'retreatToSafeTile':
    case 'repositionBehindLine':
    case 'stageAwayFromAllies':
      moveToward(mouse, decision.targetPosition, deltaMs, world);
      break;
    case 'healNearby':
    case 'createSafeZone':
    case 'braceAndBlock':
      chubbySupport(mouse, world);
      break;
    default:
      if (decision.targetPosition) moveToward(mouse, decision.targetPosition, deltaMs, world);
      break;
  }
}

function attackTarget(mouse, target, world) {
  if (!target || mouse.cooldowns.attack > 0) return;
  if (Math.hypot(mouse.gx - target.gx, mouse.gy - target.gy) > mouse.range + 0.2) {
    moveToward(mouse, { x: target.gx, y: target.gy }, 16, world);
    return;
  }
  mouse.cooldowns.attack = mouse.cooldownDurations.attack ?? 900;
  let damage = mouse.damage * (mouse.boosted ? 1.35 : 1);
  if (mouse.buffs.some((buff) => buff.id === 'sparkBite')) damage += 1.2;
  if (mouse.buffs.some((buff) => buff.id === 'fireCrumb')) target.burningMs = 2600;
  if (mouse.buffs.some((buff) => buff.id === 'iceNibble')) target.slowMs = 1800;
  target.takeDamage(damage, { type: 'mouse', id: mouse.id });
}

function healAlly(mouse, ally) {
  if (!ally || mouse.cooldowns.heal > 0) return;
  if (Math.hypot(mouse.gx - ally.gx, mouse.gy - ally.gy) > 1.4) return;
  mouse.cooldowns.heal = mouse.cooldownDurations.heal * (mouse.boosted ? 0.75 : 1);
  ally.heal(mouse.boosted ? 1 : 0.5);
}

function rescueAlly(mouse, ally, dropTile, world) {
  if (!ally || !dropTile || mouse.cooldowns.fly > 0) return;
  const range = mouse.buffs.some((buff) => buff.id === 'moonJump') ? 7 : mouse.boosted ? 6 : 5;
  if (Math.hypot(mouse.gx - ally.gx, mouse.gy - ally.gy) > range) {
    moveToward(mouse, { x: ally.gx, y: ally.gy }, 16, world);
    return;
  }
  mouse.cooldowns.fly = mouse.cooldownDurations.fly * (mouse.boosted ? 0.72 : 1);
  ally.gx = dropTile.x;
  ally.gy = dropTile.y;
  mouse.gx = dropTile.x;
  mouse.gy = dropTile.y + 1;
  world.grid.occupy(ally, ally.gx, ally.gy);
  ally.heal(mouse.boosted ? 1 : 0.5);
  world.blackboard.post('safeZone', dropTile, { sourceId: mouse.id, ttl: 2500, priority: 4 });
}

function chubbySupport(mouse, world) {
  world.blackboard.post('safeZone', { x: mouse.gx, y: mouse.gy }, { sourceId: mouse.id, ttl: 1500, priority: 5 });
  if (mouse.cooldowns.healPulse > 0) return;
  mouse.cooldowns.healPulse = mouse.cooldownDurations.healPulse * (mouse.boosted ? 0.75 : 1);
  for (const ally of world.mice) {
    if (ally.alive && ally.id !== mouse.id && Math.hypot(ally.gx - mouse.gx, ally.gy - mouse.gy) <= (mouse.boosted ? 3 : 2.2)) {
      ally.heal(mouse.boosted ? 2 : 1);
    }
  }
}

function moveToward(mouse, target, deltaMs, world) {
  if (!target) return;
  const dx = target.x - mouse.gx;
  const dy = target.y - mouse.gy;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) return;
  const speed = mouse.speed * (mouse.boosted ? 1.2 : 1) * (mouse.buffs.some((buff) => buff.id === 'hasteWhiskers') ? 1.25 : 1);
  const step = Math.min(len, (speed * deltaMs) / 1000);
  world.grid.release(mouse);
  mouse.gx += (dx / len) * step;
  mouse.gy += (dy / len) * step;
  if (Math.abs(mouse.gx - Math.round(mouse.gx)) < 0.08 && Math.abs(mouse.gy - Math.round(mouse.gy)) < 0.08 && world.grid.canPlace(mouse, Math.round(mouse.gx), Math.round(mouse.gy))) {
    world.grid.occupy(mouse, Math.round(mouse.gx), Math.round(mouse.gy));
  }
}

function buildAllyClusters(mice, enemies) {
  return mice
    .filter((mouse) => mouse.alive)
    .map((mouse) => {
      const nearby = mice.filter((ally) => ally.alive && Math.hypot(ally.gx - mouse.gx, ally.gy - mouse.gy) <= 1.8);
      const pressure = enemies.filter((enemy) => enemy.alive && Math.hypot(enemy.gx - mouse.gx, enemy.gy - mouse.gy) <= 5).length;
      const value = nearby.reduce((sum, ally) => sum + 0.18 + (ally.hp < ally.maxHp ? 0.12 : 0), 0) + pressure * 0.08;
      return { position: { x: mouse.gx, y: mouse.gy }, value, emergency: pressure > 4 };
    });
}
