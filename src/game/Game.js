import { Blackboard } from '../ai/Blackboard.js';
import { WIZARD_ABILITIES, pickAbilityForMouse } from '../abilities/WizardAbilities.js';
import { MOUSE_TYPES } from '../config/mice.js';
import { ENEMY_TYPES } from '../config/enemies.js';
import { Enemy } from '../entities/Enemy.js';
import { Mouse } from '../entities/Mouse.js';
import { Grid } from './Grid.js';
import { WaveManager } from './WaveManager.js';

export class Game {
  constructor(canvas, hud) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hud = hud;
    this.grid = new Grid(44);
    this.blackboard = new Blackboard();
    this.waveManager = new WaveManager(ENEMY_TYPES);
    this.camera = { x: 0, y: 0, width: 1, height: 1, zoom: 1 };
    this.core = { hp: 120, maxHp: 120 };
    this.mice = [];
    this.enemies = [];
    this.structures = [];
    this.projectiles = [];
    this.selectedMouseType = 'longTail';
    this.selectedMouseId = null;
    this.hoverTile = null;
    this.paused = false;
    this.gameOver = false;
    this.debug = true;
    this.lastTime = 0;
    this.keys = new Set();
    this.bindInput();
    this.resize();
    this.seedOpening();
  }

  start() {
    requestAnimationFrame((time) => this.loop(time));
  }

  restart() {
    this.grid = new Grid(44);
    this.blackboard = new Blackboard();
    this.waveManager = new WaveManager(ENEMY_TYPES);
    this.core = { hp: 120, maxHp: 120 };
    this.mice = [];
    this.enemies = [];
    this.structures = [];
    this.projectiles = [];
    this.selectedMouseId = null;
    this.gameOver = false;
    this.paused = false;
    this.seedOpening();
  }

  seedOpening() {
    for (const [type, x, y] of [
      ['longTail', -2, 0],
      ['wizard', -4, -1],
      ['nice', -4, 1],
      ['boosting', -3, 0],
      ['chubby', -5, 2]
    ]) {
      this.placeMouse(type, x, y);
    }
  }

  bindInput() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (event) => {
      this.keys.add(event.key.toLowerCase());
      if (event.key === ' ') this.paused = !this.paused;
      if (event.key.toLowerCase() === 'r') this.restart();
      if (event.key.toLowerCase() === 'd') this.debug = !this.debug;
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
    this.canvas.addEventListener('mousemove', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.hoverTile = this.grid.screenToGrid(event.clientX - rect.left, event.clientY - rect.top, this.camera);
    });
    this.canvas.addEventListener('click', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const tile = this.grid.screenToGrid(event.clientX - rect.left, event.clientY - rect.top, this.camera);
      const clickedMouse = this.mice.find((mouse) => mouse.alive && Math.hypot(mouse.gx - tile.x, mouse.gy - tile.y) < 0.8);
      if (clickedMouse) {
        this.selectedMouseId = clickedMouse.id;
        return;
      }
      this.placeMouse(this.selectedMouseType, tile.x, tile.y);
    });
    this.canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.camera.zoom = Math.max(0.55, Math.min(1.8, this.camera.zoom + (event.deltaY > 0 ? -0.08 : 0.08)));
    }, { passive: false });
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.floor(this.canvas.clientWidth * ratio);
    this.canvas.height = Math.floor(this.canvas.clientHeight * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.camera.width = this.canvas.clientWidth;
    this.camera.height = this.canvas.clientHeight;
  }

  placeMouse(type, gx, gy) {
    if (this.gameOver) return false;
    const mouse = new Mouse(type, gx, gy);
    if (!this.grid.canPlace(mouse, gx, gy)) return false;
    this.grid.occupy(mouse, gx, gy);
    this.mice.push(mouse);
    this.selectedMouseId = mouse.id;
    return true;
  }

  loop(time) {
    const deltaMs = Math.min(50, time - this.lastTime || 16);
    this.lastTime = time;
    if (!this.paused && !this.gameOver) this.update(deltaMs);
    this.render();
    this.hud.update(this);
    requestAnimationFrame((next) => this.loop(next));
  }

  update(deltaMs) {
    this.updateCamera(deltaMs);
    this.blackboard.update(deltaMs);
    this.waveManager.update(deltaMs, (spawn) => this.spawnEnemy(spawn));
    this.updateProjectiles(deltaMs);

    for (const mouse of this.mice) mouse.update(deltaMs, this);
    for (const enemy of this.enemies) enemy.update(deltaMs, this);

    for (const structure of this.structures) {
      if (structure.hp <= 0) structure.alive = false;
    }
    for (const mouse of this.mice) {
      if (!mouse.alive) this.grid.release(mouse);
    }
    this.mice = this.mice.filter((mouse) => mouse.alive);
    this.enemies = this.enemies.filter((enemy) => enemy.alive);
    this.structures = this.structures.filter((structure) => structure.alive);
    if (this.core.hp <= 0) this.gameOver = true;
  }

  updateCamera(deltaMs) {
    const speed = (deltaMs / 1000) * 10 / this.camera.zoom;
    if (this.keys.has('arrowleft') || this.keys.has('a')) this.camera.x -= speed;
    if (this.keys.has('arrowright') || this.keys.has('d')) this.camera.x += speed;
    if (this.keys.has('arrowup') || this.keys.has('w')) this.camera.y -= speed;
    if (this.keys.has('arrowdown') || this.keys.has('s')) this.camera.y += speed;
  }

  spawnEnemy(spawn) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 17 + Math.random() * 6;
    const enemy = new Enemy(spawn.type, Math.cos(angle) * radius, Math.sin(angle) * radius, spawn.statScale);
    this.enemies.push(enemy);
    if (enemy.elite) {
      this.blackboard.post('highValueEnemy', { x: enemy.gx, y: enemy.gy }, { sourceId: enemy.id, ttl: 6000, priority: 10 });
    }
  }

  updateProjectiles(deltaMs) {
    for (const projectile of this.projectiles) {
      projectile.lifeMs -= deltaMs;
      const target = this.findMouse(projectile.targetId) ?? this.structures.find((structure) => structure.id === projectile.targetId);
      if (target) {
        projectile.x += (target.gx - projectile.x) * 0.18;
        projectile.y += (target.gy - projectile.y) * 0.18;
      }
      if (projectile.lifeMs <= 0 && target) {
        const blockers = this.mice.filter((mouse) => mouse.state === 'tailSpinBlock' && Math.hypot(mouse.gx - target.gx, mouse.gy - target.gy) <= (mouse.boosted ? 2.2 : 1.5));
        if (!blockers.length) {
          target.takeDamage(projectile.damage, { kind: 'ranged', projectileId: projectile.id });
          if (target.type === 'explode') this.detonateMouse(target);
        }
      }
    }
    this.projectiles = this.projectiles.filter((projectile) => projectile.lifeMs > 0);
  }

  corePressure() {
    const nearbyThreat = this.enemies
      .filter((enemy) => enemy.alive)
      .reduce((sum, enemy) => sum + Math.max(0, 1 - Math.hypot(enemy.gx, enemy.gy) / 12) * (enemy.elite ? 0.5 : 0.16), 0);
    if (nearbyThreat > 0.6) this.blackboard.post('coreUnderPressure', { x: 0, y: 0 }, { sourceId: 'core', ttl: 800, priority: 8 });
    return Math.max(0, Math.min(1, nearbyThreat));
  }

  findEnemy(id) {
    return this.enemies.find((enemy) => enemy.id === id) ?? null;
  }

  findMouse(id) {
    return this.mice.find((mouse) => mouse.id === id) ?? null;
  }

  castWizardAbility(wizard, target) {
    if (!target || wizard.cooldowns.ability > 0) return;
    const ability = pickAbilityForMouse(target, { corePressure: this.corePressure() });
    target.buffs.push({ id: ability.id, name: ability.name, remainingMs: ability.durationMs, visual: ability.visual });
    wizard.cooldowns.ability = wizard.cooldownDurations.ability * (wizard.boosted ? 0.72 : 1);
    this.blackboard.post('safeZone', { x: target.gx, y: target.gy }, { sourceId: wizard.id, ttl: 1200, priority: 2, data: { ability: ability.name } });
  }

  frogUnit(wizard, unit) {
    if (!unit || wizard.cooldowns.frog > 0) return;
    unit.frogUntil = 60000;
    wizard.cooldowns.frog = wizard.cooldownDurations.frog * (wizard.boosted ? 0.78 : 1);
    this.blackboard.post(unit instanceof Enemy ? 'dangerZone' : 'safeZone', { x: unit.gx, y: unit.gy }, { sourceId: wizard.id, ttl: 1800, priority: 6, data: { frog: true } });
  }

  boostAround(booster) {
    for (const mouse of this.mice) {
      if (mouse.id === booster.id || Math.hypot(mouse.gx - booster.gx, mouse.gy - booster.gy) > 1.6) continue;
      const existing = mouse.buffs.find((buff) => buff.id === 'boosted');
      if (existing) existing.remainingMs = Math.max(existing.remainingMs, 1300);
      else mouse.buffs.push({ id: 'boosted', name: 'Boosted', remainingMs: 1300, visual: 'gold pulse' });
    }
  }

  buildStructure(digger, decision) {
    if (digger.cooldowns.build > 0) return;
    const lengths = { wall: 2, barricade: 3, dam: 5 };
    const hp = { wall: 16, barricade: 10, dam: 7 };
    const length = lengths[decision.structure] + (digger.boosted ? 1 : 0);
    const dx = Math.sign((decision.targetPosition?.x ?? digger.gx + 1) - digger.gx) || 1;
    const dy = Math.abs(dx) > 0 ? 0 : Math.sign((decision.targetPosition?.y ?? digger.gy) - digger.gy);
    for (let index = 1; index <= length; index += 1) {
      const structure = {
        id: `structure-${Date.now()}-${index}`,
        kind: decision.structure,
        gx: Math.round(digger.gx + dx * index),
        gy: Math.round(digger.gy + dy * index),
        hp: hp[decision.structure] * (digger.boosted ? 1.3 : 1),
        maxHp: hp[decision.structure],
        alive: true,
        takeDamage(amount) {
          this.hp -= amount;
          if (this.hp <= 0) this.alive = false;
        }
      };
      this.structures.push(structure);
    }
    digger.cooldowns.build = digger.cooldownDurations.build * (digger.boosted ? 0.7 : 1);
  }

  detonateMouse(mouse) {
    if (!mouse.alive) return;
    this.blackboard.post('explosionWarning', { x: mouse.gx, y: mouse.gy }, { sourceId: mouse.id, ttl: 700, priority: 8 });
    const radius = mouse.boosted ? 2 : 1.5;
    for (const enemy of this.enemies) {
      if (Math.hypot(enemy.gx - mouse.gx, enemy.gy - mouse.gy) <= radius) enemy.takeDamage(mouse.damage * (mouse.boosted ? 1.35 : 1));
    }
    for (const ally of this.mice) {
      if (ally.id !== mouse.id && Math.hypot(ally.gx - mouse.gx, ally.gy - mouse.gy) <= radius && ally.type !== 'chubby') ally.takeDamage(0.75, { kind: 'splash' });
    }
    mouse.alive = false;
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.camera.width, this.camera.height);
    ctx.fillStyle = '#06080f';
    ctx.fillRect(0, 0, this.camera.width, this.camera.height);
    this.drawVoidGrid(ctx);
    this.drawCore(ctx);
    this.structures.forEach((structure) => this.drawStructure(ctx, structure));
    this.projectiles.forEach((projectile) => this.drawProjectile(ctx, projectile));
    this.enemies.forEach((enemy) => this.drawEnemy(ctx, enemy));
    this.mice.forEach((mouse) => this.drawMouse(ctx, mouse));
    if (this.hoverTile) this.drawHover(ctx);
    if (this.debug) this.drawDebugSignals(ctx);
    if (this.gameOver || this.paused) this.drawOverlay(ctx);
  }

  drawVoidGrid(ctx) {
    const size = this.grid.tileSize * this.camera.zoom;
    const startX = Math.floor(this.camera.x - this.camera.width / size / 2) - 2;
    const endX = Math.ceil(this.camera.x + this.camera.width / size / 2) + 2;
    const startY = Math.floor(this.camera.y - this.camera.height / size / 2) - 2;
    const endY = Math.ceil(this.camera.y + this.camera.height / size / 2) + 2;
    ctx.strokeStyle = 'rgba(128, 178, 255, 0.16)';
    ctx.lineWidth = 1;
    for (let x = startX; x <= endX; x += 1) {
      const p = this.grid.gridToScreen(x, 0, this.camera);
      ctx.beginPath();
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, this.camera.height);
      ctx.stroke();
    }
    for (let y = startY; y <= endY; y += 1) {
      const p = this.grid.gridToScreen(0, y, this.camera);
      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(this.camera.width, p.y);
      ctx.stroke();
    }
  }

  drawCore(ctx) {
    const p = this.grid.gridToScreen(0, 0, this.camera);
    const r = 26 * this.camera.zoom;
    ctx.fillStyle = '#2ec4b6';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dff9ff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#051014';
    ctx.fillRect(p.x - r, p.y - r - 12, r * 2, 5);
    ctx.fillStyle = '#7cffc4';
    ctx.fillRect(p.x - r, p.y - r - 12, r * 2 * (this.core.hp / this.core.maxHp), 5);
  }

  drawMouse(ctx, mouse) {
    const p = this.grid.gridToScreen(mouse.gx, mouse.gy, this.camera);
    const radius = 15 * this.camera.zoom;
    ctx.save();
    if (mouse.frog) {
      ctx.fillStyle = '#61d394';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, radius * 1.1, radius * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.fillStyle = mouse.color;
    ctx.strokeStyle = this.selectedMouseId === mouse.id ? '#ffffff' : mouse.accent;
    ctx.lineWidth = this.selectedMouseId === mouse.id ? 4 : 2;
    const width = radius * mouse.size.w * 1.55;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, width, radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = mouse.accent;
    if (mouse.type === 'longTail') {
      ctx.beginPath();
      ctx.moveTo(p.x + radius, p.y);
      ctx.quadraticCurveTo(p.x + radius * 2.6, p.y - radius, p.x + radius * 2.8, p.y + radius * 0.7);
      ctx.stroke();
    } else if (mouse.type === 'wizard') {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - radius * 1.8);
      ctx.lineTo(p.x - radius * 0.8, p.y - radius * 0.3);
      ctx.lineTo(p.x + radius * 0.8, p.y - radius * 0.3);
      ctx.fill();
    } else if (mouse.type === 'explode') {
      ctx.fillStyle = '#111';
      ctx.fillRect(p.x - 3, p.y - radius * 1.6, 6, radius);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(p.x, p.y - radius * 1.7, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (mouse.buffs.length) {
      ctx.strokeStyle = 'rgba(255, 234, 122, 0.75)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 1.55, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawHealth(ctx, p.x, p.y - radius - 9, radius * 2, mouse.hp / mouse.maxHp, '#84f08b');
    ctx.restore();
  }

  drawEnemy(ctx, enemy) {
    const p = this.grid.gridToScreen(enemy.gx, enemy.gy, this.camera);
    const radius = (enemy.elite ? 24 : enemy.type === 'tank' ? 19 : 13) * this.camera.zoom;
    ctx.save();
    ctx.fillStyle = enemy.frog ? '#61d394' : enemy.color;
    ctx.beginPath();
    ctx.rect(p.x - radius, p.y - radius, radius * 2, radius * 2);
    ctx.fill();
    ctx.strokeStyle = enemy.elite ? '#fff2a8' : '#16080a';
    ctx.stroke();
    drawHealth(ctx, p.x, p.y - radius - 9, radius * 2, enemy.hp / enemy.maxHp, '#ff6b6b');
    ctx.restore();
  }

  drawStructure(ctx, structure) {
    const p = this.grid.gridToScreen(structure.gx, structure.gy, this.camera);
    const size = this.grid.tileSize * this.camera.zoom * 0.8;
    ctx.fillStyle = structure.kind === 'dam' ? '#5ec4ff' : structure.kind === 'barricade' ? '#b08968' : '#8d99ae';
    ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    drawHealth(ctx, p.x, p.y - size / 2 - 7, size, structure.hp / structure.maxHp, '#e9c46a');
  }

  drawProjectile(ctx, projectile) {
    const p = this.grid.gridToScreen(projectile.x, projectile.y, this.camera);
    ctx.fillStyle = projectile.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHover(ctx) {
    const p = this.grid.gridToScreen(this.hoverTile.x, this.hoverTile.y, this.camera);
    const size = this.grid.tileSize * this.camera.zoom;
    const ghost = { id: 'placement-ghost', size: MOUSE_TYPES[this.selectedMouseType].size };
    const canPlace = this.grid.canPlace(ghost, this.hoverTile.x, this.hoverTile.y);
    ctx.strokeStyle = canPlace ? 'rgba(143, 231, 255, 0.8)' : 'rgba(255, 107, 107, 0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - size / 2, p.y - size / 2, size * ghost.size.w, size * ghost.size.h);
  }

  drawDebugSignals(ctx) {
    for (const signal of this.blackboard.all()) {
      const p = this.grid.gridToScreen(signal.position.x, signal.position.y, this.camera);
      ctx.fillStyle = signal.type.includes('danger') || signal.type.includes('Warning') ? 'rgba(255, 80, 80, 0.22)' : 'rgba(80, 255, 190, 0.2)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26 * this.camera.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawOverlay(ctx) {
    ctx.fillStyle = 'rgba(4, 6, 12, 0.68)';
    ctx.fillRect(0, 0, this.camera.width, this.camera.height);
    ctx.fillStyle = '#f8f9ff';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.gameOver ? 'Core destroyed' : 'Paused', this.camera.width / 2, this.camera.height / 2 - 10);
    ctx.font = '500 16px system-ui, sans-serif';
    ctx.fillText('Press R to restart', this.camera.width / 2, this.camera.height / 2 + 24);
  }
}

function drawHealth(ctx, x, y, width, percent, color) {
  ctx.fillStyle = 'rgba(5, 8, 16, 0.8)';
  ctx.fillRect(x - width / 2, y, width, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x - width / 2, y, width * Math.max(0, Math.min(1, percent)), 4);
}

export { MOUSE_TYPES, WIZARD_ABILITIES };
