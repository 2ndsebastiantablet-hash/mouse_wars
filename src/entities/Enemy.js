import { ENEMY_TYPES } from '../config/enemies.js';

let enemyCounter = 0;

export class Enemy {
  constructor(type, gx, gy, statScale = { hp: 1, speed: 1, damage: 1 }) {
    const config = ENEMY_TYPES[type];
    this.id = `enemy-${++enemyCounter}`;
    this.type = type;
    this.name = config.name;
    this.gx = gx;
    this.gy = gy;
    this.hp = config.hp * statScale.hp;
    this.maxHp = this.hp;
    this.damage = config.damage * statScale.damage;
    this.speed = config.speed * statScale.speed;
    this.range = config.range;
    this.ranged = Boolean(config.ranged);
    this.elite = Boolean(config.elite);
    this.color = config.color;
    this.attackCooldown = config.attackCooldown;
    this.cooldown = 300;
    this.alive = true;
    this.currentTargetId = null;
    this.frogUntil = 0;
    this.burningMs = 0;
    this.slowMs = 0;
  }

  get frog() {
    return this.frogUntil > 0;
  }

  takeDamage(amount) {
    if (this.frog || !this.alive) return 0;
    this.hp -= amount;
    if (this.hp <= 0) this.alive = false;
    return amount;
  }

  update(deltaMs, world) {
    this.cooldown = Math.max(0, this.cooldown - deltaMs);
    this.frogUntil = Math.max(0, this.frogUntil - deltaMs);
    if (this.burningMs > 0) {
      this.burningMs -= deltaMs;
      this.takeDamage(deltaMs / 1000);
    }
    this.slowMs = Math.max(0, this.slowMs - deltaMs);
    if (!this.alive || this.frog) return;

    const target = this.chooseTarget(world);
    this.currentTargetId = target?.id ?? 'core';
    if (target) {
      const dist = Math.hypot(target.gx - this.gx, target.gy - this.gy);
      if (dist <= this.range) this.attack(target, world);
      else this.moveToward(target, deltaMs);
    } else {
      this.moveToward({ gx: 0, gy: 0 }, deltaMs);
      if (Math.hypot(this.gx, this.gy) <= 1.2) this.attackCore(world);
    }
  }

  chooseTarget(world) {
    const blockers = [...world.structures, ...world.mice].filter((entity) => entity.alive && Math.hypot(entity.gx - this.gx, entity.gy - this.gy) <= (this.ranged ? this.range : 1.6));
    if (!blockers.length) return null;
    return blockers.sort((a, b) => {
      const aScore = (a.type === 'chubby' ? 0.35 : 0) + (a.kind ? 0.4 : 0) + (1 - Math.hypot(a.gx, a.gy) / 20);
      const bScore = (b.type === 'chubby' ? 0.35 : 0) + (b.kind ? 0.4 : 0) + (1 - Math.hypot(b.gx, b.gy) / 20);
      return bScore - aScore;
    })[0];
  }

  attack(target, world) {
    if (this.cooldown > 0) return;
    this.cooldown = this.attackCooldown;
    if (this.ranged) {
      world.projectiles.push({
        id: `projectile-${this.id}-${Date.now()}`,
        x: this.gx,
        y: this.gy,
        targetId: target.id,
        damage: this.damage,
        lifeMs: 520,
        color: this.color
      });
      world.blackboard.post('incomingAttack', { x: target.gx, y: target.gy }, { sourceId: this.id, targetId: target.id, ttl: 700, priority: 6 });
    } else {
      target.takeDamage(this.damage, { kind: this.type === 'swarm' ? 'surrounded' : 'melee', enemyId: this.id });
      if (target.type === 'digger') world.blackboard.post('barrierNeeded', { x: target.gx, y: target.gy }, { sourceId: target.id, ttl: 2000, priority: 5 });
      if (target.type === 'explode') world.detonateMouse(target);
    }
  }

  attackCore(world) {
    if (this.cooldown > 0) return;
    this.cooldown = this.attackCooldown;
    world.core.hp -= this.damage;
    world.blackboard.post('coreUnderPressure', { x: 0, y: 0 }, { sourceId: this.id, ttl: 1800, priority: 9 });
  }

  moveToward(target, deltaMs) {
    const dx = target.gx - this.gx;
    const dy = target.gy - this.gy;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) return;
    const slow = this.slowMs > 0 ? 0.55 : 1;
    const step = Math.min(len, (this.speed * slow * deltaMs) / 1000);
    this.gx += (dx / len) * step;
    this.gy += (dy / len) * step;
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
      damage: this.damage,
      range: this.range,
      ranged: this.ranged,
      elite: this.elite,
      currentTargetId: this.currentTargetId,
      alive: this.alive
    };
  }
}
