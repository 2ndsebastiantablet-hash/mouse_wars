export class Grid {
  constructor(tileSize = 44) {
    this.tileSize = tileSize;
    this.occupied = new Map();
  }

  key(x, y) {
    return `${Math.round(x)},${Math.round(y)}`;
  }

  cellsFor(entity, gx = entity.gx, gy = entity.gy) {
    const size = entity.size ?? { w: 1, h: 1 };
    const cells = [];
    for (let x = 0; x < size.w; x += 1) {
      for (let y = 0; y < size.h; y += 1) {
        cells.push({ x: Math.round(gx + x), y: Math.round(gy + y) });
      }
    }
    return cells;
  }

  canPlace(entity, gx, gy) {
    return this.cellsFor(entity, gx, gy).every((cell) => !this.occupied.has(this.key(cell.x, cell.y)));
  }

  occupy(entity, gx = entity.gx, gy = entity.gy) {
    this.release(entity);
    for (const cell of this.cellsFor(entity, gx, gy)) {
      this.occupied.set(this.key(cell.x, cell.y), entity.id);
    }
    entity.gx = Math.round(gx);
    entity.gy = Math.round(gy);
  }

  release(entity) {
    for (const [key, id] of this.occupied.entries()) {
      if (id === entity.id) this.occupied.delete(key);
    }
  }

  screenToGrid(screenX, screenY, camera) {
    return {
      x: Math.floor((screenX - camera.width / 2) / (this.tileSize * camera.zoom) + camera.x),
      y: Math.floor((screenY - camera.height / 2) / (this.tileSize * camera.zoom) + camera.y)
    };
  }

  gridToScreen(gx, gy, camera) {
    return {
      x: (gx - camera.x) * this.tileSize * camera.zoom + camera.width / 2,
      y: (gy - camera.y) * this.tileSize * camera.zoom + camera.height / 2
    };
  }

  scoreTileSafety(tile, context = {}) {
    const enemies = context.enemies ?? [];
    const allies = context.allies ?? [];
    const signals = context.blackboardSignals ?? [];
    let score = 0.72;

    for (const enemy of enemies) {
      const dist = Math.hypot(tile.x - enemy.gx, tile.y - enemy.gy);
      const dangerRadius = (enemy.range ?? 1) + 1.2;
      if (dist <= dangerRadius) {
        score -= (dangerRadius - dist + 0.5) * 0.18 * (enemy.damage ?? 1);
      }
      if (dist <= 2.5) score -= 0.08;
    }

    for (const ally of allies) {
      if (!ally.alive) continue;
      const dist = Math.hypot(tile.x - ally.gx, tile.y - ally.gy);
      if (ally.type === 'chubby' && dist <= 3) score += 0.2;
      if (ally.type === 'nice' && dist <= 3) score += 0.06;
      if (ally.type === 'longTail' && dist <= 2) score += 0.04;
    }

    for (const signal of signals) {
      const dist = Math.hypot(tile.x - signal.position.x, tile.y - signal.position.y);
      if (signal.type === 'dangerZone' && dist <= 3) score -= 0.22 * signal.priority;
      if (signal.type === 'safeZone' && dist <= 3) score += 0.14 * signal.priority;
      if (signal.type === 'explosionWarning' && dist <= 1.8) score -= 0.6;
    }

    const coreHelp = Math.max(0, 1 - Math.hypot(tile.x, tile.y) / 8) * 0.08;
    score += coreHelp;
    return Math.max(0, Math.min(1, score));
  }

  nearbyTiles(origin, radius = 5, context = {}) {
    const tiles = [];
    for (let y = -radius; y <= radius; y += 1) {
      for (let x = -radius; x <= radius; x += 1) {
        const tile = { x: Math.round(origin.gx + x), y: Math.round(origin.gy + y) };
        tile.safety = this.scoreTileSafety(tile, context);
        tiles.push(tile);
      }
    }
    return tiles.sort((a, b) => b.safety - a.safety);
  }
}
